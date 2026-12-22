import type { UserRole } from '../../shared/contexts/AuthContext';

// Danh sách ST được cấp quyền vận hành hệ thống (ưu tiên tên mới, giữ tên cũ để tương thích ngược)
export const ALLOWED_STORES = [
    'TGD_HCM_TTN - 290 Trương Công Định',
    'AAR_HCM_TTN - 290 Trương Công Định',
    'TGD_BRV_VTA - 290 Trương Công Định',
    'AAR_BRV_VTA - 290 Trương Công Định'
];

/**
 * Danh sách định danh ST thuộc Cụm 290 Trương Công Định (bao gồm TGD và Topzone / AAR)
 * Dùng cho cấu hình phân quyền các trang / tính năng mới (thử nghiệm / pilot)
 * Bao gồm cả tên mới (HCM_TTN) và tên cũ (BRV_VTA) để tương thích ngược dữ liệu/tài khoản
 */
export const CLUSTER_290_TCD_STORES: string[] = [
    '111 - TGD_HCM_TTN - 290 Trương Công Định',
    '10335 - AAR_HCM_TTN - 290 Trương Công Định',
    'TGD_HCM_TTN - 290 Trương Công Định',
    'AAR_HCM_TTN - 290 Trương Công Định',
    '111 - TGD_BRV_VTA - 290 Trương Công Định',
    '10335 - AAR_BRV_VTA - 290 Trương Công Định',
    'TGD_BRV_VTA - 290 Trương Công Định',
    'AAR_BRV_VTA - 290 Trương Công Định'
];

/**
 * Danh sách vai trò mặc định cho các trang / tính năng mới trong giai đoạn thử nghiệm (Pilot)
 * Bên cạnh mở quyền cho ADMIN, đồng thời mở thêm cho user TC (Trưởng ca) của Cụm 290 Trương Công Định
 */
export const DEFAULT_PILOT_ROLES: UserRole[] = ['ADMIN', 'TRUONG_CA'];

/**
 * Cấu hình triển khai phân quyền mặc định cho công cụ Đối chiếu mẫu (Check ngược file)
 * trong trang Hợp đồng mua bán (/hop-dong-mua-ban):
 * Mặc định cấp quyền cho ADMIN, tài khoản hạng VIP (còn hiệu lực), và mã NV 26479.
 */
export const CONTRACT_COMPLIANCE_DEFAULT_ACCESS = {
    allowed_roles: ['ADMIN'] as UserRole[],
    allowed_tiers: ['VIP'] as const,
    allowed_employee_ids: ['26479'] as const
};

/**
 * Cấu hình triển khai phân quyền mặc định cho tính năng Xuất file DOCX
 * trong trang Hợp đồng mua bán (/hop-dong-mua-ban):
 * Mặc định mở cho ADMIN và tài khoản hạng VIP (còn hiệu lực).
 */
export const CONTRACT_DOCX_EXPORT_ACCESS = {
    allowed_roles: ['ADMIN'] as UserRole[],
    allowed_tiers: ['VIP'] as const
};

// Cấu hình nhận diện từ khóa thi đua ngành hàng
export const CAMPAIGN_CONFIG = [
    { key: /Bảo hiểm tổng|BẢO_HIỂM_TỔNG/i, label: 'BẢO_HIỂM_TỔNG', score: 1 },
    { key: /Bảo hiểm Thợ ĐMX|BẢO_HIỂM_ĐMX|BẢO HIỂM ĐMX|BẢO HIỂM DMX|THỢ ĐMX/i, label: 'BẢO_HIỂM_ĐMX', score: 1 },
    { key: /^BẢO_HIỂM$|^Bảo hiểm$|Bảo hiểm(?!.*(ĐMX|DMX|thợ|tho|tổng|tong))/i, label: 'BẢO_HIỂM', score: 1 },
    { key: /SIM MOBIFONE\/VINAPHONE\/SIM DMX|SIM_MOBI_VINA_ĐMX|SIM MOBI VINA DMX/i, label: 'SIM_MOBI_VINA_ĐMX', score: 1 },
    { key: /Sim Vinaphone & Sim ĐMX|SIM_VINA_ĐMX|SIM VINA DMX/i, label: 'SIM_VINA_ĐMX', score: 1 },
    { key: /Sim Tổng|SIM_TỔNG/i, label: 'SIM_TỔNG', score: 1 },
    { key: /OTT MANGO\+, ICALLME|MANGO_iCALLME/i, label: 'MANGO_iCALLME', score: 1 },
    { key: /^VAS$|VAS/i, label: 'VAS', score: 1 },
    { key: /ĐIỆN THOẠI & TABLET ANDROID|DIEN THOAI & TABLET ANDROID|ĐT & TABLET ANDROID|DT & TABLET ANDROID|ICT_ANDROID|ICT ANDROID/i, label: 'ICT_ANDROID', score: 1 },
    { key: /^TABLET_ANDROID$|^TABLET ANDROID$|TABLET ANDROID(?!.*(ĐIỆN THOẠI|DIEN THOAI|ICT|ĐT|DT))/i, label: 'TABLET_ANDROID', score: 1 },
    { key: /Điện thoại realme/i, label: 'REALME', score: 1 },
    { key: /Điện thoại Vivo/i, label: 'VIVO', score: 1 },
    { key: /Điện thoại Flagship Samsung Galaxy S/i, label: 'GALAXY_S.Z', score: 1 },
    { key: /TRẢ CHẬM FECREDIT, SHINHAN, SAMSUNG FINANCE\+/i, label: 'FE_SH_SSF', score: 1 },
    { key: /TRẢ CHẬM HOMECREDIT/i, label: 'HOMECREDIT', score: 1 },
    { key: /Vay tiền mặt/i, label: 'VTM_CAKE_FE', score: 1 },
    { key: /Ví trả sau/i, label: 'VÍ_TRẢ_SAU', score: 1 },
    { key: /Camera/i, label: 'CAMERA', score: 1 },
    { key: /Cáp - Sạc/i, label: 'CÁP_SẠC', score: 1 },
    { key: /Đồng hồ/i, label: 'ĐỒNG_HỒ', score: 1 },
    { key: /Phụ kiện IT và nhóm khác/i, label: 'PK_IT_KHÁC', score: 1 },
    { key: /PHỤ KIỆN CÔNG NGHỆ/i, label: 'PK_CÔNG_NGHỆ', score: 1 },
    { key: /SẠC DỰ PHÒNG/i, label: 'PIN_SDP', score: 1 },
    { key: /TAI NGHE/i, label: 'TAI_NGHE', score: 1 },
    { key: /QUẠT GIÓ/i, label: 'QUẠT_GIÓ', score: 1 },
    { key: /Laptop \(trừ Apple\)/i, label: 'LAPTOP', score: 1 },
    { key: /Laptop/i, label: 'LAPTOP', score: 1 },
    { key: /NẠP RÚT TIỀN TÀI KHOẢN NGÂN HÀNG/i, label: 'NẠP_RÚT', score: 1 },
    { key: /MỞ THẺ TÍN DỤNG TPBANK EVO VÀ VPBANK MWG/i, label: 'THẺ_TP_VPBANK', score: 1 },
    { key: /T09 - T10 IPHONE 18 series, iPhone Duo/i, label: 'iPHONE_2026', score: 1 },
    { key: /MOTOROLA/i, label: 'MOTOROLA', score: 1 }
];
