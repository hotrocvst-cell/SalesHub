import type { VoucherItem, VoucherStockForecast } from './types';
import { isReusableVoucher, isFixedQuotaVoucher, getVoucherDiscountPercent } from './services/voucherService';

/**
 * Định dạng giá trị ưu đãi của PMH (hỗ trợ cả mệnh giá cố định VNĐ và giảm theo %).
 */
export function formatVoucherDiscount(denomination: number, discountPercent?: number | null): string {
    if (discountPercent && discountPercent > 0) {
        return `Giảm ${discountPercent}%`;
    }
    return formatCurrency(denomination);
}

/**
 * Style hiển thị mức độ ưu đãi cho cả PMH mệnh giá cố định và PMH giảm theo %.
 */
export function getDiscountHotStyle(denomination: number, discountPercent?: number | null): DenominationHotStyle {
    if (discountPercent && discountPercent > 0) {
        if (discountPercent >= 30) {
            return {
                tier: 'VIP',
                label: 'Giảm sâu %',
                badgeClass: 'bg-fuchsia-700 text-white border-fuchsia-800 font-black',
                textClass: 'text-fuchsia-900 font-bold',
                bgClass: 'bg-fuchsia-100/80',
                borderClass: 'border-fuchsia-400',
                activeClass: 'bg-fuchsia-700 text-white border-fuchsia-900 shadow-sm',
                tagIcon: '🔥'
            };
        }
        if (discountPercent >= 15) {
            return {
                tier: 'HIGH',
                label: 'Giảm theo %',
                badgeClass: 'bg-indigo-600 text-white border-indigo-700',
                textClass: 'text-indigo-900',
                bgClass: 'bg-indigo-100/85',
                borderClass: 'border-indigo-400',
                activeClass: 'bg-indigo-600 text-white border-indigo-800 shadow-sm',
                tagIcon: '🏷️'
            };
        }
        return {
            tier: 'MEDIUM',
            label: 'Giảm theo %',
            badgeClass: 'bg-blue-600 text-white border-blue-700',
            textClass: 'text-blue-900',
            bgClass: 'bg-blue-100/85',
            borderClass: 'border-blue-400',
            activeClass: 'bg-blue-600 text-white border-blue-800 shadow-sm',
            tagIcon: '🏷️'
        };
    }
    return getDenominationHotStyle(denomination);
}

/**
 * Định dạng số tiền thành chuỗi tiền tệ VNĐ có dấu phân cách hàng nghìn (VD: 50.000đ)
 */
export function formatCurrency(amount: number): string {
    if (!amount || isNaN(amount)) return '0đ';
    return `${Number(amount).toLocaleString('vi-VN')}đ`;
}

/**
 * Định dạng số nguyên thuần có dấu phân cách hàng nghìn (VD: 50.000 hoặc 100.000)
 */
export function formatThousandNumber(val: number | string): string {
    if (val === undefined || val === null || val === '') return '';
    const cleanNum = typeof val === 'number' ? val : Number(String(val).replace(/\D/g, ''));
    if (isNaN(cleanNum)) return '';
    return cleanNum.toLocaleString('vi-VN');
}

/**
 * Chuyển chuỗi nhập liệu (có thể có dấu chấm, phẩy) thành số nguyên
 */
export function parseCurrencyInput(input: string | number): number {
    if (typeof input === 'number') return input;
    if (!input) return 0;
    const cleanStr = String(input).replace(/[^\d]/g, '');
    const num = parseInt(cleanStr, 10);
    return isNaN(num) ? 0 : num;
}

/**
 * Xử lý sự kiện nhập số tiền có định dạng phần nghìn theo thời gian thực
 */
export function handleCurrencyInputChange(
    rawValue: string,
    callback: (numericValue: number) => void
): string {
    const numeric = parseCurrencyInput(rawValue);
    callback(numeric);
    return numeric > 0 ? numeric.toLocaleString('vi-VN') : '';
}

export type DenominationHotTier = 'ENTRY' | 'POPULAR' | 'MEDIUM' | 'HIGH' | 'PREMIUM' | 'VIP';

/**
 * Phân cấp độ Hot theo mệnh giá từ thấp đến cao:
 * - ENTRY: < 30.000đ (Xanh ngọc mát mẻ)
 * - POPULAR: 30.000đ - 50.000đ (Xanh lam tươi tắn)
 * - MEDIUM: 50.001đ - 100.000đ (Tím/Indigo sang trọng)
 * - HIGH: 100.001đ - 200.000đ (Vàng cam năng động)
 * - PREMIUM: 200.001đ - 500.000đ (Đỏ hồng Ruby rực rỡ)
 * - VIP: >= 1.000.000đ (Gradient Vàng Lửa Kim Cương Hoàng Gia)
 */
export function getDenominationHotTier(denomination: number): DenominationHotTier {
    const val = Number(denomination) || 0;
    if (val < 30000) return 'ENTRY';
    if (val <= 50000) return 'POPULAR';
    if (val <= 100000) return 'MEDIUM';
    if (val <= 200000) return 'HIGH';
    if (val <= 500000) return 'PREMIUM';
    return 'VIP';
}

export interface DenominationHotStyle {
    tier: DenominationHotTier;
    label: string;
    badgeClass: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    activeClass: string;
    tagIcon: string;
}

export function getDenominationHotStyle(denomination: number): DenominationHotStyle {
    const tier = getDenominationHotTier(denomination);

    switch (tier) {
        case 'ENTRY':
            return {
                tier,
                label: 'Nhập môn',
                badgeClass: 'bg-emerald-600 text-white border-emerald-700',
                textClass: 'text-emerald-800',
                bgClass: 'bg-emerald-100/85',
                borderClass: 'border-emerald-400',
                activeClass: 'bg-emerald-600 text-white border-emerald-800 shadow-sm',
                tagIcon: '🌱'
            };
        case 'POPULAR':
            return {
                tier,
                label: 'Phổ biến',
                badgeClass: 'bg-sky-600 text-white border-sky-700',
                textClass: 'text-sky-900',
                bgClass: 'bg-sky-100/85',
                borderClass: 'border-sky-400',
                activeClass: 'bg-sky-600 text-white border-sky-800 shadow-sm',
                tagIcon: '✨'
            };
        case 'MEDIUM':
            return {
                tier,
                label: 'Hấp dẫn',
                badgeClass: 'bg-violet-600 text-white border-violet-700',
                textClass: 'text-violet-900',
                bgClass: 'bg-violet-100/85',
                borderClass: 'border-violet-400',
                activeClass: 'bg-violet-600 text-white border-violet-800 shadow-sm',
                tagIcon: '⭐'
            };
        case 'HIGH':
            return {
                tier,
                label: 'Giá trị cao',
                badgeClass: 'bg-orange-500 text-white border-orange-600',
                textClass: 'text-orange-900',
                bgClass: 'bg-orange-100/85',
                borderClass: 'border-orange-400',
                activeClass: 'bg-orange-500 text-white border-orange-700 shadow-sm',
                tagIcon: '🔥'
            };
        case 'PREMIUM':
            return {
                tier,
                label: 'Cực Hot',
                badgeClass: 'bg-rose-600 text-white border-rose-700',
                textClass: 'text-rose-800',
                bgClass: 'bg-rose-100/85',
                borderClass: 'border-rose-400',
                activeClass: 'bg-rose-600 text-white border-rose-800 shadow-sm',
                tagIcon: '💥'
            };
        case 'VIP':
        default:
            return {
                tier,
                label: 'VIP Đặc Biệt',
                badgeClass: 'bg-amber-400 text-slate-950 border-amber-500 font-black',
                textClass: 'text-fuchsia-900 font-bold',
                bgClass: 'bg-amber-100',
                borderClass: 'border-amber-500',
                activeClass: 'bg-fuchsia-700 text-white border-fuchsia-900 shadow-sm',
                tagIcon: '👑'
            };
    }
}

/**
 * Tính toán danh sách tổng hợp số lượng mã voucher theo từng chiến dịch & mệnh giá,
 * đồng thời phân tích tốc độ sử dụng trung bình mỗi ngày và dự báo số ngày còn lại.
 */
export function calculateStockForecasts(
    vouchers: VoucherItem[],
    campaignStatuses?: Record<string, { is_ended: boolean }> | Record<string, boolean>
): VoucherStockForecast[] {
    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);

    // Gom nhóm theo Campaign Name + Mã định danh + Denomination
    const groups = new Map<string, {
        campaign_name: string;
        program_code?: string;
        denomination: number;
        discount_percent?: number;
        descriptions: Set<string>;
        total: number;
        available: number;
        claimed: number;
        used: number;
        expired: number;
        isReusable: boolean;
        isFixedQuota: boolean;
        claimTimestamps: number[];
    }>();

    vouchers.forEach(v => {
        const cName = v.campaign_name.trim();
        const pCode = (v.program_code || '').trim().toUpperCase();
        const denom = Number(v.denomination) || 0;
        const pct = getVoucherDiscountPercent(v);
        const key = `${cName}___${pCode}___${denom}___${pct || 0}`;

        if (!groups.has(key)) {
            groups.set(key, {
                campaign_name: cName,
                program_code: pCode || undefined,
                denomination: denom,
                discount_percent: pct,
                descriptions: new Set<string>(),
                total: 0,
                available: 0,
                claimed: 0,
                used: 0,
                expired: 0,
                isReusable: false,
                isFixedQuota: false,
                claimTimestamps: []
            });
        }

        const g = groups.get(key)!;
        g.total++;
        if (isReusableVoucher(v)) {
            g.isReusable = true;
            g.isFixedQuota = false;
        } else if (isFixedQuotaVoucher(v) && !g.isReusable) {
            g.isFixedQuota = true;
        }

        if (v.description && v.description.trim()) {
            g.descriptions.add(v.description.trim());
        }

        const isExpired = Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED');
        if (isExpired) {
            g.expired++;
        }
        if (v.status === 'AVAILABLE' && !isExpired) {
            g.available++;
        } else if (v.status === 'CLAIMED') {
            g.claimed++;
        } else if (v.status === 'USED') {
            g.used++;
        }

        if (v.claimed_at) {
            const ts = new Date(v.claimed_at).getTime();
            if (!isNaN(ts)) {
                g.claimTimestamps.push(ts);
            }
        }
    });

    const forecasts: VoucherStockForecast[] = [];

    // Helper kiểm tra trạng thái kết thúc
    const checkIsEnded = (cName: string, denom: number, pCode?: string) => {
        if (!campaignStatuses) return false;
        const cleanPCode = (pCode || '').trim().toUpperCase();
        if (cleanPCode) {
            const pKey = `${cName}:::${cleanPCode}:::${denom}`;
            const pVal = (campaignStatuses as any)[pKey];
            if (pVal !== undefined) {
                return typeof pVal === 'boolean' ? pVal : Boolean(pVal?.is_ended);
            }
        }
        const specificKey = `${cName}:::${denom}`;
        const campKey = cName;
        const specVal = (campaignStatuses as any)[specificKey];
        if (specVal !== undefined) {
            return typeof specVal === 'boolean' ? specVal : Boolean(specVal?.is_ended);
        }
        const campVal = (campaignStatuses as any)[campKey];
        if (campVal !== undefined) {
            return typeof campVal === 'boolean' ? campVal : Boolean(campVal?.is_ended);
        }
        return false;
    };

    // Helper kiểm tra trạng thái ẩn chương trình
    const checkIsHidden = (cName: string, denom?: number, pCode?: string) => {
        if (!campaignStatuses) return false;
        const cleanPCode = (pCode || '').trim().toUpperCase();
        if (cleanPCode && denom && denom > 0) {
            const pVal = (campaignStatuses as any)[`${cName}:::${cleanPCode}:::${denom}`];
            if (pVal !== undefined && typeof pVal === 'object') {
                return Boolean(pVal.is_hidden);
            }
        }
        if (denom && denom > 0) {
            const dVal = (campaignStatuses as any)[`${cName}:::${denom}`];
            if (dVal !== undefined && typeof dVal === 'object') {
                return Boolean(dVal.is_hidden);
            }
        }
        const campVal = (campaignStatuses as any)[cName];
        if (campVal !== undefined && typeof campVal === 'object') {
            return Boolean(campVal.is_hidden);
        }
        return false;
    };

    groups.forEach((g) => {
        // Tính tốc độ trung bình sử dụng mỗi ngày:
        // Lấy các lượt cấp trong 14 ngày gần nhất (hoặc toàn bộ nếu ít hơn 14 ngày)
        const totalClaimedAll = g.claimed + g.used;
        let avgDailyUsage = 0;

        if (g.claimTimestamps.length > 0) {
            g.claimTimestamps.sort((a, b) => a - b);
            const firstClaim = g.claimTimestamps[0];
            
            // Số ngày trải qua từ lần cấp đầu tiên đến nay (tối thiểu 1 ngày)
            const daysSpan = Math.max(1, Math.ceil((today.getTime() - firstClaim) / (1000 * 60 * 60 * 24)));
            
            // Số mã cấp trong 14 ngày gần nhất
            const fourteenDaysAgo = today.getTime() - 14 * 24 * 60 * 60 * 1000;
            const recentClaims = g.claimTimestamps.filter(t => t >= fourteenDaysAgo).length;
            const recentDays = Math.min(daysSpan, 14);

            const recentRate = recentClaims / Math.max(1, recentDays);
            const overallRate = g.claimTimestamps.length / daysSpan;

            // Ưu tiên tỷ lệ gần đây (trọng số 70%) và toàn kỳ (30%)
            avgDailyUsage = Math.round((recentRate * 0.7 + overallRate * 0.3) * 10) / 10;
        } else if (totalClaimedAll > 0) {
            avgDailyUsage = 1.0;
        }

        // Tính số ngày còn lại dự kiến
        let daysRemaining = Infinity;
        if (g.available === 0) {
            daysRemaining = 0;
        } else if (avgDailyUsage > 0) {
            daysRemaining = Math.round((g.available / avgDailyUsage) * 10) / 10;
        }

        const isManuallyEnded = checkIsEnded(g.campaign_name, g.denomination, g.program_code);
        const isAutoEnded = Boolean(g.isFixedQuota && !g.isReusable && g.available === 0);
        const isEnded = isManuallyEnded || isAutoEnded;

        // Đánh giá mức độ cảnh báo:
        let alertLevel: VoucherStockForecast['alertLevel'] = 'SAFE';
        let alertMessage = 'Đủ dùng an toàn';

        if (isAutoEnded) {
            alertLevel = 'ENDED';
            alertMessage = '⛔ HẾT SỐ LƯỢNG CỐ ĐỊNH - TỰ ĐỘNG KẾT THÚC (Reset mã chưa dùng sẽ mở lại)';
            daysRemaining = 0;
        } else if (isManuallyEnded) {
            alertLevel = 'ENDED';
            alertMessage = '⛔ HẾT MÃ - KẾT THÚC CHƯƠNG TRÌNH';
            daysRemaining = 0;
        } else if (g.isReusable) {
            alertLevel = 'SAFE';
            daysRemaining = Infinity;
            avgDailyUsage = 0;
            alertMessage = 'Mã dùng lặp suốt chương trình (không giới hạn lượt)';
        } else if (g.available === 0) {
            alertLevel = 'OUT_OF_STOCK';
            alertMessage = '🚨 TẠM HẾT MÃ - CẦN NẠP BỔ SUNG NGAY';
        } else if (avgDailyUsage > 0 && daysRemaining <= 1) {
            alertLevel = 'CRITICAL';
            alertMessage = `⚡ SẮP HẾT CẤP BÁCH (Chỉ còn đủ dùng ~${daysRemaining} ngày)`;
        } else if (avgDailyUsage > 0 && daysRemaining <= 2) {
            alertLevel = 'WARNING';
            alertMessage = `⚠️ SẮP HẾT (Chỉ còn đủ dùng ~${daysRemaining} ngày)`;
        } else if (avgDailyUsage === 0) {
            alertLevel = 'INACTIVE';
            alertMessage = 'Chưa phát sinh lượt lấy';
        }

        const descriptionsArr = Array.from(g.descriptions);

        const isHidden = checkIsHidden(g.campaign_name, g.denomination, g.program_code);

        forecasts.push({
            campaign_name: g.campaign_name,
            program_code: g.program_code,
            denomination: g.denomination,
            discount_percent: g.discount_percent,
            description: descriptionsArr.length > 0 ? descriptionsArr.join('; ') : undefined,
            total: g.total,
            available: g.available,
            claimed: g.claimed,
            used: g.used,
            expired: g.expired,
            avgDailyUsage,
            daysRemaining,
            alertLevel,
            alertMessage,
            is_ended: isEnded,
            is_hidden: isHidden,
            is_reusable: g.isReusable,
            is_fixed_quota: g.isFixedQuota,
            is_auto_ended: isAutoEnded
        });
    });

    // Sắp xếp: Ưu tiên loại Hết mã lên đầu, sau đó đến Sắp hết, sau đó đến Mệnh giá, Đã kết thúc xuống cuối
    const alertPriority: Record<VoucherStockForecast['alertLevel'], number> = {
        OUT_OF_STOCK: 1,
        CRITICAL: 2,
        WARNING: 3,
        SAFE: 4,
        INACTIVE: 5,
        ENDED: 6
    };

    return forecasts.sort((a, b) => {
        const pA = alertPriority[a.alertLevel];
        const pB = alertPriority[b.alertLevel];
        if (pA !== pB) return pA - pB;
        if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
        return a.denomination - b.denomination;
    });
}

/**
 * Tách chuỗi điều kiện sử dụng thành danh sách các dòng điều kiện riêng biệt.
 * Tự động nhận diện xuống dòng (\n, \r\n), dấu chấm phẩy (;), hoặc dấu gạch đầu dòng (•, -).
 */
export function parseConditionLines(description?: string | null): string[] {
    if (!description || !description.trim()) return [];

    const raw = description.trim();

    // 1. Nếu có chứa dấu xuống dòng, tách theo từng dòng
    if (raw.includes('\n')) {
        return raw
            .split('\n')
            .map(line => line.trim().replace(/^[•\-\*📌✓✔]\s*/, ''))
            .filter(Boolean);
    }

    // 2. Nếu có dấu chấm phẩy (;), tách theo dấu chấm phẩy
    if (raw.includes(';')) {
        return raw
            .split(';')
            .map(line => line.trim().replace(/^[•\-\*📌✓✔]\s*/, ''))
            .filter(Boolean);
    }

    // 3. Chuỗi đơn dòng
    return [raw.replace(/^[•\-\*📌✓✔]\s*/, '')];
}

