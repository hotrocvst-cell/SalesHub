import type { CampaignDictItem, BusinessDayRecord, StoreItem } from '../../../core/lib/storage';
import type { EmployeeDataSession } from '../../employee-cumulative/utils/sessionStorage';
import { isStoreMatch } from '../../../core/lib/formatters';
import { resolveCanonicalCampaign, normalizeCampaignToken } from '../../campaign-summary/utils/campaignSummaryStorage';
import { extractCampaignMonth, findMatchingDictItem } from './focusCampaignCalculations';

/**
 * Trích xuất danh sách các nhóm hàng thi đua có phát sinh chỉ tiêu hoặc số liệu trong kỳ (Tháng/Năm)
 * Giải quyết triệt để việc hiển thị thi đua rác, dư thừa của các tháng trước (Yêu cầu 5)
 */
export function extractPeriodActiveCampaigns(
    campaignDict: CampaignDictItem[],
    businessRecords: BusinessDayRecord[],
    targetsMap: Record<string, Record<string, number>>,
    sessions: EmployeeDataSession[],
    selectedCampaignKeys: string[],
    selectedMonth: number
): CampaignDictItem[] {
    if (!campaignDict || campaignDict.length === 0) return [];
    const activeRawKeys = new Set<string>();

    // 1. Từ emulationSummary của ST trong tháng
    businessRecords.forEach(br => {
        if (br.emulationSummary) {
            Object.entries(br.emulationSummary).forEach(([k, v]: [string, any]) => {
                if (k.startsWith('__')) return;
                if (v && (Number(v?.target) > 0 || Number(v?.actual) > 0 || 'target' in v || 'actual' in v)) {
                    activeRawKeys.add(k.trim());
                }
            });
        }
    });

    // 2. Từ chỉ tiêu nhân viên trong tháng
    Object.values(targetsMap).forEach(empTargetObj => {
        Object.entries(empTargetObj).forEach(([k, val]) => {
            if (Number(val) > 0) activeRawKeys.add(k.trim());
        });
    });

    // 3. Từ thực tế bán trong các phiên
    sessions.forEach(sess => {
        sess.records?.forEach(r => {
            if (r.campaigns) {
                Object.entries(r.campaigns).forEach(([k, v]) => {
                    if (Number(v) > 0) activeRawKeys.add(k.trim());
                });
            }
        });
    });

    // 4. Giữ lại các key đang được chọn
    selectedCampaignKeys.forEach(k => activeRawKeys.add(k.trim()));

    const matched = campaignDict.filter(d => {
        // Nếu d có tiền tố tháng và tiền tố đó khác với selectedMonth -> không đưa vào danh sách thi đua kỳ này (trừ khi đang được chọn)
        const dMonth = extractCampaignMonth(d.raw_key) ?? extractCampaignMonth(d.display_name);
        if (dMonth !== null && dMonth !== selectedMonth) {
            if (!selectedCampaignKeys.includes(d.raw_key)) {
                return false;
            }
        }

        // Nếu nhóm hàng được gắn đúng tiền tố tháng đang chọn (ví dụ T12) -> luôn hiển thị đầy đủ
        if (dMonth === selectedMonth) return true;

        if (selectedCampaignKeys.includes(d.raw_key)) return true;

        const dRawToken = normalizeCampaignToken(d.raw_key);
        const dDispToken = normalizeCampaignToken(d.display_name);

        for (const rk of activeRawKeys) {
            const rMonth = extractCampaignMonth(rk);
            if (rMonth !== null && dMonth !== null && rMonth !== dMonth) {
                continue;
            }
            if (rk === d.raw_key || rk === d.display_name) return true;
            const rkToken = normalizeCampaignToken(rk);
            if (rkToken && (rkToken === dRawToken || rkToken === dDispToken)) {
                return true;
            }
            const resolved = resolveCanonicalCampaign(rk, campaignDict);
            if (resolved.canonicalKey === d.raw_key) {
                return true;
            }
        }
        return false;
    });

    // Fallback nếu tháng mới chưa có số liệu nạp vào: chỉ hiện các thi đua active không bị gắn tiền tố tháng cũ
    if (matched.length === 0) {
        return campaignDict.filter(d => {
            const r = d.raw_key.toUpperCase();
            const hasOldPrefix = /T\d{1,2}\s*[-_]/.test(r) && !r.includes(`T${selectedMonth}`) && !r.includes(`T0${selectedMonth}`);
            return !hasOldPrefix;
        });
    }

    return matched;
}

/**
 * Trích xuất danh sách đầy đủ nhóm hàng từ data lũy kế (emulationSummary) của ST trong kỳ.
 * Bao gồm cả các nhóm hàng có trong data lũy kế nhưng chưa được khai báo trong campaignDict.
 */
export function extractStoreCumulativeCampaigns(
    storeName: string,
    campaignDict: CampaignDictItem[],
    businessRecords: BusinessDayRecord[],
    stores: StoreItem[],
    selectedMonth: number
): CampaignDictItem[] {
    const isAll = !storeName || storeName === 'ALL' || storeName === 'all';
    const matchedRecords = (businessRecords || []).filter(br => {
        if (isAll) return !/^(tổng|tong)/i.test(br.storeName || '');
        return isStoreMatch(br.storeName || '', storeName, stores);
    });

    if (matchedRecords.length === 0) return [];

    const rawKeysFromStore = new Set<string>();
    matchedRecords.forEach(br => {
        if (!br.emulationSummary) return;
        Object.entries(br.emulationSummary).forEach(([k, v]: [string, any]) => {
            if (k.startsWith('__')) return;
            if (v && (typeof v === 'number' || Number(v?.target) > 0 || Number(v?.actual) > 0 || 'target' in v || 'actual' in v)) {
                rawKeysFromStore.add(k.trim());
            }
        });
    });

    if (rawKeysFromStore.size === 0) return [];

    const resultMap = new Map<string, CampaignDictItem>();
    let synthOrder = 10000;

    rawKeysFromStore.forEach(rk => {
        const rkMonth = extractCampaignMonth(rk);
        if (rkMonth !== null && rkMonth !== selectedMonth) return;

        // Ưu tiên khớp theo bối cảnh selectedMonth để không bị dính nhầm mục T11 khi đang xét T12
        const resolved = resolveCanonicalCampaign(rk, campaignDict, selectedMonth);
        let dictItem = resolved.dictItem || findMatchingDictItem(rk, campaignDict);

        if (dictItem) {
            const dMonth = extractCampaignMonth(dictItem.raw_key) ?? extractCampaignMonth(dictItem.display_name);
            // Nếu dictItem thuộc tháng khác (VD: T11) nhưng data lũy kế tháng này (T12) vẫn có rk -> bỏ qua dictItem cũ và tạo mục cho kỳ này
            if (dMonth !== null && dMonth !== selectedMonth) {
                dictItem = undefined;
            }
        }

        if (dictItem) {
            if (!resultMap.has(dictItem.raw_key)) {
                resultMap.set(dictItem.raw_key, dictItem);
            }
        } else if (!resultMap.has(rk)) {
            resultMap.set(rk, {
                id: `cum_${rk}`,
                raw_key: rk,
                display_name: rk,
                is_active: true,
                order_index: synthOrder++
            } as CampaignDictItem);
        }
    });

    return Array.from(resultMap.values()).sort(
        (a, b) => (a.order_index ?? a.sort_order ?? 9999) - (b.order_index ?? b.sort_order ?? 9999)
    );
}

