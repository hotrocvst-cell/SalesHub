import type { FifoEntryRow, FifoPrintConfig } from '../types';
import { escapeHtml } from './printDocumentHelper';

export function getTodayMmDd(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${m}/${day}`;
}

export function getDefaultFifoConfig(): FifoPrintConfig {
  const mmdd = getTodayMmDd();
  const defaultColors = ['Đen', 'Trắng', 'Bạc', 'Xanh', 'Vàng', 'Hồng', 'Tím'];
  const rows: FifoEntryRow[] = defaultColors.map((color, idx) => ({
    id: `fifo_def_${idx}`,
    dateStr: mmdd,
    color,
    quantity: 0,
    note: '',
  }));
  return {
    startPosition: 1,
    rows,
  };
}

/**
 * CSS chuẩn 1:1 theo https://mientay2.pro/in-online/work/tem/fifo/
 * - 6 hàng x 8 cột = 48 tem tròn / trang A4
 * - Đường kính tem: 76px x 78px, lề từng cột f1..f7: 10, 14, 12, 15, 15, 15, 15px
 * - Font Lobster 21px cho ngày FIFO, 13px màu sắc, 12px dung lượng
 */
export const FIFO_SCOPED_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Lobster&display=swap');

#sal-print-paper .paper_content,
#sal-print-paper.fifo-root {
  padding-top: 24px;
}
#sal-print-paper .fifo-page {
  width: 735px;
  border: 1px solid transparent;
  margin: 0 auto;
}
#sal-print-paper .fifo-page:not(:last-child) {
  border-bottom: 1px dashed #cbd5e1;
  padding-bottom: 24px;
  margin-bottom: 24px;
  page-break-after: always;
  break-after: page;
}
#sal-print-paper .zrow {
  margin-top: 16px;
  white-space: nowrap;
}
#sal-print-paper .fifo {
  display: inline-block;
  width: 76px;
  height: 78px;
  border-radius: 50%;
  -moz-border-radius: 50%;
  -webkit-border-radius: 50%;
  border: 1px dashed #000000;
  vertical-align: top;
  overflow: hidden;
  box-sizing: border-box;
}
#sal-print-paper .f1 { margin-right: 10px; }
#sal-print-paper .f2 { margin-right: 14px; }
#sal-print-paper .f3 { margin-right: 12px; }
#sal-print-paper .f4 { margin-right: 15px; }
#sal-print-paper .f5 { margin-right: 15px; }
#sal-print-paper .f6 { margin-right: 15px; }
#sal-print-paper .f7 { margin-right: 15px; }
#sal-print-paper .f8 { margin-right: 0; }
#sal-print-paper .fifo .txt {
  width: 100%;
  border: none;
  text-align: center;
  background: transparent;
  padding: 0;
  margin: 0;
  outline: none;
  display: block;
  color: #000000;
}
#sal-print-paper .fifo .date {
  font-family: 'Lobster', cursive !important;
  margin-top: 8.5px;
  font-size: 21px;
  font-weight: 700;
  line-height: 1.15;
}
#sal-print-paper .fifo .color {
  font-family: 'Bai Jamjuree', 'Roboto', Arial, sans-serif;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.15;
}
#sal-print-paper .fifo .note {
  font-family: 'Bai Jamjuree', 'Roboto', Arial, sans-serif;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.15;
}
@media print {
  @page {
    size: A4 portrait;
    margin: 0;
  }
  body {
    padding: 0 !important;
  }
  #sal-print-paper {
    width: 780px !important;
    min-height: auto !important;
    margin: 0 auto !important;
    transform: none !important;
  }
  #sal-print-paper .paper_content {
    width: 738px !important;
    margin: 0 auto !important;
    padding-top: 24px !important;
  }
  #sal-print-paper .fifo {
    border: 1px solid transparent !important;
  }
  #sal-print-paper .fifo-page:not(:last-child) {
    border-bottom: none !important;
    padding-bottom: 0 !important;
    margin-bottom: 0 !important;
  }
}
`;

export function renderFifoSheetHtml(config: FifoPrintConfig): string {
  const startPos = Math.max(1, Math.min(48, Math.floor(Number(config.startPosition) || 1)));
  const expanded: Array<{ dateStr: string; color: string; note: string }> = [];

  (config.rows || []).forEach((r) => {
    const qty = Math.max(0, Math.floor(Number(r.quantity) || 0));
    for (let k = 0; k < qty; k++) {
      expanded.push({
        dateStr: r.dateStr.trim(),
        color: r.color.trim(),
        note: r.note.trim(),
      });
    }
  });

  const totalSlotsNeeded = Math.max(48, startPos - 1 + expanded.length);
  const pageCount = Math.ceil(totalSlotsNeeded / 48);
  const pagesHtml: string[] = [];

  for (let p = 0; p < pageCount; p++) {
    const rowsHtml: string[] = [];
    for (let r = 0; r < 6; r++) {
      const cellsHtml: string[] = [];
      for (let c = 0; c < 8; c++) {
        const globalIdx = p * 48 + r * 8 + c; // 0-based
        const dataIdx = globalIdx - (startPos - 1);
        const item = dataIdx >= 0 && dataIdx < expanded.length ? expanded[dataIdx] : null;
        const fClass = `f${c + 1}`;
        cellsHtml.push(`
          <div class="fifo ${fClass}">
            <input type="text" class="txt date" value="${escapeHtml(item?.dateStr || '')}" />
            <input type="text" class="txt color" value="${escapeHtml(item?.color || '')}" />
            <input type="text" class="txt note" value="${escapeHtml(item?.note || '')}" />
          </div>
        `);
      }
      rowsHtml.push(`<div class="zrow">${cellsHtml.join('')}</div>`);
    }
    pagesHtml.push(`<div class="fifo-page">${rowsHtml.join('')}</div>`);
  }

  return pagesHtml.join('');
}
