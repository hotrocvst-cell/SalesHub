import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, AlertTriangle, ArrowRight, Package, Wallet, Briefcase } from 'lucide-react';
import { useAuth } from '../../../shared/contexts/AuthContext';
import { usePermissions } from '../../../shared/contexts/PermissionContext';
import { fetchStores, type StoreItem } from '../../../core/lib/storage';
import {
    getTodayDateString,
    cleanEmployeeName,
    getShortenedEmployeeName,
    deduplicateStoreNames,
    isStoreMatch
} from '../../../core/lib/formatters';
import LiveShiftRosterCard from '../../work-schedule/components/LiveShiftRosterCard';
import {
    SHIFT_DEFINITIONS,
    ADMIN_ROLE_META,
    getDepartmentMeta,
    compareByDepartmentAndName,
    groupContiguousShifts,
    fetchSchedulesInRange,
    fetchStoreScheduleSettings,
    getCurrentShiftInfo,
    type WorkScheduleEntry,
    type ShiftAdminAssignment,
    type AdminTaskRole
} from '../../work-schedule/services/workScheduleService';

type MobileRosterTab = 'shift' | 'day';

export default function HomeWorkScheduleWidget() {
    const { currentUser, isAuthenticated, isAdmin } = useAuth();
    const { canAccessPage } = usePermissions();

    const todayStr = useMemo(() => getTodayDateString(), []);
    const canManage = isAdmin || currentUser?.role === 'QUAN_LY' || currentUser?.role === 'TRUONG_CA';
    const canOpenSchedulePage = canAccessPage('/lich-lam-viec').allowed;

    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>(currentUser?.store_name || '');
    const [schedules, setSchedules] = useState<WorkScheduleEntry[]>([]);
    const [adminAssignments, setAdminAssignments] = useState<ShiftAdminAssignment[]>([]);
    const [isRosterOpen, setIsRosterOpen] = useState<boolean>(canManage);
    const [mobileTab, setMobileTab] = useState<MobileRosterTab>('shift');
    const [requireHcAlert, setRequireHcAlert] = useState<boolean>(true);

    useEffect(() => {
        if (!isAuthenticated) return;
        let mounted = true;
        fetchStores().then(res => {
            if (mounted && res.success && res.data) {
                setStores(res.data);
            }
        });
        return () => {
            mounted = false;
        };
    }, [isAuthenticated]);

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

    const loadToday = useCallback(async () => {
        if (!selectedStore) return;
        const [res, settingsRes] = await Promise.all([
            fetchSchedulesInRange([selectedStore], todayStr, todayStr, stores),
            fetchStoreScheduleSettings(selectedStore)
        ]);
        setSchedules(res.schedules);
        setAdminAssignments(res.adminAssignments);
        setRequireHcAlert(settingsRes.settings.require_hc_alert);
    }, [selectedStore, todayStr, stores]);

    useEffect(() => {
        if (isAuthenticated && selectedStore) {
            loadToday();
        }
    }, [isAuthenticated, selectedStore, loadToday]);

    // Lịch ca hôm nay của chính nhân viên đang đăng nhập
    const myTodayShifts = useMemo(() => {
        const empId = String(currentUser?.employee_id || '').trim();
        if (!empId) return [];
        return schedules
            .filter(s => String(s.employee_id).trim() === empId && s.work_date === todayStr)
            .sort((a, b) => a.shift_number - b.shift_number);
    }, [schedules, currentUser?.employee_id, todayStr]);

    const myTodayAdmins = useMemo(() => {
        const empId = String(currentUser?.employee_id || '').trim();
        if (!empId) return [];
        return adminAssignments
            .filter(a => String(a.employee_id).trim() === empId && a.work_date === todayStr)
            .sort((a, b) => a.shift_number - b.shift_number);
    }, [adminAssignments, currentUser?.employee_id, todayStr]);

    const myTotalHours = useMemo(
        () => myTodayShifts.reduce((sum, s) => sum + Number(s.hours || 0), 0),
        [myTodayShifts]
    );

    const myShiftBlocks = useMemo(() => groupContiguousShifts(myTodayShifts), [myTodayShifts]);

    // Gom nhóm ca Hành chính theo vai trò & chuỗi ca liên tiếp (VD: Kho: Ca 1–3)
    const myGroupedAdmins = useMemo(() => {
        const byRole = new Map<AdminTaskRole, ShiftAdminAssignment[]>();
        myTodayAdmins.forEach(adm => {
            const list = byRole.get(adm.admin_role) || [];
            list.push(adm);
            byRole.set(adm.admin_role, list);
        });
        return Array.from(byRole.entries()).map(([role, list]) => ({
            role,
            meta: ADMIN_ROLE_META[role],
            blocks: groupContiguousShifts(list)
        }));
    }, [myTodayAdmins]);

    // Danh sách tổng hợp nhân sự đi làm hôm nay (sắp xếp: All In One -> Quản lý -> Trưởng ca -> Tiếp đón)
    const todayEmployees = useMemo(() => {
        const map = new Map<
            string,
            {
                employee_id: string;
                employee_name: string;
                department: string;
                shifts: Map<number, WorkScheduleEntry>;
                totalHours: number;
            }
        >();

        schedules
            .filter(s => s.work_date === todayStr)
            .forEach(s => {
                let rec = map.get(s.employee_id);
                if (!rec) {
                    rec = {
                        employee_id: s.employee_id,
                        employee_name: s.employee_name,
                        department: s.department,
                        shifts: new Map(),
                        totalHours: 0
                    };
                    map.set(s.employee_id, rec);
                }
                rec.shifts.set(s.shift_number, s);
                rec.totalHours += Number(s.hours || 0);
            });

        return Array.from(map.values()).sort(compareByDepartmentAndName);
    }, [schedules, todayStr]);

    const maxIdLength = useMemo(() => {
        if (todayEmployees.length === 0) return 6;
        return Math.max(6, ...todayEmployees.map(e => String(e.employee_id || '').trim().length));
    }, [todayEmployees]);

    const shiftState = useMemo(() => getCurrentShiftInfo(new Date()), []);

    if (!isAuthenticated) return null;

    return (
        <section className="space-y-2.5">
            {/* Thanh tóm tắt Lịch Ca Hôm Nay */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <CalendarDays className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div>
                            <h2 className="text-sm sm:text-base font-bold text-slate-900">
                                Ca Làm Việc Hôm Nay ({todayStr.split('-').reverse().join('/')})
                            </h2>
                            <p className="text-[11px] text-slate-500">
                                {shiftState.currentShift
                                    ? `Đang trong ${shiftState.currentShift.label} (${shiftState.currentShift.timeRange})`
                                    : shiftState.nextShift
                                    ? `Sắp tới ${shiftState.nextShift.label} (${shiftState.nextShift.timeRange})`
                                    : 'Đã kết thúc khung giờ ca hôm nay'}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {accessibleStores.length > 1 && (
                            <select
                                value={selectedStore}
                                onChange={e => setSelectedStore(e.target.value)}
                                aria-label="Chọn ST xem ca làm việc"
                                className="rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 max-w-[180px]"
                            >
                                {accessibleStores.map(st => (
                                    <option key={st} value={st}>
                                        {st}
                                    </option>
                                ))}
                            </select>
                        )}

                        {/* Trên Mobile: chuyển tab Theo ca / Theo ngày khi đang mở */}
                        {isRosterOpen && (
                            <div className="inline-flex lg:hidden rounded-xl bg-slate-100 p-0.5 border border-slate-200 text-[11px] font-bold">
                                <button
                                    type="button"
                                    onClick={() => setMobileTab('shift')}
                                    className={`px-2 py-1 rounded-lg transition-colors ${
                                        mobileTab === 'shift'
                                            ? 'bg-white text-blue-700 shadow-sm'
                                            : 'text-slate-600'
                                    }`}
                                >
                                    Theo ca
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setMobileTab('day')}
                                    className={`px-2 py-1 rounded-lg transition-colors ${
                                        mobileTab === 'day'
                                            ? 'bg-white text-blue-700 shadow-sm'
                                            : 'text-slate-600'
                                    }`}
                                >
                                    Theo ngày
                                </button>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => setIsRosterOpen(prev => !prev)}
                            className="px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
                        >
                            {isRosterOpen ? 'Thu gọn DS' : 'Xem DS làm việc'}
                        </button>

                        {canOpenSchedulePage && (
                            <Link
                                to="/lich-lam-viec"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold"
                            >
                                <span>Lịch tuần</span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </Link>
                        )}
                    </div>
                </div>

                {/* Cảnh báo Hành chính rút gọn theo nhóm vai trò & ca liên tiếp */}
                {myGroupedAdmins.length > 0 && (
                    <div className="flex items-start gap-2 p-2 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="font-bold shrink-0">Hành chính hôm nay:</span>
                            {myGroupedAdmins.map(group =>
                                group.blocks.map(block => (
                                    <span
                                        key={`${group.role}_${block.startShift}_${block.endShift}`}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border font-bold ${group.meta.badgeClass}`}
                                    >
                                        {group.role === 'KHO' ? (
                                            <Package className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        ) : group.role === 'THU_NGAN' ? (
                                            <Wallet className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        ) : (
                                            <Briefcase className="w-3 h-3 shrink-0" aria-hidden="true" />
                                        )}
                                        <span>
                                            {group.meta.shortLabel}: {block.label} ({block.timeRange})
                                        </span>
                                    </span>
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Lịch ca cá nhân hôm nay (tiêu đề + Ca gãy + Tổng giờ ngang hàng; chi tiết mỗi ca 1 dòng) */}
                <div className="space-y-1.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                            <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                            <span>Lịch của bạn:</span>
                        </span>
                        {myTodayShifts.length > 0 && (
                            <>
                                {myShiftBlocks.length > 1 && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-orange-100 text-orange-900 border border-orange-200 text-[10px] font-bold">
                                        Ca gãy
                                    </span>
                                )}
                                <span className="text-xs font-bold text-blue-700 tabular-nums">
                                    • Tổng {myTotalHours}h
                                </span>
                            </>
                        )}
                    </div>
                    {myTodayShifts.length === 0 ? (
                        <div className="text-xs text-slate-500">
                            {schedules.length === 0
                                ? 'Chưa có dữ liệu lịch làm việc hôm nay tại ST.'
                                : 'Hôm nay bạn không có ca làm việc.'}
                        </div>
                    ) : (
                        <div className="flex flex-col items-start gap-1">
                            {myShiftBlocks.map((block, idx) => {
                                const isActiveBlock =
                                    shiftState.currentShift !== null &&
                                    block.shifts.includes(shiftState.currentShift.shiftNumber);
                                const isSplitShift = myShiftBlocks.length > 1;

                                // Ca liên tiếp dùng chung 1 màu xanh; các đoạn ca gãy tiếp theo dùng màu cam/tím khác biệt
                                const blockColorClass = isSplitShift
                                    ? idx === 0
                                        ? 'bg-blue-50 text-blue-900 border-blue-200'
                                        : idx === 1
                                        ? 'bg-orange-50 text-orange-900 border-orange-200'
                                        : 'bg-purple-50 text-purple-900 border-purple-200'
                                    : 'bg-blue-50 text-blue-900 border-blue-200';

                                return (
                                    <span
                                        key={`${block.startShift}_${block.endShift}`}
                                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-xs font-bold ${blockColorClass}`}
                                    >
                                        {isActiveBlock && (
                                            <span
                                                className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"
                                                title="Đang trong ca"
                                            />
                                        )}
                                        <span className="tabular-nums">
                                            {block.label} ({block.timeRange})
                                        </span>
                                        <span className="text-[10.5px] opacity-75 font-mono tabular-nums">
                                            {block.totalHours}h
                                        </span>
                                    </span>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Bố cục 2 cột trên PC (Trái: Theo ca | Phải: Theo ngày) — Mobile chuyển tab gọn */}
            {isRosterOpen && selectedStore && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                    {/* Cột trái: Theo ca hiện tại */}
                    <div className={`lg:col-span-5 ${mobileTab === 'shift' ? 'block' : 'hidden lg:block'}`}>
                        <LiveShiftRosterCard
                            storeName={selectedStore}
                            workDate={todayStr}
                            schedules={schedules}
                            adminAssignments={adminAssignments}
                            canManage={canManage}
                            updatedBy={currentUser?.employee_id}
                            onAdminUpdated={loadToday}
                            compact
                            singleColumn
                            requireHcAlert={requireHcAlert}
                        />
                    </div>

                    {/* Cột phải: Danh sách tổng hợp theo ngày */}
                    <div className={`lg:col-span-7 ${mobileTab === 'day' ? 'block' : 'hidden lg:block'}`}>
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                            <div className="px-3 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-slate-800">
                                    Lịch Theo Ngày Hôm Nay ({todayEmployees.length} NV)
                                </span>
                                <div className="flex items-center gap-1 text-[10px] font-bold">
                                    <span className="px-1.5 py-0.5 rounded border bg-amber-100 text-amber-900 border-amber-300">
                                        Kho
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded border bg-emerald-100 text-emerald-900 border-emerald-300">
                                        Thu ngân
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded border bg-violet-100 text-violet-900 border-violet-300">
                                        Khác
                                    </span>
                                </div>
                            </div>

                            {todayEmployees.length === 0 ? (
                                <div className="p-5 text-center text-xs text-slate-500">
                                    Chưa có dữ liệu lịch làm việc hôm nay.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-600">
                                                <th className="px-2 py-1.5">Nhân viên</th>
                                                <th className="px-1.5 py-1.5 hidden sm:table-cell">Bộ phận</th>
                                                {SHIFT_DEFINITIONS.map(s => (
                                                    <th
                                                        key={s.shiftNumber}
                                                        className={`px-1 py-1.5 text-center ${
                                                            shiftState.currentShift?.shiftNumber === s.shiftNumber
                                                                ? 'bg-emerald-50 text-emerald-800'
                                                                : ''
                                                        }`}
                                                        title={s.timeRange}
                                                    >
                                                        {s.shortLabel}
                                                    </th>
                                                ))}
                                                <th className="px-2 py-1.5 text-right">Tổng</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-xs">
                                            {todayEmployees.map(emp => {
                                                const deptMeta = getDepartmentMeta(emp.department);
                                                return (
                                                    <tr key={emp.employee_id} className="hover:bg-slate-50">
                                                        <td className="px-2 py-1.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span
                                                                    className="font-mono font-bold text-[10.5px] px-1 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center shrink-0"
                                                                    style={{
                                                                        minWidth: `${maxIdLength + 1.8}ch`,
                                                                        width: `${maxIdLength + 1.8}ch`
                                                                    }}
                                                                >
                                                                    {emp.employee_id}
                                                                </span>
                                                                <span
                                                                    className="font-semibold text-slate-800 whitespace-nowrap"
                                                                    title={`Mã NV: ${emp.employee_id} - ${cleanEmployeeName(emp.employee_name)} (${emp.department})`}
                                                                >
                                                                    {getShortenedEmployeeName(emp.employee_name)}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="px-1.5 py-1.5 hidden sm:table-cell whitespace-nowrap">
                                                            <span
                                                                className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${deptMeta.badgeClass}`}
                                                            >
                                                                {deptMeta.shortLabel}
                                                            </span>
                                                        </td>
                                                        {SHIFT_DEFINITIONS.map(s => {
                                                            const entry = emp.shifts.get(s.shiftNumber);
                                                            const adm = adminAssignments.find(
                                                                a =>
                                                                    a.employee_id === emp.employee_id &&
                                                                    a.work_date === todayStr &&
                                                                    a.shift_number === s.shiftNumber
                                                            );
                                                            const isNow =
                                                                shiftState.currentShift?.shiftNumber === s.shiftNumber;
                                                            return (
                                                                <td
                                                                    key={s.shiftNumber}
                                                                    className={`px-0.5 py-1 text-center ${
                                                                        isNow ? 'bg-emerald-50/40' : ''
                                                                    }`}
                                                                >
                                                                    {entry ? (
                                                                        <span
                                                                            className={`inline-flex items-center justify-center min-w-[24px] px-1 py-0.5 rounded text-[10.5px] font-bold border tabular-nums ${
                                                                                adm
                                                                                    ? ADMIN_ROLE_META[adm.admin_role].badgeClass
                                                                                    : 'bg-blue-600 text-white border-blue-600'
                                                                            }`}
                                                                            title={
                                                                                adm
                                                                                    ? `${entry.hours}h • ${ADMIN_ROLE_META[adm.admin_role].label}`
                                                                                    : `${entry.hours}h`
                                                                            }
                                                                        >
                                                                            {entry.hours}h
                                                                        </span>
                                                                    ) : (
                                                                        <span className="text-[10px] text-slate-300">–</span>
                                                                    )}
                                                                </td>
                                                            );
                                                        })}
                                                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-blue-700 whitespace-nowrap">
                                                            {emp.totalHours}h
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
