// ==UserScript==
// @name         SalesHub PMH Sync (Laptop & Smartphone)
// @namespace    https://ulatroi.online/
// @version      1.0.2
// @description  Tự động mở Kho Tổng PMH (Apps Script), đăng nhập cục bộ, lấy N mã theo yêu cầu từ SalesHub và trả thẳng về ô Nạp Thêm (hỗ trợ Chrome/Edge Laptop, Firefox/Mises/Kiwi Android & Safari iOS).
// @author       SalesHub
// @match        http://localhost:5173/*
// @match        http://127.0.0.1:5173/*
// @match        https://*.pages.dev/*
// @match        https://*.vercel.app/*
// @match        https://*.netlify.app/*
// @match        https://ulatroi.online/*
// @match        https://*.ulatroi.online/*
// @match        https://script.google.com/*
// @match        https://*.googleusercontent.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  const KEY_PENDING_JOB = 'saleshub_pmh_pending_job_v1';
  const KEY_JOB_RESULT = 'saleshub_pmh_job_result_v1';
  const KEY_CLOSE_SIGNAL = 'saleshub_pmh_close_signal_v1';
  const KEY_CATALOG = 'saleshub_pmh_catalog_v1';
  const KEY_AUTH_USER = 'saleshub_pmh_login_user_v1';
  const KEY_AUTH_PASS = 'saleshub_pmh_login_pass_v1';
  const KEY_AUTO_LOGIN = 'saleshub_pmh_auto_login_v1';

  const JOB_TTL_MS = 3 * 60 * 1000; // 3 phút
  const IGNORED_WORDS = new Set([
    'PMH', 'CODE', 'USER', 'PASSWORD', 'SUBMIT', 'BUTTON', 'LOADING',
    'LOGOUT', 'LOGIN', 'SUCCESS', 'ERROR', 'CLOSE', 'ALERT', 'DIALOG'
  ]);

  function gmGet(key, fallback) {
    try {
      if (typeof GM_getValue === 'function') {
        return GM_getValue(key, fallback);
      }
    } catch (_e) {}
    return fallback;
  }

  function gmSet(key, val) {
    try {
      if (typeof GM_setValue === 'function') {
        GM_setValue(key, val);
      }
    } catch (_e) {}
  }

  function gmDel(key) {
    try {
      if (typeof GM_deleteValue === 'function') {
        GM_deleteValue(key);
      }
    } catch (_e) {}
  }

  function delay(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function isSalesHubHost() {
    const h = location.hostname || '';
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.endsWith('.pages.dev') ||
      h.endsWith('.vercel.app') ||
      h.endsWith('.netlify.app') ||
      h === 'ulatroi.online' ||
      h.endsWith('.ulatroi.online')
    );
  }

  function isAppScriptHost() {
    const h = location.hostname || '';
    return h.includes('script.google.com') || h.includes('googleusercontent.com');
  }

  // Menu cài đặt nhanh tài khoản Kho Tổng (chỉ lưu cục bộ trên thiết bị này)
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Cài đặt tự đăng nhập Kho Tổng PMH', () => {
      const currentUser = gmGet(KEY_AUTH_USER, '');
      const u = window.prompt('Nhập User Kho Tổng PMH (chỉ lưu cục bộ trên thiết bị này):', currentUser);
      if (u === null) return;
      const p = window.prompt('Nhập Mật khẩu Kho Tổng PMH:', '');
      if (p === null) return;
      const cleanUser = u.trim();
      if (!cleanUser || !p) {
        window.alert('Đã hủy: cần nhập đủ User và Mật khẩu.');
        return;
      }
      gmSet(KEY_AUTH_USER, cleanUser);
      gmSet(KEY_AUTH_PASS, p);
      gmSet(KEY_AUTO_LOGIN, true);
      window.alert('Đã lưu thông tin tự đăng nhập Kho Tổng cục bộ trên trình duyệt này!');
    });

    GM_registerMenuCommand('Xóa thông tin đăng nhập Kho Tổng đã lưu', () => {
      gmDel(KEY_AUTH_USER);
      gmDel(KEY_AUTH_PASS);
      gmDel(KEY_AUTO_LOGIN);
      window.alert('Đã xóa thông tin đăng nhập Kho Tổng đã lưu.');
    });
  }

  // =========================================================================
  // PHẦN 1: CHẠY TRÊN SALESHUB (LÀM CẦU NỐI NHẬN LỆNH & TRẢ MÃ VỀ MODAL)
  // =========================================================================
  if (isSalesHubHost()) {
    window.__SALESHUB_PMH_USERSCRIPT__ = true;
    document.documentElement.setAttribute('data-saleshub-pmh-userscript', '1.0.0');

    const announceReady = () => {
      const catalog = gmGet(KEY_CATALOG, null);
      const authConfigured = Boolean(gmGet(KEY_AUTO_LOGIN, false) && gmGet(KEY_AUTH_USER, '') && gmGet(KEY_AUTH_PASS, ''));
      window.dispatchEvent(
        new CustomEvent('saleshub:pmh-userscript-ready', {
          detail: { version: '1.0.0', catalog, authConfigured }
        })
      );
    };

    window.addEventListener('saleshub:pmh-ping-userscript', announceReady);

    // Nhận yêu cầu lưu thông tin tự đăng nhập cục bộ từ modal SalesHub
    window.addEventListener('saleshub:pmh-save-auth', (e) => {
      const d = e.detail || {};
      const user = String(d.user || '').trim();
      const pass = String(d.pass || '');
      if (d.clear) {
        gmDel(KEY_AUTH_USER);
        gmDel(KEY_AUTH_PASS);
        gmDel(KEY_AUTO_LOGIN);
      } else if (user && pass) {
        gmSet(KEY_AUTH_USER, user);
        gmSet(KEY_AUTH_PASS, pass);
        gmSet(KEY_AUTO_LOGIN, d.autoLogin !== false);
      }
      announceReady();
    });

    // Nhận lệnh bắt đầu lấy mã từ nút "Bắt Đầu Lấy & Nạp" trong VoucherImportModal
    window.addEventListener('saleshub:pmh-start-job', (e) => {
      const d = e.detail || {};
      if (!d.requestId || !d.category || !d.pmhName || !d.storeCode) return;

      gmDel(KEY_JOB_RESULT);
      gmSet(KEY_PENDING_JOB, {
        requestId: String(d.requestId),
        category: String(d.category),
        pmhName: String(d.pmhName),
        storeCode: String(d.storeCode).trim(),
        quantity: Math.max(1, Math.min(50, Number(d.quantity) || 1)),
        autoSubmit: Boolean(d.autoSubmit),
        returnUrl: String(d.returnUrl || window.location.href),
        status: 'PENDING',
        createdAt: Date.now()
      });
    });

    // Theo dõi kết quả trả về từ tab Kho Tổng PMH
    const checkJobResult = () => {
      const result = gmGet(KEY_JOB_RESULT, null);
      if (!result || !result.requestId) return;
      if (Date.now() - Number(result.completedAt || 0) > JOB_TTL_MS) {
        gmDel(KEY_JOB_RESULT);
        return;
      }

      gmDel(KEY_JOB_RESULT);
      window.dispatchEvent(
        new CustomEvent('saleshub:pmh-codes-received', {
          detail: {
            requestId: result.requestId,
            codes: Array.isArray(result.codes) ? result.codes : [],
            errors: Array.isArray(result.errors) ? result.errors : undefined,
            autoSubmit: Boolean(result.autoSubmit),
            source: 'userscript'
          }
        })
      );
    };

    const checkCatalogUpdate = () => {
      const catalog = gmGet(KEY_CATALOG, null);
      if (!catalog) return;
      window.dispatchEvent(
        new CustomEvent('saleshub:pmh-catalog-updated', { detail: { catalog } })
      );
    };

    setInterval(checkJobResult, 600);
    window.addEventListener('focus', () => {
      checkJobResult();
      checkCatalogUpdate();
      announceReady();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkJobResult();
        checkCatalogUpdate();
      }
    });

    setTimeout(announceReady, 200);
    setTimeout(checkJobResult, 350);
    return;
  }

  // =========================================================================
  // PHẦN 2: CHẠY TRÊN GOOGLE APPS SCRIPT (userCodeAppPanel iframe)
  // =========================================================================
  if (!isAppScriptHost()) return;

  // Frame ngoài cùng (script.google.com) lắng nghe tín hiệu đóng tab từ iframe bên trong
  // (vì iframe sandboxed không được phép gọi window.top.close())
  if (window === window.top && location.hostname.includes('script.google.com')) {
    setInterval(() => {
      const sig = gmGet(KEY_CLOSE_SIGNAL, null);
      if (!sig || !sig.at) return;
      if (Date.now() - Number(sig.at) > 60000) {
        gmDel(KEY_CLOSE_SIGNAL);
        return;
      }
      gmDel(KEY_CLOSE_SIGNAL);
      try {
        window.close();
      } catch (_e) {}
      // Nếu trình duyệt mobile không cho tự đóng tab thì chuyển hướng thẳng về SalesHub
      setTimeout(() => {
        if (sig.returnUrl) {
          location.href = sig.returnUrl;
        }
      }, 450);
    }, 350);
  }

  function isPmhFormFrame() {
    const text = (document.body?.innerText || '').toLowerCase();
    return (
      text.includes('nhóm ngành hàng') ||
      text.includes('tên pmh') ||
      text.includes('lấy code pmh') ||
      text.includes('đăng nhập lấy pmh')
    );
  }

  function showBanner(msg, type = 'info') {
    let el = document.getElementById('saleshub-pmh-banner');
    if (!el) {
      el = document.createElement('div');
      el.id = 'saleshub-pmh-banner';
      el.style.cssText =
        'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:999999;' +
        'max-width:92vw;padding:10px 14px;border-radius:12px;font-family:system-ui,-apple-system,sans-serif;' +
        'font-size:12px;font-weight:700;box-shadow:0 10px 25px rgba(15,23,42,.25);border:1px solid;' +
        'text-align:center;line-height:1.35;';
      document.body.appendChild(el);
    }
    if (type === 'success') {
      el.style.background = '#ecfdf5';
      el.style.color = '#065f46';
      el.style.borderColor = '#6ee7b7';
    } else if (type === 'error') {
      el.style.background = '#fff1f2';
      el.style.color = '#9f1239';
      el.style.borderColor = '#fda4af';
    } else {
      el.style.background = '#eff6ff';
      el.style.color = '#1e3a8a';
      el.style.borderColor = '#93c5fd';
    }
    el.textContent = msg;
  }

  function setNativeInputValue(el, value) {
    const setter =
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set ||
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function findSelectByHint(hints) {
    const selects = Array.from(document.querySelectorAll('select'));
    for (const sel of selects) {
      const labelEl = sel.id ? document.querySelector(`label[for="${sel.id}"]`) : null;
      const nearby = (
        (labelEl?.textContent || '') +
        ' ' +
        (sel.getAttribute('aria-label') || '') +
        ' ' +
        (sel.closest('div, label, td, tr, section')?.textContent || '').slice(0, 120) +
        ' ' +
        (sel.options?.[0]?.textContent || '')
      ).toLowerCase();
      if (hints.some((h) => nearby.includes(h))) return sel;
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
    return (
      inputs.find((inp) => {
        const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
        const aria = (inp.getAttribute('aria-label') || '').toLowerCase();
        const parent = (inp.closest('div, label, td, tr')?.textContent || '').toLowerCase().slice(0, 120);
        return ph.includes('mã st') || aria.includes('mã st') || parent.includes('mã st đã dùng');
      }) || null
    );
  }

  function findFetchButton() {
    const btns = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"]'));
    return (
      btns.find((b) => ((b.textContent || b.value || '').trim().toLowerCase()).includes('lấy code pmh')) ||
      null
    );
  }

  function findLoginElements() {
    const inputs = Array.from(document.querySelectorAll('input'));
    const userInp =
      inputs.find((inp) => {
        const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
        const nm = (inp.getAttribute('name') || '').toLowerCase();
        const id = (inp.id || '').toLowerCase();
        const p = (inp.closest('div, label, td, tr')?.textContent || '').toLowerCase().slice(0, 80);
        return (
          inp.type !== 'password' &&
          (ph.includes('nhập user') || ph.includes('user') || nm.includes('user') || id.includes('user') || p.includes('user'))
        );
      }) || null;

    const passInp =
      inputs.find((inp) => {
        const ph = (inp.getAttribute('placeholder') || '').toLowerCase();
        return inp.type === 'password' || ph.includes('mật khẩu') || ph.includes('password');
      }) || null;

    const btns = Array.from(document.querySelectorAll('button, input[type="submit"], input[type="button"]'));
    const loginBtn =
      btns.find((b) => ((b.textContent || b.value || '').trim().toLowerCase()).includes('đăng nhập')) ||
      null;

    return { userInp, passInp, loginBtn };
  }

  function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0 || el.offsetParent !== null;
  }

  function isOnLoginScreen() {
    const { userInp, passInp, loginBtn } = findLoginElements();
    return Boolean(passInp && loginBtn && isVisible(passInp) && isVisible(loginBtn) && (!userInp || isVisible(userInp)));
  }

  function isLoggedIn() {
    if (isOnLoginScreen()) return false;
    const catSel = findCategorySelect();
    const fetchBtn = findFetchButton();
    return Boolean(catSel && fetchBtn && isVisible(catSel) && isVisible(fetchBtn));
  }

  function getSelectOptions(sel) {
    if (!sel) return [];
    return Array.from(sel.options)
      .map((o) => ({ value: o.value, label: (o.textContent || '').trim() }))
      .filter((o) => o.value && !o.label.startsWith('--'));
  }

  function setSelectValue(sel, valueOrLabel) {
    if (!sel) return false;
    const normTarget = String(valueOrLabel || '').trim().toLowerCase();
    const target = Array.from(sel.options).find((opt) => {
      const v = String(opt.value || '').trim().toLowerCase();
      const t = String(opt.textContent || '').trim().toLowerCase();
      return v === normTarget || t === normTarget || t.includes(normTarget);
    });
    if (!target) return false;
    sel.value = target.value;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function syncCatalog() {
    const catSel = findCategorySelect();
    const pmhSel = findPmhNameSelect();
    if (!catSel) return;
    const categories = getSelectOptions(catSel);
    if (categories.length === 0) return;
    const prev = gmGet(KEY_CATALOG, { categories: [], byCategory: {}, updatedAt: 0 });
    const byCategory = { ...(prev?.byCategory || {}) };
    const selectedCat = catSel.value;
    const pmhOpts = getSelectOptions(pmhSel);
    if (selectedCat && pmhOpts.length > 0) {
      byCategory[selectedCat] = pmhOpts;
    }
    gmSet(KEY_CATALOG, {
      categories,
      byCategory,
      updatedAt: Date.now()
    });
  }

  function waitForCategoryOptions(timeoutMs = 10000) {
    return new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        const opts = getSelectOptions(findCategorySelect());
        if (opts.length > 0 || Date.now() - start >= timeoutMs) {
          resolve(opts);
          return;
        }
        setTimeout(check, 200);
      };
      setTimeout(check, 200);
    });
  }

  function waitForPmhOptions(timeoutMs = 6000) {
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

  function extractCodeCandidates(text) {
    const matches = (text || '').match(/\b[A-Z0-9][A-Z0-9_-]{5,32}\b/g) || [];
    return matches.filter((tok) => {
      if (IGNORED_WORDS.has(tok)) return false;
      if (/^\d{1,5}$/.test(tok)) return false;
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(tok)) return false;
      return /[A-Z]/.test(tok) || tok.length >= 8;
    });
  }

  function waitForNewCode(previousTokensSet, timeoutMs = 15000) {
    return new Promise((resolve) => {
      let settled = false;
      let poll = null;

      const finish = (result) => {
        if (settled) return;
        settled = true;
        observer.disconnect();
        clearTimeout(timer);
        if (poll) clearInterval(poll);
        resolve(result);
      };

      const scanText = (text) => {
        const fresh = extractCodeCandidates(text).find((c) => !previousTokensSet.has(c));
        if (fresh) finish({ ok: true, code: fresh });
      };

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'childList') {
            m.addedNodes.forEach((n) => {
              const t = n.textContent || '';
              if (t.trim()) scanText(t);
            });
          } else if (m.type === 'characterData') {
            const t = m.target.textContent || '';
            if (t.trim()) scanText(t);
          }
        }
      });

      observer.observe(document.body, { childList: true, subtree: true, characterData: true });

      poll = setInterval(() => {
        const vals = Array.from(document.querySelectorAll('input, textarea'))
          .map((el) => el.value || '')
          .join(' ');
        scanText(vals + ' ' + (document.body?.innerText || ''));
      }, 400);

      const timer = setTimeout(() => {
        finish({ ok: false, error: 'Hết thời gian chờ (15s) nhưng chưa nhận được mã mới.' });
      }, timeoutMs);
    });
  }

  async function runPendingJobIfAny() {
    const job = gmGet(KEY_PENDING_JOB, null);
    if (!job || job.status !== 'PENDING') return;
    if (Date.now() - Number(job.createdAt || 0) > JOB_TTL_MS) {
      gmDel(KEY_PENDING_JOB);
      return;
    }

    // Đánh dấu đang chạy để tránh chạy trùng 2 lần
    gmSet(KEY_PENDING_JOB, { ...job, status: 'RUNNING' });
    showBanner(`SalesHub PMH Sync: Đang chuẩn bị lấy ${job.quantity} mã "${job.pmhName}"...`);

    if (!isLoggedIn()) {
      const user = String(gmGet(KEY_AUTH_USER, '') || '').trim();
      const pass = String(gmGet(KEY_AUTH_PASS, '') || '');
      const autoLogin = Boolean(gmGet(KEY_AUTO_LOGIN, false));
      if (autoLogin && user && pass) {
        const { userInp, passInp, loginBtn } = findLoginElements();
        if (userInp && passInp && loginBtn) {
          showBanner('Đang tự động đăng nhập Kho Tổng PMH...');
          setNativeInputValue(userInp, user);
          setNativeInputValue(passInp, pass);
          loginBtn.click();
          const okLogin = await waitForLoggedIn(12000);
          if (!okLogin) {
            gmSet(KEY_JOB_RESULT, {
              requestId: job.requestId,
              codes: [],
              errors: ['Tự động đăng nhập thất bại (kiểm tra lại User / Mật khẩu).'],
              autoSubmit: job.autoSubmit,
              status: 'ERROR',
              completedAt: Date.now()
            });
            gmDel(KEY_PENDING_JOB);
            showBanner('Tự động đăng nhập thất bại — hãy kiểm tra User/Mật khẩu.', 'error');
            return;
          }
        }
      } else {
        showBanner('Chưa đăng nhập Kho Tổng. Hãy đăng nhập thủ công hoặc bật tự đăng nhập trong Tampermonkey.', 'error');
        // Giữ PENDING để sau khi user đăng nhập thủ công xong vẫn chạy tiếp
        gmSet(KEY_PENDING_JOB, { ...job, status: 'PENDING' });
        const loggedInManually = await waitForLoggedIn(60000);
        if (!loggedInManually) return;
        gmSet(KEY_PENDING_JOB, { ...job, status: 'RUNNING' });
      }
    }

    showBanner('Đang chờ danh sách Nhóm Ngành Hàng tải xong...');
    await waitForCategoryOptions(10000);
    syncCatalog();

    const catSel = findCategorySelect();
    if (!setSelectValue(catSel, job.category)) {
      gmSet(KEY_JOB_RESULT, {
        requestId: job.requestId,
        codes: [],
        errors: [`Không tìm thấy Nhóm Ngành Hàng "${job.category}".`],
        autoSubmit: job.autoSubmit,
        status: 'ERROR',
        completedAt: Date.now()
      });
      gmDel(KEY_PENDING_JOB);
      showBanner(`Không tìm thấy Nhóm Ngành Hàng "${job.category}".`, 'error');
      return;
    }

    await waitForPmhOptions(6000);
    syncCatalog();

    const pmhSel = findPmhNameSelect();
    if (!setSelectValue(pmhSel, job.pmhName)) {
      gmSet(KEY_JOB_RESULT, {
        requestId: job.requestId,
        codes: [],
        errors: [`Không tìm thấy Tên PMH "${job.pmhName}".`],
        autoSubmit: job.autoSubmit,
        status: 'ERROR',
        completedAt: Date.now()
      });
      gmDel(KEY_PENDING_JOB);
      showBanner(`Không tìm thấy Tên PMH "${job.pmhName}".`, 'error');
      return;
    }

    const storeInp = findStoreCodeInput();
    const fetchBtn = findFetchButton();
    if (!storeInp || !fetchBtn) {
      gmSet(KEY_JOB_RESULT, {
        requestId: job.requestId,
        codes: [],
        errors: ['Không tìm thấy ô Mã ST hoặc nút Lấy Code PMH.'],
        autoSubmit: job.autoSubmit,
        status: 'ERROR',
        completedAt: Date.now()
      });
      gmDel(KEY_PENDING_JOB);
      showBanner('Không tìm thấy ô Mã ST hoặc nút Lấy Code PMH.', 'error');
      return;
    }

    setNativeInputValue(storeInp, job.storeCode);

    const qty = Math.max(1, Math.min(50, Number(job.quantity) || 1));
    const codes = [];
    const errors = [];

    for (let i = 0; i < qty; i++) {
      showBanner(`Đang lấy mã ${i + 1}/${qty}: "${job.pmhName}"...`);
      const prevText =
        (document.body?.innerText || '') +
        ' ' +
        Array.from(document.querySelectorAll('input, textarea')).map((el) => el.value || '').join(' ');
      const prevTokens = new Set(extractCodeCandidates(prevText));
      codes.forEach((c) => prevTokens.add(c));

      fetchBtn.click();
      const res = await waitForNewCode(prevTokens, 15000);
      if (!res.ok) {
        errors.push(`Lần ${i + 1}: ${res.error}`);
        break;
      }
      if (!codes.includes(res.code)) codes.push(res.code);
      if (i + 1 < qty) await delay(700);
    }

    gmSet(KEY_JOB_RESULT, {
      requestId: job.requestId,
      codes,
      errors: errors.length > 0 ? errors : undefined,
      autoSubmit: job.autoSubmit,
      status: codes.length > 0 ? 'DONE' : 'ERROR',
      completedAt: Date.now()
    });
    gmDel(KEY_PENDING_JOB);

    if (codes.length > 0) {
      showBanner(`✅ Đã lấy xong ${codes.length} mã! Đang quay về SalesHub...`, 'success');
      // Bắn tín hiệu cho frame ngoài (script.google.com) đóng tab / chuyển về SalesHub
      gmSet(KEY_CLOSE_SIGNAL, {
        at: Date.now(),
        returnUrl: job.returnUrl || ''
      });
      await delay(500);
      try {
        window.close();
      } catch (_e) {}
      // Nút dự phòng nếu trình duyệt vẫn giữ tab hiện tại
      const bannerEl = document.getElementById('saleshub-pmh-banner');
      if (bannerEl && job.returnUrl) {
        bannerEl.style.cursor = 'pointer';
        bannerEl.textContent = `✅ Đã lấy xong ${codes.length} mã — Chạm vào đây để quay lại SalesHub`;
        bannerEl.onclick = () => {
          try {
            window.close();
          } catch (_e) {}
          try {
            window.top.location.href = job.returnUrl;
          } catch (_e) {
            window.open(job.returnUrl, '_blank');
          }
        };
      }
    } else {
      showBanner(errors[0] || 'Không lấy được mã nào.', 'error');
    }
  }

  function bootstrapAppScript(maxWaitMs = 9000) {
    const start = Date.now();
    const tick = async () => {
      if (!isPmhFormFrame()) {
        if (Date.now() - start < maxWaitMs) setTimeout(tick, 400);
        return;
      }

      if (isLoggedIn()) {
        syncCatalog();
        const catSel = findCategorySelect();
        if (catSel && !catSel.dataset.saleshubWatched) {
          catSel.dataset.saleshubWatched = '1';
          catSel.addEventListener('change', () => setTimeout(syncCatalog, 800));
        }
        await runPendingJobIfAny();
        return;
      }

      // Chưa đăng nhập: nếu có job đang chờ thì runPendingJobIfAny xử lý login + chạy job
      const job = gmGet(KEY_PENDING_JOB, null);
      if (job && job.status === 'PENDING') {
        await runPendingJobIfAny();
        return;
      }

      // Không có job: vẫn tự đăng nhập 1 lần nếu user bật auto-login
      if (!window.__SALESHUB_US_AUTO_LOGIN_TRIED__) {
        const autoLogin = Boolean(gmGet(KEY_AUTO_LOGIN, false));
        const user = String(gmGet(KEY_AUTH_USER, '') || '').trim();
        const pass = String(gmGet(KEY_AUTH_PASS, '') || '');
        if (autoLogin && user && pass) {
          const { userInp, passInp, loginBtn } = findLoginElements();
          if (userInp && passInp && loginBtn) {
            window.__SALESHUB_US_AUTO_LOGIN_TRIED__ = true;
            setNativeInputValue(userInp, user);
            setNativeInputValue(passInp, pass);
            loginBtn.click();
            const okLogin = await waitForLoggedIn(9000);
            if (okLogin) syncCatalog();
          }
        }
      }
    };

    setTimeout(tick, 450);
  }

  bootstrapAppScript(9000);
})();
