const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbx7K15y85oWcG0wCz7Sndp8io3oeQ-JrXiZ1CN51fILl1R5cyHxbysjaw-q5YFT9WHS/exec';

const APPS_SCRIPT_ID = 'AKfycbx7K15y85oWcG0wCz7Sndp8io3oeQ-JrXiZ1CN51fILl1R5cyHxbysjaw-q5YFT9WHS';

function isAppScriptUrl(url = '') {
  return (
    url.includes(APPS_SCRIPT_ID) ||
    (url.includes('script.google.com') && url.includes('/macros/')) ||
    url.includes('googleusercontent.com/userCodeAppPanel')
  );
}

function isSalesHubUrl(url = '') {
  return (
    url.includes('localhost:5173') ||
    url.includes('127.0.0.1:5173') ||
    url.includes('vercel.app') ||
    url.includes('netlify.app') ||
    url.includes('pages.dev') ||
    url.includes('ulatroi.online')
  );
}

async function findTab(matcher, preferredToken = '') {
  const tabs = await chrome.tabs.query({});
  const matched = tabs.filter((t) => matcher(t.url || ''));
  if (matched.length === 0) return null;
  if (preferredToken) {
    const exact = matched.find((t) => (t.url || '').includes(preferredToken));
    if (exact) return exact;
  }
  // Ưu tiên tab đang active nếu mở nhiều tab
  return matched.find((t) => t.active) || matched[0];
}

function sendMessageToTab(tabId, message, options) {
  return new Promise((resolve) => {
    const cb = (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve(response || { ok: false, error: 'Không nhận được phản hồi từ tab.' });
    };
    if (options) {
      chrome.tabs.sendMessage(tabId, message, options, cb);
    } else {
      chrome.tabs.sendMessage(tabId, message, cb);
    }
  });
}

async function ensureAppScriptInjected(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: ['content-appscript.js']
    });
  } catch (_err) {
    // Một số frame sandboxed của Google có thể chặn inject nhưng content script ở frame mục tiêu vẫn chạy bình thường
  }
}

async function sendToPmhFrame(tabId, message) {
  // Đảm bảo content script đã có mặt trên tab đang mở sẵn (không bắt user phải F5)
  await ensureAppScriptInjected(tabId);

  let frames = [];
  try {
    frames = (await chrome.webNavigation.getAllFrames({ tabId })) || [];
  } catch (_err) {
    frames = [];
  }

  // Ưu tiên frame chứa userCodeAppPanel / googleusercontent.com trước
  frames.sort((a, b) => {
    const score = (url = '') => {
      if (url.includes('userCodeAppPanel')) return 3;
      if (url.includes('googleusercontent.com')) return 2;
      return 1;
    };
    return score(b.url) - score(a.url);
  });

  let lastError = 'Chưa tìm thấy khung form Lấy Code PMH trong tab. Hãy thử F5 (tải lại) tab Kho Tổng.';

  for (const frame of frames) {
    const res = await sendMessageToTab(tabId, message, { frameId: frame.frameId });
    if (res && res.isPmhFrame) {
      return res;
    }
    if (res && res.ok && message.type !== 'PMH_GET_STATE') {
      return res;
    }
    if (res?.error && !res.error.includes('Receiving end does not exist') && !res.error.includes('message port closed')) {
      lastError = res.error;
    }
  }

  // Fallback broadcast toàn tab
  const fallback = await sendMessageToTab(tabId, message);
  if (fallback && (fallback.isPmhFrame || fallback.ok)) {
    return fallback;
  }

  return { ok: false, error: lastError };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === 'OPEN_APPSCRIPT_TAB') {
        const existing = await findTab(isAppScriptUrl);
        if (existing?.id) {
          await chrome.tabs.update(existing.id, { active: true });
          sendResponse({ ok: true, tabId: existing.id, reused: true });
        } else {
          const created = await chrome.tabs.create({ url: APPS_SCRIPT_URL, active: true });
          sendResponse({ ok: true, tabId: created.id, reused: false });
        }
        return;
      }

      if (message?.type === 'GET_APPSCRIPT_STATE') {
        const tab = await findTab(isAppScriptUrl, APPS_SCRIPT_ID);
        if (!tab?.id) {
          sendResponse({ ok: false, tabFound: false, error: 'Chưa mở tab Lấy Code PMH.' });
          return;
        }
        const res = await sendToPmhFrame(tab.id, { type: 'PMH_GET_STATE' });
        sendResponse({ ...res, tabFound: true, tabId: tab.id });
        return;
      }

      if (message?.type === 'AUTO_LOGIN') {
        const tab = await findTab(isAppScriptUrl, APPS_SCRIPT_ID);
        if (!tab?.id) {
          sendResponse({ ok: false, tabFound: false, error: 'Chưa mở tab Lấy Code PMH.' });
          return;
        }
        const res = await sendToPmhFrame(tab.id, {
          type: 'PMH_AUTO_LOGIN',
          username: message.username,
          password: message.password
        });
        sendResponse({ ...res, tabFound: true, tabId: tab.id });
        return;
      }

      if (message?.type === 'SELECT_CATEGORY') {
        const tab = await findTab(isAppScriptUrl);
        if (!tab?.id) {
          sendResponse({ ok: false, error: 'Chưa mở tab Lấy Code PMH.' });
          return;
        }
        const res = await sendToPmhFrame(tab.id, {
          type: 'PMH_SELECT_CATEGORY',
          category: message.category
        });
        sendResponse(res);
        return;
      }

      if (message?.type === 'FETCH_CODES_BATCH') {
        const tab = await findTab(isAppScriptUrl);
        if (!tab?.id) {
          sendResponse({ ok: false, error: 'Chưa mở tab Lấy Code PMH. Hãy bấm "Mở Kho Tổng" trước.' });
          return;
        }
        const res = await sendToPmhFrame(tab.id, {
          type: 'PMH_FETCH_BATCH',
          category: message.category,
          pmhName: message.pmhName,
          storeCode: message.storeCode,
          quantity: message.quantity
        });
        sendResponse(res);
        return;
      }

      if (message?.type === 'PUSH_CODES_TO_SALESHUB') {
        const codes = Array.isArray(message.codes) ? message.codes : [];
        if (codes.length === 0) {
          sendResponse({ ok: false, error: 'Không có mã nào để đẩy vào SalesHub.' });
          return;
        }

        const salesTab = await findTab(isSalesHubUrl);
        if (!salesTab?.id) {
          sendResponse({ ok: false, error: 'Chưa mở tab SalesHub (localhost:5173 hoặc domain triển khai).' });
          return;
        }

        // Tự inject content script vào tab SalesHub đang mở sẵn để không bị lỗi "Receiving end does not exist"
        try {
          await chrome.scripting.executeScript({
            target: { tabId: salesTab.id },
            files: ['content-saleshub.js']
          });
        } catch (_err) {
          // Bỏ qua nếu script đã tồn tại
        }

        const res = await sendMessageToTab(salesTab.id, {
          type: 'SALESHUB_INJECT_CODES',
          codes,
          source: 'appscript-extension'
        });
        if (res.ok && message.focusTab !== false) {
          await chrome.tabs.update(salesTab.id, { active: true });
        }
        sendResponse(res);
        return;
      }

      sendResponse({ ok: false, error: 'Lệnh không hợp lệ.' });
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || String(err) });
    }
  })();

  return true;
});
