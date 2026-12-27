import { cleanEmployeeName } from '../../../core/lib/formatters';
import type { EmployeeItem } from '../../../core/lib/storage';

/**
 * Chuẩn hóa giá trị phần trăm từ OCR (vd: "60.48%", "0%", "- 5.2%")
 */
export function cleanBiPercent(val: any): number {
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
 * Chuẩn hóa số giờ công trích xuất từ OCR (ví dụ: "101.0" -> 101, "94.5" -> 94.5, "94,5" -> 94.5)
 */
export function cleanWorkHoursValue(val: any): number {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') {
        if (!Number.isFinite(val) || val < 0) return 0;
        return Math.round(val * 100) / 100;
    }

    let cleaned = String(val)
        .replace(/giờ|gio|h/gi, '')
        .replace(/\s+/g, '')
        .trim();
    if (!cleaned || cleaned === '—' || cleaned === '-' || cleaned === '–') return 0;

    if (cleaned.includes(',') && cleaned.includes('.')) {
        cleaned = cleaned.replace(/,/g, '');
    } else if (cleaned.includes(',')) {
        const commaParts = cleaned.split(',');
        if (commaParts.length === 2 && commaParts[1].length <= 2) {
            cleaned = `${commaParts[0]}.${commaParts[1]}`;
        } else {
            cleaned = cleaned.replace(/,/g, '');
        }
    }

    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) return 0;
    return Math.round(num * 100) / 100;
}

/**
 * Chuẩn hóa họ tên tiếng Việt để đối chiếu ảnh không có Mã NV ("Báo cáo trả chậm", "Thi đua")
 */
export function normalizeViName(name: string, stripDiacritics = false): string {
    let s = (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (stripDiacritics) {
        s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    }
    return s;
}

/**
 * Prompt bóc tách DOANH THU QĐ & DT TRẢ GÓP QĐ theo nhân viên (chế độ Lưới trên BI Mobile).
 * Khi `includeDailyColumns` = true (báo cáo ngày), đọc thêm `SỐ LƯỢNG`, `DT QĐ KHOẢN VAY`, `DT NHẬP TRẢ QĐ` nếu xuất hiện trên ảnh.
 */
export function buildRevenueQdOcrPrompt(options?: { includeDailyColumns?: boolean }): string {
    const includeDaily = Boolean(options?.includeDailyColumns);

    const metricsInstructions = includeDaily
        ? `3. HƯỚNG DẪN BÓC TÁCH TỪNG CỘT SỐ LIỆU (Dấu phẩy ',' là phân cách hàng nghìn, số âm giữ nguyên dấu trừ như -9):
   - revenueQd: Giá trị thuộc đúng cột "DOANH THU QĐ" (Tổng doanh thu quy đổi).
     + Nếu ảnh cuộn ngang sang phải mà KHÔNG có cột "DOANH THU QĐ" (chỉ thấy các cột "DT TRẢ THẲNG QĐ", "DT TRẢ GÓP QĐ"...), BẮT BUỘC TRẢ VỀ: null.
     + TUYỆT ĐỐI KHÔNG lấy giá trị của cột "DT TRẢ GÓP QĐ" hoặc "DT TRẢ THẲNG QĐ" gán vào revenueQd!
   - straightQd: Giá trị thuộc đúng cột "DT TRẢ THẲNG QĐ" (Doanh thu trả thẳng quy đổi). Nếu cột không hiển thị hoặc bị che mất chữ số, trả về null.
   - installmentQd: Giá trị thuộc đúng cột "DT TRẢ GÓP QĐ" (Doanh thu trả góp quy đổi).
     + CHỈ lấy số khi cột "DT TRẢ GÓP QĐ" hiển thị trọn vẹn chữ số bên dưới.
     + Nếu cột bị cắt mất chữ số ở mép phải màn hình (chỉ thấy 1 phần chữ "DT T..." hoặc tiêu đề nhưng dưới không có số), BẮT BUỘC TRẢ VỀ: null.
     + TUYỆT ĐỐI KHÔNG copy giá trị của cột "DOANH THU QĐ" hoặc "DT TRẢ THẲNG QĐ" gán vào installmentQd!
   - quantity: Giá trị thuộc đúng cột "SỐ LƯỢNG" (nếu cột hiển thị trong ảnh, ngược lại trả về null).
   - loanQd: Giá trị thuộc đúng cột "DT QĐ KHOẢN VAY" (nếu cột hiển thị đầy đủ trong ảnh, ngược lại trả về null).
   - returnQd: Giá trị thuộc đúng cột "DT NHẬP TRẢ QĐ" (nếu cột hiển thị đầy đủ trong ảnh, ngược lại trả về null).
     + CHỈ lấy giá trị nằm thẳng bên dưới tiêu đề cột "DT NHẬP TRẢ QĐ" (thường ở bên phải cột "DT TRẢ GÓP QĐ" và thường là 0).
     + TUYỆT ĐỐI KHÔNG lấy giá trị của cột "DT TRẢ GÓP QĐ" gán nhầm vào returnQd!`
        : `3. HƯỚNG DẪN BÓC TÁCH TỪNG CỘT SỐ LIỆU (Dấu phẩy ',' là phân cách hàng nghìn, đơn vị triệu đồng):
   - revenueQd: Giá trị thuộc đúng cột "DOANH THU QĐ" (Tổng doanh thu quy đổi).
     + Nếu ảnh cuộn ngang sang phải mà KHÔNG có cột "DOANH THU QĐ" (chỉ thấy các cột "DT TRẢ THẲNG QĐ", "DT TRẢ GÓP QĐ"...), BẮT BUỘC TRẢ VỀ: null.
     + TUYỆT ĐỐI KHÔNG lấy giá trị của cột "DT TRẢ GÓP QĐ" hoặc "DT TRẢ THẲNG QĐ" gán vào revenueQd!
   - straightQd: Giá trị thuộc đúng cột "DT TRẢ THẲNG QĐ" (Doanh thu trả thẳng quy đổi). Nếu cột không hiển thị hoặc bị che mất chữ số, trả về null.
   - installmentQd: Giá trị thuộc đúng cột "DT TRẢ GÓP QĐ" (Doanh thu trả góp quy đổi).
     + CHỈ lấy số khi cột "DT TRẢ GÓP QĐ" hiển thị trọn vẹn chữ số bên dưới.
     + Nếu cột bị cắt mất chữ số ở mép phải màn hình (chỉ thấy 1 phần chữ "DT T..." hoặc tiêu đề nhưng dưới không có số), BẮT BUỘC TRẢ VỀ: null.
     + TUYỆT ĐỐI KHÔNG copy giá trị của cột "DOANH THU QĐ" hoặc "DT TRẢ THẲNG QĐ" gán vào installmentQd!`;

    const jsonSchemaFields = includeDaily
        ? `      "employeeId": string,
      "fullName": string,
      "quantity": number | null,
      "revenueQd": number | null,
      "straightQd": number | null,
      "installmentQd": number | null,
      "loanQd": number | null,
      "returnQd": number | null`
        : `      "employeeId": string,
      "fullName": string,
      "revenueQd": number | null,
      "straightQd": number | null,
      "installmentQd": number | null,
      "returnQd": number | null`;

    return `
Bạn là chuyên gia phân tích dữ liệu kinh doanh bán lẻ từ ảnh chụp màn hình ứng dụng BI ("Doanh thu hợp nhất" - chế độ Lưới theo nhân viên).

CẤU TRÚC BẢNG TRÊN ẢNH (Thứ tự các cột từ trái sang phải):
1. Cột cố định bên trái: "NHÂN VIÊN / NGÀNH HÀNG BI / NHÓM HÀNG BI" (có 2 dạng giao diện):
   - Dạng Web/Desktop ngang: 1 dòng duy nhất gồm "+ <Mã NV> - <Họ và tên>" (ví dụ: "+ 267997 - Nguyễn Thùy Trang", "+ 4614 - Lê Quang Vinh", "+ 267357 - Trần Thị Tuyết Nga").
   - Dạng Mobile lưới: 2 dòng gồm Họ tên phía trên và "id: <Mã NV>" bên dưới (ví dụ: "Nguyễn Thị Hồng Loan" / "id: 260732").
2. Các cột số liệu bên phải (CHÚ Ý: Có thể có cột "% TỈ TRỌNG" nằm giữa "DT QĐ KHOẢN VAY" và "DT TRẢ THẲNG QĐ" — BỎ QUA cột "% TỈ TRỌNG", KHÔNG ĐƯỢC đếm lệch cột sang phải!):
   [SỐ LƯỢNG] -> [DOANH THU QĐ] -> [DT QĐ KHOẢN VAY] -> [% TỈ TRỌNG (nếu có - bỏ qua)] -> [DT TRẢ THẲNG QĐ] -> [DT TRẢ GÓP QĐ] -> [DT NHẬP TRẢ QĐ] -> [% HIỆU QUẢ TRẢ GÓP] -> [HIỆU QUẢ DT QĐ (nếu có - bỏ qua)].

QUAN HỆ TOÁN HỌC CỐT LÕI (BẮT BUỘC GHI NHỚ ĐỂ KHÔNG NHẦM CỘT):
- "DOANH THU QĐ" là TỔNG DOANH THU (DOANH THU QĐ ≈ DT TRẢ THẲNG QĐ + DT TRẢ GÓP QĐ + DT QĐ KHOẢN VAY; có thể chênh lệch ±1 do BI làm tròn số nguyên).
- "DT NHẬP TRẢ QĐ" chỉ là cột phụ tham khảo nằm BÊN PHẢI cột "DT TRẢ GÓP QĐ" (thường là 0), KHÔNG cộng/trừ thêm vào "DOANH THU QĐ".
- "DT TRẢ THẲNG QĐ" là phần doanh thu khách hàng trả tiền mặt/quẹt thẻ 100%.
- "DT TRẢ GÓP QĐ" là phần doanh thu khách hàng mua trả chậm qua công ty tài chính (ví dụ: nếu DOANH THU QĐ = 50, DT TRẢ THẲNG QĐ = 2, DT QĐ KHOẢN VAY = 0, thì số 49 bên dưới tiêu đề "DT TRẢ GÓP QĐ" chính là installmentQd = 49, còn cột kế bên phải "DT NHẬP TRẢ QĐ" = 0 là returnQd = 0).
=> BẮT BUỘC GIÓNG THẲNG TỪNG CON SỐ LÊN ĐÚNG TIÊU ĐỀ CỘT PHÍA TRÊN! KHÔNG NHẦM "DT TRẢ GÓP QĐ" SANG "DT NHẬP TRẢ QĐ" VÀ KHÔNG NHẦM "DOANH THU QĐ" SANG "DT TRẢ GÓP QĐ".

YÊU CẦU TRÍCH XUẤT BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN các chữ mờ watermark in chéo trên ảnh ("26479 Linh Đào Bá", "26479 - Đào Bá Linh",...), dòng "Tổng", và dòng "online - Online - 18001060". Khi watermark đè lên tiêu đề hoặc số liệu, hãy nhìn xuyên qua lớp watermark mờ để đọc đúng con số nằm thẳng hàng với tiêu đề cột.
2. Nhận diện TẤT CẢ nhân viên xuất hiện trong ảnh qua:
   - employeeId: Mã số sau chữ "id:" (mobile) HOẶC mã số trước dấu "-" (web, ví dụ: "+ 267997 - Nguyễn Thùy Trang" -> "267997").
   - fullName: Họ và tên đầy đủ (loại bỏ dấu "+" và mã số ở đầu nếu có, ghép lại nếu tên xuống 2 dòng).
${metricsInstructions}
4. THỜI GIAN CHỤP: Nếu thấy dòng "Cập nhật lúc: HH:mm:ss DD/MM/YYYY" ở phía trên ảnh, trích xuất vào "screenshotTimestamp".

Trả về DUY NHẤT một khối JSON thuần:
{
  "screenshotTimestamp": string | null,
  "employees": [
    {
${jsonSchemaFields}
    }
  ]
}
Chỉ trả về JSON thuần, không bọc markdown \`\`\`json.
`;
}

/**
 * Prompt chuyên biệt cho trích xuất ẢNH "% TỶ TRỌNG TRẢ GÓP" ("Báo cáo trả chậm")
 */
export function buildInstallmentRateOcrPrompt(): string {
    return `
Bạn là chuyên gia phân tích dữ liệu kinh doanh bán lẻ từ ảnh chụp màn hình ứng dụng BI Mobile ("Báo cáo trả chậm" / Tab "Tỷ trọng trả góp").

CẤU TRÚC GIAO DIỆN TRÊN ẢNH:
1. TIÊU ĐỀ TRÊN CÙNG: "Báo cáo trả chậm" (hoặc bị cắt ngắn thành "Báo cáo trả ch..."). Có dòng "Cập nhật lúc: HH:mm:ss DD/MM/YYYY" ở góc trên bên phải.
2. CÁC TAB & TÙY CHỌN:
   - Tab đang chọn: "Tỷ trọng trả góp" (có gạch xanh bên dưới).
   - Cấp hiển thị: Nút "Nhân viên" đang được chọn (màu xanh đậm).
   - Dòng breadcrumb vị trí bên dưới các nút: "Tất cả vùng > [Tên ST/Shop] - [Địa chỉ]" (ví dụ: "Tất cả vùng > AAR_HCM_TTN - 290 Trương Công Định", "Tất cả vùng > TGD_HCM_TTN - 290 Trương Công Định").
3. BẢNG DỮ LIỆU CHÍNH:
   - Cột 1: "Nhân viên" (tiêu đề nền xám, bên dưới chỉ hiển thị họ và tên nhân viên như "Lê Quang Vinh", "Vũ Trọng Khiêm", "Nguyễn Thị Ánh Tuyết", "Trần Thị Tuyết Nga"...; không có mã số NV).
   - Cột 2: "Tỷ trọng trả chậm %" (tiêu đề có icon mũi tên sắp xếp, bên dưới là tỷ lệ phần trăm như "62.55%", "99.27%", "90.89%", "50.0%", "0%").
   - Cột 3 (nếu có bị che khuất ở mép phải): "% trong... Home..." -> BỎ QUA CỘT NÀY.

YÊU CẦU TRÍCH XUẤT CỰC KỲ QUAN TRỌNG:
1. XỬ LÝ CHỮ WATERMARK MỜ (BẮT BUỘC):
   - Trên ảnh có watermark chữ mờ in chéo nền (ví dụ: "26479 - Đào Bá Linh", "26479", "Đào Bá Linh").
   - TUYỆT ĐỐI KHÔNG trích xuất watermark này thành nhân viên!
   - Nếu watermark đè lên dòng chữ tên nhân viên (ví dụ chữ "26479" hoặc "Đào Bá Linh" đè chéo lên chữ "Lê Quang Vinh" hay "Vũ Trọng Khiêm"), HÃY NHÌN XUYÊN QUA LỚP WATERMARK MỜ để đọc chính xác họ và tên nhân viên ở dòng bảng thực tế.
2. BỎ QUA HOÀN TOÀN: dòng "Tổng", dòng phân trang (ví dụ "1-1 / Tổng 1 dòng", "1-2 / Tổng 2 dòng", "1-15 / Tổng 15 dòng").
3. Trích xuất TẤT CẢ các dòng nhân viên trong bảng:
   - fullName: Họ và tên nhân viên đầy đủ và chính xác tại cột "Nhân viên" (ví dụ: "Lê Quang Vinh", "Vũ Trọng Khiêm", "Nguyễn Thị Ánh Tuyết").
   - installmentRate: Số phần trăm ở cột "Tỷ trọng trả chậm %" (bỏ dấu %, giữ nguyên số thập phân, ví dụ: "62.55%" -> 62.55, "99.27%" -> 99.27, "90.89%" -> 90.89, "0%" -> 0).
4. THỜI GIAN & ĐỊA ĐIỂM:
   - screenshotTimestamp: Chuỗi sau chữ "Cập nhật lúc:" (ví dụ "12:04:04 24/11/2026").
   - storeBreadcrumb: Tên ST ở dòng breadcrumb (ví dụ "AAR_HCM_TTN - 290 Trương Công Định" hoặc "TGD_HCM_TTN - 290 Trương Công Định").

Trả về DUY NHẤT một khối JSON thuần:
{
  "screenshotTimestamp": string | null,
  "storeBreadcrumb": string | null,
  "employees": [
    {
      "employeeId": null,
      "fullName": string,
      "installmentRate": number
    }
  ]
}
Chỉ trả về JSON thuần, không bọc markdown \`\`\`json.
`;
}

/**
 * Tìm nhân viên khớp duy nhất theo họ tên trong một danh sách ứng viên đã trích xuất trước đó
 */
export function findMatchedCandidateByName<T extends { fullName: string; isUnmappedName?: boolean }>(
    rawName: string,
    candidates: T[]
): { item: T; mode: 'NAME_EXACT' | 'NAME_FUZZY' } | null {
    const name = String(rawName || '').trim();
    if (!name) return null;

    const normExact = normalizeViName(name, false);
    const normNoAccent = normalizeViName(name, true);
    const eligible = candidates.filter(c => !c.isUnmappedName);

    const exact = eligible.find(item => normalizeViName(item.fullName, false) === normExact);
    if (exact) {
        return { item: exact, mode: 'NAME_EXACT' };
    }

    const noAccentMatches = eligible.filter(item => normalizeViName(item.fullName, true) === normNoAccent);
    if (noAccentMatches.length === 1) {
        return { item: noAccentMatches[0], mode: 'NAME_FUZZY' };
    }

    if (name.endsWith('...') || name.endsWith('…')) {
        const prefixNoAccent = normalizeViName(name.replace(/(\.\.\.|…)+$/g, ''), true);
        if (prefixNoAccent.length >= 6) {
            const prefixMatches = eligible.filter(item =>
                normalizeViName(item.fullName, true).startsWith(prefixNoAccent)
            );
            if (prefixMatches.length === 1) {
                return { item: prefixMatches[0], mode: 'NAME_FUZZY' };
            }
        }
    }

    return null;
}

/**
 * Tìm nhân viên khớp duy nhất theo họ tên trong danh bạ nhân sự ST (`EmployeeItem[]`)
 */
export function findDirectoryEmployeeByName(
    rawName: string,
    directory: EmployeeItem[]
): { emp: EmployeeItem; mode: 'NAME_EXACT' | 'NAME_FUZZY' } | null {
    const name = String(rawName || '').trim();
    if (!name || directory.length === 0) return null;

    const normExact = normalizeViName(name, false);
    const normNoAccent = normalizeViName(name, true);

    const exactMatches = directory.filter(se => {
        const full = normalizeViName(se.full_name || '', false);
        const cleaned = normalizeViName(cleanEmployeeName(se.full_name || ''), false);
        return full === normExact || cleaned === normExact;
    });
    if (exactMatches.length === 1) {
        return { emp: exactMatches[0], mode: 'NAME_EXACT' };
    }

    const noAccentMatches = directory.filter(se => {
        const full = normalizeViName(se.full_name || '', true);
        const cleaned = normalizeViName(cleanEmployeeName(se.full_name || ''), true);
        return full === normNoAccent || cleaned === normNoAccent;
    });
    if (noAccentMatches.length === 1) {
        return { emp: noAccentMatches[0], mode: 'NAME_FUZZY' };
    }

    if (name.endsWith('...') || name.endsWith('…')) {
        const prefixNoAccent = normalizeViName(name.replace(/(\.\.\.|…)+$/g, ''), true);
        if (prefixNoAccent.length >= 6) {
            const prefixMatches = directory.filter(se => {
                const cleaned = normalizeViName(cleanEmployeeName(se.full_name || ''), true);
                return cleaned.startsWith(prefixNoAccent);
            });
            if (prefixMatches.length === 1) {
                return { emp: prefixMatches[0], mode: 'NAME_FUZZY' };
            }
        }
    }

    return null;
}

/**
 * Prompt chuyên biệt cho trích xuất ẢNH "GIỜ CÔNG NHÂN VIÊN"
 * (Ứng dụng BI -> "Doanh thu hợp nhất" -> chế độ Lưới -> tab "Theo giờ công")
 */
export function buildWorkHoursOcrPrompt(): string {
    return `
Bạn là chuyên gia phân tích dữ liệu nhân sự bán lẻ từ ảnh chụp màn hình ứng dụng BI ("Doanh thu hợp nhất" - chế độ "Lưới" + "Theo giờ công").

CẤU TRÚC BẢNG TRÊN ẢNH:
- Tiêu đề bảng gồm đúng 3 cột:
  1) "NHÂN VIÊN": Gồm 3 dòng trên mỗi ô:
     - Dòng 1 (chữ xanh dương): Họ và tên nhân viên (ví dụ: "Nguyễn Thị Diễm Mi", "Vũ Trọng Khiêm", "Đào Bá Linh").
     - Dòng 2 (chữ xám): "id: <mã nhân viên>" (ví dụ: "id: 44213", "id: 105851", "id: 26479").
     - Dòng 3 (chữ xám): "ST làm việc: <mã ST>" (ví dụ: "ST làm việc: 111"). KHÔNG lấy mã ST làm employeeId hay giờ công.
  2) "GIỜ CÔNG TẠI ST LÀM VIỆC": Số thập phân (ví dụ: 101.0, 99.9, 94.5, 86.0, 3.0). ĐÂY LÀ GIÁ TRỊ CẦN LẤY VÀO "workHours".
  3) "GIỜ CÔNG HỖ TRỢ ST KHÁC": Số thập phân (ví dụ: 0.0, 12.9, 10.0, 12.5, 9.5). TUYỆT ĐỐI KHÔNG lấy cột này và KHÔNG cộng dồn vào "workHours".

QUY TẮC TRÍCH XUẤT BẮT BUỘC:
1. BỎ QUA HOÀN TOÀN các chữ mờ watermark in chéo trên ảnh (ví dụ: "26479 Đào Bá Linh"), dòng "Tổng", thanh phân trang ("1-16 / Tổng 16 dòng"), và dòng "Đơn vị: giờ". Lưu ý không nhầm watermark với dữ liệu thật, nhưng vẫn phải trích xuất bình thường nếu nhân viên đó xuất hiện trong một dòng bảng chính thức có "id:" và cột số liệu rõ ràng.
2. XỬ LÝ DÒNG BỊ CẮT Ở MÉP TRÊN / MÉP DƯỚI KHI CUỘN MÀN HÌNH:
   - Nếu một dòng ở mép trên hoặc mép dưới bị cắt mất số ở cột "GIỜ CÔNG TẠI ST LÀM VIỆC" hoặc mất cả "id:" lẫn tên -> BỎ QUA DÒNG ĐÓ (hoặc trả về "workHours": null), tuyệt đối không tự điền 0.
   - Nếu dòng ở mép trên bị che mất tên nhưng vẫn đọc rõ ràng cả "id: <mã NV>" VÀ số ở cột "GIỜ CÔNG TẠI ST LÀM VIỆC" -> giữ nguyên "employeeId" và "workHours" tương ứng.
3. Với mỗi dòng hợp lệ:
   - employeeId: Chỉ lấy phần số sau chữ "id:" (ví dụ: "id: 265379" -> "265379"). Trả null nếu không thấy "id:".
   - fullName: Họ và tên đầy đủ ở dòng 1 cột "NHÂN VIÊN" (hoặc "" nếu phần tên bị cắt ở mép trên nhưng có "id:").
   - workHours: ĐÚNG giá trị ở cột "GIỜ CÔNG TẠI ST LÀM VIỆC" (giữ đúng dấu thập phân, ví dụ 94.5 -> 94.5, 101.0 -> 101.0).
4. THỜI GIAN CHỤP: Nếu thấy "Cập nhật lúc: HH:mm:ss DD/MM/YYYY" ở phía trên ảnh, trích xuất vào "screenshotTimestamp".

Trả về DUY NHẤT một khối JSON thuần:
{
  "screenshotTimestamp": string | null,
  "employees": [
    {
      "employeeId": string | null,
      "fullName": string,
      "workHours": number | null
    }
  ]
}
Chỉ trả về JSON thuần, không bọc markdown \`\`\`json.
`;
}

