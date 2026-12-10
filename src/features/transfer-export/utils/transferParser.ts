import ExcelJS from 'exceljs';
import { removeVietnameseTones } from '../../../shared/utils/exportImage';
import type {
    ParsedTransferMessage,
    TransferExportRow,
    TransferExportStoreGroup,
    TransferFilterKeyword
} from '../types';

/**
 * Chuẩn hóa chuỗi để so khớp không dấu, không phân biệt hoa/thường và khoảng trắng thừa.
 */
export function normalizeMatchText(value: string): string {
    return removeVietnameseTones(String(value || ''))
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Bóc tách khung giờ, link Excel và mốc thời gian cập nhật từ tin nhắn mẫu.
 */
export function parseNotificationMessage(rawText: string): ParsedTransferMessage {
    const text = String(rawText || '').trim();
    if (!text) {
        return { timeSlot: null, updatedAtText: null, excelUrl: null };
    }

    const urlMatch = text.match(/https?:\/\/[^\s"'<>]+?\.xlsx(?:\?[^\s"'<>]*)?/i)
        || text.match(/https?:\/\/[^\s"'<>]+/i);
    const excelUrl = urlMatch ? urlMatch[0].trim() : null;

    const slotMatch = text.match(/vào\s+lúc\s+([^\n\r]+)/i)
        || text.match(/\b(\d{1,2}h\d{0,2})\b/i);
    const timeSlot = slotMatch ? slotMatch[1].trim() : null;

    const updatedMatch = text.match(/cập\s*nhật\s*lúc\s*`?([^`\n\r]+)`?/i);
    const updatedAtText = updatedMatch ? updatedMatch[1].replace(/`/g, '').trim() : null;

    return {
        timeSlot,
        updatedAtText,
        excelUrl
    };
}

function getCellText(cellValue: ExcelJS.CellValue): string {
    if (cellValue === null || cellValue === undefined) return '';
    if (typeof cellValue === 'string' || typeof cellValue === 'number' || typeof cellValue === 'boolean') {
        return String(cellValue).trim();
    }
    if (cellValue instanceof Date) {
        return cellValue.toLocaleString('vi-VN');
    }
    if (typeof cellValue === 'object') {
        if ('richText' in cellValue && Array.isArray(cellValue.richText)) {
            return cellValue.richText.map((part) => part.text || '').join('').trim();
        }
        if ('text' in cellValue && typeof cellValue.text === 'string') {
            return cellValue.text.trim();
        }
        if ('result' in cellValue && cellValue.result !== undefined && cellValue.result !== null) {
            return String(cellValue.result).trim();
        }
    }
    return '';
}

interface ColumnHeaderMatch {
    headerRowNumber: number;
    storeColIdx: number;
    requestCodeColIdx: number;
}

function findTransferColumns(ws: ExcelJS.Worksheet): ColumnHeaderMatch | null {
    const maxScanRow = Math.min(ws.rowCount || 20, 25);

    for (let r = 1; r <= maxScanRow; r++) {
        const row = ws.getRow(r);
        let storeColIdx = -1;
        let requestCodeColIdx = -1;

        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
            const norm = normalizeMatchText(getCellText(cell.value));
            if (!norm) return;

            if (
                storeColIdx === -1 &&
                (norm.includes('sieu thi xuat chuyen') ||
                    (norm.includes('sieu thi') && norm.includes('xuat chuyen')))
            ) {
                storeColIdx = colNumber;
            } else if (
                requestCodeColIdx === -1 &&
                (norm.includes('ma yeu cau') || norm === 'yeu cau')
            ) {
                requestCodeColIdx = colNumber;
            }
        });

        if (storeColIdx !== -1 && requestCodeColIdx !== -1) {
            return {
                headerRowNumber: r,
                storeColIdx,
                requestCodeColIdx
            };
        }
    }

    return null;
}

/**
 * Đọc buffer file Excel và trích xuất danh sách (SIÊU THỊ XUẤT CHUYỂN, MÃ YÊU CẦU).
 */
export async function parseTransferExcelBuffer(buffer: ArrayBuffer): Promise<TransferExportRow[]> {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    const rows: TransferExportRow[] = [];
    const seenPairs = new Set<string>();

    for (const ws of wb.worksheets) {
        if (ws.state && ws.state !== 'visible') continue;

        const match = findTransferColumns(ws);
        if (!match) continue;

        for (let r = match.headerRowNumber + 1; r <= ws.rowCount; r++) {
            const row = ws.getRow(r);
            const storeName = getCellText(row.getCell(match.storeColIdx).value);
            const requestCode = getCellText(row.getCell(match.requestCodeColIdx).value);

            if (!storeName || !requestCode) continue;

            const normStore = normalizeMatchText(storeName);
            const normCode = normalizeMatchText(requestCode);
            if (normStore === 'tong' || normStore === 'tong cong' || normCode === 'ma yeu cau') {
                continue;
            }

            const dedupKey = `${normStore}::${requestCode.toUpperCase()}`;
            if (seenPairs.has(dedupKey)) continue;
            seenPairs.add(dedupKey);

            rows.push({
                storeName,
                requestCode
            });
        }

        if (rows.length > 0) {
            break;
        }
    }

    if (rows.length === 0) {
        throw new Error(
            'Không tìm thấy dữ liệu hợp lệ với 2 cột "SIÊU THỊ XUẤT CHUYỂN" và "MÃ YÊU CẦU" trong file Excel.'
        );
    }

    return rows;
}

/**
 * Lọc danh sách theo các cụm từ khóa cấu hình và gom nhóm, sắp xếp theo tên ST.
 */
export function filterAndGroupTransferRows(
    rows: TransferExportRow[],
    keywords: TransferFilterKeyword[]
): TransferExportStoreGroup[] {
    const activeKeywords = keywords
        .filter((k) => k.enabled && k.keyword.trim().length > 0)
        .map((k) => normalizeMatchText(k.keyword));

    const filteredRows =
        activeKeywords.length === 0
            ? rows
            : rows.filter((row) => {
                  const normStore = normalizeMatchText(row.storeName);
                  return activeKeywords.some((kw) => normStore.includes(kw));
              });

    const grouped = new Map<string, { displayName: string; codes: Set<string> }>();

    for (const row of filteredRows) {
        const cleanStore = row.storeName.trim();
        const key = normalizeMatchText(cleanStore);
        const existing = grouped.get(key);
        if (existing) {
            existing.codes.add(row.requestCode.trim());
        } else {
            grouped.set(key, {
                displayName: cleanStore,
                codes: new Set([row.requestCode.trim()])
            });
        }
    }

    return Array.from(grouped.values())
        .sort((a, b) =>
            a.displayName.localeCompare(b.displayName, 'vi', {
                sensitivity: 'base',
                numeric: true
            })
        )
        .map((entry) => ({
            storeName: entry.displayName,
            requestCodes: Array.from(entry.codes).sort((a, b) =>
                a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' })
            )
        }));
}

/**
 * Tạo nội dung tin nhắn văn bản: tên ST kèm danh sách mã yêu cầu, cách nhau 1 dòng trống giữa các ST.
 */
export function buildTransferExportMessage(groups: TransferExportStoreGroup[]): string {
    return groups
        .map((group) => [group.storeName, ...group.requestCodes].join('\n'))
        .join('\n\n');
}
