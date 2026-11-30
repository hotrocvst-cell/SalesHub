import React, { useState, useMemo } from 'react';
import { X, Upload, FileSpreadsheet, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import {
    parseWorkScheduleText,
    parseWorkScheduleExcelFile,
    saveWeekSchedules,
    type ParsedWorkScheduleResult
} from '../services/workScheduleService';

interface ScheduleImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    storeName: string;
    defaultWeekStart: string;
    updatedBy?: string;
    onImported: (weekStartDate: string) => void;
}

export default function ScheduleImportModal({
    isOpen,
    onClose,
    storeName,
    defaultWeekStart,
    updatedBy,
    onImported
}: ScheduleImportModalProps) {
    const [rawText, setRawText] = useState('');
    const [excelResult, setExcelResult] = useState<ParsedWorkScheduleResult | null>(null);
    const [selectedFileName, setSelectedFileName] = useState<string>('');
    const [replaceWeek, setReplaceWeek] = useState(true);
    const [isParsingFile, setIsParsingFile] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const parsedPreview = useMemo<{ data: ParsedWorkScheduleResult | null; error: string | null }>(() => {
        if (excelResult) {
            return { data: excelResult, error: null };
        }
        if (!rawText.trim()) return { data: null, error: null };
        try {
            const data = parseWorkScheduleText(rawText, storeName, defaultWeekStart, updatedBy);
            return { data, error: null };
        } catch (err: any) {
            return { data: null, error: err?.message || 'Không thể đọc dữ liệu lịch làm việc.' };
        }
    }, [excelResult, rawText, storeName, defaultWeekStart, updatedBy]);

    if (!isOpen) return null;

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setErrorMsg(null);
        setSelectedFileName(file.name);

        const lowerName = file.name.toLowerCase();
        if (lowerName.endsWith('.xlsx')) {
            setIsParsingFile(true);
            setRawText('');
            setExcelResult(null);
            try {
                const parsed = await parseWorkScheduleExcelFile(file, storeName, defaultWeekStart, updatedBy);
                setExcelResult(parsed);
            } catch (err: any) {
                setErrorMsg(err?.message || 'Không thể đọc file Excel (.xlsx). Vui lòng kiểm tra đúng mẫu.');
            } finally {
                setIsParsingFile(false);
            }
            return;
        }

        // Fallback cho .csv / .txt
        setExcelResult(null);
        const reader = new FileReader();
        reader.onload = ev => {
            const text = String(ev.target?.result || '');
            setRawText(text);
        };
        reader.onerror = () => {
            setErrorMsg('Không thể đọc file đã chọn. Vui lòng thử lại.');
        };
        reader.readAsText(file, 'UTF-8');
    };

    const handleSave = async () => {
        if (!parsedPreview.data || parsedPreview.data.entries.length === 0) return;
        setIsSaving(true);
        setErrorMsg(null);
        try {
            const { entries, weekStartDate, weekEndDate } = parsedPreview.data;
            const res = await saveWeekSchedules(storeName, weekStartDate, weekEndDate, entries, replaceWeek);
            if (!res.success && res.error) {
                setErrorMsg(res.error);
            }
            onImported(weekStartDate);
            onClose();
        } catch (err: any) {
            setErrorMsg(err?.message || 'Lỗi lưu lịch làm việc.');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                    <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-blue-600" aria-hidden="true" />
                        <div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">
                                Nhập Lịch Làm Việc Tuần Mới
                            </h3>
                            <p className="text-xs text-slate-500 truncate max-w-[260px] sm:max-w-md">
                                ST: {storeName}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng cửa sổ nhập lịch"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50/70 border border-blue-200 rounded-xl p-3">
                        <div className="text-xs text-blue-900">
                            <p className="font-semibold">Hỗ trợ file Excel (.xlsx), CSV hoặc dán trực tiếp từ Excel</p>
                            <p className="text-blue-700 mt-0.5">
                                Cấu trúc 2 dòng tiêu đề: Dòng 1 ngày (T2..CN), Dòng 2: Bộ phận, User, Họ tên, Tổng, Ca 1..Ca 6.
                            </p>
                            {selectedFileName && (
                                <p className="text-[11px] font-bold text-emerald-700 mt-1">
                                    File đã chọn: {selectedFileName}
                                </p>
                            )}
                        </div>
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer transition-colors shrink-0">
                            {isParsingFile ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Chọn file Excel (.xlsx)</span>
                            <input
                                type="file"
                                accept=".xlsx,.csv,.txt"
                                onChange={handleFileUpload}
                                className="hidden"
                            />
                        </label>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Hoặc dán trực tiếp vùng bảng từ Excel
                        </label>
                        <textarea
                            value={rawText}
                            onChange={e => {
                                setExcelResult(null);
                                setSelectedFileName('');
                                setRawText(e.target.value);
                            }}
                            rows={5}
                            placeholder="Copy từ Excel và dán trực tiếp vào đây (nếu không tải file .xlsx)..."
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={replaceWeek}
                            onChange={e => setReplaceWeek(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span>Ghi đè toàn bộ lịch cũ của tuần được nhận diện (khuyên dùng khi cập nhật lại tuần)</span>
                    </label>

                    {parsedPreview.error && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
                            <span>{parsedPreview.error}</span>
                        </div>
                    )}

                    {parsedPreview.data && (
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5 text-xs text-emerald-900">
                            <div className="flex items-center gap-1.5 font-bold">
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                                <span>Nhận diện thành công dữ liệu tuần</span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                                <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-200/70">
                                    <div className="text-[11px] text-slate-500">Tuần (T2 - CN)</div>
                                    <div className="font-bold tabular-nums text-slate-800">
                                        {parsedPreview.data.weekStartDate.slice(5).split('-').reverse().join('/')} –{' '}
                                        {parsedPreview.data.weekEndDate.slice(5).split('-').reverse().join('/')}
                                    </div>
                                </div>
                                <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-200/70">
                                    <div className="text-[11px] text-slate-500">Nhân sự</div>
                                    <div className="font-bold tabular-nums text-slate-800">
                                        {parsedPreview.data.employeeCount} NV
                                    </div>
                                </div>
                                <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-200/70">
                                    <div className="text-[11px] text-slate-500">Tổng lượt ca</div>
                                    <div className="font-bold tabular-nums text-slate-800">
                                        {parsedPreview.data.entries.length} ca
                                    </div>
                                </div>
                                <div className="bg-white/80 rounded-lg px-2.5 py-1.5 border border-emerald-200/70">
                                    <div className="text-[11px] text-slate-500">Tổng giờ</div>
                                    <div className="font-bold tabular-nums text-slate-800">
                                        {parsedPreview.data.totalHours} giờ
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {errorMsg && (
                        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
                            <span>{errorMsg}</span>
                        </div>
                    )}
                </div>

                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        disabled={!parsedPreview.data || parsedPreview.data.entries.length === 0 || isSaving}
                        onClick={handleSave}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                    >
                        {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                        <span>Lưu Lịch Tuần</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
