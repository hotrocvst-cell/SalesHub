export type SsgRankTier = 'Top' | 'Bottom' | null;

export interface SsgHealthSnapshot {
    id?: string;
    store_key: string;
    store_name: string;
    report_date: string; // YYYY-MM-DD

    // Nhãn kỳ động trích xuất từ tin nhắn
    month_label: string;       // VD: 'T12'
    year_current: number;      // VD: 2026
    year_prev: number;         // VD: 2025
    rolling_3m_label: string;  // VD: '3T 10-11-12'
    quarter_label: string;     // VD: 'QUÝ 4 (T10 + T11 + T12)'

    // DTQĐ & SSG Tháng hiện tại (đơn vị: triệu đồng)
    lk_dtqd_current: number | null;
    lk_dtqd_prev: number | null;
    diff_dtqd_month: number | null;
    ssg_dtqd_month: number | null;
    rank_ssg_month: number | null;
    tier_ssg_month: SsgRankTier;

    // 3 Tháng gần nhất & Cảnh báo Bottom 3T
    diff_dtqd_3m: number | null;
    ssg_dtqd_3m: number | null;
    rank_ssg_3m: number | null;
    tier_ssg_3m: SsgRankTier;
    bottom_3m_threshold: number | null;
    warning_text: string | null;

    // Quý hiện tại
    diff_dtqd_quarter: number | null;
    ssg_dtqd_quarter: number | null;
    rank_ssg_quarter: number | null;
    tier_ssg_quarter: SsgRankTier;

    // Năm
    ssg_dtqd_year: number | null;
    rank_ssg_year: number | null;
    tier_ssg_year: SsgRankTier;

    // Hiệu quả QĐ (HQQĐ)
    hqqd_month: number | null;
    rank_hqqd_month: number | null;
    tier_hqqd_month: SsgRankTier;
    hqqd_year: number | null;
    rank_hqqd_year: number | null;
    tier_hqqd_year: SsgRankTier;

    // Tỷ trọng trả chậm
    installment_ratio_month: number | null;
    installment_ratio_year: number | null;

    // Meta
    raw_message?: string | null;
    updated_by?: string | null;
    created_at?: string;
    updated_at?: string;
    _isLocalOnly?: boolean;
}

export interface SsgParseResult {
    data: Partial<SsgHealthSnapshot>;
    parsedFieldsCount: number;
    totalExpectedFields: number;
    missingFields: string[];
    warnings: string[];
    isValid: boolean;
}

export type SsgSafetyStatus = 'safe' | 'watch' | 'danger' | 'neutral';

export interface SsgHealthInsights {
    safetyStatus: SsgSafetyStatus;
    safetyLabel: string;
    safetyMargin3m: number | null; // ssg_dtqd_3m - bottom_3m_threshold (điểm %)
    monthVsYearSsgDelta: number | null;
    monthVs3mSsgDelta: number | null;
    installmentDelta: number | null;
    overallHealthLabel: 'Khỏe mạnh' | 'Ổn định' | 'Cần theo dõi' | 'Rủi ro cao';
    overallHealthTone: 'emerald' | 'blue' | 'amber' | 'rose';
    highlights: string[];
    topCount: number;
    bottomCount: number;
    totalRankedMetrics: number;
}

export interface SsgDeltaComparison {
    ssg_dtqd_month: number | null;
    rank_ssg_month: number | null;
    ssg_dtqd_3m: number | null;
    rank_ssg_3m: number | null;
    ssg_dtqd_year: number | null;
    rank_ssg_year: number | null;
    hqqd_month: number | null;
    rank_hqqd_month: number | null;
    hqqd_year: number | null;
    rank_hqqd_year: number | null;
    installment_ratio_month: number | null;
    installment_ratio_year: number | null;
    lk_dtqd_current: number | null;
}

export interface SsgCloudState {
    storageType: 'cloud' | 'local' | 'hybrid';
    syncStatus: 'synced' | 'unsynced' | 'syncing' | 'error';
    tableReady: boolean;
    unsyncedCount: number;
    errorMessage?: string | null;
}
