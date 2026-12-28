/**
 * Content script chạy trên SalesHub.
 * Nhận mảng mã PMH từ extension background và bắn CustomEvent vào VoucherImportModal.
 */

(function () {
  if (window.__SALESHUB_BRIDGE_LOADED__) return;
  window.__SALESHUB_BRIDGE_LOADED__ = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'SALESHUB_INJECT_CODES') {
      return false;
    }

    const codes = Array.isArray(message.codes)
      ? message.codes.map((c) => String(c || '').trim().toUpperCase()).filter(Boolean)
      : [];

    if (codes.length === 0) {
      sendResponse({ ok: false, error: 'Danh sách mã rỗng.' });
      return true;
    }

    // Kiểm tra xem ô nhập mã trong modal Nạp Thêm có đang mở không
    const textarea = document.getElementById('voucher-import-codes');
    if (!textarea) {
      sendResponse({
        ok: false,
        error: 'Hãy mở hộp thoại "Nạp Thêm" của đúng loại PMH trên SalesHub trước khi đẩy mã.'
      });
      return true;
    }

    window.dispatchEvent(
      new CustomEvent('saleshub:pmh-codes-received', {
        detail: {
          codes,
          source: message.source || 'appscript-extension'
        }
      })
    );

    sendResponse({ ok: true, count: codes.length });
    return true;
  });
})();
