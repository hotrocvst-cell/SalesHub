import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    Copy,
    Download,
    Image as ImageIcon,
    Pencil,
    Plus,
    RotateCcw,
    Save,
    Settings2,
    Trash2,
    X
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import { cleanEmployeeName, getShortenedEmployeeName } from '../../core/lib/formatters';
import {
    buildReportImageFileName,
    copyReportCanvasToClipboard,
    downloadReportCanvas,
    generateStandardReportCanvas
} from '../../shared/utils/exportImage';
import {
    DEFAULT_TEMPLATE_CONFIG,
    type DynamicValuesMap,
    type SalesClosingEntry,
    type SalesClosingTemplateConfig,
    calculateAchievedCount,
    cloneTemplate,
    formatSalesClosingMessage,
    formatShortDateVN,
    getEntryPaymentValues,
    getTodayLocalDate,
    isAddonAchieved,
    loadLocalEntries,
    saveLocalEntries
} from './types';
import {
    SALES_CLOSING_TEMPLATES_SQL_DDL,
    SALES_CLOSING_TEMPLATES_TABLE,
    fetchStoreTemplate,
    saveStoreTemplate
} from './templateService';
import { SalesClosingImageCard } from './components/SalesClosingImageCard';
import { TemplateEditorModal } from './components/TemplateEditorModal';

type PageTab = 'order' | 'daily';

export default function SalesClosingReportPage() {
    const { currentUser: user } = useAuth();
    const defaultStore = user?.store_name || '';
    const defaultEmpId = user?.employee_id || '';
    const defaultEmpName = user?.full_name || '';
    const canEditTemplate =
        user?.role === 'ADMIN' || user?.role === 'QUAN_LY' || user?.role === 'TRUONG_CA';

    const [activeTab, setActiveTab] = useState<PageTab>('order');
    const [entries, setEntries] = useState<SalesClosingEntry[]>(() => loadLocalEntries());
    const [editingId, setEditingId] = useState<string | null>(null);

    // Bộ lọc đơn giản
    const [selectedStore, setSelectedStore] = useState<string>(defaultStore);
    const [reportDate, setReportDate] = useState<string>(getTodayLocalDate());
    const [employeeId, setEmployeeId] = useState<string>(defaultEmpId);
    const [employeeName, setEmployeeName] = useState<string>(defaultEmpName);

    // Trạng thái mẫu báo cáo (Cloud-first + Local cache)
    const [template, setTemplate] = useState<SalesClosingTemplateConfig>(() =>
        cloneTemplate(DEFAULT_TEMPLATE_CONFIG)
    );
    const [templateSource, setTemplateSource] = useState<'cloud' | 'cache' | 'default'>('default');
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [lastTemplateSync, setLastTemplateSync] = useState<string | null>(null);
    const [templateEditorOpen, setTemplateEditorOpen] = useState<boolean>(false);
    const [isSavingTemplate, setIsSavingTemplate] = useState<boolean>(false);

    // Dữ liệu form đơn hàng (lưu local)
    const [paymentValues, setPaymentValues] = useState<DynamicValuesMap>({});
    const [addons, setAddons] = useState<DynamicValuesMap>({});
    const [hasPmh, setHasPmh] = useState(false);
    const [pmhUsages, setPmhUsages] = useState<string[]>(['']);
    const [consultNote, setConsultNote] = useState('');

    // Trạng thái thao tác
    const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [isExporting, setIsExporting] = useState(false);

    const imageCardRef = useRef<HTMLDivElement>(null);

    const showToast = (text: string, type: 'success' | 'error' = 'success') => {
        setToast({ type, text });
        window.setTimeout(() => {
            setToast((prev) => (prev?.text === text ? null : prev));
        }, 3000);
    };

    const loadTemplateFromCloud = useCallback(async (store: string) => {
        const result = await fetchStoreTemplate(store);
        setTemplate(result.config);
        setTableReady(result.tableReady);
        setTemplateSource(result.source);
        setLastTemplateSync(result.updatedAt);
    }, []);

    useEffect(() => {
        void loadTemplateFromCloud(selectedStore || defaultStore);
    }, [selectedStore, defaultStore, loadTemplateFromCloud]);

    const storeOptions = useMemo(() => {
        const set = new Set<string>();
        if (defaultStore) set.add(defaultStore);
        user?.accessible_stores?.forEach((s) => s && set.add(s));
        entries.forEach((e) => e.storeName && set.add(e.storeName));
        if (selectedStore) set.add(selectedStore);
        return Array.from(set);
    }, [defaultStore, user?.accessible_stores, entries, selectedStore]);

    const activePaymentFields = useMemo(
        () => template.paymentFields.filter((f) => f.enabled),
        [template.paymentFields]
    );
    const activeAddonFields = useMemo(
        () => template.addonFields.filter((f) => f.enabled),
        [template.addonFields]
    );

    const achievedCount = useMemo(
        () => calculateAchievedCount(addons, activeAddonFields),
        [addons, activeAddonFields]
    );
    const needsConsultEvidence = achievedCount < template.minAchievedThreshold;

    const formattedMessage = useMemo(
        () =>
            formatSalesClosingMessage({
                template,
                paymentValues,
                addons,
                hasPmh,
                pmhUsages,
                consultNote
            }),
        [template, paymentValues, addons, hasPmh, pmhUsages, consultNote]
    );

    const dailyEntries = useMemo(() => {
        return entries
            .filter((e) => e.reportDate === reportDate && (!selectedStore || e.storeName === selectedStore))
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }, [entries, reportDate, selectedStore]);

    const dailyStats = useMemo(() => {
        const total = dailyEntries.length;
        const passTarget = dailyEntries.filter((e) => e.achievedCount >= template.minAchievedThreshold).length;
        const needEvidence = total - passTarget;
        const addonTotals: Record<string, number> = {};
        activeAddonFields.forEach((item) => {
            addonTotals[item.key] = 0;
        });
        dailyEntries.forEach((entry) => {
            activeAddonFields.forEach((item) => {
                if (isAddonAchieved(entry.addons[item.key])) {
                    addonTotals[item.key] = (addonTotals[item.key] || 0) + 1;
                }
            });
        });
        return { total, passTarget, needEvidence, addonTotals };
    }, [dailyEntries, activeAddonFields, template.minAchievedThreshold]);

    const maxIdLength = useMemo(() => {
        if (dailyEntries.length === 0) return 6;
        return Math.max(6, ...dailyEntries.map((r) => String(r.employeeId || '').trim().length));
    }, [dailyEntries]);

    const handlePaymentChange = (key: string, value: string) => {
        setPaymentValues((prev) => ({ ...prev, [key]: value }));
    };

    const handleAddonChange = (key: string, value: string) => {
        setAddons((prev) => ({ ...prev, [key]: value }));
    };

    const handleToggleQuickYes = (key: string) => {
        setAddons((prev) => {
            const current = (prev[key] || '').trim();
            return {
                ...prev,
                [key]: isAddonAchieved(current) ? '' : 'Có'
            };
        });
    };

    const handlePmhUsageChange = (idx: number, value: string) => {
        setPmhUsages((prev) => prev.map((item, i) => (i === idx ? value : item)));
    };

    const handleAddPmhUsage = () => {
        setPmhUsages((prev) => [...prev, '']);
    };

    const handleRemovePmhUsage = (idx: number) => {
        setPmhUsages((prev) => {
            if (prev.length <= 1) return [''];
            return prev.filter((_, i) => i !== idx);
        });
    };

    const handleResetForm = () => {
        setEditingId(null);
        setPaymentValues({});
        setAddons({});
        setHasPmh(false);
        setPmhUsages(['']);
        setConsultNote('');
    };

    const handleSaveEntry = (): SalesClosingEntry => {
        const nowIso = new Date().toISOString();
        const entry: SalesClosingEntry = {
            id: editingId || `sc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            reportDate,
            storeName: selectedStore || defaultStore || 'ST',
            employeeId: employeeId.trim(),
            employeeName: employeeName.trim() || defaultEmpName,
            spc: (paymentValues.spc || '').trim(),
            paymentValues: { ...paymentValues },
            addons: { ...addons },
            achievedCount,
            hasPmh,
            pmhUsages: hasPmh ? pmhUsages.map((u) => u.trim()).filter(Boolean) : [],
            consultNote: consultNote.trim(),
            createdAt: editingId
                ? entries.find((e) => e.id === editingId)?.createdAt || nowIso
                : nowIso,
            updatedAt: nowIso
        };

        const next = editingId
            ? entries.map((item) => (item.id === editingId ? entry : item))
            : [entry, ...entries];

        setEntries(next);
        saveLocalEntries(next);
        setEditingId(entry.id);
        return entry;
    };

    const handleSaveOnly = () => {
        handleSaveEntry();
        showToast('Đã lưu đơn hàng vào bộ nhớ máy (Local).');
    };

    const handleSaveTemplate = async (nextConfig: SalesClosingTemplateConfig) => {
        setIsSavingTemplate(true);
        try {
            const res = await saveStoreTemplate({
                storeName: selectedStore || defaultStore,
                config: nextConfig,
                updatedBy: user?.employee_id,
                updatedByName: user?.full_name
            });
            setTemplate(nextConfig);
            setTableReady(res.tableReady);
            setLastTemplateSync(res.updatedAt);
            if (res.ok) {
                setTemplateSource('cloud');
                setTemplateEditorOpen(false);
                showToast('Đã lưu mẫu lên Cloud — toàn bộ ST sẽ tự nhận mẫu mới.');
            } else {
                setTemplateSource('cache');
                setTemplateEditorOpen(false);
                showToast(res.errorMessage || 'Đã lưu tạm trên máy này (chưa đồng bộ Cloud).', 'error');
            }
        } finally {
            setIsSavingTemplate(false);
        }
    };

    const copyText = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            try {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.focus();
                ta.select();
                const ok = document.execCommand('copy');
                document.body.removeChild(ta);
                return ok;
            } catch {
                return false;
            }
        }
    };

    const handleCopyMessage = async (saveFirst = false) => {
        if (saveFirst) {
            handleSaveEntry();
        }
        const ok = await copyText(formattedMessage);
        if (ok) {
            showToast(
                saveFirst
                    ? 'Đã lưu đơn (Local) & sao chép tin nhắn.'
                    : 'Đã sao chép tin nhắn vào clipboard.'
            );
        } else {
            showToast('Không thể sao chép tự động, vui lòng bôi đen nội dung.', 'error');
        }
    };

    const handleExportImage = async (mode: 'download' | 'copy') => {
        if (!imageCardRef.current || isExporting) return;
        setIsExporting(true);
        try {
            const canvas = await generateStandardReportCanvas(imageCardRef.current, {
                targetWidth: 840
            });
            if (!canvas) {
                showToast('Không thể tạo hình ảnh báo cáo.', 'error');
                return;
            }
            if (mode === 'copy') {
                const copied = await copyReportCanvasToClipboard(canvas);
                if (copied) {
                    showToast('Đã sao chép hình ảnh báo cáo vào clipboard.');
                } else {
                    const fallbackName = buildReportImageFileName({
                        reportName: 'Bao_Cao_Chot_Sale',
                        storeOrCluster: selectedStore || defaultStore || 'ST',
                        period: reportDate
                    });
                    await downloadReportCanvas(canvas, fallbackName);
                    showToast('Thiết bị không hỗ trợ copy ảnh — đã tải ảnh PNG về máy.');
                }
            } else {
                const fileName = buildReportImageFileName({
                    reportName: 'Bao_Cao_Chot_Sale',
                    storeOrCluster: selectedStore || defaultStore || 'ST',
                    period: reportDate
                });
                await downloadReportCanvas(canvas, fileName);
                showToast('Đã xuất hình ảnh báo cáo PNG.');
            }
        } catch {
            showToast('Có lỗi khi xuất hình ảnh báo cáo.', 'error');
        } finally {
            setIsExporting(false);
        }
    };

    const handleEditEntry = (entry: SalesClosingEntry) => {
        setEditingId(entry.id);
        setSelectedStore(entry.storeName);
        setReportDate(entry.reportDate);
        setEmployeeId(entry.employeeId);
        setEmployeeName(entry.employeeName);
        setPaymentValues(getEntryPaymentValues(entry));
        setAddons({ ...entry.addons });
        setHasPmh(entry.hasPmh);
        setPmhUsages(entry.pmhUsages && entry.pmhUsages.length > 0 ? [...entry.pmhUsages] : ['']);
        setConsultNote(entry.consultNote || '');
        setActiveTab('order');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCopySavedEntry = async (entry: SalesClosingEntry) => {
        const msg = formatSalesClosingMessage({
            template,
            paymentValues: getEntryPaymentValues(entry),
            addons: entry.addons || {},
            hasPmh: entry.hasPmh,
            pmhUsages: entry.pmhUsages || [],
            consultNote: entry.consultNote
        });
        const ok = await copyText(msg);
        showToast(
            ok ? 'Đã sao chép tin nhắn của đơn đã lưu.' : 'Không thể sao chép tin nhắn.',
            ok ? 'success' : 'error'
        );
    };

    const handleDeleteEntry = (id: string) => {
        const next = entries.filter((e) => e.id !== id);
        setEntries(next);
        saveLocalEntries(next);
        if (editingId === id) {
            setEditingId(null);
        }
        showToast('Đã xóa đơn hàng khỏi bộ nhớ máy.');
    };

    const dailySummaryMessage = useMemo(() => {
        const lines: string[] = [
            `📊 TỔNG HỢP CHỐT SALE NGÀY ${formatShortDateVN(reportDate)}`,
            `🏬 ST: ${selectedStore || '—'}`,
            `🧾 Tổng đơn: ${dailyStats.total} | Đạt ≥${template.minAchievedThreshold} NH: ${dailyStats.passTarget} | Cần ảnh tư vấn: ${dailyStats.needEvidence}`,
            '',
            '📌 Cộng dồn bán kèm:'
        ];
        activeAddonFields.forEach((item) => {
            lines.push(`${item.messageLabel} ${dailyStats.addonTotals[item.key] || 0}`);
        });
        return lines.join('\n');
    }, [reportDate, selectedStore, dailyStats, activeAddonFields, template.minAchievedThreshold]);

    return (
        <div className="max-w-6xl mx-auto p-2 sm:p-4 space-y-3 pb-10">
            {/* Toast notification */}
            {toast && (
                <div
                    role="status"
                    className={`fixed bottom-4 right-4 z-50 px-3.5 py-2.5 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
                        toast.type === 'success'
                            ? 'bg-emerald-900 text-white border-emerald-700'
                            : 'bg-rose-900 text-white border-rose-700'
                    }`}
                >
                    {toast.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>{toast.text}</span>
                </div>
            )}

            {/* Tầng 1: Trạng thái mẫu Cloud + đơn hàng Local */}
            <CloudDataSyncStatusBanner
                storageType="hybrid"
                syncStatus={templateSource === 'cloud' ? 'synced' : tableReady ? 'synced' : 'unsynced'}
                tableReady={tableReady}
                tableName={SALES_CLOSING_TEMPLATES_TABLE}
                sqlDdl={SALES_CLOSING_TEMPLATES_SQL_DDL}
                lastSyncTime={lastTemplateSync}
                onSyncNow={() => loadTemplateFromCloud(selectedStore || defaultStore)}
                customMessage={
                    templateSource === 'cloud'
                        ? 'Mẫu báo cáo: đồng bộ Cloud (dùng chung ST) • Đơn hàng: lưu Local trên máy'
                        : 'Mẫu báo cáo: dùng mẫu mặc định / cache • Đơn hàng: lưu Local trên máy'
                }
                compact
            />

            {/* Tầng 2: Tiêu đề & Sub-tabs */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-lg sm:text-xl font-black text-slate-900 font-avo tracking-tight">
                            Báo cáo chốt sale
                        </h1>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 tabular-nums">
                            {formatShortDateVN(reportDate)}
                        </span>
                        {editingId && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                Đang sửa đơn đã lưu
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {canEditTemplate && (
                            <button
                                type="button"
                                onClick={() => setTemplateEditorOpen(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm"
                            >
                                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Cấu hình mẫu</span>
                            </button>
                        )}
                        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200">
                            <button
                                type="button"
                                onClick={() => setActiveTab('order')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    activeTab === 'order'
                                        ? 'bg-white text-blue-700 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Đơn hàng lẻ
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveTab('daily')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    activeTab === 'daily'
                                        ? 'bg-white text-blue-700 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Cuối ngày (Dự kiến)
                            </button>
                        </div>
                    </div>
                </div>

                {/* Tầng 3: Bộ lọc 2 dòng (Dòng 1: ST/Cụm độc lập) */}
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <label
                            htmlFor="closing-store-select"
                            className="text-[11px] font-bold uppercase tracking-wide text-slate-500 shrink-0 sm:w-20"
                        >
                            ST / Cụm
                        </label>
                        {storeOptions.length > 0 ? (
                            <select
                                id="closing-store-select"
                                value={selectedStore}
                                onChange={(e) => setSelectedStore(e.target.value)}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                {storeOptions.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                id="closing-store-select"
                                type="text"
                                value={selectedStore}
                                onChange={(e) => setSelectedStore(e.target.value)}
                                placeholder="Nhập tên / mã ST..."
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="closing-date"
                                className="text-[11px] font-bold text-slate-500 shrink-0 w-16 sm:w-auto"
                            >
                                Ngày
                            </label>
                            <input
                                id="closing-date"
                                type="date"
                                value={reportDate}
                                onChange={(e) => setReportDate(e.target.value)}
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="closing-emp-id"
                                className="text-[11px] font-bold text-slate-500 shrink-0 w-16 sm:w-auto"
                            >
                                Mã NV
                            </label>
                            <input
                                id="closing-emp-id"
                                type="text"
                                value={employeeId}
                                onChange={(e) => setEmployeeId(e.target.value)}
                                placeholder="VD: 26479"
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <label
                                htmlFor="closing-emp-name"
                                className="text-[11px] font-bold text-slate-500 shrink-0 w-16 sm:w-auto"
                            >
                                Nhân viên
                            </label>
                            <input
                                id="closing-emp-name"
                                type="text"
                                value={employeeName}
                                onChange={(e) => setEmployeeName(e.target.value)}
                                placeholder="Họ tên NV bán..."
                                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {activeTab === 'order' ? (
                <>
                    {/* Mini KPI Strip */}
                    <div className="grid grid-cols-3 gap-2">
                        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2">
                            <div className="text-[10px] font-bold uppercase text-slate-500">Đơn hôm nay</div>
                            <div className="text-lg font-black text-slate-900 tabular-nums leading-tight mt-0.5">
                                {dailyStats.total}
                            </div>
                        </div>
                        <div
                            className={`rounded-xl border px-3 py-2 ${
                                needsConsultEvidence
                                    ? 'bg-amber-50 border-amber-300'
                                    : 'bg-emerald-50 border-emerald-300'
                            }`}
                        >
                            <div
                                className={`text-[10px] font-bold uppercase ${
                                    needsConsultEvidence ? 'text-amber-700' : 'text-emerald-700'
                                }`}
                            >
                                Đơn này đạt
                            </div>
                            <div
                                className={`text-lg font-black tabular-nums leading-tight mt-0.5 ${
                                    needsConsultEvidence ? 'text-amber-900' : 'text-emerald-900'
                                }`}
                            >
                                {achievedCount}/{activeAddonFields.length} NH
                            </div>
                        </div>
                        <div className="bg-white rounded-xl border border-slate-200 px-3 py-2">
                            <div className="text-[10px] font-bold uppercase text-slate-500">
                                Đạt ≥ {template.minAchievedThreshold} NH
                            </div>
                            <div className="text-lg font-black text-blue-700 tabular-nums leading-tight mt-0.5">
                                {dailyStats.passTarget}
                            </div>
                        </div>
                    </div>

                    {/* Cảnh báo nhắc gửi ảnh tư vấn khi đạt dưới ngưỡng */}
                    {needsConsultEvidence && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2.5">
                            <AlertTriangle
                                className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                                aria-hidden="true"
                            />
                            <div className="text-xs text-amber-900 leading-relaxed">
                                <span className="font-extrabold">
                                    Lưu ý ({achievedCount}/{activeAddonFields.length} — dưới{' '}
                                    {template.minAchievedThreshold}):
                                </span>{' '}
                                {template.warningText}
                            </div>
                        </div>
                    )}

                    {/* Main 2-column grid on desktop, vertical portrait flow on mobile */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                        {/* Form nhập liệu */}
                        <div className="lg:col-span-6 space-y-3">
                            {/* Nhóm thanh toán */}
                            <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                                        1. Thông tin đơn & Thanh toán
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={handleResetForm}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 px-2 py-1 rounded-lg hover:bg-slate-100"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Làm mới</span>
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {activePaymentFields.map((field) => (
                                        <label key={field.key} className="block">
                                            <span className="text-[11px] font-bold text-slate-700">
                                                {field.emoji} {field.label}
                                            </span>
                                            <input
                                                type="text"
                                                value={paymentValues[field.key] || ''}
                                                onChange={(e) => handlePaymentChange(field.key, e.target.value)}
                                                placeholder={field.placeholder}
                                                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </label>
                                    ))}
                                </div>
                            </section>

                            {/* Nhóm ngành hàng bán kèm */}
                            <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                                        2. Bán kèm ({activeAddonFields.length} mục tính riêng)
                                    </h2>
                                    <span
                                        className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border tabular-nums ${
                                            needsConsultEvidence
                                                ? 'bg-amber-100 text-amber-800 border-amber-300'
                                                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                        }`}
                                    >
                                        {template.achievedLabel.trim()} {achievedCount} {template.achievedUnit}
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {activeAddonFields.map((item) => {
                                        const val = addons[item.key] || '';
                                        const achieved = isAddonAchieved(val);
                                        return (
                                            <div
                                                key={item.key}
                                                className={`rounded-xl border p-2 transition-colors ${
                                                    achieved
                                                        ? 'border-emerald-300 bg-emerald-50/60'
                                                        : 'border-slate-200 bg-slate-50/50'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-1.5 mb-1">
                                                    <span className="text-[11px] font-bold text-slate-800">
                                                        {item.emoji} {item.label}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggleQuickYes(item.key)}
                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors ${
                                                            achieved
                                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                                : 'bg-white text-slate-600 border-slate-300 hover:border-blue-400 hover:text-blue-700'
                                                        }`}
                                                    >
                                                        {achieved ? '✓ Đạt' : '+ Có'}
                                                    </button>
                                                </div>
                                                <input
                                                    type="text"
                                                    value={val}
                                                    onChange={(e) => handleAddonChange(item.key, e.target.value)}
                                                    placeholder={item.placeholder}
                                                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            </section>

                            {/* PMH & Ghi chú tư vấn */}
                            <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                                        3. 🎁 PMH & Khai thác
                                    </h2>
                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                                        <button
                                            type="button"
                                            onClick={() => setHasPmh(true)}
                                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                                hasPmh
                                                    ? 'bg-rose-600 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            Có
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setHasPmh(false)}
                                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                                !hasPmh
                                                    ? 'bg-white text-slate-800 shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900'
                                            }`}
                                        >
                                            Không
                                        </button>
                                    </div>
                                </div>

                                {hasPmh && (
                                    <div className="space-y-2">
                                        <div className="text-[11px] font-semibold text-slate-600">
                                            {template.pmhUsageTitle}
                                        </div>
                                        {pmhUsages.map((usage, idx) => (
                                            <div key={idx} className="flex items-center gap-1.5">
                                                <span className="text-xs font-bold text-slate-500 w-5 text-center tabular-nums">
                                                    {idx + 1}.
                                                </span>
                                                <input
                                                    type="text"
                                                    value={usage}
                                                    onChange={(e) => handlePmhUsageChange(idx, e.target.value)}
                                                    placeholder="Nhập nội dung sử dụng khai thác PMH..."
                                                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemovePmhUsage(idx)}
                                                    aria-label={`Xóa dòng ${idx + 1}`}
                                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                                >
                                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                </button>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={handleAddPmhUsage}
                                            className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-900 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100"
                                        >
                                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>Thêm dòng khai thác</span>
                                        </button>
                                    </div>
                                )}

                                {needsConsultEvidence && (
                                    <label className="block pt-2 border-t border-slate-100">
                                        <span className="text-[11px] font-bold text-amber-800">
                                            Ghi chú ảnh hành động tư vấn (tùy chọn)
                                        </span>
                                        <input
                                            type="text"
                                            value={consultNote}
                                            onChange={(e) => setConsultNote(e.target.value)}
                                            placeholder="VD: Đã gửi ảnh tư vấn kèm lên nhóm..."
                                            className="mt-1 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                        />
                                    </label>
                                )}
                            </section>

                            {/* Nút hành động chính */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleCopyMessage(true)}
                                    className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3 py-2.5 text-xs font-extrabold shadow-sm transition-colors"
                                >
                                    <Copy className="w-4 h-4" aria-hidden="true" />
                                    <span>Lưu & Copy Text</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSaveOnly}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white px-3 py-2.5 text-xs font-bold shadow-sm transition-colors"
                                >
                                    <Save className="w-4 h-4" aria-hidden="true" />
                                    <span>Lưu đơn</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyMessage(false)}
                                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-3 py-2.5 text-xs font-bold transition-colors"
                                >
                                    <Check className="w-4 h-4 text-blue-600" aria-hidden="true" />
                                    <span>Copy Text</span>
                                </button>
                            </div>
                        </div>

                        {/* Preview tin nhắn + Thẻ xuất hình ảnh */}
                        <div className="lg:col-span-6 space-y-3">
                            {/* Khung Preview Text */}
                            <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                                        Xem trước tin nhắn (Text)
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyMessage(false)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-2.5 py-1 text-[11px] font-bold"
                                    >
                                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Sao chép</span>
                                    </button>
                                </div>
                                <pre className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs leading-relaxed font-sans text-slate-900 select-all">
                                    {formattedMessage}
                                </pre>
                            </section>

                            {/* Khung Preview Hình ảnh + Nút Copy/Xuất ảnh */}
                            <section className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700 flex items-center gap-1.5">
                                        <ImageIcon className="w-4 h-4 text-indigo-600" aria-hidden="true" />
                                        <span>Thẻ báo cáo hình ảnh</span>
                                    </h2>
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            disabled={isExporting}
                                            onClick={() => handleExportImage('copy')}
                                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-2.5 py-1.5 text-[11px] font-bold"
                                        >
                                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>{isExporting ? 'Đang xử lý...' : 'Copy ảnh'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            disabled={isExporting}
                                            onClick={() => handleExportImage('download')}
                                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white px-2.5 py-1.5 text-[11px] font-bold"
                                        >
                                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>Xuất ảnh PNG</span>
                                        </button>
                                    </div>
                                </div>

                                <SalesClosingImageCard
                                    ref={imageCardRef}
                                    reportDate={reportDate}
                                    storeName={selectedStore || defaultStore}
                                    employeeId={employeeId}
                                    employeeName={employeeName}
                                    template={template}
                                    paymentValues={paymentValues}
                                    addons={addons}
                                    hasPmh={hasPmh}
                                    pmhUsages={pmhUsages}
                                    consultNote={consultNote}
                                />
                            </section>
                        </div>
                    </div>

                    {/* Lịch sử đơn trong ngày (lưu Local) */}
                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-slate-200 bg-slate-50">
                            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                                Đơn đã lưu ngày {formatShortDateVN(reportDate)} ({dailyEntries.length})
                            </h2>
                            <span className="text-[11px] text-slate-500 font-medium">
                                Lưu local trên máy này
                            </span>
                        </div>

                        {dailyEntries.length === 0 ? (
                            <div className="px-4 py-8 text-center text-xs text-slate-500">
                                Chưa có đơn hàng nào được lưu trong ngày này. Nhấn{' '}
                                <span className="font-bold text-slate-700">Lưu đơn</span> hoặc{' '}
                                <span className="font-bold text-slate-700">Lưu & Copy Text</span> để ghi lại.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs border-collapse">
                                    <thead>
                                        <tr className="bg-slate-100/80 text-slate-600 border-b border-slate-200">
                                            <th className="px-2 py-2 text-left font-bold">Nhân viên</th>
                                            <th className="px-2 py-2 text-left font-bold">SPC</th>
                                            <th className="px-2 py-2 text-right font-bold">Đạt</th>
                                            <th className="px-2 py-2 text-center font-bold">PMH</th>
                                            <th className="px-2 py-2 text-right font-bold">Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {dailyEntries.map((entry) => {
                                            const shortName =
                                                getShortenedEmployeeName(entry.employeeName) ||
                                                entry.employeeName ||
                                                'Chưa rõ';
                                            const belowTarget =
                                                entry.achievedCount < template.minAchievedThreshold;
                                            const payVals = getEntryPaymentValues(entry);
                                            return (
                                                <tr key={entry.id} className="hover:bg-slate-50">
                                                    <td className="px-2 py-2">
                                                        <div className="flex items-center gap-1.5 min-w-0">
                                                            {entry.employeeId && (
                                                                <span
                                                                    style={{
                                                                        minWidth: `${maxIdLength + 2.2}ch`,
                                                                        width: `${maxIdLength + 2.2}ch`
                                                                    }}
                                                                    className="font-mono font-bold text-xs px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                                >
                                                                    {entry.employeeId}
                                                                </span>
                                                            )}
                                                            <span
                                                                title={`Mã NV: ${entry.employeeId} - ${cleanEmployeeName(
                                                                    entry.employeeName
                                                                )}`}
                                                                className="font-semibold text-slate-900 truncate"
                                                            >
                                                                {shortName}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-2 py-2 text-slate-700 max-w-[160px] truncate">
                                                        {payVals.spc || entry.spc || '—'}
                                                    </td>
                                                    <td className="px-2 py-2 text-right tabular-nums">
                                                        <span
                                                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-extrabold ${
                                                                belowTarget
                                                                    ? 'bg-amber-100 text-amber-800'
                                                                    : 'bg-emerald-100 text-emerald-800'
                                                            }`}
                                                        >
                                                            {entry.achievedCount}/{activeAddonFields.length}
                                                        </span>
                                                    </td>
                                                    <td className="px-2 py-2 text-center font-semibold text-slate-600">
                                                        {entry.hasPmh ? 'Có' : 'Không'}
                                                    </td>
                                                    <td className="px-2 py-2">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleCopySavedEntry(entry)}
                                                                aria-label="Sao chép tin nhắn đơn"
                                                                className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50"
                                                            >
                                                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditEntry(entry)}
                                                                aria-label="Sửa đơn"
                                                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                                                            >
                                                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteEntry(entry.id)}
                                                                aria-label="Xóa đơn"
                                                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : (
                /* Tab 2: Khung Báo cáo cuối ngày (dự kiến) */
                <div className="space-y-3">
                    <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                        <span className="font-extrabold">Bản khung dự kiến:</span> Khi Boss chốt mẫu tin nhắn
                        báo cáo cuối ngày, hệ thống sẽ tự động cộng dồn trực tiếp từ các đơn hàng đã lưu local
                        dưới đây.
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                        <div className="bg-white rounded-xl border border-slate-200 p-3">
                            <div className="text-[10px] font-bold uppercase text-slate-500">Tổng đơn</div>
                            <div className="text-xl font-black text-slate-900 tabular-nums mt-0.5">
                                {dailyStats.total}
                            </div>
                        </div>
                        <div className="bg-emerald-50 rounded-xl border border-emerald-200 p-3">
                            <div className="text-[10px] font-bold uppercase text-emerald-700">
                                Đạt ≥ {template.minAchievedThreshold} NH
                            </div>
                            <div className="text-xl font-black text-emerald-900 tabular-nums mt-0.5">
                                {dailyStats.passTarget}
                            </div>
                        </div>
                        <div className="bg-amber-50 rounded-xl border border-amber-200 p-3">
                            <div className="text-[10px] font-bold uppercase text-amber-700">
                                Dưới {template.minAchievedThreshold} NH
                            </div>
                            <div className="text-xl font-black text-amber-900 tabular-nums mt-0.5">
                                {dailyStats.needEvidence}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                                Cộng dồn nhanh {activeAddonFields.length} mục bán kèm
                            </h2>
                            <button
                                type="button"
                                onClick={async () => {
                                    const ok = await copyText(dailySummaryMessage);
                                    showToast(
                                        ok
                                            ? 'Đã sao chép tổng hợp cuối ngày.'
                                            : 'Không thể sao chép tự động.',
                                        ok ? 'success' : 'error'
                                    );
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
                            >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Copy tổng hợp</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            {activeAddonFields.map((item) => (
                                <div
                                    key={item.key}
                                    className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 flex items-center justify-between gap-1"
                                >
                                    <span className="text-[11px] font-bold text-slate-700 truncate">
                                        {item.emoji} {item.shortLabel || item.label}
                                    </span>
                                    <span className="text-sm font-black text-blue-700 tabular-nums">
                                        {dailyStats.addonTotals[item.key] || 0}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal cấu hình mẫu báo cáo (chỉ ADMIN / QUAN_LY / TRUONG_CA) */}
            {templateEditorOpen && (
                <TemplateEditorModal
                    open={templateEditorOpen}
                    storeName={selectedStore || defaultStore}
                    initialConfig={template}
                    isSaving={isSavingTemplate}
                    onClose={() => setTemplateEditorOpen(false)}
                    onSave={handleSaveTemplate}
                />
            )}
        </div>
    );
}
