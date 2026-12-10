import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import type { FlashSaleItem } from '../types';

export const FLASH_SALE_GROUP_ORDER = [
    'Tivi',
    'Loa Kéo',
    'Tủ Lạnh',
    'Máy Giặt',
    'Máy Lọc Nước',
    'GIA DỤNG',
    'Quạt Máy',
    'XE ĐẠP',
    'QUẠT TRẦN'
] as const;

export function cleanFlashSaleProductName(name: string): string {
    return String(name || '')
        .replace(/\s*\(\s*imei\s*\)\s*/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function normalizeFlashSaleGroup(
    rawGroup: string,
    productName: string = '',
    groupRenames?: Record<string, string>
): string {
    const normName = normalizeHeader(productName);
    const normGroup = normalizeHeader(rawGroup);
    const combined = `${normGroup} ${normName}`.trim();

    let resolved = '';

    // 1. Ưu tiên nhận diện theo tên sản phẩm rõ ràng để tránh Tivi <-> Loa Kéo bị gán nhầm từ cột nhóm
    if (normName) {
        if (
            /\bloa\s*(keo|karaoke|bluetooth|thanh|xach tay|di dong|vi tinh|nghe nhac)\b/.test(normName) ||
            /^loa\b/.test(normName) ||
            /\bsoundbar\b/.test(normName) ||
            /\bdan am thanh\b/.test(normName)
        ) {
            resolved = 'Loa Kéo';
        } else if (
            /\b(tivi|smart tivi|google tivi|android tivi|qled|qned|oled)\b/.test(normName) ||
            /^tv\b/.test(normName)
        ) {
            resolved = 'Tivi';
        } else if (normName.includes('may say toc')) {
            resolved = 'GIA DỤNG';
        } else if (
            normName.includes('may giat') ||
            normName.includes('may say') ||
            normName.includes('may rua chen') ||
            normName.includes('may rua bat') ||
            normName.includes('rua chen') ||
            normName.includes('rua bat')
        ) {
            resolved = 'Máy Giặt';
        } else if (normName.includes('tu lanh') || normName.includes('tu dong') || normName.includes('tu mat')) {
            resolved = 'Tủ Lạnh';
        } else if (normName.includes('xe dap')) {
            resolved = 'XE ĐẠP';
        } else if (normName.includes('quat tran')) {
            resolved = 'QUẠT TRẦN';
        } else if (normName.includes('quat ') || normName.startsWith('quat')) {
            resolved = 'Quạt Máy';
        } else if (
            normName.includes('ban ui') ||
            normName.includes('lo vi song') ||
            normName.includes('noi com')
        ) {
            resolved = 'GIA DỤNG';
        }
    }

    // 2. Nếu tên SP chưa chốt được, xét theo cột Nhóm hàng
    if (!resolved) {
        if (normGroup.includes('may say toc')) {
            resolved = 'GIA DỤNG';
        } else if (
            normGroup.includes('may giat') ||
            normGroup.includes('may say') ||
            normGroup.includes('may rua chen') ||
            normGroup.includes('may rua bat') ||
            normGroup.includes('rua chen') ||
            normGroup.includes('rua bat')
        ) {
            resolved = 'Máy Giặt';
        } else if (normGroup.includes('loa')) {
            resolved = 'Loa Kéo';
        } else if (normGroup.includes('tivi') || normGroup === 'tv' || (normGroup.includes('dien tu') && normName.includes('tivi'))) {
            resolved = 'Tivi';
        } else if (normGroup.includes('tu lanh') || normGroup.includes('tu dong') || normGroup.includes('tu mat')) {
            resolved = 'Tủ Lạnh';
        } else if (normGroup.includes('loc nuoc')) {
            resolved = 'Máy Lọc Nước';
        } else if (normGroup.includes('xe dap')) {
            resolved = 'XE ĐẠP';
        } else if (normGroup.includes('quat tran')) {
            resolved = 'QUẠT TRẦN';
        } else if (normGroup.includes('quat')) {
            resolved = 'Quạt Máy';
        } else if (
            normGroup.includes('gia dung') ||
            normGroup.includes('ban ui') ||
            normGroup.includes('lo vi song') ||
            normGroup.includes('bep') ||
            normGroup.includes('noi') ||
            normGroup.includes('binh') ||
            normGroup.includes('may xay') ||
            normGroup.includes('may hut')
        ) {
            resolved = 'GIA DỤNG';
        }
    }

    // 3. Fallback tổng hợp
    if (!resolved) {
        if (combined.includes('may say toc')) resolved = 'GIA DỤNG';
        else if (combined.includes('may giat') || combined.includes('may say') || combined.includes('rua chen') || combined.includes('rua bat')) resolved = 'Máy Giặt';
        else if (combined.includes('tu lanh') || combined.includes('tu dong') || combined.includes('tu mat')) resolved = 'Tủ Lạnh';
        else if (combined.includes('loc nuoc')) resolved = 'Máy Lọc Nước';
        else if (combined.includes('xe dap')) resolved = 'XE ĐẠP';
        else if (combined.includes('quat tran')) resolved = 'QUẠT TRẦN';
        else if (combined.includes('quat')) resolved = 'Quạt Máy';
        else if (combined.includes('tivi') || combined.includes('qned') || combined.includes('oled')) resolved = 'Tivi';
        else if (combined.includes('loa')) resolved = 'Loa Kéo';
        else resolved = rawGroup.trim() || 'GIA DỤNG';
    }

    if (groupRenames && groupRenames[resolved]) {
        return groupRenames[resolved];
    }
    return resolved;
}

export function isUnlimitedQuotaFlashSaleGroup(groupName: string): boolean {
    const norm = normalizeHeader(groupName);
    return norm === 'quat may' || norm === 'quat tran' || norm === 'xe dap';
}

export function getFlashSaleGroupRank(groupName: string, customOrder?: string[]): number {
    const orderList = customOrder && customOrder.length > 0 ? customOrder : [...FLASH_SALE_GROUP_ORDER];
    const idx = orderList.findIndex(g => g.toLowerCase() === groupName.trim().toLowerCase());
    return idx >= 0 ? idx : orderList.length;
}

function extractCellString(val: any): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (Array.isArray(val.richText)) {
            return val.richText.map((t: any) => t.text || '').join('').trim();
        }
        if (val.result !== undefined) return String(val.result).trim();
        if (val.text !== undefined) return String(val.text).trim();
    }
    return String(val).trim();
}

function parsePriceNumber(val: any): number {
    if (typeof val === 'number' && isFinite(val)) return Math.round(val);
    const raw = extractCellString(val);
    if (!raw) return 0;
    // Loại bỏ các ô chứa text mô tả/mật khẩu/tiêu đề ngày tháng (vd: "pass: 123", "DSSP ... (04-06/12)")
    const strippedCurrency = raw.replace(/\s*(vn[dđ]|[dđ])\s*$/i, '').trim();
    if (!/^-?[\d.,\s]+$/.test(strippedCurrency)) return 0;
    let str = strippedCurrency.replace(/\s+/g, '').replace(/,/g, '');
    if (/^-?\d{1,3}(\.\d{3})+$/.test(str)) {
        str = str.replace(/\./g, '');
    }
    const num = parseFloat(str);
    return isFinite(num) ? Math.round(num) : 0;
}

function findColumnIndices(headers: string[]) {
    let groupIdx = -1;
    let codeIdx = -1;
    let nameIdx = -1;
    let origPriceIdx = -1;
    let salePriceIdx = -1;
    let noteIdx = -1;
    let quotaIdx = -1;

    headers.forEach((raw, idx) => {
        const h = normalizeHeader(raw);
        if (!h) return;

        if (groupIdx === -1 && (h === 'nhom' || h.includes('nhom hang') || h.includes('nganh hang') || h.includes('loai sp'))) {
            groupIdx = idx;
        } else if (
            codeIdx === -1 &&
            (h.includes('ma san pham') ||
                h.includes('code san pham') ||
                h.includes('code imei') ||
                h === 'code' ||
                h === 'ma sp' ||
                h === 'imei')
        ) {
            codeIdx = idx;
        } else if (
            nameIdx === -1 &&
            (h.includes('model') ||
                h.includes('ten san pham') ||
                h.includes('ten imei') ||
                h === 'ten sp' ||
                h === 'san pham')
        ) {
            nameIdx = idx;
        } else if (
            salePriceIdx === -1 &&
            (h.includes('gia ban event') ||
                h.includes('gia km') ||
                h.includes('gia giam') ||
                h.includes('gia gio vang') ||
                h.includes('gia ban gio vang') ||
                h.includes('gia cuoi') ||
                (h.includes('gia') && h.includes('gvgs')) ||
                (h.includes('gia') && h.includes('gsgv')) ||
                h === 'gsgv' ||
                h.includes('gia sau giam') ||
                h.includes('gia sgv') ||
                h === 'sgv' ||
                (h.includes('gia') && h.includes('gia soc')))
        ) {
            salePriceIdx = idx;
        } else if (
            origPriceIdx === -1 &&
            (h.includes('gia niem yet') ||
                h.includes('gia ban ny') ||
                h.includes('gia ny') ||
                h === 'gia ban' ||
                h.startsWith('gia ban (') ||
                h.startsWith('gia ban('))
        ) {
            origPriceIdx = idx;
        } else if (quotaIdx === -1 && (h.includes('so suat') || h === 'suat' || h.includes('ngay 27') || h.includes('suat/ngay') || h.includes('suat ngay'))) {
            quotaIdx = idx;
        } else if (noteIdx === -1 && (h.includes('ghi chu') || h === 'note' || h.includes('phan bo so suat'))) {
            noteIdx = idx;
        }
    });

    return { groupIdx, codeIdx, nameIdx, origPriceIdx, salePriceIdx, noteIdx, quotaIdx };
}

export function shortenDailyQuotaText(text: string): string {
    const clean = extractCellString(text);
    if (!clean) return '';
    if (/kh[oô]ng\s*gi[oớ]i\s*h[aạ]n/i.test(clean)) return 'Không giới hạn';
    const m = clean.match(/(\d+)\s*su[aấ]t/i);
    if (m) return `${m[1]} suất`;
    if (/^\d+$/.test(clean)) return `${clean} suất`;
    return clean.length <= 24 ? clean : '';
}

function extractDailyQuota(rawQuota: string, noteText: string, fileName: string): string {
    const fromDirect = shortenDailyQuotaText(rawQuota);
    if (fromDirect) return fromDirect;

    const fromNote = shortenDailyQuotaText(noteText);
    if (fromNote) return fromNote;

    const mFile = fileName.match(/\((\d+)\s*su[aấ]t\)/i) || fileName.match(/(\d+)\s*su[aấ]t/i);
    if (mFile) return `${mFile[1]} suất`;
    return '';
}

function normalizeHeader(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/\s+/g, ' ')
        .trim();
}

function buildFlashSaleItem(
    rawGroup: string,
    rawCode: string,
    rawName: string,
    origPrice: number,
    salePrice: number,
    note: string,
    fileName: string,
    rawQuota: string = ''
): FlashSaleItem | null {
    const code = rawCode.trim();
    const name = cleanFlashSaleProductName(rawName);
    if (!code && !name) return null;
    if (salePrice <= 0 && origPrice <= 0) return null;

    // Bỏ qua các dòng tiêu đề lặp, dòng link tờ rơi, hoặc dòng tổng
    const normCode = normalizeHeader(code);
    const normName = normalizeHeader(name);
    if (
        normName.includes('ten san pham') ||
        normName.includes('model gio vang') ||
        normName.startsWith('dssp ') ||
        normName.startsWith('link ') ||
        normCode.startsWith('link ') ||
        normCode.startsWith('http')
    ) {
        return null;
    }

    const finalOrig = origPrice > 0 ? origPrice : salePrice;
    const finalSale = salePrice > 0 ? salePrice : origPrice;
    if (finalOrig < 10000 && finalSale < 10000) return null;
    const discountPct =
        finalOrig > 0 && finalOrig >= finalSale
            ? Math.round(((finalOrig - finalSale) / finalOrig) * 100)
            : 0;

    const categoryGroup = normalizeFlashSaleGroup(rawGroup || inferGroupFromFileName(fileName), name);
    const dailyQuota = isUnlimitedQuotaFlashSaleGroup(categoryGroup)
        ? 'Không giới hạn'
        : extractDailyQuota(rawQuota, note, fileName);

    return {
        id: `${code || normName}_${finalSale}`,
        category_group: categoryGroup,
        product_code: code || '--',
        product_name: name || code,
        original_price: finalOrig,
        sale_price: finalSale,
        discount_percent: discountPct,
        daily_quota: dailyQuota || undefined,
        note: note.trim() || undefined,
        source_file: fileName
    };
}

function inferGroupFromFileName(fileName: string): string {
    const norm = normalizeHeader(fileName);
    if (norm.includes('dien tu') || norm.includes('tivi')) return 'Điện tử';
    if (norm.includes('tu lanh') || norm.includes('tu dong')) return 'Tủ Lạnh';
    if (norm.includes('may giat')) return 'Máy giặt';
    if (norm.includes('loc nuoc')) return 'Máy lọc nước';
    if (norm.includes('xe dap')) return 'XE ĐẠP';
    if (norm.includes('quat tran')) return 'QUẠT TRẦN';
    if (norm.includes('quat')) return 'Quạt Máy';
    if (norm.includes('lo vi song') || norm.includes('bep gas') || norm.includes('ban ui') || norm.includes('gia dung')) return 'Gia dụng';
    return 'Khác';
}

function isHeaderCandidate(cols: ReturnType<typeof findColumnIndices>): boolean {
    return (cols.codeIdx !== -1 || cols.nameIdx !== -1) && (cols.origPriceIdx !== -1 || cols.salePriceIdx !== -1);
}

/**
 * Bóc tách dữ liệu Giờ Vàng Giá Sốc từ nhiều sheet của file .xlsx
 */
async function parseXlsxFile(file: File): Promise<FlashSaleItem[]> {
    const buffer = await file.arrayBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer);

    const extracted: FlashSaleItem[] = [];

    for (const ws of wb.worksheets) {
        // Chỉ rà soát dữ liệu từ các sheet đang hiển thị, bỏ qua các sheet bị ẩn (hidden / veryHidden)
        if (ws.state && ws.state !== 'visible') continue;
        const sheetNorm = normalizeHeader(ws.name);
        // Bỏ qua các sheet danh sách siêu thị / chi tiết siêu thị áp dụng để tránh quét thừa
        if (
            sheetNorm.includes('ds ap dung') ||
            sheetNorm.includes('danh sach sieu thi') ||
            sheetNorm.includes('chi tiet st') ||
            sheetNorm.includes('chi tiet sieu thi') ||
            sheetNorm.includes('chi tiet shop') ||
            sheetNorm.includes('danh sach gvgs') ||
            sheetNorm.includes('ds shop')
        ) {
            continue;
        }

        let headerRowIdx = -1;
        let headerNoteText = '';
        let cols = { groupIdx: -1, codeIdx: -1, nameIdx: -1, origPriceIdx: -1, salePriceIdx: -1, noteIdx: -1, quotaIdx: -1 };

        const maxScan = Math.min(15, ws.rowCount);
        for (let r = 1; r <= maxScan; r++) {
            const rowVals = (ws.getRow(r).values as any[]).slice(1).map(extractCellString);
            const candidate = findColumnIndices(rowVals);
            if (isHeaderCandidate(candidate)) {
                headerRowIdx = r;
                cols = candidate;
                headerNoteText = cols.noteIdx !== -1 ? rowVals[cols.noteIdx] || '' : '';
                break;
            }
        }

        if (headerRowIdx === -1) continue;

        for (let r = headerRowIdx + 1; r <= ws.rowCount; r++) {
            const row = ws.getRow(r);
            const vals = (row.values as any[]).slice(1);
            if (!vals || vals.length === 0) continue;

            // Hỗ trợ nhiều bảng nối tiếp trong cùng 1 sheet (vd: Xe đạp + Quạt trần)
            const rowStrs = vals.map(extractCellString);
            const reHeader = findColumnIndices(rowStrs);
            if (isHeaderCandidate(reHeader)) {
                cols = reHeader;
                headerNoteText = cols.noteIdx !== -1 ? rowStrs[cols.noteIdx] || '' : '';
                continue;
            }

            const rawGroup = cols.groupIdx !== -1 ? extractCellString(vals[cols.groupIdx]) : '';
            const rawCode = cols.codeIdx !== -1 ? extractCellString(vals[cols.codeIdx]) : '';
            const rawName = cols.nameIdx !== -1 ? extractCellString(vals[cols.nameIdx]) : '';
            const origPrice = cols.origPriceIdx !== -1 ? parsePriceNumber(vals[cols.origPriceIdx]) : 0;
            const salePrice = cols.salePriceIdx !== -1 ? parsePriceNumber(vals[cols.salePriceIdx]) : 0;
            const note = (cols.noteIdx !== -1 ? extractCellString(vals[cols.noteIdx]) : '') || headerNoteText;
            const rawQuota = cols.quotaIdx !== -1 ? extractCellString(vals[cols.quotaIdx]) : '';

            const item = buildFlashSaleItem(rawGroup, rawCode, rawName, origPrice, salePrice, note, file.name, rawQuota);
            if (item) extracted.push(item);
        }
    }

    return extracted;
}

/**
 * Bóc tách bảng sản phẩm từ file .docx bằng mammoth -> HTML -> DOMParser
 */
async function parseDocxFile(file: File): Promise<FlashSaleItem[]> {
    const buffer = await file.arrayBuffer();
    try {
        const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
        const doc = new DOMParser().parseFromString(result.value, 'text/html');
        const bodyQuota = shortenDailyQuotaText(doc.body?.textContent || '');
        const tables = Array.from(doc.querySelectorAll('table'));
        const extracted: FlashSaleItem[] = [];

        for (const tbl of tables) {
            const rows = Array.from(tbl.querySelectorAll('tr')).map(tr =>
                Array.from(tr.querySelectorAll('td, th')).map(cell =>
                    (cell.textContent || '').replace(/\s+/g, ' ').trim()
                )
            );
            if (rows.length < 2) continue;

            let headerIdx = -1;
            let cols = { groupIdx: -1, codeIdx: -1, nameIdx: -1, origPriceIdx: -1, salePriceIdx: -1, noteIdx: -1, quotaIdx: -1 };
            for (let i = 0; i < Math.min(5, rows.length); i++) {
                const candidate = findColumnIndices(rows[i]);
                if (isHeaderCandidate(candidate)) {
                    headerIdx = i;
                    cols = candidate;
                    break;
                }
            }
            if (headerIdx === -1) continue;

            for (let r = headerIdx + 1; r < rows.length; r++) {
                const row = rows[r];
                const reHeader = findColumnIndices(row);
                if (isHeaderCandidate(reHeader)) {
                    cols = reHeader;
                    continue;
                }

                const rawGroup = cols.groupIdx !== -1 ? row[cols.groupIdx] || '' : '';
                const rawCode = cols.codeIdx !== -1 ? row[cols.codeIdx] || '' : '';
                const rawName = cols.nameIdx !== -1 ? row[cols.nameIdx] || '' : '';
                const origPrice = cols.origPriceIdx !== -1 ? parsePriceNumber(row[cols.origPriceIdx]) : 0;
                const salePrice = cols.salePriceIdx !== -1 ? parsePriceNumber(row[cols.salePriceIdx]) : 0;
                const note = cols.noteIdx !== -1 ? row[cols.noteIdx] || '' : '';
                const rawQuota = (cols.quotaIdx !== -1 ? row[cols.quotaIdx] || '' : '') || bodyQuota;

                const item = buildFlashSaleItem(rawGroup, rawCode, rawName, origPrice, salePrice, note, file.name, rawQuota);
                if (item) extracted.push(item);
            }
        }
        return extracted;
    } catch (err) {
        console.warn(`[gvgsParser] Lỗi đọc file .docx (${file.name}):`, err);
        return [];
    }
}

/**
 * Bóc tách & khử trùng lặp hàng loạt file Giờ Vàng Giá Sốc (.xlsx / .docx)
 */
export async function parseMultipleGvgsFiles(files: File[]): Promise<{
    items: FlashSaleItem[];
    rawCount: number;
    fileNames: string[];
}> {
    const allRaw: FlashSaleItem[] = [];
    const fileNames: string[] = [];

    for (const file of files) {
        fileNames.push(file.name);
        const lower = file.name.toLowerCase();
        if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
            const rows = await parseXlsxFile(file);
            allRaw.push(...rows);
        } else if (lower.endsWith('.docx')) {
            const rows = await parseDocxFile(file);
            allRaw.push(...rows);
        }
    }

    // Khử trùng lặp theo (Mã SP + Giá giảm) hoặc (Tên SP chuẩn hóa + Giá giảm)
    const dedupMap = new Map<string, FlashSaleItem>();
    for (const item of allRaw) {
        const key = `${item.product_code !== '--' ? item.product_code : normalizeHeader(item.product_name)}__${item.sale_price}`;
        const existing = dedupMap.get(key);
        if (!existing) {
            dedupMap.set(key, item);
        } else if (existing.category_group === 'Khác' && item.category_group !== 'Khác') {
            dedupMap.set(key, item);
        }
    }

    const sorted = Array.from(dedupMap.values()).sort(
        (a, b) =>
            getFlashSaleGroupRank(a.category_group) - getFlashSaleGroupRank(b.category_group) ||
            a.category_group.localeCompare(b.category_group, 'vi') ||
            a.original_price - b.original_price ||
            a.product_name.localeCompare(b.product_name, 'vi')
    );

    return {
        items: sorted,
        rawCount: allRaw.length,
        fileNames
    };
}
