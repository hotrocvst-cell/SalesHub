export type VoucherStatus = 'AVAILABLE' | 'CLAIMED' | 'USED' | 'EXPIRED';
export type VoucherUsageMode = 'SINGLE_USE' | 'REUSABLE';
export type VoucherDiscountType = 'FIXED_AMOUNT' | 'PERCENT';

export interface VoucherItem {
    id: string;
    store_name: string;                // ST sở hữu kho mã
    campaign_name: string;             // Tên chương trình (VD: "ICT", "Gia Dụng",...)
    program_code?: string;             // Mã định danh biến thể PMH (VD: "ICT100", "OPPO100")
    denomination: number;              // Mệnh giá (VNĐ); = 0 khi giảm theo %
    discount_type?: VoucherDiscountType; // FIXED_AMOUNT = tiền cố định; PERCENT = giảm theo %
    discount_percent?: number;         // Phần trăm giảm (VD: 10 = giảm 10%)
    code: string;                      // Mã voucher thực tế
    status: VoucherStatus;             // Trạng thái mã
    usage_mode?: VoucherUsageMode;     // SINGLE_USE = 1 lần/mã; REUSABLE = 1 mã lặp lại suốt chương trình
    is_reusable?: boolean;             // Flag tiện ích cho loại PMH dùng lặp
    is_fixed_quota?: boolean;          // true = SL cố định (hết là tự động kết thúc); false = chờ nạp thêm
    expires_at?: string;               // Thời hạn sử dụng (YYYY-MM-DD), mặc định ngày cuối tháng hiện tại
    created_at: string;
    created_by: string;                // Tên/Mã người nạp mã
    claimed_at?: string;               // Thời điểm cấp mã
    claimed_by_id?: string;            // Mã NV được cấp
    claimed_by_name?: string;          // Tên NV được cấp
    claimed_by_store?: string;         // ST của NV được cấp (khi lấy mã toàn cụm)
    order_id?: string;                 // Mã đơn hàng gắn kèm
    used_at?: string;                  // Thời điểm hoàn tất đơn
    note?: string;                     // Ghi chú / Lịch sử reset
    description?: string;              // Diễn giải / Điều kiện sử dụng voucher
}

export interface VoucherCampaignStatusConfig {
    id: string;                        // `${campaign_name}:::${program_code}:::${denomination}` hoặc `${campaign_name}:::${denomination}`
    campaign_name: string;
    program_code?: string;
    denomination?: number;
    is_ended: boolean;                 // true = Hết mã hoàn toàn / Kết thúc chương trình; false = Đang hoạt động / Còn nạp thêm
    is_hidden?: boolean;               // true = Ẩn chương trình (Lưu trữ); false = Đang hiển thị hoạt động
    updated_by?: string;
    updated_at?: string;
}

export interface DenominationStock {
    denomination: number;
    discount_percent?: number;         // Phần trăm giảm nếu PMH không có mệnh giá cố định
    program_code?: string;             // Mã định danh (VD: ICT100, OPPO100) để tách cùng mệnh giá khác điều kiện
    total: number;
    available: number;
    claimed: number;
    used: number;
    description?: string;              // Điều kiện sử dụng của mệnh giá
    is_ended?: boolean;                // Trạng thái: Hết mã hoàn toàn - Kết thúc chương trình
    is_hidden?: boolean;               // Trạng thái: Đã ẩn mệnh giá (lưu trữ)
    is_reusable?: boolean;             // Loại PMH chỉ dùng 1 mã lặp lại suốt chương trình
    is_fixed_quota?: boolean;          // SL cố định: hết mã tự động kết thúc
    is_auto_ended?: boolean;           // Tự động chuyển kết thúc do hết SL cố định
}

export interface VoucherCampaignSummary {
    campaign_name: string;
    total_available: number;
    total_vouchers: number;
    denominations: DenominationStock[];
    is_ended?: boolean;                // Toàn bộ chương trình đã kết thúc
    is_hidden?: boolean;               // Toàn bộ chương trình đã được ẩn (lưu trữ)
}

export interface VoucherStockForecast {
    campaign_name: string;
    program_code?: string;
    denomination: number;
    discount_percent?: number;         // Phần trăm giảm nếu PMH không có mệnh giá cố định
    description?: string;
    total: number;
    available: number;
    claimed: number;
    used: number;
    expired: number;
    avgDailyUsage: number;             // Trung bình sử dụng / ngày
    daysRemaining: number;             // Số ngày còn lại dự kiến
    alertLevel: 'OUT_OF_STOCK' | 'CRITICAL' | 'WARNING' | 'SAFE' | 'INACTIVE' | 'ENDED';
    alertMessage: string;
    is_ended?: boolean;                // Đã chốt kết thúc chương trình
    is_hidden?: boolean;               // Đã ẩn chương trình (lưu trữ kho)
    is_reusable?: boolean;             // Loại PMH chỉ dùng 1 mã lặp lại suốt chương trình
    is_fixed_quota?: boolean;          // SL cố định: hết mã tự động kết thúc
    is_auto_ended?: boolean;           // Tự động chuyển kết thúc do hết SL cố định
}

export interface VoucherClaimRequest {
    store_name: string;
    accessible_stores?: string[];      // Danh sách ST trong cụm được phân quyền
    campaign_name: string;
    program_code?: string;             // Mã định danh biến thể (VD: ICT100, OPPO100)
    denomination: number;
    order_id?: string;
    employee_id: string;
    employee_name: string;
}

export interface VoucherHoardingAlert {
    employee_id: string;
    employee_name: string;
    store_name: string;
    claimed_today_count: number;       // Số mã đã lấy trong ngày
    unspent_count: number;             // Số mã đã lấy nhưng chưa hoàn tất
    total_month: number;               // Tổng số mã đã lấy trong tháng
    total_claimed_month?: number;      // Alias cho total_month
    latest_order_ids: string[];        // Các đơn hàng gần nhất
    latest_claimed_at: string;
    risk_level: 'NORMAL' | 'WARNING' | 'CRITICAL';
    reasons: string[];
}

export interface VoucherFilterOptions {
    storeName?: string;
    status?: string;
    campaignName?: string;
    programCode?: string;
    denomination?: number;
    searchQuery?: string;
}

export type VoucherDistributionRule = 'FIFO' | 'FEFO' | 'LIFO';

export interface VoucherDistributionConfig {
    rule_type: VoucherDistributionRule;
    updated_by?: string;
    updated_at?: string;
    description?: string;
}
