import { supabase } from '../../../core/lib/supabase';
import {
    getAvailableApiKeys,
    STANDARD_GEMINI_MODELS,
    resolveActiveGeminiKey,
    fetchAdminGeminiKeyCloud
} from '../../data-update/services/geminiApiKeyService';

export type PromoSectionColor = 'yellow' | 'cyan' | 'green' | 'blue' | 'orange' | 'purple' | 'rose';

export const PROMO_COLOR_PALETTE: Record<
    PromoSectionColor,
    { label: string; headerClass: string; swatchClass: string }
> = {
    yellow: {
        label: 'Vàng',
        headerClass: 'bg-yellow-300 text-slate-950',
        swatchClass: 'bg-yellow-300 border-yellow-500'
    },
    cyan: {
        label: 'Xanh Cyan',
        headerClass: 'bg-cyan-300 text-slate-950',
        swatchClass: 'bg-cyan-300 border-cyan-500'
    },
    green: {
        label: 'Xanh Lá',
        headerClass: 'bg-green-400 text-slate-950',
        swatchClass: 'bg-green-400 border-green-600'
    },
    blue: {
        label: 'Xanh Dương',
        headerClass: 'bg-blue-500 text-white',
        swatchClass: 'bg-blue-500 border-blue-700'
    },
    orange: {
        label: 'Cam',
        headerClass: 'bg-orange-300 text-slate-950',
        swatchClass: 'bg-orange-300 border-orange-500'
    },
    purple: {
        label: 'Tím',
        headerClass: 'bg-purple-400 text-white',
        swatchClass: 'bg-purple-400 border-purple-600'
    },
    rose: {
        label: 'Hồng',
        headerClass: 'bg-rose-300 text-slate-950',
        swatchClass: 'bg-rose-300 border-rose-500'
    }
};

const AUTO_COLOR_ORDER: PromoSectionColor[] = ['yellow', 'cyan', 'green', 'blue', 'orange', 'purple', 'rose'];

export interface PromoRow {
    id: string;
    stt: string;
    content: string;
    value: string;
}

export interface PromoSection {
    id: string;
    title: string;
    note?: string;
    colorTheme: PromoSectionColor;
    rows: PromoRow[];
}

export interface PromoProgramBoard {
    id: string;
    title: string;
    time_range: string;
    method: string;
    note: string;
    sections: PromoSection[];
    source_type: 'PDF' | 'EXCEL' | 'MANUAL';
    is_active: boolean;
    updated_by?: string;
    updated_at?: string;
}

export const PROMO_PROGRAM_SQL_DDL = `-- Bảng lưu trữ nội dung Chương trình PMH (bản dọc chuẩn smartphone)
CREATE TABLE IF NOT EXISTS public.promo_program_boards (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    time_range TEXT DEFAULT '',
    method TEXT DEFAULT '',
    note TEXT DEFAULT '',
    sections JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_type TEXT DEFAULT 'MANUAL',
    is_active BOOLEAN DEFAULT true,
    updated_by TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promo_program_boards_updated ON public.promo_program_boards (updated_at DESC);

ALTER TABLE public.promo_program_boards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "promo_program_boards_all_policy" ON public.promo_program_boards;
CREATE POLICY "promo_program_boards_all_policy"
ON public.promo_program_boards FOR ALL USING (true) WITH CHECK (true);`;

const LS_KEY = 'saleshub_promo_program_boards_v1';

function readLocalBoards(): PromoProgramBoard[] {
    try {
        const raw = localStorage.getItem(LS_KEY);
        return raw ? (JSON.parse(raw) as PromoProgramBoard[]) : [];
    } catch {
        return [];
    }
}

function writeLocalBoards(boards: PromoProgramBoard[]) {
    try {
        localStorage.setItem(LS_KEY, JSON.stringify(boards));
    } catch {
        // Bỏ qua nếu đầy LocalStorage
    }
}

function isTableMissingError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    return error.code === 'PGRST205' || /could not find the table/i.test(error.message || '');
}

export async function fetchPromoBoards(): Promise<{
    boards: PromoProgramBoard[];
    tableReady: boolean;
    source: 'cloud' | 'local';
    error?: string;
}> {
    const localBoards = readLocalBoards();
    try {
        const { data, error } = await supabase
            .from('promo_program_boards')
            .select('*')
            .order('updated_at', { ascending: false });

        if (isTableMissingError(error)) {
            return {
                boards: localBoards,
                tableReady: false,
                source: 'local',
                error: 'Chưa khởi tạo bảng promo_program_boards trên Supabase.'
            };
        }
        if (error) throw error;

        const cloudBoards = (data || []) as PromoProgramBoard[];
        writeLocalBoards(cloudBoards);
        return { boards: cloudBoards, tableReady: true, source: 'cloud' };
    } catch (err: any) {
        return {
            boards: localBoards,
            tableReady: true,
            source: 'local',
            error: err?.message || 'Không thể tải từ Supabase, đang dùng dữ liệu cache.'
        };
    }
}

export async function savePromoBoard(
    board: PromoProgramBoard
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const payload: PromoProgramBoard = {
        ...board,
        updated_at: new Date().toISOString()
    };

    const existing = readLocalBoards().filter(b => b.id !== payload.id);
    writeLocalBoards([payload, ...existing]);

    try {
        const { error } = await supabase
            .from('promo_program_boards')
            .upsert(payload, { onConflict: 'id' });

        if (isTableMissingError(error)) {
            return { success: false, tableReady: false, error: 'Chưa tạo bảng promo_program_boards trên Supabase.' };
        }
        if (error) throw error;
        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message || 'Lỗi lưu lên Supabase.' };
    }
}

export async function deletePromoBoard(
    boardId: string
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    writeLocalBoards(readLocalBoards().filter(b => b.id !== boardId));
    try {
        const { error } = await supabase.from('promo_program_boards').delete().eq('id', boardId);
        if (isTableMissingError(error)) return { success: false, tableReady: false };
        if (error) throw error;
        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message };
    }
}

function makeUid(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ==========================================
// BÓC TÁCH PDF BỐ CỤC NGANG -> DỌC BẰNG GEMINI
// ==========================================

function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const res = String(reader.result || '');
            const commaIdx = res.indexOf(',');
            resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error('Không thể đọc file PDF.'));
        reader.readAsDataURL(file);
    });
}

export async function parsePromoPdfWithGemini(file: File): Promise<Omit<PromoProgramBoard, 'id'>> {
    let keyInfo = resolveActiveGeminiKey();
    let apiKeys = getAvailableApiKeys(keyInfo.key);
    if (apiKeys.length === 0) {
        await fetchAdminGeminiKeyCloud();
        keyInfo = resolveActiveGeminiKey();
        apiKeys = getAvailableApiKeys(keyInfo.key);
    }
    if (apiKeys.length === 0) {
        throw new Error('Chưa có Gemini API Key. Vui lòng bấm nút "Key AI" để cấu hình API Key.');
    }

    const base64Data = await fileToBase64(file);
    const prompt = `Bạn là chuyên gia số hóa tài liệu khuyến mãi bán lẻ.
Hãy đọc toàn bộ file PDF đính kèm (đang trình bày theo bố cục chiều ngang với nhiều bảng/nhóm đặt cạnh nhau từ trái sang phải) và chuyển đổi thành JSON chuẩn để hiển thị theo bố cục CHIỀU DỌC xếp tầng.

Yêu cầu trích xuất chính xác:
1. "title": Tiêu đề lớn của chương trình (VD: "CHƯƠNG TRÌNH KHUYẾN MÃI TẶNG PHIẾU MUA HÀNG THÁNG 11 2026").
2. "time_range": Nội dung dòng THỜI GIAN (bỏ chữ "THỜI GIAN:" ở đầu nếu có, VD: "01-11 đến 30-11-2026").
3. "method": Nội dung dòng HÌNH THỨC (bỏ chữ "HÌNH THỨC:" nếu có).
4. "note": Nội dung dòng NOTE / Lưu ý chung (bỏ chữ "NOTE:" nếu có).
5. "sections": Mảng các nhóm bảng theo thứ tự từ trái sang phải (trên xuống dưới), mỗi nhóm gồm:
   - "title": Tên tiêu đề nhóm (VD: "THU HỘ TẠI SIÊU THỊ", "THU HỘ QUA APP QUÀ TẶNG VIP", "NẠP - RÚT TIỀN TKNH", ...).
   - "note": Ghi chú riêng phía trên nhóm đó nếu có (VD: "Mỗi SĐT thu hộ qua App QTV sẽ nhận được 13 loại PMH..."), không có thì để "".
   - "colorTheme": Chọn 1 trong ["yellow", "cyan", "green", "blue", "orange", "purple", "rose"] sao cho tương ứng với màu tiêu đề bảng trong PDF (hoặc phân biệt rõ từng nhóm).
   - "rows": Danh sách các dòng ưu đãi thực sự có dữ liệu (bỏ qua các dòng STT trống không có nội dung), mỗi dòng gồm:
     + "stt": Số thứ tự (VD: "1", "2", ...).
     + "content": Nội dung chi tiết điều kiện ưu đãi (giữ nguyên đầy đủ số tiền, điều kiện trừ hãng, áp dụng Online...).
     + "value": Mệnh giá / giá trị giảm ở cột bên phải (VD: "PMH giảm 100.000đ").

Trả về DUY NHẤT một khối JSON thuần hợp lệ (không bọc markdown).`;

    let lastErr: Error | null = null;

    for (const apiKey of apiKeys) {
        for (const model of STANDARD_GEMINI_MODELS) {
            try {
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    { text: prompt },
                                    {
                                        inline_data: {
                                            mime_type: 'application/pdf',
                                            data: base64Data
                                        }
                                    }
                                ]
                            }
                        ],
                        generationConfig: {
                            temperature: 0.1,
                            responseMimeType: 'application/json'
                        }
                    })
                });

                if (!response.ok) {
                    const errBody = await response.json().catch(() => ({}));
                    lastErr = new Error(errBody?.error?.message || `Gemini HTTP ${response.status}`);
                    if (response.status === 429) break;
                    continue;
                }

                const json = await response.json();
                const rawText = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
                if (!rawText) continue;

                let clean = rawText;
                if (clean.startsWith('```json')) clean = clean.slice(7);
                if (clean.startsWith('```')) clean = clean.slice(3);
                if (clean.endsWith('```')) clean = clean.slice(0, -3);

                const parsed = JSON.parse(clean.trim());
                const sections: PromoSection[] = Array.isArray(parsed.sections)
                    ? parsed.sections.map((sec: any, sIdx: number) => {
                          const rawColor = String(sec.colorTheme || '').toLowerCase() as PromoSectionColor;
                          const colorTheme: PromoSectionColor =
                              rawColor in PROMO_COLOR_PALETTE
                                  ? rawColor
                                  : AUTO_COLOR_ORDER[sIdx % AUTO_COLOR_ORDER.length];
                          const rows: PromoRow[] = Array.isArray(sec.rows)
                              ? sec.rows
                                    .filter((r: any) => String(r?.content || '').trim().length > 0)
                                    .map((r: any, rIdx: number) => ({
                                        id: makeUid(`row_${sIdx}_${rIdx}`),
                                        stt: String(r.stt ?? rIdx + 1).trim(),
                                        content: String(r.content || '').trim(),
                                        value: String(r.value || '').trim()
                                    }))
                              : [];
                          return {
                              id: makeUid(`sec_${sIdx}`),
                              title: String(sec.title || `NHÓM ${sIdx + 1}`).trim(),
                              note: String(sec.note || '').trim(),
                              colorTheme,
                              rows
                          };
                      })
                    : [];

                return {
                    title: String(parsed.title || 'CHƯƠNG TRÌNH KHUYẾN MÃI TẶNG PMH').trim(),
                    time_range: String(parsed.time_range || '').trim(),
                    method: String(parsed.method || '').trim(),
                    note: String(parsed.note || '').trim(),
                    sections,
                    source_type: 'PDF',
                    is_active: true
                };
            } catch (err: any) {
                lastErr = err instanceof Error ? err : new Error(String(err));
            }
        }
    }

    throw lastErr || new Error('Không thể bóc tách file PDF. Vui lòng thử lại hoặc dùng file Excel.');
}

// ==========================================
// BÓC TÁCH EXCEL (.XLSX) NGANG HOẶC DỌC
// ==========================================

function extractExcelCellText(val: unknown): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        return String(val).trim();
    }
    if (val instanceof Date) {
        const dd = String(val.getDate()).padStart(2, '0');
        const mm = String(val.getMonth() + 1).padStart(2, '0');
        return `${dd}/${mm}/${val.getFullYear()}`;
    }
    if (typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        if ('result' in obj && obj.result !== undefined) return extractExcelCellText(obj.result);
        if ('richText' in obj && Array.isArray(obj.richText)) {
            return obj.richText.map((p: any) => String(p?.text || '')).join('').trim();
        }
        if ('text' in obj && obj.text !== undefined) return String(obj.text).trim();
    }
    return '';
}

/**
 * Đọc file Excel (.xlsx) hỗ trợ cả bảng đặt ngang nhiều nhóm cạnh nhau lẫn bảng dọc
 */
export async function parsePromoExcelFile(file: File): Promise<Omit<PromoProgramBoard, 'id'>> {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await file.arrayBuffer());

    const ws = workbook.worksheets[0];
    if (!ws) throw new Error('File Excel không có sheet dữ liệu.');

    const rowCount = ws.rowCount;
    const colCount = Math.max(ws.columnCount, 12);

    const matrix: string[][] = [];
    for (let r = 1; r <= rowCount; r++) {
        const row = ws.getRow(r);
        const arr: string[] = [];
        for (let c = 1; c <= colCount; c++) {
            arr.push(extractExcelCellText(row.getCell(c).value));
        }
        matrix.push(arr);
    }

    let title = '';
    let time_range = '';
    let method = '';
    let note = '';

    // Tìm metadata ở các dòng đầu (trước dòng tiêu đề bảng "MỆNH GIÁ")
    let headerRowIdx = matrix.findIndex(r => r.some(cell => /^mệnh giá$|^menh gia$/i.test(cell)));
    if (headerRowIdx < 0) headerRowIdx = Math.min(matrix.length, 6);

    for (let r = 0; r < headerRowIdx; r++) {
        for (const cell of matrix[r]) {
            if (!cell) continue;
            if (!title && /chương trình|khuyến mãi|tặng pmh|phiếu mua hàng/i.test(cell)) {
                title = cell;
            } else if (/^thời gian\s*:/i.test(cell)) {
                time_range = cell.replace(/^thời gian\s*:/i, '').trim();
            } else if (/^hình thức\s*:/i.test(cell)) {
                method = cell.replace(/^hình thức\s*:/i, '').trim();
            } else if (/^note\s*:|^lưu ý\s*:/i.test(cell)) {
                note = cell.replace(/^(note|lưu ý)\s*:/i, '').trim();
            }
        }
    }

    // Thu thập tất cả các hàng chứa cột "MỆNH GIÁ" (hỗ trợ cả nhiều nhóm nằm ngang lẫn nhiều nhóm xếp dọc)
    const sections: PromoSection[] = [];
    for (let r = 0; r < matrix.length; r++) {
        const row = matrix[r];
        const valueCols: number[] = [];
        row.forEach((cell, cIdx) => {
            if (/^mệnh giá$|^menh gia$/i.test(cell)) {
                valueCols.push(cIdx);
            }
        });

        if (valueCols.length === 0) continue;

        // Xác định giới hạn dòng kết thúc của block này (tới trước dòng header MỆNH GIÁ tiếp theo)
        let nextHeaderRow = matrix.length;
        for (let nr = r + 1; nr < matrix.length; nr++) {
            if (matrix[nr].some(cell => /^mệnh giá$|^menh gia$/i.test(cell))) {
                nextHeaderRow = nr;
                break;
            }
        }

        valueCols.forEach((valCol, idx) => {
            const contentCol = Math.max(0, valCol - 1);
            const prevValCol = idx > 0 ? valueCols[idx - 1] : -1;
            const sttCol = contentCol - 1 > prevValCol ? contentCol - 1 : -1;

            const secTitle = row[contentCol] || `NHÓM ${sections.length + 1}`;
            let secNote = '';
            if (r > 0 && matrix[r - 1][contentCol] && !/^(note|thời gian|hình thức)/i.test(matrix[r - 1][contentCol])) {
                const candidateNote = matrix[r - 1][contentCol];
                if (candidateNote !== title && candidateNote.length > 12) {
                    secNote = candidateNote;
                }
            }

            const rows: PromoRow[] = [];
            for (let dr = r + 1; dr < nextHeaderRow; dr++) {
                const dataRow = matrix[dr];
                const content = (dataRow[contentCol] || '').trim();
                const value = (dataRow[valCol] || '').trim();
                const stt = sttCol >= 0 ? (dataRow[sttCol] || '').trim() : String(rows.length + 1);
                if (!content && !value) continue;
                rows.push({
                    id: makeUid(`xl_${sections.length}_${rows.length}`),
                    stt: stt || String(rows.length + 1),
                    content,
                    value
                });
            }

            if (rows.length > 0 || secTitle) {
                sections.push({
                    id: makeUid(`sec_${sections.length}`),
                    title: secTitle,
                    note: secNote,
                    colorTheme: AUTO_COLOR_ORDER[sections.length % AUTO_COLOR_ORDER.length],
                    rows
                });
            }
        });
    }

    if (sections.length === 0) {
        throw new Error('Không nhận diện được cột "MỆNH GIÁ" trong file Excel. Vui lòng kiểm tra lại cấu trúc bảng.');
    }

    return {
        title: title || 'CHƯƠNG TRÌNH KHUYẾN MÃI TẶNG PMH',
        time_range,
        method,
        note,
        sections,
        source_type: 'EXCEL',
        is_active: true
    };
}
