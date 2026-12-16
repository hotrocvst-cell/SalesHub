import type { CalculatedProductItem, ContractMeta, ContractProductItem } from '../types';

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
    <title>${documentTitle}</title>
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
