import { useState, useMemo } from 'react';
import { X, Package, Wallet, Briefcase, Megaphone, Trash2, Check, Loader2, Clock, AlertTriangle } from 'lucide-react';
import { cleanEmployeeName, getShortenedEmployeeName } from '../../../core/lib/formatters';
import {
    SHIFT_DEFINITIONS,
    ADMIN_ROLE_META,
    getAdminRoleDisplay,
    saveEmployeeDayShifts,
    type WorkScheduleEntry,
    type ShiftAdminAssignment,
    type ShiftNumber,
    type AdminTaskRole,
    type DayShiftEditItem
} from '../services/workScheduleService';

interface EmployeeDayEditorModalProps {
    isOpen: boolean;
    onClose: () => void;
    storeName: string;
    weekStartDate: string;
    workDate: string;
    employee: { employee_id: string; employee_name: string; department: string };
    daySchedules: WorkScheduleEntry[];
    dayAdmins: ShiftAdminAssignment[];
    updatedBy?: string;
    onSaved: () => void;
}

export default function EmployeeDayEditorModal({
    isOpen,
    onClose,
    storeName,
    weekStartDate,
    workDate,
    employee,
    daySchedules,
    dayAdmins,
    updatedBy,
    onSaved
}: EmployeeDayEditorModalProps) {
    const [items, setItems] = useState<DayShiftEditItem[]>(() => {
        return SHIFT_DEFINITIONS.map(def => {
            const foundSched = daySchedules.find(s => s.shift_number === def.shiftNumber);
            const foundAdmins = dayAdmins.filter(a => a.shift_number === def.shiftNumber);
            const khacAdmin = foundAdmins.find(a => a.admin_role === 'KHAC');
            return {
                shiftNumber: def.shiftNumber,
                isWorking: Boolean(foundSched),
                hours: foundSched ? Number(foundSched.hours) : def.defaultHours,
                adminRoles: Array.from(new Set(foundAdmins.map(a => a.admin_role))),
                adminNote: khacAdmin?.note || ''
            };
        });
    });

    const [customKhacName, setCustomKhacName] = useState<string>(() => {
        const existingKhac = dayAdmins.find(a => a.admin_role === 'KHAC' && a.note?.trim());
        return existingKhac?.note?.trim() || '';
    });

    // Cho phép tick cả ca nghỉ (vd: Ca 1 nghỉ nhưng tham gia Roadshow)
    const [hcTargetShifts, setHcTargetShifts] = useState<ShiftNumber[]>(() => {
        const activeOrAssigned = new Set<ShiftNumber>([
            ...daySchedules.map(s => s.shift_number),
            ...dayAdmins.map(a => a.shift_number)
        ]);
        return Array.from(activeOrAssigned).sort();
    });
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const totalHours = useMemo(
        () => items.reduce((sum, it) => sum + (it.isWorking ? Number(it.hours || 0) : 0), 0),
        [items]
    );

    if (!isOpen) return null;

    const toggleWorking = (shiftNumber: ShiftNumber) => {
        setItems(prev =>
            prev.map(it => {
                if (it.shiftNumber !== shiftNumber) return it;
                const nextWorking = !it.isWorking;
                const def = SHIFT_DEFINITIONS.find(d => d.shiftNumber === shiftNumber);
                return {
                    ...it,
                    isWorking: nextWorking,
                    hours: nextWorking ? (it.hours > 0 ? it.hours : def?.defaultHours || 3) : it.hours
                };
            })
        );
        setHcTargetShifts(prev =>
            prev.includes(shiftNumber) ? prev : [...prev, shiftNumber].sort()
        );
    };

    const updateHours = (shiftNumber: ShiftNumber, nextHours: number) => {
        const clamped = Math.max(0.5, Math.min(8, Number.isNaN(nextHours) ? 0.5 : nextHours));
        setItems(prev =>
            prev.map(it => (it.shiftNumber === shiftNumber ? { ...it, isWorking: true, hours: clamped } : it))
        );
    };

    const toggleHcTarget = (shiftNumber: ShiftNumber) => {
        setHcTargetShifts(prev =>
            prev.includes(shiftNumber) ? prev.filter(s => s !== shiftNumber) : [...prev, shiftNumber].sort()
        );
    };

    const applyHcToTargets = (role: AdminTaskRole | null, scope: 'all_working' | 'ticked') => {
        setItems(prev =>
            prev.map(it => {
                const targeted = scope === 'all_working' ? it.isWorking : hcTargetShifts.includes(it.shiftNumber);
                if (!targeted) return it;
                if (role === null) {
                    return { ...it, adminRoles: [], adminNote: '' };
                }
                const nextRoles = it.adminRoles.includes(role)
                    ? it.adminRoles
                    : [...it.adminRoles, role];
                return {
                    ...it,
                    adminRoles: nextRoles,
                    adminNote: role === 'KHAC' ? customKhacName.trim() : it.adminNote
                };
            })
        );
    };

    const removeSingleRoleFromShift = (shiftNumber: ShiftNumber, role: AdminTaskRole) => {
        setItems(prev =>
            prev.map(it =>
                it.shiftNumber === shiftNumber
                    ? {
                        ...it,
                        adminRoles: it.adminRoles.filter(r => r !== role),
                        adminNote: role === 'KHAC' ? '' : it.adminNote
                    }
                    : it
            )
        );
    };

    const handleCustomKhacChange = (val: string) => {
        setCustomKhacName(val);
        setItems(prev =>
            prev.map(it => (it.adminRoles.includes('KHAC') ? { ...it, adminNote: val.trim() } : it))
        );
    };

    const handleSave = async () => {
        if (isSaving) return;
        setIsSaving(true);
        setErrorMsg(null);
        try {
            const res = await saveEmployeeDayShifts({
                storeName,
                weekStartDate,
                workDate,
                employeeId: employee.employee_id,
                employeeName: employee.employee_name,
                department: employee.department,
                shifts: items,
                updatedBy
            });
            if (!res.success) {
                setErrorMsg(
                    !res.tableReady
                        ? 'Chưa tạo bảng lịch làm việc / hành chính trên Supabase.'
                        : (res.error || 'Không thể lưu thay đổi ca làm việc lên Supabase.')
                );
                return;
            }
            onSaved();
            onClose();
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-2 sm:p-3"
            onClick={() => !isSaving && onClose()}
        >
            <div
                className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-start justify-between gap-2">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                {employee.employee_id}
                            </span>
                            <h3
                                className="text-sm sm:text-base font-bold text-slate-900"
                                title={cleanEmployeeName(employee.employee_name)}
                            >
                                {getShortenedEmployeeName(employee.employee_name)}
                            </h3>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Ngày {workDate.split('-').reverse().join('/')} • {employee.department}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-3.5 sm:p-4 space-y-3 overflow-y-auto flex-1 text-xs">
                    {/* Thanh gán/gỡ Hành chính nhanh */}
                    <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-bold text-amber-950">Gán / Gỡ Hành chính nhanh</span>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() =>
                                        setHcTargetShifts(items.filter(i => i.isWorking).map(i => i.shiftNumber))
                                    }
                                    className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[10.5px] font-semibold text-amber-900 hover:bg-amber-100"
                                >
                                    Tick tất cả ca làm
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setHcTargetShifts([])}
                                    className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-600 hover:bg-slate-100"
                                >
                                    Bỏ tick
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('KHO', 'ticked')}
                                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold"
                            >
                                <Package className="w-3.5 h-3.5" /> Kho
                            </button>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('THU_NGAN', 'ticked')}
                                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-950 border border-emerald-300 font-bold"
                            >
                                <Wallet className="w-3.5 h-3.5" /> Thu ngân
                            </button>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('ROADSHOW', 'ticked')}
                                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-950 border border-sky-300 font-bold"
                            >
                                <Megaphone className="w-3.5 h-3.5" /> RS
                            </button>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('KHAC', 'ticked')}
                                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-violet-100 hover:bg-violet-200 text-violet-950 border border-violet-300 font-bold"
                            >
                                <Briefcase className="w-3.5 h-3.5" /> Khác
                            </button>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets(null, 'ticked')}
                                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Gỡ HC
                            </button>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <input
                                type="text"
                                value={customKhacName}
                                onChange={e => handleCustomKhacChange(e.target.value)}
                                placeholder='Tên gọi ca HC "Khác" (VD: Kiểm kê, Trực sảnh...)'
                                className="flex-1 rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10.5px] text-amber-900">
                            <span>Hoặc gắn cả ngày:</span>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('KHO', 'all_working')}
                                className="underline font-bold hover:text-amber-950"
                            >
                                Toàn bộ Kho
                            </button>
                            <span>•</span>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('THU_NGAN', 'all_working')}
                                className="underline font-bold text-emerald-800 hover:text-emerald-950"
                            >
                                Toàn bộ Thu ngân
                            </button>
                            <span>•</span>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets('ROADSHOW', 'all_working')}
                                className="underline font-bold text-sky-800 hover:text-sky-950"
                            >
                                Toàn bộ RS
                            </button>
                            <span>•</span>
                            <button
                                type="button"
                                onClick={() => applyHcToTargets(null, 'all_working')}
                                className="underline font-bold text-rose-700 hover:text-rose-900"
                            >
                                Gỡ hết HC
                            </button>
                        </div>
                    </div>

                    {/* Danh sách 6 ca: Bật/tắt ca, chỉnh giờ công, tick gán nhiều vai trò (kể cả ca nghỉ) */}
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
                        {SHIFT_DEFINITIONS.map(def => {
                            const item = items.find(i => i.shiftNumber === def.shiftNumber)!;
                            const isTickedForHc = hcTargetShifts.includes(def.shiftNumber);
                            const isPartial = item.isWorking && item.hours !== def.defaultHours;

                            return (
                                <div
                                    key={def.shiftNumber}
                                    className={`px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                                        item.isWorking ? 'bg-white' : 'bg-slate-50/70'
                                    }`}
                                >
                                    {/* Bên trái: Tick HC/RS (cho phép cả ca nghỉ) + Toggle Ca */}
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={isTickedForHc}
                                            onChange={() => toggleHcTarget(def.shiftNumber)}
                                            title="Chọn ca này để gán/gỡ Hành chính hoặc Roadshow (kể cả ca nghỉ)"
                                            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => toggleWorking(def.shiftNumber)}
                                            className={`px-2.5 py-1 rounded-lg font-bold border text-left transition-colors ${
                                                item.isWorking
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-slate-500 border-slate-300 hover:bg-slate-100'
                                            }`}
                                        >
                                            {def.label}{' '}
                                            <span className={`font-normal text-[10px] ${item.isWorking ? 'text-blue-100' : 'text-slate-400'}`}>
                                                ({def.timeRange.replace(' - ', '-')})
                                            </span>
                                        </button>
                                    </div>

                                    {/* Bên phải: Các badge vai trò (bấm × để gỡ từng cái) + Chỉnh giờ công */}
                                    <div className="flex items-center gap-1.5 ml-auto flex-wrap justify-end">
                                        {item.adminRoles.map(role => {
                                            const meta = ADMIN_ROLE_META[role];
                                            return (
                                                <button
                                                    key={role}
                                                    type="button"
                                                    onClick={() => removeSingleRoleFromShift(def.shiftNumber, role)}
                                                    title={`Bấm để gỡ ${getAdminRoleDisplay(role, item.adminNote, false)}`}
                                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold hover:opacity-80 ${meta.badgeClass}`}
                                                >
                                                    <span>{getAdminRoleDisplay(role, item.adminNote, true)}</span>
                                                    <span aria-hidden="true">×</span>
                                                </button>
                                            );
                                        })}

                                        {item.isWorking ? (
                                            <div className="inline-flex items-center gap-1">
                                                <div className="inline-flex items-center rounded-lg border border-slate-300 bg-slate-50 overflow-hidden">
                                                    <button
                                                        type="button"
                                                        onClick={() => updateHours(def.shiftNumber, item.hours - 0.5)}
                                                        className="px-2 py-1 hover:bg-slate-200 font-bold text-slate-700"
                                                        title="Giảm 0.5 giờ"
                                                    >
                                                        -
                                                    </button>
                                                    <input
                                                        type="number"
                                                        step="0.5"
                                                        min="0.5"
                                                        max="8"
                                                        value={item.hours}
                                                        onChange={e => updateHours(def.shiftNumber, Number(e.target.value))}
                                                        aria-label={`Số giờ công ${def.label}`}
                                                        className={`w-11 text-center font-mono font-bold text-xs py-1 bg-white focus:outline-none tabular-nums ${
                                                            isPartial ? 'text-amber-700' : 'text-slate-900'
                                                        }`}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => updateHours(def.shiftNumber, item.hours + 0.5)}
                                                        className="px-2 py-1 hover:bg-slate-200 font-bold text-slate-700"
                                                        title="Tăng 0.5 giờ"
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                                <span className="text-[11px] font-semibold text-slate-500">h</span>
                                            </div>
                                        ) : (
                                            <span className="text-[11px] text-slate-400">Nghỉ ca</span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {errorMsg && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                            <span>{errorMsg}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <Clock className="w-4 h-4 text-blue-600" aria-hidden="true" />
                        <span>
                            Tổng giờ ngày: <strong className="text-blue-700 tabular-nums">{totalHours}h</strong>
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={onClose}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={handleSave}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold"
                        >
                            {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Lưu thay đổi</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
