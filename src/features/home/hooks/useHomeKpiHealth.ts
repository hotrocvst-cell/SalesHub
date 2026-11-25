import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../../shared/contexts/AuthContext';
import {
    fetchBusinessRecords,
    fetchCampaignDictionary,
    fetchStores,
    fetchEmployees,
    fetchEmployeeRevenueTargets,
    fetchEmployeeCampaignTargets,
    type BusinessDayRecord,
    type StoreItem
} from '../../../core/lib/storage';
import { fetchClusterTargetConfigPackage } from '../../cluster-report/services/clusterTargetService';
import { extractStoreRevenueDetailsWithReal } from '../../cluster-report/utils/revenueExtractor';
import { syncAndFetchEmployeeDataSessions } from '../../employee-cumulative/utils/sessionStorage';
import {
    getStoreOperatingConfig,
    getTopBotConfig,
    syncPerformanceConfigsFromCloud
} from '../../employee-performance/utils/performanceConfig';
import {
    getStoreCampaignScoreConfig,
    getCampaignPoints,
    syncStoreCampaignScoresFromCloud
} from '../../../core/lib/storeCampaignScoreService';
import {
    fetchEmployeeRescueConfig,
    evaluateEmployeeRescue
} from '../../employee-ranking/services/employeeRescueService';
import { fetchCampaignOffsets } from '../../campaign-offset/services/campaignOffsetService';
import { fetchEmployeeBonuses } from '../../../core/lib/employeeBonusService';
import { resolveCanonicalCampaign, normalizeCampaignToken } from '../../campaign-summary/utils/campaignSummaryStorage';
import { getShortStoreName, isStoreMatch } from '../../../core/lib/formatters';
import { GUEST_DEMO_STORE, isGuestDemoStore, isDemoDateAllowed } from '../../../core/lib/guestDemoStoreService';

export interface ManagerKpiHealthData {
    mode: 'MANAGER';
    scopeLabel: string;
    reportDate: string;
    totalRevQd: number;
    totalTarget: number;
    completionRate: number;
    forecastRate: number;
    healthStatus: 'GOOD' | 'WARN' | 'DANGER';
    latestDayRevQd: number;
    requiredDailyPace: number;
    achievedCampaigns: number;
    forecastAchievedCampaigns: number;
    totalCampaigns: number;
    installmentRate: number;
    installmentRev: number;
}

export interface StaffKpiHealthData {
    mode: 'STAFF';
    employeeId: string;
    employeeName: string;
    storeLabel: string;
    reportDate: string;
    revenueRank: number;
    emulationRank: number;
    totalRankedEmployees: number;
    evaluationLabel: string;
    badgeVariant: 'safe' | 'rescued_rev' | 'rescued_emu' | 'thai_san' | 'warning';
    revenueQd: number;
    revenueTarget: number;
    completionRate: number;
    remainingToTarget: number;
    installmentRate: number;
    scoringMode: 'POINTS' | 'COUNT';
    achievedCampaigns: number;
    forecastAchievedCampaigns: number;
    totalAssignedCampaigns: number;
    pointsAchieved: number;
    pointsTotal: number;
    workHours: number;
    productivityPerHour: number;
}

export type HomeKpiHealthData = ManagerKpiHealthData | StaffKpiHealthData;

const toMillion = (val: number) => (val >= 100_000 ? val / 1_000_000 : val > 0 && val < 20 ? val * 1000 : val);

export function useHomeKpiHealth() {
    const { currentUser, isAdmin, canAccessStore, isAuthenticated } = useAuth();
    const isGuest = Boolean(currentUser?.is_guest);
    const isStaff = currentUser?.role === 'NHAN_VIEN' && !isAdmin;

    const [stores, setStores] = useState<StoreItem[]>([]);
    // Mặc định ST base của tài khoản (nếu có); Admin không gắn ST cố định mới mặc định 'all'
    const [selectedStore, setSelectedStore] = useState<string>(() => {
        if (currentUser?.store_name) return currentUser.store_name;
        return 'all';
    });

    const [data, setData] = useState<HomeKpiHealthData | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    // Tải danh sách ST và đồng bộ mặc định ST base khi đổi user / impersonate
    useEffect(() => {
        if (!isAuthenticated) return;
        fetchStores().then(res => {
            if (res.success && res.data) {
                setStores(res.data);
            }
        });
    }, [isAuthenticated]);

    const allowedStores = useMemo(() => {
        if (isGuest) {
            return stores.filter(s => isGuestDemoStore(s.name) || isStoreMatch(s.name, GUEST_DEMO_STORE, stores));
        }
        if (isAdmin) return stores;
        return stores.filter(s => canAccessStore(s.name) || canAccessStore(getShortStoreName(s.name)));
    }, [stores, isGuest, isAdmin, canAccessStore]);

    useEffect(() => {
        if (!currentUser) return;
        if (isGuest) {
            setSelectedStore(GUEST_DEMO_STORE);
            return;
        }
        if (currentUser.store_name) {
            const matched = allowedStores.find(s => isStoreMatch(s.name, currentUser.store_name!, stores));
            setSelectedStore(matched ? matched.name : currentUser.store_name);
        } else if (isAdmin) {
            setSelectedStore('all');
        } else if (allowedStores.length > 0) {
            setSelectedStore(allowedStores[0].name);
        }
    }, [currentUser?.id, currentUser?.store_name, currentUser?.role, isGuest, isAdmin, allowedStores.length]);

    const loadKpiData = useCallback(async () => {
        if (!isAuthenticated || !currentUser) {
            setData(null);
            setLoading(false);
            return;
        }

        setLoading(true);
        const now = new Date();
        const month = isGuest ? 10 : now.getMonth() + 1;
        const year = isGuest ? 2026 : now.getFullYear();

        try {
            if (!isStaff) {
                // =========================================================
                // 1. NHÓM ADMIN / QUẢN LÝ / TRƯỞNG CA: SỨC KHỎE CỤM / ST
                // =========================================================
                const [recordsRes, campRes, targetPkg] = await Promise.all([
                    fetchBusinessRecords(month, year),
                    fetchCampaignDictionary(),
                    fetchClusterTargetConfigPackage(month, year)
                ]);

                const allRecords: BusinessDayRecord[] = recordsRes.success && recordsRes.data ? recordsRes.data : [];
                const activeCampaigns = (campRes.success && campRes.data ? campRes.data : []).filter(c => c.is_active);
                const targetConfigs = targetPkg.items || [];

                const filteredRecords = allRecords.filter(r => {
                    if (!r.storeName || /^(tổng|tong|toàn cụm)/i.test(r.storeName.trim())) return false;
                    if (isGuest) {
                        return (
                            (isGuestDemoStore(r.storeName) || isStoreMatch(r.storeName, GUEST_DEMO_STORE) || isStoreMatch(r.storeName, '838679')) &&
                            isDemoDateAllowed(r.reportDate)
                        );
                    }
                    // Lọc theo phân quyền trước
                    if (!isAdmin && !canAccessStore(r.storeName) && !canAccessStore(getShortStoreName(r.storeName))) {
                        return false;
                    }
                    // Lọc theo ST đang chọn trên bộ lọc
                    if (selectedStore && selectedStore !== 'all') {
                        return isStoreMatch(r.storeName, selectedStore, stores) ||
                            getShortStoreName(r.storeName) === getShortStoreName(selectedStore);
                    }
                    return true;
                });

                const defaultScopeLabel =
                    selectedStore && selectedStore !== 'all'
                        ? `ST ${getShortStoreName(selectedStore)}`
                        : isAdmin
                        ? 'Toàn Cụm'
                        : `${allowedStores.length || 1} ST phụ trách`;

                if (filteredRecords.length === 0) {
                    setData({
                        mode: 'MANAGER',
                        scopeLabel: defaultScopeLabel,
                        reportDate: '',
                        totalRevQd: 0,
                        totalTarget: 0,
                        completionRate: 0,
                        forecastRate: 0,
                        healthStatus: 'WARN',
                        latestDayRevQd: 0,
                        requiredDailyPace: 0,
                        achievedCampaigns: 0,
                        forecastAchievedCampaigns: 0,
                        totalCampaigns: activeCampaigns.length,
                        installmentRate: 0,
                        installmentRev: 0
                    });
                    return;
                }

                const uniqueDates = Array.from(new Set(filteredRecords.map(r => r.reportDate).filter(Boolean))).sort().reverse();
                const latestDate = uniqueDates[0] || '';
                const prevDate = uniqueDates[1] || '';

                const latestRecordsByStore = new Map<string, BusinessDayRecord>();
                filteredRecords
                    .filter(r => r.reportDate === latestDate)
                    .forEach(r => {
                        const existing = latestRecordsByStore.get(r.storeName);
                        if (!existing || (Number(r.revenueActual) || 0) > (Number(existing.revenueActual) || 0)) {
                            latestRecordsByStore.set(r.storeName, r);
                        }
                    });

                const prevRecordsByStore = new Map<string, BusinessDayRecord>();
                if (prevDate) {
                    filteredRecords
                        .filter(r => r.reportDate === prevDate)
                        .forEach(r => {
                            const existing = prevRecordsByStore.get(r.storeName);
                            if (!existing || (Number(r.revenueActual) || 0) > (Number(existing.revenueActual) || 0)) {
                                prevRecordsByStore.set(r.storeName, r);
                            }
                        });
                }

                const daysInMonth = new Date(year, month, 0).getDate();
                let parsedPassedDays = 1;
                if (latestDate) {
                    const parts = latestDate.split('-');
                    if (parts.length === 3) {
                        const d = parseInt(parts[2], 10);
                        if (!isNaN(d) && d > 0) parsedPassedDays = Math.min(d, daysInMonth);
                    }
                }

                let totalRevQd = 0;
                let totalTarget = 0;
                let totalRevReal = 0;
                let totalInstallmentRev = 0;
                let weightedRateSum = 0;
                let weightedRateBase = 0;
                let maxPassedDays = parsedPassedDays;
                let maxTotalDays = daysInMonth;
                let prevCumulativeRevQd = 0;

                const campAccumulated: Record<string, { actual: number; target: number }> = {};

                latestRecordsByStore.forEach((rec, storeName) => {
                    const cfg = targetConfigs.find(c => c.storeName === storeName);
                    const extracted = extractStoreRevenueDetailsWithReal(rec.rawRevenue, storeName);
                    const realInfo = (rec.emulationSummary as any)?.['__real_revenue'];
                    const revMeta = (rec.emulationSummary as any)?.['__revenue_meta'];

                    const passedDays = rec.passedDays && rec.passedDays > 0 ? rec.passedDays : parsedPassedDays;
                    const totalDays = rec.totalDays && rec.totalDays > 0 ? rec.totalDays : daysInMonth;
                    if (passedDays > maxPassedDays) maxPassedDays = passedDays;
                    if (totalDays > maxTotalDays) maxTotalDays = totalDays;

                    const rawQd = extracted && extracted.revenueQd > 0 ? extracted.revenueQd : Number(rec.revenueActual) || 0;
                    const revQdMil = toMillion(rawQd);

                    const rawReal = Number(realInfo?.revenueReal || realInfo?.revenueActual || 0) || extracted?.revenueActual || rawQd;
                    const revRealMil = toMillion(rawReal);

                    const rawTarget =
                        (extracted?.targetQd && extracted.targetQd > 0 ? extracted.targetQd : 0) ||
                        (Number(rec.revenueTarget) > 0 ? Number(rec.revenueTarget) : 0) ||
                        (cfg?.baseTarget && cfg.baseTarget > 0 ? cfg.baseTarget : 0) ||
                        rawQd;
                    const targetMil = toMillion(rawTarget);

                    totalRevQd += revQdMil;
                    totalTarget += targetMil;
                    totalRevReal += revRealMil;

                    let instRate = 0;
                    if (revMeta?.installmentRate || rec.installmentRate) {
                        instRate = Number(revMeta?.installmentRate) || Number(rec.installmentRate) || 0;
                    } else if (realInfo?.installmentRateReal !== undefined) {
                        instRate = Number(realInfo.installmentRateReal) || 0;
                    } else if (extracted?.installmentRate) {
                        instRate = extracted.installmentRate;
                    }
                    const instRevMil = rec.revenueInstallment
                        ? toMillion(Number(rec.revenueInstallment))
                        : instRate > 0 && revRealMil > 0
                        ? (revRealMil * instRate) / 100
                        : 0;

                    totalInstallmentRev += instRevMil;
                    if (instRate > 0) {
                        weightedRateSum += instRate * Math.max(1, revRealMil);
                        weightedRateBase += Math.max(1, revRealMil);
                    }

                    if (rec.emulationSummary) {
                        Object.entries(rec.emulationSummary).forEach(([k, val]: [string, any]) => {
                            if (k.startsWith('__') || !val || typeof val !== 'object') return;
                            const normKey = normalizeCampaignToken(k);
                            if (!campAccumulated[normKey]) campAccumulated[normKey] = { actual: 0, target: 0 };
                            campAccumulated[normKey].actual += Number(val.actual ?? val.value ?? 0) || 0;
                            campAccumulated[normKey].target += Number(val.target ?? 0) || 0;
                        });
                    }

                    const prevRec = prevRecordsByStore.get(storeName);
                    if (prevRec) {
                        const prevExt = extractStoreRevenueDetailsWithReal(prevRec.rawRevenue, storeName);
                        const prevRawQd = prevExt && prevExt.revenueQd > 0 ? prevExt.revenueQd : Number(prevRec.revenueActual) || 0;
                        prevCumulativeRevQd += toMillion(prevRawQd);
                    }
                });

                const completionRate = totalTarget > 0 ? (totalRevQd / totalTarget) * 100 : 0;
                const safePassed = Math.max(1, maxPassedDays);
                const forecastRevQd = (totalRevQd / safePassed) * maxTotalDays;
                const forecastRate = totalTarget > 0 ? (forecastRevQd / totalTarget) * 100 : 0;
                const healthStatus: 'GOOD' | 'WARN' | 'DANGER' =
                    forecastRate >= 100 || completionRate >= 100 ? 'GOOD' : forecastRate >= 85 ? 'WARN' : 'DANGER';

                const latestDayRevQd = prevDate
                    ? Math.max(0, totalRevQd - prevCumulativeRevQd)
                    : totalRevQd / safePassed;
                const remainingDays = Math.max(1, maxTotalDays - safePassed);
                const requiredDailyPace =
                    totalTarget > totalRevQd ? (totalTarget - totalRevQd) / remainingDays : totalTarget / maxTotalDays;

                // Đếm ngành hàng đã đạt (>= 100% thực tế) và dự kiến đạt (>= 100% dự kiến)
                let achievedCampaigns = 0;
                let forecastAchievedCampaigns = 0;
                let totalCampaigns = 0;
                if (activeCampaigns.length > 0) {
                    activeCampaigns.forEach(camp => {
                        const norm = normalizeCampaignToken(camp.raw_key);
                        const acc = campAccumulated[norm];
                        if (acc && acc.target > 0) {
                            totalCampaigns++;
                            const actualPct = (acc.actual / acc.target) * 100;
                            const forecastPct = ((acc.actual / safePassed) * maxTotalDays / acc.target) * 100;
                            if (actualPct >= 100) achievedCampaigns++;
                            if (forecastPct >= 100 || actualPct >= 100) forecastAchievedCampaigns++;
                        }
                    });
                }
                if (totalCampaigns === 0) {
                    Object.values(campAccumulated).forEach(acc => {
                        if (acc.target > 0) {
                            totalCampaigns++;
                            const actualPct = (acc.actual / acc.target) * 100;
                            const forecastPct = ((acc.actual / safePassed) * maxTotalDays / acc.target) * 100;
                            if (actualPct >= 100) achievedCampaigns++;
                            if (forecastPct >= 100 || actualPct >= 100) forecastAchievedCampaigns++;
                        }
                    });
                }

                const installmentRate =
                    totalRevReal > 0 && totalInstallmentRev > 0
                        ? (totalInstallmentRev / totalRevReal) * 100
                        : weightedRateBase > 0
                        ? weightedRateSum / weightedRateBase
                        : 0;

                setData({
                    mode: 'MANAGER',
                    scopeLabel: defaultScopeLabel,
                    reportDate: latestDate,
                    totalRevQd,
                    totalTarget,
                    completionRate,
                    forecastRate,
                    healthStatus,
                    latestDayRevQd,
                    requiredDailyPace,
                    achievedCampaigns,
                    forecastAchievedCampaigns,
                    totalCampaigns,
                    installmentRate,
                    installmentRev: totalInstallmentRev
                });
            } else {
                // =========================================================
                // 2. NHÓM NHÂN VIÊN: SỨC KHỎE CÁ NHÂN NV ĐÓ
                // =========================================================
                const empId = (currentUser.employee_id || '').trim();
                const fallbackStoreName = currentUser.store_name || '';

                // Bước 1: Lấy danh sách ST, NV và đồng bộ cấu hình điểm theo tháng/năm
                const [storesRes, empRes] = await Promise.all([
                    fetchStores(),
                    fetchEmployees(undefined, { includeDemo: isGuest }),
                    syncStoreCampaignScoresFromCloud(month, year),
                    syncPerformanceConfigsFromCloud()
                ]);

                const storeList = storesRes.success && storesRes.data ? storesRes.data : [];
                const employees = empRes.success && empRes.data ? empRes.data : [];
                const myEmpRecord = employees.find(e => (e.employee_id || '').trim() === empId);
                const myStoreName = myEmpRecord?.store_name || fallbackStoreName;

                // Bước 2: Lấy đầy đủ dữ liệu theo đúng ST của NV (10335, v.v.)
                const [revTargetsRes, campTargetsRes, campDictRes, sessions, offsetsRes, bonusesRes, rescueCfg] =
                    await Promise.all([
                        fetchEmployeeRevenueTargets(month, year),
                        fetchEmployeeCampaignTargets(month, year),
                        fetchCampaignDictionary(),
                        syncAndFetchEmployeeDataSessions({ month, year, includeDemo: isGuest }),
                        fetchCampaignOffsets('all', month, year),
                        fetchEmployeeBonuses({ month, year }),
                        fetchEmployeeRescueConfig(myStoreName || 'all', month, year)
                    ]);

                const offsetList = offsetsRes.success && Array.isArray(offsetsRes.data) ? offsetsRes.data : [];
                const bonusList = Array.isArray(bonusesRes) ? bonusesRes : (bonusesRes as any)?.data || [];
                const activeCampaigns = campDictRes.success && campDictRes.data ? campDictRes.data : [];

                // Chuyển mảng target doanh thu sang Map (chuẩn hóa về triệu đồng)
                const revTargetMap: Record<string, number> = {};
                if (revTargetsRes.success && Array.isArray(revTargetsRes.data)) {
                    revTargetsRes.data.forEach((row: any) => {
                        const id = String(row.employee_id || '').trim();
                        if (id) {
                            const rawTarget = Number(row.target_revenue) || 0;
                            revTargetMap[id] = rawTarget >= 100_000 ? Math.round(rawTarget / 1_000_000) : rawTarget;
                        }
                    });
                }

                const campTargetMap: Record<string, Record<string, number>> = {};
                if (campTargetsRes.success && Array.isArray(campTargetsRes.data)) {
                    campTargetsRes.data.forEach((row: any) => {
                        const id = String(row.employee_id || '').trim();
                        const key = String(row.raw_key || '').trim();
                        if (id && key) {
                            if (!campTargetMap[id]) campTargetMap[id] = {};
                            campTargetMap[id][key] = Number(row.target_value) || 0;
                        }
                    });
                }

                // Tách riêng phiên doanh thu/thi đua (REVENUE_CAMPAIGN / FULL_SYNC) và phiên giờ công
                const storeSessions = (sessions || []).filter(s =>
                    myStoreName ? isStoreMatch(s.store_name, myStoreName, storeList) : true
                );

                const sortedAllSessions = [...storeSessions].sort(
                    (a, b) =>
                        (b.report_date || '').localeCompare(a.report_date || '') ||
                        (b.created_at || '').localeCompare(a.created_at || '')
                );

                const revSessions = sortedAllSessions.filter(
                    s => s.session_type === 'REVENUE_CAMPAIGN' || s.session_type === 'FULL_SYNC'
                );

                const latestSessionMap: Record<string, any> = {};
                const latestHoursMap: Record<string, number> = {};
                let latestDate = '';

                revSessions.forEach(sess => {
                    if (!latestDate && sess.report_date) latestDate = sess.report_date;
                    if (!Array.isArray(sess.records)) return;
                    sess.records.forEach(r => {
                        const k = (r.employee_id || '').trim();
                        if (k && !latestSessionMap[k]) {
                            latestSessionMap[k] = { ...r, report_date: sess.report_date };
                        }
                    });
                });

                sortedAllSessions.forEach(sess => {
                    if (!Array.isArray(sess.records)) return;
                    sess.records.forEach(r => {
                        const k = (r.employee_id || '').trim();
                        if (k && latestHoursMap[k] === undefined && Number(r.work_hours) > 0) {
                            latestHoursMap[k] = Number(r.work_hours);
                        }
                    });
                });

                const opConfig = getStoreOperatingConfig(myStoreName || 'ALL', month, year);
                const topBotConfig = getTopBotConfig(myStoreName || 'ALL');
                const scoreCfg = getStoreCampaignScoreConfig(myStoreName || 'ALL', storeList, month, year);
                const isPointsMode = scoreCfg.scoring_mode === 'POINTS';

                let passedDays = opConfig.passedDays;
                if (latestDate) {
                    const parts = latestDate.split('-');
                    if (parts.length === 3) {
                        const d = parseInt(parts[2], 10);
                        if (!isNaN(d) && d > 0) passedDays = Math.min(d, opConfig.operatingDays);
                    }
                }
                const safeTotalDays = Math.max(1, opConfig.operatingDays);

                const peerEmployees = employees.filter(e => {
                    if (e.is_active === false) return false;
                    const st = (e.status || '').toLowerCase();
                    if (st === 'inactive' || st === 'resigned') return false;
                    if (myStoreName && !isStoreMatch(e.store_name || '', myStoreName, storeList)) return false;
                    const id = (e.employee_id || '').trim();
                    const hasCamp = Object.values(campTargetMap[id] || {}).some(v => Number(v) > 0);
                    return (revTargetMap[id] || 0) > 0 || hasCamp;
                });

                const peerStats = peerEmployees.map(e => {
                    const id = (e.employee_id || '').trim();
                    const rec = latestSessionMap[id];
                    const rawQd = Number(rec?.revenue_qd) || 0;
                    const revQd = rawQd >= 100_000 ? Math.round(rawQd / 1_000_000) : rawQd;
                    const targetRev = revTargetMap[id] || 0;
                    const compRate = targetRev > 0 ? (revQd / targetRev) * 100 : 0;

                    let empPassed = passedDays;
                    if (rec?.report_date) {
                        const parts = rec.report_date.split('-');
                        if (parts.length === 3) {
                            const d = parseInt(parts[2], 10);
                            if (!isNaN(d) && d > 0) empPassed = Math.min(d, safeTotalDays);
                        }
                    }
                    const safeEmpPassed = Math.max(1, empPassed);
                    const forecastRev = (revQd / safeEmpPassed) * safeTotalDays;
                    const forecastRate = targetRev > 0 ? (forecastRev / targetRev) * 100 : 0;

                    const empCampTargets = campTargetMap[id] || {};
                    const empCampActuals = rec?.campaigns || {};
                    const empOffsets = offsetList.filter((o: any) => String(o.employee_id || '').trim() === id);

                    let actualAchievedCount = 0;
                    let forecastAchievedCount = 0;
                    let totalCampaigns = 0;
                    let achievedPoints = 0;
                    let totalPoints = 0;

                    Object.entries(empCampTargets).forEach(([rawKey, targetVal]) => {
                        const tVal = Number(targetVal) || 0;
                        if (tVal <= 0) return;
                        totalCampaigns++;
                        const resolved = resolveCanonicalCampaign(rawKey, activeCampaigns, month);
                        const cKey = resolved.canonicalKey;

                        let actualVal = 0;
                        if (empCampActuals[rawKey] !== undefined) {
                            actualVal = Number(empCampActuals[rawKey]) || 0;
                        } else if (empCampActuals[cKey] !== undefined) {
                            actualVal = Number(empCampActuals[cKey]) || 0;
                        } else {
                            for (const [sessKey, sessVal] of Object.entries(empCampActuals)) {
                                const sessRes = resolveCanonicalCampaign(sessKey, activeCampaigns, month);
                                if (sessRes.canonicalKey === cKey || sessRes.canonicalKey === rawKey) {
                                    actualVal = Number(sessVal) || 0;
                                    break;
                                }
                            }
                            if (actualVal === 0) {
                                const normRaw = normalizeCampaignToken(rawKey);
                                const normC = normalizeCampaignToken(cKey);
                                for (const [sessKey, sessVal] of Object.entries(empCampActuals)) {
                                    const normSess = normalizeCampaignToken(sessKey);
                                    if (normSess === normRaw || normSess === normC) {
                                        actualVal = Number(sessVal) || 0;
                                        break;
                                    }
                                }
                            }
                        }

                        let offsetIn = 0;
                        let offsetOut = 0;
                        empOffsets.forEach((o: any) => {
                            const toKey = String(o.to_campaign_key || '').trim();
                            const fromKey = String(o.from_campaign_key || '').trim();
                            const toCan = resolveCanonicalCampaign(toKey, activeCampaigns, month).canonicalKey;
                            const fromCan = resolveCanonicalCampaign(fromKey, activeCampaigns, month).canonicalKey;
                            if (toKey === cKey || toKey === rawKey || toCan === cKey) offsetIn += Number(o.offset_quantity) || 0;
                            if (fromKey === cKey || fromKey === rawKey || fromCan === cKey) offsetOut += Number(o.offset_quantity) || 0;
                        });
                        const effectiveActual = Math.max(0, actualVal + offsetIn - offsetOut);

                        const pts =
                            scoreCfg.campaign_scores?.[cKey] !== undefined
                                ? getCampaignPoints(cKey, scoreCfg)
                                : getCampaignPoints(cKey || rawKey, scoreCfg);
                        totalPoints += pts;

                        const forecastCampVal = (effectiveActual / safeEmpPassed) * safeTotalDays;
                        const campForecastRate = Math.round((forecastCampVal / tVal) * 100);
                        if (effectiveActual >= tVal) {
                            actualAchievedCount++;
                        }
                        if (campForecastRate >= 100 || effectiveActual >= tVal) {
                            forecastAchievedCount++;
                            achievedPoints += pts;
                        }
                    });

                    const empBonuses = bonusList.filter((b: any) => String(b.employee_id || '').trim() === id);
                    const totalBonusPts = empBonuses.reduce((sum: number, b: any) => sum + (Number(b.bonus_points) || 0), 0);
                    const finalAchievedPoints = Number((achievedPoints + totalBonusPts).toFixed(1));
                    const finalAchievedCount = Number((forecastAchievedCount + totalBonusPts).toFixed(1));

                    const emulationRate = isPointsMode
                        ? totalPoints > 0
                            ? (finalAchievedPoints / totalPoints) * 100
                            : 0
                        : totalCampaigns > 0
                        ? (finalAchievedCount / totalCampaigns) * 100
                        : 0;

                    return {
                        id,
                        revQd,
                        targetRev,
                        compRate,
                        forecastRate,
                        emulationRate,
                        finalAchievedPoints,
                        totalPoints,
                        actualAchievedCount,
                        finalAchievedCount,
                        totalCampaigns,
                        instRate: Number(rec?.installment_rate) || 0,
                        hours: Number(rec?.work_hours) || latestHoursMap[id] || 0
                    };
                });

                const totalN = peerStats.length;
                let topCount = 0;
                let botCount = 0;
                if (topBotConfig.mode === 'COUNT') {
                    topCount = Math.min(topBotConfig.topValue, totalN);
                    botCount = Math.min(topBotConfig.botValue, totalN);
                } else {
                    topCount = Math.max(1, Math.round((totalN * topBotConfig.topValue) / 100));
                    botCount = Math.max(1, Math.round((totalN * topBotConfig.botValue) / 100));
                }

                const sortedByRev = [...peerStats].sort((a, b) =>
                    topBotConfig.rankBy === 'FORECAST_COMPLETION_RATE'
                        ? b.forecastRate - a.forecastRate || b.revQd - a.revQd
                        : b.revQd - a.revQd || b.forecastRate - a.forecastRate
                );
                const sortedByEmu = [...peerStats].sort(
                    (a, b) =>
                        b.emulationRate - a.emulationRate ||
                        b.finalAchievedPoints - a.finalAchievedPoints ||
                        b.finalAchievedCount - a.finalAchievedCount ||
                        b.revQd - a.revQd
                );

                const revIdx = sortedByRev.findIndex(p => p.id === empId);
                const emuIdx = sortedByEmu.findIndex(p => p.id === empId);
                const revRank = revIdx >= 0 ? revIdx + 1 : 0;
                const emulRank = emuIdx >= 0 ? emuIdx + 1 : 0;

                const revStatus: 'TOP' | 'BOT' | 'MID' =
                    revIdx >= 0 && revIdx < topCount ? 'TOP' : revIdx >= 0 && revIdx >= totalN - botCount ? 'BOT' : 'MID';
                const emuStatus: 'TOP' | 'BOT' | 'MID' =
                    emuIdx >= 0 && emuIdx < topCount ? 'TOP' : emuIdx >= 0 && emuIdx >= totalN - botCount ? 'BOT' : 'MID';

                const myStat = peerStats.find(p => p.id === empId);
                const myRevQd = myStat?.revQd || 0;
                const myTarget = myStat?.targetRev || revTargetMap[empId] || 0;
                const myComp = myTarget > 0 ? (myRevQd / myTarget) * 100 : 0;
                const myHours = myStat?.hours || 0;
                const productivity = myHours > 0 ? myRevQd / myHours : 0;

                const rescueEval = evaluateEmployeeRescue(
                    {
                        employee_id: empId,
                        revenue_top_bot_status: revStatus,
                        emulation_top_bot_status: emuStatus,
                        forecast_completion_rate: myStat?.forecastRate || 0,
                        points_achieved: myStat?.finalAchievedPoints || 0,
                        campaigns_achieved: myStat?.finalAchievedCount || 0,
                        scoring_mode: scoreCfg.scoring_mode,
                        emulation_display: isPointsMode
                            ? `${myStat?.finalAchievedPoints || 0}/${myStat?.totalPoints || 0} đ`
                            : `${myStat?.finalAchievedCount || 0}/${myStat?.totalCampaigns || 0} NH`
                    },
                    rescueCfg
                );

                setData({
                    mode: 'STAFF',
                    employeeId: empId,
                    employeeName: currentUser.full_name || empId,
                    storeLabel: getShortStoreName(myStoreName) || 'ST hiện tại',
                    reportDate: latestDate,
                    revenueRank: revRank,
                    emulationRank: emulRank,
                    totalRankedEmployees: Math.max(totalN, 1),
                    evaluationLabel: rescueEval.rescue_label || 'An toàn',
                    badgeVariant: rescueEval.badge_variant,
                    revenueQd: myRevQd,
                    revenueTarget: myTarget,
                    completionRate: myComp,
                    remainingToTarget: myTarget - myRevQd,
                    installmentRate: myStat?.instRate || 0,
                    scoringMode: scoreCfg.scoring_mode,
                    achievedCampaigns: myStat?.actualAchievedCount || 0,
                    forecastAchievedCampaigns: myStat?.finalAchievedCount || 0,
                    totalAssignedCampaigns: myStat?.totalCampaigns || 0,
                    pointsAchieved: myStat?.finalAchievedPoints || 0,
                    pointsTotal: myStat?.totalPoints || 0,
                    workHours: myHours,
                    productivityPerHour: productivity
                });
            }
        } catch (err) {
            console.warn('Lỗi tải thẻ KPI sức khỏe trang chủ:', err);
        } finally {
            setLoading(false);
        }
    }, [isAuthenticated, currentUser, isStaff, isGuest, isAdmin, canAccessStore, selectedStore, stores, allowedStores.length]);

    useEffect(() => {
        loadKpiData();
        const handleRefresh = () => loadKpiData();
        window.addEventListener('saleshub:records-updated', handleRefresh);
        return () => window.removeEventListener('saleshub:records-updated', handleRefresh);
    }, [loadKpiData]);

    return {
        data,
        loading,
        refresh: loadKpiData,
        isStaff,
        isAdmin,
        allowedStores,
        selectedStore,
        setSelectedStore
    };
}
