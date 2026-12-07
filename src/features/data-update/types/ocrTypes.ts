export type OcrEngineType = 'GEMINI_FLASH';

export type EmulationUploadMode = 'CLUSTER' | 'SINGLE_STORE';

export interface SingleStoreEmulationEntry {
    storeName: string;
    files: File[];
}

export interface EmulationOcrItem {
    programName: string;
    unit: 'DOANH THU' | 'SỐ LƯỢNG' | string;
    actual: number;
    target: number;
    completionRate?: number;
    forecastRate?: number;
    targetType?: 'DAILY' | 'MONTHLY';
    isRealtime?: boolean;
}

export interface StoreMobileEmulationCardItem {
    programName: string;
    unit: 'DT' | 'SL' | string;
    actual: number;
    target: number;
    completionRate: number;
    forecastRate?: number;
    forecastValue?: number;
}

export interface StoreReportingData {
    storeCode?: string;
    storeRawName: string;
    storeShortName: string;

    // 1. Doanh thu quy đổi (Ảnh 1 - Doanh thu hợp nhất)
    revenueQd: number;          // Doanh thu QĐ (triệu đồng)
    installmentQd: number;      // DT Trả góp QĐ (triệu đồng)
    directQd?: number;          // DT Trả thẳng QĐ (triệu đồng)
    returnQd?: number;          // DT Nhập trả QĐ (triệu đồng)
    loanQd?: number;            // DT QĐ Khoản vay (triệu đồng)
    forecastRevenue?: number;   // DT Dự kiến (triệu đồng)
    targetQd: number;           // Target (triệu đồng)
    avg3Months: number;         // TB 3 Tháng (triệu đồng)
    pctGrowth?: number;         // % TT Doanh thu (%)
    tlpvtc?: number;            // TLPVTC (%)
    pctDk?: number;             // % HT Dự kiến (%)
    pctTarget?: number;         // % HT Target (%)
    ssg?: number;               // % Doanh thu SSG tăng/giảm (%)
    ssgSamePeriodRevenue?: number; // Doanh thu SSG cùng kỳ (triệu đồng)
    ssgDiff?: number;           // So sánh Doanh thu SSG tăng/giảm (triệu đồng)
    manualActualRevenue?: number; // DT Thực nhập thủ công (nếu user muốn ghi đè thay vì suy từ %TG)
    actualRevenue?: number;     // Doanh thu thực (từ nhập thủ công hoặc suy diễn từ % Trả chậm & DT Trả chậm QĐ hệ số 130%)
    qdEfficiencyPct?: number;   // % Hiệu quả QĐ = ((DTQĐ - DT Thực) / DT Thực) * 100
    quantityQd?: number;
    completionRateQd?: number;
    forecastRateQd?: number;

    // 2. Tỷ trọng trả góp (Ảnh 2 - Báo cáo trả chậm)
    installmentRate: number;    // % Tỷ trọng trả góp (%)

    // 3. Thi đua lũy kế (Tên chương trình -> Chi tiết)
    emulations: Record<string, EmulationOcrItem>;
}

export interface OcrExtractionResult {
    success: boolean;
    reportDate?: string;
    reportTime?: string;
    isRealtime?: boolean;
    emulationTargetType?: 'DAILY' | 'MONTHLY';
    stores: StoreReportingData[];
    errors?: string[];
    rawLogs?: string;
}

