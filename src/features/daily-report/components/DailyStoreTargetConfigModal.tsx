import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Code, Copy, CopyCheck, Database, Hash, Loader2, Percent, Save, Target, X } from 'lucide-react';
import { formatStoreDisplayName, getTodayDateString } from '../../../core/lib/formatters';
import type { StoreItem } from '../../../core/lib/storage';
import {
    buildDailyTargetId,
    DAILY_STORE_TARGETS_SQL,
    fetchDailyStoreTargets,
    findDailyTargetForStore,
    getPreviousIsoDate,
    saveDailyStoreTargets,
    type DailyStoreTargetRecord,
    type StretchTargetMode
} from '../services/dailyStoreTargetService';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    storeOptions: string[];
    availableStores: StoreItem[];
    isAdmin: boolean;
    currentUserName: string;
    onSaved: (dateStr: string, records: DailyStoreTargetRecord[]) => void;
}

interface RowDraft {
    store_name: string;
    target_dtqd: string;
    stretch_pct: string;
    stretch_mode: StretchTargetMode;
    stretch_target_dtqd: string;
    target_tg_pct: string;
    target_qd_pct: string;
}

export default function DailyStoreTargetConfigModal({
    isOpen,
    onClose,
    storeOptions,
    availableStores,
    isAdmin,
    currentUserName,
    onSaved
}: Props) {
    const [targetDate, setTargetDate] = useState<string>(() => getTodayDateString());
    const [rows, setRows] = useState<RowDraft[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [tableReady, setTableReady] = useState(true);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [showSqlModal, setShowSqlModal] = useState(false);
    const [copiedSql, setCopiedSql] = useState(false);
    const [statusMsg, setStatusMsg] = useState<string>('');

    const loadTargetsForDate = async (dateStr: string) => {
        setLoading(true);
        setStatusMsg('');
        const res = await fetchDailyStoreTargets(dateStr);
        setTableReady(res.tableReady);
        setStorageType(res.storageType);

        const drafts: RowDraft[] = storeOptions.map(stName => {
            const matched = findDailyTargetForStore(res.data, stName, availableStores);
            return {
                store_name: stName,
                target_dtqd: matched && matched.target_dtqd > 0 ? String(matched.target_dtqd) : '',
                stretch_pct: matched ? String(matched.stretch_pct ?? 40) : '40',
                stretch_mode: matched?.stretch_mode === 'fixed' ? 'fixed' : 'pct',
                stretch_target_dtqd: matched && (matched.stretch_target_dtqd || 0) > 0 ? String(matched.stretch_target_dtqd) : '',
                target_tg_pct: matched && matched.target_tg_pct > 0 ? String(matched.target_tg_pct) : '',
                target_qd_pct: matched && matched.target_qd_pct > 0 ? String(matched.target_qd_pct) : ''
            };
        });
        setRows(drafts);
        setLoading(false);
    };

    useEffect(() => {
        if (isOpen) {
            void loadTargetsForDate(targetDate);
        }
    }, [isOpen, targetDate, storeOptions]);

    if (!isOpen) return null;

    const handleCopyFromPreviousDay = async () => {
        const prevDate = getPreviousIsoDate(targetDate);
        setLoading(true);
        const res = await fetchDailyStoreTargets(prevDate);
        if (res.data.length === 0) {
            setStatusMsg(`Chưa có dữ liệu mục tiêu ngày ${prevDate.split('-').reverse().join('/')} để sao chép.`);
            setLoading(false);
            return;
        }
        setRows(prevRows =>
            prevRows.map(row => {
                const matched = findDailyTargetForStore(res.data, row.store_name, availableStores);
                if (!matched) return row;
                return {
                    store_name: row.store_name,
                    target_dtqd: matched.target_dtqd > 0 ? String(matched.target_dtqd) : '',
                    stretch_pct: String(matched.stretch_pct ?? 40),
                    stretch_mode: matched.stretch_mode === 'fixed' ? 'fixed' : 'pct',
                    stretch_target_dtqd: (matched.stretch_target_dtqd || 0) > 0 ? String(matched.stretch_target_dtqd) : '',
                    target_tg_pct: matched.target_tg_pct > 0 ? String(matched.target_tg_pct) : '',
                    target_qd_pct: matched.target_qd_pct > 0 ? String(matched.target_qd_pct) : ''
                };
            })
        );
        setStatusMsg(`✅ Đã sao chép mục tiêu từ ngày ${prevDate.split('-').reverse().join('/')}. Bấm Lưu để áp dụng.`);
        setLoading(false);
    };

    const handleUpdateCell = (idx: number, field: keyof Omit<RowDraft, 'store_name' | 'stretch_mode'>, val: string) => {
        setRows(prev => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
    };

    const computeFixedFallback = (row: RowDraft): string => {
        if (row.stretch_target_dtqd && (parseFloat(row.stretch_target_dtqd) || 0) > 0) {
            return row.stretch_target_dtqd;
        }
        const baseDtqd = parseFloat(row.target_dtqd) || 0;
        const stretch = parseFloat(row.stretch_pct) || 0;
        if (baseDtqd > 0) {
            return String(Number((baseDtqd * (1 + stretch / 100)).toFixed(1)));
        }
        return '';
    };

    const handleSwitchRowMode = (idx: number, nextMode: StretchTargetMode) => {
        setRows(prev =>
            prev.map((r, i) => {
                if (i !== idx) return r;
                if (nextMode === 'fixed') {
                    return {
                        ...r,
                        stretch_mode: 'fixed',
                        stretch_target_dtqd: computeFixedFallback(r)
                    };
                }
                return { ...r, stretch_mode: 'pct' };
            })
        );
    };

    const handleBulkStretchMode = (nextMode: StretchTargetMode) => {
        setRows(prev =>
            prev.map(r => {
                if (nextMode === 'fixed') {
                    return {
                        ...r,
                        stretch_mode: 'fixed',
                        stretch_target_dtqd: computeFixedFallback(r)
                    };
                }
                return { ...r, stretch_mode: 'pct' };
            })
        );
    };

    const handleSave = async () => {
        setSaving(true);
        setStatusMsg('');
        const records: DailyStoreTargetRecord[] = rows.map(r => ({
            id: buildDailyTargetId(targetDate, r.store_name),
            target_date: targetDate,
            store_name: r.store_name,
            target_dtqd: Math.max(0, parseFloat(r.target_dtqd) || 0),
            stretch_pct: Math.max(0, parseFloat(r.stretch_pct) || 0),
            stretch_mode: r.stretch_mode,
            stretch_target_dtqd: r.stretch_mode === 'fixed' ? Math.max(0, parseFloat(r.stretch_target_dtqd) || 0) : 0,
            target_tg_pct: Math.max(0, parseFloat(r.target_tg_pct) || 0),
            target_qd_pct: parseFloat(r.target_qd_pct) || 0
        }));

        const res = await saveDailyStoreTargets(records, currentUserName);
        setTableReady(res.tableReady);
        setStorageType(res.storageType);
        setSaving(false);

        if (!res.success && !res.tableReady) {
            setStatusMsg('⚠️ Đã lưu tạm vào bộ nhớ máy. Bảng Cloud chưa được khởi tạo.');
        } else if (!res.success) {
            setStatusMsg(`⚠️ Lỗi lưu Cloud: ${res.error || 'Vui lòng thử lại'}`);
        } else {
            onSaved(targetDate, records);
            onClose();
        }
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="daily-target-modal-title"
            className="!mt-0 fixed inset-0 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 z-50"
        >
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50">
                    <div className="flex items-center gap-2 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Target className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h2 id="daily-target-modal-title" className="text-sm sm:text-base font-black text-slate-900 truncate">
                                Cấu Hình Mục Tiêu Ngày Theo ST
                            </h2>
                            <p className="text-[11px] text-slate-600">
                                Đặt mục tiêu DTQĐ (triệu đồng), %TG và %QĐ riêng theo từng ngày &amp; từng ST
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

                {/* Thanh chọn ngày & trạng thái Cloud */}
                <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="daily-target-date" className="inline-flex items-center gap-1.5 font-bold text-slate-700">
                            <Calendar className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                            <span>Ngày áp dụng:</span>
                        </label>
                        <input
                            id="daily-target-date"
                            type="date"
                            value={targetDate}
                            onChange={e => setTargetDate(e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 font-bold text-slate-900 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                            type="button"
                            onClick={handleCopyFromPreviousDay}
                            disabled={loading}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold border border-slate-300 transition cursor-pointer disabled:opacity-50"
                        >
                            <Copy className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                            <span>Lấy từ hôm qua</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                                tableReady && storageType === 'cloud'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                        >
                            <Database className="w-3 h-3" aria-hidden="true" />
                            <span>{tableReady ? 'Cloud Sync' : 'Chưa tạo bảng SQL'}</span>
                        </span>
                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => setShowSqlModal(prev => !prev)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-[10.5px] font-bold cursor-pointer"
                                title="Xem mã SQL khởi tạo bảng daily_store_targets (Admin-only)"
                            >
                                <Code className="w-3 h-3" aria-hidden="true" />
                                <span>SQL</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Khối SQL DDL chỉ dành cho Admin */}
                {isAdmin && showSqlModal && (
                    <div className="px-4 py-2.5 bg-slate-900 text-slate-100 text-[11px] space-y-2 border-b border-slate-700">
                        <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-300">SQL DDL khởi tạo bảng daily_store_targets (Supabase):</span>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText(DAILY_STORE_TARGETS_SQL);
                                    setCopiedSql(true);
                                    setTimeout(() => setCopiedSql(false), 2000);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                            >
                                {copiedSql ? <CopyCheck className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedSql ? 'Đã copy' : 'Copy SQL'}</span>
                            </button>
                        </div>
                        <pre className="max-h-36 overflow-auto font-mono text-[10px] leading-relaxed bg-slate-950 p-2 rounded border border-slate-800">
                            {DAILY_STORE_TARGETS_SQL}
                        </pre>
                    </div>
                )}

                {statusMsg && (
                    <div className="mx-4 mt-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold">
                        {statusMsg}
                    </div>
                )}

                {/* Thanh chọn cách tính DTQĐ cần chạy */}
                <div className="px-4 py-2 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-700">Cách tính DTQĐ cần chạy:</span>
                        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-xs">
                            <button
                                type="button"
                                onClick={() => handleBulkStretchMode('pct')}
                                disabled={loading || rows.length === 0}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                                    rows.length > 0 && rows.every(r => r.stretch_mode === 'pct')
                                        ? 'bg-amber-500 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                <Percent className="w-3 h-3" aria-hidden="true" />
                                <span>Theo % vượt trội</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleBulkStretchMode('fixed')}
                                disabled={loading || rows.length === 0}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                                    rows.length > 0 && rows.every(r => r.stretch_mode === 'fixed')
                                        ? 'bg-blue-600 text-white shadow-xs'
                                        : 'text-slate-700 hover:bg-slate-100'
                                }`}
                            >
                                <Hash className="w-3 h-3" aria-hidden="true" />
                                <span>Số cụ thể (tr)</span>
                            </button>
                        </div>
                    </div>
                    <span className="text-[10.5px] text-slate-500">
                        Có thể chuyển riêng từng ST bằng nút % / Số ở từng dòng
                    </span>
                </div>

                {/* Bảng nhập liệu từng ST */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-4">
                    {loading ? (
                        <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-600">
                            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                            <span>Đang tải cấu hình mục tiêu...</span>
                        </div>
                    ) : rows.length === 0 ? (
                        <div className="py-10 text-center text-xs text-slate-500 italic">
                            Không có ST nào trong phạm vi phân quyền của bạn.
                        </div>
                    ) : (
                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                            <table className="w-full text-xs border-collapse">
                                <thead className="bg-slate-900 text-white text-[11px] uppercase">
                                    <tr>
                                        <th className="py-2 px-2.5 text-left font-black border-r border-slate-700">Siêu Thị (ST)</th>
                                        <th className="py-2 px-2 text-right font-black border-r border-slate-700 w-28">MT DTQĐ (tr)</th>
                                        <th className="py-2 px-2 text-right font-black border-r border-slate-700 w-24">% Vượt trội</th>
                                        <th className="py-2 px-2 text-right font-black border-r border-slate-700 w-28">DTQĐ cần chạy</th>
                                        <th className="py-2 px-2 text-right font-black border-r border-slate-700 w-24">MT %TG</th>
                                        <th className="py-2 px-2 text-right font-black w-24">MT %QĐ</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200 bg-white">
                                    {rows.map((row, idx) => {
                                        const baseDtqd = parseFloat(row.target_dtqd) || 0;
                                        const stretch = parseFloat(row.stretch_pct) || 0;
                                        const fixedTarget = parseFloat(row.stretch_target_dtqd) || 0;
                                        const isFixed = row.stretch_mode === 'fixed';
                                        const stretchTarget = isFixed
                                            ? fixedTarget
                                            : (baseDtqd > 0 ? Number((baseDtqd * (1 + stretch / 100)).toFixed(1)) : 0);
                                        const derivedPct = isFixed && baseDtqd > 0 && fixedTarget > 0
                                            ? Number((((fixedTarget - baseDtqd) / baseDtqd) * 100).toFixed(1))
                                            : null;

                                        return (
                                            <tr key={row.store_name} className="hover:bg-slate-50">
                                                <td className="py-2 px-2.5 font-bold text-slate-900 border-r border-slate-100">
                                                    <div className="flex items-center justify-between gap-1.5">
                                                        <span>{formatStoreDisplayName(row.store_name)}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwitchRowMode(idx, isFixed ? 'pct' : 'fixed')}
                                                            title={isFixed ? 'Đang đặt theo số cụ thể. Bấm để chuyển sang tính theo %' : 'Đang tính theo %. Bấm để nhập số cụ thể'}
                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-black border transition cursor-pointer shrink-0 ${
                                                                isFixed
                                                                    ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                                                                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                                            }`}
                                                        >
                                                            {isFixed ? 'Số' : '%'}
                                                        </button>
                                                    </div>
                                                </td>
                                                <td className="py-1.5 px-2 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        step="any"
                                                        min={0}
                                                        value={row.target_dtqd}
                                                        onChange={e => handleUpdateCell(idx, 'target_dtqd', e.target.value)}
                                                        placeholder="0"
                                                        className="w-full text-right px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    />
                                                </td>
                                                <td className="py-1.5 px-2 border-r border-slate-100">
                                                    {isFixed ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwitchRowMode(idx, 'pct')}
                                                            title="Đang đặt số cụ thể. Bấm để chuyển về nhập %"
                                                            className="w-full text-right px-2 py-1 rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-600 font-mono font-bold tabular-nums hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 transition cursor-pointer"
                                                        >
                                                            {derivedPct !== null ? `${derivedPct >= 0 ? '+' : ''}${derivedPct}%` : 'Số riêng'}
                                                        </button>
                                                    ) : (
                                                        <input
                                                            type="number"
                                                            step="0.5"
                                                            min={0}
                                                            value={row.stretch_pct}
                                                            onChange={e => handleUpdateCell(idx, 'stretch_pct', e.target.value)}
                                                            placeholder="0"
                                                            className="w-full text-right px-2 py-1 rounded-lg border border-amber-300 bg-amber-50/40 font-mono font-bold tabular-nums text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                                                        />
                                                    )}
                                                </td>
                                                <td className="py-1.5 px-2 border-r border-slate-100 text-right font-mono font-black tabular-nums text-blue-800">
                                                    {isFixed ? (
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min={0}
                                                            value={row.stretch_target_dtqd}
                                                            onChange={e => handleUpdateCell(idx, 'stretch_target_dtqd', e.target.value)}
                                                            placeholder="0"
                                                            className="w-full text-right px-2 py-1 rounded-lg border border-blue-400 bg-blue-50/50 font-mono font-black tabular-nums text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                        />
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleSwitchRowMode(idx, 'fixed')}
                                                            title="Bấm để nhập trực tiếp số DTQĐ cần chạy cụ thể"
                                                            className="w-full text-right px-1.5 py-1 rounded-lg hover:bg-blue-50 transition cursor-pointer"
                                                        >
                                                            {stretchTarget > 0 ? `${stretchTarget.toLocaleString('vi-VN')} tr` : '—'}
                                                        </button>
                                                    )}
                                                </td>
                                                <td className="py-1.5 px-2 border-r border-slate-100">
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        min={0}
                                                        value={row.target_tg_pct}
                                                        onChange={e => handleUpdateCell(idx, 'target_tg_pct', e.target.value)}
                                                        placeholder="0"
                                                        className="w-full text-right px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold tabular-nums text-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    />
                                                </td>
                                                <td className="py-1.5 px-2">
                                                    <input
                                                        type="number"
                                                        step="0.1"
                                                        value={row.target_qd_pct}
                                                        onChange={e => handleUpdateCell(idx, 'target_qd_pct', e.target.value)}
                                                        placeholder="0"
                                                        className="w-full text-right px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold tabular-nums text-emerald-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Footer */}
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
                        disabled={saving || loading || rows.length === 0}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm cursor-pointer disabled:opacity-50"
                    >
                        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{saving ? 'Đang lưu...' : 'Lưu Mục Tiêu Ngày'}</span>
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
