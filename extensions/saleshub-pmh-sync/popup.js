const connBadge = document.getElementById('connBadge');
const btnOpenTab = document.getElementById('btnOpenTab');
const btnRefresh = document.getElementById('btnRefresh');
const catSelect = document.getElementById('catSelect');
const pmhSelect = document.getElementById('pmhSelect');
const storeInput = document.getElementById('storeInput');
const qtyInput = document.getElementById('qtyInput');
const btnFetchPush = document.getElementById('btnFetchPush');
const statusBox = document.getElementById('statusBox');
const codesBox = document.getElementById('codesBox');
const codesArea = document.getElementById('codesArea');
const btnCopyCodes = document.getElementById('btnCopyCodes');
const btnPushAgain = document.getElementById('btnPushAgain');
const loginUser = document.getElementById('loginUser');
const loginPass = document.getElementById('loginPass');
const autoLoginCheck = document.getElementById('autoLoginCheck');
const btnSaveAuth = document.getElementById('btnSaveAuth');
const btnClearAuth = document.getElementById('btnClearAuth');

let lastCodes = [];

function setStatus(msg, type = 'info') {
  statusBox.textContent = msg;
  statusBox.className = 'status show' + (type === 'error' ? ' error' : type === 'success' ? ' success' : '');
}

function setBadge(text, cls = '') {
  connBadge.textContent = text;
  connBadge.className = 'badge' + (cls ? ' ' + cls : '');
}

function sendBg(message) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(message, (res) => {
      resolve(res || { ok: false, error: 'Không kết nối được extension.' });
    });
  });
}

function populateSelect(selectEl, items, placeholder, selectedValue = '') {
  selectEl.innerHTML = '';
  const def = document.createElement('option');
  def.value = '';
  def.textContent = placeholder;
  selectEl.appendChild(def);

  items.forEach((it) => {
    const opt = document.createElement('option');
    opt.value = it.value;
    opt.textContent = it.label;
    if (selectedValue && (it.value === selectedValue || it.label === selectedValue)) {
      opt.selected = true;
    }
    selectEl.appendChild(opt);
  });
}

async function savePrefs() {
  await chrome.storage.local.set({
    storeCode: storeInput.value.trim(),
    lastCategory: catSelect.value,
    lastPmh: pmhSelect.value,
    lastQty: Number(qtyInput.value) || 1
  });
}

async function loadPrefs() {
  const data = await chrome.storage.local.get([
    'storeCode',
    'lastCategory',
    'lastPmh',
    'lastQty',
    'pmhLoginUser',
    'pmhLoginPass',
    'autoLoginEnabled'
  ]);
  if (data.storeCode) storeInput.value = data.storeCode;
  if (data.lastQty) qtyInput.value = data.lastQty;
  if (data.pmhLoginUser) loginUser.value = data.pmhLoginUser;
  if (data.pmhLoginPass) loginPass.value = data.pmhLoginPass;
  autoLoginCheck.checked = Boolean(data.autoLoginEnabled);
  return data;
}

async function tryAutoLogin(prefs) {
  const user = (prefs.pmhLoginUser || loginUser.value || '').trim();
  const pass = prefs.pmhLoginPass || loginPass.value || '';
  if (!prefs.autoLoginEnabled || !user || !pass) {
    return null;
  }
  setBadge('Đang đăng nhập...', 'warn');
  setStatus('Phiên Kho Tổng đã hết — đang tự động đăng nhập lại...');
  const loginRes = await sendBg({
    type: 'AUTO_LOGIN',
    username: user,
    password: pass
  });
  return loginRes;
}

async function refreshState(allowAutoLogin = true) {
  setBadge('Đang tải...');
  const prefs = await loadPrefs();
  let res = await sendBg({ type: 'GET_APPSCRIPT_STATE' });

  if (!res.ok) {
    setBadge(res.tabFound === false ? 'Chưa mở tab' : 'Cần F5 tab', 'warn');
    setStatus(
      res.error ||
        (res.tabFound === false
          ? 'Hãy bấm "Mở Kho Tổng" và đăng nhập trước.'
          : 'Đã thấy tab Kho Tổng nhưng chưa đọc được khung form. Hãy F5 tab Kho Tổng rồi bấm "Đồng bộ DS".'),
      'info'
    );
    return;
  }

  if (!res.isLoggedIn && allowAutoLogin) {
    const loginRes = await tryAutoLogin(prefs);
    if (loginRes) {
      if (loginRes.ok && loginRes.isLoggedIn) {
        res = loginRes;
        setStatus('Đã tự động đăng nhập lại Kho Tổng thành công!', 'success');
      } else {
        setBadge('Lỗi đăng nhập', 'warn');
        setStatus(loginRes.error || 'Tự đăng nhập thất bại.', 'error');
        return;
      }
    }
  }

  if (!res.isLoggedIn) {
    setBadge('Chưa đăng nhập', 'warn');
    setStatus('Tab Lấy Code PMH đang ở màn hình đăng nhập. Hãy đăng nhập hoặc bật "Cài đặt tự đăng nhập" bên dưới.', 'error');
    return;
  }

  setBadge('Đã kết nối', 'ok');
  const chosenCat = res.selectedCategory || prefs.lastCategory || '';
  populateSelect(catSelect, res.categories || [], '-- Chọn nhóm ngành hàng --', chosenCat);
  populateSelect(pmhSelect, res.pmhOptions || [], '-- Chọn tên PMH --', res.selectedPmh || prefs.lastPmh || '');

  if (!storeInput.value && res.storeCode) {
    storeInput.value = res.storeCode;
  }

  if ((res.pmhOptions || []).length === 0 && chosenCat) {
    const selRes = await sendBg({ type: 'SELECT_CATEGORY', category: chosenCat });
    if (selRes.ok) {
      populateSelect(pmhSelect, selRes.pmhOptions || [], '-- Chọn tên PMH --', prefs.lastPmh || '');
    }
  }
}

catSelect.addEventListener('change', async () => {
  await savePrefs();
  if (!catSelect.value) {
    populateSelect(pmhSelect, [], '-- Chọn tên PMH --');
    return;
  }
  setStatus('Đang tải danh sách Tên PMH theo nhóm...');
  const res = await sendBg({ type: 'SELECT_CATEGORY', category: catSelect.value });
  if (!res.ok) {
    setStatus(res.error || 'Không tải được Tên PMH.', 'error');
    return;
  }
  populateSelect(pmhSelect, res.pmhOptions || [], '-- Chọn tên PMH --');
  setStatus(`Đã tải ${(res.pmhOptions || []).length} loại PMH.`, 'success');
});

pmhSelect.addEventListener('change', savePrefs);
storeInput.addEventListener('change', savePrefs);
qtyInput.addEventListener('change', savePrefs);

btnOpenTab.addEventListener('click', async () => {
  await sendBg({ type: 'OPEN_APPSCRIPT_TAB' });
  const prefs = await loadPrefs();
  if (prefs.autoLoginEnabled && prefs.pmhLoginUser && prefs.pmhLoginPass) {
    setStatus('Đang mở Kho Tổng & tự động đăng nhập...');
    // Tự kiểm tra & đồng bộ danh sách PMH sau khi tab kịp tải
    let tries = 0;
    const pollSync = async () => {
      tries += 1;
      const res = await sendBg({ type: 'GET_APPSCRIPT_STATE' });
      if (res.ok && res.isLoggedIn) {
        await refreshState(false);
        return;
      }
      if (tries < 6) {
        setTimeout(pollSync, 1500);
      } else {
        setStatus('Đã mở tab Kho Tổng. Chờ tải xong rồi bấm "Đồng bộ DS".');
      }
    };
    setTimeout(pollSync, 1800);
  } else {
    setStatus('Đã mở tab Kho Tổng PMH. Đăng nhập (hoặc bật tự đăng nhập bên dưới) rồi bấm "Đồng bộ DS".');
  }
});

btnRefresh.addEventListener('click', refreshState);

btnFetchPush.addEventListener('click', async () => {
  const category = catSelect.value;
  const pmhName = pmhSelect.value;
  const storeCode = storeInput.value.trim();
  const quantity = Math.max(1, Math.min(50, Number(qtyInput.value) || 1));

  if (!category || !pmhName) {
    setStatus('Vui lòng chọn đủ Nhóm Ngành Hàng và Tên PMH.', 'error');
    return;
  }
  if (!storeCode) {
    setStatus('Vui lòng nhập Mã ST Đã Dùng (VD: 111).', 'error');
    return;
  }

  await savePrefs();
  btnFetchPush.disabled = true;
  setStatus(`Đang tự động lấy ${quantity} mã từ Kho Tổng PMH...`);

  try {
    // Kiểm tra phiên trước khi lấy mã; nếu hết phiên và đã bật tự đăng nhập thì tự login lại
    const stateRes = await sendBg({ type: 'GET_APPSCRIPT_STATE' });
    if (stateRes.ok && !stateRes.isLoggedIn) {
      const prefs = await loadPrefs();
      const loginRes = await tryAutoLogin(prefs);
      if (!loginRes || !loginRes.ok || !loginRes.isLoggedIn) {
        setStatus(
          loginRes?.error || 'Tab Lấy Code PMH đã đăng xuất. Hãy đăng nhập lại hoặc cấu hình tự đăng nhập bên dưới.',
          'error'
        );
        return;
      }
      setBadge('Đã kết nối', 'ok');
    }

    const fetchRes = await sendBg({
      type: 'FETCH_CODES_BATCH',
      category,
      pmhName,
      storeCode,
      quantity
    });

    if (!fetchRes.ok || !Array.isArray(fetchRes.codes) || fetchRes.codes.length === 0) {
      const errDetail = fetchRes.errors?.join('; ') || fetchRes.error || 'Không lấy được mã nào.';
      setStatus(errDetail, 'error');
      return;
    }

    lastCodes = fetchRes.codes;
    codesArea.value = lastCodes.join('\n');
    codesBox.classList.add('show');

    const pushRes = await sendBg({
      type: 'PUSH_CODES_TO_SALESHUB',
      codes: lastCodes,
      focusTab: true
    });

    if (pushRes.ok) {
      setStatus(
        `Đã lấy ${lastCodes.length} mã và đẩy thẳng vào ô Nạp Thêm trên SalesHub!${fetchRes.errors?.length ? ' (Lưu ý: ' + fetchRes.errors.join('; ') + ')' : ''}`,
        'success'
      );
    } else {
      setStatus(
        `Đã lấy được ${lastCodes.length} mã nhưng chưa đẩy vào SalesHub: ${pushRes.error}. Bạn có thể mở hộp thoại Nạp Thêm rồi bấm "Đẩy lại vào SalesHub".`,
        'error'
      );
    }
  } finally {
    btnFetchPush.disabled = false;
  }
});

btnCopyCodes.addEventListener('click', async () => {
  if (!codesArea.value) return;
  await navigator.clipboard.writeText(codesArea.value);
  setStatus('Đã copy danh sách mã vào clipboard!', 'success');
});

btnPushAgain.addEventListener('click', async () => {
  if (lastCodes.length === 0) return;
  const pushRes = await sendBg({
    type: 'PUSH_CODES_TO_SALESHUB',
    codes: lastCodes,
    focusTab: true
  });
  if (pushRes.ok) {
    setStatus(`Đã đẩy ${lastCodes.length} mã vào ô Nạp Thêm trên SalesHub!`, 'success');
  } else {
    setStatus(pushRes.error || 'Chưa đẩy được vào SalesHub.', 'error');
  }
});

btnSaveAuth.addEventListener('click', async () => {
  const user = loginUser.value.trim();
  const pass = loginPass.value;
  if (!user || !pass) {
    setStatus('Vui lòng nhập đủ User và Mật khẩu trước khi lưu.', 'error');
    return;
  }
  await chrome.storage.local.set({
    pmhLoginUser: user,
    pmhLoginPass: pass,
    autoLoginEnabled: autoLoginCheck.checked
  });
  setStatus('Đã lưu thông tin đăng nhập cục bộ trên trình duyệt này.', 'success');
});

btnClearAuth.addEventListener('click', async () => {
  loginUser.value = '';
  loginPass.value = '';
  autoLoginCheck.checked = false;
  await chrome.storage.local.remove(['pmhLoginUser', 'pmhLoginPass', 'autoLoginEnabled']);
  setStatus('Đã xóa thông tin đăng nhập đã lưu.', 'info');
});

refreshState();
