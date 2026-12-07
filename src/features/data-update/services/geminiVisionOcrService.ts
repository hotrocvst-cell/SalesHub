import type {
    StoreReportingData,
    EmulationOcrItem,
    StoreMobileEmulationCardItem,
    OcrExtractionResult,
    EmulationUploadMode,
    SingleStoreEmulationEntry
} from '../types/ocrTypes';
import { getShortStoreName, cleanBiNumber, isStoreMatch, canonicalizeRenamedStoreName } from '../../../core/lib/formatters';
import { computeDerivedRevenueMetrics } from '../utils/ocrRevenueMetrics';
import {
    GeminiQuotaExceededError,
    type GeminiKeySource,
    getUserGeminiKey,
    saveUserGeminiKey,
    clearUserGeminiKey,
    getAdminGeminiKeyLocal,
    fetchAdminGeminiKeyCloud,
    saveAdminGeminiKeyCloud,
    resolveActiveGeminiKey,
    getAvailableApiKeys,
    maskApiKey,
    testGeminiApiKey,
    SYSTEM_SETTINGS_SQL,
    STANDARD_GEMINI_MODELS,
    sanitizeCachedGeminiModel
} from './geminiApiKeyService';
import { prepareImageForOcr, fileToBase64 } from './imageCompressionService';

// Tái xuất các hàm quản lý Key & nén ảnh để tương thích ngược
export {
    GeminiQuotaExceededError,
    type GeminiKeySource,
    getUserGeminiKey,
    saveUserGeminiKey,
    clearUserGeminiKey,
    getAdminGeminiKeyLocal,
    fetchAdminGeminiKeyCloud,
    saveAdminGeminiKeyCloud,
    resolveActiveGeminiKey,
    testGeminiApiKey,
    SYSTEM_SETTINGS_SQL,
    fileToBase64,
    prepareImageForOcr
};

// Hàm cũ tương thích
export function getSavedGeminiApiKey(): string {
    return resolveActiveGeminiKey().key;
}

export function saveGeminiApiKey(key: string): void {
    saveUserGeminiKey(key);
}

/**
 * Gọi Gemini Vision API trích xuất JSON (Hỗ trợ tự động chuyển Key dự phòng khi gặp lỗi 429 và timeout 35s)
 */
async function callGeminiVision(
    apiKey: string,
    base64Image: string,
    mimeType: string,
    prompt: string,
    keySource: GeminiKeySource = 'ADMIN',
    timeoutMs: number = 35000
): Promise<any> {
    const candidateKeys = getAvailableApiKeys(apiKey);
    if (candidateKeys.length === 0) {
        throw new Error('Chưa cấu hình API Key Gemini nào.');
    }

    const cachedModel = sanitizeCachedGeminiModel();
    const models = Array.from(
        new Set([
            ...(cachedModel ? [cachedModel] : []),
            ...STANDARD_GEMINI_MODELS
        ])
    );
    let lastError: any = null;

    for (let kIdx = 0; kIdx < candidateKeys.length; kIdx++) {
        const currentKey = candidateKeys[kIdx];
        let keyQuotaExceeded = false;

        for (const model of models) {
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${currentKey}`;
                const res = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    signal: controller.signal,
                    body: JSON.stringify({
                        contents: [
                            {
                                parts: [
                                    { text: prompt },
                                    {
                                        inline_data: {
                                            mime_type: mimeType || 'image/jpeg',
                                            data: base64Image
                                        }
                                    }
                                ]
                            }
                        ],
                        generationConfig: {
                            temperature: 0.1,
                            response_mime_type: 'application/json'
                        }
                    })
                });

                clearTimeout(timeoutId);

                if (res.status === 429) {
                    keyQuotaExceeded = true;
                    lastError = new GeminiQuotaExceededError(
                        `Key [${maskApiKey(currentKey)}] đạt giới hạn 429 (Resource Exhausted).`,
                        keySource
                    );
                    break;
                }

                if (!res.ok) {
                    const errData = await res.json().catch(() => ({}));
                    const errMsg = errData?.error?.message || `Lỗi HTTP ${res.status} từ Gemini API (${model})`;
                    const isQuota =
                        errData?.error?.status === 'RESOURCE_EXHAUSTED' ||
                        errMsg.toLowerCase().includes('quota') ||
                        errMsg.toLowerCase().includes('rate limit');

                    if (isQuota) {
                        keyQuotaExceeded = true;
                        lastError = new GeminiQuotaExceededError(errMsg, keySource);
                        break;
                    }

                    throw new Error(errMsg);
                }

                const json = await res.json();
                const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (!rawText) throw new Error('Không nhận được nội dung từ Gemini');

                localStorage.setItem('SALESHUB_ACTIVE_GEMINI_MODEL', model);
                return JSON.parse(rawText);
            } catch (err: any) {
                if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) {
                    keyQuotaExceeded = true;
                    lastError = err;
                    break;
                }
                const isTimeout = err?.name === 'AbortError' || err?.message?.includes('aborted');
                console.warn(`Lỗi gọi model ${model} với key ${maskApiKey(currentKey)}:`, isTimeout ? `Timeout ${timeoutMs / 1000}s` : err?.message);
                lastError = isTimeout ? new Error(`Mô hình ${model} phản hồi quá lâu (${timeoutMs / 1000}s)`) : err;
            }
        }

        if (keyQuotaExceeded) {
            if (kIdx + 1 < candidateKeys.length) {
                console.warn(`⚠️ Key [${maskApiKey(currentKey)}] hết hạn ngạch. Tự động chuyển sang Key dự phòng #${kIdx + 2} [${maskApiKey(candidateKeys[kIdx + 1])}]...`);
                continue;
            } else {
                throw new GeminiQuotaExceededError(
                    `Toàn bộ ${candidateKeys.length} API Key dự phòng đều đã đạt giới hạn hạn ngạch (429 Resource Exhausted).`,
                    keySource
                );
            }
        }
    }

    throw lastError || new Error('Không thể kết nối tới Gemini API');
}

/**
 * Chuẩn hóa số phần trăm từ OCR (hỗ trợ dấu cách sau dấu âm như "- 10.5%", dấu "+", "%", "—")
 */
function cleanBiPercent(val: any): number {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') {
        return isNaN(val) ? 0 : Number(val.toFixed(2));
    }
    const cleaned = String(val)
        .replace(/\s+/g, '')
        .replace(/%/g, '')
        .replace(/\+/g, '')
        .replace(/,/g, '')
        .trim();
    if (!cleaned || cleaned === '—' || cleaned === '-' || cleaned === '–') return 0;
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : Number(num.toFixed(2));
}

/**
 * Chuẩn hóa tên ST thô từ OCR: loại bỏ dấu "..." hoặc "…" ở cuối nếu bị cắt chữ trên màn hình mobile
 * Đồng thời quy chuẩn tên ST cũ (BRV_VTA) sang tên mới (HCM_TTN) để dữ liệu nối tiếp đồng bộ
 */
function normalizeOcrStoreName(rawName: string): string {
    const trimmed = (rawName || '')
        .replace(/(\.{2,}|…)+$/g, '')
        .trim();
    return canonicalizeRenamedStoreName(trimmed);
}

/**
 * Chuẩn hóa reportDate từ OCR (YYYY-MM-DD):
 * Nếu Gemini đọc nhầm định dạng DD/MM/YYYY thành MM/DD/YYYY (ví dụ 02/12/2026 -> 2026-02-12)
 * trong khi đảo lại (2026-12-02) khớp đúng với ngày hôm nay thì tự động hiệu chỉnh về ngày hôm nay.
 */
function normalizeOcrReportDate(rawDate?: string): string {
    if (!rawDate) return '';
    const trimmed = rawDate.trim();
    const match = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return trimmed;

    const year = match[1];
    const m = match[2].padStart(2, '0');
    const d = match[3].padStart(2, '0');
    const normalized = `${year}-${m}-${d}`;

    const now = new Date();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (normalized !== todayKey) {
        const swapped = `${year}-${d}-${m}`;
        if (swapped === todayKey) {
            return todayKey;
        }
    }
    return normalized;
}

/**
 * 1. TRÍCH XUẤT ẢNH DOANH THU QUY ĐỔI (MẪU THẺ MOBILE / BẢNG DOANH THU HỢP NHẤT)
 * Thông tin cần lấy: Doanh thu QĐ, DT Trả góp QĐ, Target, TB 3 Tháng, % TT Doanh thu
 */
export async function extractRevenueQdImage(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    reportDate?: string;
    reportTime?: string;
    stores: Partial<StoreReportingData>[];
    dashboardSummary?: Partial<StoreReportingData>;
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia phân tích dữ liệu kinh doanh bán lẻ.
Nhiệm vụ: Trích xuất chính xác các số liệu DOANH THU QUY ĐỔI từ ảnh chụp màn hình ứng dụng BI. Ảnh có thể thuộc 1 trong 2 dạng sau:

DẠNG A - THẺ MOBILE TỪNG ST ("Doanh thu hợp nhất" dạng Thẻ hoặc Bảng):
- Tiêu đề thẻ: Mã ST và Tên ST (ví dụ: "10335 - AAR_HCM_TTN - 290 Trương Công Định", "111 - TGD_HCM_TTN - 290 Trương Công Định").
- Bên trong thẻ có 2 cột:
  + Cột trái: "DT TRẢ GÓP QĐ", "DT TRẢ THẲNG QĐ", "DT NHẬP TRẢ QĐ", "DT QĐ KHOẢN VAY", ô nổi bật "DOANH THU QĐ", "TB 3 THÁNG", "DT DỰ KIẾN", "TARGET".
  + Cột phải: "TLPVTC", "% TT DOANH THU", "% HT DỰ KIẾN", "% HT TARGET", "SSG".

DẠNG B - BẢNG TỔNG QUAN DẠNG Ô KPI (2 cột × 5 hàng ô vuông):
- Không có thanh tiêu đề tên ST, gồm các ô KPI:
  + "DT quy đổi" (ví dụ: "1,478")
  + "DT dự kiến" (ví dụ: "11,360")
  + "% HT target DT" (ví dụ: "118.3%", dòng phụ "Dự kiến · target 9,599" -> targetQd = 9599)
  + "TT vs TB 3 tháng" (ví dụ: "-6.6%", dòng phụ "TB3T cùng cửa sổ: 1,584" -> avg3Months = 1584)
  + "SSG lũy kế" (ví dụ: "+61.4%" -> ssg = 61.4, dòng phụ "Cùng kỳ 2025: 916" -> ssgSamePeriodRevenue = 916)
  + "TLPVTC lũy kế" (ví dụ: "16.3%")
  + "Tỷ trọng trả chậm" (nếu có số % khác "—" thì lấy vào installmentRate, nếu là "—" thì null)

LƯU Ý NGHIỆP VỤ BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN các watermark chữ mờ in chéo trên ảnh.
2. BỎ QUA HOÀN TOÀN thẻ "Tổng" hoặc "Tổng (n dòng)" (ở Dạng A).
3. BỎ QUA HOÀN TOÀN các thẻ bị cắt mất phần tiêu đề tên ST ở mép trên cùng ảnh (ở Dạng A).
4. Đọc ngày giờ cập nhật ở góc trên bên phải ảnh ("Cập nhật lúc: HH:mm:ss DD/MM/YYYY" hoặc ngày ở ô "tới DD/MM") để điền reportDate (YYYY-MM-DD) và reportTime (HH:mm:ss) nếu thấy.
5. Với mỗi thẻ ST (Dạng A) đưa vào mảng "stores"; nếu ảnh là Dạng B (bảng ô KPI tổng quan không có tên ST), đưa vào object "dashboardSummary" (và để "stores": []).
   Các trường số (đơn vị triệu đồng, bỏ dấu phẩy hàng nghìn; nếu là "—" trả về null):
   - storeRawName: Tên đầy đủ của ST trên dải tiêu đề thẻ (chỉ dùng cho Dạng A)
   - revenueQd: "DOANH THU QĐ" / "DT quy đổi"
   - installmentQd: "DT TRẢ GÓP QĐ"
   - directQd: "DT TRẢ THẲNG QĐ"
   - returnQd: "DT NHẬP TRẢ QĐ"
   - loanQd: "DT QĐ KHOẢN VAY"
   - forecastRevenue: "DT DỰ KIẾN" / "DT dự kiến"
   - targetQd: "TARGET" / số sau chữ "target"
   - avg3Months: "TB 3 THÁNG" / số sau "TB3T cùng cửa sổ:"
   - tlpvtc: "TLPVTC" / "TLPVTC lũy kế"
   - pctGrowth: "% TT DOANH THU" / "TT vs TB 3 tháng"
   - pctDk: "% HT DỰ KIẾN" / "% HT target DT"
   - pctTarget: "% HT TARGET"
   - ssg: "SSG" / "SSG lũy kế" (giữ nguyên dấu âm nếu có)
   - ssgSamePeriodRevenue: số sau "Cùng kỳ 2025:" (hoặc "Cùng kỳ YYYY:") ở ô SSG lũy kế (ví dụ: "Cùng kỳ 2025: 916" -> 916)
   - installmentRate: số % ở ô "Tỷ trọng trả chậm" (nếu là "—" trả về null)

Định dạng JSON trả về duy nhất:
{
  "reportDate": "YYYY-MM-DD",
  "reportTime": "HH:mm:ss",
  "dashboardSummary": null,
  "stores": [
    {
      "storeRawName": "111 - TGD_HCM_TTN - 290 Trương Công Định",
      "revenueQd": 1478,
      "installmentQd": 411,
      "directQd": 1113,
      "returnQd": 46,
      "loanQd": 0,
      "forecastRevenue": 11360,
      "targetQd": 9599,
      "avg3Months": 1584,
      "tlpvtc": 16.3,
      "pctGrowth": -6.6,
      "pctDk": 118.3,
      "pctTarget": 15.4,
      "ssg": 61.4,
      "ssgSamePeriodRevenue": null
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    return {
        reportDate: parsed.reportDate,
        reportTime: parsed.reportTime,
        stores: parsed.stores || [],
        dashboardSummary: parsed.dashboardSummary || undefined
    };
}

/**
 * 2. TRÍCH XUẤT ẢNH % TỶ TRỌNG TRẢ GÓP (MẪU 2 - BÁO CÁO TRẢ CHẬM)
 */
export async function extractInstallmentRateImage(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    reportDate?: string;
    reportTime?: string;
    stores: Array<{ storeRawName: string; installmentRate: number }>;
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia phân tích dữ liệu kinh doanh bán lẻ.
Nhiệm vụ: Trích xuất chính xác "% TỶ TRỌNG TRẢ GÓP" theo từng ST từ ảnh chụp màn hình ứng dụng BI ("Báo cáo trả chậm" - tab "Tỷ trọng trả góp").

CẤU TRÚC ẢNH MẪU:
- Góc trên bên phải có dòng "Cập nhật lúc: HH:mm:ss DD/MM/YYYY".
- Bảng dữ liệu phía dưới có các cột: "Siêu thị" (hoặc "ST") và "Tỷ trọng trả chậm %" (có thể có thêm cột khác bị cắt ở mép phải).
- Tên ST trong cột đầu tiên có thể không có mã số phía trước và bị cắt ngắn ở bên phải (ví dụ: "AAR_HCM_TTN - 290 Trươn", "TGD_HCM_TTN - 290 Trươn"). Hãy chép chính xác phần tên hiển thị, KHÔNG tự thêm dấu "...".

LƯU Ý NGHIỆP VỤ BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN các watermark chữ mờ in chéo trên ảnh.
2. BỎ QUA HOÀN TOÀN dòng "Tổng" (nếu có).
3. Đọc ngày giờ cập nhật ở góc trên bên phải nếu có.
4. Đối với mỗi dòng ST trong bảng, lấy đúng 2 giá trị:
   - storeRawName: Tên ST hiển thị ở cột đầu tiên
   - installmentRate: Số phần trăm ở cột "Tỷ trọng trả chậm %" (ví dụ: "51.25%" -> 51.25, "37.38%" -> 37.38).

Định dạng JSON trả về duy nhất:
{
  "reportDate": "YYYY-MM-DD",
  "reportTime": "HH:mm:ss",
  "stores": [
    {
      "storeRawName": "AAR_HCM_TTN - 290 Trươn",
      "installmentRate": 51.25
    },
    {
      "storeRawName": "TGD_HCM_TTN - 290 Trươn",
      "installmentRate": 37.38
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    return {
        reportDate: parsed.reportDate,
        reportTime: parsed.reportTime,
        stores: parsed.stores || []
    };
}

/**
 * 3. TRÍCH XUẤT 1 ẢNH THI ĐUA CẢ CỤM (BẢNG MA TRẬN THEO ST HOẶC BẢNG DỌC DARK MODE)
 * Hỗ trợ nhận diện thông minh 2 định dạng phổ biến từ ứng dụng BI:
 * - Định dạng 1: Bảng Ma Trận theo Siêu Thị (Hàng: Chương trình thi đua, Cột: Tên từng ST với Thực hiện & Target)
 * - Định dạng 2: Bảng Xếp Dọc Dark Mode (Mỗi bảng là 1 chương trình, các dòng dưới là các ST)
 */
export async function extractSingleEmulationImage(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    reportDate?: string;
    reportTime?: string;
    isRealtime?: boolean;
    targetType?: 'DAILY' | 'MONTHLY';
    programs: Array<{
        programName: string;
        unit: string;
        stores: Array<{
            storeRawName: string;
            actual: number;
            target: number;
            completionRate?: number;
        }>;
    }>;
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia phân tích dữ liệu thi đua bán lẻ từ ảnh chụp màn hình ứng dụng BI.
Nhiệm vụ: Trích xuất ĐẦY ĐỦ các chương trình thi đua và số liệu kinh doanh của các ST trong cụm.

Ảnh này là DỮ LIỆU THI ĐUA CỦA CẢ CỤM (nhiều ST), có thể hiển thị dưới 1 trong các định dạng sau:

======================================================================
ĐỊNH DẠNG 1: BẢNG MA TRẬN THEO SIÊU THỊ / CỤM (ẢNH MA TRẬN NHIỀU ST - PHỔ BIẾN NHẤT)
======================================================================
Dấu hiệu nhận diện:
- Tiêu đề ảnh/bảng có: "BC Thi đua • Tháng ... • Realtime" HOẶC "BC Thi đua · Tháng ...", kèm "Ma trận theo Siêu thị · ... chương trình", hoặc bảng rộng nhiều cột.
- Bố cục cột:
  + CỘT 1: "STT" (1, 2, 3...)
  + CỘT 2: "CHƯƠNG TRÌNH THI ĐUA" (Chứa tên chương trình và badge đơn vị "DT" hoặc "SL").
  + CỘT 3 & 4 (Nhóm cột "TỔNG"): Chứa THỰC HIỆN và TARGET NGÀY (hoặc TARGET) tổng toàn công ty -> BỎ QUA HOÀN TOÀN CỘT NÀY, TUYỆT ĐỐI KHÔNG GÁN VÀO BẤT KỲ ST NÀO.
  + CÁC CỘT TIẾP THEO: TÊN TỪNG SIÊU THỊ / ST Ở TIÊU ĐỀ CỘT CẤP 1 (Ví dụ: "TGD_HCM_TTN - 290 Trương Công Định", "AAR_HCM_TTN - 290 Trương Công Định",...).
    Dưới mỗi tên ST chia thành 2 cột con: "THỰC HIỆN" và "TARGET NGÀY" (đối với Realtime) HOẶC "THỰC HIỆN" và "TARGET" / "TARGET THÁNG" (đối với Lũy kế).
- Hàng dữ liệu:
  + DÒNG ĐẦU TIÊN CỦA THÂN BẢNG: "SỐ CHƯƠNG TRÌNH ĐẠT" (Ví dụ: "6/24", "5/23", "2/14") -> BỎ QUA HOÀN TOÀN DÒNG NÀY (ĐÂY LÀ DÒNG TỔNG KẾT, KHÔNG PHẢI CHƯƠNG TRÌNH THI ĐUA).
  + CÁC HÀNG TIẾP THEO (STT 1 ĐẾN HẾT): Mỗi hàng là MỘT CHƯƠNG TRÌNH THI ĐUA.
    - programName: Tên chương trình thi đua (Ví dụ: "T11 - Laptop", "T11 - Điện thoại Realme", "T11 - Bảo hiểm Tổng", "T11 - ĐIỆN THOẠI & TABLET ANDROID", "T11 - Topzone", "T11 - Quạt gió",...). Bỏ qua badge "DT" hoặc "SL" khỏi chuỗi tên chương trình.
    - unit: "DT" (Doanh thu) nếu có badge/chữ DT, hoặc "SL" (Số lượng) nếu có badge/chữ SL.
    - Với mỗi ST trong bảng:
      * Đọc giá trị tại 2 cột con "THỰC HIỆN" và "TARGET NGÀY" (hoặc "TARGET") của ST đó.
      * Dấu gạch ngang "-", "—", "–" hoặc ô trống nghĩa là ST KHÔNG tham gia / KHÔNG áp dụng chương trình này -> BỎ QUA ST ĐÓ KHỎI DANH SÁCH stores CỦA CHƯƠNG TRÌNH NÀY.
      * Nếu ST có hiển thị số (kể cả số 0 hoặc 0.00):
        - storeRawName: Tên chính xác của ST ở tiêu đề cột (Ví dụ: "TGD_HCM_TTN - 290 Trương Công Định"). Nếu tên ST bị ngắt dòng trên 2 dòng thì ghép liền lại.
        - actual: Số ở cột THỰC HIỆN (loại bỏ dấu phẩy phân cách hàng nghìn, giữ nguyên số thập phân, ví dụ "53.80" -> 53.8, "0.00" -> 0, "115" -> 115).
        - target: Số ở cột TARGET NGÀY hoặc TARGET (loại bỏ dấu phẩy phân cách hàng nghìn, giữ nguyên số thập phân, ví dụ "188.00" -> 188, "11.47" -> 11.47, "0" -> 0).
        - completionRate: Nếu target > 0 thì = (actual / target) * 100 (làm tròn 2 chữ số thập phân). Nếu target = 0 thì = 0.

======================================================================
ĐỊNH DẠNG 2: CÁC BẢNG XẾP DỌC TRUYỀN THỐNG (BẢNG DARK MODE)
======================================================================
- Mỗi bảng là 1 chương trình thi đua, tiêu đề bảng ở góc trên bên trái (Ví dụ: "T10 - IPHONE 18 series...", "T10 - Bảo Hiểm Tổng",...).
- Cột 2 là "DOANH THU" hoặc "SỐ LƯỢNG".
- Cột 3 là "TARGET" hoặc "TARGET NGÀY".
- Cột 4 là "% HT THÁNG" hoặc "% HT NGÀY".
- Dòng "TỔNG" trong từng bảng: BỎ QUA HOÀN TOÀN.
- Các dòng ST bên dưới: Tên ST ở cột 1, Cột 2 (actual), Cột 3 (target), Cột 4 (completionRate).

======================================================================
THÔNG TIN NGÀY GIỜ & NHẬN DIỆN LOẠI BÁO CÁO:
======================================================================
1. Ở góc trên bên phải hoặc tiêu đề ảnh, tìm dòng ghi thời gian:
   Ví dụ: "Chụp lúc 21:01 19/11/2026" HOẶC "Cập nhật lúc: 08:27:00 16/11/2026"
   -> Trích xuất: reportDate = "2026-11-19" (YYYY-MM-DD), reportTime = "21:01" (HH:mm). Nếu không có, để null.
2. Kiểm tra xem ảnh là REALTIME hay LŨY KẾ:
   - Nếu tiêu đề có chữ "Realtime" HOẶC cột con là "TARGET NGÀY" -> isRealtime = true, targetType = "DAILY".
   - Nếu tiêu đề là "Lũy kế" HOẶC cột con là "TARGET THÁNG" / "TARGET" (không có chữ ngày) -> isRealtime = false, targetType = "MONTHLY".
3. BỎ QUA HOÀN TOÀN các watermark chữ mờ in chéo trên ảnh (Ví dụ: "26479 - Đào Bá Linh",...).
4. Tuyệt đối không tự ý nhân thêm một triệu (1,000,000). Giữ nguyên giá trị thập phân đã hiển thị.

Định dạng JSON trả về duy nhất (không kèm markdown giải thích):
{
  "reportDate": "YYYY-MM-DD",
  "reportTime": "HH:mm",
  "isRealtime": true,
  "targetType": "DAILY",
  "programs": [
    {
      "programName": "T11 - Laptop",
      "unit": "DT",
      "stores": [
        {
          "storeRawName": "TGD_HCM_TTN - 290 Trương Công Định",
          "actual": 23.60,
          "target": 30.94,
          "completionRate": 76.28
        }
      ]
    },
    {
      "programName": "T11 - Topzone",
      "unit": "DT",
      "stores": [
        {
          "storeRawName": "AAR_HCM_TTN - 290 Trương Công Định",
          "actual": 247.19,
          "target": 362.90,
          "completionRate": 68.11
        }
      ]
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    return {
        reportDate: parsed?.reportDate || undefined,
        reportTime: parsed?.reportTime || undefined,
        isRealtime: typeof parsed?.isRealtime === 'boolean' ? parsed.isRealtime : (parsed?.targetType === 'DAILY'),
        targetType: parsed?.targetType === 'DAILY' ? 'DAILY' : (parsed?.targetType === 'MONTHLY' ? 'MONTHLY' : undefined),
        programs: Array.isArray(parsed?.programs) ? parsed.programs : []
    };
}

/**
 * 3b. TRÍCH XUẤT THẺ THI ĐUA MOBILE TỪNG ST (LƯỚI THẺ 2 CỘT)
 * Dành riêng cho ảnh chụp màn hình điện thoại danh sách thẻ thi đua theo từng ST.
 */
export async function extractStoreMobileEmulationCards(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    storeName?: string;
    reportDate?: string;
    reportTime?: string;
    cards: StoreMobileEmulationCardItem[];
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia bóc tách số liệu kinh doanh bán lẻ từ ảnh chụp màn hình điện thoại (Mobile App).
Ảnh này chứa các THẺ THI ĐUA HÌNH CHỮ NHẬT XẾP THÀNH 2 CỘT (Mobile Card Grid).

CẤU TRÚC CHI TIẾT CỦA MỖI THẺ:
1. TIÊU ĐỀ THẺ: Tên chương trình thi đua ở góc trên bên trái của thẻ (ví dụ: "T11 - Trả chậm Homecredit", "T11 - VAS", "T11 - Phụ kiện khác IT & Nhóm khác", "T11 - Ví trả sau", "T11 - Cáp sạc", "T11 - Bảo hiểm Tổng", "T11 - Bảo hiểm Thợ ICT", "T11 - MỞ THẺ TÍN DỤNG VPBANK MWG VÀ TPBANK EVO",...).
2. BADGE ĐƠN VỊ: Thẻ badge nhỏ ở góc trên bên phải (chữ "DT" là Doanh thu, chữ "SL" là Số lượng).
3. TỶ LỆ HOÀN THÀNH LỚN: Số phần trăm cỡ lớn in đậm màu xanh lá cây hoặc đỏ nổi bật (ví dụ: "54.9%", "74.4%", "114.5%", "280.9%", "283%", "294.9%", "530.3%", "3,003%"). Đây là "% HT NGÀY".
4. BỐ CỤC 4 Ô SỐ LIỆU PHÍA DƯỚI THANH TIẾN ĐỘ:
   - Ô trên bên trái: "THỰC HIỆN" (Giá trị thực tế, ví dụ: 31.47, 12, 22.29, 20.00, 0.90, 35.00, 22.71, 1). Nếu badge là DT thì số này là Triệu đồng (giữ nguyên số thập phân, không tự ý nhân triệu).
   - Ô trên bên phải: "TARGET NGÀY" (Chỉ tiêu ngày, ví dụ: 57.29, 16, 19.47, 7.12, 0.32, 11.87, 4.28, 0).
   - Ô dưới bên trái: "% HT NGÀY" (Tỷ lệ hoàn thành ngày, ví dụ: 54.9%, 74.4%, 114.5%, 280.9%, 283%, 294.9%, 530.3%, 3,003%).
   - Ô dưới bên phải: "DT DỰ KIẾN" hoặc "SL DỰ KIẾN" (Nếu là dấu gạch "—" thì để null hoặc 0).

QUY TẮC BẮT BUỘC:
- BỎ QUA HOÀN TOÀN hình mờ watermark (ví dụ chữ mờ tên nhân viên/mã NV).
- Trích xuất ĐẦY ĐỦ TẤT CẢ các thẻ có trong ảnh theo thứ tự từ trên xuống dưới, từ trái qua phải.
- Với tỷ lệ ghi dạng "3,003%" thì chuyển thành số 3003 (loại bỏ dấu phẩy phân cách hàng nghìn).
- Với số thập phân (31.47, 22.29, 0.90), giữ nguyên phần thập phân.
- Nếu ở thanh tiêu đề ảnh có tên ST hoặc ngày giờ thì trích xuất vào storeName, reportDate, reportTime. Nếu không có thì để null.

Định dạng JSON trả về:
{
  "storeName": null,
  "reportDate": null,
  "reportTime": null,
  "cards": [
    {
      "programName": "T11 - Trả chậm Homecredit",
      "unit": "DT",
      "actual": 31.47,
      "target": 57.29,
      "completionRate": 54.9,
      "forecastRate": 0
    },
    {
      "programName": "T11 - VAS",
      "unit": "SL",
      "actual": 12,
      "target": 16,
      "completionRate": 74.4,
      "forecastRate": 0
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    const rawCards = Array.isArray(parsed?.cards) ? parsed.cards : [];

    const cleanedCards: StoreMobileEmulationCardItem[] = rawCards
        .filter((c: any) => c && (c.programName || c.name))
        .map((c: any) => {
            const progName = String(c.programName || c.name || '').trim();
            const unit = String(c.unit || 'DT').toUpperCase().includes('SL') ? 'SL' : 'DT';
            const act = cleanBiNumber(c.actual);
            const tg = cleanBiNumber(c.target);

            let pct = cleanBiNumber(c.completionRate);
            if (!pct && tg > 0) {
                pct = Number(((act / tg) * 100).toFixed(1));
            }

            const forecast = cleanBiNumber(c.forecastRate);

            return {
                programName: progName,
                unit,
                actual: act,
                target: tg,
                completionRate: pct,
                forecastRate: forecast > 0 ? forecast : undefined
            };
        });

    return {
        storeName: parsed?.storeName || undefined,
        reportDate: parsed?.reportDate || undefined,
        reportTime: parsed?.reportTime || undefined,
        cards: cleanedCards
    };
}

/**
 * 3c. TRÍCH XUẤT HÀNG LOẠT THẺ MOBILE (HỖ TRỢ NHIỀU ẢNH CUỘN MÀN HÌNH)
 */
export async function extractStoreMobileEmulationCardsBatch(
    apiKey: string,
    files: File[],
    onProgress?: (msg: string, percent: number) => void,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    storeName?: string;
    reportDate?: string;
    reportTime?: string;
    cards: StoreMobileEmulationCardItem[];
    errors?: string[];
}> {
    if (!files || files.length === 0) {
        return { cards: [] };
    }

    const cardMap = new Map<string, StoreMobileEmulationCardItem>();
    const errors: string[] = [];
    let detectedStore = '';
    let detectedDate = '';
    let detectedTime = '';

    const total = files.length;
    onProgress?.(`Đang bóc tách đồng thời ${total} ảnh thẻ thi đua...`, 20);

    const results = await Promise.all(
        files.map(async (file, i) => {
            try {
                return await extractStoreMobileEmulationCards(apiKey, file, keySource);
            } catch (err: any) {
                if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                errors.push(`Lỗi đọc ảnh ${file.name || `thẻ #${i + 1}`}: ${err?.message || 'Không rõ lỗi'}`);
                return null;
            }
        })
    );

    results.forEach(res => {
        if (!res) return;
        if (res.storeName && !detectedStore) detectedStore = res.storeName;
        if (res.reportDate && !detectedDate) detectedDate = res.reportDate;
        if (res.reportTime && !detectedTime) detectedTime = res.reportTime;

        (res.cards || []).forEach(card => {
            const key = card.programName.toLowerCase().trim();
            // Nếu trùng chương trình, ưu tiên ghi đè bằng thẻ có số liệu khác 0
            if (!cardMap.has(key) || (card.actual > 0 || card.target > 0)) {
                cardMap.set(key, card);
            }
        });
    });

    onProgress?.('Bóc tách thẻ thi đua hoàn tất!', 100);

    return {
        storeName: detectedStore || undefined,
        reportDate: detectedDate || undefined,
        reportTime: detectedTime || undefined,
        cards: Array.from(cardMap.values()),
        errors: errors.length > 0 ? errors : undefined
    };
}

/**
 * 3d. TRÍCH XUẤT ẢNH THI ĐUA ĐÍCH DANH CHO 1 ST CỤ THỂ
 * Hỗ trợ cả 2 định dạng:
 * 1) Thẻ Mobile 2 cột (Mobile Cards Grid) chụp từ điện thoại của ST.
 * 2) Bảng thi đua Dark Mode BI (tìm dòng của ST này hoặc bảng của ST này).
 */
export async function extractSingleStoreEmulationImage(
    apiKey: string,
    file: File,
    targetStoreName: string,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    programs: Array<{
        programName: string;
        unit: string;
        actual: number;
        target: number;
        completionRate?: number;
    }>;
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia phân tích dữ liệu kinh doanh bán lẻ từ ảnh chụp màn hình ứng dụng (Mobile App hoặc BI Dashboard).
Nhiệm vụ: Trích xuất ĐẦY ĐỦ các chương trình thi đua và số liệu kinh doanh dành riêng cho ST: "${targetStoreName}".

Ảnh có thể thuộc 1 trong 3 định dạng sau:
ĐỊNH DẠNG 1: THẺ THI ĐUA MOBILE 2 CỘT (Lưới thẻ chữ nhật trên điện thoại):
- Tiêu đề thẻ ở góc trên: Tên chương trình thi đua (ví dụ: "T11 - Trả chậm Homecredit", "T11 - VAS", "T11 - Cáp sạc", "T11 - Bảo hiểm Tổng", "T11 - Phụ kiện", "T11 - Ví trả sau"...).
- Badge góc trên bên phải: Chữ "DT" (DOANH THU) hoặc "SL" (SỐ LƯỢNG).
- 4 ô số liệu:
  + "THỰC HIỆN" (actual)
  + "TARGET NGÀY" hoặc "TARGET" (target)
  + "% HT NGÀY" hoặc "% HT" (completionRate)
  + "DT DỰ KIẾN" / "SL DỰ KIẾN" (forecast)

ĐỊNH DẠNG 2: BẢNG THI ĐUA DARK MODE:
- Tiêu đề bảng ở góc trên (ví dụ: "T10 - IPHONE 18 series...", "T10 - NẠP - RÚT TIỀN...", "T10 - Bảo Hiểm Tổng"...).
- Cột 2: Tiêu đề là "DOANH THU" hoặc "SỐ LƯỢNG".
- Cột 3: "TARGET".
- Cột 4: "% HT THÁNG".
- Tìm dòng của ST "${targetStoreName}" (hoặc dòng dữ liệu nếu bảng chỉ có 1 ST) và lấy số liệu. Bỏ qua dòng TỔNG.

ĐỊNH DẠNG 3: BẢNG MA TRẬN THEO SIÊU THỊ / CỤM (Hàng là Chương trình thi đua, Cột là các ST):
- Hàng: Các chương trình thi đua (STT 1, 2, 3...). BỎ QUA dòng tổng kết "SỐ CHƯƠNG TRÌNH ĐẠT" ở đầu bảng.
- Cột: Tìm cột tương ứng của ST "${targetStoreName}" (tiêu đề cột chứa tên ST này). BỎ QUA cột "TỔNG".
- Đọc giá trị tại 2 cột con "THỰC HIỆN" và "TARGET" của ST này:
  + Dấu gạch "-" nghĩa là 0. Bỏ qua các chương trình mà cả Thực hiện và Target của ST này đều là "-".
  + Đơn vị "DT" hoặc "SL" lấy theo badge ở cột Chương trình thi đua.
  + completionRate = target > 0 ? (actual / target) * 100 : 0.

LƯU Ý NGHIỆP VỤ BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN hình mờ watermark ("26479 - Đào Bá Linh",...).
2. Nếu đơn vị là "DT" hoặc "DOANH THU": số liệu tính bằng Triệu đồng (ví dụ 31.47 hoặc 15964), giữ nguyên số, TUYỆT ĐỐI không tự ý nhân một triệu.
3. Nếu đơn vị là "SL" hoặc "SỐ LƯỢNG": lấy số nguyên tương ứng.
4. Trích xuất TẤT CẢ các thẻ/chương trình có trong ảnh.

Định dạng JSON trả về duy nhất:
{
  "programs": [
    {
      "programName": "T11 - Trả chậm Homecredit",
      "unit": "DOANH THU",
      "actual": 31.47,
      "target": 57.29,
      "completionRate": 54.9
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    const rawProgs = Array.isArray(parsed?.programs) ? parsed.programs : [];

    const cleaned = rawProgs
        .filter((p: any) => p && (p.programName || p.name))
        .map((p: any) => {
            const pName = String(p.programName || p.name || '').trim();
            const u = String(p.unit || 'DOANH THU').toUpperCase().includes('SL') ? 'SỐ LƯỢNG' : 'DOANH THU';
            const act = cleanBiNumber(p.actual);
            const tg = cleanBiNumber(p.target);
            let pct = cleanBiNumber(p.completionRate);
            if (!pct && tg > 0) {
                pct = Number(((act / tg) * 100).toFixed(1));
            }
            return {
                programName: pName,
                unit: u,
                actual: act,
                target: tg,
                completionRate: pct
            };
        });

    return { programs: cleaned };
}

/**
 * 2B. TRÍCH XUẤT ẢNH DOANH THU THỰC REALTIME TỪ BÁO CÁO BI NGÀNH HÀNG (LẤY DÒNG TỔNG)
 */
export async function extractActualRevenueImage(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{ actualRevenue: number; quantity?: number; storeHint?: string }> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia phân tích dữ liệu bán lẻ.
Nhiệm vụ: Đọc chính xác DOANH THU THỰC từ ảnh chụp màn hình "Báo cáo BI" (bảng gồm 3 cột: "Ngành hàng", "Số lượng", "Doanh thu (triệu)").

QUY TẮC BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN các watermark chữ mờ in chéo trên ảnh (ví dụ: "26479 - Linh Đào Bá").
2. Tìm hàng cuối cùng có nhãn "TỔNG" ở cột "Ngành hàng".
3. Lấy chính xác con số ở cột "Doanh thu (triệu)" tại dòng "TỔNG" (ví dụ: "273.9" -> 273.9, "1,245.5" -> 1245.5).
4. Lấy số ở cột "Số lượng" tại dòng "TỔNG" (nếu có, ví dụ: "18" -> 18).
5. Đọc ô chọn "Siêu thị" ở phía trên bảng (nếu thấy mã ST như "10335 - ..." thì ghi vào storeHint).

Định dạng JSON trả về duy nhất:
{
  "actualRevenue": 273.9,
  "quantity": 18,
  "storeHint": "10335"
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    return {
        actualRevenue: cleanBiNumber(parsed?.actualRevenue ?? 0),
        quantity: parsed?.quantity !== undefined && parsed?.quantity !== null ? cleanBiNumber(parsed.quantity) : undefined,
        storeHint: parsed?.storeHint ? String(parsed.storeHint) : undefined
    };
}

export interface ExtractedEmployeeUnitPriceRow {
    employeeId: string;
    employeeName: string;
    phoneQty: number;
    phoneDtqd: number;
    tabletQty: number;
    tabletDtqd: number;
}

/**
 * 2C. TRÍCH XUẤT ĐƠN GIÁ SMARTPHONE & TABLET THEO NHÂN VIÊN (DOANH THU HỢP NHẤT - DT QUY ĐỔI)
 */
export async function extractEmployeeUnitPriceImage(
    apiKey: string,
    file: File,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<{
    storeHint?: string;
    reportDateText?: string;
    rows: ExtractedEmployeeUnitPriceRow[];
}> {
    const prepared = await prepareImageForOcr(file);
    const prompt = `Bạn là chuyên gia trích xuất dữ liệu bảng phân cấp BI bán lẻ.
Nhiệm vụ: Trích xuất SỐ LƯỢNG và DOANH THU QĐ của nhóm hàng "1 - Smartphone" và "3 - Máy tính bảng" cho từng NHÂN VIÊN từ ảnh "Doanh thu hợp nhất · Nhân viên · Lũy kế · DT quy đổi".

CẤU TRÚC BẢNG:
- Mỗi nhân viên có dòng tiêu đề dạng "<Mã NV> - <Họ và tên>" (ví dụ: "32505 - Nguyễn Thị Diệu Trâm", "275449 - Vương Trà Mi"). Bỏ qua dòng "+ N/A" hoặc dòng tổng không có Mã NV.
- Bên dưới mỗi nhân viên có nhóm "1 - Viễn thông di động", và bên trong có:
  + "1 - Smartphone": lấy cột "SỐ LƯỢNG" -> phoneQty, cột "DOANH THU QĐ" -> phoneDtqd.
  + "3 - Máy tính bảng": lấy cột "SỐ LƯỢNG" -> tabletQty, cột "DOANH THU QĐ" -> tabletDtqd.
- Nếu nhân viên không có dòng "1 - Smartphone" hoặc "3 - Máy tính bảng", để giá trị bằng 0.
- BỎ QUA HOÀN TOÀN watermark chữ mờ in chéo trên ảnh (ví dụ: "26479 - Linh Đào Bá").
- Đọc dòng tiêu đề phụ phía trên bảng để lấy tên/mã ST (storeHint) và ngày chốt (ví dụ: "05/12" -> reportDateText).

Định dạng JSON trả về duy nhất:
{
  "storeHint": "111 - TGD_HCM_TTN - 290 Trương Công Định",
  "reportDateText": "05/12",
  "rows": [
    {
      "employeeId": "32505",
      "employeeName": "Nguyễn Thị Diệu Trâm",
      "phoneQty": 7,
      "phoneDtqd": 144,
      "tabletQty": 1,
      "tabletDtqd": 11
    }
  ]
}`;

    const parsed = await callGeminiVision(apiKey, prepared.data, prepared.mimeType, prompt, keySource);
    const rawRows: any[] = Array.isArray(parsed?.rows) ? parsed.rows : [];
    const rows: ExtractedEmployeeUnitPriceRow[] = rawRows
        .filter(r => r && r.employeeId && !String(r.employeeId).toUpperCase().includes('N/A'))
        .map(r => ({
            employeeId: String(r.employeeId).trim(),
            employeeName: String(r.employeeName || '').trim(),
            phoneQty: Math.max(0, cleanBiNumber(r.phoneQty ?? 0)),
            phoneDtqd: cleanBiNumber(r.phoneDtqd ?? 0),
            tabletQty: Math.max(0, cleanBiNumber(r.tabletQty ?? 0)),
            tabletDtqd: cleanBiNumber(r.tabletDtqd ?? 0)
        }));

    return {
        storeHint: parsed?.storeHint ? String(parsed.storeHint) : undefined,
        reportDateText: parsed?.reportDateText ? String(parsed.reportDateText) : undefined,
        rows
    };
}

/**
 * 4. TỔNG HỢP VÀ GHÉP NỐI TOÀN DIỆN TỪ 3 NHÓM ẢNH (DT QĐ, % TỶ TRỌNG TRẢ GÓP, THI ĐUA)
 */
export async function extractAndMergeAllImages(
    apiKey: string,
    files: {
        qdFile?: File | null;
        qdFiles?: File[];
        qdMode?: EmulationUploadMode;
        singleStoreQdEntries?: SingleStoreEmulationEntry[];
        singleStoreActualRevenues?: SingleStoreEmulationEntry[];
        installmentFile?: File | null;
        installmentFiles?: File[];
        emulationFiles?: File[];
        emulationMode?: EmulationUploadMode;
        singleStoreEmulations?: SingleStoreEmulationEntry[];
        knownStores?: Array<{ code?: string; name: string; short_name?: string }>;
    },
    onProgress?: (msg: string, percent: number) => void,
    keySource: GeminiKeySource = 'ADMIN'
): Promise<OcrExtractionResult> {
    if (!apiKey) {
        return {
            success: false,
            stores: [],
            errors: ['Chưa có API Key hoạt động!']
        };
    }

    const errors: string[] = [];
    let detectedReportDate = '';
    let detectedReportTime = '';
    let isDetectedRealtime = false;
    let detectedTargetType: 'DAILY' | 'MONTHLY' | undefined = undefined;

    const storeMap: Record<string, StoreReportingData> = {};
    const knownStores = files.knownStores || [];

    function resolveOfficialStoreName(rawName: string): { resolvedName: string; code?: string } {
        const cleaned = normalizeOcrStoreName(rawName);
        const codeMatch = cleaned.match(/^(\d{3,6})/);
        let code = codeMatch ? codeMatch[1] : undefined;

        if (knownStores.length > 0) {
            const matched = knownStores.find(s =>
                isStoreMatch(s.name, cleaned, knownStores) ||
                (s.short_name ? isStoreMatch(s.short_name, cleaned, knownStores) : false)
            );
            if (matched) {
                const mCode = matched.code || matched.name.match(/^(\d{3,6})/)?.[1];
                if (mCode) code = code || mCode;
                const canonicalMatchedName = canonicalizeRenamedStoreName(matched.name);
                const fullName = (mCode && !canonicalMatchedName.startsWith(mCode))
                    ? `${mCode} - ${canonicalMatchedName.replace(/^\d+\s*[-–—._]\s*/, '')}`
                    : canonicalMatchedName;
                return { resolvedName: fullName, code };
            }
        }

        // Fallback chuẩn hóa cho cụm 290 Trương Công Định (kể cả khi ảnh OCR bị cắt chữ cuối hoặc chưa có trong knownStores)
        if (/^111\b/i.test(cleaned) || /TGD(?:_HCM_TTN|_BRV_VTA)?\s*[-–—]\s*290\s*Tr[uươ]/i.test(cleaned)) {
            return { resolvedName: '111 - TGD_HCM_TTN - 290 Trương Công Định', code: '111' };
        }
        if (/^10335\b/i.test(cleaned) || /AAR(?:_HCM_TTN|_BRV_VTA)?\s*[-–—]\s*290\s*Tr[uươ]/i.test(cleaned)) {
            return { resolvedName: '10335 - AAR_HCM_TTN - 290 Trương Công Định', code: '10335' };
        }

        return { resolvedName: cleaned, code };
    }

    function getOrCreateStore(rawName: string, code?: string): StoreReportingData {
        const cleanedRaw = normalizeOcrStoreName(rawName);
        const { resolvedName, code: resolvedCode } = resolveOfficialStoreName(cleanedRaw);
        const storeCode = code || resolvedCode;
        const short = getShortStoreName(resolvedName);

        // Khớp ST thông minh: mã số ST -> tên rút gọn -> isStoreMatch (tránh nhầm AAR vs TGD cùng địa chỉ)
        const existingKey = Object.keys(storeMap).find(k => {
            const existing = storeMap[k];
            if (storeCode && existing.storeCode && existing.storeCode === storeCode) return true;
            if (k === short) return true;
            return isStoreMatch(existing.storeRawName, cleanedRaw, knownStores) ||
                isStoreMatch(existing.storeRawName, resolvedName, knownStores);
        });

        if (existingKey) {
            const existing = storeMap[existingKey];
            if (storeCode && !existing.storeCode) {
                existing.storeCode = storeCode;
            }
            if (resolvedName.length > existing.storeRawName.length && /^\d{3,6}\s*-/.test(resolvedName)) {
                existing.storeRawName = resolvedName;
                existing.storeShortName = getShortStoreName(resolvedName);
            }
            return existing;
        }

        const newStore: StoreReportingData = {
            storeCode,
            storeRawName: resolvedName || cleanedRaw,
            storeShortName: short,
            revenueQd: 0,
            installmentQd: 0,
            targetQd: 0,
            avg3Months: 0,
            pctGrowth: 0,
            installmentRate: 0,
            emulations: {}
        };
        storeMap[short] = newStore;
        return newStore;
    }

    const isSingleStoreQdMode =
        files.qdMode === 'SINGLE_STORE' &&
        Boolean(files.singleStoreQdEntries && files.singleStoreQdEntries.some(e => e.files && e.files.length > 0));

    const qdTaggedFiles: Array<{ file: File; targetStoreName?: string }> = isSingleStoreQdMode
        ? (files.singleStoreQdEntries || []).flatMap(entry =>
              (entry.files || []).map(file => ({ file, targetStoreName: entry.storeName }))
          )
        : [
              ...(files.qdFiles || []),
              ...(files.qdFile ? [files.qdFile] : [])
          ].map(file => ({ file }));

    const installmentFileList = [
        ...(files.installmentFiles || []),
        ...(files.installmentFile ? [files.installmentFile] : [])
    ];

    // Bước 1 & 2: Phân tích đồng thời ảnh Doanh thu QĐ và ảnh % Tỷ trọng trả góp
    onProgress?.('Đang nén ảnh và phân tích doanh thu QĐ & % tỷ trọng trả góp qua AI...', 25);

    const [qdResults, instResults] = await Promise.all([
        Promise.all(
            qdTaggedFiles.map(({ file, targetStoreName }) =>
                extractRevenueQdImage(apiKey, file, keySource)
                    .then(res => ({ ...res, targetStoreName }))
                    .catch(err => {
                        if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                        errors.push(`Lỗi đọc ảnh Doanh thu QĐ (${file.name}): ${err?.message}`);
                        return null;
                    })
            )
        ),
        Promise.all(
            installmentFileList.map(file =>
                extractInstallmentRateImage(apiKey, file, keySource).catch(err => {
                    if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                    errors.push(`Lỗi đọc ảnh % Tỷ trọng trả góp (${file.name}): ${err?.message}`);
                    return null;
                })
            )
        )
    ]);

    const applyQdFieldsToStore = (store: StoreReportingData, st: any) => {
        if (!st) return;
        if (st.revenueQd !== undefined && st.revenueQd !== null) {
            const val = cleanBiNumber(st.revenueQd);
            if (val !== 0 || store.revenueQd === 0) store.revenueQd = val;
        }
        const rawInstQd = st.installmentQd ?? st.dtTraGopQd;
        if (rawInstQd !== undefined && rawInstQd !== null) {
            const val = cleanBiNumber(rawInstQd);
            if (val !== 0 || store.installmentQd === 0) store.installmentQd = val;
        }
        if (st.targetQd !== undefined && st.targetQd !== null) {
            const val = cleanBiNumber(st.targetQd);
            if (val > 0 || store.targetQd === 0) store.targetQd = val;
        }
        if (st.avg3Months !== undefined && st.avg3Months !== null) {
            const val = cleanBiNumber(st.avg3Months);
            if (val > 0 || store.avg3Months === 0) store.avg3Months = val;
        }
        if (st.directQd !== undefined && st.directQd !== null) {
            store.directQd = cleanBiNumber(st.directQd);
        }
        if (st.returnQd !== undefined && st.returnQd !== null) {
            store.returnQd = cleanBiNumber(st.returnQd);
        }
        if (st.loanQd !== undefined && st.loanQd !== null) {
            store.loanQd = cleanBiNumber(st.loanQd);
        }
        if (st.forecastRevenue !== undefined && st.forecastRevenue !== null) {
            store.forecastRevenue = cleanBiNumber(st.forecastRevenue);
        }
        if (st.tlpvtc !== undefined && st.tlpvtc !== null && String(st.tlpvtc).trim() !== '—') {
            store.tlpvtc = cleanBiPercent(st.tlpvtc);
        }
        if (st.pctGrowth !== undefined && st.pctGrowth !== null && String(st.pctGrowth).trim() !== '—') {
            store.pctGrowth = cleanBiPercent(st.pctGrowth);
        }
        if (st.pctDk !== undefined && st.pctDk !== null && String(st.pctDk).trim() !== '—') {
            store.pctDk = cleanBiPercent(st.pctDk);
        }
        if (st.pctTarget !== undefined && st.pctTarget !== null && String(st.pctTarget).trim() !== '—') {
            store.pctTarget = cleanBiPercent(st.pctTarget);
        }
        if (st.ssg !== undefined && st.ssg !== null && String(st.ssg).trim() !== '—') {
            store.ssg = cleanBiPercent(st.ssg);
        }
        if (st.ssgSamePeriodRevenue !== undefined && st.ssgSamePeriodRevenue !== null && String(st.ssgSamePeriodRevenue).trim() !== '—') {
            const val = cleanBiNumber(st.ssgSamePeriodRevenue);
            if (val > 0) store.ssgSamePeriodRevenue = val;
        }
        if (st.installmentRate !== undefined && st.installmentRate !== null && String(st.installmentRate).trim() !== '—') {
            const rateVal = cleanBiPercent(st.installmentRate);
            if (rateVal > 0 && store.installmentRate === 0) {
                store.installmentRate = rateVal;
            }
        }
    };

    const pendingDashboards: Array<{ dash: Partial<StoreReportingData>; targetStoreName?: string }> = [];

    qdResults.forEach(qdRes => {
        if (!qdRes) return;
        if (qdRes.reportDate) detectedReportDate = normalizeOcrReportDate(qdRes.reportDate);
        if (qdRes.reportTime) detectedReportTime = qdRes.reportTime;

        (qdRes.stores || []).forEach((st: any) => {
            const resolvedStoreName = qdRes.targetStoreName || st?.storeRawName;
            if (!resolvedStoreName) return;
            const store = getOrCreateStore(resolvedStoreName);
            applyQdFieldsToStore(store, st);
        });

        if (qdRes.dashboardSummary) {
            if (qdRes.targetStoreName) {
                const store = getOrCreateStore(qdRes.targetStoreName);
                applyQdFieldsToStore(store, qdRes.dashboardSummary);
            } else {
                pendingDashboards.push({ dash: qdRes.dashboardSummary });
            }
        }
    });

    // Áp dụng thông số từ ảnh Bảng tổng quan KPI (khi nạp chế độ cụm) vào ST tương ứng
    if (pendingDashboards.length > 0) {
        const allStores = Object.values(storeMap);
        pendingDashboards.forEach(({ dash }) => {
            const dashRev = dash.revenueQd !== undefined && dash.revenueQd !== null ? cleanBiNumber(dash.revenueQd) : null;
            const dashSsg = dash.ssg !== undefined && dash.ssg !== null ? cleanBiPercent(dash.ssg) : null;
            const targetStore =
                allStores.length === 1
                    ? allStores[0]
                    : allStores.find(
                          s =>
                              (dashRev !== null && s.revenueQd === dashRev) ||
                              (dashSsg !== null && s.ssg === dashSsg)
                      );
            if (targetStore) {
                applyQdFieldsToStore(targetStore, dash);
            }
        });
    }

    instResults.forEach(instRes => {
        if (!instRes) return;
        if (!detectedReportDate && instRes.reportDate) detectedReportDate = normalizeOcrReportDate(instRes.reportDate);
        if (!detectedReportTime && instRes.reportTime) detectedReportTime = instRes.reportTime;

        (instRes.stores || []).forEach(st => {
            if (!st?.storeRawName) return;
            const store = getOrCreateStore(st.storeRawName);
            if (st.installmentRate !== undefined && st.installmentRate !== null) {
                store.installmentRate = cleanBiPercent(st.installmentRate);
            }
        });
    });

    // Bước 2B: Trích xuất DT Thực theo từng ST (từ ảnh Báo cáo BI dòng TỔNG)
    const actualRevEntries = (files.singleStoreActualRevenues || []).filter(
        e => e.storeName && e.files && e.files.length > 0
    );
    if (actualRevEntries.length > 0) {
        onProgress?.(`Đang đọc DT Thực cho ${actualRevEntries.length} ST...`, 50);
        for (const entry of actualRevEntries) {
            const store = getOrCreateStore(entry.storeName);
            const results = await Promise.all(
                entry.files.map(file =>
                    extractActualRevenueImage(apiKey, file, keySource).catch(err => {
                        if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                        errors.push(`Lỗi đọc ảnh DT Thực (${file.name}, ST ${entry.storeName}): ${err?.message}`);
                        return null;
                    })
                )
            );
            const validVals = results.filter((r): r is { actualRevenue: number } => Boolean(r && r.actualRevenue > 0));
            if (validVals.length > 0) {
                const totalOrLatest = validVals.length === 1
                    ? validVals[0].actualRevenue
                    : Number(validVals.reduce((s, r) => s + r.actualRevenue, 0).toFixed(2));
                store.manualActualRevenue = totalOrLatest;
            }
        }
    }

    // Bước 3: Trích xuất ảnh Thi đua lũy kế (Hỗ trợ switch: CẢ CỤM hoặc ĐÍCH DANH TỪNG ST)
    const isSingleStoreMode = files.emulationMode === 'SINGLE_STORE';

    if (isSingleStoreMode && files.singleStoreEmulations && files.singleStoreEmulations.length > 0) {
        // Chế độ: Nạp đích danh theo từng ST có thể nạp
        const validEntries = files.singleStoreEmulations.filter(e => e.storeName && e.files && e.files.length > 0);
        const totalFiles = validEntries.reduce((sum, e) => sum + e.files.length, 0);

        if (totalFiles > 0) {
            onProgress?.(`Đang bóc tách ${totalFiles} ảnh thi đua đích danh cho ${validEntries.length} ST...`, 60);

            for (const entry of validEntries) {
                const store = getOrCreateStore(entry.storeName);
                const fileResults = await Promise.all(
                    entry.files.map(async (file, idx) => {
                        try {
                            return await extractSingleStoreEmulationImage(apiKey, file, entry.storeName, keySource);
                        } catch (err: any) {
                            if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                            errors.push(`Lỗi đọc ảnh thi đua ${file.name || `#${idx + 1}`} (ST: ${entry.storeName}): ${err?.message}`);
                            return null;
                        }
                    })
                );

                fileResults.forEach(res => {
                    if (!res) return;
                    (res.programs || []).forEach(p => {
                        const pName = p.programName.trim();
                        const pUnit = p.unit || 'DOANH THU';
                        const act = cleanBiNumber(p.actual);
                        const tg = cleanBiNumber(p.target);
                        const pct = p.completionRate !== undefined ? cleanBiNumber(p.completionRate) : (tg > 0 ? Number(((act / tg) * 100).toFixed(1)) : 0);

                        store.emulations[pName] = {
                            programName: pName,
                            unit: pUnit,
                            actual: act,
                            target: tg,
                            completionRate: pct
                        };
                    });
                });
            }
        }
    } else if (files.emulationFiles && files.emulationFiles.length > 0) {
        // Chế độ mặc định: Nạp cả cụm (nhiều ST đồng thời trong bảng Dark Mode)
        const totalEmu = files.emulationFiles.length;
        onProgress?.(`Đang bóc tách đồng thời ${totalEmu} bảng thi đua cụm...`, 60);

        const emuResults = await Promise.all(
            files.emulationFiles.map(async (emuFile, i) => {
                try {
                    return await extractSingleEmulationImage(apiKey, emuFile, keySource);
                } catch (err: any) {
                    if (err?.isQuotaExceeded || err instanceof GeminiQuotaExceededError) throw err;
                    errors.push(`Lỗi đọc ảnh thi đua ${emuFile.name}: ${err?.message}`);
                    return null;
                }
            })
        );

        emuResults.forEach(emuRes => {
            if (!emuRes) return;
            if (!detectedReportDate && emuRes.reportDate) detectedReportDate = normalizeOcrReportDate(emuRes.reportDate);
            if (!detectedReportTime && emuRes.reportTime) detectedReportTime = emuRes.reportTime;
            if (emuRes.isRealtime) isDetectedRealtime = true;
            if (emuRes.targetType) detectedTargetType = emuRes.targetType;

            (emuRes.programs || []).forEach(prog => {
                const pName = prog.programName.trim();
                const pUnit = (prog.unit || '').toUpperCase().includes('SL') ? 'SỐ LƯỢNG' : 'DOANH THU';

                (prog.stores || []).forEach(stRow => {
                    if (!stRow.storeRawName) return;

                    const act = cleanBiNumber(stRow.actual);
                    const tg = cleanBiNumber(stRow.target);

                    const store = getOrCreateStore(stRow.storeRawName);
                    const pct = (stRow.completionRate !== undefined && stRow.completionRate !== null && !isNaN(Number(stRow.completionRate)))
                        ? cleanBiNumber(stRow.completionRate)
                        : (tg > 0 ? Number(((act / tg) * 100).toFixed(1)) : 0);

                    store.emulations[pName] = {
                        programName: pName,
                        unit: pUnit,
                        actual: act,
                        target: tg,
                        completionRate: pct,
                        targetType: emuRes.targetType || (emuRes.isRealtime ? 'DAILY' : 'MONTHLY'),
                        isRealtime: Boolean(emuRes.isRealtime)
                    };
                });
            });
        });
    }

    onProgress?.('Tổng hợp số liệu hoàn tất!', 100);

    const finalStores = Object.values(storeMap).map(store => {
        const derived = computeDerivedRevenueMetrics(store);
        return {
            ...store,
            ssg: derived.ssgPct ?? store.ssg,
            ssgDiff: derived.ssgDiff ?? undefined,
            actualRevenue: derived.actualRevenue > 0 ? derived.actualRevenue : undefined,
            qdEfficiencyPct: derived.actualRevenue > 0 ? derived.qdEfficiencyPct : undefined
        };
    });

    return {
        success: finalStores.length > 0,
        reportDate: detectedReportDate,
        reportTime: detectedReportTime,
        isRealtime: isDetectedRealtime,
        emulationTargetType: detectedTargetType,
        stores: finalStores,
        errors: errors.length > 0 ? errors : undefined
    };
}
