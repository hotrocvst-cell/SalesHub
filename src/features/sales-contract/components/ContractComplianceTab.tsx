import React, { useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    FileSearch,
    RotateCcw,
    Sparkles,
    Upload,
    XCircle
} from 'lucide-react';
import type { ContractDocType } from '../types';
import { CONTRACT_DOC_OPTIONS } from '../types';
import {
    COMPLIANCE_CATEGORY_LABELS,
    type ComplianceCategory,
    type ComplianceReport,
    type CurrentFormSnapshot,
    type ExtractedContractFields,
    checkContractCompliance,
    extractTextFromUploadedFile
} from '../utils/contractComplianceChecker';

interface ContractComplianceTabProps {
    formSnapshot: CurrentFormSnapshot;
    onApplyExtractedFields?: (fields: ExtractedContractFields) => void;
}

type ResultFilter = 'all' | 'issues' | 'pass';

const CATEGORY_ORDER: ComplianceCategory[] = [
    'structure',
    'parties',
    'financial',
    'signature',
    'form_compare'
];

export default function ContractComplianceTab({
    formSnapshot,
    onApplyExtractedFields
}: ContractComplianceTabProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [rawText, setRawText] = useState<string>('');
    const [fileName, setFileName] = useState<string>('');
    const [selectedDocType, setSelectedDocType] = useState<ContractDocType | 'auto'>('auto');
    const [compareWithForm, setCompareWithForm] = useState<boolean>(true);
    const [isReadingFile, setIsReadingFile] = useState<boolean>(false);
    const [readError, setReadError] = useState<string | null>(null);
    const [resultFilter, setResultFilter] = useState<ResultFilter>('all');

    const report: ComplianceReport | null = useMemo(() => {
        if (!rawText.trim()) return null;
        return checkContractCompliance(rawText, selectedDocType, compareWithForm ? formSnapshot : null);
    }, [rawText, selectedDocType, compareWithForm, formSnapshot]);

    const handleFileChange = async (file: File | null | undefined) => {
        if (!file) return;
        setReadError(null);
        setIsReadingFile(true);
        try {
            const res = await extractTextFromUploadedFile(file);
            if (res.error) {
                setReadError(res.error);
                return;
            }
            setFileName(file.name);
            setRawText(res.text);
        } finally {
            setIsReadingFile(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleClear = () => {
        setRawText('');
        setFileName('');
        setReadError(null);
        setResultFilter('all');
    };

    const scoreMeta = useMemo(() => {
        if (!report) return null;
        if (report.scorePercent >= 85 && report.missingCount === 0) {
            return {
                label: 'Chuẩn quy tốt',
                boxClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
                badgeClass: 'bg-emerald-600 text-white'
            };
        }
        if (report.scorePercent >= 60) {
            return {
                label: 'Cần rà soát thêm',
                boxClass: 'bg-amber-50 border-amber-200 text-amber-900',
                badgeClass: 'bg-amber-500 text-white'
            };
        }
        return {
            label: 'Thiếu nhiều mục chuẩn',
            boxClass: 'bg-rose-50 border-rose-200 text-rose-900',
            badgeClass: 'bg-rose-600 text-white'
        };
    }, [report]);

    const groupedItems = useMemo(() => {
        if (!report) return [];
        const filtered = report.items.filter(item => {
            if (resultFilter === 'pass') return item.status === 'pass';
            if (resultFilter === 'issues') return item.status !== 'pass';
            return true;
        });

        return CATEGORY_ORDER.map(category => ({
            category,
            label: COMPLIANCE_CATEGORY_LABELS[category],
            items: filtered.filter(i => i.category === category)
        })).filter(group => group.items.length > 0);
    }, [report, resultFilter]);

    const hasExtractableFields = Boolean(
        report &&
            (report.extracted.contractNumber ||
                report.extracted.buyerCompanyName ||
                report.extracted.taxCodes.length > 0 ||
                report.extracted.bankAccounts.length > 0)
    );

    return (
        <div className="space-y-3 max-w-5xl mx-auto">
            {/* Khối 1: Tải file / Dán nội dung */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-3 sm:px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-violet-600 text-white inline-flex items-center justify-center">
                            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        Đối chiếu ngược file theo mẫu chuẩn
                    </h2>
                    {(rawText || fileName) && (
                        <button
                            type="button"
                            onClick={handleClear}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100"
                        >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Xóa kiểm tra mới
                        </button>
                    )}
                </div>

                <div className="p-3 sm:p-4 space-y-3">
                    <div
                        onDragOver={e => e.preventDefault()}
                        onDrop={e => {
                            e.preventDefault();
                            handleFileChange(e.dataTransfer.files?.[0]);
                        }}
                        className="border-2 border-dashed border-violet-200 bg-violet-50/40 rounded-xl p-4 text-center space-y-2"
                    >
                        <Upload className="w-6 h-6 text-violet-600 mx-auto" aria-hidden="true" />
                        <div className="text-xs font-bold text-slate-800">
                            {isReadingFile
                                ? 'Đang đọc nội dung file...'
                                : fileName
                                  ? `Đã nạp file: ${fileName}`
                                  : 'Chọn hoặc kéo-thả file cần kiểm tra (.docx, .xlsx, .txt)'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                            Xử lý trực tiếp trên trình duyệt — không lưu lịch sử và không gửi file ra bên ngoài.
                        </div>
                        <div className="pt-1">
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".docx,.xlsx,.txt,.md,.csv,.pdf,.doc"
                                onChange={e => handleFileChange(e.target.files?.[0])}
                                className="hidden"
                            />
                            <button
                                type="button"
                                disabled={isReadingFile}
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
                            >
                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                Chọn file từ thiết bị
                            </button>
                        </div>
                    </div>

                    {readError && (
                        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{readError}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Mẫu chuẩn cần đối chiếu
                            </label>
                            <select
                                value={selectedDocType}
                                onChange={e => setSelectedDocType(e.target.value as ContractDocType | 'auto')}
                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
                            >
                                <option value="auto">Tự động nhận diện loại tài liệu</option>
                                {CONTRACT_DOC_OPTIONS.map(opt => (
                                    <option key={opt.id} value={opt.id}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={compareWithForm}
                                onChange={e => setCompareWithForm(e.target.checked)}
                                className="rounded border-slate-300 text-violet-600"
                            />
                            Đối chiếu chéo với thông tin đang nhập trên form Soạn thảo
                        </label>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Hoặc dán trực tiếp nội dung văn bản (từ PDF / tin nhắn / Word)
                        </label>
                        <textarea
                            rows={5}
                            value={rawText}
                            onChange={e => setRawText(e.target.value)}
                            placeholder="Dán nội dung hợp đồng / biên bản / báo giá vào đây để kiểm tra tức thì..."
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                    </div>
                </div>
            </div>

            {/* Trạng thái rỗng */}
            {!report && (
                <div className="bg-white rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    Tải file <b>.docx / .xlsx / .txt</b> hoặc dán văn bản ở trên để hệ thống tự động chấm điểm và chỉ ra các mục thiếu/sai lệch so với mẫu chuẩn.
                </div>
            )}

            {/* Khối 2: Tổng quan kết quả */}
            {report && scoreMeta && (
                <>
                    <div className={`rounded-xl border p-3.5 sm:p-4 shadow-sm space-y-3 ${scoreMeta.boxClass}`}>
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                            <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-black tabular-nums ${scoreMeta.badgeClass}`}>
                                        {report.scorePercent}% khớp mẫu
                                    </span>
                                    <span className="text-xs font-bold">{scoreMeta.label}</span>
                                </div>
                                <div className="text-xs opacity-90">
                                    Mẫu đang đối chiếu: <b>{report.docLabel}</b>
                                    {selectedDocType === 'auto' && ' (tự động nhận diện)'}
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center shrink-0">
                                <div className="bg-white/80 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                                    <div className="text-sm font-black text-emerald-700 tabular-nums">
                                        {report.passedCount}
                                    </div>
                                    <div className="text-[10.5px] font-semibold text-emerald-800">Đạt</div>
                                </div>
                                <div className="bg-white/80 border border-amber-200 rounded-lg px-2.5 py-1.5">
                                    <div className="text-sm font-black text-amber-700 tabular-nums">
                                        {report.warnCount}
                                    </div>
                                    <div className="text-[10.5px] font-semibold text-amber-800">Cảnh báo</div>
                                </div>
                                <div className="bg-white/80 border border-rose-200 rounded-lg px-2.5 py-1.5">
                                    <div className="text-sm font-black text-rose-700 tabular-nums">
                                        {report.missingCount}
                                    </div>
                                    <div className="text-[10.5px] font-semibold text-rose-800">Thiếu</div>
                                </div>
                            </div>
                        </div>

                        {hasExtractableFields && onApplyExtractedFields && (
                            <div className="pt-2.5 border-t border-black/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                <div className="text-[11px] opacity-90 space-x-2">
                                    {report.extracted.contractNumber && (
                                        <span>
                                            Số HĐ: <b>{report.extracted.contractNumber}</b>
                                        </span>
                                    )}
                                    {report.extracted.taxCodes.length > 0 && (
                                        <span>
                                            MST: <b>{report.extracted.taxCodes.slice(0, 2).join(', ')}</b>
                                        </span>
                                    )}
                                    {report.extracted.bankAccounts.length > 0 && (
                                        <span>
                                            STK: <b>{report.extracted.bankAccounts[0]}</b>
                                        </span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onApplyExtractedFields(report.extracted)}
                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 shrink-0"
                                >
                                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                    Nạp thông tin đọc được sang form
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Bộ lọc kết quả */}
                    <div className="flex flex-wrap gap-1.5">
                        {(
                            [
                                { id: 'all', label: `Tất cả (${report.items.length})` },
                                {
                                    id: 'issues',
                                    label: `Cần kiểm tra (${report.warnCount + report.missingCount})`
                                },
                                { id: 'pass', label: `Đạt (${report.passedCount})` }
                            ] as const
                        ).map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setResultFilter(tab.id)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                    resultFilter === tab.id
                                        ? 'bg-violet-600 text-white border-violet-600'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Khối 3: Danh sách chi tiết theo nhóm */}
                    {groupedItems.length === 0 ? (
                        <div className="bg-white rounded-xl border border-slate-200 p-4 text-center text-xs text-slate-500">
                            Không có mục nào khớp với bộ lọc hiện tại.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {groupedItems.map(group => (
                                <div
                                    key={group.category}
                                    className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden"
                                >
                                    <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                                        {group.label}
                                    </div>
                                    <div className="divide-y divide-slate-100">
                                        {group.items.map(item => {
                                            const statusStyle =
                                                item.status === 'pass'
                                                    ? {
                                                          icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />,
                                                          badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                                                          text: 'Đạt'
                                                      }
                                                    : item.status === 'warn'
                                                      ? {
                                                            icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />,
                                                            badge: 'bg-amber-50 text-amber-800 border-amber-200',
                                                            text: 'Cảnh báo'
                                                        }
                                                      : {
                                                            icon: <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />,
                                                            badge: 'bg-rose-50 text-rose-700 border-rose-200',
                                                            text: 'Thiếu'
                                                        };

                                            return (
                                                <div key={item.id} className="px-3.5 py-2.5 flex items-start gap-2.5">
                                                    <div className="mt-0.5">{statusStyle.icon}</div>
                                                    <div className="min-w-0 flex-1 space-y-1">
                                                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                                                            <span className="text-xs font-bold text-slate-900">
                                                                {item.label}
                                                            </span>
                                                            <span
                                                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${statusStyle.badge}`}
                                                            >
                                                                {statusStyle.text}
                                                            </span>
                                                        </div>
                                                        <div className="text-[11px] text-slate-600">{item.detail}</div>
                                                        {item.snippet && (
                                                            <div className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-2 py-1 italic break-words">
                                                                “{item.snippet}”
                                                            </div>
                                                        )}
                                                        {item.suggestion && item.status !== 'pass' && (
                                                            <div className="text-[11px] font-semibold text-rose-700">
                                                                Gợi ý: {item.suggestion}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
