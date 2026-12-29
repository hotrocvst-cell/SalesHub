import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../shared/contexts/AuthContext';
import {
    generateStandardReportCanvas,
    downloadReportCanvas,
    copyReportCanvasToClipboard,
    buildReportImageFileName
} from '../../shared/utils/exportImage';
import {
    formatValue,
    getShortStoreName,
    formatDate,
    isStoreMatch,
    deduplicateStoreNames,
    formatStoreDisplayName
} from '../../core/lib/formatters';
import {
    fetchStores,
    fetchCampaignDictionary,
    type CampaignDictItem,
    type StoreItem
} from '../../core/lib/storage';
import {
    Zap,
    Target,
    Calendar,
    Store,
    Info,
    Edit3,
    Camera,
    Copy,
    RefreshCw,
    Settings,
    Trash2,
    AlertTriangle
} from 'lucide-react';
import ReportActionButtons from '../../shared/components/report/ReportActionButtons';
import UnifiedReportStatusBar from '../../shared/components/report/UnifiedReportStatusBar';
import type { AssessmentTemplate } from '../../shared/components/report/ReportAssessmentModal';

import {
    DAILY_REPORT_STORAGE_KEYS,
    type CampaignItem,
    type RevenueItem
} from './utils/dailyReportParsers';

import {
    fetchRealtimeStoreSessions,
    convertSessionsToDailyReportState,
    deleteRealtimeStoreSession,
    deleteAllRealtimeStoreSessions,
    getLocalDateKey,
    getSessionLocalDateKey,
    isSessionFromToday,
    REALTIME_STORE_SESSIONS_SQL,
    type RealtimeStoreSessionRecord,
    type RealtimeSessionSummary
} from './services/realtimeSessionService';
import RealtimeDataUpdateModal from './components/RealtimeDataUpdateModal';
import RealtimeSessionManagerModal from './components/RealtimeSessionManagerModal';
import DailyStoreTargetConfigModal from './components/DailyStoreTargetConfigModal';
import {
    fetchDailyStoreTargets,
    findDailyTargetForStore,
    resolveStretchTargetInfo,
    type DailyStoreTargetRecord
} from './services/dailyStoreTargetService';
import { computeDerivedRevenueMetrics } from '../data-update/utils/ocrRevenueMetrics';
import { getTodayDateString } from '../../core/lib/formatters';

import DailyRealtimeTable from './components/DailyRealtimeTable';
import DailyRemainingTable from './components/DailyRemainingTable';
import { useDailyRemainingData } from './hooks/useDailyRemainingData';

export default function DailyReportPage() {
    const { isAdmin, currentUser, canAccessStore } = useAuth();
    const exportRef = useRef<HTMLDivElement | null>(null);
    const [searchParams, setSearchParams] = useSearchParams();

    // Điều hướng Tab qua URL Query: ?tab=realtime hoặc ?tab=remaining
    const activeTab = (searchParams.get('tab') === 'remaining' ? 'remaining' : 'realtime') as 'realtime' | 'remaining';
    const handleTabChange = (tab: 'realtime' | 'remaining') => {
        setSearchParams(tab === 'remaining' ? { tab: 'remaining' } : {});
    };

    // Quản lý phiên dữ liệu Realtime từ Supabase Cloud (chỉ dùng phiên nạp trong ngày hôm nay)
    const [allCloudSessions, setAllCloudSessions] = useState<RealtimeStoreSessionRecord[]>([]);
    const [realtimeSessions, setRealtimeSessions] = useState<RealtimeStoreSessionRecord[]>([]);
    const [staleSessions, setStaleSessions] = useState<RealtimeStoreSessionRecord[]>([]);
    const [sessionSummary, setSessionSummary] = useState<RealtimeSessionSummary | null>(null);
    const [isLoadingSessions, setIsLoadingSessions] = useState<boolean>(false);
    const [isDeletingRealtime, setIsDeletingRealtime] = useState<boolean>(false);
    const [isTableMissing, setIsTableMissing] = useState<boolean>(false);
    const [isUpdateModalOpen, setIsUpdateModalOpen] = useState<boolean>(false);
    const [updateModalInitialTab, setUpdateModalInitialTab] = useState<'ocr' | 'manual'>('ocr');
    const [isManagerModalOpen, setIsManagerModalOpen] = useState<boolean>(false);
    const [isTargetModalOpen, setIsTargetModalOpen] = useState<boolean>(false);
    const [dailyStoreTargets, setDailyStoreTargets] = useState<DailyStoreTargetRecord[]>([]);
    const [availableStores, setAvailableStores] = useState<StoreItem[]>([]);

    // Dữ liệu bóc tách
    const [allData, setAllData] = useState<CampaignItem[]>([]);
    const [revenueData, setRevenueData] = useState<Record<string, RevenueItem>>({});
    const [revenueStores, setRevenueStores] = useState<RevenueItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>(() => {
        try {
            return localStorage.getItem(DAILY_REPORT_STORAGE_KEYS.SELECTED_STORE) || 'Tổng';
        } catch { return 'Tổng'; }
    });

    // Tùy chọn giao diện
    const [isPointsEnabled, setIsPointsEnabled] = useState<boolean>(false);
    const [summaryMode, setSummaryMode] = useState<number>(0);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isCopying, setIsCopying] = useState<boolean>(false);

    // Từ điển thi đua
    const [campaignsDict, setCampaignsDict] = useState<CampaignDictItem[]>([]);
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const toastTimerRef = useRef<number | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        if (toastTimerRef.current) {
            window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2500);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) {
                window.clearTimeout(toastTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        try {
            if (selectedStore) localStorage.setItem(DAILY_REPORT_STORAGE_KEYS.SELECTED_STORE, selectedStore);
        } catch { }
    }, [selectedStore]);

    // Tải phiên Realtime từ Cloud (lọc chỉ giữ phiên trong ngày hôm nay)
    const loadRealtimeSessions = async (currentDict: CampaignDictItem[] = campaignsDict) => {
        setIsLoadingSessions(true);
        const res = await fetchRealtimeStoreSessions();
        setIsTableMissing(Boolean(res.isTableMissing));

        const allRecords = res.data || [];
        setAllCloudSessions(allRecords);

        const todayRecords = allRecords.filter(isSessionFromToday);
        const oldRecords = allRecords.filter(s => !isSessionFromToday(s));
        setStaleSessions(oldRecords);
        setRealtimeSessions(todayRecords);

        if (todayRecords.length > 0) {
            const parsed = convertSessionsToDailyReportState(todayRecords, currentDict);
            setAllData(parsed.allData);
            setRevenueData(parsed.revenueData);
            setRevenueStores(parsed.revenueStores);
            setSessionSummary(parsed.sessionSummary);
        } else {
            setAllData([]);
            setRevenueData({});
            setRevenueStores([]);
            setSessionSummary(null);
        }
        setIsLoadingSessions(false);
    };

    // Xóa dữ liệu Realtime (theo ST đang chọn hoặc toàn bộ nếu đang xem Tổng)
    const handleDeleteRealtimeData = async () => {
        if (realtimeSessions.length === 0 || isDeletingRealtime) return;
        const isCluster = selectedStore === 'Tổng' || selectedStore === 'all';

        if (isCluster) {
            if (!window.confirm(`Bạn có chắc muốn XÓA TOÀN BỘ dữ liệu Realtime hôm nay (${realtimeSessions.length} phiên ST)?`)) {
                return;
            }
            setIsDeletingRealtime(true);
            const res = await deleteAllRealtimeStoreSessions();
            setIsDeletingRealtime(false);
            if (res.success) {
                showToast('🗑️ Đã xóa toàn bộ dữ liệu Realtime!');
                await loadRealtimeSessions();
            } else {
                showToast(`❌ Lỗi xóa Realtime: ${res.error || 'Không xác định'}`);
            }
            return;
        }

        const matchedSessions = realtimeSessions.filter(s =>
            isStoreMatch(s.store_name, selectedStore, availableStores) ||
            getShortStoreName(s.store_name).toLowerCase() === getShortStoreName(selectedStore).toLowerCase()
        );

        if (matchedSessions.length === 0) {
            showToast(`ST "${selectedStore}" chưa có phiên Realtime riêng để xóa.`);
            return;
        }

        if (!window.confirm(`Bạn có chắc muốn xóa dữ liệu Realtime của "${formatStoreDisplayName(selectedStore)}"?`)) {
            return;
        }

        setIsDeletingRealtime(true);
        let hasError = false;
        for (const sess of matchedSessions) {
            const res = await deleteRealtimeStoreSession(sess.id ?? sess.store_name);
            if (!res.success) hasError = true;
        }
        setIsDeletingRealtime(false);

        if (!hasError) {
            showToast(`🗑️ Đã xóa dữ liệu Realtime của ${formatStoreDisplayName(selectedStore)}!`);
            await loadRealtimeSessions();
        } else {
            showToast('❌ Có lỗi xảy ra khi xóa dữ liệu Realtime!');
        }
    };

    // Xóa các phiên Realtime cũ từ ngày trước
    const handleDeleteStaleSessions = async () => {
        if (staleSessions.length === 0 || isDeletingRealtime) return;
        if (!window.confirm(`Xóa ${staleSessions.length} phiên Realtime cũ từ ngày trước khỏi Cloud?`)) return;

        setIsDeletingRealtime(true);
        for (const sess of staleSessions) {
            await deleteRealtimeStoreSession(sess.id ?? sess.store_name);
        }
        setIsDeletingRealtime(false);
        showToast('🧹 Đã dọn sạch dữ liệu Realtime cũ từ ngày trước!');
        await loadRealtimeSessions();
    };

    // Tải từ điển, danh sách ST và phiên Realtime Cloud khi khởi tạo
    useEffect(() => {
        let loadedDict: CampaignDictItem[] = [];
        fetchCampaignDictionary().then(res => {
            if (res.success && res.data) {
                setCampaignsDict(res.data);
                loadedDict = res.data;
            }
            loadRealtimeSessions(loadedDict);
        });

        fetchStores().then(res => {
            if (res.success && res.data) {
                setAvailableStores(res.data);
            }
        });

        fetchDailyStoreTargets(getTodayDateString()).then(res => {
            setDailyStoreTargets(res.data || []);
        });
    }, []);

    // Callback khi nạp và lưu thành công từ Modal OCR / Nhập tay
    const handleSavedSuccessfully = (savedSessions: RealtimeStoreSessionRecord[]) => {
        setAllCloudSessions(savedSessions);
        const todayOnly = savedSessions.filter(isSessionFromToday);
        setStaleSessions(savedSessions.filter(s => !isSessionFromToday(s)));
        setRealtimeSessions(todayOnly);
        const parsed = convertSessionsToDailyReportState(todayOnly, campaignsDict);
        setAllData(parsed.allData);
        setRevenueData(parsed.revenueData);
        setRevenueStores(parsed.revenueStores);
        setSessionSummary(parsed.sessionSummary);
        showToast(`🎉 Đã cập nhật phiên Realtime mới cho ${todayOnly.length} ST từ Cloud!`);
    };

    // Doanh thu ST đang chọn
    const currentRevenue = useMemo(() => {
        const isCluster = selectedStore === 'Tổng' || selectedStore === 'all';
        if (isCluster) {
            return revenueData['Tổng'] || revenueStores.find(r => r.shortName === 'Tổng' || r.store === 'Tổng');
        }
        return revenueData[selectedStore] ||
            revenueStores.find(r =>
                isStoreMatch(r.store, selectedStore, availableStores) ||
                isStoreMatch(r.shortName, selectedStore, availableStores)
            ) ||
            revenueData[getShortStoreName(selectedStore)];
    }, [revenueData, revenueStores, selectedStore, availableStores]);

    const hasInstallmentData = useMemo(() => {
        if (!currentRevenue) return false;
        return (currentRevenue.dtTraGop || 0) > 0 || (currentRevenue.pctTraGop || 0) > 0;
    }, [currentRevenue]);

    const activeDailyTarget = useMemo(() => {
        const isCluster = selectedStore === 'Tổng' || selectedStore === 'all';
        if (isCluster) {
            if (dailyStoreTargets.length === 0) return undefined;
            const sumDtqd = dailyStoreTargets.reduce((s, r) => s + (Number(r.target_dtqd) || 0), 0);
            const sumStretchDtqd = dailyStoreTargets.reduce((s, r) => {
                const base = Number(r.target_dtqd) || 0;
                if (r.stretch_mode === 'fixed') {
                    const fixed = Number(r.stretch_target_dtqd) || 0;
                    return s + (fixed > 0 ? fixed : base);
                }
                return s + base * (1 + (Number(r.stretch_pct) || 0) / 100);
            }, 0);
            const hasFixedMode = dailyStoreTargets.some(r => r.stretch_mode === 'fixed' && (Number(r.stretch_target_dtqd) || 0) > 0);
            const effectiveClusterStretchPct = sumDtqd > 0 ? Number((((sumStretchDtqd - sumDtqd) / sumDtqd) * 100).toFixed(1)) : 0;
            const tgList = dailyStoreTargets.filter(r => (Number(r.target_tg_pct) || 0) > 0);
            const qdList = dailyStoreTargets.filter(r => (Number(r.target_qd_pct) || 0) !== 0);
            return {
                id: 'cluster',
                target_date: getTodayDateString(),
                store_name: 'Tổng',
                target_dtqd: Number(sumDtqd.toFixed(1)),
                stretch_pct: effectiveClusterStretchPct,
                stretch_mode: hasFixedMode ? 'fixed' : 'pct',
                stretch_target_dtqd: hasFixedMode ? Number(sumStretchDtqd.toFixed(1)) : 0,
                target_tg_pct: tgList.length > 0 ? Number((tgList.reduce((s, r) => s + Number(r.target_tg_pct), 0) / tgList.length).toFixed(1)) : 0,
                target_qd_pct: qdList.length > 0 ? Number((qdList.reduce((s, r) => s + Number(r.target_qd_pct), 0) / qdList.length).toFixed(1)) : 0
            } as DailyStoreTargetRecord;
        }
        return findDailyTargetForStore(dailyStoreTargets, selectedStore, availableStores);
    }, [dailyStoreTargets, selectedStore, availableStores]);

    const activeDerivedMetrics = useMemo(() => {
        if (!currentRevenue) {
            return computeDerivedRevenueMetrics({ revenueQd: 0, installmentQd: 0, installmentRate: 0 });
        }
        return computeDerivedRevenueMetrics({
            revenueQd: currentRevenue.rev || currentRevenue.rawRev || 0,
            installmentQd: currentRevenue.dtTraGop || 0,
            installmentRate: currentRevenue.pctTraGop || 0,
            manualActualRevenue: currentRevenue.manualActualRevenue
        });
    }, [currentRevenue]);

    const hasQdEfficiency = activeDerivedMetrics.actualRevenue > 0;

    // Danh sách ST khả dụng (khử trùng lặp và phân quyền theo vai trò)
    const storeOptions = useMemo(() => {
        const set = new Set<string>();
        allData.forEach(d => {
            if (d.shortName && d.shortName !== 'Tổng') set.add(d.shortName);
            if (d.store && d.store !== 'Tổng') set.add(d.store);
        });
        revenueStores.forEach(s => {
            if (s.shortName && s.shortName !== 'Tổng') set.add(s.shortName);
            if (s.store && s.store !== 'Tổng') set.add(s.store);
        });
        realtimeSessions.forEach(sess => {
            if (sess.store_name && sess.store_name !== 'Tổng') set.add(sess.store_name);
        });
        availableStores.forEach(s => {
            if (s.name) set.add(s.name);
        });

        const deduplicated = deduplicateStoreNames(Array.from(set), availableStores);

        // Với ADMIN: Được xem toàn bộ mọi ST
        if (isAdmin) {
            return deduplicated;
        }

        // Với User KHÔNG PHẢI ADMIN: PHÂN QUYỀN HIỂN THỊ CHỈ XEM ST PHỤ TRÁCH
        return deduplicated.filter(s =>
            canAccessStore(s) ||
            canAccessStore(getShortStoreName(s))
        );
    }, [allData, revenueStores, realtimeSessions, availableStores, isAdmin, canAccessStore]);

    // Tự động chuyển selectedStore nếu user không phải Admin đang ở 'Tổng' hoặc shop không có quyền
    useEffect(() => {
        if (isAdmin) return;
        if (storeOptions.length > 0) {
            const hasAccess = storeOptions.some(s =>
                s === selectedStore ||
                isStoreMatch(s, selectedStore, availableStores)
            );
            if (!hasAccess || selectedStore === 'Tổng' || selectedStore === 'all') {
                setSelectedStore(storeOptions[0]);
            }
        }
    }, [isAdmin, storeOptions, selectedStore, availableStores]);

    // =========================================================================
    // DỮ LIỆU TAB 1: CHUẨN REALTIME
    // =========================================================================
    const filteredRealtimeCampaigns = useMemo(() => {
        const isCluster = selectedStore === 'Tổng' || selectedStore === 'all';
        const list = allData.filter(d => {
            if ((d.target || 0) <= 0) return false;
            if (isCluster) return d.shortName === 'Tổng' || d.store === 'Tổng';
            return isStoreMatch(d.store, selectedStore, availableStores) ||
                isStoreMatch(d.shortName, selectedStore, availableStores) ||
                d.shortName.toLowerCase() === selectedStore.toLowerCase() ||
                d.store.toLowerCase().includes(selectedStore.toLowerCase());
        });
        return list.sort((a, b) => (b.pctHT || 0) - (a.pctHT || 0) || (b.actual || 0) - (a.actual || 0));
    }, [allData, selectedStore, availableStores]);

    const realtimeStats = useMemo(() => {
        const passed = filteredRealtimeCampaigns.filter(d => d.pctHT >= 100);
        const fails = filteredRealtimeCampaigns.filter(d => d.pctHT < 100);
        return {
            total: filteredRealtimeCampaigns.length,
            passed: passed.length,
            fails,
            passRate: filteredRealtimeCampaigns.length > 0
                ? Math.round((passed.length / filteredRealtimeCampaigns.length) * 100)
                : 0
        };
    }, [filteredRealtimeCampaigns]);

    const realtimeAssessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        const isAll = selectedStore === 'all' || selectedStore === 'Tổng';
        const dispStore = isAll ? 'TỔNG CỤM' : getShortStoreName(selectedStore);

        const generateText = (mode: number) => {
            const now = new Date();
            const prevYearDateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear() - 1}`;
            let txt = `📢 [${dispStore}]`;
            if (currentRevenue) {
                const revVal = currentRevenue.rev || currentRevenue.rawRev || 0;
                const effectiveTargetDtqd = (activeDailyTarget?.target_dtqd || 0) > 0
                    ? activeDailyTarget!.target_dtqd
                    : (currentRevenue.target || 0);
                const stretchInfo = resolveStretchTargetInfo(activeDailyTarget, effectiveTargetDtqd);

                if (effectiveTargetDtqd > 0) {
                    txt += `\n📅 DT cùng kỳ (${prevYearDateStr}): ${formatValue(effectiveTargetDtqd)} tr`;
                }

                const tgPct = currentRevenue.pctTraGop || 0;
                const dtTraGop = currentRevenue.dtTraGop || 0;
                const tgTarget = activeDailyTarget?.target_tg_pct || 0;
                const hasTgValue = dtTraGop > 0 || tgPct > 0;

                const qdPct = activeDerivedMetrics.qdEfficiencyPct;
                const qdTarget = activeDailyTarget?.target_qd_pct || 0;

                // Tổng hợp đánh giá 4 tiêu chí hiệu quả
                let dtqdEval = '⏳ Chưa cài MT';
                if (stretchInfo.hasStretchTarget) {
                    const isPass = revVal >= stretchInfo.stretchTargetDtqd;
                    const stretchRatio = (revVal / stretchInfo.stretchTargetDtqd) * 100;
                    dtqdEval = `${isPass ? '✅' : '❌'} (${stretchRatio.toFixed(0)}%)`;
                } else if (effectiveTargetDtqd > 0) {
                    const isPass = revVal >= effectiveTargetDtqd;
                    const baseRatio = (revVal / effectiveTargetDtqd) * 100;
                    dtqdEval = `${isPass ? '✅' : '❌'} (${baseRatio.toFixed(0)}%)`;
                }

                let tgEval: string;
                if (!hasTgValue) {
                    tgEval = tgTarget > 0
                        ? `❌ (0.0% / MT ${tgTarget.toFixed(1)}%)`
                        : '❌ (0.0%)';
                } else if (tgTarget > 0) {
                    tgEval = tgPct >= tgTarget
                        ? `✅ (${tgPct.toFixed(1)}% / MT ${tgTarget.toFixed(1)}%)`
                        : `❌ (${tgPct.toFixed(1)}% / MT ${tgTarget.toFixed(1)}%)`;
                } else {
                    tgEval = `${tgPct.toFixed(1)}%`;
                }

                let qdEval = '⏳ Chưa có DT Thực';
                if (hasQdEfficiency) {
                    const qdLabel = `${qdPct >= 0 ? '+' : ''}${qdPct.toFixed(1)}%`;
                    if (qdTarget !== 0) {
                        qdEval = qdPct >= qdTarget
                            ? `✅ (${qdLabel} / MT ${qdTarget >= 0 ? '+' : ''}${qdTarget.toFixed(1)}%)`
                            : `❌ (${qdLabel} / MT ${qdTarget >= 0 ? '+' : ''}${qdTarget.toFixed(1)}%)`;
                    } else {
                        qdEval = qdLabel;
                    }
                }

                let emulationEval = '⏳ Chưa có dữ liệu';
                if (filteredRealtimeCampaigns.length > 0) {
                    const isPassEmulation = realtimeStats.passed === realtimeStats.total;
                    emulationEval = `${isPassEmulation ? '✅' : '❌'} (${realtimeStats.passRate}% · ${realtimeStats.passed}/${realtimeStats.total} NH)`;
                }

                txt += `\n\n📊 ĐÁNH GIÁ HIỆU QUẢ:`;
                txt += `\n• DTQĐ vượt trội: ${dtqdEval}`;
                if (hasTgValue) {
                    txt += `\n• %Trả Góp: ${tgEval}`;
                }
                txt += `\n• %QĐ: ${qdEval}`;
                txt += `\n• %Thi đua: ${emulationEval}`;

                // Chi tiết chỉ số rút gọn
                if (stretchInfo.hasStretchTarget) {
                    const stretchTarget = stretchInfo.stretchTargetDtqd;
                    const stretchRatio = (revVal / stretchTarget) * 100;
                    const isPassStretch = revVal >= stretchTarget;
                    txt += `\n\n💰 DTQĐ: ${formatValue(revVal)}/${formatValue(stretchTarget)} tr (${stretchRatio.toFixed(0)}%) · ${isPassStretch ? `🔥 Vượt +${formatValue(revVal - stretchTarget)} tr` : `Thiếu ${formatValue(stretchTarget - revVal)} tr`}`;
                } else if (effectiveTargetDtqd > 0) {
                    const baseRatio = (revVal / effectiveTargetDtqd) * 100;
                    txt += `\n\n💰 DTQĐ: ${formatValue(revVal)}/${formatValue(effectiveTargetDtqd)} tr (${baseRatio.toFixed(0)}%) · ${revVal >= effectiveTargetDtqd ? '✅ Đạt' : `Thiếu ${formatValue(effectiveTargetDtqd - revVal)} tr`}`;
                } else {
                    txt += `\n\n💰 DTQĐ: ${formatValue(revVal)} tr`;
                }

                if (hasTgValue) {
                    const tgStatusText = tgTarget > 0
                        ? (tgPct >= tgTarget ? '✅' : `❌ Thiếu ${(tgTarget - tgPct).toFixed(1)}%`)
                        : '';
                    txt += `\n💳 Trả góp: ${tgPct.toFixed(1)}% (${formatValue(dtTraGop)} tr)${tgTarget > 0 ? ` / MT ${tgTarget.toFixed(1)}%` : ''}${tgStatusText ? ` · ${tgStatusText}` : ''}`;
                }

                if (hasQdEfficiency) {
                    txt += `\n📈 Hiệu quả QĐ: ${qdPct >= 0 ? '+' : ''}${qdPct.toFixed(1)}% (Thực ${formatValue(activeDerivedMetrics.actualRevenue)} tr)${qdTarget !== 0 ? ` / MT ${qdTarget >= 0 ? '+' : ''}${qdTarget.toFixed(1)}% · ${qdPct >= qdTarget ? '✅' : '❌'}` : ''}`;
                }
            }

            if (filteredRealtimeCampaigns.length > 0) {
                txt += `\n\n🎯 THI ĐUA: Đạt ${realtimeStats.passed}/${realtimeStats.total} NH (${realtimeStats.passRate}%)`;
                if (realtimeStats.fails.length === 0) {
                    txt += `\n\n🎉 Toàn bộ các chỉ tiêu thi đua đều đạt!`;
                } else {
                    const groupNear = realtimeStats.fails.filter(d => (d.pctHT ?? 0) >= 80);
                    const groupSpeed = realtimeStats.fails.filter(d => (d.pctHT ?? 0) >= 50 && (d.pctHT ?? 0) < 80);
                    const groupAlert = realtimeStats.fails.filter(d => (d.pctHT ?? 0) < 50);

                    if (mode === 3) {
                        // MẪU 3: TỔNG QUÁT SÚC TÍCH (Chỉ số lượng)
                        txt += `\n\n📊 TỔNG HỢP CHƯA ĐẠT (${realtimeStats.fails.length} NH):`;
                        if (groupNear.length > 0) txt += `\n- ⚡ CẬN ĐÍCH (>80%): ${groupNear.length} NH`;
                        if (groupSpeed.length > 0) txt += `\n- 🔥 CẦN TĂNG TỐC (50% - 80%): ${groupSpeed.length} NH`;
                        if (groupAlert.length > 0) txt += `\n- ⚠️ NGUY HIỂM (<50%): ${groupAlert.length} NH`;
                    } else if (mode === 2) {
                        // MẪU 2: CHI TIẾT 3 NHÓM
                        txt += `\n\n📊 CHI TIẾT CHƯA ĐẠT (${realtimeStats.fails.length} NH):`;
                        if (groupNear.length > 0) {
                            txt += `\n\n⚡ CẬN ĐÍCH (>80%): ${groupNear.length} NH`;
                            groupNear.forEach(d => {
                                const rate = typeof d.pctHT === 'number' ? d.pctHT.toFixed(1) : '0';
                                txt += `\n- ${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${rate}%)`;
                            });
                        }
                        if (groupSpeed.length > 0) {
                            txt += `\n\n🔥 CẦN TĂNG TỐC (50% - 80%): ${groupSpeed.length} NH`;
                            groupSpeed.forEach(d => {
                                const rate = typeof d.pctHT === 'number' ? d.pctHT.toFixed(1) : '0';
                                txt += `\n- ${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${rate}%)`;
                            });
                        }
                        if (groupAlert.length > 0) {
                            txt += `\n\n⚠️ NGUY HIỂM (<50%): ${groupAlert.length} NH`;
                            groupAlert.forEach(d => {
                                const rate = typeof d.pctHT === 'number' ? d.pctHT.toFixed(1) : '0';
                                txt += `\n- ${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${rate}%)`;
                            });
                        }
                    } else {
                        // MẪU 4: CHI TIẾT TOÀN BỘ (Dạng danh sách phẳng)
                        txt += `\n\n⚠️ CHI TIẾT CHƯA ĐẠT (${realtimeStats.fails.length} NH):`;
                        realtimeStats.fails.forEach(d => {
                            const rate = typeof d.pctHT === 'number' ? d.pctHT.toFixed(1) : '0';
                            txt += `\n- ${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${rate}%)`;
                        });
                    }
                }
            }
            return txt;
        };

        return [
            {
                id: 1,
                title: 'Mẫu 1: Tổng Quát Súc Tích',
                badge: 'Súc Tích',
                content: generateText(3),
                description: 'Tóm tắt nhanh số lượng ngành hàng theo 3 mức tiến độ'
            },
            {
                id: 2,
                title: 'Mẫu 2: Chi Tiết 3 Nhóm',
                badge: '3 Nhóm',
                content: generateText(2),
                description: 'Liệt kê chi tiết các ngành hàng theo từng nhóm phân loại tiến độ'
            },
            {
                id: 3,
                title: 'Mẫu 3: Chi Tiết Toàn Bộ',
                badge: 'Hành Động',
                content: generateText(4),
                description: 'Danh sách chi tiết toàn bộ các ngành hàng chưa đạt chỉ tiêu ngày'
            }
        ];
    }, [selectedStore, currentRevenue, activeDailyTarget, hasQdEfficiency, activeDerivedMetrics, filteredRealtimeCampaigns, realtimeStats]);

    // =========================================================================
    // DỮ LIỆU TAB 2: MỤC TIÊU CÒN LẠI (NÂNG CAO)
    // =========================================================================
    const remainingData = useDailyRemainingData({
        selectedStore,
        allData,
        campaignsDict,
        currentRevenue
    });

    // Mẫu nhận xét đang kích hoạt tương ứng theo Tab
    // Nếu dữ liệu Realtime để trống nhưng Lũy kế mới nhất đã có -> dùng nhận xét Mục tiêu cho ngày mới
    const currentAssessmentTemplates = useMemo(() => {
        if (activeTab === 'remaining') {
            return remainingData.remainingAssessmentTemplates;
        }
        if (filteredRealtimeCampaigns.length === 0 && !currentRevenue && remainingData.hasCumulativeData) {
            return remainingData.remainingAssessmentTemplates;
        }
        return realtimeAssessmentTemplates;
    }, [
        activeTab,
        remainingData.remainingAssessmentTemplates,
        remainingData.hasCumulativeData,
        filteredRealtimeCampaigns.length,
        currentRevenue,
        realtimeAssessmentTemplates
    ]);

    const currentReportTitle = activeTab === 'realtime'
        ? `Báo Cáo Doanh Thu Realtime - ${selectedStore}`
        : `Báo Cáo Realtime Còn Lại - ${selectedStore}`;

    // Chụp xuất ảnh 8K
    const handleCaptureImage = async (mode: 'save' | 'copy') => {
        if (!exportRef.current || isExporting || isCopying) return;
        if (mode === 'save') setIsExporting(true);
        else setIsCopying(true);

        try {
            const targetWidth = activeTab === 'remaining' ? 850 : 800;
            const totalKpiCards = 2 + (hasInstallmentData ? 2 : 0) + (hasQdEfficiency ? 1 : 0);
            const canvas = await generateStandardReportCanvas(exportRef.current, {
                targetWidth,
                kpiColumns: totalKpiCards,
                containerSelector: '[data-report-table="true"]'
            });

            if (!canvas) throw new Error('Không thể khởi tạo canvas');
            const reportName = activeTab === 'remaining' ? 'Bao_Cao_Realtime_Con_Lai' : 'Bao_Cao_Realtime';
            const fileName = buildReportImageFileName(reportName, selectedStore);

            if (mode === 'save') {
                const success = await downloadReportCanvas(canvas, fileName);
                if (success) showToast('Đã lưu ảnh báo cáo 8K!');
                else throw new Error('Lỗi lưu ảnh');
            } else {
                const success = await copyReportCanvasToClipboard(canvas);
                if (success) showToast('Đã copy ảnh vào clipboard!');
                else showToast('Trình duyệt chặn copy ảnh, hãy dùng TẢI ẢNH!');
            }
        } catch (e) {
            console.error('Lỗi xuất ảnh:', e);
            showToast('Lỗi khi chụp ảnh báo cáo!');
        } finally {
            setIsExporting(false);
            setIsCopying(false);
        }
    };

    return (
        <div className="p-3 sm:p-6 max-w-5xl mx-auto space-y-4">
            {/* Toast popup */}
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold shadow-xl z-50 border border-slate-700"
                >
                    {toastMessage}
                </div>
            )}

            {/* TẦNG 1: THANH TRẠNG THÁI THỐNG NHẤT TINH GỌN (QUY CHUẨN 10) */}
            <UnifiedReportStatusBar
                latestDataDate={realtimeSessions.length > 0 ? getSessionLocalDateKey(realtimeSessions[0]) : undefined}
                expectedDate={getLocalDateKey(new Date())}
                sessionTitle={sessionSummary?.screenshotTimeStr || (sessionSummary?.sessionTime ? `Phiên ${new Date(sessionSummary.sessionTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : undefined)}
                lastUpdatedAt={sessionSummary?.sessionTime}
                storeName={selectedStore}
                storageType={sessionSummary?.isCloud ? 'cloud' : 'local'}
                syncStatus={isLoadingSessions ? 'syncing' : (sessionSummary?.isCloud ? 'synced' : 'unsynced')}
                tableReady={!isTableMissing}
                tableName="realtime_store_sessions"
                sqlDdl={REALTIME_STORE_SESSIONS_SQL}
                actionLabel="Nạp số liệu"
                onActionClick={() => {
                    setUpdateModalInitialTab('ocr');
                    setIsUpdateModalOpen(true);
                }}
                canUpdate={true}
                alwaysShowAction={true}
                customStatusLabel={
                    <span>
                        Phiên Realtime: <strong className="font-mono text-blue-900 font-black">{sessionSummary?.screenshotTimeStr || (sessionSummary?.sessionTime ? new Date(sessionSummary.sessionTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Chưa có phiên')}</strong>
                        {sessionSummary?.sessionTime && (
                            <span className="text-slate-500 font-normal"> ({formatDate(sessionSummary.sessionTime)})</span>
                        )}
                        {sessionSummary && (
                            <span className="text-slate-600 font-normal"> • <strong className="text-slate-800 font-bold">{sessionSummary.storeCount} ST</strong></span>
                        )}
                    </span>
                }
                extraActions={
                    <div className="flex items-center gap-1">
                        <button
                            type="button"
                            onClick={() => loadRealtimeSessions()}
                            disabled={isLoadingSessions}
                            className="p-1 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition cursor-pointer"
                            title="Tải lại phiên Realtime từ Cloud"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSessions ? 'animate-spin text-blue-600' : ''}`} />
                        </button>
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => setIsManagerModalOpen(true)}
                                className="p-1 rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition cursor-pointer"
                                title="Quản lý các phiên Realtime (Admin-only)"
                            >
                                <Settings className="w-3.5 h-3.5 text-slate-600" />
                            </button>
                        )}
                    </div>
                }
            />

            {/* CẢNH BÁO PHIÊN REALTIME TỪ NGÀY CŨ (CHỈ PHÙ HỢP DÙNG TRONG NGÀY ĐÃ NẠP) */}
            {staleSessions.length > 0 && (
                <div
                    data-html2canvas-ignore="true"
                    data-export-ignore="true"
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-amber-50 border border-amber-300 text-amber-950 px-3.5 py-2.5 rounded-xl text-xs"
                >
                    <div className="flex items-start sm:items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                        <span>
                            Phát hiện <strong>{staleSessions.length} phiên Realtime cũ</strong> từ ngày{' '}
                            <strong className="font-mono">{formatDate(getSessionLocalDateKey(staleSessions[0]))}</strong>.
                            Dữ liệu Realtime chỉ phù hợp sử dụng trong ngày đã nạp nên đã tự động bỏ qua cho hôm nay.
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={handleDeleteStaleSessions}
                        disabled={isDeletingRealtime}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold text-[11px] shrink-0 self-start sm:self-auto transition cursor-pointer disabled:opacity-50"
                    >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isDeletingRealtime ? 'Đang xóa...' : 'Xóa dữ liệu cũ'}</span>
                    </button>
                </div>
            )}

            {/* HEADER CÔNG CỤ & TAB SEGMENTED SWITCHER */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold shadow-sm shrink-0 ${activeTab === 'remaining'
                        ? 'bg-amber-700'
                        : 'bg-blue-600'
                        }`}>
                        {activeTab === 'remaining' ? <Target className="w-4 h-4 text-white" aria-hidden="true" /> : <Zap className="w-4 h-4 text-white" aria-hidden="true" />}
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                {activeTab === 'remaining'
                                    ? 'Báo Cáo Realtime - Mục Tiêu Còn Lại'
                                    : 'Báo Cáo Doanh Thu & Thi Đua Realtime'
                                }
                            </h1>
                            <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${activeTab === 'remaining'
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : 'bg-blue-100 text-blue-900 border-blue-200'
                                }`}>
                                {activeTab === 'remaining' ? 'Nâng Cao' : 'Tiêu Chuẩn'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* TAB SEGMENTED SWITCHER */}
                <div
                    role="tablist"
                    aria-label="Chế độ xem báo cáo Realtime"
                    className="flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 w-full md:w-auto shadow-inner"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'realtime'}
                        onClick={() => handleTabChange('realtime')}
                        className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-2 px-2.5 sm:px-3.5 min-h-[38px] rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${activeTab === 'realtime'
                            ? 'bg-white text-blue-700 shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                            }`}
                    >
                        <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Chuẩn Realtime</span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'remaining'}
                        onClick={() => handleTabChange('remaining')}
                        className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 py-2 px-2.5 sm:px-3.5 min-h-[38px] rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 ${activeTab === 'remaining'
                            ? 'bg-amber-700 text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                            }`}
                    >
                        <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Mục Tiêu Còn Lại</span>
                    </button>
                </div>
            </div>

            {/* THANH ĐIỀU KHIỂN & BỘ LỌC (QUY CHUẨN 10: ST NẰM HÀNG ĐẦU TIÊN) */}
            <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 space-y-3">
                {/* Dòng 1: Chọn ST & Nút Hành Động Theo ST */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex-1">
                        <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1.5">
                            <label
                                htmlFor="daily-report-store-select"
                                className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5"
                            >
                                <Store className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                <span>ST / Cụm</span>
                            </label>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {realtimeSessions.length > 0 && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setUpdateModalInitialTab('manual');
                                                setIsUpdateModalOpen(true);
                                            }}
                                            className="text-[11px] font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                                            title="Chỉnh sửa số liệu DTQĐ, % Tỷ trọng trả góp hoặc thi đua của phiên hiện tại trên Cloud"
                                        >
                                            <Edit3 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                            <span>Sửa Số Liệu Phiên ({realtimeSessions.length} ST)</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDeleteRealtimeData}
                                            disabled={isDeletingRealtime}
                                            className="text-[11px] font-bold text-rose-800 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                                            title="Xóa dữ liệu Realtime hiện tại của ST đang chọn (hoặc toàn bộ nếu đang chọn Tổng)"
                                        >
                                            <Trash2 className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                                            <span>{isDeletingRealtime ? 'Đang xóa...' : 'Xóa Realtime'}</span>
                                        </button>
                                    </>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsTargetModalOpen(true)}
                                    className="text-[11px] font-bold text-amber-800 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                                    title="Đặt mục tiêu DTQĐ, %TG và %QĐ theo từng ngày & từng ST"
                                >
                                    <Target className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                    <span>Mục Tiêu Ngày</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setUpdateModalInitialTab('ocr');
                                        setIsUpdateModalOpen(true);
                                    }}
                                    className="text-[11px] font-bold text-blue-800 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                    title="Nạp doanh thu (DTQĐ, % Tỷ trọng trả góp) và thi đua qua OCR hoặc nhập tay (hỗ trợ nạp cả Cụm hoặc từng ST đích danh)"
                                >
                                    <Camera className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                    <span>Nạp Doanh Thu &amp; Thi Đua</span>
                                </button>
                            </div>
                        </div>
                        <select
                            id="daily-report-store-select"
                            name="store"
                            value={selectedStore}
                            onChange={(e) => setSelectedStore(e.target.value)}
                            className="w-full bg-white border border-slate-300 text-slate-800 py-2 px-3 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-sm"
                        >
                            {isAdmin && (
                                <option value="Tổng">TỔNG TOÀN CỤM</option>
                            )}
                            {!isAdmin && storeOptions.length === 0 && (
                                <option value="" disabled>Chưa được phân quyền ST</option>
                            )}
                            {storeOptions.map(s => (
                                <option key={s} value={s}>{formatStoreDisplayName(s)}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Dòng 2: Tùy chọn riêng theo từng Tab & Công cụ xuất ảnh */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-slate-200/80 text-xs">
                    <div className="flex items-center gap-3 flex-wrap">
                        {activeTab === 'realtime' ? (
                            <label
                                htmlFor="daily-toggle-points"
                                className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer select-none text-slate-700 font-medium"
                            >
                                <input
                                    id="daily-toggle-points"
                                    name="showPoints"
                                    type="checkbox"
                                    checked={isPointsEnabled}
                                    onChange={(e) => setIsPointsEnabled(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                                />
                                <span>Hiện cột điểm thi đua</span>
                            </label>
                        ) : (
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-1.5 text-slate-700 font-bold">
                                    <Calendar className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                                    <span>Kỳ Tháng {remainingData.selectedMonth}/{remainingData.selectedYear}</span>
                                </div>
                                <div className="text-[11px] font-semibold text-slate-700 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-sm tabular-nums">
                                    Số ngày còn lại: <span className="font-black text-amber-800">{remainingData.remainingDays} ngày</span>
                                </div>
                            </div>
                        )}

                        <div className="text-[11px] text-slate-600 font-medium tabular-nums hidden sm:inline">
                            {isLoadingSessions && allData.length === 0
                                ? 'Đang tải dữ liệu Cloud...'
                                : (allData.length > 0 ? `Đã nạp ${allData.length} mục thi đua` : 'Chưa có dữ liệu')}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto">
                        <ReportActionButtons
                            onExportImage={() => handleCaptureImage('save')}
                            onCopyImage={() => handleCaptureImage('copy')}
                            isExporting={isExporting}
                            isCopying={isCopying}
                            exportButtonLabel="LƯU ẢNH"
                            copyImageButtonLabel="COPY ẢNH"
                            hasAssessment={false}
                            assessmentTemplates={currentAssessmentTemplates}
                            onCopyText={() => {
                                const activeIdx = (summaryMode >= 0 && summaryMode < currentAssessmentTemplates.length) ? summaryMode : 0;
                                const targetTpl = currentAssessmentTemplates[activeIdx] || currentAssessmentTemplates[0];
                                if (targetTpl?.content) {
                                    navigator.clipboard.writeText(targetTpl.content);
                                    showToast(`Đã copy ${targetTpl.title || 'văn bản tóm tắt'}!`);
                                }
                            }}
                            reportTitle={currentReportTitle}
                        />
                    </div>
                </div>
            </div>

            {/* VÙNG XUẤT ẢNH BÁO CÁO (HTML2CANVAS EXPORT AREA) */}
            <div
                ref={exportRef}
                data-report-table="true"
                className="bg-white rounded-2xl p-4 sm:p-6 border border-slate-200 shadow-sm space-y-4 font-avo"
            >
                {/* Header Báo Cáo */}
                <div className="text-center pb-3 border-b-2 border-blue-600">
                    <h2 className="text-lg sm:text-xl font-black text-blue-700 uppercase tracking-wide">
                        {(selectedStore === 'Tổng' || selectedStore === 'all') ? 'TỔNG TOÀN CỤM' : getShortStoreName(selectedStore)}
                    </h2>
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-0.5">
                        {activeTab === 'remaining'
                            ? `🎯 BÁO CÁO REALTIME - MỤC TIÊU CÒN LẠI • NGÀY ${formatDate(new Date())} (CÒN ${remainingData.remainingDays} NGÀY)`
                            : `⚡ BÁO CÁO DOANH THU & THI ĐUA REALTIME • NGÀY ${formatDate(new Date())}`
                        }
                    </p>
                </div>

                {/* THẺ CHỈ SỐ KPI TỔNG HỢP */}
                {(() => {
                    const revVal = currentRevenue ? (currentRevenue.rev || currentRevenue.rawRev || 0) : 0;
                    const effectiveDtqdTarget = (activeDailyTarget?.target_dtqd || 0) > 0
                        ? activeDailyTarget!.target_dtqd
                        : (currentRevenue?.target || 0);
                    const dtqdPct = effectiveDtqdTarget > 0 ? (revVal / effectiveDtqdTarget) * 100 : 0;
                    const stretchInfo = resolveStretchTargetInfo(activeDailyTarget, effectiveDtqdTarget);
                    const stretchDtqdTarget = stretchInfo.stretchTargetDtqd;
                    const stretchDtqdPct = stretchDtqdTarget > 0 ? (revVal / stretchDtqdTarget) * 100 : 0;
                    const tgPct = currentRevenue ? (currentRevenue.pctTraGop || 0) : 0;
                    const tgTarget = activeDailyTarget?.target_tg_pct || 0;
                    const qdTarget = activeDailyTarget?.target_qd_pct || 0;
                    const totalCards = 2 + (hasInstallmentData ? 2 : 0) + (hasQdEfficiency ? 1 : 0);
                    const gridColsClass =
                        totalCards >= 5
                            ? 'grid-cols-2 sm:grid-cols-5'
                            : totalCards === 4
                            ? 'grid-cols-2 sm:grid-cols-4'
                            : totalCards === 3
                            ? 'grid-cols-1 sm:grid-cols-3'
                            : 'grid-cols-2';

                    return (
                        <div data-kpi-grid="true" className={`grid ${gridColsClass} gap-2.5 text-center`}>
                            <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-2.5 shadow-sm">
                                <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">DOANH THU QĐ</span>
                                <span className="text-base sm:text-lg font-black text-slate-900 font-mono tabular-nums">
                                    {formatValue(revVal)}
                                </span>
                                {effectiveDtqdTarget > 0 && (
                                    <span className={`text-[10px] font-bold block mt-0.5 tabular-nums ${revVal >= effectiveDtqdTarget ? 'text-emerald-700' : 'text-rose-700'}`}>
                                        MT: {formatValue(effectiveDtqdTarget)} ({dtqdPct.toFixed(0)}%)
                                    </span>
                                )}
                                {stretchDtqdTarget > 0 && (
                                    <span className={`text-[9.5px] font-bold block mt-0.5 tabular-nums ${revVal >= stretchDtqdTarget ? 'text-emerald-800' : 'text-amber-800'}`}>
                                        {stretchInfo.mode === 'fixed'
                                            ? `Cần chạy: ${formatValue(stretchDtqdTarget)} (${stretchDtqdPct.toFixed(0)}%)`
                                            : `+${stretchInfo.stretchPct}%: ${formatValue(stretchDtqdTarget)} (${stretchDtqdPct.toFixed(0)}%)`}
                                    </span>
                                )}
                            </div>

                            {hasInstallmentData && (
                                <>
                                    <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-2.5 shadow-sm">
                                        <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">DT TRẢ GÓP</span>
                                        <span className="text-base sm:text-lg font-black text-slate-900 font-mono tabular-nums">
                                            {formatValue(currentRevenue ? currentRevenue.dtTraGop : 0)}
                                        </span>
                                    </div>

                                    <div className="bg-slate-50 border border-slate-300 rounded-xl p-2.5 shadow-sm">
                                        <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">% TRẢ GÓP</span>
                                        <span className="text-base sm:text-lg font-black text-slate-900 font-mono tabular-nums">
                                            {tgPct.toFixed(1)}%
                                        </span>
                                        {tgTarget > 0 && (
                                            <span className={`text-[10px] font-bold block mt-0.5 tabular-nums ${tgPct >= tgTarget ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                MT: {tgTarget.toFixed(1)}%
                                            </span>
                                        )}
                                    </div>
                                </>
                            )}

                            {hasQdEfficiency && (
                                <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-2.5 shadow-sm">
                                    <span className="text-[10px] font-bold text-indigo-900 uppercase tracking-wider block">% HIỆU QUẢ QĐ</span>
                                    <span className={`text-base sm:text-lg font-black font-mono tabular-nums ${activeDerivedMetrics.qdEfficiencyPct >= 0 ? 'text-emerald-800' : 'text-rose-700'}`}>
                                        {activeDerivedMetrics.qdEfficiencyPct >= 0 ? '+' : ''}{activeDerivedMetrics.qdEfficiencyPct.toFixed(1)}%
                                    </span>
                                    <span className="text-[10px] text-slate-600 font-bold block mt-0.5 tabular-nums">
                                        DT Thực: {formatValue(activeDerivedMetrics.actualRevenue)}
                                        {qdTarget !== 0 ? ` • MT: ${qdTarget >= 0 ? '+' : ''}${qdTarget.toFixed(1)}%` : ''}
                                    </span>
                                </div>
                            )}

                            {activeTab === 'realtime' ? (
                                <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2.5 shadow-sm">
                                    <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">MỤC ĐẠT THI ĐUA</span>
                                    <span className="text-base sm:text-lg font-black text-emerald-800 font-mono tabular-nums">
                                        {realtimeStats.passed} / {realtimeStats.total}
                                    </span>
                                    <span className="text-[10px] text-slate-600 font-bold block mt-0.5 tabular-nums">
                                        %HT: {realtimeStats.passRate}%
                                    </span>
                                </div>
                            ) : (
                                <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2.5 shadow-sm">
                                    <span className="text-[10px] font-bold text-emerald-900 uppercase tracking-wider block">
                                        {!remainingData.hasRealtimeData
                                            ? 'TIẾN ĐỘ LŨY KẾ THÁNG'
                                            : remainingData.targetViewMode === 'OVERALL_COMBINED'
                                                ? 'ĐẠT MỤC TIÊU THÁNG (LK+RT)'
                                                : 'ĐẠT TARGET NGÀY'}
                                    </span>
                                    <span className="text-base sm:text-lg font-black text-emerald-800 font-mono tabular-nums">
                                        {remainingData.stats.pass.length} / {remainingData.stats.total} NH
                                    </span>
                                    <span className="text-[10px] text-slate-600 font-bold block mt-0.5 tabular-nums">
                                        Tỷ lệ đạt: {remainingData.stats.passRate.toFixed(0)}%
                                    </span>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* BẢNG SỐ LIỆU TƯƠNG ỨNG THEO TAB */}
                {activeTab === 'realtime' ? (
                    <DailyRealtimeTable
                        campaigns={filteredRealtimeCampaigns}
                        isPointsEnabled={isPointsEnabled}
                        isLoading={isLoadingSessions && allData.length === 0}
                    />
                ) : (
                    <DailyRemainingTable
                        campaigns={remainingData.displayedCampaigns}
                        showCompletedCampaigns={remainingData.showCompletedCampaigns}
                        onToggleShowCompleted={remainingData.setShowCompletedCampaigns}
                        completedCount={remainingData.completedCount}
                        sortMode={remainingData.sortMode}
                        onSortModeChange={remainingData.setSortMode}
                        targetViewMode={remainingData.targetViewMode}
                        onTargetViewModeChange={remainingData.setTargetViewMode}
                        projectedFilter={remainingData.projectedFilter}
                        onProjectedFilterChange={remainingData.setProjectedFilter}
                        projectedGroupCounts={remainingData.projectedGroupCounts}
                        hasRealtimeData={remainingData.hasRealtimeData}
                        isLoading={isLoadingSessions && allData.length === 0}
                    />
                )}
            </div>

            {/* KHỐI TÓM TẮT GỬI MESSAGING APP */}
            {currentAssessmentTemplates.length > 0 && (
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                                <Info className="w-4 h-4 text-blue-600" aria-hidden="true" />
                                <span>Nhận xét kết quả:</span>
                            </span>

                            {/* Cụm nút chọn mẫu nhận xét */}
                            <div
                                role="tablist"
                                aria-label="Mẫu nhận xét kết quả"
                                className="inline-flex p-0.5 bg-slate-100 rounded-lg text-xs font-bold border border-slate-200 flex-wrap"
                            >
                                {currentAssessmentTemplates.map((tpl, idx) => {
                                    const activeIdx = summaryMode >= currentAssessmentTemplates.length ? 0 : summaryMode;
                                    const isSelected = activeIdx === idx;
                                    return (
                                        <button
                                            key={tpl.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={isSelected}
                                            onClick={() => setSummaryMode(idx)}
                                            className={`px-2.5 py-1 min-h-[30px] rounded-md transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${isSelected
                                                ? 'bg-white text-blue-700 shadow-sm'
                                                : 'text-slate-700 hover:text-slate-900'
                                                }`}
                                        >
                                            {tpl.title.split(':')[0]}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                const activeIdx = (summaryMode >= 0 && summaryMode < currentAssessmentTemplates.length) ? summaryMode : 0;
                                const textToCopy = currentAssessmentTemplates[activeIdx]?.content || '';
                                if (textToCopy) {
                                    navigator.clipboard.writeText(textToCopy);
                                    showToast(`Đã copy ${currentAssessmentTemplates[activeIdx]?.title || 'văn bản tóm tắt'}!`);
                                }
                            }}
                            className="px-3 py-1.5 min-h-[34px] rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition cursor-pointer self-start sm:self-auto inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy nhận xét</span>
                        </button>
                    </div>

                    <div className="text-[11px] text-slate-600 font-medium italic">
                        {currentAssessmentTemplates[summaryMode >= currentAssessmentTemplates.length ? 0 : summaryMode]?.description}
                    </div>

                    <pre className="font-mono text-xs p-3.5 bg-slate-50 border border-slate-200 rounded-xl whitespace-pre-wrap leading-relaxed text-slate-800 max-h-56 overflow-y-auto">
                        {currentAssessmentTemplates[summaryMode >= currentAssessmentTemplates.length ? 0 : summaryMode]?.content}
                    </pre>
                </div>
            )}

            {/* MODAL NẠP DỮ LIỆU REALTIME MỚI (OCR & NHẬP TRỰC QUAN DOANH THU & THI ĐUA) */}
            <RealtimeDataUpdateModal
                isOpen={isUpdateModalOpen}
                onClose={() => setIsUpdateModalOpen(false)}
                onSavedSuccessfully={handleSavedSuccessfully}
                availableStores={isAdmin ? availableStores : availableStores.filter(s => canAccessStore(s.name) || canAccessStore(s.code || ''))}
                campaignDict={campaignsDict}
                isAdmin={isAdmin}
                currentUserName={currentUser?.full_name || currentUser?.employee_id || 'ADMIN'}
                existingSessions={realtimeSessions}
                initialTab={updateModalInitialTab}
            />


            {/* MODAL CẤU HÌNH MỤC TIÊU NGÀY (DTQĐ, %TG, %QĐ) */}
            <DailyStoreTargetConfigModal
                isOpen={isTargetModalOpen}
                onClose={() => setIsTargetModalOpen(false)}
                storeOptions={storeOptions}
                availableStores={availableStores}
                isAdmin={isAdmin}
                currentUserName={currentUser?.full_name || currentUser?.employee_id || 'ADMIN'}
                onSaved={(dateStr, records) => {
                    if (dateStr === getTodayDateString()) {
                        setDailyStoreTargets(records);
                    }
                    showToast(`🎯 Đã lưu mục tiêu ngày ${dateStr.split('-').reverse().join('/')}!`);
                }}
            />

            {/* MODAL QUẢN LÝ CÁC PHIÊN REALTIME CLOUD (DÀNH RIÊNG CHO ADMIN) */}
            {isAdmin && (
                <RealtimeSessionManagerModal
                    isOpen={isManagerModalOpen}
                    onClose={() => setIsManagerModalOpen(false)}
                    sessions={allCloudSessions}
                    availableStores={availableStores}
                    onRefresh={() => loadRealtimeSessions()}
                    onSessionsUpdated={() => loadRealtimeSessions()}
                />
            )}
        </div>
    );
}