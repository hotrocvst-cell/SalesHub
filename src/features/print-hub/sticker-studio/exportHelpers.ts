import { buildReportImageFileName } from '../../../shared/utils/exportImage';
import { renderStickerSvgString } from './svgRenderer';
import type {
  StickerBrandConfig,
  StickerContentData,
  StickerLayoutMetrics,
  StickerPrintConfig,
  StickerStyleConfig,
  StickerTemplate,
} from './types';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadStickerPng(params: {
  template: StickerTemplate;
  content: StickerContentData;
  style: StickerStyleConfig;
  brand: StickerBrandConfig;
  metrics: StickerLayoutMetrics;
  storeName: string;
}): Promise<void> {
  const svg = renderStickerSvgString({
    template: params.template,
    content: params.content,
    style: params.style,
    brand: params.brand,
    widthMm: params.metrics.stickerWidthMm,
    heightMm: params.metrics.stickerHeightMm,
    responsive: false,
  });

  // 1mm ≈ 11.811px ở 300 DPI -> giới hạn tối đa 2400px cạnh dài để sắc nét và nhanh
  const pxPerMm = 10;
  const targetW = Math.min(2400, Math.max(800, Math.round(params.metrics.stickerWidthMm * pxPerMm)));
  const targetH = Math.min(2400, Math.max(800, Math.round(params.metrics.stickerHeightMm * pxPerMm)));

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể render ảnh PNG từ SVG'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không khởi tạo được canvas 2D');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Xuất PNG thất bại'))), 'image/png', 1);
    });

    const filename = buildReportImageFileName('Sticker_Studio', params.storeName);
    triggerDownload(pngBlob, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function printStickerSheets(params: {
  template: StickerTemplate;
  content: StickerContentData;
  style: StickerStyleConfig;
  brand: StickerBrandConfig;
  printConfig: StickerPrintConfig;
  metrics: StickerLayoutMetrics;
}) {
  const { template, content, style, brand, printConfig, metrics } = params;
  const svgItem = renderStickerSvgString({
    template,
    content,
    style,
    brand,
    widthMm: metrics.stickerWidthMm,
    heightMm: metrics.stickerHeightMm,
    responsive: true,
  });

  const pagesHtml: string[] = [];
  let remaining = metrics.totalCount;

  for (let p = 0; p < metrics.totalPages; p++) {
    const countOnPage = Math.min(metrics.perPage, remaining);
    remaining -= countOnPage;

    const cells: string[] = [];
    for (let i = 0; i < countOnPage; i++) {
      cells.push(`
        <div class="sticker-cell" style="
          width: ${metrics.stickerWidthMm}mm;
          height: ${metrics.stickerHeightMm}mm;
          ${printConfig.showCutLines ? 'outline: 0.35mm dashed #94a3b8; outline-offset: 0.4mm;' : ''}
        ">
          ${svgItem}
        </div>
      `);
    }

    pagesHtml.push(`
      <section class="print-sheet" style="
        width: ${metrics.paperWidthMm}mm;
        height: ${metrics.paperHeightMm}mm;
        padding: ${printConfig.marginMm}mm;
        gap: ${printConfig.gapMm}mm;
        grid-template-columns: repeat(${metrics.cols}, ${metrics.stickerWidthMm}mm);
        grid-template-rows: repeat(${metrics.rows}, ${metrics.stickerHeightMm}mm);
      ">
        ${cells.join('')}
      </section>
    `);
  }

  const origin = window.location.origin;
  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Sticker Studio — ${template.name}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800;900&family=Lexend:wght@600;700;800;900&family=Montserrat:wght@600;700;800;900&family=Oswald:wght@600;700&display=swap');
    @font-face { font-family: 'UTM-Avo'; src: url('${origin}/fonts/UTM-Avo.ttf') format('truetype'); font-weight: normal; }
    @font-face { font-family: 'UTM-Avo'; src: url('${origin}/fonts/UTM-AvoBold.ttf') format('truetype'); font-weight: bold; }
    @font-face { font-family: 'UTM-Colossalis'; src: url('${origin}/print-assets/fonts/UTM-Colossalis.ttf') format('truetype'); }
    @page {
      size: ${metrics.paperWidthMm}mm ${metrics.paperHeightMm}mm;
      margin: 0;
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; background: #e2e8f0; }
    .print-sheet {
      background: #ffffff;
      margin: 8mm auto;
      display: grid;
      justify-content: center;
      align-content: start;
      box-shadow: 0 4px 20px rgba(15, 23, 42, 0.15);
      page-break-after: always;
      overflow: hidden;
    }
    .print-sheet:last-child { page-break-after: auto; }
    .sticker-cell { display: flex; align-items: center; justify-content: center; overflow: hidden; }
    @media print {
      html, body { background: #ffffff; }
      .print-sheet { margin: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  ${pagesHtml.join('')}
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 350);
    };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1024,height=768');
  if (!win) {
    alert('Trình duyệt đang chặn cửa sổ in popup. Vui lòng cho phép popup cho trang này.');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function formatVndInput(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return raw;
  const num = Number(digits);
  if (!Number.isFinite(num) || num <= 0) return raw;
  return `${num.toLocaleString('vi-VN')}đ`;
}

export function calcDiscountPercent(oldPrice: string, newPrice: string): string {
  const oldNum = Number(String(oldPrice || '').replace(/[^\d]/g, ''));
  const newNum = Number(String(newPrice || '').replace(/[^\d]/g, ''));
  if (!oldNum || !newNum || newNum >= oldNum) return '';
  const pct = Math.round(((oldNum - newNum) / oldNum) * 100);
  return `-${pct}%`;
}

