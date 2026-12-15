import { useState, useMemo } from 'react';
import {
    Clock,
    AlertTriangle,
    Users,
    ArrowRightLeft,
    Package,
    Wallet,
    Briefcase,
    Megaphone,
    Check,
    X
} from 'lucide-react';
import { cleanEmployeeName, getShortenedEmployeeName } from '../../../core/lib/formatters';
import {
    SHIFT_DEFINITIONS,
    ADMIN_ROLE_META,
    getAdminRoleDisplay,
    getDepartmentMeta,
    compareByDepartmentAndName,
    getCurrentShiftInfo,
    buildAdminAssignmentId,
    saveShiftAdminAssignment,
    saveBatchShiftAdminAssignments,
    type WorkScheduleEntry,
    type ShiftAdminAssignment,
    type ShiftNumber,
    type AdminTaskRole
} from '../services/workScheduleService';

interface LiveShiftRosterCardProps {
    storeName: string;
    workDate: string;
    schedules: WorkScheduleEntry[];
    adminAssignments: ShiftAdminAssignment[];
    canManage: boolean;
    updatedBy?: string;
    onAdminUpdated?: () => void;
    compact?: boolean;
    singleColumn?: boolean;
    requireHcAlert?: boolean;
}

export default function LiveShiftRosterCard({
    storeName,
    workDate,
    schedules,
    adminAssignments,
    canManage,
    updatedBy,
    onAdminUpdated,
    compact = false,
    singleColumn = false,
    requireHcAlert = true
}: LiveShiftRosterCardProps) {
    const shiftState = useMemo(() => getCurrentShiftInfo(new Date()), []);
    const defaultShift: ShiftNumber = shiftState.currentShift?.shiftNumber || shiftState.nextShift?.shiftNumber || 2;
    const [selectedShift, setSelectedShift] = useState<ShiftNumber>(defaultShift);
    const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
    const [customKhacNote, setCustomKhacNote] = useState<string>('');
    const [applyAllDayForEmp, setApplyAllDayForEmp] = useState<boolean>(true);
    const [savingEmpId, setSavingEmpId] = useState<string | null>(null);

    const activeShiftDef = SHIFT_DEFINITIONS.find(s => s.shiftNumber === selectedShift) || SHIFT_DEFINITIONS[0];
    const nextShiftDef = SHIFT_DEFINITIONS.find(s => s.shiftNumber === ((selectedShift + 1) as ShiftNumber)) || null;

    const daySchedules = useMemo(
        () => schedules.filter(s => s.work_date === workDate),
        [schedules, workDate]
    );

    const shiftWorkers = useMemo(() => {
        return daySchedules
            .filter(s => s.shift_number === selectedShift)
            .sort(compareByDepartmentAndName);
    }, [daySchedules, selectedShift]);

    const adminMap = useMemo(() => {
        const map = new Map<string, ShiftAdminAssignment>();
        adminAssignments
            .filter(a => a.work_date === workDate && a.shift_number === selectedShift)
            .forEach(a => map.set(a.employee_id, a));
        return map;
    }, [adminAssignments, workDate, selectedShift]);

    const maxIdLength = useMemo(() => {
        if (shiftWorkers.length === 0) return 6;
        return Math.max(6, ...shiftWorkers.map(r => String(r.employee_id || '').trim().length));
    }, [shiftWorkers]);

    const khoWorkers = useMemo(
        () => shiftWorkers.filter(w => adminMap.get(w.employee_id)?.admin_role === 'KHO'),
        [shiftWorkers, adminMap]
    );
    const thuNganWorkers = useMemo(
        () => shiftWorkers.filter(w => adminMap.get(w.employee_id)?.admin_role === 'THU_NGAN'),
        [shiftWorkers, adminMap]
    );

    // So sánh bàn giao giữa ca đang chọn và ca kế tiếp
    const handoverInfo = useMemo(() => {
        if (!nextShiftDef) return null;
        const nextWorkers = daySchedules.filter(s => s.shift_number === nextShiftDef.shiftNumber);
        const currentIds = new Set(shiftWorkers.map(w => w.employee_id));
        const nextIds = new Set(nextWorkers.map(w => w.employee_id));

        const leaving = shiftWorkers.filter(w => !nextIds.has(w.employee_id));
        const incoming = nextWorkers.filter(w => !currentIds.has(w.employee_id));
        return { nextShiftDef, leaving, incoming, nextTotal: nextWorkers.length };
    }, [daySchedules, shiftWorkers, nextShiftDef]);

    const handleAssignRole = async (worker: WorkScheduleEntry, role: AdminTaskRole | null) => {
        setSavingEmpId(worker.employee_id);
        const targetStore = worker.store_name || storeName;
        try {
            if (applyAllDayForEmp) {
                const empTodayShifts = daySchedules
                    .filter(s => s.employee_id === worker.employee_id)
                    .map(s => s.shift_number);
                const shiftsToApply = empTodayShifts.length > 0 ? empTodayShifts : [selectedShift];

                if (role) {
                    const nowIso = new Date().toISOString();
                    const upserts: ShiftAdminAssignment[] = shiftsToApply.map(shiftNum => ({
                        id: buildAdminAssignmentId(targetStore, workDate, worker.employee_id, shiftNum),
                        store_name: targetStore,
                        work_date: workDate,
                        shift_number: shiftNum,
                        employee_id: worker.employee_id,
                        employee_name: worker.employee_name,
                        admin_role: role,
                        note: role === 'KHAC' ? (customKhacNote.trim() || undefined) : undefined,
                        updated_by: updatedBy,
                        updated_at: nowIso
                    }));
                    await saveBatchShiftAdminAssignments(upserts, []);
                } else {
                    const deletes = shiftsToApply.map(shiftNum => ({
                        store_name: targetStore,
                        work_date: workDate,
                        shift_number: shiftNum,
                        employee_id: worker.employee_id
                    }));
                    await saveBatchShiftAdminAssignments([], deletes);
                }
            } else {
                const payload: ShiftAdminAssignment | null = role
                    ? {
                          id: buildAdminAssignmentId(targetStore, workDate, worker.employee_id, selectedShift),
                          store_name: targetStore,
                          work_date: workDate,
                          shift_number: selectedShift,
                          employee_id: worker.employee_id,
                          employee_name: worker.employee_name,
                          admin_role: role,
                          note: role === 'KHAC' ? (customKhacNote.trim() || undefined) : undefined,
                          updated_by: updatedBy,
                          updated_at: new Date().toISOString()
                      }
                    : null;

                await saveShiftAdminAssignment(payload, {
                    store_name: targetStore,
                    work_date: workDate,
                    shift_number: selectedShift,
                    employee_id: worker.employee_id
                });
            }
            setEditingEmpId(null);
            onAdminUpdated?.();
        } finally {
            setSavingEmpId(null);
        }
    };

    const isLiveShift = shiftState.currentShift?.shiftNumber === selectedShift;

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Header Ca Hiện Tại */}
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-slate-900">
                                {activeShiftDef.label} ({activeShiftDef.timeRange})
                            </h3>
                            {isLiveShift && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                    Đang diễn ra
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                            {shiftWorkers.length} nhân sự trực ca • {khoWorkers.length} Kho • {thuNganWorkers.length} Thu ngân
                        </p>
                    </div>
                </div>

                {/* Chuyển nhanh 6 ca */}
                <div className="flex items-center gap-1 flex-wrap">
                    {SHIFT_DEFINITIONS.map(def => {
                        const isSelected = def.shiftNumber === selectedShift;
                        const isCurrent = shiftState.currentShift?.shiftNumber === def.shiftNumber;
                        return (
                            <button
                                key={def.shiftNumber}
                                type="button"
                                onClick={() => {
                                    setSelectedShift(def.shiftNumber);
                                    setEditingEmpId(null);
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors border ${
                                    isSelected
                                        ? 'bg-blue-600 text-white border-blue-600'
                                        : isCurrent
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                                title={`${def.label}: ${def.timeRange}`}
                            >
                                {def.shortLabel}
                                {isCurrent && !isSelected ? ' •' : ''}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Cảnh báo thiếu vị trí Hành chính Kho / Thu ngân (chỉ hiện khi ST bật cấu hình cảnh báo HC) */}
            {requireHcAlert && shiftWorkers.length > 0 && (khoWorkers.length === 0 || thuNganWorkers.length === 0) && (
                <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">Lưu ý phân công ca:</span>
                    {khoWorkers.length === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-white border border-amber-300 font-semibold text-amber-900">
                            Chưa gắn NV Hành chính Kho
                        </span>
                    )}
                    {thuNganWorkers.length === 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-white border border-amber-300 font-semibold text-amber-900">
                            Chưa gắn NV Hành chính Thu ngân
                        </span>
                    )}
                </div>
            )}

            {/* Danh sách nhân sự trong ca (bố cục lưới co gọn, không tạo khoảng trắng thừa) */}
            {shiftWorkers.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500">
                    <Users className="w-6 h-6 text-slate-300 mx-auto mb-1" aria-hidden="true" />
                    Chưa có dữ liệu nhân sự cho {activeShiftDef.label} ngày {workDate.split('-').reverse().join('/')}.
                </div>
            ) : (
                <div
                    className={`p-2 sm:p-2.5 grid gap-1.5 ${
                        singleColumn ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
                    }`}
                >
                    {shiftWorkers.map((worker, idx) => {
                        const admin = adminMap.get(worker.employee_id);
                        const roleMeta = admin ? ADMIN_ROLE_META[admin.admin_role] : null;
                        const deptMeta = getDepartmentMeta(worker.department);
                        const isEditing = editingEmpId === worker.employee_id;

                        return (
                            <div
                                key={`${worker.employee_id}_${worker.shift_number}`}
                                className={`rounded-xl border px-2 py-1.5 flex items-center justify-between gap-2 transition-colors ${
                                    admin
                                        ? 'bg-amber-50/50 border-amber-200/90'
                                        : 'bg-slate-50/50 border-slate-200/80 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-[10px] font-bold text-slate-400 w-4 text-center tabular-nums shrink-0">
                                        {idx + 1}
                                    </span>
                                    <span
                                        className="font-mono font-bold text-[10.5px] px-1 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                        style={{
                                            minWidth: `${maxIdLength + 1.8}ch`,
                                            width: `${maxIdLength + 1.8}ch`
                                        }}
                                    >
                                        {worker.employee_id}
                                    </span>
                                    <div className="min-w-0 flex items-center gap-1.5 flex-wrap">
                                        <span
                                            className="text-xs font-semibold text-slate-800 truncate"
                                            title={`Mã NV: ${worker.employee_id} - ${cleanEmployeeName(worker.employee_name)} (${worker.department})`}
                                        >
                                            {getShortenedEmployeeName(worker.employee_name)}
                                        </span>
                                        <span
                                            className={`px-1.5 py-0.2 rounded border text-[9.5px] font-bold shrink-0 ${deptMeta.badgeClass}`}
                                        >
                                            {deptMeta.shortLabel}
                                        </span>
                                    </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1">
                                    {isEditing && canManage ? (
                                        <div className="inline-flex items-center gap-1 flex-wrap justify-end">
                                            <button
                                                type="button"
                                                onClick={() => setApplyAllDayForEmp(prev => !prev)}
                                                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                                    applyAllDayForEmp
                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                        : 'bg-white text-slate-600 border-slate-300'
                                                }`}
                                                title="Áp dụng cho tất cả ca làm việc hôm nay của NV này"
                                            >
                                                {applyAllDayForEmp ? 'Cả ngày ✓' : '1 ca'}
                                            </button>
                                            <button
                                                type="button"
                                                disabled={savingEmpId === worker.employee_id}
                                                onClick={() => handleAssignRole(worker, 'KHO')}
                                                className="px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-[10px] font-bold"
                                            >
                                                Kho
                                            </button>
                                            <button
                                                type="button"
                                                disabled={savingEmpId === worker.employee_id}
                                                onClick={() => handleAssignRole(worker, 'THU_NGAN')}
                                                className="px-1.5 py-0.5 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 text-[10px] font-bold"
                                            >
                                                TN
                                            </button>
                                            <button
                                                type="button"
                                                disabled={savingEmpId === worker.employee_id}
                                                onClick={() => handleAssignRole(worker, 'ROADSHOW')}
                                                className="px-1.5 py-0.5 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-300 text-[10px] font-bold"
                                                title="Roadshow (RS)"
                                            >
                                                RS
                                            </button>
                                            <input
                                                type="text"
                                                value={customKhacNote}
                                                onChange={e => setCustomKhacNote(e.target.value)}
                                                placeholder="Tên Khác..."
                                                className="w-20 px-1.5 py-0.5 rounded border border-violet-300 bg-white text-[10px] font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-violet-400"
                                            />
                                            <button
                                                type="button"
                                                disabled={savingEmpId === worker.employee_id}
                                                onClick={() => handleAssignRole(worker, 'KHAC')}
                                                className="px-1.5 py-0.5 rounded bg-violet-100 hover:bg-violet-200 text-violet-900 border border-violet-300 text-[10px] font-bold"
                                            >
                                                Khác
                                            </button>
                                            {admin && (
                                                <button
                                                    type="button"
                                                    disabled={savingEmpId === worker.employee_id}
                                                    onClick={() => handleAssignRole(worker, null)}
                                                    className="px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-200 text-[10px] font-bold"
                                                    title="Gỡ hành chính"
                                                >
                                                    Gỡ
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => setEditingEmpId(null)}
                                                aria-label="Đóng"
                                                className="p-0.5 text-slate-400 hover:text-slate-700"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            {roleMeta && admin && (
                                                <span
                                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[10px] font-bold ${roleMeta.badgeClass}`}
                                                >
                                                    {admin.admin_role === 'KHO' ? (
                                                        <Package className="w-3 h-3" aria-hidden="true" />
                                                    ) : admin.admin_role === 'THU_NGAN' ? (
                                                        <Wallet className="w-3 h-3" aria-hidden="true" />
                                                    ) : admin.admin_role === 'ROADSHOW' ? (
                                                        <Megaphone className="w-3 h-3" aria-hidden="true" />
                                                    ) : (
                                                        <Briefcase className="w-3 h-3" aria-hidden="true" />
                                                    )}
                                                    <span>{getAdminRoleDisplay(admin.admin_role, admin.note, true)}</span>
                                                </span>
                                            )}
                                            <span className="font-mono font-bold text-[11px] text-slate-700 tabular-nums px-1">
                                                {worker.hours}h
                                            </span>
                                            {canManage && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCustomKhacNote(admin?.admin_role === 'KHAC' ? (admin.note || '') : '');
                                                        setEditingEmpId(worker.employee_id);
                                                    }}
                                                    className="px-1.5 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-[10px] font-semibold text-slate-600"
                                                    title="Gắn/đổi công việc hành chính"
                                                >
                                                    {admin ? 'Sửa' : '+HC'}
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Bàn giao sang ca kế tiếp */}
            {handoverInfo && shiftWorkers.length > 0 && (
                <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                        <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        <span>
                            Chuyển giao {handoverInfo.nextShiftDef.label} ({handoverInfo.nextShiftDef.timeRange}):{' '}
                            <strong className="text-slate-900">{handoverInfo.nextTotal} NV</strong>
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {handoverInfo.leaving.length > 0 && (
                            <span className="text-rose-700">
                                Ra ca: {handoverInfo.leaving.map(w => getShortenedEmployeeName(w.employee_name)).join(', ')}
                            </span>
                        )}
                        {handoverInfo.incoming.length > 0 && (
                            <span className="text-emerald-700">
                                Vào ca mới: {handoverInfo.incoming.map(w => getShortenedEmployeeName(w.employee_name)).join(', ')}
                            </span>
                        )}
                        {handoverInfo.leaving.length === 0 && handoverInfo.incoming.length === 0 && (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                                <Check className="w-3 h-3" aria-hidden="true" /> Giữ nguyên đội hình sang ca sau
                            </span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
