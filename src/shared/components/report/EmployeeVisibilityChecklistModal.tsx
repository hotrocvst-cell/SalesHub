import React, { useState, useMemo, useEffect } from 'react';
import {
    X,
    Users,
    Search,
    CheckCircle2,
    Database,
    Code,
    Copy,
    Check,
    RotateCcw,
    AlertTriangle,
    ArrowLeftRight,
    Handshake,
    Save
} from 'lucide-react';
import {
    EMPLOYEE_STORE_ASSIGNMENTS_SQL,
    saveEmployeeStoreAssignmentsBatch,
    type EmployeeAssignmentType,
    type StoreAssignmentCandidate
} from '../../../core/lib/employeeStoreAssignmentService';
import { cleanEmployeeName, getShortenedEmployeeName, getShortStoreName } from '../../../core/lib/formatters';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    storeName: string;
    month: number;
    year: number;
    candidates: StoreAssignmentCandidate[];
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    canManage: boolean;
    isAdmin: boolean;
    updatedBy?: string;
    onSaved: () => void | Promise<void>;
}

interface DraftItem {
    is_visible: boolean;
    assignment_type: EmployeeAssignmentType;
}

export default function EmployeeVisibilityChecklistModal({
    isOpen,
    onClose,
    storeName,
    month,
    year,
    candidates,
    tableReady,
    storageType,
    canManage,
    isAdmin,
    updatedBy,
    onSaved
}: Props) {
    const [searchQuery, setSearchQuery] = useState('');
    const [draftMap, setDraftMap] = useState<Record<string, DraftItem>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'warn' | 'error'; text: string } | null>(null);
    const [showSqlModal, setShowSqlModal] = useState(false);
    const [copiedSql, setCopiedSql] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const init: Record<string, DraftItem> = {};
        candidates.forEach(c => {
            init[c.employee_id] = {
                is_visible: c.is_visible,
                assignment_type: c.assignment_type
            };
        });
        setDraftMap(init);
        setSaveMessage(null);
        setSearchQuery('');
    }, [isOpen, candidates]);

    const maxIdLength = useMemo(() => {
        if (!candidates || candidates.length === 0) return 6;
        return Math.max(6, ...candidates.map(c => String(c.employee_id || '').trim().length));
    }, [candidates]);

    const filteredCandidates = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return candidates;
        return candidates.filter(
            c =>
                c.employee_id.toLowerCase().includes(q) ||
                c.full_name.toLowerCase().includes(q) ||
                c.current_store_name.toLowerCase().includes(q)
        );
    }, [candidates, searchQuery]);

    const primaryList = useMemo(
        () => filteredCandidates.filter(c => c.is_primary_store),
        [filteredCandidates]
    );
    const externalList = useMemo(
        () => filteredCandidates.filter(c => !c.is_primary_store),
        [filteredCandidates]
    );

    const visibleCount = useMemo(() => {
        return candidates.filter(c => draftMap[c.employee_id]?.is_visible ?? c.is_visible).length;
    }, [candidates, draftMap]);

    if (!isOpen) return null;

    const toggleEmployee = (empId: string) => {
        if (!canManage) return;
        setDraftMap(prev => {
            const current = prev[empId];
            if (!current) return prev;
            return {
                ...prev,
                [empId]: {
                    ...current,
                    is_visible: !current.is_visible
                }
            };
        });
    };

    const setExternalType = (empId: string, nextType: 'TRANSFER' | 'SUPPORT') => {
        if (!canManage) return;
        setDraftMap(prev => {
            const current = prev[empId];
            if (!current) return prev;
            return {
                ...prev,
                [empId]: {
                    ...current,
                    assignment_type: nextType
                }
            };
        });
    };

    const handleSelectAll = (visible: boolean) => {
        if (!canManage) return;
        setDraftMap(prev => {
            const next = { ...prev };
            filteredCandidates.forEach(c => {
                next[c.employee_id] = {
                    assignment_type: next[c.employee_id]?.assignment_type || c.assignment_type,
                    is_visible: visible
                };
            });
            return next;
        });
    };

    const handleResetDefaults = () => {
        if (!canManage) return;
        const reset: Record<string, DraftItem> = {};
        candidates.forEach(c => {
            reset[c.employee_id] = {
                is_visible: c.is_primary_store ? !c.is_inactive : c.has_session_data,
                assignment_type: c.is_primary_store ? 'PRIMARY' : 'TRANSFER'
            };
        });
        setDraftMap(reset);
        setSaveMessage({ type: 'success', text: 'Đã đặt lại theo mặc định (bấm Lưu để áp dụng).' });
    };

    const handleSave = async () => {
        if (!canManage) return;
        setIsSaving(true);
        setSaveMessage(null);
        try {
            const items = candidates.map(c => {
                const draft = draftMap[c.employee_id];
                return {
                    employee_id: c.employee_id,
                    assignment_type: c.is_primary_store
                        ? ('PRIMARY' as const)
                        : draft?.assignment_type === 'SUPPORT'
                            ? ('SUPPORT' as const)
                            : ('TRANSFER' as const),
                    is_visible: draft ? draft.is_visible : c.is_visible
                };
            });

            const res = await saveEmployeeStoreAssignmentsBatch({
                storeName,
                month,
                year,
                items,
                updatedBy
            });

            if (res.success) {
                setSaveMessage({ type: 'success', text: 'Đã lưu danh sách NV hiển thị lên Supabase Cloud!' });
                await onSaved();
                setTimeout(() => onClose(), 550);
            } else {
                setSaveMessage({
                    type: 'warn',
                    text: res.error || 'Chưa đồng bộ được Cloud — đã lưu tạm trên máy.'
                });
                await onSaved();
            }
        } catch (err: any) {
            setSaveMessage({ type: 'error', text: err?.message || 'Lỗi khi lưu danh sách.' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleCopySql = async () => {
        try {
            await navigator.clipboard.writeText(EMPLOYEE_STORE_ASSIGNMENTS_SQL);
            setCopiedSql(true);
            setTimeout(() => setCopiedSql(false), 2000);
        } catch {
            // ignore
        }
    };

    const renderRow = (c: StoreAssignmentCandidate) => {
        const draft = draftMap[c.employee_id];
        const checked = draft ? draft.is_visible : c.is_visible;
        const type = draft ? draft.assignment_type : c.assignment_type;

        return (
            <div
                key={c.employee_id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition ${
                    checked
                        ? 'bg-white border-blue-200 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 opacity-70'
                }`}
            >
                <label className={`flex items-center gap-2 min-w-0 flex-1 ${canManage ? 'cursor-pointer' : ''}`}>
                    <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canManage}
                        onChange={() => toggleEmployee(c.employee_id)}
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0"
                    />
                    <span
                        style={{
                            minWidth: `${maxIdLength + 2.2}ch`,
                            width: `${maxIdLength + 2.2}ch`
                        }}
                        className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                    >
                        {c.employee_id}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                                className="font-extrabold text-xs text-slate-900 truncate"
                                title={`Mã NV: ${c.employee_id} - ${cleanEmployeeName(c.full_name)}`}
                            >
                                {getShortenedEmployeeName(c.full_name)}
                            </span>
                            {!c.is_primary_store && c.current_store_name && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                                    → {getShortStoreName(c.current_store_name)}
                                </span>
                            )}
                            {c.is_inactive && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                                    Nghỉ
                                </span>
                            )}
                        </div>
                    </div>
                </label>

                <div className="flex items-center gap-1.5 shrink-0">
                    {!c.is_primary_store && canManage && (
                        <button
                            type="button"
                            onClick={() => setExternalType(c.employee_id, type === 'SUPPORT' ? 'TRANSFER' : 'SUPPORT')}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border transition cursor-pointer ${
                                type === 'SUPPORT'
                                    ? 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100'
                                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                            }`}
                            title="Bấm để đổi nhãn giữa Chuyển ST và Hỗ trợ"
                        >
                            {type === 'SUPPORT' ? (
                                <>
                                    <Handshake className="w-3 h-3" aria-hidden="true" />
                                    <span>Hỗ trợ</span>
                                </>
                            ) : (
                                <>
                                    <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                                    <span>Chuyển ST</span>
                                </>
                            )}
                        </button>
                    )}

                    {!c.is_primary_store && !canManage && (
                        <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold border ${
                                type === 'SUPPORT'
                                    ? 'bg-teal-50 text-teal-800 border-teal-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                        >
                            {type === 'SUPPORT' ? 'Hỗ trợ' : 'Chuyển ST'}
                        </span>
                    )}

                    <span
                        className={`text-[11px] font-mono font-bold text-right tabular-nums min-w-[44px] ${
                            c.session_revenue_qd > 0 ? 'text-blue-700' : 'text-slate-400'
                        }`}
                        title="DTQĐ phát sinh trong phiên của ST này (triệu đồng)"
                    >
                        {c.session_revenue_qd > 0 ? `${Math.round(c.session_revenue_qd)}tr` : '0tr'}
                    </span>
                </div>
            </div>
        );
    };

    return (
        <div
            data-html2canvas-ignore="true"
            data-export-ignore="true"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-0 sm:p-4"
            onClick={onClose}
        >
            <div
                className="w-full sm:max-w-lg max-h-[90vh] bg-slate-50 rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="bg-white px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                                <Users className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <h2 className="text-sm sm:text-base font-black text-slate-900 truncate">
                                Checklist NV hiển thị • {getShortStoreName(storeName)}
                            </h2>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Kỳ T{month}/{year} • Đang chọn <b>{visibleCount}/{candidates.length}</b> nhân sự
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
                    >
                        <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                </div>

                {/* Dải trạng thái Cloud */}
                <div className="px-3 py-2 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-slate-700 font-semibold min-w-0">
                        <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                        {!tableReady ? (
                            <span className="text-amber-800 flex items-center gap-1 truncate">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                Chưa tạo bảng Cloud (đang lưu tạm máy)
                            </span>
                        ) : storageType === 'cloud' ? (
                            <span className="text-emerald-700 flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                Đồng bộ Supabase Cloud
                            </span>
                        ) : (
                            <span className="text-amber-800 flex items-center gap-1 truncate">
                                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                                Đang dùng bản lưu tạm máy
                            </span>
                        )}
                    </div>

                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => setShowSqlModal(v => !v)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 font-bold shrink-0 cursor-pointer"
                        >
                            <Code className="w-3 h-3" aria-hidden="true" />
                            <span>SQL</span>
                        </button>
                    )}
                </div>

                {/* Hộp SQL (chỉ Admin) */}
                {isAdmin && showSqlModal && (
                    <div className="px-3 py-2 bg-slate-900 text-slate-100 border-b border-slate-700 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                            <span>Mã SQL tạo bảng employee_store_assignments</span>
                            <button
                                type="button"
                                onClick={handleCopySql}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                            >
                                {copiedSql ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedSql ? 'Đã copy' : 'Copy SQL'}</span>
                            </button>
                        </div>
                        <pre className="text-[10px] leading-relaxed overflow-x-auto max-h-36 p-2 rounded bg-slate-950/80 text-emerald-300">
                            {EMPLOYEE_STORE_ASSIGNMENTS_SQL}
                        </pre>
                    </div>
                )}

                {/* Thanh tìm kiếm & nút chọn nhanh */}
                <div className="px-3 py-2.5 bg-white border-b border-slate-200 space-y-2">
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Tìm mã NV, tên NV hoặc ST..."
                            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-400 focus:outline-none"
                        />
                    </div>
                    {canManage && (
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => handleSelectAll(true)}
                                    className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold cursor-pointer"
                                >
                                    Chọn tất cả
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSelectAll(false)}
                                    className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold cursor-pointer"
                                >
                                    Bỏ chọn
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={handleResetDefaults}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
                            >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                <span>Mặc định</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Danh sách checklist cuộn dọc */}
                <div className="flex-1 overflow-y-auto p-3 space-y-4">
                    {/* Nhóm 1: Chính thức */}
                    <section className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                            <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-700">
                                Nhân sự chính thức ({primaryList.length})
                            </h3>
                            <span className="text-[10px] font-bold text-blue-700">Có tính xếp hạng</span>
                        </div>
                        {primaryList.length === 0 ? (
                            <p className="text-xs text-slate-400 italic px-2 py-2">Không có nhân sự chính thức phù hợp.</p>
                        ) : (
                            <div className="space-y-1.5">{primaryList.map(renderRow)}</div>
                        )}
                    </section>

                    {/* Nhóm 2: Chuyển ST / Hỗ trợ */}
                    <section className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                            <h3 className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                                Chuyển ST / Hỗ trợ ({externalList.length})
                            </h3>
                            <span className="text-[10px] font-bold text-amber-700">Chỉ tham khảo, không xếp hạng</span>
                        </div>
                        {externalList.length === 0 ? (
                            <p className="text-xs text-slate-400 italic px-2 py-2">
                                Chưa phát hiện nhân sự ngoài danh bạ có số liệu ở ST này trong kỳ.
                            </p>
                        ) : (
                            <div className="space-y-1.5">{externalList.map(renderRow)}</div>
                        )}
                    </section>
                </div>

                {/* Thông báo lưu */}
                {saveMessage && (
                    <div
                        className={`mx-3 mb-2 px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 ${
                            saveMessage.type === 'success'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : saveMessage.type === 'warn'
                                    ? 'bg-amber-50 text-amber-900 border border-amber-200'
                                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                    >
                        {saveMessage.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{saveMessage.text}</span>
                    </div>
                )}

                {/* Footer */}
                <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                        Đóng
                    </button>
                    {canManage && (
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-xs transition disabled:opacity-50 cursor-pointer"
                        >
                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isSaving ? 'Đang lưu...' : 'Lưu hiển thị'}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
