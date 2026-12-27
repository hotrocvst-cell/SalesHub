import { useState, useMemo } from 'react';
import { X, Package, Wallet, Briefcase, Megaphone, Trash2, Check, Loader2, ShieldAlert, AlertTriangle } from 'lucide-react';
import { getShortenedEmployeeName, cleanEmployeeName } from '../../../core/lib/formatters';
import {
    SHIFT_DEFINITIONS,
    buildAdminAssignmentId,
    saveBatchShiftAdminAssignments,
    type WorkScheduleEntry,
    type ShiftAdminAssignment,
    type ShiftNumber,
    type AdminTaskRole
} from '../services/workScheduleService';

interface QuickAdminAssignModalProps {
    isOpen: boolean;
    onClose: () => void;
    storeName: string;
    defaultDay: string;
    weekDays: { date: string; dayLabel: string; shortDate: string }[];
    employees: { employee_id: string; employee_name: string; department: string }[];
    schedules: WorkScheduleEntry[];
    updatedBy?: string;
    onSaved: () => void;
}

export default function QuickAdminAssignModal({
    isOpen,
    onClose,
    storeName,
    defaultDay,
    weekDays,
    employees,
    schedules,
    updatedBy,
    onSaved
}: QuickAdminAssignModalProps) {
    const [selectedDays, setSelectedDays] = useState<string[]>([defaultDay]);
    const [selectedShifts, setSelectedShifts] = useState<ShiftNumber[]>([1, 2, 3, 4, 5, 6]);
    const [selectedRole, setSelectedRole] = useState<AdminTaskRole | 'REMOVE'>('KHO');
    const [customRoleName, setCustomRoleName] = useState<string>('');
    const [selectedEmpIds, setSelectedEmpIds] = useState<string[]>([]);
    const [onlyScheduledShifts, setOnlyScheduledShifts] = useState<boolean>(true);
    const [empSearch, setEmpSearch] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Tập hợp các ca nhân viên có lịch làm việc: `${work_date}__${shift_number}__${employee_id}`
    const workingKeySet = useMemo(() => {
        const set = new Set<string>();
        schedules.forEach(s => {
            set.add(`${s.work_date}__${s.shift_number}__${s.employee_id}`);
        });
        return set;
    }, [schedules]);

    const filteredEmployees = useMemo(() => {
        const q = empSearch.trim().toLowerCase();
        if (!q) return employees;
        return employees.filter(
            e => e.employee_id.toLowerCase().includes(q) || e.employee_name.toLowerCase().includes(q)
        );
    }, [employees, empSearch]);

    const maxIdLength = useMemo(() => {
        if (employees.length === 0) return 6;
        return Math.max(6, ...employees.map(e => String(e.employee_id || '').trim().length));
    }, [employees]);

    // Tính trước danh sách bản ghi sẽ áp dụng
    const plannedTargets = useMemo(() => {
        const targets: { workDate: string; shiftNumber: ShiftNumber; empId: string; empName: string }[] = [];
        const empMap = new Map(employees.map(e => [e.employee_id, e.employee_name]));

        for (const workDate of selectedDays) {
            for (const shiftNumber of selectedShifts) {
                for (const empId of selectedEmpIds) {
                    if (onlyScheduledShifts && !workingKeySet.has(`${workDate}__${shiftNumber}__${empId}`)) {
                        continue;
                    }
                    targets.push({
                        workDate,
                        shiftNumber,
                        empId,
                        empName: empMap.get(empId) || ''
                    });
                }
            }
        }
        return targets;
    }, [selectedDays, selectedShifts, selectedEmpIds, onlyScheduledShifts, workingKeySet, employees]);

    if (!isOpen) return null;

    const toggleDay = (date: string) => {
        setSelectedDays(prev => (prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date]));
    };

    const toggleShift = (shiftNum: ShiftNumber) => {
        setSelectedShifts(prev =>
            prev.includes(shiftNum) ? prev.filter(s => s !== shiftNum) : [...prev, shiftNum].sort()
        );
    };

    const toggleEmp = (empId: string) => {
        setSelectedEmpIds(prev => (prev.includes(empId) ? prev.filter(id => id !== empId) : [...prev, empId]));
    };

    const handleApply = async () => {
        if (plannedTargets.length === 0 || isSaving) return;
        setIsSaving(true);
        setErrorMsg(null);
        try {
            let res: { success: boolean; tableReady: boolean; error?: string };
            if (selectedRole === 'REMOVE') {
                const deletes = plannedTargets.map(t => ({
                    store_name: storeName,
                    work_date: t.workDate,
                    shift_number: t.shiftNumber,
                    employee_id: t.empId
                }));
                res = await saveBatchShiftAdminAssignments([], deletes);
            } else {
                const nowIso = new Date().toISOString();
                const upserts: ShiftAdminAssignment[] = plannedTargets.map(t => ({
                    id: buildAdminAssignmentId(storeName, t.workDate, t.empId, t.shiftNumber, selectedRole),
                    store_name: storeName,
                    work_date: t.workDate,
                    shift_number: t.shiftNumber,
                    employee_id: t.empId,
                    employee_name: t.empName,
                    admin_role: selectedRole,
                    note: selectedRole === 'KHAC' ? (customRoleName.trim() || undefined) : undefined,
                    updated_by: updatedBy,
                    updated_at: nowIso
                }));
                res = await saveBatchShiftAdminAssignments(upserts, []);
            }
            if (!res.success) {
                setErrorMsg(
                    !res.tableReady
                        ? 'Chưa tạo bảng shift_admin_assignments trên Supabase.'
                        : (res.error || 'Không thể lưu phân công hành chính lên Supabase.')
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <div className="flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-amber-600" aria-hidden="true" />
                        <div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                Cấu Hình Nhanh Ca Hành Chính
                            </h3>
                            <p className="text-[11px] text-slate-500">
                                Chọn ngày, chọn nhiều ca và chọn nhân viên để gắn 1 lần
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
                    {/* 1. Chọn Ngày */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">1. Ngày áp dụng</span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedDays([defaultDay])}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                                >
                                    Ngày đang xem
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedDays(weekDays.map(d => d.date))}
                                    className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-[11px] font-semibold text-blue-700"
                                >
                                    Cả tuần (T2–CN)
                                </button>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {weekDays.map(d => {
                                const active = selectedDays.includes(d.date);
                                return (
                                    <button
                                        key={d.date}
                                        type="button"
                                        onClick={() => toggleDay(d.date)}
                                        className={`px-2.5 py-1 rounded-lg font-bold border transition-colors ${
                                            active
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        {d.dayLabel} ({d.shortDate})
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. Chọn Ca */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold text-slate-800">2. Chọn các ca áp dụng</span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedShifts([1, 2, 3, 4, 5, 6])}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                                >
                                    Tất cả 6 ca
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedShifts([1, 2, 3])}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                                >
                                    Sáng (C1–C3)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedShifts([4, 5, 6])}
                                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700"
                                >
                                    Chiều/Tối (C4–C6)
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                            {SHIFT_DEFINITIONS.map(s => {
                                const active = selectedShifts.includes(s.shiftNumber);
                                return (
                                    <button
                                        key={s.shiftNumber}
                                        type="button"
                                        onClick={() => toggleShift(s.shiftNumber)}
                                        className={`px-2 py-1.5 rounded-lg border text-center transition-colors ${
                                            active
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                        }`}
                                    >
                                        <div className="font-bold">{s.label}</div>
                                        <div className={`text-[9.5px] ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                                            {s.timeRange.replace(' - ', '-')}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 3. Chọn Nhiệm vụ Hành chính */}
                    <div className="space-y-1.5">
                        <span className="font-bold text-slate-800 block">3. Nhiệm vụ Hành chính</span>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedRole('KHO')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                                    selectedRole === 'KHO'
                                        ? 'bg-amber-100 text-amber-950 border-amber-400 ring-2 ring-amber-300'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50'
                                }`}
                            >
                                <Package className="w-4 h-4 text-amber-700" /> Kho
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedRole('THU_NGAN')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                                    selectedRole === 'THU_NGAN'
                                        ? 'bg-emerald-100 text-emerald-950 border-emerald-400 ring-2 ring-emerald-300'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                                }`}
                            >
                                <Wallet className="w-4 h-4 text-emerald-700" /> Thu ngân
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedRole('ROADSHOW')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                                    selectedRole === 'ROADSHOW'
                                        ? 'bg-sky-100 text-sky-950 border-sky-400 ring-2 ring-sky-300'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-sky-50'
                                }`}
                            >
                                <Megaphone className="w-4 h-4 text-sky-700" /> RS
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedRole('KHAC')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                                    selectedRole === 'KHAC'
                                        ? 'bg-violet-100 text-violet-950 border-violet-400 ring-2 ring-violet-300'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-violet-50'
                                }`}
                            >
                                <Briefcase className="w-4 h-4 text-violet-700" /> Khác
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedRole('REMOVE')}
                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border font-bold transition-colors ${
                                    selectedRole === 'REMOVE'
                                        ? 'bg-rose-100 text-rose-900 border-rose-400 ring-2 ring-rose-300'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-rose-50'
                                }`}
                            >
                                <Trash2 className="w-4 h-4 text-rose-600" /> Gỡ HC
                            </button>
                        </div>
                        {selectedRole === 'KHAC' && (
                            <div className="pt-1">
                                <input
                                    type="text"
                                    value={customRoleName}
                                    onChange={e => setCustomRoleName(e.target.value)}
                                    placeholder='Nhập tên gọi ca HC "Khác" (VD: Kiểm kê, Trực sảnh, Hỗ trợ...)'
                                    className="w-full rounded-xl border border-violet-300 bg-violet-50/40 px-3 py-1.5 text-xs font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
                                />
                            </div>
                        )}
                    </div>

                    {/* 4. Chọn Nhân viên */}
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-800">
                                4. Chọn nhân viên ({selectedEmpIds.length} đã chọn)
                            </span>
                            <input
                                type="text"
                                value={empSearch}
                                onChange={e => setEmpSearch(e.target.value)}
                                placeholder="Tìm nhanh tên / mã NV..."
                                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs w-44 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                            {filteredEmployees.length === 0 ? (
                                <div className="p-4 text-center text-slate-400">Không có nhân viên phù hợp.</div>
                            ) : (
                                filteredEmployees.map(emp => {
                                    const checked = selectedEmpIds.includes(emp.employee_id);
                                    return (
                                        <button
                                            key={emp.employee_id}
                                            type="button"
                                            onClick={() => toggleEmp(emp.employee_id)}
                                            className={`w-full flex items-center justify-between px-3 py-2 text-left transition-colors ${
                                                checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center shrink-0"
                                                    style={{
                                                        minWidth: `${maxIdLength + 2.2}ch`,
                                                        width: `${maxIdLength + 2.2}ch`
                                                    }}
                                                >
                                                    {emp.employee_id}
                                                </span>
                                                <span
                                                    className="font-semibold text-slate-800 truncate"
                                                    title={cleanEmployeeName(emp.employee_name)}
                                                >
                                                    {getShortenedEmployeeName(emp.employee_name)}
                                                </span>
                                                <span className="text-[10px] text-slate-400 truncate hidden sm:inline">
                                                    {emp.department}
                                                </span>
                                            </div>
                                            <span
                                                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                                    checked
                                                        ? 'bg-blue-600 border-blue-600 text-white'
                                                        : 'bg-white border-slate-300'
                                                }`}
                                            >
                                                {checked && <Check className="w-3.5 h-3.5" />}
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={onlyScheduledShifts}
                                onChange={e => setOnlyScheduledShifts(e.target.checked)}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Chỉ gắn vào các ca có lịch làm việc (bỏ tick để note RS/HC cho cả ca nghỉ như Ca 1)</span>
                        </label>
                    </div>
                    {errorMsg && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                            <span>{errorMsg}</span>
                        </div>
                    )}
                </div>

                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600">
                        Dự kiến cập nhật: <strong className="text-blue-700 tabular-nums">{plannedTargets.length}</strong> lượt ca
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            disabled={plannedTargets.length === 0 || isSaving}
                            onClick={handleApply}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                        >
                            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                            <span>Áp Dụng Ngay</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
