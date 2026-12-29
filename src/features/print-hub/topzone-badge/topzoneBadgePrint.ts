import html2canvas from 'html2canvas';
import { buildReportImageFileName } from '../../../shared/utils/exportImage';
import { BADGE_HEIGHT_MM, BADGE_WIDTH_MM, type BadgeDraft } from './types';

const LOGO_SVG_MARKUP = `
<svg viewBox="0 0 360 112" fill="none" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">
  <g fill="#FFFFFF">
    <path d="M22 18h10v16h13v8H32v28c0 6.5 3.2 9.5 9.2 9.5 2.1 0 3.8-.3 5.2-.9v8.4c-2 .8-4.5 1.3-7.3 1.3-11 0-17.1-6.1-17.1-17.8V42H12v-8h10V18z" />
    <path d="M77.5 33.5c15.6 0 27.6 11.7 27.6 27.3 0 15.6-12 27.4-27.6 27.4-15.6 0-27.6-11.8-27.6-27.4 0-15.6 12-27.3 27.6-27.3zm0 9c-10.3 0-17.8 7.7-17.8 18.3 0 10.6 7.5 18.4 17.8 18.4s17.8-7.8 17.8-18.4c0-10.6-7.5-18.3-17.8-18.3z" />
    <path d="M114 34.5h9.4v7.6h.3c3.3-5.2 9.6-8.6 17.4-8.6 14.2 0 25 11.6 25 27.3 0 15.7-10.8 27.4-25 27.4-7.6 0-13.8-3.2-17.2-8.2h-.3v25.8H114V34.5zm25.9 8c-9.8 0-16.8 7.7-16.8 18.3 0 10.6 7 18.4 16.8 18.4 9.7 0 16.5-7.8 16.5-18.4 0-10.6-6.8-18.3-16.5-18.3z" />
  </g>
  <path d="M174 37.5h41.5c2.2 0 3.4 2.3 1.9 4.2l-30.8 36.8h30.2c2.5 0 4.5 2 4.5 4.4s-2 4.4-4.5 4.4h-41c-2.6 0-4-2.8-2.3-4.8l30.7-36.2H174c-2.5 0-4.4-2-4.4-4.4s1.9-4.4 4.4-4.4z" fill="#E31C23" />
  <path d="M235.5 29.2c11.8 0 19.6 10.2 19.6 24.4 0 14.4-7.8 24.8-19.6 24.8s-19.7-10.4-19.7-24.8c0-14.2 7.9-24.4 19.7-24.4zm0 11.4c-4.7 0-8.2 5.4-8.2 13 0 7.7 3.5 13.4 8.2 13.4 4.8 0 8.2-5.7 8.2-13.4 0-7.6-3.4-13-8.2-13z" fill="#19A949" transform="rotate(-4 235.5 53.8)" />
  <path d="M261.5 20.5c0-3.2 2.4-5.7 5.5-5.7 2.5 0 4.5 1.4 5.5 3.8l18.3 49.4-.4-51.8c0-3.1 2.4-5.5 5.4-5.5 3.1 0 5.5 2.4 5.5 5.5l.6 72.1c0 3.2-2.4 5.7-5.5 5.7-2.6 0-4.6-1.5-5.5-3.9L272.5 40.3l.4 51c0 3.1-2.4 5.5-5.5 5.5s-5.4-2.4-5.4-5.5l-.5-70.8z" fill="#1DA1E2" transform="rotate(-7 282 54)" />
  <path d="M312.5 28.5h22.5c2.4 0 4.2 1.8 4.2 4.1 0 2.3-1.8 4.1-4.2 4.1h-13.8v14.8h12.2c2.3 0 4.1 1.7 4.1 4s-1.8 4-4.1 4h-12.2v16.1h14.4c2.4 0 4.2 1.8 4.2 4.1s-1.8 4.1-4.2 4.1h-23.1c-2.5 0-4.4-1.9-4.4-4.3V32.8c0-2.4 1.9-4.3 4.4-4.3z" fill="#C4259E" transform="rotate(-6 325 56)" />
  <g transform="translate(132, 86)">
    <text x="0" y="15" fill="#FFD400" font-family="Roboto, Arial, sans-serif" font-size="11.5" font-style="italic" font-weight="600">by</text>
    <circle cx="27" cy="11" r="8.5" fill="#FFD400" />
    <g fill="#221F1F">
      <rect x="24.3" y="6.3" width="2.2" height="2.2" />
      <rect x="27.2" y="6.3" width="2.2" height="2.2" />
      <rect x="25.8" y="8.8" width="2.2" height="2.2" />
      <rect x="28.6" y="8.8" width="2.2" height="2.2" />
      <rect x="22.8" y="11.3" width="2.2" height="2.2" />
      <rect x="27.2" y="11.3" width="2.2" height="2.2" />
      <rect x="25.5" y="13.8" width="2.2" height="2.2" />
    </g>
    <text x="41" y="15" fill="#FFD400" font-family="Roboto, Arial, sans-serif" font-size="12.5" font-style="italic" font-weight="900" letter-spacing="-0.2">thegioididong</text>
    <text x="119" y="19" fill="#FFD400" font-family="Roboto, Arial, sans-serif" font-size="6.5" font-style="italic" font-weight="700">.com</text>
  </g>
</svg>`;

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
          ${glowHtml}
          <div class="logo-wrap">${LOGO_SVG_MARKUP}</div>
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
    .glow {
      position: absolute;
      left: 5%;
      right: 5%;
      bottom: 6%;
      height: 52%;
      border-radius: 9999px;
      background: radial-gradient(circle at 50% 52%, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.06) 36%, rgba(34,31,31,0) 72%);
      pointer-events: none;
    }
    .logo-wrap {
      position: relative;
      z-index: 20;
      width: 84%;
      margin: 0 auto;
      padding-top: 5.67mm;
    }
    .info-wrap {
      position: relative;
      z-index: 20;
      margin-top: 4.05mm;
      padding: 0 3.8mm;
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
