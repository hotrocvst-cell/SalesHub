import { useState, useEffect, useMemo } from 'react';
import {
    fetchStores,
    fetchEmployees,
    fetchEmployeeCampaignTargets,
    fetchBusinessRecords,
    type StoreItem,
    type EmployeeItem,
    type BusinessDayRecord,
    type CampaignDictItem
} from '../../../core/lib/storage';
import {
    syncAndFetchEmployeeDataSessions,
    type EmployeeDataSession
} from '../../employee-cumulative/utils/sessionStorage';
import {
    getShortStoreName,
    getCampaignLabel,
    formatDate,
    formatValue,
    isStoreMatch
} from '../../../core/lib/formatters';
import {
    isEmployeeInStore,
    resolveCanonicalCampaign,
    normalizeCampaignToken
} from '../../campaign-summary/utils/campaignSummaryStorage';
import type { CampaignItem, RevenueItem } from '../utils/dailyReportParsers';
import {
    getCampaignTokens,
    type RemainingProjectedFilter,
    type RemainingCampaignItem,
    type RemainingSortMode,
    type RemainingTargetViewMode
} from '../utils/dailyRemainingUtils';
import type { AssessmentTemplate } from '../../../shared/components/report/ReportAssessmentModal';

interface UseDailyRemainingDataProps {
    selectedStore: string;
    allData: CampaignItem[];
    campaignsDict: CampaignDictItem[];
    currentRevenue?: RevenueItem;
}

export function useDailyRemainingData({
    selectedStore,
    allData,
    campaignsDict,
    currentRevenue
}: UseDailyRemainingDataProps) {
    const now = new Date();
    const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

    // Tính số ngày còn lại trong tháng
    const totalDaysInMonth = useMemo(() => {
        return new Date(selectedYear, selectedMonth, 0).getDate();
    }, [selectedMonth, selectedYear]);

    const initialCurrentDay = useMemo(() => {
        if (now.getMonth() + 1 === selectedMonth && now.getFullYear() === selectedYear) {
            return now.getDate();
        }
        return 1;
    }, [selectedMonth, selectedYear]);

    const [remainingDays, setRemainingDays] = useState<number>(() => {
        return Math.max(1, totalDaysInMonth - initialCurrentDay + 1);
    });

    useEffect(() => {
        setRemainingDays(Math.max(1, totalDaysInMonth - initialCurrentDay + 1));
    }, [totalDaysInMonth, initialCurrentDay]);

    const [showCompletedCampaigns, setShowCompletedCampaigns] = useState<boolean>(false);
    const [projectedFilter, setProjectedFilter] = useState<RemainingProjectedFilter>('ALL');
    const [sortMode, setSortMode] = useState<RemainingSortMode>(() => {
        try {
            return (localStorage.getItem('saleshub_remaining_sort_mode') as RemainingSortMode) || 'REALTIME';
        } catch {
            return 'REALTIME';
        }
    });

    const handleSetSortMode = (mode: RemainingSortMode) => {
        setSortMode(mode);
        try {
            localStorage.setItem('saleshub_remaining_sort_mode', mode);
        } catch {
            // ignore
        }
    };

    const [targetViewMode, setTargetViewMode] = useState<RemainingTargetViewMode>(() => {
        try {
            const saved = localStorage.getItem('saleshub_remaining_target_view_mode');
            return saved === 'OVERALL_COMBINED' ? 'OVERALL_COMBINED' : 'DAILY_AVG';
        } catch {
            return 'DAILY_AVG';
        }
    });

    const handleSetTargetViewMode = (mode: RemainingTargetViewMode) => {
        setTargetViewMode(mode);
        try {
            localStorage.setItem('saleshub_remaining_target_view_mode', mode);
        } catch {
            // ignore
        }
    };
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [employees, setEmployees] = useState<EmployeeItem[]>([]);
    const [sessions, setSessions] = useState<EmployeeDataSession[]>([]);
    const [businessRecords, setBusinessRecords] = useState<BusinessDayRecord[]>([]);
    const [targetsMap, setTargetsMap] = useState<Record<string, Record<string, number>>>({});
    const [isLoadingSystem, setIsLoadingSystem] = useState<boolean>(false);

    // Tải dữ liệu nền từ Supabase
    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            setIsLoadingSystem(true);
            try {
                const [storesRes, targetsRes, empsRes, sessionsRes, bRecsRes] = await Promise.all([
                    fetchStores(),
                    fetchEmployeeCampaignTargets(selectedMonth, selectedYear),
                    fetchEmployees(),
                    syncAndFetchEmployeeDataSessions({ month: selectedMonth, year: selectedYear }),
                    fetchBusinessRecords(selectedMonth, selectedYear)
                ]);

                if (!isMounted) return;
                if (storesRes.success && storesRes.data) setStores(storesRes.data);
                if (empsRes.success && empsRes.data) setEmployees(empsRes.data);
                if (bRecsRes && bRecsRes.success && bRecsRes.data) setBusinessRecords(bRecsRes.data);

                const tMap: Record<string, Record<string, number>> = {};
                if (targetsRes.success && targetsRes.data) {
                    targetsRes.data.forEach((row: any) => {
                        const empId = String(row.employee_id || '').trim();
                        const rawKey = String(row.raw_key || '').trim();
                        if (empId && rawKey) {
                            if (!tMap[empId]) tMap[empId] = {};
                            tMap[empId][rawKey] = Number(row.target_value) || 0;
                        }
                    });
                }
                setTargetsMap(tMap);

                const validSessions = (sessionsRes || []).filter(s =>
                    (s.session_type === 'REVENUE_CAMPAIGN' || s.session_type === 'FULL_SYNC') &&
                    s.records && s.records.length > 0
                );
                setSessions(validSessions);
            } catch (err) {
                console.error('Lỗi tải dữ liệu hệ thống lũy kế:', err);
            } finally {
                if (isMounted) setIsLoadingSystem(false);
            }
        };

        load();
        return () => {
            isMounted = false;
        };
    }, [selectedMonth, selectedYear]);

    // Bản đồ nhân viên -> ST
    const empStoreMap = useMemo(() => {
        const map: Record<string, string> = {};
        employees.forEach(e => {
            if (e.employee_id) map[e.employee_id.trim()] = e.store_name || '';
        });
        return map;
    }, [employees]);

    // Lọc các bản ghi kinh doanh mới nhất theo từng ST
    const matchedBusinessRecords = useMemo<BusinessDayRecord[]>(() => {
        if (!businessRecords || businessRecords.length === 0) return [];
        const sorted = [...businessRecords].sort((a, b) => b.reportDate.localeCompare(a.reportDate));

        if (selectedStore === 'Tổng') {
            const storeLatestMap = new Map<string, BusinessDayRecord>();
            sorted.forEach(r => {
                const sName = (r.storeName || '').trim();
                if (!sName || /^(tổng|tong)/i.test(sName)) return;
                const short = getShortStoreName(sName);
                if (!storeLatestMap.has(short)) storeLatestMap.set(short, r);
            });
            return Array.from(storeLatestMap.values());
        } else {
            const storeRecs = sorted.filter(r => isStoreMatch(r.storeName, selectedStore, stores));
            return storeRecs.length > 0 ? [storeRecs[0]] : [];
        }
    }, [businessRecords, selectedStore, stores]);

    // Lọc phiên nhân viên mới nhất của từng ST
    const activeSessions = useMemo<EmployeeDataSession[]>(() => {
        const sorted = [...sessions].sort((a, b) => {
            const dateA = a.report_date || a.created_at || '';
            const dateB = b.report_date || b.created_at || '';
            return dateB.localeCompare(dateA);
        });

        const storeLatestMap = new Map<string, EmployeeDataSession>();
        if (selectedStore === 'Tổng') {
            sorted.forEach(s => {
                const st = s.store_name?.trim() || '';
                if (st && st !== 'Toàn Cụm ST' && !storeLatestMap.has(st)) {
                    storeLatestMap.set(st, s);
                }
            });
        } else {
            sorted.forEach(s => {
                const st = s.store_name?.trim() || '';
                if (st && isStoreMatch(st, selectedStore, stores) && !storeLatestMap.has(st)) {
                    storeLatestMap.set(st, s);
                }
            });
        }
        return Array.from(storeLatestMap.values());
    }, [sessions, selectedStore, stores]);

    // Thông tin tóm tắt kết nối Cloud
    const sessionSummaryInfo = useMemo(() => {
        const bRecDates = Array.from(new Set(matchedBusinessRecords.map(r => r.reportDate).filter(Boolean)));
        const bRecDateStr = bRecDates.length > 0 ? bRecDates.map(d => formatDate(d)).join(', ') : '';

        if (matchedBusinessRecords.length === 0 && activeSessions.length === 0) {
            return {
                title: 'Chưa có dữ liệu lũy kế',
                detail: `Chưa tìm thấy dữ liệu lũy kế cho kỳ Tháng ${selectedMonth}/${selectedYear} (${selectedStore === 'Tổng' ? 'Toàn Cụm' : selectedStore}). Target ngày sẽ tạm thời dùng số chuẩn Realtime.`,
                isReady: false
            };
        }
        const dates = bRecDateStr || Array.from(new Set(activeSessions.map(s => s.report_date).filter(Boolean))).join(', ');
        const totalEmps = activeSessions.reduce((sum, s) => sum + (s.employee_count || (s.records ? s.records.length : 0)), 0);
        const storeNames = selectedStore === 'Tổng' ? 'Toàn Cụm ST' : selectedStore;
        return {
            title: matchedBusinessRecords.length > 0
                ? `Đã kết nối số liệu lũy kế ST (${matchedBusinessRecords.length} đơn vị)`
                : `Đã kết nối ${activeSessions.length} phiên lũy kế`,
            detail: `Chốt ngày: ${dates || 'Gần nhất'} • ${storeNames}${totalEmps > 0 ? ` (${totalEmps} nhân sự)` : ''}`,
            isReady: true
        };
    }, [matchedBusinessRecords, activeSessions, selectedMonth, selectedYear, selectedStore]);

    // Helper trích xuất canonicalKey chuẩn cho từng hạng mục thi đua
    const getCanonicalId = (rawKey: string): string => {
        if (!rawKey) return '';
        const resolved = resolveCanonicalCampaign(rawKey, campaignsDict);
        if (resolved?.canonicalKey) return resolved.canonicalKey;
        const label = getCampaignLabel(rawKey, campaignsDict);
        if (label) return label;
        return rawKey.trim();
    };

    // Tổng hợp [canonicalKey] -> { monthTarget, cumulativeActual, rawPctDK }
    const storeCumulativeMap = useMemo(() => {
        const canonicalBuckets = new Map<string, {
            monthTarget: number;
            cumulativeActual: number;
            rawPctDK?: number;
            allTokens: Set<string>;
            source: 'BUSINESS_RECORD' | 'EMPLOYEE_SESSIONS';
        }>();

        // 1. ƯU TIÊN SỐ 1: daily_business_records của ST
        if (matchedBusinessRecords.length > 0) {
            matchedBusinessRecords.forEach(br => {
                if (!br.emulationSummary) return;
                Object.entries(br.emulationSummary).forEach(([rawKey, emu]: [string, any]) => {
                    if (rawKey.startsWith('__')) return;
                    const tVal = Number(emu?.target) || 0;
                    const aVal = Number(emu?.actual) || 0;
                    const dkVal = typeof emu?.pctDK === 'number' ? emu.pctDK : undefined;
                    if (tVal <= 0 && aVal <= 0) return;

                    const canonicalId = getCanonicalId(rawKey);
                    const tokens = getCampaignTokens(rawKey, campaignsDict);
                    let matchedKey: string | null = null;
                    if (canonicalBuckets.has(canonicalId)) {
                        matchedKey = canonicalId;
                    } else {
                        for (const [bKey, b] of canonicalBuckets.entries()) {
                            if (tokens.some(t => b.allTokens.has(t))) {
                                matchedKey = bKey;
                                break;
                            }
                        }
                    }

                    if (!matchedKey) {
                        matchedKey = canonicalId;
                        canonicalBuckets.set(matchedKey, {
                            monthTarget: 0,
                            cumulativeActual: 0,
                            rawPctDK: undefined,
                            allTokens: new Set(tokens),
                            source: 'BUSINESS_RECORD'
                        });
                    }

                    const b = canonicalBuckets.get(matchedKey)!;
                    tokens.forEach(t => b.allTokens.add(t));
                    b.allTokens.add(normalizeCampaignToken(matchedKey));
                    b.monthTarget += tVal;
                    b.cumulativeActual += aVal;
                    if (matchedBusinessRecords.length === 1 && dkVal !== undefined) {
                        b.rawPctDK = dkVal;
                    }
                    b.source = 'BUSINESS_RECORD';
                });
            });
        }

        // 2. DỰ PHÒNG (Fallback): Chỉ đối với các thi đua KHÔNG CÓ trong daily_business_records
        activeSessions.forEach(sess => {
            (sess.records || []).forEach(r => {
                if (!r.campaigns) return;
                Object.entries(r.campaigns).forEach(([rawKey, val]) => {
                    const valNum = Number(val) || 0;
                    if (valNum <= 0) return;

                    const canonicalId = getCanonicalId(rawKey);
                    const tokens = getCampaignTokens(rawKey, campaignsDict);
                    let matchedKey: string | null = null;
                    if (canonicalBuckets.has(canonicalId)) {
                        matchedKey = canonicalId;
                    } else {
                        for (const [bKey, b] of canonicalBuckets.entries()) {
                            if (tokens.some(t => b.allTokens.has(t))) {
                                matchedKey = bKey;
                                break;
                            }
                        }
                    }

                    if (matchedKey && canonicalBuckets.get(matchedKey)?.source === 'BUSINESS_RECORD') {
                        return;
                    }

                    if (!matchedKey) {
                        matchedKey = canonicalId;
                        canonicalBuckets.set(matchedKey, {
                            monthTarget: 0,
                            cumulativeActual: 0,
                            allTokens: new Set(tokens),
                            source: 'EMPLOYEE_SESSIONS'
                        });
                    }

                    const b = canonicalBuckets.get(matchedKey)!;
                    tokens.forEach(t => b.allTokens.add(t));
                    b.allTokens.add(normalizeCampaignToken(matchedKey));
                    b.cumulativeActual += valNum;
                });
            });
        });

        // Tính Target Tháng từ targetsMap cho các bucket fallback
        Object.entries(targetsMap).forEach(([empId, empTargets]) => {
            let isEmpMatch = true;
            if (selectedStore !== 'Tổng') {
                isEmpMatch = isEmployeeInStore(empId, selectedStore, empStoreMap, undefined, stores) ||
                    activeSessions.some(s => (s.records || []).some(r => r.employee_id === empId));
            }

            if (isEmpMatch) {
                Object.entries(empTargets).forEach(([rawKey, targetVal]) => {
                    const tVal = Number(targetVal) || 0;
                    if (tVal <= 0) return;

                    const canonicalId = getCanonicalId(rawKey);
                    const tokens = getCampaignTokens(rawKey, campaignsDict);
                    let matchedKey: string | null = null;
                    if (canonicalBuckets.has(canonicalId)) {
                        matchedKey = canonicalId;
                    } else {
                        for (const [bKey, b] of canonicalBuckets.entries()) {
                            if (tokens.some(t => b.allTokens.has(t))) {
                                matchedKey = bKey;
                                break;
                            }
                        }
                    }

                    if (matchedKey && canonicalBuckets.get(matchedKey)?.source === 'BUSINESS_RECORD') {
                        return;
                    }

                    if (!matchedKey) {
                        matchedKey = canonicalId;
                        canonicalBuckets.set(matchedKey, {
                            monthTarget: 0,
                            cumulativeActual: 0,
                            allTokens: new Set(tokens),
                            source: 'EMPLOYEE_SESSIONS'
                        });
                    }

                    const b = canonicalBuckets.get(matchedKey)!;
                    tokens.forEach(t => b.allTokens.add(t));
                    b.allTokens.add(normalizeCampaignToken(matchedKey));
                    b.monthTarget += tVal;
                });
            }
        });

        // Token lookup map
        const tokenMap = new Map<string, { monthTarget: number; cumulativeActual: number; rawPctDK?: number; canonicalKey: string }>();
        for (const [bKey, bucket] of canonicalBuckets.entries()) {
            const data = {
                monthTarget: Number(bucket.monthTarget.toFixed(2)),
                cumulativeActual: Number(bucket.cumulativeActual.toFixed(2)),
                rawPctDK: bucket.rawPctDK,
                canonicalKey: bKey
            };
            tokenMap.set(bKey, data);
            const normKey = normalizeCampaignToken(bKey);
            if (normKey) tokenMap.set(normKey, data);
            for (const t of bucket.allTokens) {
                tokenMap.set(t, data);
            }
        }

        return { tokenMap, canonicalBuckets };
    }, [matchedBusinessRecords, activeSessions, targetsMap, campaignsDict, selectedStore, empStoreMap, stores]);

    const hasCumulativeData = storeCumulativeMap.canonicalBuckets.size > 0;

    const filteredRealtime = useMemo(() => {
        return allData.filter(d => {
            if (selectedStore === 'Tổng') return d.shortName === 'Tổng' || d.store === 'Tổng';
            return isStoreMatch(d.shortName, selectedStore, stores) ||
                isStoreMatch(d.store, selectedStore, stores) ||
                d.shortName.toLowerCase() === selectedStore.toLowerCase() ||
                d.store.toLowerCase().includes(selectedStore.toLowerCase());
        });
    }, [allData, selectedStore, stores]);

    const hasRealtimeData = filteredRealtime.length > 0 || Boolean(currentRevenue && (currentRevenue.rev > 0 || currentRevenue.rawRev > 0));

    // Số ngày đã trôi qua theo dữ liệu lũy kế (dùng tính Dự kiến %HT lũy kế)
    const elapsedCumulativeDays = useMemo(() => {
        const latestDateStr = matchedBusinessRecords[0]?.reportDate || activeSessions[0]?.report_date || '';
        const dayMatch = latestDateStr.match(/^\d{4}-\d{2}-(\d{2})/);
        if (dayMatch) {
            return Math.max(1, Math.min(totalDaysInMonth, parseInt(dayMatch[1], 10)));
        }
        return Math.max(1, totalDaysInMonth - remainingDays);
    }, [matchedBusinessRecords, activeSessions, totalDaysInMonth, remainingDays]);

    // Ghép nối dữ liệu Realtime và tính toán Target Ngày + Mục tiêu chung (LK + RT)
    const processedCampaigns = useMemo<RemainingCampaignItem[]>(() => {
        const { tokenMap, canonicalBuckets } = storeCumulativeMap;
        const safeDays = Math.max(1, remainingDays);

        const calcProjectedCumPct = (monthTarget: number, cumulativeActual: number, rawPctDK?: number, fallbackPct: number = 0) => {
            if (rawPctDK !== undefined && rawPctDK > 0) return Number(rawPctDK.toFixed(1));
            if (monthTarget > 0) {
                return Number((((cumulativeActual / Math.max(1, elapsedCumulativeDays)) * totalDaysInMonth) / monthTarget * 100).toFixed(1));
            }
            return fallbackPct;
        };

        // Nếu Realtime để trống nhưng có Lũy kế mới nhất -> dựng danh sách mục tiêu cho ngày mới từ Lũy kế
        if (filteredRealtime.length === 0 && canonicalBuckets.size > 0) {
            const items: RemainingCampaignItem[] = [];
            for (const [bKey, bucket] of canonicalBuckets.entries()) {
                const monthTarget = Number(bucket.monthTarget.toFixed(2));
                const cumulativeActual = Number(bucket.cumulativeActual.toFixed(2));
                // Loại bỏ NH không có mục tiêu tháng
                if (monthTarget <= 0) continue;

                const remainingTarget = Math.max(0, Number((monthTarget - cumulativeActual).toFixed(2)));
                const isMonthCompleted = monthTarget > 0 && cumulativeActual >= monthTarget;
                const requiredDailyAverage = Number((remainingTarget / safeDays).toFixed(1));
                const monthPctHT = monthTarget > 0 ? Number(((cumulativeActual / monthTarget) * 100).toFixed(1)) : 0;
                const projectedCumulativePctHT = calcProjectedCumPct(monthTarget, cumulativeActual, bucket.rawPctDK, monthPctHT);
                const label = getCampaignLabel(bKey, campaignsDict) || bKey;

                items.push({
                    store: selectedStore,
                    shortName: getShortStoreName(selectedStore),
                    label,
                    rawHeader: bKey,
                    target: requiredDailyAverage,
                    actual: 0,
                    pctHT: 0,
                    pctDK: 0,
                    monthTarget,
                    cumulativeActual,
                    monthPctHT,
                    projectedCumulativePctHT,
                    remainingTarget,
                    isMonthCompleted,
                    requiredDailyAverage,
                    appliedDailyTarget: requiredDailyAverage,
                    appliedRuleReason: 'RULE_3_DAILY_AVERAGE',
                    appliedPctHT: 0,
                    appliedShortage: requiredDailyAverage,
                    combinedActual: cumulativeActual,
                    combinedPctHT: monthPctHT,
                    combinedRemaining: remainingTarget,
                    combinedDailyAverage: requiredDailyAverage
                });
            }
            return items;
        }

        return filteredRealtime.map(camp => {
            let cumData: { monthTarget: number; cumulativeActual: number; rawPctDK?: number } | undefined;

            // 1. Kiểm tra trực tiếp theo canonical key trong canonicalBuckets
            const campCanonical = getCanonicalId(camp.rawHeader || '') || getCanonicalId(camp.label) || camp.label;
            if (canonicalBuckets.has(campCanonical)) {
                const b = canonicalBuckets.get(campCanonical)!;
                cumData = { monthTarget: b.monthTarget, cumulativeActual: b.cumulativeActual, rawPctDK: b.rawPctDK };
            }

            // 2. Tìm theo các token chính xác trong tokenMap (không dùng fuzzy substring includes)
            if (!cumData) {
                const searchTokens = new Set<string>();
                if (campCanonical) {
                    const norm = normalizeCampaignToken(campCanonical);
                    if (norm) searchTokens.add(norm);
                }
                getCampaignTokens(camp.label, campaignsDict).forEach(t => searchTokens.add(t));
                if (camp.rawHeader) {
                    getCampaignTokens(camp.rawHeader, campaignsDict).forEach(t => searchTokens.add(t));
                }

                for (const t of searchTokens) {
                    if (tokenMap.has(t)) {
                        cumData = tokenMap.get(t);
                        break;
                    }
                }
            }

            const D = camp.target;
            const actual = camp.actual;

            let monthTarget = 0;
            let cumulativeActual = 0;
            let remainingTarget = 0;
            let isMonthCompleted = false;
            let requiredDailyAverage = 0;
            let appliedDailyTarget = D;
            let appliedRuleReason: RemainingCampaignItem['appliedRuleReason'] = 'NO_CUMULATIVE';

            if (cumData && cumData.monthTarget > 0) {
                monthTarget = cumData.monthTarget;
                cumulativeActual = cumData.cumulativeActual;
                remainingTarget = Math.max(0, Number((monthTarget - cumulativeActual).toFixed(2)));
                isMonthCompleted = cumulativeActual >= monthTarget;
                requiredDailyAverage = Number((remainingTarget / safeDays).toFixed(1));

                // 3 Quy tắc xác định Target ngày
                if (requiredDailyAverage > 2 * D && D > 0) {
                    appliedDailyTarget = D;
                    appliedRuleReason = 'RULE_1_CAP_200';
                } else if (remainingTarget < D) {
                    appliedDailyTarget = remainingTarget;
                    appliedRuleReason = 'RULE_2_REMAINING_LESS';
                } else {
                    appliedDailyTarget = requiredDailyAverage;
                    appliedRuleReason = 'RULE_3_DAILY_AVERAGE';
                }
            }

            const safeTarget = Math.max(1, appliedDailyTarget);
            const appliedPctHT = Number(((actual / safeTarget) * 100).toFixed(1));
            const appliedShortage = Math.max(0, Number((safeTarget - actual).toFixed(2)));
            const monthPctHT = monthTarget > 0 ? Number(((cumulativeActual / monthTarget) * 100).toFixed(1)) : 0;

            const combinedActual = Number((cumulativeActual + actual).toFixed(2));
            const combinedPctHT = monthTarget > 0 ? Number(((combinedActual / monthTarget) * 100).toFixed(1)) : appliedPctHT;
            const combinedRemaining = monthTarget > 0
                ? Math.max(0, Number((monthTarget - combinedActual).toFixed(2)))
                : appliedShortage;
            const combinedDailyAverage = Number((combinedRemaining / safeDays).toFixed(1));
            const projectedCumulativePctHT = calcProjectedCumPct(monthTarget, cumulativeActual, cumData?.rawPctDK, appliedPctHT);

            return {
                ...camp,
                monthTarget,
                cumulativeActual,
                monthPctHT,
                projectedCumulativePctHT,
                remainingTarget,
                isMonthCompleted,
                requiredDailyAverage,
                appliedDailyTarget,
                appliedRuleReason,
                appliedPctHT,
                appliedShortage,
                combinedActual,
                combinedPctHT,
                combinedRemaining,
                combinedDailyAverage
            };
        }).filter(item => item.monthTarget > 0 || item.target > 0);
    }, [filteredRealtime, selectedStore, storeCumulativeMap, campaignsDict, remainingDays, elapsedCumulativeDays, totalDaysInMonth]);

    const getMetricPct = (c: RemainingCampaignItem) =>
        !hasRealtimeData && hasCumulativeData
            ? c.monthPctHT
            : targetViewMode === 'OVERALL_COMBINED'
                ? c.combinedPctHT
                : c.appliedPctHT;

    // Danh sách sau khi lọc đã đạt tháng (chưa lọc nhóm đánh giá, dùng để đếm số lượng từng nhóm)
    const baseCampaigns = useMemo(() => {
        const list = showCompletedCampaigns
            ? [...processedCampaigns]
            : processedCampaigns.filter(c => !c.isMonthCompleted);

        return list.sort((a, b) => {
            if (sortMode === 'CUMULATIVE') {
                if (b.monthPctHT !== a.monthPctHT) return b.monthPctHT - a.monthPctHT;
                if (b.cumulativeActual !== a.cumulativeActual) return b.cumulativeActual - a.cumulativeActual;
                return b.appliedPctHT - a.appliedPctHT;
            } else if (targetViewMode === 'OVERALL_COMBINED') {
                if (b.combinedPctHT !== a.combinedPctHT) return b.combinedPctHT - a.combinedPctHT;
                if (b.combinedActual !== a.combinedActual) return b.combinedActual - a.combinedActual;
                return b.monthPctHT - a.monthPctHT;
            } else {
                if (b.appliedPctHT !== a.appliedPctHT) return b.appliedPctHT - a.appliedPctHT;
                if (b.actual !== a.actual) return b.actual - a.actual;
                return b.monthPctHT - a.monthPctHT;
            }
        });
    }, [processedCampaigns, showCompletedCampaigns, sortMode, targetViewMode]);

    const projectedGroupCounts = useMemo(() => {
        let highChance90Plus = 0;
        let near80Plus = 0;
        let slowUnder80 = 0;
        baseCampaigns.forEach(c => {
            if (c.projectedCumulativePctHT >= 90) highChance90Plus++;
            if (c.projectedCumulativePctHT >= 80) near80Plus++;
            else slowUnder80++;
        });
        return {
            ALL: baseCampaigns.length,
            HIGH_CHANCE_90_PLUS: highChance90Plus,
            NEAR_80_PLUS: near80Plus,
            SLOW_UNDER_80: slowUnder80,
        };
    }, [baseCampaigns]);

    // Danh sách hiển thị: Lọc theo Dự kiến %HT lũy kế (>=90% Cơ hội cao, >=80% Cận đích kể cả DK >= 100%, <80% Chậm)
    const displayedCampaigns = useMemo(() => {
        if (projectedFilter === 'HIGH_CHANCE_90_PLUS') {
            return baseCampaigns.filter(c => c.projectedCumulativePctHT >= 90);
        }
        if (projectedFilter === 'NEAR_80_PLUS') {
            return baseCampaigns.filter(c => c.projectedCumulativePctHT >= 80);
        }
        if (projectedFilter === 'SLOW_UNDER_80') {
            return baseCampaigns.filter(c => c.projectedCumulativePctHT < 80);
        }
        return baseCampaigns;
    }, [baseCampaigns, projectedFilter]);

    const completedCount = useMemo(() => {
        return processedCampaigns.filter(c => c.isMonthCompleted).length;
    }, [processedCampaigns]);

    const stats = useMemo(() => {
        const pass = displayedCampaigns.filter(c => getMetricPct(c) >= 100);
        const near = displayedCampaigns.filter(c => getMetricPct(c) >= 80 && getMetricPct(c) < 100);
        const speed = displayedCampaigns.filter(c => getMetricPct(c) >= 50 && getMetricPct(c) < 80);
        const alert = displayedCampaigns.filter(c => getMetricPct(c) < 50);

        return {
            total: displayedCampaigns.length,
            pass,
            near,
            speed,
            alert,
            passRate: displayedCampaigns.length > 0 ? (pass.length / displayedCampaigns.length) * 100 : 0
        };
    }, [displayedCampaigns, targetViewMode, hasRealtimeData, hasCumulativeData]);

    // Mẫu nhận xét Zalo / Messaging App cho Mục Tiêu Còn Lại / Mục Tiêu Ngày Mới
    const remainingAssessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        const storeLabel = (selectedStore === 'Tổng' || selectedStore === 'all')
            ? 'TOÀN CỤM'
            : getShortStoreName(selectedStore);
        const rev = currentRevenue ? currentRevenue.rev : 0;
        const revTarget = currentRevenue ? currentRevenue.target : 0;
        const revPct = revTarget > 0 ? ((rev / revTarget) * 100).toFixed(1) : '0';

        // TRƯỜNG HỢP ĐẶC BIỆT: Dữ liệu Realtime để trống, nhưng có Lũy kế mới nhất -> Mục tiêu cho ngày mới
        if (!hasRealtimeData && hasCumulativeData) {
            const genNewDayText = (type: number) => {
                let t = `🌅 [MỤC TIÊU NGÀY MỚI]\n`;
                t += `🏪 ${storeLabel}\n\n`;
                t += `📅 Ngày: ${formatDate(new Date())} (Còn lại ${remainingDays} ngày)\n`;                
                t += `🏆 Đã hoàn thành: ${completedCount}/${processedCampaigns.length} NH\n`;
                t += `👉 Cần tập trung hôm nay: ${stats.total} NH\n`;

                const totalPending = stats.near.length + stats.speed.length + stats.alert.length;
                if (type === 3) {
                    if (totalPending === 0) {
                        t += `\n🎉 Toàn bộ các chỉ tiêu thi đua tháng đều đã đạt!`;
                    } else {
                        t += `\n🎯 TỔNG QUAN MỤC TIÊU NGÀY MỚI:`;
                        if (stats.near.length > 0) t += `\n- ⚡ SẮP VỀ ĐÍCH THÁNG (≥80%): ${stats.near.length} NH`;
                        if (stats.speed.length > 0) t += `\n- 🔥 CẦN ĐẨY MẠNH (50% - 79%): ${stats.speed.length} NH`;
                        if (stats.alert.length > 0) t += `\n- 🚨 ƯU TIÊN TRỌNG TÂM (<50%): ${stats.alert.length} NH`;
                    }
                } else if (type === 2) {
                    if (totalPending === 0) {
                        t += `\n🎉 Toàn bộ các chỉ tiêu thi đua tháng đều đã đạt!`;
                    } else {
                        t += `\n🎯 TỔNG QUAN MỤC TIÊU NGÀY MỚI:`;
                        if (stats.near.length > 0) {
                            t += `\n\n⚡ SẮP VỀ ĐÍCH THÁNG (≥80%): ${stats.near.length} NH`;
                            stats.near.forEach(c => {
                                t += `\n- ${c.label}: ${formatValue(c.requiredDailyAverage)}/ngày (Còn lại: ${formatValue(c.remainingTarget)} • LK ${c.monthPctHT.toFixed(0)}%)`;
                            });
                        }
                        if (stats.speed.length > 0) {
                            t += `\n\n🔥 CẦN ĐẨY MẠNH (50% - 79%): ${stats.speed.length} NH`;
                            stats.speed.forEach(c => {
                                t += `\n- ${c.label}: ${formatValue(c.requiredDailyAverage)} (Còn tháng: ${formatValue(c.remainingTarget)} • LK ${c.monthPctHT.toFixed(0)}%)`;
                            });
                        }
                        if (stats.alert.length > 0) {
                            t += `\n\n🚨 ƯU TIÊN TRỌNG TÂM (<50%): ${stats.alert.length} NH`;
                            stats.alert.forEach(c => {
                                t += `\n- ${c.label}: ${formatValue(c.requiredDailyAverage)} (Còn tháng: ${formatValue(c.remainingTarget)} • LK ${c.monthPctHT.toFixed(0)}%)`;
                            });
                        }
                    }
                } else {
                    t += `\n🎯 MỤC TIÊU NGÀY MỚI:\n`;
                    displayedCampaigns.forEach(c => {
                        const status = c.monthPctHT >= 100 ? '🏆' : c.monthPctHT >= 80 ? '⚡' : c.monthPctHT >= 50 ? '🔥' : '🚨';
                        t += `${status} ${c.label}: ${formatValue(c.requiredDailyAverage)} (LK ${formatValue(c.cumulativeActual)}/${formatValue(c.monthTarget)} • Còn ${formatValue(c.remainingTarget)})\n`;
                    });
                }
                return t;
            };

            return [
                {
                    id: 3,
                    title: 'Mẫu 1: Mục Tiêu Ngày Mới (Súc Tích)',
                    badge: 'Ngày Mới',
                    content: genNewDayText(3),
                    description: 'Tóm tắt mục tiêu cho ngày mới từ số liệu Lũy kế mới nhất (khi chưa có Realtime)'
                },
                {
                    id: 2,
                    title: 'Mẫu 2: Mục Tiêu Ngày Mới (3 Nhóm)',
                    badge: '3 Nhóm',
                    content: genNewDayText(2),
                    description: 'Phân nhóm ngành hàng cần tập trung cho ngày mới theo tiến độ Lũy kế tháng'
                },
                {
                    id: 4,
                    title: 'Mẫu 3: Mục Tiêu Ngày Mới (Đầy Đủ)',
                    badge: 'Đầy Đủ',
                    content: genNewDayText(4),
                    description: 'Liệt kê đầy đủ mục tiêu TB/ngày và số còn lại tháng cho từng ngành hàng'
                }
            ];
        }

        const isCombinedMode = targetViewMode === 'OVERALL_COMBINED';

        const genText = (type: number) => {
            let t = isCombinedMode
                ? `⚡ [BC REALTIME (LK + RT)] ${storeLabel}\n`
                : `⚡ [BC REALTIME - MỤC TIÊU CÒN LẠI] ${storeLabel}\n`;
            t += `📅 Ngày: ${formatDate(new Date())} (Còn lại ${remainingDays} ngày)\n\n`;
            t += `💰 DTQĐ: ${formatValue(rev)}${revTarget > 0 ? ` / ${formatValue(revTarget)} (${revPct}%)` : ''} triệu\n`;
            if (currentRevenue?.dtTraGop) {
                t += `💳 DT Trả góp: ${formatValue(currentRevenue.dtTraGop)} (${currentRevenue.pctTraGop}%)\n`;
            }
            t += isCombinedMode
                ? `🎯 ĐẠT MỤC TIÊU THÁNG (LK + RT): ${stats.pass.length} / ${stats.total} NH (${stats.passRate.toFixed(0)}%)\n`
                : `🎯 ĐẠT TARGET NGÀY: ${stats.pass.length} / ${stats.total} NH (${stats.passRate.toFixed(0)}%)\n`;

            if (type === 3) {
                const totalFails = stats.near.length + stats.speed.length + stats.alert.length;
                if (totalFails === 0) {
                    t += isCombinedMode
                        ? `\n🎉 Toàn bộ các chỉ tiêu thi đua đã hoàn thành mục tiêu tháng (LK + RT)!`
                        : `\n🎉 Toàn bộ các chỉ tiêu thi đua đều đạt target ngày!`;
                } else {
                    t += `\n📊 TỔNG HỢP CHƯA ĐẠT (${totalFails} NH):`;
                    if (stats.near.length > 0) t += `\n- ⚡ CẬN ĐÍCH (80-99%): ${stats.near.length} NH`;
                    if (stats.speed.length > 0) t += `\n- 🔥 CẦN TĂNG TỐC (50-79%): ${stats.speed.length} NH`;
                    if (stats.alert.length > 0) t += `\n- 🚨 NGUY HIỂM (<50%): ${stats.alert.length} NH`;
                }
            } else if (type === 2) {
                const totalFails = stats.near.length + stats.speed.length + stats.alert.length;
                if (totalFails === 0) {
                    t += isCombinedMode
                        ? `\n🎉 Toàn bộ các chỉ tiêu thi đua đã hoàn thành mục tiêu tháng (LK + RT)!`
                        : `\n🎉 Toàn bộ các chỉ tiêu thi đua đều đạt target ngày!`;
                } else {
                    t += `\n📊 CHI TIẾT CHƯA ĐẠT (${totalFails} NH):`;
                    const renderLine = (c: RemainingCampaignItem) => isCombinedMode
                        ? `\n- ${c.label}: còn ${formatValue(c.combinedRemaining)}\n(LK+RT: ${formatValue(c.combinedActual)}/${formatValue(c.monthTarget)} • ${c.combinedPctHT.toFixed(0)}%)\n`
                        : `\n- ${c.label}: thiếu ${formatValue(c.appliedShortage)} (${c.appliedPctHT.toFixed(0)}%)`;

                    if (stats.near.length > 0) {
                        t += `\n\n⚡ CẬN ĐÍCH (80-99%): ${stats.near.length} NH`;
                        stats.near.forEach(c => { t += renderLine(c); });
                    }
                    if (stats.speed.length > 0) {
                        t += `\n\n🔥 CẦN TĂNG TỐC (50-79%): ${stats.speed.length} NH`;
                        stats.speed.forEach(c => { t += renderLine(c); });
                    }
                    if (stats.alert.length > 0) {
                        t += `\n\n🚨 NGUY HIỂM (<50%): ${stats.alert.length} NH`;
                        stats.alert.forEach(c => { t += renderLine(c); });
                    }
                }
            } else {
                t += `\n📋 TIẾN ĐỘ CHI TIẾT:\n`;
                displayedCampaigns.forEach(c => {
                    if (isCombinedMode) {
                        const status = c.combinedPctHT >= 100 ? '✅' : c.combinedPctHT >= 80 ? '⚡' : '⚠️';
                        t += `${status} ${c.label}: LK+RT ${formatValue(c.combinedActual)}/${formatValue(c.monthTarget)} (${c.combinedPctHT.toFixed(0)}%) • Còn ${formatValue(c.combinedRemaining)}\n`;
                    } else {
                        const status = c.appliedPctHT >= 100 ? '✅' : c.appliedPctHT >= 80 ? '⚡' : '⚠️';
                        t += `${status} ${c.label}: ${c.actual}/${c.appliedDailyTarget} (${c.appliedPctHT.toFixed(0)}%)\n`;
                    }
                });
            }
            return t;
        };

        return [
            {
                id: 3,
                title: 'Mẫu 1: Tổng Quát Súc Tích',
                badge: 'Súc Tích',
                content: genText(3),
                description: isCombinedMode
                    ? 'Tóm tắt nhanh tiến độ mục tiêu chung (Lũy kế + Realtime)'
                    : 'Tóm tắt nhanh số lượng ngành hàng theo 3 mức tiến độ ngày'
            },
            {
                id: 2,
                title: 'Mẫu 2: Chi Tiết 3 Nhóm',
                badge: '3 Nhóm',
                content: genText(2),
                description: isCombinedMode
                    ? 'Liệt kê chi tiết số còn phải thực hiện theo mục tiêu chung (LK + RT)'
                    : 'Liệt kê chi tiết các ngành hàng theo từng nhóm phân loại tiến độ ngày'
            },
            {
                id: 4,
                title: 'Mẫu 3: Chi Tiết Toàn Bộ',
                badge: 'Đầy Đủ',
                content: genText(4),
                description: isCombinedMode
                    ? 'Báo cáo toàn diện cộng dồn Lũy kế + Realtime và số còn lại'
                    : 'Báo cáo toàn diện kết quả ngày theo Target thông minh'
            }
        ];
    }, [selectedStore, currentRevenue, remainingDays, stats, displayedCampaigns, targetViewMode, hasRealtimeData, hasCumulativeData, completedCount, processedCampaigns.length]);

    return {
        selectedMonth,
        setSelectedMonth,
        selectedYear,
        setSelectedYear,
        remainingDays,
        setRemainingDays,
        showCompletedCampaigns,
        setShowCompletedCampaigns,
        projectedFilter,
        setProjectedFilter,
        projectedGroupCounts,
        sortMode,
        setSortMode: handleSetSortMode,
        targetViewMode,
        setTargetViewMode: handleSetTargetViewMode,
        hasRealtimeData,
        hasCumulativeData,
        stores,
        isLoadingSystem,
        sessionSummaryInfo,
        displayedCampaigns,
        completedCount,
        stats,
        remainingAssessmentTemplates
    };
}
