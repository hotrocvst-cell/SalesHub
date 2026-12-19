import React, { useMemo, useState, useEffect } from 'react';
import { X, ClipboardPaste, AlertTriangle, CheckCircle2, Sparkles, Save, Loader2 } from 'lucide-react';
import { formatSsgNumber, formatSsgPercent, parseSsgMessage, SAMPLE_SSG_MESSAGE } from '../ssgParser';
import type { SsgHealthSnapshot } from '../types';

export interface SsgStoreOption {
    key: string;
    name: string;
}

interface SsgImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    stores: SsgStoreOption[];
    defaultStoreKey: string;
    defaultDate: string;
    updatedBy: string;
    onSave: (snapshot: SsgHealthSnapshot) => Promise<{
        ok: boolean;
        syncedToCloud: boolean;
        errorMessage?: string;
    }>;
}

export default function SsgImportModal({
    isOpen,
    onClose,
    stores,
    defaultStoreKey,
    defaultDate,
    updatedBy,
    onSave
}: SsgImportModalProps) {
    const [storeKey, setStoreKey] = useState(defaultStoreKey);
    const [reportDate, setReportDate] = useState(defaultDate);
    const [rawText, setRawText] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setStoreKey(defaultStoreKey || stores[0]?.key || 'CUM_290_TCD');
            setReportDate(defaultDate);
            setSaveError(null);
        }
    }, [isOpen, defaultStoreKey, defaultDate, stores]);

    const parsed = useMemo(() => parseSsgMessage(rawText), [rawText]);

    if (!isOpen) return null;

    const selectedStore = stores.find(s => s.key === storeKey) || { key: storeKey, name: storeKey };

    const handlePasteClipboard = async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (text) setRawText(text);
        } catch {
            // Trình duyệt chặn đọc clipboard -> người dùng dán thủ công Ctrl+V
        }
    };

    const handleFillSample = () => {
        setRawText(SAMPLE_SSG_MESSAGE);
    };

    const handleSubmit = async () => {
        if (!parsed.isValid || isSaving) return;
        setIsSaving(true);
        setSaveError(null);

        const d = parsed.data;
        const snapshot: SsgHealthSnapshot = {
            store_key: selectedStore.key,
            store_name: selectedStore.name,
            report_date: reportDate,
            month_label: d.month_label || 'T12',
            year_current: d.year_current || Number(reportDate.slice(0, 4)) || 2026,
            year_prev: d.year_prev || (Number(reportDate.slice(0, 4)) || 2026) - 1,
            rolling_3m_label: d.rolling_3m_label || '3T',
            quarter_label: d.quarter_label || 'QUÝ',
            lk_dtqd_current: d.lk_dtqd_current ?? null,
            lk_dtqd_prev: d.lk_dtqd_prev ?? null,
            diff_dtqd_month: d.diff_dtqd_month ?? null,
            ssg_dtqd_month: d.ssg_dtqd_month ?? null,
            rank_ssg_month: d.rank_ssg_month ?? null,
            tier_ssg_month: d.tier_ssg_month ?? null,
            diff_dtqd_3m: d.diff_dtqd_3m ?? null,
            ssg_dtqd_3m: d.ssg_dtqd_3m ?? null,
            rank_ssg_3m: d.rank_ssg_3m ?? null,
            tier_ssg_3m: d.tier_ssg_3m ?? null,
            bottom_3m_threshold: d.bottom_3m_threshold ?? null,
            warning_text: d.warning_text ?? null,
            diff_dtqd_quarter: d.diff_dtqd_quarter ?? null,
            ssg_dtqd_quarter: d.ssg_dtqd_quarter ?? null,
            rank_ssg_quarter: d.rank_ssg_quarter ?? null,
            tier_ssg_quarter: d.tier_ssg_quarter ?? null,
            ssg_dtqd_year: d.ssg_dtqd_year ?? null,
            rank_ssg_year: d.rank_ssg_year ?? null,
            tier_ssg_year: d.tier_ssg_year ?? null,
            hqqd_month: d.hqqd_month ?? null,
            rank_hqqd_month: d.rank_hqqd_month ?? null,
            tier_hqqd_month: d.tier_hqqd_month ?? null,
            hqqd_year: d.hqqd_year ?? null,
            rank_hqqd_year: d.rank_hqqd_year ?? null,
            tier_hqqd_year: d.tier_hqqd_year ?? null,
            installment_ratio_month: d.installment_ratio_month ?? null,
            installment_ratio_year: d.installment_ratio_year ?? null,
            raw_message: rawText.trim(),
            updated_by: updatedBy
        };

        const result = await onSave(snapshot);
        setIsSaving(false);

        if (result.ok) {
            setRawText('');
            onClose();
        } else {
            setSaveError(result.errorMessage || 'Không thể lưu dữ liệu. Vui lòng thử lại.');
        }
    };

    const d = parsed.data;
    const formatRank = (rank?: number | null, tier?: string | null) => {
        if (rank == null) return '—';
        return tier ? `#${rank} (${tier})` : `#${rank}`;
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ssg-import-modal-title"
        >
            <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <div>
                        <h2 id="ssg-import-modal-title" className="text-base font-bold text-slate-900">
                            Nạp tin nhắn Sức khỏe SSG
                        </h2>
                        <p className="text-xs text-slate-500">
                            Dán nguyên văn tin nhắn hằng ngày để hệ thống tự động tách số liệu.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng hộp thoại nạp dữ liệu"
                        className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 transition-colors"
                    >
                        <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Chọn ST & Ngày */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="block">
                            <span className="text-xs font-semibold text-slate-700 mb-1 block">Phạm vi (Cụm / ST)</span>
                            <select
                                value={storeKey}
                                onChange={e => setStoreKey(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                            >
                                {stores.map(s => (
                                    <option key={s.key} value={s.key}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-xs font-semibold text-slate-700 mb-1 block">Ngày báo cáo</span>
                            <input
                                type="date"
                                value={reportDate}
                                onChange={e => setReportDate(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 tabular-nums"
                            />
                        </label>
                    </div>

                    {/* Ô dán tin nhắn */}
                    <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                            <span className="text-xs font-semibold text-slate-700">Nội dung tin nhắn mẫu</span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={handlePasteClipboard}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                >
                                    <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
                                    Dán từ bộ nhớ tạm
                                </button>
                                <button
                                    type="button"
                                    onClick={handleFillSample}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                                >
                                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                    Dùng tin nhắn mẫu
                                </button>
                            </div>
                        </div>
                        <textarea
                            rows={7}
                            value={rawText}
                            onChange={e => setRawText(e.target.value)}
                            placeholder="Dán nội dung tin nhắn SSG vào đây (bao gồm các dòng LK DTQĐ, SSG, BXH, HIỆU QUẢ QĐ, TỶ TRỌNG TRẢ CHẬM...)"
                            className="w-full rounded-xl border border-slate-300 bg-slate-50/60 px-3 py-2.5 text-xs font-mono leading-relaxed text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 focus:bg-white"
                        />
                    </div>

                    {/* Kết quả nhận diện & Cảnh báo */}
                    {rawText.trim().length > 0 && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 border text-xs font-medium bg-slate-50 border-slate-200 text-slate-700">
                                <span className="inline-flex items-center gap-1.5">
                                    {parsed.isValid ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                                    ) : (
                                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                                    )}
                                    Đã nhận diện{' '}
                                    <strong className="tabular-nums">
                                        {parsed.parsedFieldsCount}/{parsed.totalExpectedFields}
                                    </strong>{' '}
                                    chỉ số
                                </span>
                                <span className="text-[11px] text-slate-500">
                                    Kỳ: {d.month_label || '—'}/{d.year_current || '—'}
                                </span>
                            </div>

                            {parsed.warnings.length > 0 && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 space-y-1">
                                    {parsed.warnings.map((w, idx) => (
                                        <div key={idx} className="flex items-start gap-1.5">
                                            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" aria-hidden="true" />
                                            <span>{w}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {parsed.isValid && (
                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                    <table className="w-full text-xs">
                                        <thead className="bg-slate-100 text-slate-600 font-semibold">
                                            <tr>
                                                <th className="px-2.5 py-1.5 text-left">Nhóm chỉ số</th>
                                                <th className="px-2.5 py-1.5 text-right">Giá trị</th>
                                                <th className="px-2.5 py-1.5 text-right">SSG / %</th>
                                                <th className="px-2.5 py-1.5 text-center">BXH</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-slate-800">
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">
                                                    DTQĐ {d.month_label || 'Tháng'} ({d.year_current || ''}/{d.year_prev || ''})
                                                </td>
                                                <td className="px-2.5 py-1.5 text-right tabular-nums">
                                                    {formatSsgNumber(d.lk_dtqd_current)} / {formatSsgNumber(d.lk_dtqd_prev)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-blue-700">
                                                    {formatSsgPercent(d.ssg_dtqd_month)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center tabular-nums">
                                                    {formatRank(d.rank_ssg_month, d.tier_ssg_month)}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">{d.rolling_3m_label || '3T'}</td>
                                                <td className="px-2.5 py-1.5 text-right tabular-nums">
                                                    {formatSsgNumber(d.diff_dtqd_3m, true)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums text-emerald-700">
                                                    {formatSsgPercent(d.ssg_dtqd_3m)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center tabular-nums">
                                                    {formatRank(d.rank_ssg_3m, d.tier_ssg_3m)}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">{d.quarter_label || 'Quý'}</td>
                                                <td className="px-2.5 py-1.5 text-right tabular-nums">
                                                    {formatSsgNumber(d.diff_dtqd_quarter, true)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums">
                                                    {formatSsgPercent(d.ssg_dtqd_quarter)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center tabular-nums">
                                                    {formatRank(d.rank_ssg_quarter, d.tier_ssg_quarter)}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">SSG Năm</td>
                                                <td className="px-2.5 py-1.5 text-right text-slate-400">—</td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums">
                                                    {formatSsgPercent(d.ssg_dtqd_year)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center tabular-nums">
                                                    {formatRank(d.rank_ssg_year, d.tier_ssg_year)}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">HQQĐ {d.month_label || 'Tháng'} / Năm</td>
                                                <td className="px-2.5 py-1.5 text-right text-slate-400">—</td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums">
                                                    {formatSsgPercent(d.hqqd_month)} / {formatSsgPercent(d.hqqd_year)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center tabular-nums">
                                                    {formatRank(d.rank_hqqd_month, d.tier_hqqd_month)}
                                                </td>
                                            </tr>
                                            <tr>
                                                <td className="px-2.5 py-1.5 font-medium">Trả chậm {d.month_label || 'Tháng'} / Năm</td>
                                                <td className="px-2.5 py-1.5 text-right text-slate-400">—</td>
                                                <td className="px-2.5 py-1.5 text-right font-bold tabular-nums">
                                                    {formatSsgPercent(d.installment_ratio_month)} / {formatSsgPercent(d.installment_ratio_year)}
                                                </td>
                                                <td className="px-2.5 py-1.5 text-center text-slate-400">—</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {saveError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                            {saveError}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-slate-200 bg-slate-50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-200/80 transition-colors"
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!parsed.isValid || isSaving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                        {isSaving ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <Save className="w-4 h-4" aria-hidden="true" />
                        )}
                        Lưu báo cáo SSG
                    </button>
                </div>
            </div>
        </div>
    );
}
