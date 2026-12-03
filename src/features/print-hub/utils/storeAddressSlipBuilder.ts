import type { StoreAddressSlipConfig, StoreAddressSlipDensity } from '../types';
import { escapeHtml } from './printDocumentHelper';
import { generateQrDataUrl } from './qrGenerator';

export const DEFAULT_STORE_ADDRESS_SLIP_CONFIG: StoreAddressSlipConfig = {
  categoryLine: 'Điện Thoại - Laptop - Phụ kiện',
  promoLabel: 'RẺ HƠN tại',
  storeTitle: 'SIÊU THỊ 290 TRƯƠNG CÔNG ĐỊNH',
  storeAddress: '290 Trương Công Định',
  note: '(Vòng xoay ngã 5)',
  phone: '0979.029.248',
  qrUrl: 'https://zalo.me/',
  density: 18,
};

interface DensityLayoutMetrics {
  rows: number;
  gapPx: number;
  cardHeightPx: number;
  padY: number;
  padX: number;
  partGapPx: number;
  catSize: number;
  promoSize: number;
  storeSize: number;
  addrSize: number;
  noteSize: number;
  phoneSize: number;
  qrSizePx: number;
}

function getLayoutMetrics(density: StoreAddressSlipDensity): DensityLayoutMetrics {
  if (density === 16) {
    return {
      rows: 8,
      gapPx: 8,
      cardHeightPx: 120,
      padY: 5,
      padX: 10,
      partGapPx: 8,
      catSize: 11.5,
      promoSize: 11,
      storeSize: 13.5,
      addrSize: 11.5,
      noteSize: 10,
      phoneSize: 15,
      qrSizePx: 94,
    };
  }
  if (density === 20) {
    return {
      rows: 10,
      gapPx: 6,
      cardHeightPx: 96,
      padY: 4,
      padX: 8,
      partGapPx: 5,
      catSize: 10,
      promoSize: 9.5,
      storeSize: 11.5,
      addrSize: 10,
      noteSize: 9,
      phoneSize: 13,
      qrSizePx: 80,
    };
  }
  // Mặc định 18 phiếu (2x9) cân đối nhất cho khổ A4 dọc
  return {
    rows: 9,
    gapPx: 7,
    cardHeightPx: 106,
    padY: 5,
    padX: 9,
    partGapPx: 6,
    catSize: 11,
    promoSize: 10.5,
    storeSize: 12.5,
    addrSize: 11,
    noteSize: 9.5,
    phoneSize: 14,
    qrSizePx: 86,
  };
}

export function getStoreAddressSlipScopedCss(density: StoreAddressSlipDensity = 18): string {
  const m = getLayoutMetrics(density);
  return `
#sal-print-paper .sas-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${m.gapPx}px 10px;
  width: 100%;
  box-sizing: border-box;
}
#sal-print-paper .sas-card {
  height: ${m.cardHeightPx}px;
  border: 1.5px solid #0f172a;
  outline: 1px dashed #94a3b8;
  outline-offset: 2px;
  background: #ffffff;
  padding: ${m.padY}px ${m.padX}px;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) ${m.qrSizePx + 6}px;
  align-items: center;
  gap: 6px;
  font-family: 'Roboto', 'Segoe UI', Arial, sans-serif;
  color: #000000;
  overflow: hidden;
  page-break-inside: avoid;
  break-inside: avoid;
}
#sal-print-paper .sas-info {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  min-width: 0;
  gap: ${m.partGapPx}px;
}
#sal-print-paper .sas-part {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1.5px;
  min-width: 0;
  max-width: 100%;
}
#sal-print-paper .sas-part > div {
  max-width: 100%;
}
#sal-print-paper .sas-cat {
  font-size: ${m.catSize}px;
  font-weight: 700;
  line-height: 1.15;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#sal-print-paper .sas-promo {
  font-size: ${m.promoSize}px;
  font-weight: 800;
  line-height: 1.15;
  color: #1e293b;
}
#sal-print-paper .sas-store {
  font-size: ${m.storeSize}px;
  font-weight: 900;
  line-height: 1.15;
  text-transform: uppercase;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#sal-print-paper .sas-addr {
  font-size: ${m.addrSize}px;
  font-weight: 700;
  line-height: 1.15;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#sal-print-paper .sas-note {
  font-size: ${m.noteSize}px;
  font-weight: 600;
  font-style: italic;
  line-height: 1.15;
  color: #334155;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#sal-print-paper .sas-phone {
  font-size: ${m.phoneSize}px;
  font-weight: 900;
  line-height: 1.15;
  letter-spacing: 0.2px;
  color: #000000;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
#sal-print-paper .sas-qr-col {
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${m.qrSizePx + 6}px;
  height: 100%;
}
#sal-print-paper .sas-qr-img {
  width: ${m.qrSizePx}px;
  height: ${m.qrSizePx}px;
  object-fit: contain;
  display: block;
  background: #ffffff;
}
#sal-print-paper .sas-qr-empty {
  width: ${m.qrSizePx}px;
  height: ${m.qrSizePx}px;
  border: 1px dashed #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 700;
  color: #94a3b8;
  text-align: center;
  padding: 4px;
  box-sizing: border-box;
}
`;
}

export async function renderStoreAddressSlipSheetHtml(
  config: StoreAddressSlipConfig
): Promise<string> {
  const density: StoreAddressSlipDensity =
    config.density === 16 || config.density === 20 ? config.density : 18;
  const trimmedUrl = (config.qrUrl || '').trim();
  const qrDataUrl = trimmedUrl ? await generateQrDataUrl(trimmedUrl, 220) : '';

  const categoryLine = escapeHtml((config.categoryLine || '').trim());
  const promoLabel = escapeHtml((config.promoLabel || '').trim());
  const storeTitle = escapeHtml((config.storeTitle || '').trim());
  const storeAddress = escapeHtml((config.storeAddress || '').trim());
  const note = escapeHtml((config.note || '').trim());
  const phone = escapeHtml((config.phone || '').trim());

  const qrBlock = qrDataUrl
    ? `<img class="sas-qr-img" src="${qrDataUrl}" alt="QR Liên Hệ ST" />`
    : `<div class="sas-qr-empty">Nhập URL<br/>tạo QR</div>`;

  const part1Html =
    categoryLine || promoLabel
      ? `<div class="sas-part sas-part-1">
          ${categoryLine ? `<div class="sas-cat">${categoryLine}</div>` : ''}
          ${promoLabel ? `<div class="sas-promo">${promoLabel}</div>` : ''}
        </div>`
      : '';

  const part2Html =
    storeTitle || storeAddress || note
      ? `<div class="sas-part sas-part-2">
          ${storeTitle ? `<div class="sas-store">${storeTitle}</div>` : ''}
          ${storeAddress ? `<div class="sas-addr">${storeAddress}</div>` : ''}
          ${note ? `<div class="sas-note">${note}</div>` : ''}
        </div>`
      : '';

  const part3Html = phone
    ? `<div class="sas-part sas-part-3">
        <div class="sas-phone">${phone}</div>
      </div>`
    : '';

  const cardHtml = `
    <div class="sas-card">
      <div class="sas-info">
        ${part1Html}
        ${part2Html}
        ${part3Html}
      </div>
      <div class="sas-qr-col">${qrBlock}</div>
    </div>
  `;

  const cards = Array.from({ length: density }, () => cardHtml).join('');
  return `<div class="sas-grid">${cards}</div>`;
}
