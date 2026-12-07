import type { StoreReportingData } from '../types/ocrTypes';

export interface DerivedRevenueMetrics {
    installmentReal: number;     // DT Trả chậm Thực = DT Thực × (% Tỷ trọng trả chậm / 100)
    actualRevenue: number;       // DT Thực (nhập thủ công hoặc trích xuất từ ảnh Báo cáo BI dòng TỔNG)
    qdEfficiencyPct: number;     // % Hiệu quả QĐ = ((DTQĐ - DT Thực) / DT Thực) * 100
    ssgSamePeriodRevenue: number;// Doanh thu SSG cùng kỳ
    ssgDiff: number | null;      // So sánh Doanh thu SSG tăng/giảm = DTQĐ - DT SSG cùng kỳ
    ssgPct: number | null;       // % Doanh thu SSG tăng/giảm
}

/**
 * Tính các chỉ số suy diễn từ Doanh thu Thực, Doanh thu QĐ, % Trả chậm và Doanh thu SSG cùng kỳ:
 * - DT Thực: lấy từ dữ liệu nhập / OCR (không suy ngược từ DT Trả chậm QĐ)
 * - DT Trả chậm Thực = DT Thực × (% Tỷ trọng trả chậm / 100)
 * - % Hiệu quả QĐ = ((DTQĐ - DT Thực) / DT Thực) * 100
 * - So sánh DT SSG tăng/giảm = DTQĐ - DT SSG cùng kỳ
 * - % DT SSG tăng/giảm = ((DTQĐ - DT SSG cùng kỳ) / DT SSG cùng kỳ) * 100
 */
export function computeDerivedRevenueMetrics(
    store: Pick<
        StoreReportingData,
        'revenueQd' | 'installmentQd' | 'installmentRate' | 'ssgSamePeriodRevenue' | 'ssg' | 'manualActualRevenue'
    >
): DerivedRevenueMetrics {
    const revenueQd = Number(store.revenueQd) || 0;
    const installmentRate = Number(store.installmentRate) || 0;
    const ssgSamePeriodRevenue = Number(store.ssgSamePeriodRevenue) || 0;
    const manualActual = Number(store.manualActualRevenue) || 0;

    const actualRevenue = manualActual > 0 ? Number(manualActual.toFixed(2)) : 0;
    const installmentReal =
        actualRevenue > 0 && installmentRate > 0
            ? Number((actualRevenue * (installmentRate / 100)).toFixed(2))
            : 0;

    const qdEfficiencyPct =
        actualRevenue > 0
            ? Number((((revenueQd - actualRevenue) / actualRevenue) * 100).toFixed(1))
            : 0;

    const ssgDiff =
        ssgSamePeriodRevenue > 0
            ? Number((revenueQd - ssgSamePeriodRevenue).toFixed(1))
            : null;

    const ssgPct =
        store.ssg !== undefined && store.ssg !== null && !Number.isNaN(Number(store.ssg))
            ? Number(store.ssg)
            : ssgSamePeriodRevenue > 0
            ? Number((((revenueQd - ssgSamePeriodRevenue) / ssgSamePeriodRevenue) * 100).toFixed(1))
            : null;

    return {
        installmentReal: Number(installmentReal.toFixed(2)),
        actualRevenue,
        qdEfficiencyPct,
        ssgSamePeriodRevenue,
        ssgDiff,
        ssgPct
    };
}
