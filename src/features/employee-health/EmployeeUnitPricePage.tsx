import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, Camera, RefreshCw, Smartphone, Store, Tablet, TrendingDown } from 'lucide-react';
import {
    cleanEmployeeName,
    deduplicateStoreNames,
    formatStoreDisplayName,
    getShortenedEmployeeName,
    getShortStoreName,
    isStoreMatch
} from '../../core/lib/formatters';
import { fetchEmployees, fetchStores, type EmployeeItem, type StoreItem } from '../../core/lib/storage';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import ReportActionButtons, { type AssessmentTemplate } from '../../shared/components/report/ReportActionButtons';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import {
    buildReportImageFileName,
    copyReportCanvasToClipboard,
    downloadReportCanvas,
    generateStandardReportCanvas
} from '../../shared/utils/exportImage';
import UnitPriceImportModal from './components/UnitPriceImportModal';
import {
    computeUnitPriceStats,
    EMPLOYEE_UNIT_PRICE_SQL,
    fetchEmployeeUnitPriceSessions,
    type EmployeeUnitPriceRecord,
    type EmployeeUnitPriceSession
} from './services/employeeUnitPriceService';

type CategoryFilter = 'all' | 'phone' | 'tablet';

export default function EmployeeUnitPricePage() {
    const { currentUser, isAdmin, canAccessStore } = useAuth();
    const { canExportExcel } = useExcelExportPermission('/don-gia-san-pham');
    const exportRef = useRef<HTMLDivElement | null>(null);

    const now = new Date();
    const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
    const [selectedStore, setSelectedStore] = useState<string>('all');
    const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

    const [stores, setStores] = useState<StoreItem[]>([]);
    const [employees, setEmployees] = useState<EmployeeItem[]>([]);
    const [sessions, setSessions] = useState<EmployeeUnitPriceSession[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isCopying, setIsCopying] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string>('');

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 3500);
    };

    const loadSessions = useCallback(async (m: number, y: number) => {
        setLoading(true);
        const res = await fetchEmployeeUnitPriceSessions(m, y);
        setSessions(res.data);
        setTableReady(res.tableReady);
        setStorageType(res.storageType);
        setLoading(false);
    }, []);

    useEffect(() => {
        document.title = 'Đơn Giá Phone & Tablet | SalesHub';
        Promise.all([fetchStores(), fetchEmployees()]).then(([stRes, empRes]) => {
            if (stRes.success) setStores(stRes.data || []);
            if (empRes.success) setEmployees(empRes.data || []);
        });
    }, []);

    useEffect(() => {
        void loadSessions(selectedMonth, selectedYear);
    }, [selectedMonth, selectedYear, loadSessions]);

    const selectableStores = useMemo(() => {
        if (isAdmin) return stores;
        const filtered = stores.filter(
            s => canAccessStore(s.name) || canAccessStore(s.short_name || '') || canAccessStore(getShortStoreName(s.name))
        );
        return filtered.length > 0 ? filtered : stores;
    }, [stores, isAdmin, canAccessStore]);

    const storeOptions = useMemo(() => {
        const rawNames = [
            ...stores.map(s => s.name),
            ...sessions.map(s => s.store_name)
        ].filter(Boolean);
        const deduped = deduplicateStoreNames(rawNames, stores);
        if (isAdmin) return deduped;
        return deduped.filter(s => canAccessStore(s) || canAccessStore(getShortStoreName(s)));
    }, [stores, sessions, isAdmin, canAccessStore]);

    useEffect(() => {
        if (isAdmin || storeOptions.length === 0) return;
        const hasAccess = storeOptions.some(s => s === selectedStore || isStoreMatch(s, selectedStore, stores));
        if (!hasAccess || selectedStore === 'all') {
            setSelectedStore(storeOptions[0]);
        }
    }, [isAdmin, storeOptions, selectedStore, stores]);

    const visibleSessions = useMemo(() => {
        if (selectedStore === 'all') {
            return isAdmin
                ? sessions
                : sessions.filter(s => canAccessStore(s.store_name) || canAccessStore(getShortStoreName(s.store_name)));
        }
        return sessions.filter(s => s.store_name === selectedStore || isStoreMatch(s.store_name, selectedStore, stores));
    }, [sessions, selectedStore, isAdmin, canAccessStore, stores]);

    const mergedRows = useMemo(() => {
        const map = new Map<string, EmployeeUnitPriceRecord>();
        visibleSessions.forEach(sess => {
            (sess.records_json || []).forEach(r => {
                const empId = String(r.employee_id || '').trim();
                if (!empId) return;
                const prev = map.get(empId);
                if (!prev) {
                    map.set(empId, { ...r, employee_id: empId });
                } else {
                    prev.phone_qty += Number(r.phone_qty) || 0;
                    prev.phone_dtqd += Number(r.phone_dtqd) || 0;
                    prev.tablet_qty += Number(r.tablet_qty) || 0;
                    prev.tablet_dtqd += Number(r.tablet_dtqd) || 0;
                }
            });
        });
        return Array.from(map.values())
            .map(r => ({ ...r, ...computeUnitPriceStats(r) }))
            .sort((a, b) => {
                if (categoryFilter === 'phone') return b.phonePrice - a.phonePrice || b.phone_dtqd - a.phone_dtqd;
                if (categoryFilter === 'tablet') return b.tabletPrice - a.tabletPrice || b.tablet_dtqd - a.tablet_dtqd;
                return b.combinedPrice - a.combinedPrice || b.totalDtqd - a.totalDtqd;
            });
    }, [visibleSessions, categoryFilter]);

    const maxIdLength = useMemo(() => {
        if (mergedRows.length === 0) return 6;
        return Math.max(6, ...mergedRows.map(r => String(r.employee_id || '').trim().length));
    }, [mergedRows]);

    const summary = useMemo(() => {
        const totals = mergedRows.reduce(
            (acc, r) => ({
                phone_qty: acc.phone_qty + r.phone_qty,
                phone_dtqd: acc.phone_dtqd + r.phone_dtqd,
                tablet_qty: acc.tablet_qty + r.tablet_qty,
                tablet_dtqd: acc.tablet_dtqd + r.tablet_dtqd
            }),
            { phone_qty: 0, phone_dtqd: 0, tablet_qty: 0, tablet_dtqd: 0 }
        );
        const avg = computeUnitPriceStats(totals);
        const phoneSorted = mergedRows.filter(r => r.phone_qty > 0).sort((a, b) => b.phonePrice - a.phonePrice);
        const topPhone = phoneSorted[0] || null;
        const belowAvgPhone = phoneSorted.filter(r => avg.phonePrice > 0 && r.phonePrice < avg.phonePrice);

        const tabletSorted = mergedRows.filter(r => r.tablet_qty > 0).sort((a, b) => b.tabletPrice - a.tabletPrice);
        const topTablet = tabletSorted[0] || null;
        const belowAvgTablet = tabletSorted.filter(r => avg.tabletPrice > 0 && r.tabletPrice < avg.tabletPrice);

        return { totals, avg, topPhone, belowAvgPhone, topTablet, belowAvgTablet };
    }, [mergedRows]);

    const reportDateLabel = useMemo(() => {
        const withDate = visibleSessions.find(s => s.report_date);
        return withDate?.report_date ? `Lũy kế tới ${withDate.report_date}` : `Tháng ${selectedMonth}/${selectedYear}`;
    }, [visibleSessions, selectedMonth, selectedYear]);

    const assessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        const dispStore = selectedStore === 'all' ? 'TỔNG TOÀN CỤM' : getShortStoreName(selectedStore);

        const buildSummaryText = (includeDetailList: boolean) => {
            let txt = `📢 [${dispStore}] ĐƠN GIÁ PHONE & TABLET (${reportDateLabel})`;

            txt += `\n\n📱 NHÓM PHONE:`;
            txt += `\n• Đơn giá TB: ${summary.avg.phonePrice > 0 ? `${summary.avg.phonePrice.toFixed(2)} tr/máy` : 'Chưa phát sinh'}`;
            txt += `\n• Tổng bán: ${summary.totals.phone_qty} máy · ${summary.totals.phone_dtqd.toLocaleString('vi-VN')} tr`;
            if (summary.topPhone) {
                txt += `\n• 🏆 Top 1 Phone: ${getShortenedEmployeeName(summary.topPhone.employee_name)} (${summary.topPhone.phonePrice.toFixed(2)} tr · ${summary.topPhone.phone_qty} máy)`;
            }
            if (summary.belowAvgPhone.length > 0) {
                txt += `\n• ⚠️ Dưới TB Phone (${summary.belowAvgPhone.length} NV): ${summary.belowAvgPhone
                    .map(r => includeDetailList
                        ? `${getShortenedEmployeeName(r.employee_name)} (${r.phonePrice.toFixed(2)}tr/${r.phone_qty}m)`
                        : getShortenedEmployeeName(r.employee_name)
                    )
                    .join(', ')}`;
            } else if (summary.totals.phone_qty > 0) {
                txt += `\n• ✅ 100% NV bán Phone đạt từ mức TB trở lên`;
            }

            txt += `\n\n📲 NHÓM TABLET:`;
            txt += `\n• Đơn giá TB: ${summary.avg.tabletPrice > 0 ? `${summary.avg.tabletPrice.toFixed(2)} tr/máy` : 'Chưa phát sinh'}`;
            txt += `\n• Tổng bán: ${summary.totals.tablet_qty} máy · ${summary.totals.tablet_dtqd.toLocaleString('vi-VN')} tr`;
            if (summary.topTablet) {
                txt += `\n• 🏆 Top 1 Tablet: ${getShortenedEmployeeName(summary.topTablet.employee_name)} (${summary.topTablet.tabletPrice.toFixed(2)} tr · ${summary.topTablet.tablet_qty} máy)`;
            }
            if (summary.belowAvgTablet.length > 0) {
                txt += `\n• ⚠️ Dưới TB Tablet (${summary.belowAvgTablet.length} NV): ${summary.belowAvgTablet
                    .map(r => includeDetailList
                        ? `${getShortenedEmployeeName(r.employee_name)} (${r.tabletPrice.toFixed(2)}tr/${r.tablet_qty}m)`
                        : getShortenedEmployeeName(r.employee_name)
                    )
                    .join(', ')}`;
            } else if (summary.totals.tablet_qty > 0) {
                txt += `\n• ✅ 100% NV bán Tablet đạt từ mức TB trở lên`;
            }

            return txt;
        };

        return [
            {
                id: 1,
                title: 'Mẫu 1: Tổng Quát Súc Tích',
                badge: 'Súc Tích',
                content: buildSummaryText(false),
                description: 'Tóm tắt nhanh đơn giá TB, Top 1 và danh sách nhân sự dưới TB theo 2 nhóm Phone & Tablet'
            },
            {
                id: 2,
                title: 'Mẫu 2: Chi Tiết Kèm Đơn Giá',
                badge: 'Hành Động',
                content: buildSummaryText(true),
                description: 'Kèm chi tiết đơn giá/số máy của từng nhân sự dưới mức trung bình để nhắc việc'
            }
        ];
    }, [selectedStore, reportDateLabel, summary]);

    const handleCaptureImage = async (mode: 'save' | 'copy') => {
        if (!exportRef.current) return;
        if (mode === 'save') setIsExporting(true);
        else setIsCopying(true);

        try {
            const canvas = await generateStandardReportCanvas(exportRef.current, { targetWidth: 800 });
            if (mode === 'save') {
                const fileName = buildReportImageFileName({
                    reportName: 'Don_Gia_Phone_Tablet',
                    storeOrCluster: selectedStore === 'all' ? 'Toan_Cum' : selectedStore,
                    period: `T${selectedMonth}_${selectedYear}`
                });
                await downloadReportCanvas(canvas, fileName);
                showToast('📸 Đã tải ảnh báo cáo Đơn giá Phone & Tablet!');
            } else {
                const ok = await copyReportCanvasToClipboard(canvas);
                showToast(ok ? '📋 Đã copy ảnh vào Clipboard!' : '⚠️ Không thể copy ảnh trực tiếp.');
            }
        } catch (err: any) {
            showToast(`⚠️ Lỗi xuất ảnh: ${err?.message || 'Không xác định'}`);
        } finally {
            setIsExporting(false);
            setIsCopying(false);
        }
    };

    const showPhoneCols = categoryFilter === 'all' || categoryFilter === 'phone';
    const showTabletCols = categoryFilter === 'all' || categoryFilter === 'tablet';

    return (
        <div className="mx-auto max-w-6xl space-y-3 p-2.5 sm:p-4 pb-10">
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold"
                >
                    {toastMessage}
                </div>
            )}

            {/* Tầng 1: Trạng thái đồng bộ Cloud */}
            <CloudDataSyncStatusBanner
                storageType={storageType}
                syncStatus="synced"
                tableReady={tableReady}
                tableName="employee_unit_price_sessions"
                sqlDdl={isAdmin ? EMPLOYEE_UNIT_PRICE_SQL : undefined}
                compact
            />

            {/* Tầng 2: Tiêu đề & Bộ chuyển nhóm sản phẩm */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Smartphone className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                Đơn Giá Phone &amp; Tablet Nhân Viên
                            </h1>
                            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                                {reportDateLabel}
                            </span>
                        </div>
                    </div>
                </div>

                <div
                    role="tablist"
                    aria-label="Lọc nhóm sản phẩm"
                    className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200 w-full md:w-auto"
                >
                    {(
                        [
                            { key: 'all', label: 'Tất cả' },
                            { key: 'phone', label: 'Smartphone' },
                            { key: 'tablet', label: 'Tablet' }
                        ] as const
                    ).map(tab => (
                        <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={categoryFilter === tab.key}
                            onClick={() => setCategoryFilter(tab.key)}
                            className={`flex-1 md:flex-initial px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                                categoryFilter === tab.key
                                    ? 'bg-white text-blue-700 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Tầng 3: Thanh bộ lọc 2 dòng (ST / Cụm ở dòng 1) */}
            <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-3 sm:p-4 space-y-3">
                {/* Dòng 1: ST / Cụm & Nút Nạp ảnh OCR */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
                    <div className="flex-1">
                        <label
                            htmlFor="unit-price-store-select"
                            className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5 mb-1.5"
                        >
                            <Store className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                            <span>ST / Cụm</span>
                        </label>
                        <select
                            id="unit-price-store-select"
                            value={selectedStore}
                            onChange={e => setSelectedStore(e.target.value)}
                            className="w-full bg-white border border-slate-300 text-slate-800 py-2 px-3 rounded-xl text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
                        >
                            {isAdmin && <option value="all">TỔNG TOÀN CỤM</option>}
                            {storeOptions.map(st => (
                                <option key={st} value={st}>
                                    {formatStoreDisplayName(st)}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setIsImportOpen(true)}
                            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                        >
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Nạp Ảnh OCR / Sửa Số Liệu</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => void loadSessions(selectedMonth, selectedYear)}
                            disabled={loading}
                            aria-label="Tải lại dữ liệu"
                            className="p-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-600 cursor-pointer"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* Dòng 2: Kỳ tháng/năm & Xuất ảnh */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/80 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                        <select
                            aria-label="Chọn tháng"
                            value={selectedMonth}
                            onChange={e => setSelectedMonth(Number(e.target.value))}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 cursor-pointer"
                        >
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option key={m} value={m}>
                                    Tháng {m}
                                </option>
                            ))}
                        </select>
                        <select
                            aria-label="Chọn năm"
                            value={selectedYear}
                            onChange={e => setSelectedYear(Number(e.target.value))}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 cursor-pointer"
                        >
                            {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map(y => (
                                <option key={y} value={y}>
                                    Năm {y}
                                </option>
                            ))}
                        </select>
                        <span className="text-[11px] font-semibold text-slate-600">
                            Đơn giá = DTQĐ / Số lượng (triệu đồng/máy)
                        </span>
                    </div>

                    <ReportActionButtons
                        onExportImage={() => handleCaptureImage('save')}
                        onCopyImage={() => handleCaptureImage('copy')}
                        isExporting={isExporting}
                        isCopying={isCopying}
                        exportButtonLabel="LƯU ẢNH"
                        copyImageButtonLabel="COPY ẢNH"
                        hasAssessment={mergedRows.length > 0}
                        assessmentButtonLabel="NHẬN XÉT"
                        assessmentTemplates={assessmentTemplates}
                        periodLabel={reportDateLabel}
                        storeName={selectedStore === 'all' ? 'TỔNG TOÀN CỤM' : getShortStoreName(selectedStore)}
                        canExportExcel={canExportExcel}
                        reportTitle="Đơn Giá Phone & Tablet"
                    />
                </div>
            </div>

            {/* VÙNG XUẤT ẢNH BÁO CÁO (PORTRAIT 800PX, KHÔNG WATERMARK) */}
            <div
                ref={exportRef}
                data-report-table="true"
                className="bg-white rounded-2xl p-3 sm:p-5 border border-slate-200 shadow-sm space-y-4 font-avo"
            >
                <div className="text-center pb-3 border-b-2 border-blue-600">
                    <h2 className="text-base sm:text-lg font-black text-blue-700 uppercase tracking-wide">
                        {selectedStore === 'all' ? 'TỔNG TOÀN CỤM' : getShortStoreName(selectedStore)}
                    </h2>
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mt-0.5">
                        ĐƠN GIÁ SMARTPHONE &amp; TABLET NHÂN VIÊN · {reportDateLabel}
                    </p>
                </div>

                {/* Khối KPI Tổng hợp theo 2 nhóm Phone & Tablet */}
                <div className={`grid grid-cols-1 ${showPhoneCols && showTabletCols ? 'sm:grid-cols-2' : ''} gap-2.5 text-center`}>
                    {showPhoneCols && (
                        <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
                            <span className="text-[10.5px] font-bold text-blue-900 uppercase inline-flex items-center gap-1">
                                <Smartphone className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                <span>Nhóm Phone · Đơn Giá TB</span>
                            </span>
                            <div className="text-xl font-black text-blue-900 font-mono tabular-nums mt-0.5">
                                {summary.avg.phonePrice > 0 ? `${summary.avg.phonePrice.toFixed(2)} tr` : '—'}
                            </div>
                            <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                {summary.totals.phone_qty} máy · {summary.totals.phone_dtqd.toLocaleString('vi-VN')} tr DTQĐ
                            </span>
                        </div>
                    )}

                    {showTabletCols && (
                        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3">
                            <span className="text-[10.5px] font-bold text-indigo-900 uppercase inline-flex items-center gap-1">
                                <Tablet className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                                <span>Nhóm Tablet · Đơn Giá TB</span>
                            </span>
                            <div className="text-xl font-black text-indigo-900 font-mono tabular-nums mt-0.5">
                                {summary.avg.tabletPrice > 0 ? `${summary.avg.tabletPrice.toFixed(2)} tr` : '—'}
                            </div>
                            <span className="text-[11px] font-bold text-slate-700 tabular-nums">
                                {summary.totals.tablet_qty} máy · {summary.totals.tablet_dtqd.toLocaleString('vi-VN')} tr DTQĐ
                            </span>
                        </div>
                    )}
                </div>

                {/* Vinh danh & Nhắc nhở theo 2 nhóm Phone & Tablet */}
                {mergedRows.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        {showPhoneCols && summary.topPhone && (
                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-2.5 flex items-center gap-2">
                                <Award className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                                <div className="min-w-0">
                                    <span className="text-[10.5px] font-bold text-emerald-900 uppercase block">
                                        Top Đơn Giá Phone
                                    </span>
                                    <span className="font-black text-slate-900 truncate block">
                                        {getShortenedEmployeeName(summary.topPhone.employee_name)} —{' '}
                                        <span className="text-emerald-700 font-mono tabular-nums">
                                            {summary.topPhone.phonePrice.toFixed(2)} tr/máy
                                        </span>{' '}
                                        ({summary.topPhone.phone_qty} máy)
                                    </span>
                                </div>
                            </div>
                        )}
                        {showPhoneCols && summary.belowAvgPhone.length > 0 && (
                            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 flex items-center gap-2">
                                <TrendingDown className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                                <div className="min-w-0">
                                    <span className="text-[10.5px] font-bold text-amber-900 uppercase block">
                                        Dưới Mức TB Phone ({summary.avg.phonePrice.toFixed(2)} tr)
                                    </span>
                                    <span className="font-bold text-slate-800 truncate block">
                                        {summary.belowAvgPhone.length} NV:{' '}
                                        {summary.belowAvgPhone
                                            .slice(0, 3)
                                            .map(r => getShortenedEmployeeName(r.employee_name))
                                            .join(', ')}
                                        {summary.belowAvgPhone.length > 3 ? '...' : ''}
                                    </span>
                                </div>
                            </div>
                        )}
                        {showTabletCols && summary.topTablet && (
                            <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-2.5 flex items-center gap-2">
                                <Award className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
                                <div className="min-w-0">
                                    <span className="text-[10.5px] font-bold text-indigo-900 uppercase block">
                                        Top Đơn Giá Tablet
                                    </span>
                                    <span className="font-black text-slate-900 truncate block">
                                        {getShortenedEmployeeName(summary.topTablet.employee_name)} —{' '}
                                        <span className="text-indigo-700 font-mono tabular-nums">
                                            {summary.topTablet.tabletPrice.toFixed(2)} tr/máy
                                        </span>{' '}
                                        ({summary.topTablet.tablet_qty} máy)
                                    </span>
                                </div>
                            </div>
                        )}
                        {showTabletCols && summary.belowAvgTablet.length > 0 && (
                            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-2.5 flex items-center gap-2">
                                <TrendingDown className="w-4 h-4 text-rose-700 shrink-0" aria-hidden="true" />
                                <div className="min-w-0">
                                    <span className="text-[10.5px] font-bold text-rose-900 uppercase block">
                                        Dưới Mức TB Tablet ({summary.avg.tabletPrice.toFixed(2)} tr)
                                    </span>
                                    <span className="font-bold text-slate-800 truncate block">
                                        {summary.belowAvgTablet.length} NV:{' '}
                                        {summary.belowAvgTablet
                                            .slice(0, 3)
                                            .map(r => getShortenedEmployeeName(r.employee_name))
                                            .join(', ')}
                                        {summary.belowAvgTablet.length > 3 ? '...' : ''}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Bảng Chi Tiết Nhân Viên (Chuẩn 1 cột Nhân viên + số liệu tabular-nums co gọn) */}
                <div className="overflow-x-auto rounded-xl border border-slate-300">
                    <table className="w-full text-xs border-collapse report-table">
                        <thead className="bg-slate-900 text-white text-[10.5px] uppercase">
                            <tr>
                                <th className="py-2 px-1.5 text-center w-8 border-r border-slate-700">#</th>
                                <th className="py-2 px-2 text-left border-r border-slate-700">NHÂN VIÊN</th>
                                {showPhoneCols && (
                                    <>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700">SL Phone</th>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700">DT Phone</th>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700 bg-blue-800">ĐG Phone</th>
                                    </>
                                )}
                                {showTabletCols && (
                                    <>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700">SL Tablet</th>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700">DT Tablet</th>
                                        <th className="py-2 px-1.5 text-right border-r border-slate-700 bg-indigo-800">ĐG Tab</th>
                                    </>
                                )}
                                <th className="py-2 px-1.5 text-right bg-emerald-800">ĐG Chung</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 bg-white">
                            {loading && mergedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-10 text-center text-slate-600 font-semibold">
                                        Đang tải dữ liệu từ Supabase Cloud...
                                    </td>
                                </tr>
                            ) : mergedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="py-10 text-center text-slate-600 space-y-2">
                                        <div className="font-semibold">
                                            Chưa có dữ liệu đơn giá Phone &amp; Tablet cho kỳ Tháng {selectedMonth}/{selectedYear}.
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsImportOpen(true)}
                                            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer"
                                        >
                                            + Nạp Ảnh OCR Ngay
                                        </button>
                                    </td>
                                </tr>
                            ) : (
                                mergedRows.map((row, idx) => {
                                    const isPhoneAbove = summary.avg.phonePrice > 0 && row.phonePrice >= summary.avg.phonePrice;
                                    const isTabAbove = summary.avg.tabletPrice > 0 && row.tabletPrice >= summary.avg.tabletPrice;
                                    return (
                                        <tr key={row.employee_id} className="hover:bg-slate-50">
                                            <td className="py-1.5 px-1.5 text-center font-bold text-slate-500 border-r border-slate-100 tabular-nums">
                                                {idx + 1}
                                            </td>
                                            <td className="py-1.5 px-2 border-r border-slate-100">
                                                <div
                                                    className="flex items-center gap-1.5 min-w-0"
                                                    title={`Mã NV: ${row.employee_id} - ${cleanEmployeeName(row.employee_name)}`}
                                                >
                                                    <span
                                                        className="font-mono font-bold text-xs px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                        style={{
                                                            minWidth: `${maxIdLength + 2.2}ch`,
                                                            width: `${maxIdLength + 2.2}ch`
                                                        }}
                                                    >
                                                        {row.employee_id}
                                                    </span>
                                                    <span className="font-bold text-slate-900 truncate">
                                                        {getShortenedEmployeeName(row.employee_name)}
                                                    </span>
                                                </div>
                                            </td>
                                            {showPhoneCols && (
                                                <>
                                                    <td className="py-1.5 px-1.5 text-right font-mono font-bold tabular-nums text-slate-700 border-r border-slate-100">
                                                        {row.phone_qty || '—'}
                                                    </td>
                                                    <td className="py-1.5 px-1.5 text-right font-mono font-bold tabular-nums text-slate-800 border-r border-slate-100">
                                                        {row.phone_dtqd > 0 ? row.phone_dtqd.toLocaleString('vi-VN') : '—'}
                                                    </td>
                                                    <td
                                                        className={`py-1.5 px-1.5 text-right font-mono font-black tabular-nums border-r border-slate-100 ${
                                                            row.phonePrice <= 0
                                                                ? 'text-slate-400'
                                                                : isPhoneAbove
                                                                ? 'text-emerald-700 bg-emerald-50/40'
                                                                : 'text-rose-700 bg-rose-50/40'
                                                        }`}
                                                    >
                                                        {row.phonePrice > 0 ? row.phonePrice.toFixed(2) : '—'}
                                                    </td>
                                                </>
                                            )}
                                            {showTabletCols && (
                                                <>
                                                    <td className="py-1.5 px-1.5 text-right font-mono font-bold tabular-nums text-slate-700 border-r border-slate-100">
                                                        {row.tablet_qty || '—'}
                                                    </td>
                                                    <td className="py-1.5 px-1.5 text-right font-mono font-bold tabular-nums text-slate-800 border-r border-slate-100">
                                                        {row.tablet_dtqd > 0 ? row.tablet_dtqd.toLocaleString('vi-VN') : '—'}
                                                    </td>
                                                    <td
                                                        className={`py-1.5 px-1.5 text-right font-mono font-black tabular-nums border-r border-slate-100 ${
                                                            row.tabletPrice <= 0
                                                                ? 'text-slate-400'
                                                                : isTabAbove
                                                                ? 'text-emerald-700 bg-emerald-50/40'
                                                                : 'text-amber-700 bg-amber-50/40'
                                                        }`}
                                                    >
                                                        {row.tabletPrice > 0 ? row.tabletPrice.toFixed(2) : '—'}
                                                    </td>
                                                </>
                                            )}
                                            <td className="py-1.5 px-1.5 text-right font-mono font-black tabular-nums text-slate-900 bg-slate-50/70">
                                                {row.combinedPrice > 0 ? row.combinedPrice.toFixed(2) : '—'}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                        {mergedRows.length > 0 && (
                            <tfoot className="bg-slate-100 font-black text-slate-900 border-t-2 border-slate-300">
                                <tr>
                                    <td colSpan={2} className="py-2 px-2 text-right uppercase text-[11px] border-r border-slate-200">
                                        TRUNG BÌNH / TỔNG CỘNG
                                    </td>
                                    {showPhoneCols && (
                                        <>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums border-r border-slate-200">
                                                {summary.totals.phone_qty}
                                            </td>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums border-r border-slate-200">
                                                {summary.totals.phone_dtqd.toLocaleString('vi-VN')}
                                            </td>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums text-blue-800 border-r border-slate-200">
                                                {summary.avg.phonePrice > 0 ? summary.avg.phonePrice.toFixed(2) : '—'}
                                            </td>
                                        </>
                                    )}
                                    {showTabletCols && (
                                        <>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums border-r border-slate-200">
                                                {summary.totals.tablet_qty}
                                            </td>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums border-r border-slate-200">
                                                {summary.totals.tablet_dtqd.toLocaleString('vi-VN')}
                                            </td>
                                            <td className="py-2 px-1.5 text-right font-mono tabular-nums text-indigo-800 border-r border-slate-200">
                                                {summary.avg.tabletPrice > 0 ? summary.avg.tabletPrice.toFixed(2) : '—'}
                                            </td>
                                        </>
                                    )}
                                    <td className="py-2 px-1.5 text-right font-mono tabular-nums text-emerald-800">
                                        {summary.avg.combinedPrice > 0 ? summary.avg.combinedPrice.toFixed(2) : '—'}
                                    </td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            <UnitPriceImportModal
                isOpen={isImportOpen}
                onClose={() => setIsImportOpen(false)}
                selectableStores={selectableStores}
                defaultStoreName={selectedStore !== 'all' ? selectedStore : selectableStores[0]?.name || ''}
                month={selectedMonth}
                year={selectedYear}
                employees={employees}
                existingSessions={sessions}
                currentUserName={currentUser?.full_name || currentUser?.employee_id || 'ADMIN'}
                onSaved={(savedRecord, isReady, stType) => {
                    setTableReady(isReady);
                    setStorageType(stType);
                    setSessions(prev => {
                        const filtered = prev.filter(
                            s => s.id !== savedRecord.id && !isStoreMatch(s.store_name, savedRecord.store_name, stores)
                        );
                        return [...filtered, savedRecord];
                    });
                    showToast(`✅ Đã lưu dữ liệu đơn giá (${savedRecord.records_json.length} NV)!`);
                }}
            />
        </div>
    );
}
