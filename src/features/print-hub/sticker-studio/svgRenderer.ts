import { STICKER_FONTS } from './templates';
import type {
  StickerBrandConfig,
  StickerContentData,
  StickerStyleConfig,
  StickerTemplate,
} from './types';

function escapeXml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getContrastText(hex: string): string {
  const clean = (hex || '#ffffff').replace('#', '');
  if (clean.length !== 6) return '#111827';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#111827' : '#ffffff';
}

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const rawParagraphs = String(text ?? '').split(/\n+/);
  const lines: string[] = [];

  for (const para of rawParagraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxChars) {
        current += ' ' + word;
      } else {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  return lines.length ? lines.slice(0, maxLines) : [''];
}

function resolvePalette(style: StickerStyleConfig) {
  if (style.laserBlackWhite) {
    return {
      frame: '#000000',
      accent: '#e5e7eb',
      bg: '#ffffff',
      onFrame: '#ffffff',
      onAccent: '#000000',
      onBg: '#000000',
      mutedOnBg: '#374151',
    };
  }
  const frame = style.frameColor || '#003DA5';
  const accent = style.accentColor || '#FFD400';
  const bg = style.bgColor || '#ffffff';
  const onBg = getContrastText(bg);
  return {
    frame,
    accent,
    bg,
    onFrame: getContrastText(frame),
    onAccent: getContrastText(accent),
    onBg,
    mutedOnBg: onBg === '#ffffff' ? '#CBD5E1' : '#475569',
  };
}

function renderBrandMark(
  style: StickerStyleConfig,
  brand: StickerBrandConfig,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  palette: ReturnType<typeof resolvePalette>,
  inverse = false
): string {
  const parts: string[] = [];
  if (style.showLogo) {
    if (brand.logoDataUrl) {
      parts.push(
        `<image href="${escapeXml(brand.logoDataUrl)}" x="${x - maxW / 2}" y="${y}" width="${maxW}" height="${maxH}" preserveAspectRatio="xMidYMid meet" />`
      );
    } else {
      const fill = inverse ? palette.onFrame : palette.frame;
      const textFill = inverse ? palette.frame : palette.onFrame;
      parts.push(
        `<rect x="${x - 58}" y="${y}" width="116" height="19" rx="5" fill="${fill}" />`,
        `<text x="${x}" y="${y + 13}" text-anchor="middle" font-size="9.5" font-weight="900" fill="${textFill}">★ ${escapeXml((brand.brandName || 'SIÊU THỊ ST').slice(0, 18))}</text>`
      );
    }
  }
  if (style.showStoreName && brand.storeDisplayName) {
    const storeY = style.showLogo ? y + maxH + 10 : y + 11;
    parts.push(
      `<text x="${x}" y="${storeY}" text-anchor="middle" font-size="8.5" font-weight="700" fill="${inverse ? palette.onFrame : palette.mutedOnBg}">${escapeXml(brand.storeDisplayName.slice(0, 36))}</text>`
    );
  }
  return parts.join('');
}

function renderStarburstPoints(cx: number, cy: number, outerR: number, innerR: number, spikes: number): string {
  const pts: string[] = [];
  const step = Math.PI / spikes;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step - Math.PI / 2;
    pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

function renderArcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function renderStickerSvgString(params: {
  template: StickerTemplate;
  content: StickerContentData;
  style: StickerStyleConfig;
  brand: StickerBrandConfig;
  widthMm?: number;
  heightMm?: number;
  responsive?: boolean;
}): string {
  const { template, content, style, brand, widthMm, heightMm, responsive = true } = params;
  const palette = resolvePalette(style);
  const fontMeta = STICKER_FONTS.find((f) => f.id === style.fontFamily) || STICKER_FONTS[0];
  const fontStack = fontMeta.cssStack;
  const fs = Math.max(0.75, Math.min(1.3, style.fontSizeScale || 1));
  const sw = Math.max(0.5, Math.min(2, style.strokeWidthScale || 1));

  const W = 400;
  const H = Math.round(400 / (template.aspectRatio || 1));
  const cx = W / 2;
  const cy = H / 2;

  const sizeAttrs = responsive
    ? `width="100%" height="100%"`
    : `width="${widthMm ?? 94}mm" height="${heightMm ?? 103}mm"`;

  let body = '';
  const shape = template.shape;

  // 1. POINTY-TOP HEXAGONS WITH FILLED TOP & BOTTOM TRIANGLES
  if (
    shape === 'hex-2price' ||
    shape === 'hex-k' ||
    shape === 'hex-million' ||
    shape === 'hex-percent' ||
    shape === 'hex-brand' ||
    shape === 'hex-golden'
  ) {
    const pad = 10;
    const rx = W - pad * 2;
    const topY = pad;
    const botY = H - pad;
    const sideTop = H * 0.24;
    const sideBot = H * 0.76;
    const hexPts = `${cx},${topY} ${pad + rx},${sideTop} ${pad + rx},${sideBot} ${cx},${botY} ${pad},${sideBot} ${pad},${sideTop}`;

    const ip = 22;
    const irx = W - ip * 2;
    const itop = ip + 2;
    const ibot = H - ip - 2;
    const isTop = H * 0.255;
    const isBot = H * 0.745;
    const innerPts = `${cx},${itop} ${ip + irx},${isTop} ${ip + irx},${isBot} ${cx},${ibot} ${ip},${isBot} ${ip},${isTop}`;

    const topTriPts = `${cx},${itop} ${ip + irx},${isTop} ${ip},${isTop}`;
    const botTriPts = `${ip},${isBot} ${ip + irx},${isBot} ${cx},${ibot}`;

    const productLines = wrapLines(content.productName, 24, 2);
    const isGolden = shape === 'hex-golden';

    let middleContent = '';
    if (shape === 'hex-k') {
      const kNum = String(content.newPrice || '199K').replace(/k$/i, '').trim();
      middleContent = `
        <text x="${cx}" y="156" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
          ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        <line x1="60" y1="188" x2="${W - 60}" y2="188" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
        ${content.oldPrice ? `<text x="${cx}" y="210" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">Giá gốc: ${escapeXml(content.oldPrice)}</text>` : ''}
        <text x="${cx - 28}" y="280" text-anchor="end" font-size="${(64 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(kNum)}</text>
        <rect x="${cx - 18}" y="226" width="52" height="52" rx="10" fill="${palette.frame}" />
        <text x="${cx + 8}" y="262" text-anchor="middle" font-size="${(34 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">K</text>
        <rect x="${cx - 8}" y="268" width="32" height="3.5" rx="1.5" fill="${palette.onFrame}" />
      `;
    } else if (shape === 'hex-million') {
      const trNum = String(content.newPrice || '8,49').replace(/triệu|tr|vnđ/gi, '').trim();
      middleContent = `
        <text x="${cx}" y="154" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
          ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        <line x1="60" y1="185" x2="${W - 60}" y2="185" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
        ${content.oldPrice ? `<text x="${cx}" y="206" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">${escapeXml(content.oldPrice)}</text>` : ''}
        <rect x="${cx - 46}" y="214" width="92" height="20" rx="10" fill="${palette.frame}" />
        <text x="${cx}" y="228" text-anchor="middle" font-size="10.5" font-weight="900" fill="${palette.onFrame}">CHỈ CÒN</text>
        <text x="${cx - 12}" y="286" text-anchor="end" font-size="${(52 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(trNum)}</text>
        <rect x="${cx - 2}" y="244" width="76" height="30" rx="7" fill="${palette.frame}" />
        <text x="${cx + 36}" y="264" text-anchor="middle" font-size="16" font-weight="900" fill="${palette.onFrame}">TRIỆU</text>
        <text x="${cx + 36}" y="288" text-anchor="middle" font-size="11" font-weight="800" fill="${palette.mutedOnBg}">VNĐ</text>
      `;
    } else if (shape === 'hex-percent') {
      middleContent = `
        <text x="${cx}" y="152" text-anchor="middle" font-size="${(13.5 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.subTitle || 'SIÊU ƯU ĐÃI GIẢM ĐẾN')}</text>
        <line x1="70" y1="196" x2="98" y2="186" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <line x1="64" y1="212" x2="96" y2="212" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <line x1="70" y1="228" x2="98" y2="238" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <line x1="${W - 70}" y1="196" x2="${W - 98}" y2="186" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <line x1="${W - 64}" y1="212" x2="${W - 96}" y2="212" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <line x1="${W - 70}" y1="228" x2="${W - 98}" y2="238" stroke="${palette.frame}" stroke-width="3" stroke-linecap="round" />
        <text x="${cx}" y="234" text-anchor="middle" font-size="${(66 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(content.newPrice || '50%')}</text>
        <text x="${cx}" y="272" text-anchor="middle" font-size="${(15 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
          ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 19}">${escapeXml(l)}</tspan>`).join('')}
        </text>
      `;
    } else if (shape === 'hex-brand') {
      middleContent = `
        <text x="${cx}" y="156" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
          ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        <line x1="60" y1="188" x2="${W - 60}" y2="188" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
        ${content.oldPrice ? `<text x="64" y="216" text-anchor="start" font-size="${(17 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">${escapeXml(content.oldPrice)}</text>` : ''}
        ${content.discountPercent ? `<rect x="${W - 126}" y="196" width="66" height="26" rx="13" fill="${palette.frame}" /><text x="${W - 93}" y="214" text-anchor="middle" font-size="13" font-weight="900" fill="${palette.accent}">${escapeXml(content.discountPercent)}</text>` : ''}
        <rect x="48" y="232" width="304" height="62" rx="14" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="${(3 * sw).toFixed(1)}" />
        <text x="${cx}" y="274" text-anchor="middle" font-size="${(34 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.newPrice || '6.990.000đ')}</text>
      `;
    } else {
      // hex-2price & hex-golden
      middleContent = `
        ${
          isGolden
            ? `<rect x="108" y="122" width="184" height="26" rx="13" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(2 * sw).toFixed(1)}" />
               <text x="${cx}" y="140" text-anchor="middle" font-size="${(13.5 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">⏰ ${escapeXml(content.startTime)} – ${escapeXml(content.endTime)}</text>`
            : ''
        }
        <text x="${cx}" y="${isGolden ? 172 : 156}" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
          ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        <line x1="60" y1="${isGolden ? 202 : 188}" x2="${W - 60}" y2="${isGolden ? 202 : 188}" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
        ${content.oldPrice ? `<text x="${isGolden ? cx : 64}" y="${isGolden ? 228 : 216}" text-anchor="${isGolden ? 'middle' : 'start'}" font-size="${(17 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">${escapeXml(content.oldPrice)}</text>` : ''}
        ${!isGolden && content.discountPercent ? `<rect x="${W - 126}" y="196" width="66" height="26" rx="13" fill="${palette.frame}" /><text x="${W - 93}" y="214" text-anchor="middle" font-size="13" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.discountPercent)}</text>` : ''}
        <text x="${cx}" y="${isGolden ? 280 : 274}" text-anchor="middle" font-size="${(38 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(content.newPrice || '1.490.000đ')}</text>
      `;
    }

    const headerColor = shape === 'hex-brand' ? palette.accent : palette.onFrame;
    body = `
      <polygon points="${hexPts}" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(9 * sw).toFixed(1)}" stroke-linejoin="round" />
      <polygon points="${innerPts}" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(2.2 * sw).toFixed(1)}" stroke-linejoin="round" />
      <polygon points="${topTriPts}" fill="${palette.frame}" />
      <polygon points="${botTriPts}" fill="${palette.frame}" />
      <text x="${cx}" y="58" text-anchor="middle" font-size="15" fill="${headerColor}">${isGolden ? '⚡' : '★'}</text>
      <text x="${cx}" y="94" text-anchor="middle" font-size="${(isGolden ? 17 : 21) * fs}" font-weight="900" fill="${headerColor}">${escapeXml((content.mainTitle || 'GIẢM SỐC').slice(0, 20))}</text>
      ${middleContent}
      ${renderBrandMark(style, brand, cx, H * 0.745 - 26, 76, 19, palette)}
      <text x="${cx}" y="${H * 0.745 + 32}" text-anchor="middle" font-size="${(11.5 * fs).toFixed(1)}" font-weight="800" fill="${palette.onFrame}">${escapeXml((content.applyTime || '').slice(0, 26))}</text>
    `;
  }
  // 2. POSTER GOLDEN HOUR
  else if (shape === 'poster-golden') {
    const productLines = wrapLines(content.productName, 22, 3);
    body = `
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="18" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(7 * sw).toFixed(1)}" />
      <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="none" stroke="${palette.frame}" stroke-width="1.5" />
      <rect x="16" y="16" width="${W - 32}" height="104" rx="12" fill="${palette.frame}" />
      <text x="${cx}" y="48" text-anchor="middle" font-size="${(12 * fs).toFixed(1)}" font-weight="900" fill="${palette.accent}">⚡ ${escapeXml(content.subTitle || 'FLASH SALE • KHUNG GIỜ VÀNG')} ⚡</text>
      <text x="${cx}" y="92" text-anchor="middle" font-size="${(26 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.mainTitle || 'GIỜ VÀNG GIÁ SỐC')}</text>
      <rect x="44" y="136" width="${W - 88}" height="74" rx="16" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="2" />
      <text x="${cx}" y="158" text-anchor="middle" font-size="11" font-weight="800" fill="${palette.onAccent}">KHUNG GIỜ ÁP DỤNG</text>
      <text x="${cx}" y="194" text-anchor="middle" font-size="${(28 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.startTime)} – ${escapeXml(content.endTime)}</text>
      <text x="${cx}" y="254" text-anchor="middle" font-size="${(21 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">
        ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 27}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      ${content.oldPrice ? `<text x="${cx}" y="346" text-anchor="middle" font-size="${(18 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">Giá niêm yết: ${escapeXml(content.oldPrice)}</text>` : ''}
      <text x="${cx}" y="410" text-anchor="middle" font-size="${(44 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.newPrice)}</text>
      <rect x="36" y="${H - 96}" width="${W - 72}" height="32" rx="16" fill="${palette.frame}" />
      <text x="${cx}" y="${H - 75}" text-anchor="middle" font-size="${(12 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.applyTime)}</text>
      ${renderBrandMark(style, brand, cx, H - 52, 76, 19, palette)}
    `;
  }
  // 3. SHELF GOLDEN HOUR (38% left / 62% right)
  else if (shape === 'shelf-golden') {
    const productLines = wrapLines(content.productName, 19, 2);
    body = `
      <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="14" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(6 * sw).toFixed(1)}" />
      <rect x="12" y="12" width="142" height="${H - 24}" rx="10" fill="${palette.frame}" />
      <text x="83" y="46" text-anchor="middle" font-size="22" fill="${palette.accent}">⚡</text>
      <text x="83" y="76" text-anchor="middle" font-size="${(17 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.mainTitle || 'GIỜ VÀNG')}</text>
      <rect x="24" y="98" width="118" height="54" rx="10" fill="${palette.bg}" />
      <text x="83" y="116" text-anchor="middle" font-size="9.5" font-weight="800" fill="${palette.frame}">KHUNG GIỜ</text>
      <text x="83" y="140" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(content.startTime)}–${escapeXml(content.endTime)}</text>
      <text x="83" y="${H - 28}" text-anchor="middle" font-size="${(10.5 * fs).toFixed(1)}" font-weight="800" fill="${palette.onFrame}">${escapeXml(content.applyTime.slice(0, 18))}</text>
      <text x="274" y="54" text-anchor="middle" font-size="${(17 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">
        ${productLines.map((l, idx) => `<tspan x="274" dy="${idx === 0 ? 0 : 22}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <line x1="172" y1="94" x2="${W - 22}" y2="94" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
      ${content.oldPrice ? `<text x="274" y="122" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="700" fill="${palette.mutedOnBg}" text-decoration="line-through">${escapeXml(content.oldPrice)}</text>` : ''}
      <text x="274" y="168" text-anchor="middle" font-size="${(36 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(content.newPrice)}</text>
      <line x1="172" y1="${H - 46}" x2="${W - 22}" y2="${H - 46}" stroke="${palette.frame}" stroke-width="1.5" />
      ${renderBrandMark(style, brand, 274, H - 36, 76, 19, palette)}
    `;
  }
  // 4. STARBURST GOLDEN HOUR
  else if (shape === 'burst-golden') {
    const outerPts = renderStarburstPoints(cx, cy, 192, 162, 22);
    const productLines = wrapLines(content.productName, 18, 2);
    body = `
      <polygon points="${outerPts}" fill="${palette.frame}" />
      <circle cx="${cx}" cy="${cy}" r="154" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="3" />
      <circle cx="${cx}" cy="${cy}" r="144" fill="none" stroke="${palette.accent}" stroke-width="3" />
      <text x="${cx}" y="98" text-anchor="middle" font-size="${(14 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">★ ${escapeXml(content.mainTitle)} ★</text>
      <rect x="112" y="112" width="176" height="30" rx="15" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="1.5" />
      <text x="${cx}" y="132" text-anchor="middle" font-size="${(14.5 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">⏰ ${escapeXml(content.startTime)} – ${escapeXml(content.endTime)}</text>
      <text x="${cx}" y="172" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="800" fill="${palette.onBg}">
        ${productLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <text x="${cx}" y="242" text-anchor="middle" font-size="${(36 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.newPrice)}</text>
      <rect x="120" y="256" width="160" height="24" rx="12" fill="${palette.frame}" />
      <text x="${cx}" y="272" text-anchor="middle" font-size="11" font-weight="800" fill="${palette.onFrame}">${escapeXml(content.applyTime.slice(0, 22))}</text>
      ${renderBrandMark(style, brand, cx, 290, 70, 18, palette)}
    `;
  }
  // 5. CIRCLE BESTSELLER (with 5 top/bottom stars & solid side arc segments)
  else if (shape === 'circle-bestseller' || shape === 'circle-bestseller-price') {
    const withPrice = shape === 'circle-bestseller-price';
    const topStars = [-124, -107, -90, -73, -56].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const sx = cx + 169 * Math.cos(rad);
      const sy = cy + 169 * Math.sin(rad);
      return `<text x="${sx.toFixed(1)}" y="${(sy + 5).toFixed(1)}" text-anchor="middle" font-size="16" fill="${palette.frame}">★</text>`;
    });
    const botStars = [56, 73, 90, 107, 124].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      const sx = cx + 169 * Math.cos(rad);
      const sy = cy + 169 * Math.sin(rad);
      return `<text x="${sx.toFixed(1)}" y="${(sy + 6).toFixed(1)}" text-anchor="middle" font-size="16" fill="${palette.frame}">★</text>`;
    });
    body = `
      <circle cx="${cx}" cy="${cy}" r="192" fill="${palette.frame}" />
      <circle cx="${cx}" cy="${cy}" r="181" fill="${palette.bg}" />
      <path d="${renderArcPath(cx, cy, 169, 145, 215)}" fill="none" stroke="${palette.frame}" stroke-width="18" stroke-linecap="butt" />
      <path d="${renderArcPath(cx, cy, 169, -35, 35)}" fill="none" stroke="${palette.frame}" stroke-width="18" stroke-linecap="butt" />
      ${topStars.join('')}
      ${botStars.join('')}
      <circle cx="${cx}" cy="${cy}" r="154" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="4" />
      <circle cx="${cx}" cy="92" r="22" fill="${palette.frame}" />
      <text x="${cx}" y="99" text-anchor="middle" font-size="20" fill="${palette.onFrame}">✦</text>
      <text x="${cx}" y="${withPrice ? 168 : 186}" text-anchor="middle" font-size="${(42 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">${escapeXml(content.mainTitle || 'SẢN PHẨM')}</text>
      <text x="${cx}" y="${withPrice ? 222 : 246}" text-anchor="middle" font-size="${(44 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.subTitle || 'BÁN CHẠY')}</text>
      ${
        withPrice
          ? `<rect x="112" y="252" width="176" height="38" rx="19" fill="${palette.frame}" />
             <text x="${cx}" y="277" text-anchor="middle" font-size="${(20 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.newPrice || 'TOP #1')}</text>`
          : ''
      }
    `;
  }
  // 6. EVENT BIRTHDAY (Circular)
  else if (shape === 'event-birthday') {
    const detailLines = wrapLines(content.detailText, 30, 2);
    body = `
      <circle cx="${cx}" cy="${cy}" r="190" fill="${palette.frame}" />
      <circle cx="${cx}" cy="${cy}" r="176" fill="${palette.bg}" stroke="${palette.accent}" stroke-width="6" />
      <circle cx="${cx}" cy="${cy}" r="164" fill="none" stroke="${palette.frame}" stroke-width="2" stroke-dasharray="6 4" />
      <text x="${cx}" y="82" text-anchor="middle" font-size="22" fill="${palette.accent}">★ 👑 ★</text>
      <text x="${cx}" y="124" text-anchor="middle" font-size="${(24 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.mainTitle)}</text>
      <text x="${cx}" y="148" text-anchor="middle" font-size="11" font-weight="800" fill="${palette.mutedOnBg}">${escapeXml(content.subTitle)}</text>
      <rect x="64" y="164" width="272" height="44" rx="22" fill="${palette.frame}" />
      <text x="${cx}" y="193" text-anchor="middle" font-size="${(20 * fs).toFixed(1)}" font-weight="900" fill="${palette.accent}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="232" text-anchor="middle" font-size="11.5" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 16}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="108" y="268" width="184" height="26" rx="13" fill="${palette.accent}" />
      <text x="${cx}" y="285" text-anchor="middle" font-size="11.5" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.applyTime)}</text>
      ${renderBrandMark(style, brand, cx, 304, 70, 18, palette)}
    `;
  }
  // 7. DEPLOY INSTALLMENT & TRADE-IN (Landscape)
  else if (shape === 'deploy-installment' || shape === 'deploy-tradein') {
    const detailLines = wrapLines(content.detailText, 28, 3);
    if (shape === 'deploy-installment') {
      body = `
        <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="16" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(6 * sw).toFixed(1)}" />
        <rect x="14" y="14" width="${W - 28}" height="46" rx="10" fill="${palette.frame}" />
        <text x="${cx}" y="44" text-anchor="middle" font-size="${(21 * fs).toFixed(1)}" font-weight="900" fill="${palette.accent}">${escapeXml(content.mainTitle)}</text>
        <circle cx="88" cy="148" r="58" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="5" />
        <circle cx="88" cy="148" r="48" fill="none" stroke="${palette.frame}" stroke-width="2" stroke-dasharray="5 4" />
        <text x="88" y="164" text-anchor="middle" font-size="${(44 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">0%</text>
        <rect x="160" y="78" width="220" height="28" rx="14" fill="${palette.frame}" />
        <text x="270" y="96" text-anchor="middle" font-size="10.5" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.highlightText.slice(0, 30))}</text>
        <text x="270" y="130" text-anchor="middle" font-size="12.5" font-weight="700" fill="${palette.onBg}">
          ${detailLines.map((l, idx) => `<tspan x="270" dy="${idx === 0 ? 0 : 19}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        ${renderBrandMark(style, brand, 88, H - 40, 70, 18, palette)}
        <rect x="200" y="${H - 42}" width="176" height="24" rx="12" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="1.5" />
        <text x="288" y="${H - 26}" text-anchor="middle" font-size="10.5" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.applyTime.slice(0, 24))}</text>
      `;
    } else {
      body = `
        <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="16" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(6 * sw).toFixed(1)}" />
        <rect x="12" y="12" width="136" height="${H - 24}" rx="10" fill="${palette.frame}" />
        <text x="80" y="54" text-anchor="middle" font-size="12" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.subTitle)}</text>
        <rect x="20" y="72" width="120" height="62" rx="12" fill="${palette.accent}" />
        <text x="80" y="110" text-anchor="middle" font-size="22" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.highlightText.slice(0, 12))}</text>
        <text x="80" y="${H - 36}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${palette.onFrame}">${escapeXml(content.applyTime.slice(0, 18))}</text>
        <text x="272" y="56" text-anchor="middle" font-size="${(22 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.mainTitle)}</text>
        <line x1="168" y1="74" x2="${W - 24}" y2="74" stroke="${palette.frame}" stroke-width="2" />
        <text x="272" y="106" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.onBg}">
          ${detailLines.map((l, idx) => `<tspan x="272" dy="${idx === 0 ? 0 : 20}">${escapeXml(l)}</tspan>`).join('')}
        </text>
        <line x1="168" y1="${H - 54}" x2="${W - 24}" y2="${H - 54}" stroke="${palette.mutedOnBg}" stroke-width="1.2" stroke-dasharray="5 4" />
        ${renderBrandMark(style, brand, 272, H - 40, 74, 18, palette)}
      `;
    }
  }
  // 8. EVENT COUPON (Ticket with semicircular side notches)
  else if (shape === 'event-coupon') {
    const detailLines = wrapLines(content.detailText, 36, 2);
    body = `
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="12" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(6 * sw).toFixed(1)}" />
      <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="8" fill="none" stroke="${palette.frame}" stroke-width="1.8" stroke-dasharray="6 4" />
      <rect x="16" y="16" width="${W - 32}" height="38" rx="8" fill="${palette.frame}" />
      <text x="${cx}" y="41" text-anchor="middle" font-size="${(16 * fs).toFixed(1)}" font-weight="900" fill="${palette.accent}">★ ${escapeXml(content.mainTitle)} ★</text>
      <text x="${cx}" y="78" text-anchor="middle" font-size="12" font-weight="900" fill="${palette.frame}">${escapeXml(content.subTitle)}</text>
      <rect x="54" y="92" width="${W - 108}" height="52" rx="26" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="2.5" />
      <text x="${cx}" y="125" text-anchor="middle" font-size="${(24 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="168" text-anchor="middle" font-size="12" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 17}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <line x1="28" y1="${H - 52}" x2="${W - 28}" y2="${H - 52}" stroke="${palette.frame}" stroke-width="1.5" stroke-dasharray="5 4" />
      ${renderBrandMark(style, brand, 96, H - 40, 70, 18, palette)}
      <text x="${W - 32}" y="${H - 25}" text-anchor="end" font-size="12" font-weight="900" fill="${palette.frame}">${escapeXml(content.applyTime)}</text>
      <circle cx="8" cy="${cy}" r="14" fill="#f8fafc" stroke="${palette.frame}" stroke-width="4" />
      <circle cx="${W - 8}" cy="${cy}" r="14" fill="#f8fafc" stroke="${palette.frame}" stroke-width="4" />
    `;
  }
  // 9. EVENT GRAND OPENING
  else if (shape === 'event-grand') {
    const detailLines = wrapLines(content.detailText, 28, 3);
    const burstPts = renderStarburstPoints(cx, 250, 74, 58, 16);
    body = `
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="18" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(7 * sw).toFixed(1)}" />
      <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="none" stroke="${palette.frame}" stroke-width="1.5" />
      <path d="M 16 28 Q 16 16 28 16 L ${W - 28} 16 Q ${W - 16} 16 ${W - 16} 28 L ${W - 16} 138 Q ${cx} 164 16 138 Z" fill="${palette.frame}" />
      <text x="${cx}" y="44" text-anchor="middle" font-size="16" fill="${palette.accent}">★  ★  ★</text>
      <text x="${cx}" y="88" text-anchor="middle" font-size="${(30 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.mainTitle)}</text>
      <text x="${cx}" y="118" text-anchor="middle" font-size="12" font-weight="900" fill="${palette.accent}">${escapeXml(content.subTitle)}</text>
      <polygon points="${burstPts}" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="3" />
      <text x="${cx}" y="264" text-anchor="middle" font-size="${(38 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="352" text-anchor="middle" font-size="13" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 19}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="44" y="${H - 90}" width="${W - 88}" height="28" rx="14" fill="${palette.frame}" />
      <text x="${cx}" y="${H - 72}" text-anchor="middle" font-size="11.5" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.applyTime)}</text>
      ${renderBrandMark(style, brand, cx, H - 50, 76, 19, palette)}
    `;
  }
  // 10. EVENT MEGA SALE
  else if (shape === 'event-mega') {
    const detailLines = wrapLines(content.detailText, 36, 2);
    body = `
      <rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="16" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(6 * sw).toFixed(1)}" />
      <rect x="14" y="14" width="${W - 28}" height="64" rx="10" fill="${palette.frame}" />
      <text x="${cx}" y="44" text-anchor="middle" font-size="${(24 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.mainTitle)}</text>
      <text x="${cx}" y="66" text-anchor="middle" font-size="10.5" font-weight="900" fill="${palette.accent}">${escapeXml(content.subTitle)}</text>
      <rect x="34" y="92" width="${W - 68}" height="66" rx="14" fill="${palette.accent}" stroke="${palette.frame}" stroke-width="4" />
      <text x="${cx}" y="136" text-anchor="middle" font-size="${(32 * fs).toFixed(1)}" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="182" text-anchor="middle" font-size="12.5" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 18}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="14" y="${H - 48}" width="${W - 28}" height="34" rx="8" fill="${palette.frame}" />
      ${renderBrandMark(style, brand, 86, H - 40, 68, 18, palette, true)}
      <text x="${W - 28}" y="${H - 27}" text-anchor="end" font-size="12" font-weight="900" fill="${palette.accent}">${escapeXml(content.applyTime)}</text>
    `;
  }
  // 11. EVENT SPECIAL (Pointy-top Hexagon)
  else if (shape === 'event-special') {
    const pad = 10;
    const rx = W - pad * 2;
    const sideTop = H * 0.25;
    const sideBot = H * 0.75;
    const hexPts = `${cx},${pad} ${pad + rx},${sideTop} ${pad + rx},${sideBot} ${cx},${H - pad} ${pad},${sideBot} ${pad},${sideTop}`;
    const ip = 20;
    const irx = W - ip * 2;
    const innerPts = `${cx},${ip} ${ip + irx},${sideTop + 4} ${ip + irx},${sideBot - 4} ${cx},${H - ip} ${ip},${sideBot - 4} ${ip},${sideTop + 4}`;
    const titleLines = wrapLines(content.mainTitle, 16, 2);
    const detailLines = wrapLines(content.detailText, 28, 3);
    body = `
      <polygon points="${hexPts}" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(8 * sw).toFixed(1)}" stroke-linejoin="round" />
      <polygon points="${innerPts}" fill="none" stroke="${palette.frame}" stroke-width="2" stroke-linejoin="round" />
      <text x="${cx}" y="62" text-anchor="middle" font-size="16" fill="${palette.frame}">★  ★  ★</text>
      <text x="${cx}" y="96" text-anchor="middle" font-size="${(20 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">
        ${titleLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 24}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <text x="${cx}" y="144" text-anchor="middle" font-size="10.5" font-weight="800" fill="${palette.mutedOnBg}">${escapeXml(content.subTitle)}</text>
      <rect x="64" y="158" width="272" height="44" rx="22" fill="${palette.frame}" />
      <text x="${cx}" y="187" text-anchor="middle" font-size="${(22 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="226" text-anchor="middle" font-size="11.5" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 17}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <text x="${cx}" y="294" text-anchor="middle" font-size="11" font-weight="900" fill="${palette.frame}">${escapeXml(content.applyTime)}</text>
      ${renderBrandMark(style, brand, cx, 310, 74, 18, palette)}
    `;
  }
  // 12. DEPLOY PERK & DEPLOY BOARD
  else if (shape === 'deploy-perk') {
    const detailLines = wrapLines(content.detailText, 28, 3);
    body = `
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="18" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(8 * sw).toFixed(1)}" />
      <rect x="20" y="20" width="${W - 40}" height="${H - 40}" rx="12" fill="none" stroke="${palette.frame}" stroke-width="1.8" />
      <rect x="64" y="34" width="272" height="28" rx="14" fill="${palette.frame}" />
      <text x="${cx}" y="52" text-anchor="middle" font-size="12" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.mainTitle)}</text>
      <rect x="44" y="78" width="312" height="106" rx="14" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="2.5" />
      <text x="${cx}" y="108" text-anchor="middle" font-size="13" font-weight="900" fill="${palette.onBg}">${escapeXml(content.subTitle)}</text>
      <text x="${cx}" y="162" text-anchor="middle" font-size="${(44 * fs).toFixed(1)}" font-weight="900" fill="${palette.frame}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="214" text-anchor="middle" font-size="12.5" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 19}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="54" y="294" width="292" height="26" rx="13" fill="${palette.frame}" />
      <text x="${cx}" y="311" text-anchor="middle" font-size="11" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.applyTime)}</text>
      ${renderBrandMark(style, brand, cx, 332, 76, 19, palette)}
    `;
  } else {
    // deploy-board
    const detailLines = wrapLines(content.detailText, 28, 4);
    const titleLines = wrapLines(content.mainTitle, 18, 2);
    body = `
      <rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="18" fill="${palette.bg}" stroke="${palette.frame}" stroke-width="${(7 * sw).toFixed(1)}" />
      <rect x="16" y="16" width="${W - 32}" height="${H - 32}" rx="12" fill="none" stroke="${palette.frame}" stroke-width="1.5" />
      <rect x="16" y="16" width="${W - 32}" height="56" rx="12" fill="${palette.frame}" />
      ${renderBrandMark(style, brand, cx, 34, 80, 20, palette, true)}
      <rect x="74" y="92" width="252" height="26" rx="13" fill="${palette.accent}" />
      <text x="${cx}" y="109" text-anchor="middle" font-size="11.5" font-weight="900" fill="${palette.onAccent}">${escapeXml(content.subTitle)}</text>
      <text x="${cx}" y="164" text-anchor="middle" font-size="${(28 * fs).toFixed(1)}" font-weight="900" fill="${palette.onBg}">
        ${titleLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 34}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="54" y="230" width="292" height="44" rx="12" fill="${palette.frame}" />
      <text x="${cx}" y="259" text-anchor="middle" font-size="${(22 * fs).toFixed(1)}" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.highlightText)}</text>
      <text x="${cx}" y="314" text-anchor="middle" font-size="13.5" font-weight="600" fill="${palette.onBg}">
        ${detailLines.map((l, idx) => `<tspan x="${cx}" dy="${idx === 0 ? 0 : 21}">${escapeXml(l)}</tspan>`).join('')}
      </text>
      <rect x="54" y="${H - 54}" width="292" height="26" rx="13" fill="${palette.frame}" />
      <text x="${cx}" y="${H - 37}" text-anchor="middle" font-size="11" font-weight="900" fill="${palette.onFrame}">${escapeXml(content.applyTime)}</text>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${sizeAttrs} style="font-family: ${fontStack}; display: block;">${body}</svg>`;
}
