/**
 * Content script chạy trong iframe userCodeAppPanel của Google Apps Script ("Lấy Code PMH").
 * Tìm element theo label / text / placeholder để không phụ thuộc id/class nội bộ dễ đổi.
 */

(function () {
  if (window.__SALESHUB_PMH_SYNC_LOADED__) return;
  window.__SALESHUB_PMH_SYNC_LOADED__ = true;

  function isPmhFormFrame() {
    const text = (document.body?.innerText || '').toLowerCase();
    return (
      text.includes('nhóm ngành hàng') ||
      text.includes('tên pmh') ||
      text.includes('lấy code pmh') ||
      text.includes('đăng nhập lấy pmh')
    );
  }

  function findSelectByHint(hints) {
    const selects = Array.from(document.querySelectorAll('select'));
    for (const sel of selects) {
      const id = sel.id ? `label[for="${sel.id}"]` : '';
      const labelEl = id ? document.querySelector(id) : null;
      const nearbyText = (
        (labelEl?.textContent || '') +
        ' ' +
        (sel.getAttribute('aria-label') || '') +
        ' ' +
        (sel.closest('div, label, td, tr, section')?.textContent || '').slice(0, 120) +
        ' ' +
        (sel.options?.[0]?.textContent || '')
      ).toLowerCase();

      if (hints.some((h) => nearbyText.includes(h))) {
        return sel;
      }
    }
    return null;
  }

  function findCategorySelect() {
    return (
      findSelectByHint(['chọn nhóm ngành hàng', 'nhóm ngành hàng']) ||
      document.querySelectorAll('select')[0] ||
      null
    );
  }

  function findPmhNameSelect() {
    return (
      findSelectByHint(['chọn tên pmh', 'tên pmh']) ||
      document.querySelectorAll('select')[1] ||
      null
    );
  }

  function findStoreCodeInput() {
    const inputs = Array.from(document.querySelectorAll('input[type="text"], input:not([type])'));
    for (const inp of inputs) {
      const placeholder = (inp.getAttribute('placeholder') || '').toLowerCase();
      const aria = (inp.getAttribute('aria-label') || '').toLowerCase();
      const parentText = (inp.closest('div, label, td, tr')?.textContent || '').toLowerCase().slice(0, 120);
      if (
        placeholder.includes('mã st') ||
        aria.includes('mã st') ||
        parentText.includes('mã st đã dùng')
      ) {
        return inp;
      }
    }
    return null;
  }

  function findFetchButton() {
    const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"]'));
    return (
      buttons.find((btn) => {
        const label = ((btn.textContent || btn.value || '').trim()).toLowerCase();
        return label === 'lấy code pmh' || label.includes('lấy code pmh');
      }) || null
    );
  }

  function findLoginElements() {
    const inputs = Array.from(document.querySelectorAll('input'));
    const userInp = inputs.find((inp) => {
      const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
      const name = (inp.getAttribute('name') || '').toLowerCase();
      const id = (inp.id || '').toLowerCase();
      const parent = (inp.closest('div, label, td, tr')?.textContent || '').toLowerCase().slice(0, 80);
      return (
        inp.type !== 'password' &&
        (ph.includes('nhập user') || ph.includes('user') || name.includes('user') || id.includes('user') || parent.includes('user'))
      );
    }) || null;

    const passInp = inputs.find((inp) => {
      const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
      return inp.type === 'password' || ph.includes('mật khẩu') || ph.includes('password');
    }) || null;

    const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"]'));
    const loginBtn = buttons.find((btn) => {
      const label = ((btn.textContent || btn.value || '').trim()).toLowerCase();
      return label === 'đăng nhập' || label.includes('đăng nhập');
    }) || null;

    return { userInp, passInp, loginBtn };
  }

  function waitForLoggedIn(timeoutMs = 10000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        if (isLoggedIn()) {
          resolve(true);
          return;
        }
        if (Date.now() - start >= timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(check, 200);
      };
      setTimeout(check, 250);
    });
  }

  function getSelectOptions(sel) {
    if (!sel) return [];
    return Array.from(sel.options)
      .map((opt) => ({
        value: opt.value,
        label: (opt.textContent || '').trim()
      }))
      .filter((o) => o.value && !o.label.startsWith('--'));
  }

  function setNativeInputValue(el, value) {
    const setter =
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set ||
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    if (setter) {
      setter.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function setSelectValue(sel, valueOrLabel) {
    const target = Array.from(sel.options).find(
      (opt) => opt.value === valueOrLabel || (opt.textContent || '').trim() === valueOrLabel
    );
    if (!target) return false;
    sel.value = target.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function isLoggedIn() {
    const cat = findCategorySelect();
    const btn = findFetchButton();
    return Boolean(cat && btn);
  }

  function getFrameState() {
    if (!isLoggedIn()) {
      return {
        ok: true,
        isPmhFrame: true,
        isLoggedIn: false,
        categories: [],
        pmhOptions: [],
        selectedCategory: '',
        selectedPmh: '',
        storeCode: ''
      };
    }

    const catSel = findCategorySelect();
    const pmhSel = findPmhNameSelect();
    const storeInp = findStoreCodeInput();

    return {
      ok: true,
      isPmhFrame: true,
      isLoggedIn: true,
      categories: getSelectOptions(catSel),
      pmhOptions: getSelectOptions(pmhSel),
      selectedCategory: catSel?.value || '',
      selectedPmh: pmhSel?.value || '',
      storeCode: storeInp?.value || ''
    };
  }

  function waitForPmhOptions(timeoutMs = 5000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        const opts = getSelectOptions(findPmhNameSelect());
        if (opts.length > 0 || Date.now() - start >= timeoutMs) {
          resolve(opts);
          return;
        }
        setTimeout(check, 150);
      };
      setTimeout(check, 200);
    });
  }

  const IGNORED_WORDS = new Set([
    'PMH', 'CODE', 'USER', 'PASSWORD', 'SUBMIT', 'BUTTON', 'LOADING',
    'LOGOUT', 'LOGIN', 'SUCCESS', 'ERROR', 'CLOSE', 'ALERT', 'DIALOG'
  ]);

  function extractCodeCandidates(text) {
    const matches = (text || '').match(/\b[A-Z0-9][A-Z0-9_-]{5,32}\b/g) || [];
    return matches.filter((tok) => {
      if (IGNORED_WORDS.has(tok)) return false;
      if (/^\d{1,5}$/.test(tok)) return false;
      // Loại trừ định dạng ngày/số thuần ngắn
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(tok)) return false;
      return /[A-Z]/.test(tok) || tok.length >= 8;
    });
  }

  function waitForNewCode(previousTokensSet, timeoutMs = 15000) {
    return new Promise((resolve) => {
      let settled = false;

      const finish = (result) => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        resolve(result);
      };

      const scanText = (text) => {
        const candidates = extractCodeCandidates(text);
        const fresh = candidates.find((c) => !previousTokensSet.has(c));
        if (fresh) {
          finish({ ok: true, code: fresh, rawSnippet: text.trim().slice(0, 180) });
        }
      };

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'childList') {
            m.addedNodes.forEach((node) => {
              const txt = node.textContent || '';
              if (txt.trim()) scanText(txt);
            });
          } else if (m.type === 'characterData') {
            const txt = m.target.textContent || '';
            if (txt.trim()) scanText(txt);
          }
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
      });

      // Fallback quét toàn bộ input/body sau mỗi 400ms đề phòng page gán .value trực tiếp
      const poll = setInterval(() => {
        if (settled) {
          clearInterval(poll);
          return;
        }
        const inputValues = Array.from(document.querySelectorAll('input, textarea'))
          .map((el) => el.value || '')
          .join(' ');
        scanText(inputValues + ' ' + (document.body?.innerText || ''));
      }, 400);

      const timer = setTimeout(() => {
        clearInterval(poll);
        finish({
          ok: false,
          error: 'Hết thời gian chờ (15s) nhưng chưa nhận được mã mới từ trang Kho Tổng.'
        });
      }, timeoutMs);
    });
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!isPmhFormFrame()) {
      sendResponse({ ok: false, isPmhFrame: false });
      return false;
    }

    (async () => {
      try {
      if (message?.type === 'PMH_GET_STATE') {
        sendResponse(getFrameState());
        return;
      }

      if (message?.type === 'PMH_AUTO_LOGIN') {
        if (isLoggedIn()) {
          sendResponse({ ...getFrameState(), alreadyLoggedIn: true });
          return;
        }
        const username = String(message.username || '').trim();
        const password = String(message.password || '');
        if (!username || !password) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Chưa cấu hình đủ User và Mật khẩu trong extension.' });
          return;
        }

        const { userInp, passInp, loginBtn } = findLoginElements();
        if (!userInp || !passInp || !loginBtn) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Không tìm thấy ô đăng nhập trên tab Kho Tổng PMH.' });
          return;
        }

        setNativeInputValue(userInp, username);
        setNativeInputValue(passInp, password);
        loginBtn.click();

        const loggedIn = await waitForLoggedIn(10000);
        if (!loggedIn) {
          sendResponse({
            ok: false,
            isPmhFrame: true,
            error: 'Tự đăng nhập thất bại (sai User/Mật khẩu hoặc Kho Tổng phản hồi chậm).'
          });
          return;
        }

        sendResponse(getFrameState());
        return;
      }

      if (message?.type === 'PMH_SELECT_CATEGORY') {
        const catSel = findCategorySelect();
        if (!catSel) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Không tìm thấy dropdown Nhóm Ngành Hàng.' });
          return;
        }
        const changed = setSelectValue(catSel, message.category);
        if (!changed) {
          sendResponse({ ok: false, isPmhFrame: true, error: `Không tìm thấy nhóm "${message.category}".` });
          return;
        }
        const pmhOptions = await waitForPmhOptions(5000);
        sendResponse({ ok: true, isPmhFrame: true, pmhOptions });
        return;
      }

      if (message?.type === 'PMH_FETCH_BATCH') {
        if (!isLoggedIn()) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Bạn chưa đăng nhập trên tab Lấy Code PMH.' });
          return;
        }

        const catSel = findCategorySelect();
        const pmhSel = findPmhNameSelect();
        const storeInp = findStoreCodeInput();
        const fetchBtn = findFetchButton();

        if (!catSel || !pmhSel || !storeInp || !fetchBtn) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Không nhận diện đủ các ô nhập liệu trên trang Lấy Code PMH.' });
          return;
        }

        if (message.category && catSel.value !== message.category) {
          setSelectValue(catSel, message.category);
          await waitForPmhOptions(5000);
        }

        const pmhSelAfter = findPmhNameSelect();
        if (!message.pmhName || !setSelectValue(pmhSelAfter, message.pmhName)) {
          sendResponse({ ok: false, isPmhFrame: true, error: `Không chọn được Tên PMH "${message.pmhName || ''}".` });
          return;
        }

        const storeCode = String(message.storeCode || '').trim();
        if (!storeCode) {
          sendResponse({ ok: false, isPmhFrame: true, error: 'Vui lòng nhập Mã ST Đã Dùng (VD: 111).' });
          return;
        }
        setNativeInputValue(storeInp, storeCode);

        const qty = Math.max(1, Math.min(50, Number(message.quantity) || 1));
        const collectedCodes = [];
        const errors = [];

        for (let i = 0; i < qty; i++) {
          const prevText =
            (document.body?.innerText || '') +
            ' ' +
            Array.from(document.querySelectorAll('input, textarea')).map((el) => el.value || '').join(' ');
          const prevTokens = new Set(extractCodeCandidates(prevText));
          collectedCodes.forEach((c) => prevTokens.add(c));

          fetchBtn.click();

          const res = await waitForNewCode(prevTokens, 15000);
          if (!res.ok) {
            errors.push(`Lần ${i + 1}: ${res.error}`);
            break;
          }

          if (!collectedCodes.includes(res.code)) {
            collectedCodes.push(res.code);
          }

          // Giãn nhịp nhỏ để Apps Script kịp ghi nhận và tránh bấm đè
          if (i + 1 < qty) {
            await delay(700);
          }
        }

        sendResponse({
          ok: collectedCodes.length > 0,
          isPmhFrame: true,
          codes: collectedCodes,
          errors: errors.length > 0 ? errors : undefined
        });
      }
      } catch (err) {
        sendResponse({
          ok: false,
          isPmhFrame: true,
          error: err?.message || String(err)
        });
      }
    })();

    return true;
  });
  // Tự động đăng nhập ngay khi mở/tải tab Kho Tổng (nếu người dùng đã bật trong popup)
  function maybeAutoLoginOnLoad(maxWaitMs = 8000) {
    if (window.__SALESHUB_AUTO_LOGIN_TRIED__) return;
    const start = Date.now();

    const attempt = async () => {
      if (window.__SALESHUB_AUTO_LOGIN_TRIED__) return;
      if (!isPmhFormFrame()) {
        if (Date.now() - start < maxWaitMs) setTimeout(attempt, 400);
        return;
      }
      if (isLoggedIn()) {
        window.__SALESHUB_AUTO_LOGIN_TRIED__ = true;
        return;
      }

      const { userInp, passInp, loginBtn } = findLoginElements();
      if (!userInp || !passInp || !loginBtn) {
        if (Date.now() - start < maxWaitMs) setTimeout(attempt, 400);
        return;
      }

      try {
        const data = await chrome.storage.local.get(['pmhLoginUser', 'pmhLoginPass', 'autoLoginEnabled']);
        const username = String(data.pmhLoginUser || '').trim();
        const password = String(data.pmhLoginPass || '');
        if (!data.autoLoginEnabled || !username || !password) return;

        window.__SALESHUB_AUTO_LOGIN_TRIED__ = true;
        setNativeInputValue(userInp, username);
        setNativeInputValue(passInp, password);
        loginBtn.click();
      } catch (_err) {
        // Không log mật khẩu hoặc làm lỗi trang
      }
    };

    setTimeout(attempt, 500);
  }

  maybeAutoLoginOnLoad(8000);
})();
