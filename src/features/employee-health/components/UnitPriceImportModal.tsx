import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, History, KeyRound, Loader2, Plus, Save, Sparkles, Store, Trash2, Upload, X } from 'lucide-react';
import { cleanEmployeeName, formatStoreDisplayName, isStoreMatch } from '../../../core/lib/formatters';
import type { EmployeeItem, StoreItem } from '../../../core/lib/storage';
import GeminiApiKeyModal from '../../data-update/components/GeminiApiKeyModal';
import {
    fetchAdminGeminiKeyCloud,
    GeminiQuotaExceededError,
    resolveActiveGeminiKey,
    type ActiveKeyInfo
} from '../../data-update/services/geminiApiKeyService';
import { extractEmployeeUnitPriceImage } from '../../data-update/services/geminiVisionOcrService';
import {
    computeUnitPriceStats,
    saveEmployeeUnitPriceSession,
    type EmployeeUnitPriceRecord,
    type EmployeeUnitPriceSession
} from '../services/employeeUnitPriceService';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    selectableStores: StoreItem[];
    defaultStoreName: string;
    month: number;
    year: number;
    employees: EmployeeItem[];
    existingSessions: EmployeeUnitPriceSession[];
    currentUserName: string;
    onSaved: (session: EmployeeUnitPriceSession, tableReady: boolean, storageType: 'cloud' | 'local') => void;
}

function getYesterdayDdMm(): string {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}`;
}

function resolveStoreOptionValue(rawStoreName: string, selectableStores: StoreItem[]): string {
    if (!selectableStores.length) return rawStoreName || '';
    if (!rawStoreName) return selectableStores[0].name;
    const exact = selectableStores.find(st => st.name === rawStoreName);
    if (exact) return exact.name;
    const matched = selectableStores.find(
        st =>
            isStoreMatch(st.name, rawStoreName, selectableStores) ||
            (st.short_name ? isStoreMatch(st.short_name, rawStoreName, selectableStores) : false)
    );
    return matched ? matched.name : selectableStores[0].name;
}

export default function UnitPriceImportModal({
    isOpen,
    onClose,
    selectableStores,
    defaultStoreName,
    month,
    year,
    employees,
    existingSessions,
    currentUserName,
    onSaved
}: Props) {
    const [targetStore, setTargetStore] = useState<string>(defaultStoreName);
    const [reportDateText, setReportDateText] = useState<string>('');
    const [files, setFiles] = useState<File[]>([]);
    const [rows, setRows] = useState<EmployeeUnitPriceRecord[]>([]);
    const [isExtracting, setIsExtracting] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [isDragging, setIsDragging] = useState(false);
    const [keyInfo, setKeyInfo] = useState<ActiveKeyInfo>(() => resolveActiveGeminiKey());
    const [isKeyModalOpen, setIsKeyModalOpen] = useState(false);
    const wasOpenRef = useRef(false);

    useEffect(() => {
        if (isOpen && !wasOpenRef.current) {
            const initStore = resolveStoreOptionValue(defaultStoreName, selectableStores);
            setTargetStore(initStore);
            setRows([]);
            setReportDateText(getYesterdayDdMm());
            setFiles([]);
            setErrorMsg('');
            void fetchAdminGeminiKeyCloud().then(() => setKeyInfo(resolveActiveGeminiKey()));
        }
        wasOpenRef.current = isOpen;
    }, [isOpen, defaultStoreName, selectableStores]);

    const matchedExistingSession = useMemo(() => {
        if (!targetStore) return undefined;
        return existingSessions.find(
            s => s.store_name === targetStore || isStoreMatch(s.store_name, targetStore, selectableStores)
        );
    }, [existingSessions, targetStore, selectableStores]);

    const handleLoadExistingData = () => {
        if (!matchedExistingSession || matchedExistingSession.records_json.length === 0) return;
        setRows(matchedExistingSession.records_json.map(r => ({ ...r })));
        setReportDateText(matchedExistingSession.report_date || getYesterdayDdMm());
        setErrorMsg('');
    };

    if (!isOpen) return null;

    const appendFiles = (incoming: FileList | File[] | null | undefined) => {
        if (!incoming) return;
        const imageFiles = Array.from(incoming).filter(
            f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name)
        );
        if (imageFiles.length === 0) {
            setErrorMsg('Vui lòng chọn tệp hình ảnh hợp lệ (.png, .jpg, .webp).');
            return;
        }
        setErrorMsg('');
        setFiles(prev => [...prev, ...imageFiles]);
    };

    const handleRunOcr = async () => {
        const activeKey = keyInfo.key;
        if (!activeKey) {
            setIsKeyModalOpen(true);
            return;
        }
        if (files.length === 0) {
            setErrorMsg('Vui lòng chọn ít nhất 1 ảnh Báo cáo Doanh thu hợp nhất Nhân viên.');
            return;
        }

        setIsExtracting(true);
        setErrorMsg('');
        try {
            const results = await Promise.all(
                files.map(file => extractEmployeeUnitPriceImage(activeKey, file, keyInfo.source))
            );
            const mergedMap = new Map<string, EmployeeUnitPriceRecord>();
            let detectedDate = reportDateText;
            let detectedStoreHint = '';

            results.forEach(res => {
                if (res.reportDateText) detectedDate = res.reportDateText;
                if (res.storeHint && !detectedStoreHint) detectedStoreHint = res.storeHint;
                res.rows.forEach(r => {
                    const empId = r.employeeId.trim();
                    if (!empId) return;
                    const existing = mergedMap.get(empId);
                    if (!existing) {
                        mergedMap.set(empId, {
                            employee_id: empId,
                            employee_name: cleanEmployeeName(r.employeeName),
                            phone_qty: r.phoneQty,
                            phone_dtqd: r.phoneDtqd,
                            tablet_qty: r.tabletQty,
                            tablet_dtqd: r.tabletDtqd
                        });
                    } else {
                        // Nếu cùng NV xuất hiện qua 2 ảnh cuộn, ưu tiên giá trị lớn hơn
                        existing.phone_qty = Math.max(existing.phone_qty, r.phoneQty);
                        existing.phone_dtqd = Math.max(existing.phone_dtqd, r.phoneDtqd);
                        existing.tablet_qty = Math.max(existing.tablet_qty, r.tabletQty);
                        existing.tablet_dtqd = Math.max(existing.tablet_dtqd, r.tabletDtqd);
                    }
                });
            });

            if (mergedMap.size === 0) {
                setErrorMsg('Không tìm thấy dữ liệu nhân viên (Smartphone / Máy tính bảng) trong ảnh đã chọn.');
            } else {
                setRows(Array.from(mergedMap.values()));
                if (detectedDate) setReportDateText(detectedDate);
                if (!targetStore && detectedStoreHint) {
                    const matchedStore = selectableStores.find(st =>
                        isStoreMatch(st.name, detectedStoreHint, selectableStores)
                    );
                    if (matchedStore) setTargetStore(matchedStore.name);
                }
            }
        } catch (err: any) {
            if (err instanceof GeminiQuotaExceededError || err?.isQuotaExceeded) {
                setIsKeyModalOpen(true);
                setErrorMsg('API Key đã hết lượt. Vui lòng nhập Gemini API Key cá nhân để tiếp tục.');
            } else {
                setErrorMsg(err?.message || 'Lỗi khi trích xuất dữ liệu từ ảnh.');
            }
        } finally {
            setIsExtracting(false);
        }
    };

    const handleLoadStoreEmployees = () => {
        const storeEmps = employees.filter(
            e =>
                e.is_active !== false &&
                e.status !== 'inactive' &&
                (!targetStore || isStoreMatch(e.store_name, targetStore, selectableStores))
        );
        const existingMap = new Map(rows.map(r => [r.employee_id, r]));
        storeEmps.forEach(emp => {
            const id = String(emp.employee_id || '').trim();
            if (id && !existingMap.has(id)) {
                existingMap.set(id, {
                    employee_id: id,
                    employee_name: cleanEmployeeName(emp.full_name || ''),
                    phone_qty: 0,
                    phone_dtqd: 0,
                    tablet_qty: 0,
                    tablet_dtqd: 0
                });
            }
        });
        setRows(Array.from(existingMap.values()));
    };

    const handleCellChange = (
        idx: number,
        field: keyof EmployeeUnitPriceRecord,
        value: string
    ) => {
        setRows(prev =>
            prev.map((row, i) => {
                if (i !== idx) return row;
                if (field === 'employee_id' || field === 'employee_name') {
                    return { ...row, [field]: value };
                }
                return { ...row, [field]: Math.max(0, parseFloat(value) || 0) };
            })
        );
    };

    const handleSave = async () => {
        if (!targetStore) {
            setErrorMsg('Vui lòng chọn ST trước khi lưu.');
            return;
        }
        setIsSaving(true);
        setErrorMsg('');
        const res = await saveEmployeeUnitPriceSession({
            storeName: targetStore,
            month,
            year,
            reportDate: reportDateText,
            records: rows.filter(r => r.employee_id.trim() !== ''),
            updatedBy: currentUserName
        });
        setIsSaving(false);
        if (!res.success && res.tableReady) {
            setErrorMsg(res.error || 'Không thể lưu dữ liệu lên Cloud.');
            return;
        }
        onSaved(res.record, res.tableReady, res.storageType);
        onClose();
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unit-price-import-title"
            className="!mt-0 fixed inset-0 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 z-50"
        >
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Camera className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h2 id="unit-price-import-title" className="text-sm sm:text-base font-black text-slate-900 truncate">
                                Nạp &amp; Rà Soát Đơn Giá Phone / Tablet (Tháng {month}/{year})
                            </h2>
                            <p className="text-[11px] text-slate-600">
                                Hỗ trợ quét ảnh Báo cáo Doanh thu hợp nhất Nhân viên (DT quy đổi) hoặc nhập trực tiếp
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng hộp thoại"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200 transition cursor-pointer"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                <div className="p-3 sm:p-4 space-y-3 overflow-y-auto flex-1">
                    {/* Chọn ST & Ngày chốt */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <div className="sm:col-span-2">
                            <label htmlFor="up-store-select" className="block text-[11px] font-bold text-slate-700 mb-1">
                                Siêu thị (ST)
                            </label>
                            <div className="flex items-center gap-1.5">
                                <Store className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <select
                                    id="up-store-select"
                                    value={targetStore}
                                    onChange={e => setTargetStore(e.target.value)}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    {selectableStores.map(st => (
                                        <option key={st.id || st.code || st.name} value={st.name}>
                                            {formatStoreDisplayName(st.name)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div>
                            <label htmlFor="up-report-date" className="block text-[11px] font-bold text-slate-700 mb-1">
                                Ngày chốt lũy kế (VD: 05/12)
                            </label>
                            <input
                                id="up-report-date"
                                type="text"
                                value={reportDateText}
                                onChange={e => setReportDateText(e.target.value)}
                                placeholder="VD: 05/12"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    </div>

                    {/* Khối tải ảnh OCR */}
                    <div
                        onDragOver={e => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={e => {
                            e.preventDefault();
                            setIsDragging(false);
                            appendFiles(e.dataTransfer.files);
                        }}
                        onPaste={e => {
                            const pastedFiles = Array.from(e.clipboardData?.items || [])
                                .filter(item => item.kind === 'file' && item.type.startsWith('image/'))
                                .map(item => item.getAsFile())
                                .filter((f): f is File => Boolean(f));
                            if (pastedFiles.length > 0) {
                                e.preventDefault();
                                appendFiles(pastedFiles);
                            }
                        }}
                        className={`rounded-xl p-3 space-y-2.5 border transition-colors ${
                            isDragging
                                ? 'bg-blue-100/80 border-blue-500 border-dashed'
                                : 'bg-blue-50/60 border-blue-200'
                        }`}
                    >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-black text-blue-950 flex items-center gap-1.5">
                                <Upload className="w-4 h-4 text-blue-600" aria-hidden="true" />
                                <span>Chọn, kéo thả hoặc dán (Ctrl+V) ảnh Báo cáo Doanh thu hợp nhất NV</span>
                            </span>
                            <button
                                type="button"
                                onClick={() => setIsKeyModalOpen(true)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-bold text-blue-800 hover:bg-blue-50 cursor-pointer"
                            >
                                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{keyInfo.key ? 'API Key sẵn sàng' : 'Cài API Key'}</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-dashed border-blue-400 hover:bg-blue-50 text-xs font-bold text-blue-800 cursor-pointer">
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{files.length > 0 ? `Đã chọn ${files.length} ảnh (chọn thêm)` : 'Chọn ảnh OCR'}</span>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={e => {
                                        appendFiles(e.target.files);
                                        e.target.value = '';
                                    }}
                                />
                            </label>

                            <button
                                type="button"
                                onClick={handleRunOcr}
                                disabled={isExtracting || files.length === 0}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs cursor-pointer disabled:opacity-50"
                            >
                                {isExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                <span>{isExtracting ? 'Đang bóc tách OCR...' : 'Quét Ảnh OCR'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleLoadStoreEmployees}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Nạp DS nhân viên ST</span>
                            </button>

                            {matchedExistingSession && matchedExistingSession.records_json.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleLoadExistingData}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-xs font-bold text-amber-800 cursor-pointer"
                                >
                                    <History className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Tải dữ liệu đã lưu ({matchedExistingSession.records_json.length} NV)</span>
                                </button>
                            )}

                            {rows.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setRows([])}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Xóa hết dòng ({rows.length})</span>
                                </button>
                            )}
                        </div>

                        {files.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                                {files.map((f, idx) => (
                                    <span
                                        key={`${f.name}-${idx}`}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-[11px] font-medium text-slate-700"
                                    >
                                        <span className="truncate max-w-[160px]">{f.name}</span>
                                        <button
                                            type="button"
                                            onClick={() => setFiles(prev => prev.filter((_, i) => i !== idx))}
                                            aria-label={`Xóa ${f.name}`}
                                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                        >
                                            <X className="w-3 h-3" aria-hidden="true" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    {errorMsg && (
                        <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                            {errorMsg}
                        </div>
                    )}

                    {/* Bảng rà soát & chỉnh sửa */}
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full text-xs border-collapse">
                            <thead className="bg-slate-900 text-white text-[10.5px] uppercase">
                                <tr>
                                    <th className="py-2 px-2 text-left border-r border-slate-700">Mã NV</th>
                                    <th className="py-2 px-2 text-left border-r border-slate-700 min-w-[140px]">Họ tên</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700">SL Phone</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700">DT Phone</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700 bg-blue-900">ĐG Phone</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700">SL Tab</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700">DT Tab</th>
                                    <th className="py-2 px-1.5 text-right border-r border-slate-700 bg-indigo-900">ĐG Tab</th>
                                    <th className="py-2 px-1.5 text-center w-10">Xóa</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 bg-white">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-8 text-center text-slate-500 italic">
                                            Chưa có dữ liệu. Hãy chọn ảnh để Quét OCR hoặc bấm &ldquo;Nạp DS nhân viên ST&rdquo;.
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((row, idx) => {
                                        const stats = computeUnitPriceStats(row);
                                        return (
                                            <tr key={`${row.employee_id}-${idx}`} className="hover:bg-slate-50">
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="text"
                                                        value={row.employee_id}
                                                        onChange={e => handleCellChange(idx, 'employee_id', e.target.value)}
                                                        className="w-20 px-1.5 py-1 rounded border border-slate-300 font-mono font-bold text-slate-900"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="text"
                                                        value={row.employee_name}
                                                        onChange={e => handleCellChange(idx, 'employee_name', e.target.value)}
                                                        className="w-full px-1.5 py-1 rounded border border-slate-300 font-semibold text-slate-900"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={row.phone_qty || ''}
                                                        onChange={e => handleCellChange(idx, 'phone_qty', e.target.value)}
                                                        className="w-14 text-right px-1.5 py-1 rounded border border-slate-300 font-mono font-bold tabular-nums"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min={0}
                                                        value={row.phone_dtqd || ''}
                                                        onChange={e => handleCellChange(idx, 'phone_dtqd', e.target.value)}
                                                        className="w-16 text-right px-1.5 py-1 rounded border border-slate-300 font-mono font-bold tabular-nums"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100 text-right font-mono font-black tabular-nums text-blue-800 bg-blue-50/40">
                                                    {stats.phonePrice > 0 ? stats.phonePrice.toFixed(2) : '—'}
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={row.tablet_qty || ''}
                                                        onChange={e => handleCellChange(idx, 'tablet_qty', e.target.value)}
                                                        className="w-14 text-right px-1.5 py-1 rounded border border-slate-300 font-mono font-bold tabular-nums"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min={0}
                                                        value={row.tablet_dtqd || ''}
                                                        onChange={e => handleCellChange(idx, 'tablet_dtqd', e.target.value)}
                                                        className="w-16 text-right px-1.5 py-1 rounded border border-slate-300 font-mono font-bold tabular-nums"
                                                    />
                                                </td>
                                                <td className="p-1.5 border-r border-slate-100 text-right font-mono font-black tabular-nums text-indigo-800 bg-indigo-50/40">
                                                    {stats.tabletPrice > 0 ? stats.tabletPrice.toFixed(2) : '—'}
                                                </td>
                                                <td className="p-1.5 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setRows(prev => prev.filter((_, i) => i !== idx))}
                                                        aria-label={`Xóa dòng ${row.employee_name}`}
                                                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving || rows.length === 0}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{isSaving ? 'Đang lưu...' : 'Lưu Dữ Liệu Cloud'}</span>
                    </button>
                </div>
            </div>

            <GeminiApiKeyModal
                isOpen={isKeyModalOpen}
                onClose={() => {
                    setIsKeyModalOpen(false);
                    setKeyInfo(resolveActiveGeminiKey());
                }}
            />
        </div>,
        document.body
    );
}
