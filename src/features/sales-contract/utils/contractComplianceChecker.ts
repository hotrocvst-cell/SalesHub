import mammoth from 'mammoth';
import ExcelJS from 'exceljs';
import type { ContractDocType, ContractMeta, PartyInfo } from '../types';
import { CONTRACT_DOC_OPTIONS } from '../types';
import { CONTRACT_COMPLIANCE_DEFAULT_ACCESS } from '../../../core/config/constants';
import { getEffectiveAccountTier } from '../../../core/lib/authService';
import type { CurrentUser } from '../../../shared/contexts/AuthContext';
import { formatVnd } from './contractHelpers';

export type ComplianceStatus = 'pass' | 'warn' | 'missing';
export type ComplianceCategory =
    | 'structure'
    | 'parties'
    | 'financial'
    | 'signature'
    | 'form_compare';

export interface ComplianceCheckItem {
    id: string;
    category: ComplianceCategory;
    label: string;
    status: ComplianceStatus;
    required: boolean;
    detail: string;
    snippet?: string;
    suggestion?: string;
}

export interface ExtractedContractFields {
    taxCodes: string[];
    bankAccounts: string[];
    contractNumber?: string;
    buyerCompanyName?: string;
}

export interface ComplianceReport {
    detectedDocType: ContractDocType;
    targetDocType: ContractDocType;
    docLabel: string;
    scorePercent: number;
    passedCount: number;
    warnCount: number;
    missingCount: number;
    items: ComplianceCheckItem[];
    extracted: ExtractedContractFields;
}

export interface CurrentFormSnapshot {
    meta: ContractMeta;
    seller: PartyInfo;
    buyer: PartyInfo;
    totalAfterVat: number;
}

export const COMPLIANCE_CATEGORY_LABELS: Record<ComplianceCategory, string> = {
    structure: 'Cấu trúc & Điều khoản bắt buộc',
    parties: 'Thông tin Bên A & Bên B',
    financial: 'Số liệu & Thanh toán',
    signature: 'Chữ ký & Chân trang chuẩn',
    form_compare: 'Đối chiếu với form Soạn thảo hiện tại'
};

/**
 * Kiểm tra quyền sử dụng công cụ Đối chiếu mẫu theo cấu hình triển khai
 * (ADMIN, user hạng VIP còn hiệu lực, hoặc mã NV trong CONTRACT_COMPLIANCE_DEFAULT_ACCESS.allowed_employee_ids).
 */
export function canAccessContractCompliance(user?: Partial<CurrentUser> | null): boolean {
    if (!user) return false;
    if (user.role && CONTRACT_COMPLIANCE_DEFAULT_ACCESS.allowed_roles.includes(user.role)) {
        return true;
    }
    const effectiveTier = getEffectiveAccountTier(user);
    if ((CONTRACT_COMPLIANCE_DEFAULT_ACCESS.allowed_tiers as readonly string[]).includes(effectiveTier)) {
        return true;
    }
    const empId = String(user.employee_id || '').trim();
    if (empId && (CONTRACT_COMPLIANCE_DEFAULT_ACCESS.allowed_employee_ids as readonly string[]).includes(empId)) {
        return true;
    }
    return false;
}

function normalizeForMatch(text: string): string {
    return (text || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
}

function compactDigits(text: string): string {
    return (text || '').replace(/[^0-9]/g, '');
}

function findSnippet(rawText: string, needle: string): string | undefined {
    const cleanRaw = rawText.replace(/\s+/g, ' ').trim();
    const normRaw = normalizeForMatch(cleanRaw);
    const normNeedle = normalizeForMatch(needle);
    const idx = normRaw.indexOf(normNeedle);
    if (idx === -1) return undefined;

    // Ước lượng vị trí tương ứng trên chuỗi gốc để hiển thị trích đoạn ngắn gọn
    const start = Math.max(0, idx - 18);
    const end = Math.min(cleanRaw.length, idx + needle.length + 52);
    const prefix = start > 0 ? '…' : '';
    const suffix = end < cleanRaw.length ? '…' : '';
    return `${prefix}${cleanRaw.slice(start, end).trim()}${suffix}`;
}

interface RuleDefinition {
    id: string;
    category: ComplianceCategory;
    label: string;
    required: boolean;
    /** Danh sách cụm từ: chỉ cần khớp ít nhất 1 cụm từ là Đạt */
    anyOf: string[];
    /** Nếu thiếu thì gợi ý sửa */
    suggestion: string;
    /** Đánh dấu cảnh báo thay vì lỗi thiếu nghiêm trọng khi không bắt buộc */
    warnWhenMissing?: boolean;
}

const DOC_RULES: Record<ContractDocType, RuleDefinition[]> = {
    contract: [
        {
            id: 'c_title',
            category: 'structure',
            label: 'Tiêu đề "HỢP ĐỒNG MUA BÁN"',
            required: true,
            anyOf: ['hop dong mua ban'],
            suggestion: 'Bổ sung tiêu đề "HỢP ĐỒNG MUA BÁN" ở đầu văn bản.'
        },
        {
            id: 'c_number',
            category: 'structure',
            label: 'Số hợp đồng (Số./No.:)',
            required: true,
            anyOf: ['so./no.', 'so:/no', 'kd-dmx/hdmb', 'so:'],
            suggestion: 'Ghi rõ số hợp đồng theo định dạng XX-YYYY/KD-DMX/HĐMB.'
        },
        {
            id: 'c_party_a',
            category: 'parties',
            label: 'Thông tin Bên Mua (Bên A)',
            required: true,
            anyOf: ['ben mua (ben a)', 'ben mua', 'ben a:'],
            suggestion: 'Thiếu khối thông tin Bên Mua (Bên A).'
        },
        {
            id: 'c_party_b',
            category: 'parties',
            label: 'Thông tin Bên Bán (Bên B)',
            required: true,
            anyOf: ['ben ban (ben b)', 'ben ban', 'ben b:'],
            suggestion: 'Thiếu khối thông tin Bên Bán (Bên B).'
        },
        {
            id: 'c_tax_code',
            category: 'parties',
            label: 'Mã số thuế các bên',
            required: true,
            anyOf: ['ma so thue', 'mst'],
            suggestion: 'Bổ sung Mã số thuế của Bên A và Bên B.'
        },
        {
            id: 'c_dieu1',
            category: 'structure',
            label: 'Điều 1: Đối tượng hợp đồng',
            required: true,
            anyOf: ['dieu 1: doi tuong hop dong', 'dieu 1'],
            suggestion: 'Bổ sung Điều 1 mô tả hàng hóa, số lượng, đơn giá.'
        },
        {
            id: 'c_vat_summary',
            category: 'financial',
            label: 'Tổng tiền chưa thuế, VAT & đã gồm VAT',
            required: true,
            anyOf: ['thue gia tri gia tang', 'da bao gom vat'],
            suggestion: 'Tách rõ Tổng tiền (chưa thuế), Thuế GTGT và Tổng tiền (đã bao gồm VAT).'
        },
        {
            id: 'c_words',
            category: 'financial',
            label: 'Tổng giá bằng chữ',
            required: true,
            anyOf: ['tong gia bang chu', 'bang chu:'],
            suggestion: 'Ghi rõ "Tổng giá bằng chữ" khớp với tổng tiền thanh toán.'
        },
        {
            id: 'c_dieu2',
            category: 'structure',
            label: 'Điều 2: Thời gian và địa điểm giao hàng',
            required: true,
            anyOf: ['dieu 2: thoi gian va dia diem giao hang', 'dieu 2'],
            suggestion: 'Bổ sung Điều 2 về thời gian và địa điểm giao hàng.'
        },
        {
            id: 'c_dieu3',
            category: 'financial',
            label: 'Điều 3: Thanh toán & STK ngân hàng',
            required: true,
            anyOf: ['dieu 3: thanh toan', 'dieu 3', 'chu tai khoan'],
            suggestion: 'Bổ sung Điều 3 ghi rõ hình thức thanh toán và tài khoản ngân hàng Bên B.'
        },
        {
            id: 'c_dieu4',
            category: 'structure',
            label: 'Điều 4: Bảo hành, đổi trả và hoàn tiền',
            required: true,
            anyOf: ['dieu 4: chinh sach bao hanh', 'dieu 4'],
            suggestion: 'Bổ sung Điều 4 về chính sách bảo hành, đổi trả.'
        },
        {
            id: 'c_dieu5',
            category: 'structure',
            label: 'Điều 5: Nghĩa vụ các bên',
            required: true,
            anyOf: ['dieu 5: nghia vu cac ben', 'dieu 5'],
            suggestion: 'Bổ sung Điều 5 quy định nghĩa vụ của Bên A và Bên B.'
        },
        {
            id: 'c_dieu6',
            category: 'structure',
            label: 'Điều 6: Thời hạn hợp đồng',
            required: true,
            anyOf: ['dieu 6: thoi han hop dong', 'dieu 6'],
            suggestion: 'Bổ sung Điều 6 về thời hạn thanh toán (10 ngày làm việc) và chấm dứt HĐ.'
        },
        {
            id: 'c_dieu7',
            category: 'structure',
            label: 'Điều 7: Cam kết chống tham nhũng',
            required: true,
            anyOf: ['dieu 7: cam ket chong tham nhung', 'chong tham nhung'],
            suggestion: 'Bổ sung Điều 7 về cam kết chống tham nhũng (bắt buộc theo mẫu Pháp chế).'
        },
        {
            id: 'c_dieu8',
            category: 'structure',
            label: 'Điều 8: Cam kết chung & số bản lập',
            required: true,
            anyOf: ['dieu 8: cam ket chung', 'dieu 8'],
            suggestion: 'Bổ sung Điều 8 về giải quyết tranh chấp và lập thành 02 bản.'
        },
        {
            id: 'c_sign',
            category: 'signature',
            label: 'Khối chữ ký Đại diện Bên A & Bên B',
            required: true,
            anyOf: ['dai dien ben a', 'dai dien ben b'],
            suggestion: 'Bổ sung đầy đủ khu vực ký tên cho Đại Diện Bên A và Bên B.'
        },
        {
            id: 'c_footer',
            category: 'signature',
            label: 'Mã biểu mẫu chuẩn "Pháp Chế_111124_DMX_VN"',
            required: false,
            warnWhenMissing: true,
            anyOf: ['phap che_111124_dmx_vn', 'phap che'],
            suggestion: 'File chưa có mã chân trang chuẩn "Pháp Chế_111124_DMX_VN".'
        }
    ],
    handover: [
        {
            id: 'h_nation',
            category: 'structure',
            label: 'Quốc hiệu & Tiêu ngữ',
            required: true,
            anyOf: ['cong hoa xa hoi chu nghia viet nam', 'doc lap'],
            suggestion: 'Bổ sung Quốc hiệu "Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam" và Tiêu ngữ.'
        },
        {
            id: 'h_title',
            category: 'structure',
            label: 'Tiêu đề "BIÊN BẢN BÀN GIAO VÀ NGHIỆM THU"',
            required: true,
            anyOf: ['bien ban ban giao va nghiem thu'],
            suggestion: 'Đảm bảo đúng tiêu đề Biên bản bàn giao và nghiệm thu.'
        },
        {
            id: 'h_parties',
            category: 'parties',
            label: 'Thông tin Bên Nhận & Bên Giao',
            required: true,
            anyOf: ['ben nhan', 'ben giao'],
            suggestion: 'Ghi đầy đủ tên đơn vị, trụ sở và MST của Bên Nhận & Bên Giao.'
        },
        {
            id: 'h_table',
            category: 'financial',
            label: 'Bảng mô tả hàng hóa & Số lượng',
            required: true,
            anyOf: ['mo ta hang hoa', 'so luong'],
            suggestion: 'Thiếu bảng danh mục hàng hóa và cột số lượng.'
        },
        {
            id: 'h_condition',
            category: 'structure',
            label: 'Xác nhận hàng mới 100% & lập 2 bản',
            required: true,
            anyOf: ['moi 100%', '2 ban'],
            suggestion: 'Bổ sung dòng xác nhận hàng mới 100% và số bản biên bản (02 bản).'
        },
        {
            id: 'h_sign',
            category: 'signature',
            label: 'Chữ ký Đại diện Bên Nhận & Bên Giao',
            required: true,
            anyOf: ['dai dien ben nhan', 'dai dien ben giao'],
            suggestion: 'Bổ sung chữ ký xác nhận của hai bên.'
        }
    ],
    acceptance: [
        {
            id: 'a_title',
            category: 'structure',
            label: 'Tiêu đề "BIÊN BẢN NGHIỆM THU, GIAO NHẬN HÀNG HÓA"',
            required: true,
            anyOf: ['bien ban nghiem thu, giao nhan hang hoa', 'bien ban nghiem thu'],
            suggestion: 'Kiểm tra lại tiêu đề BBNT giao nhận hàng hóa.'
        },
        {
            id: 'a_ref',
            category: 'structure',
            label: 'Căn cứ Hợp đồng số',
            required: true,
            anyOf: ['can cu hop dong so', 'can cu hop dong'],
            suggestion: 'Bổ sung số hợp đồng làm căn cứ nghiệm thu.'
        },
        {
            id: 'a_parties',
            category: 'parties',
            label: 'Thông tin Bên A & Bên B (địa chỉ, đại diện)',
            required: true,
            anyOf: ['ben a:', 'ben b:', 'dai dien la'],
            suggestion: 'Ghi đủ Bên A, Bên B, địa chỉ, người đại diện và chức vụ.'
        },
        {
            id: 'a_table',
            category: 'financial',
            label: 'Bảng hàng hóa & số lượng',
            required: true,
            anyOf: ['mo ta hang hoa', 'so luong'],
            suggestion: 'Bổ sung bảng kê hàng hóa và số lượng.'
        },
        {
            id: 'a_confirm',
            category: 'structure',
            label: 'Xác nhận giao nhận đủ & lập 2 bản',
            required: true,
            anyOf: ['giao nhan day du', '2 ban'],
            suggestion: 'Thiếu câu xác nhận đã giao nhận đầy đủ và số bản lập.'
        },
        {
            id: 'a_sign',
            category: 'signature',
            label: 'Chữ ký Đại diện Bên A & Bên B',
            required: true,
            anyOf: ['dai dien ben a', 'dai dien ben b'],
            suggestion: 'Bổ sung khu vực chữ ký Đại diện Bên A & Bên B.'
        },
        {
            id: 'a_footer',
            category: 'signature',
            label: 'Chân trang chuẩn hệ thống',
            required: false,
            warnWhenMissing: true,
            anyOf: ['thegioididong.com', 'dienmayxanh.com'],
            suggestion: 'Chưa thấy chân trang "Thegioididong.com và dienmayxanh.com".'
        }
    ],
    liquidation: [
        {
            id: 'l_title',
            category: 'structure',
            label: 'Tiêu đề "BIÊN BẢN THANH LÝ HỢP ĐỒNG"',
            required: true,
            anyOf: ['bien ban thanh ly hop dong'],
            suggestion: 'Đảm bảo đúng tiêu đề Biên bản thanh lý hợp đồng.'
        },
        {
            id: 'l_ref',
            category: 'structure',
            label: 'Căn cứ Hợp đồng & BB giao nhận',
            required: true,
            anyOf: ['can cu hop dong so', 'bien ban giao nhan'],
            suggestion: 'Ghi rõ căn cứ số Hợp đồng và ngày Biên bản giao nhận.'
        },
        {
            id: 'l_parties',
            category: 'parties',
            label: 'Thông tin Bên Mua & Bên Bán',
            required: true,
            anyOf: ['ben mua', 'ben ban'],
            suggestion: 'Bổ sung đầy đủ thông tin pháp lý Bên A và Bên B.'
        },
        {
            id: 'l_store',
            category: 'parties',
            label: 'Trường "Siêu thị bán hàng"',
            required: false,
            warnWhenMissing: true,
            anyOf: ['sieu thi ban hang'],
            suggestion: 'Mẫu BB Thanh lý chuẩn có dòng "Siêu thị bán hàng" của Bên B.'
        },
        {
            id: 'l_dieu1',
            category: 'structure',
            label: 'Điều 1: Nội dung giao dịch',
            required: true,
            anyOf: ['dieu 1', 'noi dung giao dich', 'nhan hoa don'],
            suggestion: 'Bổ sung Điều 1 xác nhận đủ hàng, chất lượng và đã nhận hóa đơn.'
        },
        {
            id: 'l_dieu2',
            category: 'financial',
            label: 'Điều 2: Tổng giá trị thanh lý & thanh toán',
            required: true,
            anyOf: ['dieu 2', 'gia tri thanh ly'],
            suggestion: 'Bổ sung Điều 2 ghi rõ Tổng giá trị thanh lý và thời gian thanh toán.'
        },
        {
            id: 'l_sign',
            category: 'signature',
            label: 'Chữ ký Đại diện Bên A & Bên B',
            required: true,
            anyOf: ['dai dien ben a', 'dai dien ben b'],
            suggestion: 'Thiếu chữ ký Đại diện Bên A và Bên B.'
        }
    ],
    payment_request: [
        {
            id: 'p_title',
            category: 'structure',
            label: 'Tiêu đề "GIẤY ĐỀ NGHỊ THANH TOÁN"',
            required: true,
            anyOf: ['giay de nghi thanh toan', 'de nghi thanh toan'],
            suggestion: 'Đảm bảo đúng tiêu đề Giấy đề nghị thanh toán.'
        },
        {
            id: 'p_to',
            category: 'parties',
            label: 'Thông tin Kính gửi & Địa chỉ Bên Mua',
            required: true,
            anyOf: ['kinh gui', 'dia chi'],
            suggestion: 'Ghi rõ tên công ty và địa chỉ người nhận ĐNTT.'
        },
        {
            id: 'p_table',
            category: 'financial',
            label: 'Bảng hàng hóa / số tiền đề nghị thanh toán',
            required: true,
            anyOf: ['ten hang hoa', 'so luong', 'thanh tien'],
            suggestion: 'Bổ sung bảng kê hàng hóa và tổng số tiền cần thanh toán.'
        },
        {
            id: 'p_bank',
            category: 'financial',
            label: 'Thông tin chuyển khoản (Chủ TK, STK, Ngân hàng)',
            required: true,
            anyOf: ['so tai khoan', 'ngan hang', 'chu tai khoan'],
            suggestion: 'Bổ sung đầy đủ Chủ tài khoản, Số tài khoản và Ngân hàng thụ hưởng.'
        },
        {
            id: 'p_method',
            category: 'structure',
            label: 'Hình thức thanh toán',
            required: false,
            warnWhenMissing: true,
            anyOf: ['hinh thuc thanh toan', 'chuyen khoan'],
            suggestion: 'Nên ghi rõ hình thức thanh toán trước khi nhận hàng.'
        },
        {
            id: 'p_sign',
            category: 'signature',
            label: 'Chữ ký Đại diện Công ty',
            required: true,
            anyOf: ['dai dien cong ty', 'dai dien'],
            suggestion: 'Bổ sung khu vực ký tên Đại diện Công ty.'
        }
    ],
    quotation: [
        {
            id: 'q_title',
            category: 'structure',
            label: 'Tiêu đề "BẢNG BÁO GIÁ"',
            required: true,
            anyOf: ['bang bao gia', 'bao gia'],
            suggestion: 'Đảm bảo đúng tiêu đề Bảng báo giá.'
        },
        {
            id: 'q_valid',
            category: 'structure',
            label: 'Ngày báo giá & Hiệu lực báo giá',
            required: true,
            anyOf: ['ngay bao gia', 'hieu luc den', 'hieu luc'],
            suggestion: 'Bổ sung Ngày báo giá và thời hạn hiệu lực.'
        },
        {
            id: 'q_seller_tax',
            category: 'parties',
            label: 'Thông tin Bên Bán (Địa chỉ, MST, SĐT)',
            required: true,
            anyOf: ['ma so thue', 'mst'],
            suggestion: 'Bổ sung MST, địa chỉ và số điện thoại Bên Bán.'
        },
        {
            id: 'q_buyer',
            category: 'parties',
            label: 'Thông tin khách hàng (Kính gởi Quý khách)',
            required: true,
            anyOf: ['kinh goi', 'kinh gui', 'ten cong ty'],
            suggestion: 'Bổ sung phần thông tin khách hàng nhận báo giá.'
        },
        {
            id: 'q_table',
            category: 'financial',
            label: 'Bảng sản phẩm & Tổng cộng (VNĐ)',
            required: true,
            anyOf: ['tong cong', 'thanh tien', 'san pham'],
            suggestion: 'Thiếu bảng sản phẩm báo giá hoặc dòng Tổng cộng.'
        },
        {
            id: 'q_terms',
            category: 'structure',
            label: 'Các điều khoản lưu ý (bao gồm VAT)',
            required: true,
            anyOf: ['dieu khoan luu y', 'bao gom vat', 'da bao gom vat'],
            suggestion: 'Bổ sung mục Các điều khoản lưu ý và xác nhận giá đã gồm VAT.'
        },
        {
            id: 'q_contact',
            category: 'signature',
            label: 'Thông tin liên hệ / Chuyển khoản',
            required: false,
            warnWhenMissing: true,
            anyOf: ['thong tin chuyen khoan', 'lien he'],
            suggestion: 'Nên bổ sung người liên hệ, SĐT và thông tin chuyển khoản.'
        }
    ]
};

export function detectDocumentType(rawText: string): ContractDocType {
    const norm = normalizeForMatch(rawText);
    if (norm.includes('bien ban thanh ly')) return 'liquidation';
    if (norm.includes('bien ban nghiem thu, giao nhan') || norm.includes('can cu hop dong so')) return 'acceptance';
    if (norm.includes('bien ban ban giao va nghiem thu')) return 'handover';
    if (norm.includes('giay de nghi thanh toan')) return 'payment_request';
    if (norm.includes('bang bao gia')) return 'quotation';
    if (norm.includes('hop dong mua ban')) return 'contract';
    return 'contract';
}

export function extractBasicFieldsFromText(rawText: string): ExtractedContractFields {
    const taxMatches = rawText.match(/\b\d{10}(?:-\d{3})?\b/g) || [];
    const taxCodes = Array.from(new Set(taxMatches));

    const bankMatches = rawText.match(/(?:số\s*tài\s*khoản|stk|so\s*tai\s*khoan)[\s:.\-]*([0-9\s]{6,22})/gi) || [];
    const bankAccounts = Array.from(
        new Set(
            bankMatches
                .map(m => compactDigits(m))
                .filter(d => d.length >= 6 && d.length <= 20)
        )
    );

    const numMatch = rawText.match(/(?:Số\.?\/?No\.?:?|Số:)\s*([0-9]{1,5})/i);
    const contractNumber = numMatch?.[1]?.trim();

    const buyerMatch = rawText.match(/BÊN\s*MUA\s*\(BÊN\s*A\)\s*:\s*([^\n\r]+)/i);
    const buyerCompanyName = buyerMatch?.[1]?.trim();

    return { taxCodes, bankAccounts, contractNumber, buyerCompanyName };
}

export function checkContractCompliance(
    rawText: string,
    selectedDocType: ContractDocType | 'auto',
    formSnapshot?: CurrentFormSnapshot | null
): ComplianceReport {
    const detectedDocType = detectDocumentType(rawText);
    const targetDocType = selectedDocType === 'auto' ? detectedDocType : selectedDocType;
    const normText = normalizeForMatch(rawText);
    const digitsText = compactDigits(rawText);
    const extracted = extractBasicFieldsFromText(rawText);
    const docOption = CONTRACT_DOC_OPTIONS.find(d => d.id === targetDocType);

    const rules = DOC_RULES[targetDocType] || DOC_RULES.contract;
    const items: ComplianceCheckItem[] = rules.map(rule => {
        const matchedPhrase = rule.anyOf.find(phrase => normText.includes(normalizeForMatch(phrase)));
        if (matchedPhrase) {
            return {
                id: rule.id,
                category: rule.category,
                label: rule.label,
                status: 'pass',
                required: rule.required,
                detail: 'Đã tìm thấy nội dung tương ứng trong file.',
                snippet: findSnippet(rawText, matchedPhrase)
            };
        }
        return {
            id: rule.id,
            category: rule.category,
            label: rule.label,
            status: rule.warnWhenMissing || !rule.required ? 'warn' : 'missing',
            required: rule.required,
            detail: rule.warnWhenMissing ? 'Không thấy mục khuyến nghị.' : 'Chưa thấy mục bắt buộc trong file.',
            suggestion: rule.suggestion
        };
    });

    // Đối chiếu chéo với dữ liệu form hiện tại (nếu người dùng bật)
    if (formSnapshot) {
        const { meta, seller, buyer, totalAfterVat } = formSnapshot;

        if (seller.taxCode.trim()) {
            const cleanMst = seller.taxCode.trim().toLowerCase();
            const found = normText.includes(cleanMst) || digitsText.includes(compactDigits(cleanMst));
            items.push({
                id: 'cmp_seller_tax',
                category: 'form_compare',
                label: `MST Bên Bán (${seller.taxCode.trim()})`,
                status: found ? 'pass' : 'warn',
                required: false,
                detail: found ? 'Khớp với MST Bên Bán trên form.' : 'Không khớp hoặc chưa thấy MST Bên Bán trên form.',
                suggestion: found ? undefined : `Kiểm tra lại MST Bên Bán: ${seller.taxCode.trim()}.`
            });
        }

        if (seller.bankAccount.trim()) {
            const cleanStk = compactDigits(seller.bankAccount);
            const found = cleanStk.length >= 6 && digitsText.includes(cleanStk);
            items.push({
                id: 'cmp_seller_stk',
                category: 'form_compare',
                label: `STK Bên Bán (${seller.bankAccount.trim()})`,
                status: found ? 'pass' : 'warn',
                required: false,
                detail: found ? 'Khớp với STK Bên Bán trên form.' : 'Không thấy STK Bên Bán trùng khớp với form.',
                suggestion: found ? undefined : `Kiểm tra kỹ STK nhận tiền: ${seller.bankAccount.trim()}.`
            });
        }

        if (buyer.taxCode.trim()) {
            const cleanBuyerMst = buyer.taxCode.trim().toLowerCase();
            const found = normText.includes(cleanBuyerMst) || digitsText.includes(compactDigits(cleanBuyerMst));
            items.push({
                id: 'cmp_buyer_tax',
                category: 'form_compare',
                label: `MST Bên Mua (${buyer.taxCode.trim()})`,
                status: found ? 'pass' : 'warn',
                required: false,
                detail: found ? 'Khớp với MST Bên Mua trên form.' : 'Chưa thấy MST Bên Mua trùng khớp với form.',
                suggestion: found ? undefined : `Đối chiếu lại MST Bên Mua: ${buyer.taxCode.trim()}.`
            });
        }

        if (meta.contractNumber.trim() && targetDocType !== 'quotation') {
            const cleanNum = meta.contractNumber.trim().toLowerCase();
            const found = normText.includes(cleanNum);
            items.push({
                id: 'cmp_contract_num',
                category: 'form_compare',
                label: `Số hợp đồng (${meta.contractNumber.trim()})`,
                status: found ? 'pass' : 'warn',
                required: false,
                detail: found ? 'Khớp với Số HĐ trên form.' : 'Chưa thấy Số HĐ trùng với form đang mở.',
                suggestion: found ? undefined : `Kiểm tra lại Số HĐ: ${meta.contractNumber.trim()}.`
            });
        }

        if (totalAfterVat > 0) {
            const targetDigits = String(Math.round(totalAfterVat));
            const found = digitsText.includes(targetDigits);
            items.push({
                id: 'cmp_total',
                category: 'form_compare',
                label: `Tổng tiền (${formatVnd(totalAfterVat)} đ)`,
                status: found ? 'pass' : 'warn',
                required: false,
                detail: found ? 'Khớp tổng tiền sau VAT trên form.' : 'Chưa thấy tổng tiền trùng khớp với form.',
                suggestion: found ? undefined : `Rà soát lại tổng tiền: ${formatVnd(totalAfterVat)} đ.`
            });
        }
    }

    const passedCount = items.filter(i => i.status === 'pass').length;
    const warnCount = items.filter(i => i.status === 'warn').length;
    const missingCount = items.filter(i => i.status === 'missing').length;
    const totalWeight = items.reduce((sum, it) => sum + (it.required ? 2 : 1), 0);
    const earnedWeight = items.reduce((sum, it) => {
        if (it.status === 'pass') return sum + (it.required ? 2 : 1);
        if (it.status === 'warn') return sum + (it.required ? 0.5 : 0.5);
        return sum;
    }, 0);
    const scorePercent = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

    return {
        detectedDocType,
        targetDocType,
        docLabel: docOption?.label || targetDocType,
        scorePercent,
        passedCount,
        warnCount,
        missingCount,
        items,
        extracted
    };
}

/**
 * Đọc nội dung văn bản từ file người dùng gửi (.docx, .xlsx, .txt) hoàn toàn ở trình duyệt.
 */
export async function extractTextFromUploadedFile(file: File): Promise<{ text: string; error?: string }> {
    const lowerName = file.name.toLowerCase();

    try {
        if (lowerName.endsWith('.docx')) {
            const arrayBuffer = await file.arrayBuffer();
            const result = await mammoth.extractRawText({ arrayBuffer });
            const text = (result.value || '').trim();
            if (!text) return { text: '', error: 'File .docx không có nội dung văn bản để kiểm tra.' };
            return { text };
        }

        if (lowerName.endsWith('.xlsx')) {
            const arrayBuffer = await file.arrayBuffer();
            const workbook = new ExcelJS.Workbook();
            await workbook.xlsx.load(arrayBuffer);
            const lines: string[] = [];
            workbook.eachSheet(sheet => {
                lines.push(`[Trang: ${sheet.name}]`);
                sheet.eachRow(row => {
                    const cells = (row.values as unknown[])
                        .slice(1)
                        .map(val => {
                            if (val === null || val === undefined) return '';
                            if (typeof val === 'object' && 'text' in (val as Record<string, unknown>)) {
                                return String((val as { text?: unknown }).text || '');
                            }
                            if (typeof val === 'object' && 'result' in (val as Record<string, unknown>)) {
                                return String((val as { result?: unknown }).result || '');
                            }
                            return String(val);
                        })
                        .map(s => s.trim())
                        .filter(Boolean);
                    if (cells.length > 0) lines.push(cells.join(' | '));
                });
            });
            const text = lines.join('\n').trim();
            if (!text) return { text: '', error: 'File .xlsx không có dữ liệu văn bản để kiểm tra.' };
            return { text };
        }

        if (lowerName.endsWith('.txt') || lowerName.endsWith('.md') || lowerName.endsWith('.csv')) {
            const text = (await file.text()).trim();
            if (!text) return { text: '', error: 'File văn bản đang trống.' };
            return { text };
        }

        if (lowerName.endsWith('.pdf')) {
            return {
                text: '',
                error: 'Trình duyệt hiện chưa hỗ trợ trích xuất tự động từ file .pdf. Vui lòng mở PDF, copy toàn bộ chữ và dán vào ô "Dán nội dung văn bản" bên dưới.'
            };
        }

        if (lowerName.endsWith('.doc')) {
            return {
                text: '',
                error: 'Định dạng .doc cũ chưa được hỗ trợ trực tiếp. Vui lòng lưu thành .docx rồi tải lên lại, hoặc copy văn bản dán vào ô bên dưới.'
            };
        }

        return {
            text: '',
            error: 'Định dạng file chưa hỗ trợ. Vui lòng chọn file .docx, .xlsx, .txt hoặc dán nội dung trực tiếp.'
        };
    } catch (err) {
        return {
            text: '',
            error: err instanceof Error ? `Không đọc được file: ${err.message}` : 'Không đọc được file tải lên.'
        };
    }
}
