import type {
    SsgDeltaComparison,
    SsgHealthInsights,
    SsgHealthSnapshot,
    SsgParseResult,
    SsgRankTier
} from './types';

export const SAMPLE_SSG_MESSAGE = `LK DTQĐ T12 2026: 15,679

LK DTQĐ T12 2025: 12,036

+/- DTQĐ T12: 3,643

SSG DTQĐ T12: 30.3%

BXH SSG DTQĐ T12: 174

▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ :

+/- DTQĐ 3T 10-11-12: 21,536

SSG DTQĐ 3T 10-11-12: 37.6%

BXH SSG DTQĐ 3T 10-11-12: 58-Top

CẢNH BÁO: SSG dưới 16.9% sẽ vào Bottom 3T

▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ :

+/- DTQĐ QUÝ 4 (T10 + T11 + T12): 21,536

SSG DTQĐ QUÝ 4 (T10 + T11 + T12): 37.6%

BXH SSG DTQĐ QUÝ 4 (T10 + T11 + T12): 58-Top

▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ :

SSG DTQĐ NĂM: 30.8%

BXH SSG DTQĐ NĂM: 60-Top

▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ :

HIỆU QUẢ QĐ T12: 51.8%

BXH HQQĐ T12: 72-Top

HIỆU QUẢ QĐ NĂM: 144.7%

BXH HQQĐ NĂM: 26-Top

▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ :

TỶ TRỌNG TRẢ CHẬM T12: 45.7%

TỶ TRỌNG TRẢ CHẬM NĂM: 31.2%`;

/** Parse số nguyên hoặc số thập phân có dấu phẩy phân cách hàng nghìn */
function parseNumber(raw?: string | null): number | null {
    if (!raw) return null;
    const cleaned = raw
        .replace(/,/g, '')
        .replace(/%/g, '')
        .replace(/\s+/g, '')
        .trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
}

/** Tách hạng số và nhóm Top/Bottom từ chuỗi dạng "58-Top", "174", "210 - Bottom" */
function parseRankAndTier(raw?: string | null): { rank: number | null; tier: SsgRankTier } {
    if (!raw) return { rank: null, tier: null };
    const m = raw.trim().match(/(\d+)\s*(?:-\s*(top|bottom))?/i);
    if (!m) return { rank: null, tier: null };
    const rank = Number(m[1]);
    const tierRaw = m[2]?.toLowerCase();
    const tier: SsgRankTier = tierRaw === 'top' ? 'Top' : tierRaw === 'bottom' ? 'Bottom' : null;
    return {
        rank: Number.isFinite(rank) ? rank : null,
        tier
    };
}

/**
 * Chuẩn hóa dòng để hỗ trợ biến thể chính tả/Unicode nhẹ (Đ/D, khoảng trắng)
 */
function normalizeLines(text: string): string[] {
    return text
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0 && !/^[▬─═\-_*]+(\s*:)?$/.test(l));
}

/**
 * Bộ phân tích tin nhắn Sức khỏe SSG hằng ngày.
 * Hoàn toàn động theo nhãn tháng, năm, 3T và quý.
 */
export function parseSsgMessage(rawMessage: string): SsgParseResult {
    const lines = normalizeLines(rawMessage || '');
    const data: Partial<SsgHealthSnapshot> = {
        raw_message: rawMessage?.trim() || ''
    };

    const lkEntries: { monthLabel: string; year: number; value: number }[] = [];

    for (const line of lines) {
        // 1. LK DTQĐ T12 2026: 15,679
        let m = line.match(/^LK\s+DTQ[ĐD]\s+(T\d{1,2})\s+(\d{4})\s*:\s*([+\-]?\d[\d,.]*)/i);
        if (m) {
            const val = parseNumber(m[3]);
            if (val !== null) {
                lkEntries.push({
                    monthLabel: m[1].toUpperCase(),
                    year: Number(m[2]),
                    value: val
                });
            }
            continue;
        }

        // 2. +/- DTQĐ 3T 10-11-12: 21,536
        m = line.match(/^\+\/-\s*DTQ[ĐD]\s+(3T\s*[\d\-+,\s]+?)\s*:\s*([+\-]?\d[\d,.]*)/i);
        if (m) {
            data.rolling_3m_label = m[1].replace(/\s+/g, ' ').trim();
            data.diff_dtqd_3m = parseNumber(m[2]);
            continue;
        }

        // 3. +/- DTQĐ QUÝ 4 (T10 + T11 + T12): 21,536
        m = line.match(/^\+\/-\s*DTQ[ĐD]\s+(QU[ÝY]\s*\d[^:]*)\s*:\s*([+\-]?\d[\d,.]*)/i);
        if (m) {
            data.quarter_label = m[1].replace(/\s+/g, ' ').trim();
            data.diff_dtqd_quarter = parseNumber(m[2]);
            continue;
        }

        // 4. +/- DTQĐ T12: 3,643
        m = line.match(/^\+\/-\s*DTQ[ĐD]\s+(T\d{1,2})\s*:\s*([+\-]?\d[\d,.]*)/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            data.diff_dtqd_month = parseNumber(m[2]);
            continue;
        }

        // 5. SSG DTQĐ 3T 10-11-12: 37.6%
        m = line.match(/^SSG\s+DTQ[ĐD]\s+(3T\s*[\d\-+,\s]+?)\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            data.rolling_3m_label = m[1].replace(/\s+/g, ' ').trim();
            data.ssg_dtqd_3m = parseNumber(m[2]);
            continue;
        }

        // 6. SSG DTQĐ QUÝ 4 (T10 + T11 + T12): 37.6%
        m = line.match(/^SSG\s+DTQ[ĐD]\s+(QU[ÝY]\s*\d[^:]*)\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            data.quarter_label = m[1].replace(/\s+/g, ' ').trim();
            data.ssg_dtqd_quarter = parseNumber(m[2]);
            continue;
        }

        // 7. SSG DTQĐ NĂM: 30.8%
        m = line.match(/^SSG\s+DTQ[ĐD]\s+N[ĂA]M\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            data.ssg_dtqd_year = parseNumber(m[1]);
            continue;
        }

        // 8. SSG DTQĐ T12: 30.3%
        m = line.match(/^SSG\s+DTQ[ĐD]\s+(T\d{1,2})\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            data.ssg_dtqd_month = parseNumber(m[2]);
            continue;
        }

        // 9. BXH SSG DTQĐ 3T 10-11-12: 58-Top
        m = line.match(/^BXH\s+SSG\s+DTQ[ĐD]\s+(3T\s*[\d\-+,\s]+?)\s*:\s*(.+)$/i);
        if (m) {
            data.rolling_3m_label = m[1].replace(/\s+/g, ' ').trim();
            const rt = parseRankAndTier(m[2]);
            data.rank_ssg_3m = rt.rank;
            data.tier_ssg_3m = rt.tier;
            continue;
        }

        // 10. BXH SSG DTQĐ QUÝ 4 (T10 + T11 + T12): 58-Top
        m = line.match(/^BXH\s+SSG\s+DTQ[ĐD]\s+(QU[ÝY]\s*\d[^:]*)\s*:\s*(.+)$/i);
        if (m) {
            data.quarter_label = m[1].replace(/\s+/g, ' ').trim();
            const rt = parseRankAndTier(m[2]);
            data.rank_ssg_quarter = rt.rank;
            data.tier_ssg_quarter = rt.tier;
            continue;
        }

        // 11. BXH SSG DTQĐ NĂM: 60-Top
        m = line.match(/^BXH\s+SSG\s+DTQ[ĐD]\s+N[ĂA]M\s*:\s*(.+)$/i);
        if (m) {
            const rt = parseRankAndTier(m[1]);
            data.rank_ssg_year = rt.rank;
            data.tier_ssg_year = rt.tier;
            continue;
        }

        // 12. BXH SSG DTQĐ T12: 174
        m = line.match(/^BXH\s+SSG\s+DTQ[ĐD]\s+(T\d{1,2})\s*:\s*(.+)$/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            const rt = parseRankAndTier(m[2]);
            data.rank_ssg_month = rt.rank;
            data.tier_ssg_month = rt.tier;
            continue;
        }

        // 13. CẢNH BÁO: SSG dưới 16.9% sẽ vào Bottom 3T
        m = line.match(/^C[ẢA]NH\s*B[ÁA]O\s*:\s*(.+)$/i);
        if (m) {
            const warn = m[1].trim();
            data.warning_text = warn;
            const threshMatch = warn.match(/([+\-]?\d[\d,.]*)\s*%/);
            if (threshMatch) {
                data.bottom_3m_threshold = parseNumber(threshMatch[1]);
            }
            continue;
        }

        // 14. HIỆU QUẢ QĐ NĂM: 144.7%
        m = line.match(/^HI[ỆE]U\s+QU[ẢA]\s+Q[ĐD]\s+N[ĂA]M\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            data.hqqd_year = parseNumber(m[1]);
            continue;
        }

        // 15. HIỆU QUẢ QĐ T12: 51.8%
        m = line.match(/^HI[ỆE]U\s+QU[ẢA]\s+Q[ĐD]\s+(T\d{1,2})\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            data.hqqd_month = parseNumber(m[2]);
            continue;
        }

        // 16. BXH HQQĐ NĂM: 26-Top
        m = line.match(/^BXH\s+HQQ[ĐD]\s+N[ĂA]M\s*:\s*(.+)$/i);
        if (m) {
            const rt = parseRankAndTier(m[1]);
            data.rank_hqqd_year = rt.rank;
            data.tier_hqqd_year = rt.tier;
            continue;
        }

        // 17. BXH HQQĐ T12: 72-Top
        m = line.match(/^BXH\s+HQQ[ĐD]\s+(T\d{1,2})\s*:\s*(.+)$/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            const rt = parseRankAndTier(m[2]);
            data.rank_hqqd_month = rt.rank;
            data.tier_hqqd_month = rt.tier;
            continue;
        }

        // 18. TỶ TRỌNG TRẢ CHẬM NĂM: 31.2%
        m = line.match(/^T[ỶY]\s+TR[ỌO]NG\s+TR[ẢA]\s+CH[ẬA]M\s+N[ĂA]M\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            data.installment_ratio_year = parseNumber(m[1]);
            continue;
        }

        // 19. TỶ TRỌNG TRẢ CHẬM T12: 45.7%
        m = line.match(/^T[ỶY]\s+TR[ỌO]NG\s+TR[ẢA]\s+CH[ẬA]M\s+(T\d{1,2})\s*:\s*([+\-]?\d[\d,.]*)\s*%?/i);
        if (m) {
            if (!data.month_label) data.month_label = m[1].toUpperCase();
            data.installment_ratio_month = parseNumber(m[2]);
            continue;
        }
    }

    // Sắp xếp LK DTQĐ theo năm giảm dần (năm lớn hơn là hiện tại)
    if (lkEntries.length > 0) {
        const sorted = [...lkEntries].sort((a, b) => b.year - a.year);
        data.month_label = data.month_label || sorted[0].monthLabel;
        data.year_current = sorted[0].year;
        data.lk_dtqd_current = sorted[0].value;
        if (sorted[1]) {
            data.year_prev = sorted[1].year;
            data.lk_dtqd_prev = sorted[1].value;
        } else {
            data.year_prev = sorted[0].year - 1;
        }
    }

    const expectedChecklist: Array<{ key: keyof SsgHealthSnapshot; label: string }> = [
        { key: 'lk_dtqd_current', label: 'LK DTQĐ năm hiện tại' },
        { key: 'lk_dtqd_prev', label: 'LK DTQĐ cùng kỳ năm trước' },
        { key: 'diff_dtqd_month', label: '+/- DTQĐ tháng' },
        { key: 'ssg_dtqd_month', label: 'SSG DTQĐ tháng (%)' },
        { key: 'rank_ssg_month', label: 'BXH SSG tháng' },
        { key: 'diff_dtqd_3m', label: '+/- DTQĐ 3T' },
        { key: 'ssg_dtqd_3m', label: 'SSG DTQĐ 3T (%)' },
        { key: 'rank_ssg_3m', label: 'BXH SSG 3T' },
        { key: 'bottom_3m_threshold', label: 'Ngưỡng cảnh báo Bottom 3T (%)' },
        { key: 'diff_dtqd_quarter', label: '+/- DTQĐ Quý' },
        { key: 'ssg_dtqd_quarter', label: 'SSG DTQĐ Quý (%)' },
        { key: 'rank_ssg_quarter', label: 'BXH SSG Quý' },
        { key: 'ssg_dtqd_year', label: 'SSG DTQĐ Năm (%)' },
        { key: 'rank_ssg_year', label: 'BXH SSG Năm' },
        { key: 'hqqd_month', label: 'Hiệu quả QĐ tháng (%)' },
        { key: 'rank_hqqd_month', label: 'BXH HQQĐ tháng' },
        { key: 'hqqd_year', label: 'Hiệu quả QĐ năm (%)' },
        { key: 'rank_hqqd_year', label: 'BXH HQQĐ năm' },
        { key: 'installment_ratio_month', label: 'Tỷ trọng trả chậm tháng (%)' },
        { key: 'installment_ratio_year', label: 'Tỷ trọng trả chậm năm (%)' }
    ];

    const missingFields: string[] = [];
    let parsedFieldsCount = 0;

    for (const item of expectedChecklist) {
        const val = data[item.key];
        if (val !== null && val !== undefined) {
            parsedFieldsCount++;
        } else {
            missingFields.push(item.label);
        }
    }

    const warnings: string[] = [];
    // Kiểm tra đối chiếu chéo số học
    if (
        data.lk_dtqd_current != null &&
        data.lk_dtqd_prev != null &&
        data.diff_dtqd_month != null
    ) {
        const expectedDiff = Math.round(data.lk_dtqd_current - data.lk_dtqd_prev);
        if (Math.abs(expectedDiff - data.diff_dtqd_month) > 2) {
            warnings.push(
                `Chênh lệch DTQĐ tháng chưa khớp (${data.lk_dtqd_current.toLocaleString('en-US')} - ${data.lk_dtqd_prev.toLocaleString('en-US')} = ${expectedDiff.toLocaleString('en-US')}, tin nhắn ghi ${data.diff_dtqd_month.toLocaleString('en-US')}).`
            );
        }
    }

    if (
        data.diff_dtqd_month != null &&
        data.lk_dtqd_prev != null &&
        data.lk_dtqd_prev > 0 &&
        data.ssg_dtqd_month != null
    ) {
        const expectedPct = (data.diff_dtqd_month / data.lk_dtqd_prev) * 100;
        if (Math.abs(expectedPct - data.ssg_dtqd_month) > 0.5) {
            warnings.push(
                `SSG% tháng ước tính (${expectedPct.toFixed(1)}%) lệch nhẹ so với tin nhắn (${data.ssg_dtqd_month.toFixed(1)}%).`
            );
        }
    }

    if (missingFields.length > 0 && lines.length > 0) {
        warnings.push(`Thiếu ${missingFields.length}/${expectedChecklist.length} chỉ số (có thể do mẫu tin nhắn rút gọn).`);
    }

    return {
        data,
        parsedFieldsCount,
        totalExpectedFields: expectedChecklist.length,
        missingFields,
        warnings,
        isValid: parsedFieldsCount >= 4
    };
}

/**
 * Tính toán chênh lệch (Delta) giữa bản ghi hiện tại và bản ghi liền trước
 */
export function computeSsgDelta(
    current: SsgHealthSnapshot,
    previous?: SsgHealthSnapshot | null
): SsgDeltaComparison | null {
    if (!previous) return null;
    const diff = (a: number | null, b: number | null): number | null => {
        if (a == null || b == null) return null;
        return Number((a - b).toFixed(1));
    };
    return {
        ssg_dtqd_month: diff(current.ssg_dtqd_month, previous.ssg_dtqd_month),
        rank_ssg_month: diff(current.rank_ssg_month, previous.rank_ssg_month),
        ssg_dtqd_3m: diff(current.ssg_dtqd_3m, previous.ssg_dtqd_3m),
        rank_ssg_3m: diff(current.rank_ssg_3m, previous.rank_ssg_3m),
        ssg_dtqd_year: diff(current.ssg_dtqd_year, previous.ssg_dtqd_year),
        rank_ssg_year: diff(current.rank_ssg_year, previous.rank_ssg_year),
        hqqd_month: diff(current.hqqd_month, previous.hqqd_month),
        rank_hqqd_month: diff(current.rank_hqqd_month, previous.rank_hqqd_month),
        hqqd_year: diff(current.hqqd_year, previous.hqqd_year),
        rank_hqqd_year: diff(current.rank_hqqd_year, previous.rank_hqqd_year),
        installment_ratio_month: diff(current.installment_ratio_month, previous.installment_ratio_month),
        installment_ratio_year: diff(current.installment_ratio_year, previous.installment_ratio_year),
        lk_dtqd_current: diff(current.lk_dtqd_current, previous.lk_dtqd_current)
    };
}

/**
 * Sinh đánh giá sức khỏe tổng thể, biên an toàn Bottom 3T và nhận định ngắn gọn
 */
export function computeSsgInsights(snapshot: SsgHealthSnapshot): SsgHealthInsights {
    const safetyMargin3m =
        snapshot.ssg_dtqd_3m != null && snapshot.bottom_3m_threshold != null
            ? Number((snapshot.ssg_dtqd_3m - snapshot.bottom_3m_threshold).toFixed(1))
            : null;

    let safetyStatus: SsgHealthInsights['safetyStatus'] = 'neutral';
    let safetyLabel = 'Chưa có ngưỡng Bottom 3T';
    if (safetyMargin3m != null) {
        if (safetyMargin3m < 0) {
            safetyStatus = 'danger';
            safetyLabel = 'Rủi ro vào Bottom 3T';
        } else if (safetyMargin3m < 5) {
            safetyStatus = 'watch';
            safetyLabel = 'Cận ngưỡng cảnh báo';
        } else {
            safetyStatus = 'safe';
            safetyLabel = 'An toàn cao trên ngưỡng';
        }
    }

    const monthVsYearSsgDelta =
        snapshot.ssg_dtqd_month != null && snapshot.ssg_dtqd_year != null
            ? Number((snapshot.ssg_dtqd_month - snapshot.ssg_dtqd_year).toFixed(1))
            : null;

    const monthVs3mSsgDelta =
        snapshot.ssg_dtqd_month != null && snapshot.ssg_dtqd_3m != null
            ? Number((snapshot.ssg_dtqd_month - snapshot.ssg_dtqd_3m).toFixed(1))
            : null;

    const installmentDelta =
        snapshot.installment_ratio_month != null && snapshot.installment_ratio_year != null
            ? Number((snapshot.installment_ratio_month - snapshot.installment_ratio_year).toFixed(1))
            : null;

    const tiers: SsgRankTier[] = [
        snapshot.tier_ssg_month,
        snapshot.tier_ssg_3m,
        snapshot.tier_ssg_quarter,
        snapshot.tier_ssg_year,
        snapshot.tier_hqqd_month,
        snapshot.tier_hqqd_year
    ];
    const ranks = [
        snapshot.rank_ssg_month,
        snapshot.rank_ssg_3m,
        snapshot.rank_ssg_quarter,
        snapshot.rank_ssg_year,
        snapshot.rank_hqqd_month,
        snapshot.rank_hqqd_year
    ];

    const topCount = tiers.filter(t => t === 'Top').length;
    const bottomCount = tiers.filter(t => t === 'Bottom').length;
    const totalRankedMetrics = ranks.filter(r => r != null).length;

    let overallHealthLabel: SsgHealthInsights['overallHealthLabel'] = 'Ổn định';
    let overallHealthTone: SsgHealthInsights['overallHealthTone'] = 'blue';

    if (safetyStatus === 'danger' || bottomCount >= 2) {
        overallHealthLabel = 'Rủi ro cao';
        overallHealthTone = 'rose';
    } else if (safetyStatus === 'watch' || bottomCount === 1) {
        overallHealthLabel = 'Cần theo dõi';
        overallHealthTone = 'amber';
    } else if (safetyStatus === 'safe' && topCount >= 3) {
        overallHealthLabel = 'Khỏe mạnh';
        overallHealthTone = 'emerald';
    }

    const highlights: string[] = [];
    const mLabel = snapshot.month_label || 'Tháng';

    if (safetyMargin3m != null && snapshot.ssg_dtqd_3m != null && snapshot.bottom_3m_threshold != null) {
        if (safetyMargin3m >= 0) {
            highlights.push(
                `SSG ${snapshot.rolling_3m_label || '3T'} đạt ${snapshot.ssg_dtqd_3m.toFixed(1)}%, cao hơn ngưỡng Bottom (${snapshot.bottom_3m_threshold.toFixed(1)}%) là +${safetyMargin3m.toFixed(1)}%.`
            );
        } else {
            highlights.push(
                `SSG ${snapshot.rolling_3m_label || '3T'} đạt ${snapshot.ssg_dtqd_3m.toFixed(1)}%, thấp hơn ngưỡng Bottom (${snapshot.bottom_3m_threshold.toFixed(1)}%) là ${safetyMargin3m.toFixed(1)}% — cần đẩy mạnh DTQĐ gấp.`
            );
        }
    }

    if (monthVs3mSsgDelta != null && snapshot.ssg_dtqd_month != null && snapshot.ssg_dtqd_3m != null) {
        if (monthVs3mSsgDelta >= 0) {
            highlights.push(
                `Tốc độ ${mLabel} (${snapshot.ssg_dtqd_month.toFixed(1)}%) đang nhanh hơn nhịp 3T (${monthVs3mSsgDelta === 0 ? 'bằng' : `+${monthVs3mSsgDelta.toFixed(1)}%`}), duy trì đà tăng tốt.`
            );
        } else {
            highlights.push(
                `SSG ${mLabel} (${snapshot.ssg_dtqd_month.toFixed(1)}%) đang chậm hơn nhịp 3T (${monthVs3mSsgDelta.toFixed(1)}%) — cần giữ nhiệt doanh thu cuối kỳ.`
            );
        }
    }

    if (installmentDelta != null && snapshot.installment_ratio_month != null && snapshot.installment_ratio_year != null) {
        const direction = installmentDelta >= 0 ? `cao hơn +${installmentDelta.toFixed(1)}` : `thấp hơn ${installmentDelta.toFixed(1)}`;
        highlights.push(
            `Tỷ trọng trả chậm ${mLabel} đạt ${snapshot.installment_ratio_month.toFixed(1)}%, ${direction}% so với bình quân Năm (${snapshot.installment_ratio_year.toFixed(1)}%).`
        );
    }

    return {
        safetyStatus,
        safetyLabel,
        safetyMargin3m,
        monthVsYearSsgDelta,
        monthVs3mSsgDelta,
        installmentDelta,
        overallHealthLabel,
        overallHealthTone,
        highlights,
        topCount,
        bottomCount,
        totalRankedMetrics
    };
}

/** Format số triệu đồng giữ nguyên dấu phẩy (VD: 15,679 hoặc +3,643) */
export function formatSsgNumber(value: number | null | undefined, showSign = false): string {
    if (value == null || !Number.isFinite(value)) return '—';
    const absFormatted = Math.abs(Math.round(value)).toLocaleString('en-US');
    if (value < 0) return `-${absFormatted}`;
    if (showSign && value > 0) return `+${absFormatted}`;
    return absFormatted;
}

/** Format phần trăm 1 chữ số thập phân (VD: 30.3% hoặc +2.4%) */
export function formatSsgPercent(value: number | null | undefined, showSign = false): string {
    if (value == null || !Number.isFinite(value)) return '—';
    const formatted = value.toFixed(1);
    if (showSign && value > 0) return `+${formatted}%`;
    return `${formatted}%`;
}
