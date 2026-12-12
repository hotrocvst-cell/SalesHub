export interface ClusterStoreRow {
    id?: string;
    storeName: string;
    shortName: string;
    orderIndex: number;

    // === BẢNG 1: DỮ LIỆU CHUẨN CỦA HỆ THỐNG ===
    revenueQd: number;               // Lũy kế DTQĐ
    baseTarget: number;              // Target (Target chuẩn DTQĐ hệ thống)
    pctHtStandard: number;           // %HT chuẩn
    targetRemainingStandard: number; // Target còn lại
    forecastRevenueQd: number;       // DTQĐ Dự kiến
    pctDkhtStandard: number;         // %DKHT chuẩn
    targetDailyRemainingStandard: number; // Target chuẩn mỗi ngày còn lại (tr/ngày)
    installmentRate: number;         // % Trả góp
    hasInstallmentRate?: boolean;    // Cờ đánh dấu có % trả góp hay không

    // === BẢNG 2: MỤC TIÊU VƯỢT TRỘI ===
    targetRate: number;              // % vượt trội (nhịp 100, 105, 110, 115, 120...)
    targetOver: number;              // Target vượt trội (baseTarget * targetRate / 100)
    pctHtOver: number;               // %HT vượt trội
    targetRemainingOver: number;     // Target còn lại vượt trội
    pctDkhtOver: number;             // %DKHT vượt trội
    targetDailyRemainingOver: number;// Target mỗi ngày còn lại

    // === BẢNG 3: TARGET SSG ===
    ssgBaseTarget?: number;           // Target DTQĐ SSG base
    ssgTargetRate?: number;           // % target SSG cần thực hiện (mặc định 130%)
    ssgTarget?: number;               // Target SSG = ssgBaseTarget * ssgTargetRate / 100
    pctHtSsg?: number;                // %HT Target SSG
    targetRemainingSsg?: number;      // Target SSG còn lại
    pctDkhtSsg?: number;              // %DKHT Target SSG
    targetDailyRemainingSsg?: number; // Target SSG mỗi ngày còn lại (tr/ngày)

    // Khối TB 3 Tháng & phụ trợ
    avg3Months: number;              // TB 3 THÁNG
    pctGrowth: number;               // % TT (Tăng trưởng so với TB 3 tháng)

    // Metadata ngày
    reportDate?: string;
    passedDays: number;
    totalDays: number;
    remainingDays: number;
}

export interface ClusterSummaryData {
    // Bảng 1
    totalRevenueQd: number;
    totalBaseTarget: number;
    avgPctHtStandard: number;
    totalTargetRemainingStandard: number;
    totalForecastRevenueQd: number;
    avgPctDkhtStandard: number;
    totalTargetDailyRemainingStandard: number;
    avgInstallmentRate: number;
    hasInstallmentRate?: boolean;
    installmentStoresCount: number;

    // Bảng 2
    avgTargetRate: number;
    totalTargetOver: number;
    avgPctHtOver: number;
    totalTargetRemainingOver: number;
    avgPctDkhtOver: number;
    totalTargetDailyRemainingOver: number;

    // Bảng 3: Target SSG
    totalSsgBaseTarget?: number;
    avgSsgTargetRate?: number;
    totalSsgTarget?: number;
    avgPctHtSsg?: number;
    totalTargetRemainingSsg?: number;
    avgPctDkhtSsg?: number;
    totalTargetDailyRemainingSsg?: number;

    // Khác
    totalAvg3Months: number;
    avgPctGrowth: number;
    storesCount: number;
}

export interface ClusterTargetConfigItem {
    storeName: string;
    month: number;
    year: number;
    baseTarget?: number;
    targetRate?: number;        // % Target riêng lẻ (100, 105, 110...)
    targetOver?: number;
    avg3Months?: number;
    revenueQdMultiplier?: number;
    ssgBaseTarget?: number;     // Target DTQĐ SSG base
    ssgTargetRate?: number;     // % target SSG cần thực hiện (mặc định 130%)
}

export interface ClusterAssessmentData {
    month: number;
    year: number;
    comment: string;
    highlights?: string[];
    actionItems?: string[];
    updatedAt?: string;
    updatedBy?: string;
}
