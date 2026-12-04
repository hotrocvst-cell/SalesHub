import { supabase } from '../../../core/lib/supabase';
import type { CampaignDictItem, EmployeeItem, StoreItem } from '../../../core/lib/storage';
import { getCampaignLabel, isStoreMatch } from '../../../core/lib/formatters';
import { normalizeCampaignToken } from '../../campaign-summary/utils/campaignSummaryStorage';
import { getStoreCampaignScoreConfig } from '../../../core/lib/storeCampaignScoreService';
import { filterCampaignsByMonth } from './campaignMonthHelper';

/**
 * Tự động gợi ý và bổ sung danh sách thi đua của tháng từ Báo cáo Lũy kế (`daily_business_records.emulation_summary`)
 * khi chương trình không còn đặt tiền tố tháng (ví dụ không có "T12") hoặc chưa có trong từ điển.
 */
export async function resolveMonthCampaignsWithCumulativeReport(params: {
    dictionaryCampaigns: CampaignDictItem[];
    month: number;
    year: number;
    existingTargetKeys: Set<string>;
}): Promise<CampaignDictItem[]> {
    const { dictionaryCampaigns, month, year, existingTargetKeys } = params;
    const cumulativeKeys = new Set<string>();
    const cumulativeTokens = new Set<string>();

    try {
        const { data: recs } = await supabase
            .from('daily_business_records')
            .select('emulation_summary')
            .eq('month', month)
            .eq('year', year);

        if (Array.isArray(recs)) {
            recs.forEach(rec => {
                const summary = rec?.emulation_summary;
                if (!summary || typeof summary !== 'object') return;
                Object.entries(summary).forEach(([k, val]: [string, any]) => {
                    if (k.startsWith('__')) return;
                    if (val && typeof val === 'object') {
                        const cleanKey = k.trim();
                        if (!cleanKey) return;
                        cumulativeKeys.add(cleanKey);
                        const tok = normalizeCampaignToken(cleanKey);
                        if (tok) cumulativeTokens.add(tok);
                    }
                });
            });
        }
    } catch (e) {
        console.warn('Lỗi đọc gợi ý thi đua từ báo cáo lũy kế:', e);
    }

    const matchedDictKeys = new Set<string>(existingTargetKeys);
    dictionaryCampaigns.forEach(c => {
        if (!c.is_active && !existingTargetKeys.has(c.raw_key)) return;
        const cTok = normalizeCampaignToken(c.raw_key) || normalizeCampaignToken(c.display_name);
        if (
            cumulativeKeys.has(c.raw_key) ||
            cumulativeKeys.has(c.display_name) ||
            (cTok && cumulativeTokens.has(cTok))
        ) {
            matchedDictKeys.add(c.raw_key);
        }
    });

    const eligibleCamps = dictionaryCampaigns.filter(
        c => c.is_active || matchedDictKeys.has(c.raw_key)
    );
    const baseMonthCamps = filterCampaignsByMonth(eligibleCamps, month, matchedDictKeys);

    // Bổ sung các chương trình có trong báo cáo lũy kế nhưng chưa được khai báo trong từ điển
    const existingTokensInResult = new Set<string>();
    const existingRawKeysInResult = new Set<string>();
    baseMonthCamps.forEach(c => {
        existingRawKeysInResult.add(c.raw_key);
        const tok = normalizeCampaignToken(c.raw_key) || normalizeCampaignToken(c.display_name);
        if (tok) existingTokensInResult.add(tok);
    });

    const extraFromCumulative: CampaignDictItem[] = [];
    const addedExtraTokens = new Set<string>();
    cumulativeKeys.forEach(rawKey => {
        if (existingRawKeysInResult.has(rawKey)) return;
        const tok = normalizeCampaignToken(rawKey);
        if (tok && (existingTokensInResult.has(tok) || addedExtraTokens.has(tok))) return;
        if (tok) addedExtraTokens.add(tok);
        extraFromCumulative.push({
            id: `cum_${month}_${year}_${rawKey}`,
            raw_key: rawKey,
            display_name: getCampaignLabel(rawKey) || rawKey,
            is_active: true,
            order_index: 9000 + extraFromCumulative.length
        });
    });

    return [...baseMonthCamps, ...extraFromCumulative];
}

/**
 * Tự động phát hiện danh sách các chương trình thi đua mà một ST cụ thể có chỉ tiêu trong tháng
 * Quét từ 3 nguồn:
 * 1. daily_business_records (emulation_summary có target > 0)
 * 2. employee_campaign_targets (đã có chỉ tiêu nhân viên thuộc ST > 0)
 * 3. store_campaign_scores (cấu hình điểm riêng của ST đó)
 */
export async function detectStoreTargetCampaignKeys(params: {
    storeName: string;
    month: number;
    year: number;
    campaigns: CampaignDictItem[];
    campaignTargets: Record<string, Record<string, number>>;
    scopeEmployees: EmployeeItem[];
    storesList?: StoreItem[];
}): Promise<Set<string>> {
    const { storeName, month, year, campaigns, campaignTargets, scopeEmployees, storesList } = params;
    const storeTargetKeys = new Set<string>();

    if (!storeName || storeName === 'all') {
        campaigns.forEach(c => storeTargetKeys.add(c.raw_key));
        return storeTargetKeys;
    }

    // 1. Quét từ employee_campaign_targets đã có của các nhân viên thuộc ST này trong tháng
    scopeEmployees.forEach(emp => {
        const empTargets = campaignTargets[emp.employee_id] || {};
        Object.entries(empTargets).forEach(([k, val]) => {
            if (Number(val) > 0) {
                storeTargetKeys.add(k.trim());
            }
        });
    });

    // 2. Quét từ StoreCampaignScoreConfig (nếu ST đã cấu hình điểm cho các mục)
    try {
        const scoreCfg = getStoreCampaignScoreConfig(storeName, storesList, month, year);
        if (scoreCfg && scoreCfg.campaign_scores) {
            Object.entries(scoreCfg.campaign_scores).forEach(([k, pts]) => {
                if (Number(pts) > 0) {
                    storeTargetKeys.add(k.trim());
                }
            });
        }
    } catch { }

    // 3. Quét từ daily_business_records của ST trong tháng/năm này
    try {
        const { data: recs } = await supabase
            .from('daily_business_records')
            .select('store_name, emulation_summary')
            .eq('month', month)
            .eq('year', year);

        if (Array.isArray(recs) && recs.length > 0) {
            const matchedRecs = recs.filter(r => isStoreMatch(r.store_name, storeName, storesList));
            matchedRecs.forEach(matchedRec => {
                if (matchedRec.emulation_summary && typeof matchedRec.emulation_summary === 'object') {
                    Object.entries(matchedRec.emulation_summary).forEach(([k, val]: [string, any]) => {
                        if (k.startsWith('__')) return;
                        if (val && typeof val === 'object') {
                            const target = Number(val.target) || 0;
                            const actual = Number(val.actual) || 0;
                            if (target > 0 || actual > 0) {
                                storeTargetKeys.add(k.trim());
                            }
                        }
                    });
                }
            });
        }
    } catch (e) {
        console.warn('Lỗi quét emulation_summary từ daily_business_records:', e);
    }

    // 4. Ánh xạ các key tìm được sang danh sách campaigns hiện có qua normalized token
    const matchedRawKeys = new Set<string>();
    const tokenSet = new Set<string>();

    storeTargetKeys.forEach(k => {
        const tok = normalizeCampaignToken(k);
        if (tok) tokenSet.add(tok);
    });

    campaigns.forEach(c => {
        if (storeTargetKeys.has(c.raw_key) || storeTargetKeys.has(c.display_name)) {
            matchedRawKeys.add(c.raw_key);
            return;
        }
        const cTok = normalizeCampaignToken(c.raw_key) || normalizeCampaignToken(c.display_name);
        if (cTok && tokenSet.has(cTok)) {
            matchedRawKeys.add(c.raw_key);
        }
    });

    return matchedRawKeys;
}
