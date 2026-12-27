import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Upload,
    Camera,
    FileSpreadsheet,
    Search,
    Users,
    Clock,
    ShieldAlert,
    X,
    Loader2,
    Trash2
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import { fetchStores, type StoreItem } from '../../core/lib/storage';
import {
    getStartOfWeek,
    getTodayDateString,
    cleanEmployeeName,
    getShortenedEmployeeName,
    deduplicateStoreNames,
    isStoreMatch
} from '../../core/lib/formatters';
import { generateStandardReportCanvas, buildReportImageFileName } from '../../shared/utils/exportImage';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import ScheduleImportModal from './components/ScheduleImportModal';
import QuickAdminAssignModal from './components/QuickAdminAssignModal';
import EmployeeDayEditorModal from './components/EmployeeDayEditorModal';
import LiveShiftRosterCard from './components/LiveShiftRosterCard';
import {
    SHIFT_DEFINITIONS,
    ADMIN_ROLE_META,
    getAdminRoleDisplay,
    getDepartmentMeta,
    compareByDepartmentAndName,
    WORK_SCHEDULE_SQL_DDL,
    addDaysToDateStr,
    getWeekDateRange,
    getCurrentShiftInfo,
    fetchSchedulesInRange,
    deleteWeekSchedules,
    exportWorkScheduleToXlsx,
    fetchStoreScheduleSettings,
    saveStoreScheduleSettings,
    type WorkScheduleEntry,
    type ShiftAdminAssignment
} from './services/workScheduleService';

type ViewMode = 'live' | 'day' | 'week';
type AdminFilterMode = 'ALL' | 'HAS_ADMIN' | 'KHO' | 'THU_NGAN' | 'ROADSHOW' | 'KHAC' | 'NO_ADMIN';

export default function WorkSchedulePage() {
    const { currentUser, isAdmin } = useAuth();
    const { canExportExcel } = useExcelExportPermission('/lich-lam-viec');
    const canManage = isAdmin || currentUser?.role === 'QUAN_LY' || currentUser?.role === 'TRUONG_CA';

    const todayStr = useMemo(() => getTodayDateString(), []);
    const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() => getStartOfWeek(new Date()));
    const [selectedDay, setSelectedDay] = useState<string>(todayStr);
    const [viewMode, setViewMode] = useState<ViewMode>('live');

    // Danh sách ST được phân quyền
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>(currentUser?.store_name || '');

    useEffect(() => {
        document.title = 'Lịch Làm Việc ST | SalesHub';
    }, []);

    useEffect(() => {
        let mounted = true;
        fetchStores().then(res => {
            if (!mounted || !res.success || !res.data) return;
            setStores(res.data);
        });
        return () => {
            mounted = false;
        };
    }, []);

    const accessibleStores = useMemo(() => {
        const allNames = stores.map(s => s.name);
        if (isAdmin) return deduplicateStoreNames(allNames, stores);
        const raw =
            currentUser?.accessible_stores && currentUser.accessible_stores.length > 0
                ? currentUser.accessible_stores
                : currentUser?.store_name
                ? [currentUser.store_name]
                : allNames;
        return deduplicateStoreNames(raw, stores);
    }, [stores, isAdmin, currentUser]);

    useEffect(() => {
        if (accessibleStores.length === 0) return;
        const matched = selectedStore
            ? accessibleStores.find(s => s === selectedStore || isStoreMatch(s, selectedStore, stores))
            : undefined;
        if (matched && matched !== selectedStore) {
            setSelectedStore(matched);
            return;
        }
        if (!selectedStore || !matched) {
            const userMatched = currentUser?.store_name
                ? accessibleStores.find(s => isStoreMatch(s, currentUser.store_name, stores))
                : undefined;
            setSelectedStore(userMatched || accessibleStores[0]);
        }
    }, [accessibleStores, selectedStore, currentUser, stores]);

    const weekDays = useMemo(() => getWeekDateRange(selectedWeekStart), [selectedWeekStart]);
    const weekEndDate = useMemo(() => addDaysToDateStr(selectedWeekStart, 6), [selectedWeekStart]);

    // Đồng bộ selectedDay vào tuần hiện tại nếu chuyển tuần
    useEffect(() => {
        if (selectedDay < selectedWeekStart || selectedDay > weekEndDate) {
            setSelectedDay(selectedWeekStart);
        }
    }, [selectedWeekStart, weekEndDate, selectedDay]);

    // Dữ liệu lịch làm việc & phân công hành chính
    const [schedules, setSchedules] = useState<WorkScheduleEntry[]>([]);
    const [adminAssignments, setAdminAssignments] = useState<ShiftAdminAssignment[]>([]);
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const [selectedDepartment, setSelectedDepartment] = useState<string>('ALL');
    const [adminFilter, setAdminFilter] = useState<AdminFilterMode>('ALL');
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [isImportOpen, setIsImportOpen] = useState<boolean>(false);
    const [isQuickAdminOpen, setIsQuickAdminOpen] = useState<boolean>(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
    const [deleteIncludeAdmin, setDeleteIncludeAdmin] = useState<boolean>(true);
    const [isDeletingWeek, setIsDeletingWeek] = useState<boolean>(false);
    const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
    const [isExportingExcel, setIsExportingExcel] = useState<boolean>(false);
    const [requireHcAlert, setRequireHcAlert] = useState<boolean>(true);
    const [isSavingSetting, setIsSavingSetting] = useState<boolean>(false);

    // Modal chỉnh sửa trọn bộ 6 ca + giờ công + Hành chính của 1 NV trong ngày
    const [editingEmployeeDay, setEditingEmployeeDay] = useState<{
        employee_id: string;
        employee_name: string;
        department: string;
        work_date?: string;
    } | null>(null);

    const exportRef = useRef<HTMLDivElement | null>(null);

    const loadWeekData = useCallback(async () => {
        if (!selectedStore) return;
        setIsLoading(true);
        try {
            const [res, settingsRes] = await Promise.all([
                fetchSchedulesInRange([selectedStore], selectedWeekStart, weekEndDate, stores),
                fetchStoreScheduleSettings(selectedStore)
            ]);
            setSchedules(res.schedules);
            setAdminAssignments(res.adminAssignments);
            setTableReady(res.tableReady && settingsRes.tableReady);
            setStorageType(res.source);
            setRequireHcAlert(settingsRes.settings.require_hc_alert);
        } finally {
            setIsLoading(false);
        }
    }, [selectedStore, selectedWeekStart, weekEndDate, stores]);

    const handleToggleHcAlert = async () => {
        if (!canManage || !selectedStore || isSavingSetting) return;
        const nextVal = !requireHcAlert;
        setRequireHcAlert(nextVal);
        setIsSavingSetting(true);
        try {
            await saveStoreScheduleSettings(selectedStore, nextVal, currentUser?.employee_id);
        } finally {
            setIsSavingSetting(false);
        }
    };

    useEffect(() => {
        loadWeekData();
    }, [loadWeekData]);

    const departments = useMemo(() => {
        const set = new Set<string>();
        schedules.forEach(s => {
            if (s.department) set.add(s.department);
        });
        return Array.from(set).sort();
    }, [schedules]);

    const filteredSchedules = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        return schedules.filter(s => {
            if (selectedDepartment !== 'ALL' && s.department !== selectedDepartment) return false;
            if (q) {
                const matchId = s.employee_id.toLowerCase().includes(q);
                const matchName = s.employee_name.toLowerCase().includes(q);
                if (!matchId && !matchName) return false;
            }
            return true;
        });
    }, [schedules, selectedDepartment, searchTerm]);

    // Danh sách nhân viên duy nhất trong tuần (sau lọc)
    const employeesInWeek = useMemo(() => {
        const map = new Map<string, { employee_id: string; employee_name: string; department: string; totalHours: number }>();
        filteredSchedules.forEach(s => {
            const existing = map.get(s.employee_id);
            if (existing) {
                existing.totalHours += Number(s.hours || 0);
            } else {
                map.set(s.employee_id, {
                    employee_id: s.employee_id,
                    employee_name: s.employee_name,
                    department: s.department,
                    totalHours: Number(s.hours || 0)
                });
            }
        });
        return Array.from(map.values()).sort(compareByDepartmentAndName);
    }, [filteredSchedules]);

    const maxIdLength = useMemo(() => {
        if (employeesInWeek.length === 0) return 6;
        return Math.max(6, ...employeesInWeek.map(e => String(e.employee_id || '').trim().length));
    }, [employeesInWeek]);

    const employeeAdminRolesMap = useMemo(() => {
        const map = new Map<string, Set<string>>();
        adminAssignments.forEach(a => {
            if (!map.has(a.employee_id)) map.set(a.employee_id, new Set());
            map.get(a.employee_id)!.add(a.admin_role);
        });
        return map;
    }, [adminAssignments]);

    const weekDisplayedEmployees = useMemo(() => {
        if (adminFilter === 'ALL') return employeesInWeek;
        return employeesInWeek.filter(emp => {
            const roles = employeeAdminRolesMap.get(emp.employee_id);
            if (adminFilter === 'HAS_ADMIN') return Boolean(roles && roles.size > 0);
            if (adminFilter === 'NO_ADMIN') return !roles || roles.size === 0;
            return Boolean(roles && roles.has(adminFilter));
        });
    }, [employeesInWeek, adminFilter, employeeAdminRolesMap]);

    const adminEmpCount = useMemo(
        () => employeesInWeek.filter(emp => (employeeAdminRolesMap.get(emp.employee_id)?.size || 0) > 0).length,
        [employeesInWeek, employeeAdminRolesMap]
    );

    // KPI tổng hợp
    const currentShiftState = useMemo(() => getCurrentShiftInfo(new Date()), []);
    const liveStaffCount = useMemo(() => {
        if (!currentShiftState.currentShift) return 0;
        const activeShiftNum = currentShiftState.currentShift.shiftNumber;
        return new Set(
            schedules
                .filter(s => s.work_date === todayStr && s.shift_number === activeShiftNum)
                .map(s => s.employee_id)
        ).size;
    }, [schedules, todayStr, currentShiftState]);

    const totalWeekHours = useMemo(
        () => filteredSchedules.reduce((sum, s) => sum + Number(s.hours || 0), 0),
        [filteredSchedules]
    );

    const adminStats = useMemo(() => {
        const khoCount = adminAssignments.filter(a => a.admin_role === 'KHO').length;
        const thuNganCount = adminAssignments.filter(a => a.admin_role === 'THU_NGAN').length;
        const roadshowCount = adminAssignments.filter(a => a.admin_role === 'ROADSHOW').length;
        return { khoCount, thuNganCount, roadshowCount, total: adminAssignments.length };
    }, [adminAssignments]);

    const handleExportImage = async () => {
        if (!exportRef.current || isExportingImage) return;
        setIsExportingImage(true);
        try {
            const canvas = await generateStandardReportCanvas(exportRef.current, {
                targetWidth: 880
            });
            if (!canvas) return;
            const link = document.createElement('a');
            link.download = buildReportImageFileName('Lich_Lam_Viec', selectedStore, selectedWeekStart);
            link.href = canvas.toDataURL('image/png');
            link.click();
        } finally {
            setIsExportingImage(false);
        }
    };

    const handleExportExcel = async () => {
        if (!canExportExcel || isExportingExcel || !selectedStore) return;
        setIsExportingExcel(true);
        try {
            await exportWorkScheduleToXlsx({
                storeName: selectedStore,
                weekStartDate: selectedWeekStart,
                weekDays,
                employees: employeesInWeek,
                schedules: filteredSchedules,
                adminAssignments
            });
        } finally {
            setIsExportingExcel(false);
        }
    };

    const handleConfirmDeleteWeek = async () => {
        if (!canManage || !selectedStore || isDeletingWeek) return;
        setIsDeletingWeek(true);
        try {
            await deleteWeekSchedules(selectedStore, selectedWeekStart, weekEndDate, deleteIncludeAdmin);
            setIsDeleteModalOpen(false);
            await loadWeekData();
        } finally {
            setIsDeletingWeek(false);
        }
    };

    return (
        <div className="space-y-3 sm:space-y-4 pb-12 max-w-7xl mx-auto">
            {/* Tầng 1: Trạng thái lưu trữ Cloud & SQL (Admin-only) */}
            <div data-html2canvas-ignore="true">
                <CloudDataSyncStatusBanner
                    storageType={storageType}
                    syncStatus={isLoading ? 'syncing' : 'synced'}
                    tableReady={tableReady}
                    tableName="work_schedules"
                    sqlDdl={WORK_SCHEDULE_SQL_DDL}
                    onSyncNow={loadWeekData}
                    compact
                />
            </div>

            {/* Tầng 2: Tiêu đề & Chế độ xem */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <CalendarDays className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                Lịch Làm Việc ST
                            </h1>
                            <p className="text-[11px] text-slate-500">
                                6 ca/ngày (08:00–22:00) • Cảnh báo Hành chính Kho / Thu ngân
                            </p>
                        </div>
                    </div>

                    {/* Segmented tabs */}
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                        {[
                            { id: 'live', label: 'Ca Hiện Tại' },
                            { id: 'day', label: 'Theo Ngày' },
                            { id: 'week', label: 'Tổng Quan Tuần' }
                        ].map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setViewMode(tab.id as ViewMode)}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    viewMode === tab.id
                                        ? 'bg-white text-blue-700 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Tầng 3: Bộ lọc 2 dòng chuẩn Smartphone (Dòng 1: ST/Cụm đầu tiên) */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                    {/* Dòng 1: Chọn ST + Thao tác QL/TC + Xuất ảnh */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                            <label htmlFor="schedule-store-select" className="text-xs font-bold text-slate-700 shrink-0">
                                ST:
                            </label>
                            <select
                                id="schedule-store-select"
                                value={selectedStore}
                                onChange={e => setSelectedStore(e.target.value)}
                                className="flex-1 max-w-sm rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                {accessibleStores.map(st => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            {canManage && (
                                <>
                                    <button
                                        type="button"
                                        disabled={isSavingSetting}
                                        onClick={handleToggleHcAlert}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors ${
                                            requireHcAlert
                                                ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                                : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                                        }`}
                                        title="Bật/tắt cảnh báo khi ca làm việc chưa gắn nhân viên Hành chính (Kho/Thu ngân)"
                                    >
                                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>{requireHcAlert ? 'Cảnh báo thiếu HC: Bật' : 'Không chia HC (Tắt CB)'}</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsQuickAdminOpen(true)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors"
                                    >
                                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Cấu hình HC nhanh</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setIsImportOpen(true)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                                    >
                                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Nhập lịch Excel</span>
                                    </button>
                                    {schedules.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setIsDeleteModalOpen(true)}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
                                            title="Xóa toàn bộ lịch làm việc của tuần đang xem"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>Xóa lịch tuần</span>
                                        </button>
                                    )}
                                </>
                            )}
                            <button
                                type="button"
                                disabled={isExportingImage}
                                onClick={handleExportImage}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                            >
                                {isExportingImage ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>Xuất ảnh</span>
                            </button>
                            {canExportExcel && (
                                <button
                                    type="button"
                                    disabled={isExportingExcel || employeesInWeek.length === 0}
                                    onClick={handleExportExcel}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                                >
                                    {isExportingExcel ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                                    )}
                                    <span>Xuất Excel</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Dòng 2: Tuần (Thứ Hai - CN), Bộ phận, Tìm NV */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setSelectedWeekStart(prev => addDaysToDateStr(prev, -7))}
                                aria-label="Tuần trước"
                                className="px-2 py-1.5 hover:bg-slate-200 text-slate-700"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 py-1 text-xs font-bold text-slate-800 tabular-nums">
                                {selectedWeekStart.slice(5).split('-').reverse().join('/')} –{' '}
                                {weekEndDate.slice(5).split('-').reverse().join('/')}
                            </span>
                            <button
                                type="button"
                                onClick={() => setSelectedWeekStart(prev => addDaysToDateStr(prev, 7))}
                                aria-label="Tuần sau"
                                className="px-2 py-1.5 hover:bg-slate-200 text-slate-700"
                            >
                                <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setSelectedWeekStart(getStartOfWeek(new Date()));
                                setSelectedDay(todayStr);
                            }}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                        >
                            Tuần này
                        </button>

                        <select
                            value={selectedDepartment}
                            onChange={e => setSelectedDepartment(e.target.value)}
                            aria-label="Lọc theo bộ phận"
                            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                            <option value="ALL">Tất cả bộ phận</option>
                            {departments.map(dep => (
                                <option key={dep} value={dep}>
                                    {dep}
                                </option>
                            ))}
                        </select>

                        <div className="relative flex-1 min-w-[160px] max-w-xs">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                placeholder="Tìm mã NV hoặc tên..."
                                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Xóa từ khóa tìm nhân viên"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Vùng nội dung xuất ảnh báo cáo (Không watermark) */}
            <div ref={exportRef} className="space-y-3 sm:space-y-4">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Nhân sự có lịch</span>
                            <Users className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        </div>
                        <div className="text-lg font-black text-slate-900 mt-1 tabular-nums">
                            {employeesInWeek.length} NV
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Tổng giờ công tuần</span>
                            <Clock className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        </div>
                        <div className="text-lg font-black text-slate-900 mt-1 tabular-nums">
                            {totalWeekHours} giờ
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Đang trong ca LIVE</span>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        </div>
                        <div className="text-lg font-black text-emerald-700 mt-1 tabular-nums">
                            {currentShiftState.currentShift
                                ? `${liveStaffCount} NV (${currentShiftState.currentShift.shortLabel})`
                                : 'Ngoài giờ'}
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                            <span>Phân công Hành chính</span>
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        </div>
                        <div className="text-xs font-bold text-slate-800 mt-1.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                                Kho: {adminStats.khoCount}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900">
                                TN: {adminStats.thuNganCount}
                            </span>
                            {adminStats.roadshowCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-900">
                                    RS: {adminStats.roadshowCount}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Tab 1: Ca Hiện Tại */}
                {viewMode === 'live' && (
                    <LiveShiftRosterCard
                        storeName={selectedStore}
                        workDate={todayStr >= selectedWeekStart && todayStr <= weekEndDate ? todayStr : selectedDay}
                        schedules={filteredSchedules}
                        adminAssignments={adminAssignments}
                        canManage={canManage}
                        updatedBy={currentUser?.employee_id}
                        onAdminUpdated={loadWeekData}
                        requireHcAlert={requireHcAlert}
                    />
                )}

                {/* Tab 2: Theo Ngày (Ma trận 6 ca + cấu hình Hành chính) */}
                {viewMode === 'day' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1 flex-wrap">
                                {weekDays.map(d => {
                                    const active = d.date === selectedDay;
                                    const isToday = d.date === todayStr;
                                    return (
                                        <button
                                            key={d.date}
                                            type="button"
                                            onClick={() => {
                                                setSelectedDay(d.date);
                                                setEditingEmployeeDay(null);
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                                                active
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : isToday
                                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {d.dayLabel} ({d.shortDate})
                                        </button>
                                    );
                                })}
                            </div>
                            {canManage && (
                                <span className="text-[11px] text-slate-500">
                                    Chạm vào <strong>ô ca</strong> hoặc <strong>HC</strong> của NV để chỉnh 6 ca, giờ công &amp; Hành chính cùng lúc
                                </span>
                            )}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                                        <th className="px-2 py-2">Nhân viên</th>
                                        {SHIFT_DEFINITIONS.map(s => (
                                            <th key={s.shiftNumber} className="px-1.5 py-2 text-center min-w-[64px]">
                                                <div>{s.label}</div>
                                                <div className="text-[9.5px] font-normal text-slate-500">
                                                    {s.timeRange.replace(' - ', '-')}
                                                </div>
                                            </th>
                                        ))}
                                        <th className="px-2 py-2 text-right">Giờ</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {employeesInWeek.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="p-6 text-center text-slate-500">
                                                Chưa có lịch làm việc trong tuần này.
                                            </td>
                                        </tr>
                                    ) : (
                                        employeesInWeek.map(emp => {
                                            const dayEntries = filteredSchedules.filter(
                                                s => s.employee_id === emp.employee_id && s.work_date === selectedDay
                                            );
                                            const dayHours = dayEntries.reduce((sum, s) => sum + Number(s.hours || 0), 0);

                                            return (
                                                <tr key={emp.employee_id} className="hover:bg-slate-50">
                                                    <td className="px-2 py-1.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <span
                                                                className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                                style={{
                                                                    minWidth: `${maxIdLength + 2.2}ch`,
                                                                    width: `${maxIdLength + 2.2}ch`
                                                                }}
                                                            >
                                                                {emp.employee_id}
                                                            </span>
                                                            <span
                                                                className="font-semibold text-slate-800 truncate"
                                                                title={`Mã NV: ${emp.employee_id} - ${cleanEmployeeName(emp.employee_name)} (${emp.department})`}
                                                            >
                                                                {getShortenedEmployeeName(emp.employee_name)}
                                                            </span>
                                                            <span
                                                                className={`hidden sm:inline-block px-1.5 py-0.2 rounded border text-[9.5px] font-bold shrink-0 ${getDepartmentMeta(emp.department).badgeClass}`}
                                                            >
                                                                {getDepartmentMeta(emp.department).shortLabel}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    {SHIFT_DEFINITIONS.map(s => {
                                                        const entry = dayEntries.find(e => e.shift_number === s.shiftNumber);
                                                        const shiftAdmins = adminAssignments.filter(
                                                            a =>
                                                                a.employee_id === emp.employee_id &&
                                                                a.work_date === selectedDay &&
                                                                a.shift_number === s.shiftNumber
                                                        );
                                                        const isPartial = entry && Number(entry.hours) !== s.defaultHours;

                                                        return (
                                                            <td key={s.shiftNumber} className="px-1 py-1.5 text-center">
                                                                <div className="inline-flex flex-col items-center gap-0.5">
                                                                    <button
                                                                        type="button"
                                                                        disabled={!canManage}
                                                                        onClick={() => setEditingEmployeeDay(emp)}
                                                                        className={`w-9 h-6 rounded-md text-[11px] font-bold border transition-colors flex items-center justify-center ${
                                                                            entry
                                                                                ? isPartial
                                                                                    ? 'bg-sky-600 text-white border-sky-600'
                                                                                    : 'bg-blue-600 text-white border-blue-600'
                                                                                : 'bg-slate-50 text-slate-300 border-slate-200 hover:border-slate-300'
                                                                        }`}
                                                                        title={
                                                                            entry
                                                                                ? `${entry.hours}h${isPartial ? ` (ca chuẩn ${s.defaultHours}h)` : ''} — Bấm để sửa ca & HC`
                                                                                : shiftAdmins.length > 0
                                                                                    ? `Nghỉ ca (${shiftAdmins.map(a => getAdminRoleDisplay(a.admin_role, a.note, true)).join(', ')}) — Bấm để chỉnh`
                                                                                    : 'Nghỉ ca — Bấm để chỉnh ca / note RS'
                                                                        }
                                                                    >
                                                                        {entry ? (
                                                                            <span>{entry.hours}h</span>
                                                                        ) : (
                                                                            <span className="text-[10px]">–</span>
                                                                        )}
                                                                    </button>
                                                                    {(shiftAdmins.length > 0 || (entry && canManage)) && (
                                                                        <div className="flex flex-wrap justify-center gap-0.5 max-w-[74px]">
                                                                            {shiftAdmins.length > 0 ? (
                                                                                shiftAdmins.map(adm => (
                                                                                    <button
                                                                                        key={adm.admin_role}
                                                                                        type="button"
                                                                                        disabled={!canManage}
                                                                                        onClick={() => setEditingEmployeeDay(emp)}
                                                                                        className={`px-1 rounded text-[9px] font-bold border ${ADMIN_ROLE_META[adm.admin_role].badgeClass}`}
                                                                                    >
                                                                                        {getAdminRoleDisplay(adm.admin_role, adm.note, true)}
                                                                                    </button>
                                                                                ))
                                                                            ) : (
                                                                                <button
                                                                                    type="button"
                                                                                    disabled={!canManage}
                                                                                    onClick={() => setEditingEmployeeDay(emp)}
                                                                                    className="px-1 rounded text-[9px] font-bold border bg-white text-slate-400 border-slate-200 hover:text-slate-700"
                                                                                >
                                                                                    HC
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        );
                                                    })}
                                                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-slate-800">
                                                        <span className={dayHours > 8 ? 'text-amber-700' : ''}>{dayHours}h</span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Tab 3: Tổng Quan Tuần (Monday-first T2..CN) */}
                {viewMode === 'week' && (
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        {/* Thanh lọc nhân viên theo ca Hành chính & hướng dẫn phân ca trực tiếp */}
                        <div
                            data-html2canvas-ignore="true"
                            className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2"
                        >
                            <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-bold text-slate-600">Lọc ca HC:</span>
                                {(
                                    [
                                        { id: 'ALL', label: `Tất cả (${employeesInWeek.length})` },
                                        { id: 'HAS_ADMIN', label: `Có ca HC (${adminEmpCount})` },
                                        { id: 'KHO', label: 'Kho' },
                                        { id: 'THU_NGAN', label: 'Thu ngân' },
                                        { id: 'ROADSHOW', label: 'RS - Roadshow' },
                                        { id: 'KHAC', label: 'HC Khác' },
                                        { id: 'NO_ADMIN', label: 'Chưa có HC' }
                                    ] as const
                                ).map(opt => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setAdminFilter(opt.id)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                            adminFilter === opt.id
                                                ? opt.id === 'HAS_ADMIN' || opt.id === 'KHO' || opt.id === 'THU_NGAN' || opt.id === 'ROADSHOW' || opt.id === 'KHAC'
                                                    ? 'bg-amber-500 text-white shadow-xs'
                                                    : 'bg-blue-600 text-white shadow-xs'
                                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                            {canManage && (
                                <span className="text-[10.5px] font-medium text-slate-500">
                                    Bấm trực tiếp vào ô ngày của NV để phân ca / sửa Hành chính
                                </span>
                            )}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-700">
                                        <th className="px-2 py-2">Nhân viên</th>
                                        {weekDays.map(d => (
                                            <th
                                                key={d.date}
                                                className={`px-1.5 py-2 text-center min-w-[74px] ${
                                                    d.date === todayStr ? 'bg-emerald-50 text-emerald-800' : ''
                                                }`}
                                            >
                                                <div>{d.dayLabel}</div>
                                                <div className="text-[10px] font-normal text-slate-500">{d.shortDate}</div>
                                            </th>
                                        ))}
                                        <th className="px-2 py-2 text-right">Tổng</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-xs">
                                    {weekDisplayedEmployees.length === 0 ? (
                                        <tr>
                                            <td colSpan={9} className="p-6 text-center text-slate-500">
                                                {employeesInWeek.length === 0
                                                    ? `Chưa có dữ liệu lịch tuần ${selectedWeekStart}.`
                                                    : 'Không có nhân viên nào khớp bộ lọc ca Hành chính.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        weekDisplayedEmployees.map(emp => (
                                            <tr key={emp.employee_id} className="hover:bg-slate-50">
                                                <td className="px-2 py-1.5">
                                                    <div className="flex items-center gap-1.5">
                                                        <span
                                                            className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                            style={{
                                                                minWidth: `${maxIdLength + 2.2}ch`,
                                                                width: `${maxIdLength + 2.2}ch`
                                                            }}
                                                        >
                                                            {emp.employee_id}
                                                        </span>
                                                        <span
                                                            className="font-semibold text-slate-800 truncate"
                                                            title={`Mã NV: ${emp.employee_id} - ${cleanEmployeeName(emp.employee_name)} (${emp.department})`}
                                                        >
                                                            {getShortenedEmployeeName(emp.employee_name)}
                                                        </span>
                                                    </div>
                                                </td>
                                                {weekDays.map(d => {
                                                    const entries = filteredSchedules
                                                        .filter(s => s.employee_id === emp.employee_id && s.work_date === d.date)
                                                        .sort((a, b) => a.shift_number - b.shift_number);
                                                    const dayHours = entries.reduce((sum, s) => sum + Number(s.hours || 0), 0);
                                                    const admins = adminAssignments.filter(
                                                        a => a.employee_id === emp.employee_id && a.work_date === d.date
                                                    );
                                                    const uniqueRoleBadges = Array.from(
                                                        new Map(
                                                            admins.map(a => {
                                                                const display = getAdminRoleDisplay(a.admin_role, a.note, true);
                                                                return [`${a.admin_role}__${display}`, { role: a.admin_role, display }];
                                                            })
                                                        ).values()
                                                    );

                                                    return (
                                                        <td
                                                            key={d.date}
                                                            onClick={
                                                                canManage
                                                                    ? () =>
                                                                          setEditingEmployeeDay({
                                                                              employee_id: emp.employee_id,
                                                                              employee_name: emp.employee_name,
                                                                              department: emp.department,
                                                                              work_date: d.date
                                                                          })
                                                                    : undefined
                                                            }
                                                            title={
                                                                canManage
                                                                    ? `Bấm để chỉnh ca & phân công Hành chính ngày ${d.shortDate}`
                                                                    : undefined
                                                            }
                                                            className={`px-1 py-1.5 text-center align-top ${
                                                                d.date === todayStr ? 'bg-emerald-50/40' : ''
                                                            } ${
                                                                canManage
                                                                    ? 'cursor-pointer hover:bg-blue-50/70 transition-colors'
                                                                    : ''
                                                            }`}
                                                        >
                                                            {entries.length === 0 ? (
                                                                <span className="text-[11px] text-slate-300">Off</span>
                                                            ) : (
                                                                <div className="space-y-0.5">
                                                                    <div className="text-[10.5px] font-bold text-slate-800 tabular-nums">
                                                                        C{entries.map(e => e.shift_number).join('·')}
                                                                    </div>
                                                                    <div className="text-[10px] font-mono text-slate-500 tabular-nums">
                                                                        {dayHours}h
                                                                    </div>
                                                                    {uniqueRoleBadges.map(item => (
                                                                        <span
                                                                            key={`${item.role}__${item.display}`}
                                                                            className={`inline-block px-1 py-0.2 rounded text-[9px] font-bold border ${ADMIN_ROLE_META[item.role].badgeClass}`}
                                                                        >
                                                                            {item.display}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                                <td className="px-2 py-1.5 text-right font-mono font-black tabular-nums text-blue-700">
                                                    {emp.totalHours}h
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal chỉnh sửa đồng bộ 6 ca + giờ công + Hành chính trong 1 lần bấm */}
            {editingEmployeeDay && canManage && selectedStore && (() => {
                const targetWorkDate = editingEmployeeDay.work_date || selectedDay;
                return (
                    <EmployeeDayEditorModal
                        isOpen={Boolean(editingEmployeeDay)}
                        onClose={() => setEditingEmployeeDay(null)}
                        storeName={selectedStore}
                        weekStartDate={selectedWeekStart}
                        workDate={targetWorkDate}
                        employee={editingEmployeeDay}
                        daySchedules={schedules.filter(
                            s => s.employee_id === editingEmployeeDay.employee_id && s.work_date === targetWorkDate
                        )}
                        dayAdmins={adminAssignments.filter(
                            a => a.employee_id === editingEmployeeDay.employee_id && a.work_date === targetWorkDate
                        )}
                        updatedBy={currentUser?.employee_id}
                        onSaved={loadWeekData}
                    />
                );
            })()}

            {/* Modal xác nhận xóa lịch tuần */}
            {isDeleteModalOpen && canManage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-3"
                    onClick={() => !isDeletingWeek && setIsDeleteModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md p-4 space-y-3"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-2.5">
                            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Xác nhận xóa lịch làm việc tuần</h3>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    ST: <strong>{selectedStore}</strong>
                                    <br />
                                    Tuần:{' '}
                                    <strong>
                                        {selectedWeekStart.slice(5).split('-').reverse().join('/')} –{' '}
                                        {weekEndDate.slice(5).split('-').reverse().join('/')}
                                    </strong>{' '}
                                    ({schedules.length} lượt ca)
                                </p>
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={deleteIncludeAdmin}
                                onChange={e => setDeleteIncludeAdmin(e.target.checked)}
                                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                            />
                            <span>Xóa luôn cấu hình Hành chính (Kho / Thu ngân) của tuần này</span>
                        </label>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                                type="button"
                                disabled={isDeletingWeek}
                                onClick={() => setIsDeleteModalOpen(false)}
                                className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                disabled={isDeletingWeek}
                                onClick={handleConfirmDeleteWeek}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold"
                            >
                                {isDeletingWeek && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                                <span>Xóa Lịch Tuần</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Import Excel/CSV */}
            {selectedStore && (
                <>
                    <ScheduleImportModal
                        isOpen={isImportOpen}
                        onClose={() => setIsImportOpen(false)}
                        storeName={selectedStore}
                        defaultWeekStart={selectedWeekStart}
                        updatedBy={currentUser?.employee_id}
                        onImported={importedWeek => {
                            setSelectedWeekStart(importedWeek);
                            loadWeekData();
                        }}
                    />
                    <QuickAdminAssignModal
                        isOpen={isQuickAdminOpen}
                        onClose={() => setIsQuickAdminOpen(false)}
                        storeName={selectedStore}
                        defaultDay={selectedDay}
                        weekDays={weekDays}
                        employees={employeesInWeek}
                        schedules={schedules}
                        updatedBy={currentUser?.employee_id}
                        onSaved={loadWeekData}
                    />
                </>
            )}
        </div>
    );
}
