import type { TransferPackageConfig } from '../types';
import { escapeHtml } from './printDocumentHelper';

export function getTodayIsoDate(): string {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDefaultTransferPackageConfig(defaultSender = ''): TransferPackageConfig {
  return {
    noiGui: defaultSender,
    noiNhan: '',
    soHD: '',
    ngayThang: getTodayIsoDate(),
    tuKien: 1,
    denKien: 1,
    noiDung: 'CHUYỂN HÀNG',
  };
}

function formatDateDdMmYyyy(isoDate: string): string {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '';
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}-${m}-${y}`;
}

export const TRANSFER_PACKAGE_SCOPED_CSS = `
#sal-print-paper .tp-pages {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
#sal-print-paper .tp-page {
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #ffffff;
}
#sal-print-paper .tp-page:not(:last-child) {
  border-bottom: 2px dashed #cbd5e1;
  padding-bottom: 16px;
  page-break-after: always;
  break-after: page;
}
#sal-print-paper .tp-item {
  border: 3px solid #000000;
  background: #ffffff;
  page-break-inside: avoid;
  break-inside: avoid;
}
#sal-print-paper .tp-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-family: 'Roboto', Arial, sans-serif;
  color: #000000;
}
#sal-print-paper .tp-table td {
  border: 1px solid #000000;
  padding: 4px 8px;
  vertical-align: middle;
}
#sal-print-paper .tp-content {
  font-size: 26px;
  font-weight: 900;
  text-align: center;
  line-height: 1.2;
  min-height: 40px;
  text-transform: uppercase;
  word-break: break-word;
}
#sal-print-paper .tp-pkg-num {
  width: 22%;
  font-size: 38px;
  font-weight: 900;
  text-align: center;
  line-height: 1;
  letter-spacing: -0.5px;
}
#sal-print-paper .tp-doc {
  font-size: 13px;
  font-weight: 700;
  text-align: left;
}
#sal-print-paper .tp-route {
  font-size: 16px;
  font-weight: 800;
  text-align: left;
  line-height: 1.25;
  word-break: break-word;
}
#sal-print-paper .tp-label-cell {
  width: 22%;
  font-size: 12px;
  font-weight: 900;
  text-align: center;
  letter-spacing: 0.5px;
}
#sal-print-paper .tp-date-cell {
  width: 22%;
  font-size: 13px;
  font-weight: 800;
  text-align: center;
}
@media print {
  #sal-print-paper .tp-page:not(:last-child) {
    border-bottom: none !important;
    padding-bottom: 0 !important;
  }
}
`;

export function renderTransferPackageSheetHtml(config: TransferPackageConfig): string {
  const from = Math.max(1, Math.floor(Number(config.tuKien) || 1));
  const total = Math.max(from, Math.floor(Number(config.denKien) || from));
  const safeTotal = Math.min(from + 120, total); // Giới hạn an toàn tối đa 120 tem/lần in

  const noiGui = escapeHtml(config.noiGui.trim() || '...');
  const noiNhan = escapeHtml(config.noiNhan.trim() || '...');
  const soHD = escapeHtml(config.soHD.trim() || '...');
  const noiDung = escapeHtml(config.noiDung.trim() || 'CHUYỂN HÀNG');
  const formattedDate = escapeHtml(formatDateDdMmYyyy(config.ngayThang));

  const labelsPerPage = 6;
  const pages: string[] = [];
  let currentLabels: string[] = [];

  for (let i = from; i <= safeTotal; i++) {
    currentLabels.push(`
      <div class="tp-item">
        <table class="tp-table">
          <tr>
            <td style="width: 78%;">
              <div class="tp-content">${noiDung}</div>
            </td>
            <td class="tp-pkg-num" rowspan="2">${i}/${safeTotal}</td>
          </tr>
          <tr>
            <td class="tp-doc">Chứng từ: <span>${soHD}</span></td>
          </tr>
          <tr>
            <td class="tp-route">Từ: <span>${noiGui}</span></td>
            <td class="tp-label-cell">SỐ KIỆN</td>
          </tr>
          <tr>
            <td class="tp-route">Đến: <span>${noiNhan}</span></td>
            <td class="tp-date-cell">${formattedDate}</td>
          </tr>
        </table>
      </div>
    `);

    if (currentLabels.length === labelsPerPage || i === safeTotal) {
      pages.push(`<div class="tp-page">${currentLabels.join('')}</div>`);
      currentLabels = [];
    }
  }

  return `<div class="tp-pages">${pages.join('')}</div>`;
}
