import type {
    CalculatedProductItem,
    ContractDocType,
    ContractMeta,
    ContractProductItem,
    PartyInfo
} from '../types';

export function calculateProductItem(item: ContractProductItem): CalculatedProductItem {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const beforeUnit = Math.max(0, Number(item.unitPriceBeforeVat) || 0);

    let afterUnit = Math.max(0, Number(item.unitPriceAfterVat) || 0);
    let effectiveVatPercent = Math.max(0, Number(item.vatPercent) || 0);

    if (item.inputMode === 'before_and_vat') {
        afterUnit = Math.round(beforeUnit * (1 + effectiveVatPercent / 100));
    } else {
        effectiveVatPercent = beforeUnit > 0 ? Number((((afterUnit - beforeUnit) / beforeUnit) * 100).toFixed(2)) : 0;
        if (effectiveVatPercent < 0) effectiveVatPercent = 0;
    }

    const amountBeforeVat = Math.round(qty * beforeUnit);
    const amountAfterVat = Math.round(qty * afterUnit);
    const vatAmount = Math.max(0, amountAfterVat - amountBeforeVat);

    return {
        ...item,
        unitPriceBeforeVat: beforeUnit,
        unitPriceAfterVat: afterUnit,
        vatPercent: effectiveVatPercent,
        effectiveVatPercent,
        amountBeforeVat,
        vatAmount,
        amountAfterVat
    };
}

export interface ContractTotals {
    totalBeforeVat: number;
    totalVat: number;
    totalAfterVat: number;
    comboDiscountAmount: number;
    totalAfterCombo: number;
}

export function calculateContractTotals(
    items: CalculatedProductItem[],
    meta: Pick<ContractMeta, 'enableComboDiscount' | 'comboDiscountPercent'>
): ContractTotals {
    const totalBeforeVat = items.reduce((sum, it) => sum + it.amountBeforeVat, 0);
    const totalVat = items.reduce((sum, it) => sum + it.vatAmount, 0);
    const totalAfterVat = items.reduce((sum, it) => sum + it.amountAfterVat, 0);

    const discountPct = meta.enableComboDiscount ? Math.max(0, Number(meta.comboDiscountPercent) || 0) : 0;
    const comboDiscountAmount = Math.round((totalAfterVat * discountPct) / 100);
    const totalAfterCombo = Math.max(0, totalAfterVat - comboDiscountAmount);

    return {
        totalBeforeVat,
        totalVat,
        totalAfterVat,
        comboDiscountAmount,
        totalAfterCombo
    };
}

export function formatVnd(value: number): string {
    const rounded = Math.round(Number(value) || 0);
    return rounded.toLocaleString('en-US');
}

export function splitDateParts(dateStr: string): { day: string; month: string; year: string } {
    if (!dateStr || !dateStr.includes('-')) {
        return { day: '...', month: '...', year: '....' };
    }
    const [year, month, day] = dateStr.split('-');
    return {
        day: day || '...',
        month: month || '...',
        year: year || '....'
    };
}

export function formatSlashedDate(dateStr: string): string {
    if (!dateStr || !dateStr.includes('-')) return '___/___/202_';
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
}

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const UNITS = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

function readThreeDigits(num: number, showZeroHundreds: boolean): string {
    const hundreds = Math.floor(num / 100);
    const tens = Math.floor((num % 100) / 10);
    const ones = num % 10;
    const parts: string[] = [];

    if (hundreds > 0 || showZeroHundreds) {
        parts.push(`${DIGITS[hundreds]} trăm`);
    }

    if (tens > 1) {
        parts.push(`${DIGITS[tens]} mươi`);
        if (ones === 1) parts.push('mốt');
        else if (ones === 5) parts.push('lăm');
        else if (ones > 0) parts.push(DIGITS[ones]);
    } else if (tens === 1) {
        parts.push('mười');
        if (ones === 5) parts.push('lăm');
        else if (ones > 0) parts.push(DIGITS[ones]);
    } else if (ones > 0) {
        if (hundreds > 0 || showZeroHundreds) {
            parts.push('linh');
        }
        parts.push(DIGITS[ones]);
    }

    return parts.join(' ');
}

export function numberToVietnameseWords(amount: number): string {
    const num = Math.round(Math.abs(Number(amount) || 0));
    if (num === 0) return 'Không đồng chẵn';

    const groups: number[] = [];
    let remaining = num;
    while (remaining > 0) {
        groups.push(remaining % 1000);
        remaining = Math.floor(remaining / 1000);
    }

    const parts: string[] = [];
    for (let i = groups.length - 1; i >= 0; i--) {
        const g = groups[i];
        if (g === 0) continue;
        const showZeroHundreds = i < groups.length - 1;
        const text = readThreeDigits(g, showZeroHundreds);
        const unit = UNITS[i] || '';
        parts.push(unit ? `${text} ${unit}` : text);
    }

    const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
    const capitalized = joined.charAt(0).toUpperCase() + joined.slice(1);
    return `${capitalized} đồng chẵn`;
}

export function formatContractCode(
    numberPart: string,
    yearPart: string,
    prefix: string,
    suffix?: string
): string {
    const num = (numberPart || '___').trim();
    const yr = (yearPart || '202_').trim();
    const cleanPrefix = (prefix || 'KD-DMX/HĐMB').trim();
    if (suffix) {
        // Ví dụ: KD-DMX/HĐMB -> lấy phần đầu KD-DMX + /BBNT hoặc /BBTL
        const basePrefix = cleanPrefix.split('/')[0] || 'KD-DMX';
        return `${num}-${yr}/${basePrefix}/${suffix}`;
    }
    return `${num}-${yr}/${cleanPrefix}`;
}

const DOC_FILE_PREFIX_MAP: Record<ContractDocType, string> = {
    contract: 'HDMB',
    handover: 'BB_Ban_Giao',
    acceptance: 'BBNT_Giao_Nhan',
    liquidation: 'BB_Thanh_Ly',
    payment_request: 'Giay_DNTT',
    quotation: 'Bang_Bao_Gia'
};

function sanitizeFileNamePart(raw: string): string {
    return (raw || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 48);
}

function escapeHtmlText(raw: string): string {
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function buildContractDocumentFileName(
    docTypes: ContractDocType[],
    meta: Pick<ContractMeta, 'contractNumber' | 'contractYear'>,
    buyer: Pick<PartyInfo, 'companyName' | 'representative'>
): string {
    const prefix =
        docTypes.length === 1
            ? DOC_FILE_PREFIX_MAP[docTypes[0]] || 'Chung_Tu'
            : `Bo_Ho_So_${docTypes.length}_TL`;

    const numberPart = meta.contractNumber?.trim()
        ? `So_${sanitizeFileNamePart(meta.contractNumber)}`
        : 'Chua_So';
    const buyerRaw = buyer.companyName?.trim() || buyer.representative?.trim() || '';
    const buyerPart = buyerRaw ? sanitizeFileNamePart(buyerRaw) : '';
    const now = new Date();
    const dateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;

    return [prefix, numberPart, buyerPart, dateStamp].filter(Boolean).join('_');
}

/**
 * Tách phần địa chỉ/tên đường từ chuỗi ST làm việc của người dùng.
 * VD: "111 - TGD_HCM_TTN - 290 Trương Công Định" -> "290 Trương Công Định"
 *     "10335 - AAR_BRV_VTA - 290 Trương Công Định" -> "290 Trương Công Định"
 */
export function extractWorkingStoreAddress(rawStoreName?: string | null): string {
    const cleaned = (rawStoreName || '').trim();
    if (!cleaned || cleaned.toLowerCase() === 'all') return '';

    const withoutCode = cleaned.replace(/^\d+\s*-\s*/, '').trim();
    const parts = withoutCode
        .split(/\s+-\s+/)
        .map(p => p.trim())
        .filter(Boolean);

    if (parts.length === 0) return '';
    const candidate = parts[parts.length - 1];

    return candidate
        .replace(/^(siêu\s+thị\s+)?(thế\s+giới\s+di\s+động|điện\s+máy\s+xanh|topzone|tgdd|tgd|dmx|aar|tpz)[_\s-]+/i, '')
        .trim();
}

/**
 * Sinh danh sách gợi ý tên "Siêu thị bán hàng" dựa theo ST user đang làm việc.
 * VD: ["Thế Giới Di Động 290 Trương Công Định", "Topzone 290 Trương Công Định", "Điện máy Xanh 290 Trương Công Định"]
 */
export function buildSellerStoreNameSuggestions(workingStoreName?: string | null): string[] {
    const address = extractWorkingStoreAddress(workingStoreName);
    if (!address) return [];

    const templates = [
        `Thế Giới Di Động ${address}`,
        `Topzone ${address}`,
        `Điện máy Xanh ${address}`
    ];

    return Array.from(new Set(templates.map(s => s.trim()).filter(Boolean)));
}

export function getContractOutputWarnings(
    docTypes: ContractDocType[],
    meta: ContractMeta,
    buyer: PartyInfo,
    items: CalculatedProductItem[]
): string[] {
    const warnings: string[] = [];

    if (!meta.contractNumber?.trim() && docTypes.some(d => d !== 'quotation')) {
        warnings.push('Chưa nhập Số hợp đồng (đang hiển thị chỗ trống).');
    }
    if (!buyer.companyName?.trim() && !buyer.representative?.trim()) {
        warnings.push('Chưa nhập Tên công ty / Người đại diện Bên Mua.');
    }
    if (!buyer.taxCode?.trim() && docTypes.some(d => d !== 'quotation')) {
        warnings.push('Chưa nhập Mã số thuế Bên Mua.');
    }
    const hasNamedItem = items.some(it => it.name.trim().length > 0);
    if (!hasNamedItem) {
        warnings.push('Danh sách hàng hóa chưa có tên sản phẩm.');
    }
    const hasZeroTotal = items.every(it => it.amountAfterVat <= 0);
    if (hasZeroTotal) {
        warnings.push('Tổng giá trị đơn hàng hiện bằng 0 đ.');
    }
    if (!meta.signDate && docTypes.includes('contract')) {
        warnings.push('Ngày ký hợp đồng đang để trống (___/___/202_ để điền tay).');
    }

    return warnings;
}

export function printContractDocuments(containerEl: HTMLElement | null, documentTitle: string): void {
    if (!containerEl) return;

    // Xóa iframe in cũ nếu còn tồn tại
    const existingFrame = document.getElementById('sales-contract-print-frame');
    if (existingFrame) {
        existingFrame.remove();
    }

    // Thu thập toàn bộ CSS (Tailwind dev <style> và production <link rel="stylesheet">)
    const headStylesHtml = Array.from(
        document.querySelectorAll('style, link[rel="stylesheet"]')
    )
        .map(el => el.outerHTML)
        .join('\n');

    const iframe = document.createElement('iframe');
    iframe.id = 'sales-contract-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc) {
        iframe.remove();
        window.print();
        return;
    }

    const htmlContent = containerEl.innerHTML;
    frameDoc.open();
    frameDoc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8" />
    <title>${escapeHtmlText(documentTitle)}</title>
    ${headStylesHtml}
    <style>
        @page {
            size: A4 portrait;
            margin: 14mm 16mm 14mm 16mm;
        }
        html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            font-family: "Times New Roman", Times, serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
        }
        .contract-print-sheet,
        .contract-print-sheet * {
            font-family: "Times New Roman", Times, serif !important;
        }
        .contract-print-sheet {
            width: 100% !important;
            max-width: 100% !important;
            min-height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
            page-break-after: always;
            break-after: page;
        }
        .contract-print-sheet:last-child {
            page-break-after: auto;
            break-after: auto;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        tr, td, th {
            page-break-inside: avoid;
            break-inside: avoid;
        }
        .avoid-break {
            page-break-inside: avoid;
            break-inside: avoid;
        }
    </style>
</head>
<body>
    ${htmlContent}
</body>
</html>`);
    frameDoc.close();

    let printed = false;
    const triggerPrint = () => {
        if (printed) return;
        printed = true;
        const win = iframe.contentWindow;
        if (!win) return;
        win.focus();
        win.print();
        // Dọn dẹp iframe sau khi hộp thoại in đóng
        setTimeout(() => {
            iframe.remove();
        }, 1500);
    };

    // Chờ CSS/resources trong iframe load xong
    iframe.onload = () => {
        setTimeout(triggerPrint, 200);
    };

    // Fallback nếu trình duyệt đã trigger load trước khi gán onload
    setTimeout(() => {
        if (document.body.contains(iframe) && frameDoc.readyState === 'complete') {
            triggerPrint();
        }
    }, 600);
}
