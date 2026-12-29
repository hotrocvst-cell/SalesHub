import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Activity,
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    Calendar,
    Camera,
    CheckCircle2,
    Copy,
    FileSpreadsheet,
    HeartPulse,
    History,
    Loader2,
    Minus,
    Plus,
    ShieldAlert,
    ShieldCheck,
    Store,
    Trash2,
    TrendingUp
} from 'lucide-react';
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import UnifiedReportStatusBar from '../../shared/components/report/UnifiedReportStatusBar';
import {
    buildReportImageFileName,
    copyReportCanvasToClipboard,
    downloadReportCanvas,
    generateStandardReportCanvas
} from '../../shared/utils/exportImage';
import { formatDate, getTodayDateString } from '../../core/lib/formatters';
import {
    computeSsgDelta,
    computeSsgInsights,
    formatSsgNumber,
    formatSsgPercent,
    parseSsgMessage,
    SAMPLE_SSG_MESSAGE
} from './ssgParser';
import {
    deleteSsgSnapshot,
    fetchSsgSnapshots,
    SSG_SQL_DDL,
    SSG_TABLE_NAME,
    syncLocalSsgToCloud,
    upsertSsgSnapshot
} from './ssgService';
import SsgImportModal, { type SsgStoreOption } from './components/SsgImportModal';
import type { SsgCloudState, SsgHealthSnapshot, SsgRankTier } from './types';

const DEFAULT_CLUSTER_SCOPES: SsgStoreOption[] = [
    { key: 'CUM_290_TCD', name: 'Cụm 290 Trương Công Định (Toàn cụm)' },
    { key: '111', name: 'ST 111 - TGD_HCM_TTN - 290 Trương Công Định (chưa tách số riêng)' },
    { key: '10335', name: 'ST 10335 - AAR_HCM_TTN - 290 Trương Công Định (chưa tách số riêng)' }
];

function isClusterKey(key?: string | null): boolean {
    return !key || key.startsWith('CUM_') || key === 'ALL';
}

function extractStoreKey(storeStr?: string | null): string {
    if (!storeStr) return '';
    const m = String(storeStr).match(/\b(111|10335|\d{3,6})\b/);
    return m ? m[1] : String(storeStr).trim();
}

function buildDemoSnapshot(store: SsgStoreOption, reportDate: string): SsgHealthSnapshot {
    const parsed = parseSsgMessage(SAMPLE_SSG_MESSAGE).data;
    return {
        id: 'demo-preview',
        store_key: store.key,
        store_name: store.name,
        report_date: reportDate,
        month_label: parsed.month_label || 'T12',
        year_current: parsed.year_current || 2026,
        year_prev: parsed.year_prev || 2025,
        rolling_3m_label: parsed.rolling_3m_label || '3T 10-11-12',
        quarter_label: parsed.quarter_label || 'QUÝ 4 (T10 + T11 + T12)',
        lk_dtqd_current: parsed.lk_dtqd_current ?? 15679,
        lk_dtqd_prev: parsed.lk_dtqd_prev ?? 12036,
        diff_dtqd_month: parsed.diff_dtqd_month ?? 3643,
        ssg_dtqd_month: parsed.ssg_dtqd_month ?? 30.3,
        rank_ssg_month: parsed.rank_ssg_month ?? 174,
        tier_ssg_month: parsed.tier_ssg_month ?? null,
        diff_dtqd_3m: parsed.diff_dtqd_3m ?? 21536,
        ssg_dtqd_3m: parsed.ssg_dtqd_3m ?? 37.6,
        rank_ssg_3m: parsed.rank_ssg_3m ?? 58,
        tier_ssg_3m: parsed.tier_ssg_3m ?? 'Top',
        bottom_3m_threshold: parsed.bottom_3m_threshold ?? 16.9,
        warning_text: parsed.warning_text ?? 'SSG dưới 16.9% sẽ vào Bottom 3T',
        diff_dtqd_quarter: parsed.diff_dtqd_quarter ?? 21536,
        ssg_dtqd_quarter: parsed.ssg_dtqd_quarter ?? 37.6,
        rank_ssg_quarter: parsed.rank_ssg_quarter ?? 58,
        tier_ssg_quarter: parsed.tier_ssg_quarter ?? 'Top',
        ssg_dtqd_year: parsed.ssg_dtqd_year ?? 30.8,
        rank_ssg_year: parsed.rank_ssg_year ?? 60,
        tier_ssg_year: parsed.tier_ssg_year ?? 'Top',
        hqqd_month: parsed.hqqd_month ?? 51.8,
        rank_hqqd_month: parsed.rank_hqqd_month ?? 72,
        tier_hqqd_month: parsed.tier_hqqd_month ?? 'Top',
        hqqd_year: parsed.hqqd_year ?? 144.7,
        rank_hqqd_year: parsed.rank_hqqd_year ?? 26,
        tier_hqqd_year: parsed.tier_hqqd_year ?? 'Top',
        installment_ratio_month: parsed.installment_ratio_month ?? 45.7,
        installment_ratio_year: parsed.installment_ratio_year ?? 31.2,
        raw_message: SAMPLE_SSG_MESSAGE,
        updated_by: 'Dữ liệu minh họa',
        updated_at: new Date().toISOString(),
        _isLocalOnly: true
    };
}

function RankBadge({ rank, tier }: { rank: number | null; tier: SsgRankTier }) {
    if (rank == null) return <span className="text-slate-400 text-xs">—</span>;
    if (tier === 'Top') {
        return (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums whitespace-nowrap">
                #{rank} Top
            </span>
        );
    }
    if (tier === 'Bottom') {
        return (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 tabular-nums whitespace-nowrap">
                #{rank} Bottom
            </span>
        );
    }
    return (
        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums whitespace-nowrap">
            #{rank}
        </span>
    );
}

function DeltaChip({ value, suffix = '', invertGood = false }: { value: number | null | undefined; suffix?: string; invertGood?: boolean }) {
    if (value == null || !Number.isFinite(value)) return <span className="text-[11px] text-slate-400">—</span>;
    if (value === 0) {
        return (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-500 tabular-nums">
                <Minus className="w-3 h-3" aria-hidden="true" />0{suffix}
            </span>
        );
    }
    const isGood = invertGood ? value < 0 : value > 0;
    return (
        <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums ${
                isGood ? 'text-emerald-700' : 'text-rose-700'
            }`}
        >
            {value > 0 ? (
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            ) : (
                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
            )}
            {value > 0 ? `+${value}` : value}
            {suffix}
        </span>
    );
}

export default function SsgHealthPage() {
    const { currentUser, isAdmin } = useAuth();
    const { canExportExcel } = useExcelExportPermission('/suc-khoe-ssg');

    const [activeTab, setActiveTab] = useState<'overview' | 'history'>('overview');
    const [snapshots, setSnapshots] = useState<SsgHealthSnapshot[]>([]);
    const [cloudState, setCloudState] = useState<SsgCloudState>({
        storageType: 'cloud',
        syncStatus: 'synced',
        tableReady: true,
        unsyncedCount: 0
    });
    const [isLoading, setIsLoading] = useState(true);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [isDemoMode, setIsDemoMode] = useState(false);
    const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

    const todayStr = useMemo(() => getTodayDateString(), []);
    const captureRef = useRef<HTMLDivElement>(null);

    // Xác định danh sách Phạm vi (mặc định xem theo Cụm, giữ sẵn ST lẻ để mở rộng sau)
    const availableStores = useMemo<SsgStoreOption[]>(() => {
        const list = [...DEFAULT_CLUSTER_SCOPES];
        const userKey = extractStoreKey(currentUser?.store_name);
        if (userKey && !list.some(s => s.key === userKey)) {
            list.push({ key: userKey, name: `ST ${currentUser?.store_name}` });
        }
        return list;
    }, [currentUser?.store_name]);

    const [selectedStoreKey, setSelectedStoreKey] = useState<string>('CUM_290_TCD');
    const [selectedDate, setSelectedDate] = useState<string>('');

    const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
        setToast({ type, message });
        window.setTimeout(() => {
            setToast(prev => (prev?.message === message ? null : prev));
        }, 3500);
    }, []);

    const loadData = useCallback(async () => {
        setIsLoading(true);
        const { items, cloudState: nextCloud } = await fetchSsgSnapshots();
        setSnapshots(items);
        setCloudState(nextCloud);
        setIsLoading(false);
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const storeSnapshots = useMemo(() => {
        return snapshots
            .filter(s => s.store_key === selectedStoreKey)
            .sort((a, b) => b.report_date.localeCompare(a.report_date));
    }, [snapshots, selectedStoreKey]);

    const selectedStoreObj = useMemo(
        () => availableStores.find(s => s.key === selectedStoreKey) || availableStores[0],
        [availableStores, selectedStoreKey]
    );

    // Tự động chọn ngày mới nhất của ST khi đổi ST hoặc load dữ liệu mới (bỏ qua lúc đang tải để không ghi đè ngày vừa nạp)
    useEffect(() => {
        if (isLoading) return;
        if (storeSnapshots.length > 0) {
            if (!selectedDate || !storeSnapshots.some(s => s.report_date === selectedDate)) {
                setSelectedDate(storeSnapshots[0].report_date);
            }
            setIsDemoMode(false);
        } else {
            setSelectedDate(todayStr);
        }
    }, [isLoading, storeSnapshots, selectedDate, todayStr]);

    const activeSnapshot = useMemo<SsgHealthSnapshot | null>(() => {
        if (storeSnapshots.length > 0) {
            return storeSnapshots.find(s => s.report_date === selectedDate) || storeSnapshots[0];
        }
        if (isDemoMode) {
            return buildDemoSnapshot(selectedStoreObj, todayStr);
        }
        return null;
    }, [storeSnapshots, selectedDate, isDemoMode, selectedStoreObj, todayStr]);

    const previousSnapshot = useMemo<SsgHealthSnapshot | null>(() => {
        if (!activeSnapshot || activeSnapshot.id === 'demo-preview') return null;
        const idx = storeSnapshots.findIndex(s => s.report_date === activeSnapshot.report_date);
        if (idx >= 0 && idx + 1 < storeSnapshots.length) {
            return storeSnapshots[idx + 1];
        }
        return null;
    }, [activeSnapshot, storeSnapshots]);

    const insights = useMemo(() => (activeSnapshot ? computeSsgInsights(activeSnapshot) : null), [activeSnapshot]);
    const deltas = useMemo(
        () => (activeSnapshot ? computeSsgDelta(activeSnapshot, previousSnapshot) : null),
        [activeSnapshot, previousSnapshot]
    );

    const canUpdate = useMemo(() => {
        const role = String(currentUser?.role || '').toUpperCase();
        return isAdmin || role === 'QUAN_LY' || role === 'TRUONG_CA';
    }, [isAdmin, currentUser?.role]);

    const handleSaveSnapshot = async (snapshot: SsgHealthSnapshot) => {
        const res = await upsertSsgSnapshot(snapshot);
        if (res.saved) {
            setIsDemoMode(false);
            setSnapshots(prev => {
                const filtered = prev.filter(
                    item => !(item.store_key === res.saved.store_key && item.report_date === res.saved.report_date)
                );
                return [res.saved, ...filtered].sort((a, b) => b.report_date.localeCompare(a.report_date));
            });
            setSelectedStoreKey(res.saved.store_key);
            setSelectedDate(res.saved.report_date);
            setActiveTab('overview');
            await loadData();
            if (res.syncedToCloud) {
                showToast('success', 'Đã lưu và đồng bộ Sức khỏe SSG lên Supabase Cloud.');
            } else {
                showToast('info', res.errorMessage || 'Đã lưu tạm trên máy (chờ đồng bộ Cloud).');
            }
            return { ok: true, syncedToCloud: res.syncedToCloud };
        }
        return { ok: false, syncedToCloud: false, errorMessage: res.errorMessage };
    };

    const handleDeleteSnapshot = async (snap: SsgHealthSnapshot) => {
        const scopeLabel = isClusterKey(snap.store_key) ? snap.store_name : `ST ${snap.store_key}`;
        if (!window.confirm(`Xóa bản ghi Sức khỏe SSG ngày ${formatDate(snap.report_date)} của ${scopeLabel}?`)) {
            return;
        }
        const res = await deleteSsgSnapshot(snap);
        if (res.ok) {
            showToast('success', 'Đã xóa bản ghi.');
            await loadData();
        } else {
            showToast('error', res.errorMessage || 'Không thể xóa bản ghi.');
        }
    };

    const handleSyncCloud = async () => {
        setCloudState(prev => ({ ...prev, syncStatus: 'syncing' }));
        const res = await syncLocalSsgToCloud();
        if (res.tableReady) {
            showToast('success', res.syncedCount > 0 ? `Đã đồng bộ ${res.syncedCount} bản ghi lên Cloud.` : 'Dữ liệu đã đồng bộ mới nhất.');
        } else {
            showToast('error', res.errorMessage || 'Bảng Supabase chưa sẵn sàng.');
        }
        await loadData();
    };

    const handleExportImage = async (mode: 'download' | 'copy') => {
        if (!captureRef.current || !activeSnapshot || isExporting) return;
        setIsExporting(true);
        try {
            const canvas = await generateStandardReportCanvas(captureRef.current, {
                targetWidth: 840,
                containerSelector: '[data-ssg-report-capture="true"]',
                onCustomClone: (_clonedDoc, clonedReport) => {
                    // Xếp dọc khối biểu đồ khi xuất ảnh portrait để tuyệt đối không chồng lấn & dễ đọc trên smartphone
                    const chartsGrid = clonedReport.querySelector<HTMLElement>('[data-ssg-charts-grid="true"]');
                    if (chartsGrid) {
                        chartsGrid.style.display = 'flex';
                        chartsGrid.style.flexDirection = 'column';
                        chartsGrid.style.gap = '12px';
                        chartsGrid.style.width = '100%';
                    }

                    // Chuẩn hóa khung & viewBox cho mọi biểu đồ Recharts SVG tránh tràn/lệch khi html2canvas vẽ lại
                    clonedReport.querySelectorAll<HTMLElement>('[data-ssg-chart-card="true"]').forEach(card => {
                        card.style.width = '100%';
                        card.style.minWidth = '0';
                        card.style.overflow = 'hidden';
                    });

                    clonedReport.querySelectorAll<HTMLElement>('.recharts-responsive-container').forEach(container => {
                        container.style.width = '100%';
                        container.style.height = '184px';
                        container.style.overflow = 'hidden';
                    });

                    clonedReport.querySelectorAll<HTMLElement>('.recharts-wrapper').forEach(wrapper => {
                        wrapper.style.width = '100%';
                        wrapper.style.maxWidth = '100%';
                        wrapper.style.height = '184px';
                        wrapper.style.overflow = 'hidden';
                        wrapper.style.position = 'relative';
                    });

                    clonedReport.querySelectorAll<SVGSVGElement>('svg.recharts-surface').forEach(svg => {
                        const origW = parseFloat(svg.getAttribute('width') || '0');
                        const origH = parseFloat(svg.getAttribute('height') || '0');
                        if (!svg.getAttribute('viewBox') && origW > 0 && origH > 0) {
                            svg.setAttribute('viewBox', `0 0 ${origW} ${origH}`);
                        }
                        svg.setAttribute('width', '100%');
                        svg.setAttribute('height', '100%');
                        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
                        svg.style.display = 'block';
                        svg.style.width = '100%';
                        svg.style.maxWidth = '100%';
                        svg.style.height = '100%';
                    });
                }
            });
            if (!canvas) throw new Error('Không thể khởi tạo ảnh báo cáo.');

            if (mode === 'copy') {
                const ok = await copyReportCanvasToClipboard(canvas);
                showToast(ok ? 'success' : 'error', ok ? 'Đã sao chép ảnh báo cáo vào clipboard.' : 'Trình duyệt không hỗ trợ copy ảnh trực tiếp.');
            } else {
                const scopeForFile = isClusterKey(activeSnapshot.store_key)
                    ? 'Cum_290_TCD'
                    : `ST_${activeSnapshot.store_key}`;
                const fileName = buildReportImageFileName({
                    reportName: 'Suc_Khoe_SSG',
                    storeOrCluster: scopeForFile
                });
                await downloadReportCanvas(canvas, fileName);
                showToast('success', `Đã tải ảnh: ${fileName}`);
            }
        } catch (err: any) {
            showToast('error', err?.message || 'Xuất ảnh thất bại.');
        } finally {
            setIsExporting(false);
        }
    };

    // Dữ liệu biểu đồ SSG%
    const ssgBarData = useMemo(() => {
        if (!activeSnapshot) return [];
        return [
            { name: activeSnapshot.month_label || 'Tháng', value: activeSnapshot.ssg_dtqd_month ?? 0, color: '#2563eb' },
            { name: '3T gần nhất', value: activeSnapshot.ssg_dtqd_3m ?? 0, color: '#059669' },
            { name: 'Quý', value: activeSnapshot.ssg_dtqd_quarter ?? 0, color: '#0d9488' },
            { name: 'Cả năm', value: activeSnapshot.ssg_dtqd_year ?? 0, color: '#4f46e5' }
        ];
    }, [activeSnapshot]);

    const installmentBarData = useMemo(() => {
        if (!activeSnapshot) return [];
        return [
            { name: activeSnapshot.month_label || 'Tháng', value: activeSnapshot.installment_ratio_month ?? 0, color: '#0284c7' },
            { name: 'Cả năm', value: activeSnapshot.installment_ratio_year ?? 0, color: '#64748b' }
        ];
    }, [activeSnapshot]);

    const trendChartData = useMemo(() => {
        return [...storeSnapshots]
            .sort((a, b) => a.report_date.localeCompare(b.report_date))
            .map(s => ({
                date: s.report_date.slice(5).replace('-', '/'),
                ssgMonth: s.ssg_dtqd_month,
                ssg3m: s.ssg_dtqd_3m,
                threshold: s.bottom_3m_threshold,
                installment: s.installment_ratio_month
            }));
    }, [storeSnapshots]);

    // Thanh tiến độ an toàn Bottom 3T
    const safetyProgressPct = useMemo(() => {
        if (!activeSnapshot || activeSnapshot.ssg_dtqd_3m == null || activeSnapshot.bottom_3m_threshold == null) return 0;
        const maxScale = Math.max(activeSnapshot.ssg_dtqd_3m, activeSnapshot.bottom_3m_threshold, 30) * 1.25;
        return Math.min(100, Math.max(0, (activeSnapshot.ssg_dtqd_3m / maxScale) * 100));
    }, [activeSnapshot]);

    const thresholdMarkerPct = useMemo(() => {
        if (!activeSnapshot || activeSnapshot.ssg_dtqd_3m == null || activeSnapshot.bottom_3m_threshold == null) return 0;
        const maxScale = Math.max(activeSnapshot.ssg_dtqd_3m, activeSnapshot.bottom_3m_threshold, 30) * 1.25;
        return Math.min(100, Math.max(0, (activeSnapshot.bottom_3m_threshold / maxScale) * 100));
    }, [activeSnapshot]);

    const toneStyles = {
        emerald: {
            bg: 'bg-emerald-50/90 border-emerald-200',
            text: 'text-emerald-900',
            badge: 'bg-emerald-600 text-white',
            Icon: ShieldCheck
        },
        blue: {
            bg: 'bg-blue-50/90 border-blue-200',
            text: 'text-blue-900',
            badge: 'bg-blue-600 text-white',
            Icon: CheckCircle2
        },
        amber: {
            bg: 'bg-amber-50/90 border-amber-200',
            text: 'text-amber-900',
            badge: 'bg-amber-600 text-white',
            Icon: AlertTriangle
        },
        rose: {
            bg: 'bg-rose-50/90 border-rose-200',
            text: 'text-rose-900',
            badge: 'bg-rose-600 text-white',
            Icon: ShieldAlert
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-2 sm:p-4 space-y-3 pb-10">
            {/* Toast notification */}
            {toast && (
                <div
                    data-html2canvas-ignore="true"
                    className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl shadow-lg text-xs font-semibold border transition-all ${
                        toast.type === 'success'
                            ? 'bg-emerald-900 text-white border-emerald-700'
                            : toast.type === 'error'
                            ? 'bg-rose-900 text-white border-rose-700'
                            : 'bg-slate-800 text-white border-slate-700'
                    }`}
                >
                    {toast.message}
                </div>
            )}

            {/* TẦNG 1: Dải trạng thái Cloud & Phiên tinh gọn */}
            <UnifiedReportStatusBar
                latestDataDate={activeSnapshot?.id === 'demo-preview' ? null : activeSnapshot?.report_date}
                expectedDate={todayStr}
                lastUpdatedAt={activeSnapshot?.updated_at}
                lastUpdatedBy={activeSnapshot?.updated_by}
                storeName={isClusterKey(selectedStoreKey) ? 'Cụm 290 TCD' : `ST ${selectedStoreKey}`}
                storageType={cloudState.storageType}
                syncStatus={cloudState.syncStatus}
                tableReady={cloudState.tableReady}
                tableName={SSG_TABLE_NAME}
                unsyncedCount={cloudState.unsyncedCount}
                onSyncNow={handleSyncCloud}
                sqlDdl={SSG_SQL_DDL}
                canUpdate={canUpdate}
                alwaysShowAction={true}
                actionLabel="Nạp tin nhắn"
                onActionClick={() => setIsImportOpen(true)}
            />

            {/* TẦNG 2: Tiêu đề báo cáo & Sub-tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-1" data-html2canvas-ignore="true">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <HeartPulse className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight font-avo">
                                Sức khỏe SSG
                            </h1>
                            {activeSnapshot && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
                                    {activeSnapshot.month_label}/{activeSnapshot.year_current}
                                </span>
                            )}
                            {activeSnapshot?.id === 'demo-preview' && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                    Bản xem thử mẫu
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Sub-tabs switcher */}
                <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto">
                    <button
                        type="button"
                        onClick={() => setActiveTab('overview')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            activeTab === 'overview'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                        Tổng quan
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            activeTab === 'history'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <History className="w-3.5 h-3.5" aria-hidden="true" />
                        Lịch sử ({storeSnapshots.length})
                    </button>
                </div>
            </div>

            {/* TẦNG 3: Thanh bộ lọc chuẩn Smartphone (2 dòng: ST độc lập ở dòng 1) */}
            <div
                data-html2canvas-ignore="true"
                className="bg-white border border-slate-200 rounded-xl p-2.5 sm:p-3 space-y-2 shadow-sm"
            >
                {/* Dòng 1: Chọn ST độc lập */}
                <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 shrink-0">
                        <Store className="w-4 h-4 text-blue-600" aria-hidden="true" />
                        Cụm / ST:
                    </label>
                    <select
                        value={selectedStoreKey}
                        onChange={e => setSelectedStoreKey(e.target.value)}
                        aria-label="Chọn Cụm hoặc ST"
                        className="flex-1 min-w-0 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                    >
                        {availableStores.map(s => (
                            <option key={s.key} value={s.key}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                </div>

                {/* Dòng 2: Chọn ngày + Nút hành động */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                        <select
                            value={activeSnapshot?.report_date || ''}
                            onChange={e => setSelectedDate(e.target.value)}
                            disabled={storeSnapshots.length === 0}
                            aria-label="Chọn ngày báo cáo"
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 disabled:opacity-60 tabular-nums"
                        >
                            {storeSnapshots.length === 0 ? (
                                <option value={todayStr}>{formatDate(todayStr)} (Chưa có dữ liệu)</option>
                            ) : (
                                storeSnapshots.map(s => (
                                    <option key={s.report_date} value={s.report_date}>
                                        {formatDate(s.report_date)} ({s.month_label})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {canUpdate && (
                            <button
                                type="button"
                                onClick={() => setIsImportOpen(true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                            >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                Dán tin nhắn
                            </button>
                        )}
                        {activeSnapshot && activeTab === 'overview' && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => handleExportImage('copy')}
                                    disabled={isExporting}
                                    title="Sao chép ảnh báo cáo"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-50 transition-colors"
                                >
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span className="hidden sm:inline">Copy ảnh</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleExportImage('download')}
                                    disabled={isExporting}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors"
                                >
                                    {isExporting ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                                    )}
                                    Tải ảnh
                                </button>
                            </>
                        )}
                        {canExportExcel && activeSnapshot && (
                            <button
                                type="button"
                                onClick={() => showToast('info', 'Tính năng xuất Excel đang dùng mẫu chuẩn.')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                            >
                                <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                                Excel
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Trạng thái Loading */}
            {isLoading && (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" aria-hidden="true" />
                    <p className="text-xs font-medium">Đang tải dữ liệu Sức khỏe SSG...</p>
                </div>
            )}

            {/* Trạng thái Empty */}
            {!isLoading && !activeSnapshot && (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 sm:p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <HeartPulse className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-base font-bold text-slate-900">
                            Chưa có dữ liệu Sức khỏe SSG cho {isClusterKey(selectedStoreKey) ? 'cụm này' : `ST ${selectedStoreKey}`}
                        </h2>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                            Dán tin nhắn báo cáo SSG hằng ngày để hệ thống sắp xếp, tính biên an toàn Bottom 3T và theo dõi xu hướng.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        {canUpdate && (
                            <button
                                type="button"
                                onClick={() => setIsImportOpen(true)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                Dán tin nhắn đầu tiên
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setIsDemoMode(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors"
                        >
                            <TrendingUp className="w-4 h-4" aria-hidden="true" />
                            Xem bản demo mẫu
                        </button>
                    </div>
                </div>
            )}

            {/* TAB 1: TỔNG QUAN SỨC KHỎE (Vùng xuất ảnh dọc chuẩn 840px, không footer watermark) */}
            {!isLoading && activeSnapshot && insights && activeTab === 'overview' && (
                <div
                    ref={captureRef}
                    data-ssg-report-capture="true"
                    className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm font-avo"
                >
                    {/* Header vùng báo cáo (hiển thị gọn trong ảnh xuất) */}
                    <div className="bg-gradient-to-r from-slate-900 to-blue-900 text-white px-4 py-3.5">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h2 className="text-base sm:text-lg font-black tracking-tight leading-tight">
                                    BÁO CÁO SỨC KHỎE SSG — {activeSnapshot.month_label}/{activeSnapshot.year_current}
                                </h2>
                                <p className="text-xs text-blue-100 mt-0.5 font-medium">
                                    {isClusterKey(activeSnapshot.store_key) ? 'Phạm vi: ' : 'ST: '}
                                    {activeSnapshot.store_name} • Ngày số liệu: {formatDate(activeSnapshot.report_date)}
                                </p>
                            </div>
                            <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                                    toneStyles[insights.overallHealthTone].badge
                                }`}
                            >
                                {insights.overallHealthLabel}
                            </span>
                        </div>
                    </div>

                    <div className="p-3 sm:p-4 space-y-3.5">
                        {/* Khối 1: Đánh giá nhanh & Cảnh báo Bottom 3T */}
                        {(() => {
                            const style = toneStyles[insights.overallHealthTone];
                            const IconComp = style.Icon;
                            return (
                                <div className={`rounded-xl border p-3 space-y-2.5 ${style.bg}`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className={`flex items-center gap-2 font-bold text-sm ${style.text}`}>
                                            <IconComp className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            <span>{insights.safetyLabel}</span>
                                        </div>
                                        <span className="text-xs font-bold text-slate-700 tabular-nums">
                                            {insights.topCount}/{insights.totalRankedMetrics} chỉ số nằm nhóm Top
                                        </span>
                                    </div>

                                    {activeSnapshot.ssg_dtqd_3m != null && activeSnapshot.bottom_3m_threshold != null && (
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 tabular-nums">
                                                <span>
                                                    Ngưỡng Bottom 3T: <strong>{formatSsgPercent(activeSnapshot.bottom_3m_threshold)}</strong>
                                                </span>
                                                <span>
                                                    Hiện tại ({activeSnapshot.rolling_3m_label}):{' '}
                                                    <strong className="text-slate-900">{formatSsgPercent(activeSnapshot.ssg_dtqd_3m)}</strong>
                                                    {insights.safetyMargin3m != null && (
                                                        <span className={insights.safetyMargin3m >= 0 ? ' text-emerald-700' : ' text-rose-700'}>
                                                            {' '}
                                                            ({insights.safetyMargin3m >= 0 ? `+${insights.safetyMargin3m}` : insights.safetyMargin3m}%)
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                            <div className="relative h-3 w-full rounded-full bg-white/80 border border-slate-200 overflow-hidden">
                                                <div
                                                    className={`h-full rounded-full transition-all ${
                                                        insights.safetyStatus === 'danger'
                                                            ? 'bg-rose-500'
                                                            : insights.safetyStatus === 'watch'
                                                            ? 'bg-amber-500'
                                                            : 'bg-emerald-500'
                                                    }`}
                                                    style={{ width: `${safetyProgressPct}%` }}
                                                />
                                                <div
                                                    className="absolute top-0 bottom-0 w-0.5 bg-rose-700"
                                                    style={{ left: `${thresholdMarkerPct}%` }}
                                                    title={`Ngưỡng cảnh báo Bottom 3T: ${activeSnapshot.bottom_3m_threshold}%`}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}

                        {/* Khối 2: 4 Thẻ KPI Cốt Lõi (2 cột trên mobile) */}
                        <div className="grid grid-cols-2 gap-2.5">
                            {/* KPI 1: DTQĐ Tháng */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[11px] font-bold text-slate-600 uppercase">
                                        DTQĐ {activeSnapshot.month_label}
                                    </span>
                                    <RankBadge rank={activeSnapshot.rank_ssg_month} tier={activeSnapshot.tier_ssg_month} />
                                </div>
                                <div>
                                    <div className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums leading-none">
                                        {formatSsgNumber(activeSnapshot.lk_dtqd_current)}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                                        CK {activeSnapshot.year_prev}: {formatSsgNumber(activeSnapshot.lk_dtqd_prev)}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-xs tabular-nums">
                                    <span className="font-bold text-emerald-700">
                                        {formatSsgNumber(activeSnapshot.diff_dtqd_month, true)}
                                    </span>
                                    <span className="font-black text-blue-700">
                                        SSG {formatSsgPercent(activeSnapshot.ssg_dtqd_month)}
                                    </span>
                                </div>
                            </div>

                            {/* KPI 2: SSG 3T & Quý */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[11px] font-bold text-slate-600 uppercase truncate">
                                        {activeSnapshot.rolling_3m_label}
                                    </span>
                                    <RankBadge rank={activeSnapshot.rank_ssg_3m} tier={activeSnapshot.tier_ssg_3m} />
                                </div>
                                <div>
                                    <div className="text-xl sm:text-2xl font-black text-emerald-700 tabular-nums leading-none">
                                        {formatSsgPercent(activeSnapshot.ssg_dtqd_3m)}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                                        +/- DTQĐ: {formatSsgNumber(activeSnapshot.diff_dtqd_3m, true)}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-[11px] text-slate-600 tabular-nums">
                                    <span className="truncate">Quý:</span>
                                    <strong className="text-slate-900">{formatSsgPercent(activeSnapshot.ssg_dtqd_quarter)}</strong>
                                </div>
                            </div>

                            {/* KPI 3: SSG Năm */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[11px] font-bold text-slate-600 uppercase">SSG Năm</span>
                                    <RankBadge rank={activeSnapshot.rank_ssg_year} tier={activeSnapshot.tier_ssg_year} />
                                </div>
                                <div className="text-xl sm:text-2xl font-black text-indigo-700 tabular-nums leading-none">
                                    {formatSsgPercent(activeSnapshot.ssg_dtqd_year)}
                                </div>
                                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-[11px] text-slate-600 tabular-nums">
                                    <span>So với {activeSnapshot.month_label}:</span>
                                    <DeltaChip value={insights.monthVsYearSsgDelta} suffix="%" />
                                </div>
                            </div>

                            {/* KPI 4: Hiệu quả QĐ & Trả chậm */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5">
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[11px] font-bold text-slate-600 uppercase">
                                        HQQĐ {activeSnapshot.month_label}
                                    </span>
                                    <RankBadge rank={activeSnapshot.rank_hqqd_month} tier={activeSnapshot.tier_hqqd_month} />
                                </div>
                                <div>
                                    <div className="text-xl sm:text-2xl font-black text-slate-900 tabular-nums leading-none">
                                        {formatSsgPercent(activeSnapshot.hqqd_month)}
                                    </div>
                                    <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                                        Năm: {formatSsgPercent(activeSnapshot.hqqd_year)}{' '}
                                        {activeSnapshot.rank_hqqd_year ? `(#${activeSnapshot.rank_hqqd_year}${activeSnapshot.tier_hqqd_year ? ` ${activeSnapshot.tier_hqqd_year}` : ''})` : ''}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-[11px] text-slate-600 tabular-nums">
                                    <span>Trả chậm {activeSnapshot.month_label}:</span>
                                    <strong className="text-sky-700">{formatSsgPercent(activeSnapshot.installment_ratio_month)}</strong>
                                </div>
                            </div>
                        </div>

                        {/* Khối 3: Bảng tổng hợp chi tiết gọn (Compact Table, đơn vị triệu đồng) */}
                        <div className="border border-slate-200 rounded-xl overflow-hidden report-table" data-report-table="true">
                            <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
                                <h3 className="text-xs font-extrabold text-slate-800 uppercase">
                                    Bảng tổng hợp chỉ số
                                </h3>
                                <span className="text-[11px] text-slate-500 font-medium">
                                    Đơn vị DTQĐ: triệu đồng
                                </span>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="px-2 py-1.5 text-left">Chỉ số</th>
                                            <th className="px-2 py-1.5 text-right">+/- DTQĐ</th>
                                            <th className="px-2 py-1.5 text-right">Tỷ lệ</th>
                                            <th className="px-2 py-1.5 text-center">BXH</th>
                                            {deltas && <th className="px-2 py-1.5 text-right">So với hôm qua</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-800">
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">SSG DTQĐ {activeSnapshot.month_label}</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-medium">
                                                {formatSsgNumber(activeSnapshot.diff_dtqd_month, true)}
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-blue-700">
                                                {formatSsgPercent(activeSnapshot.ssg_dtqd_month)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_ssg_month} tier={activeSnapshot.tier_ssg_month} />
                                            </td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.ssg_dtqd_month} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">SSG DTQĐ {activeSnapshot.rolling_3m_label}</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-medium">
                                                {formatSsgNumber(activeSnapshot.diff_dtqd_3m, true)}
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-emerald-700">
                                                {formatSsgPercent(activeSnapshot.ssg_dtqd_3m)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_ssg_3m} tier={activeSnapshot.tier_ssg_3m} />
                                            </td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.ssg_dtqd_3m} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">SSG {activeSnapshot.quarter_label}</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-medium">
                                                {formatSsgNumber(activeSnapshot.diff_dtqd_quarter, true)}
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-teal-700">
                                                {formatSsgPercent(activeSnapshot.ssg_dtqd_quarter)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_ssg_quarter} tier={activeSnapshot.tier_ssg_quarter} />
                                            </td>
                                            {deltas && <td className="px-2 py-1.5 text-right text-slate-400">—</td>}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">SSG DTQĐ Năm</td>
                                            <td className="px-2 py-1.5 text-right text-slate-400">—</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-indigo-700">
                                                {formatSsgPercent(activeSnapshot.ssg_dtqd_year)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_ssg_year} tier={activeSnapshot.tier_ssg_year} />
                                            </td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.ssg_dtqd_year} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">Hiệu quả QĐ {activeSnapshot.month_label}</td>
                                            <td className="px-2 py-1.5 text-right text-slate-400">—</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-slate-900">
                                                {formatSsgPercent(activeSnapshot.hqqd_month)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_hqqd_month} tier={activeSnapshot.tier_hqqd_month} />
                                            </td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.hqqd_month} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">Hiệu quả QĐ Năm</td>
                                            <td className="px-2 py-1.5 text-right text-slate-400">—</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-slate-900">
                                                {formatSsgPercent(activeSnapshot.hqqd_year)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <RankBadge rank={activeSnapshot.rank_hqqd_year} tier={activeSnapshot.tier_hqqd_year} />
                                            </td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.hqqd_year} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">Trả chậm {activeSnapshot.month_label}</td>
                                            <td className="px-2 py-1.5 text-right text-slate-400">—</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-black text-sky-700">
                                                {formatSsgPercent(activeSnapshot.installment_ratio_month)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center text-slate-400">—</td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.installment_ratio_month} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                        <tr>
                                            <td className="px-2 py-1.5 font-semibold">Trả chậm Năm</td>
                                            <td className="px-2 py-1.5 text-right text-slate-400">—</td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-bold text-slate-700">
                                                {formatSsgPercent(activeSnapshot.installment_ratio_year)}
                                            </td>
                                            <td className="px-2 py-1.5 text-center text-slate-400">—</td>
                                            {deltas && (
                                                <td className="px-2 py-1.5 text-right">
                                                    <DeltaChip value={deltas.installment_ratio_year} suffix="%" />
                                                </td>
                                            )}
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Khối 4: Biểu đồ trực quan (Recharts, tối ưu dọc cho mobile) */}
                        <div data-ssg-charts-grid="true" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div data-ssg-chart-card="true" className="sm:col-span-2 min-w-0 overflow-hidden rounded-xl border border-slate-200 p-3">
                                <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-2">
                                    So sánh tăng trưởng SSG (%) vs Ngưỡng Bottom 3T
                                </h3>
                                <div className="h-44 w-full overflow-hidden">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={ssgBarData} margin={{ top: 10, right: 10, left: -18, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                                            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="%" />
                                            <Tooltip
                                                formatter={(value: any) => [`${Number(value).toFixed(1)}%`, 'SSG']}
                                                contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#cbd5e1' }}
                                            />
                                            {activeSnapshot.bottom_3m_threshold != null && (
                                                <ReferenceLine
                                                    y={activeSnapshot.bottom_3m_threshold}
                                                    stroke="#be123c"
                                                    strokeDasharray="4 4"
                                                    label={{
                                                        value: `Bottom ${activeSnapshot.bottom_3m_threshold}%`,
                                                        position: 'insideTopRight',
                                                        fill: '#be123c',
                                                        fontSize: 10,
                                                        fontWeight: 700
                                                    }}
                                                />
                                            )}
                                            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                                                {ssgBarData.map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            <div data-ssg-chart-card="true" className="min-w-0 overflow-hidden rounded-xl border border-slate-200 p-3">
                                <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-2">
                                    Tỷ trọng trả chậm (%)
                                </h3>
                                <div className="h-44 w-full overflow-hidden">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={installmentBarData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                                            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                                            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} unit="%" domain={[0, 60]} />
                                            <Tooltip
                                                formatter={(value: any) => [`${Number(value).toFixed(1)}%`, 'Trả chậm']}
                                                contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: '#cbd5e1' }}
                                            />
                                            <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive={false}>
                                                {installmentBarData.map((entry, idx) => (
                                                    <Cell key={idx} fill={entry.color} />
                                                ))}
                                            </Bar>
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>
                        </div>

                        {/* Khối 5: Nhận định nhanh */}
                        {insights.highlights.length > 0 && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                                <h3 className="text-xs font-extrabold text-slate-800 uppercase">
                                    Nhận định nhanh
                                </h3>
                                <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4 leading-relaxed">
                                    {insights.highlights.map((line, idx) => (
                                        <li key={idx}>{line}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 2: LỊCH SỬ & XU HƯỚNG */}
            {!isLoading && activeTab === 'history' && (
                <div className="space-y-3">
                    {storeSnapshots.length >= 2 && (
                        <div className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-4">
                            <h3 className="text-xs font-extrabold text-slate-800 uppercase mb-2">
                                Xu hướng SSG & Trả chậm theo ngày
                            </h3>
                            <div className="h-56 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={trendChartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                                        <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                                        <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                                        <Legend wrapperStyle={{ fontSize: 11 }} />
                                        <Line type="monotone" dataKey="ssgMonth" name="SSG Tháng" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                                        <Line type="monotone" dataKey="ssg3m" name="SSG 3T" stroke="#059669" strokeWidth={2} dot={{ r: 3 }} />
                                        <Line type="monotone" dataKey="threshold" name="Ngưỡng Bottom" stroke="#be123c" strokeDasharray="4 4" dot={false} />
                                        <Line type="monotone" dataKey="installment" name="Trả chậm" stroke="#0284c7" strokeWidth={1.5} dot={{ r: 2 }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                        <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <h3 className="text-xs font-extrabold text-slate-800 uppercase">
                                Lịch sử phiên đã nạp ({storeSnapshots.length})
                            </h3>
                        </div>
                        {storeSnapshots.length === 0 ? (
                            <div className="p-6 text-center text-xs text-slate-500">
                                Chưa có bản ghi lịch sử nào cho {isClusterKey(selectedStoreKey) ? 'Cụm 290 TCD' : `ST ${selectedStoreKey}`}.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="px-2.5 py-2 text-left">Ngày</th>
                                            <th className="px-2 py-2 text-right">DTQĐ</th>
                                            <th className="px-2 py-2 text-right">SSG Tháng</th>
                                            <th className="px-2 py-2 text-right">SSG 3T</th>
                                            <th className="px-2 py-2 text-right">Trả chậm</th>
                                            <th className="px-2 py-2 text-center">Tác vụ</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 text-slate-800">
                                        {storeSnapshots.map(s => (
                                            <tr key={s.report_date} className="hover:bg-slate-50/80">
                                                <td className="px-2.5 py-2 font-semibold tabular-nums whitespace-nowrap">
                                                    {formatDate(s.report_date)}
                                                    {s._isLocalOnly && (
                                                        <span className="ml-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded">
                                                            Local
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-2 py-2 text-right tabular-nums">
                                                    {formatSsgNumber(s.lk_dtqd_current)}
                                                </td>
                                                <td className="px-2 py-2 text-right tabular-nums font-bold text-blue-700">
                                                    {formatSsgPercent(s.ssg_dtqd_month)}
                                                </td>
                                                <td className="px-2 py-2 text-right tabular-nums font-bold text-emerald-700">
                                                    {formatSsgPercent(s.ssg_dtqd_3m)}
                                                </td>
                                                <td className="px-2 py-2 text-right tabular-nums">
                                                    {formatSsgPercent(s.installment_ratio_month)}
                                                </td>
                                                <td className="px-2 py-2 text-center whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedDate(s.report_date);
                                                            setActiveTab('overview');
                                                        }}
                                                        className="text-blue-600 hover:text-blue-800 font-bold text-[11px] mr-2"
                                                    >
                                                        Xem
                                                    </button>
                                                    {canUpdate && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteSnapshot(s)}
                                                            aria-label={`Xóa bản ghi ngày ${formatDate(s.report_date)}`}
                                                            className="text-slate-400 hover:text-rose-600 align-middle"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 inline" aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal nạp tin nhắn */}
            <SsgImportModal
                isOpen={isImportOpen}
                onClose={() => setIsImportOpen(false)}
                stores={availableStores}
                defaultStoreKey={selectedStoreKey}
                defaultDate={todayStr}
                updatedBy={currentUser?.full_name || currentUser?.employee_id || 'Quản lý'}
                onSave={handleSaveSnapshot}
            />
        </div>
    );
}
