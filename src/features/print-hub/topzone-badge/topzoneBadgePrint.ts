import html2canvas from 'html2canvas';
import { buildReportImageFileName } from '../../../shared/utils/exportImage';
import {
    BADGE_HEIGHT_MM,
    BADGE_WIDTH_MM,
    TOPZONE_BADGE_BG_SRC,
    type BadgeDraft,
} from './types';

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function buildBadgeInnerHtml(badge: BadgeDraft, origin: string): string {
    const displayName = (badge.fullName || '').trim().toUpperCase() || 'HỌ VÀ TÊN';
    const displayUser = (badge.userCode || '').trim().toUpperCase() || 'USER';
    const autoNameFactor =
        displayName.length > 22
            ? 0.72
            : displayName.length > 16
              ? 0.84
              : displayName.length > 12
                ? 0.94
                : 1;

    const nameSizeMm = (BADGE_WIDTH_MM * 0.108 * badge.nameScale * autoNameFactor).toFixed(2);
    const userSizeMm = (BADGE_WIDTH_MM * 0.068 * badge.userScale).toFixed(2);
    const memojiUrl = badge.memojiSrc.startsWith('http') || badge.memojiSrc.startsWith('data:')
        ? badge.memojiSrc
        : `${origin}${badge.memojiSrc}`;

    const glowHtml = badge.showGlow
        ? `<div class="glow"></div>`
        : '';

    const memojiHtml = badge.memojiSrc
        ? `<div class="memoji-wrap" style="transform: translate(${badge.memojiX}%, ${badge.memojiY}%) scale(${badge.memojiScale});">
             <img class="memoji-img" src="${escapeHtml(memojiUrl)}" alt="${escapeHtml(displayName)}" />
           </div>`
        : '';

    return `
        <div class="badge-card">
          <img class="bg-img" src="${escapeHtml(`${origin}${TOPZONE_BADGE_BG_SRC}`)}" alt="" />
          ${glowHtml}
          <div class="info-wrap">
            <div class="full-name" style="font-size:${nameSizeMm}mm;">${escapeHtml(displayName)}</div>
            <div class="user-code" style="font-size:${userSizeMm}mm;">${escapeHtml(displayUser)}</div>
          </div>
          ${memojiHtml}
        </div>`;
}

/**
 * Mở cửa sổ in chuẩn kích thước thực 54 x 86mm (1 thẻ đơn hoặc tối đa 2 thẻ ghép sát nhau trên 1 trang A4).
 * Khi in 2 thẻ: ghép liền cạnh không có khoảng trắng, chỉ có 1 đường viền mảnh ở giữa để tiện cắt đôi.
 */
export function printTopzoneBadges(badges: BadgeDraft[]): void {
    const validBadges = badges.slice(0, 2);
    if (validBadges.length === 0) return;

    const isDouble = validBadges.length === 2;
    const origin = window.location.origin;
    const totalWidthMm = isDouble ? BADGE_WIDTH_MM * 2 : BADGE_WIDTH_MM;
    const cropMarkSizeMm = isDouble ? 3.5 : 1.8;

    const cardsMarkup = isDouble
        ? `<div class="badge-pair">
             <div class="crop-mark tl"></div>
             <div class="crop-mark tr"></div>
             <div class="crop-mark bl"></div>
             <div class="crop-mark br"></div>
             <div class="crop-mid top"></div>
             <div class="crop-mid bottom"></div>
             ${buildBadgeInnerHtml(validBadges[0], origin)}
             <div class="cut-divider" aria-hidden="true"></div>
             ${buildBadgeInnerHtml(validBadges[1], origin)}
           </div>`
        : `<div class="badge-pair">
             <div class="crop-mark tl"></div>
             <div class="crop-mark tr"></div>
             <div class="crop-mark bl"></div>
             <div class="crop-mark br"></div>
             ${buildBadgeInnerHtml(validBadges[0], origin)}
           </div>`;

    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>In Bảng Tên TopZone (54x86mm)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@500;700;900&display=swap" rel="stylesheet" />
  <style>
    @page {
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #fff;
      font-family: Roboto, Arial, sans-serif;
    }
    .sheet {
      width: 100%;
      min-height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
    }
    .badge-pair {
      position: relative;
      display: inline-flex;
      flex-direction: row;
      gap: 0;
      width: ${totalWidthMm}mm;
      height: ${BADGE_HEIGHT_MM}mm;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .badge-card {
      position: relative;
      width: ${BADGE_WIDTH_MM}mm;
      height: ${BADGE_HEIGHT_MM}mm;
      flex-shrink: 0;
      background-color: #221f1f;
      overflow: hidden;
      color: #fff;
    }
    .cut-divider {
      position: absolute;
      top: 0;
      bottom: 0;
      left: ${BADGE_WIDTH_MM}mm;
      width: 0;
      border-left: 0.25mm solid rgba(255,255,255,0.65);
      transform: translateX(-0.125mm);
      z-index: 40;
      pointer-events: none;
    }
    .crop-mid {
      position: absolute;
      left: ${BADGE_WIDTH_MM}mm;
      width: 0;
      height: ${cropMarkSizeMm}mm;
      border-left: 0.25mm solid #94a3b8;
      transform: translateX(-0.125mm);
      pointer-events: none;
    }
    .crop-mid.top { top: -${cropMarkSizeMm}mm; }
    .crop-mid.bottom { bottom: -${cropMarkSizeMm}mm; }
    .bg-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center;
      pointer-events: none;
    }
    .glow {
      position: absolute;
      left: 5%;
      right: 5%;
      bottom: 6%;
      height: 52%;
      border-radius: 9999px;
      background: radial-gradient(circle at 50% 52%, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 40%, rgba(34,31,31,0) 72%);
      pointer-events: none;
    }
    .info-wrap {
      position: relative;
      z-index: 20;
      padding: 25.4mm 3.8mm 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 1.2mm;
    }
    .full-name {
      font-weight: 900;
      line-height: 1.12;
      letter-spacing: 0.01em;
      text-transform: uppercase;
      word-break: break-word;
      color: #fff;
    }
    .user-code {
      font-weight: 700;
      line-height: 1;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.95);
    }
    .memoji-wrap {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 10;
      height: 58%;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      transform-origin: center bottom;
    }
    .memoji-img {
      max-height: 100%;
      max-width: 96%;
      object-fit: contain;
      object-position: bottom;
      display: block;
    }
    .crop-mark {
      position: absolute;
      width: ${cropMarkSizeMm}mm;
      height: ${cropMarkSizeMm}mm;
      pointer-events: none;
    }
    .crop-mark.tl { top: -${cropMarkSizeMm}mm; left: -${cropMarkSizeMm}mm; border-right: 0.25mm solid #94a3b8; border-bottom: 0.25mm solid #94a3b8; }
    .crop-mark.tr { top: -${cropMarkSizeMm}mm; right: -${cropMarkSizeMm}mm; border-left: 0.25mm solid #94a3b8; border-bottom: 0.25mm solid #94a3b8; }
    .crop-mark.bl { bottom: -${cropMarkSizeMm}mm; left: -${cropMarkSizeMm}mm; border-right: 0.25mm solid #94a3b8; border-top: 0.25mm solid #94a3b8; }
    .crop-mark.br { bottom: -${cropMarkSizeMm}mm; right: -${cropMarkSizeMm}mm; border-left: 0.25mm solid #94a3b8; border-top: 0.25mm solid #94a3b8; }
  </style>
</head>
<body>
  <div class="sheet">
    ${cardsMarkup}
  </div>
  <script>
    window.addEventListener('load', function() {
      var imgs = Array.prototype.slice.call(document.images || []);
      Promise.all(imgs.map(function(img) {
        if (img.complete) return Promise.resolve();
        return new Promise(function(res) { img.onload = res; img.onerror = res; });
      })).then(function() {
        setTimeout(function() {
          window.focus();
          window.print();
        }, 250);
      });
    });
  </script>
</body>
</html>`;

    const printWin = window.open('', '_blank', 'width=900,height=700');
    if (!printWin) {
        throw new Error('Trình duyệt đang chặn cửa sổ bật lên (pop-up). Vui lòng cho phép pop-up để in.');
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
}

/**
 * Xuất ảnh PNG sắc nét cho 1 thẻ hoặc 2 thẻ (không footer watermark, không cắt chiều dài).
 */
export async function exportBadgeNodeToPng(
    node: HTMLElement,
    storeLabel: string | null | undefined,
    reportSuffix: string
): Promise<void> {
    if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
    }

    const canvas = await html2canvas(node, {
        scale: 3,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        logging: false,
        ignoreElements: (el) =>
            el.getAttribute('data-html2canvas-ignore') === 'true' ||
            el.getAttribute('data-export-ignore') === 'true',
        onclone: (clonedDoc) => {
            clonedDoc.documentElement.style.height = 'auto';
            clonedDoc.body.style.height = 'auto';
        },
    });

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = buildReportImageFileName({
        reportName: reportSuffix,
        storeOrCluster: storeLabel || 'ST_10335',
    });
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
