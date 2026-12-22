import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    FileDown,
    FileStack,
    FileText,
    Files,
    Info,
    Printer,
    X
} from 'lucide-react';
import type {
    CalculatedProductItem,
    ContractDocType,
    ContractMeta,
    PartyInfo
} from '../types';
import { CONTRACT_DOC_OPTIONS } from '../types';
import {
    buildContractDocumentFileName,
    getContractOutputWarnings,
    printContractDocuments
} from '../utils/contractHelpers';
import { exportContractDocumentsToDocx } from '../utils/contractDocxExporter';
import { renderContractDocument } from './ContractDocumentTemplates';

export type ContractOutputMode = 'print' | 'pdf';
type PdfExportMode = 'single' | 'merged';

interface ContractOutputModalProps {
    isOpen: boolean;
    mode: ContractOutputMode;
    canExportDocx?: boolean;
    selectedDocs: ContractDocType[];
    meta: ContractMeta;
    seller: PartyInfo;
    buyer: PartyInfo;
    items: CalculatedProductItem[];
    onClose: () => void;
}

interface PendingPrintJob {
    docs: ContractDocType[];
    title: string;
    token: number;
}

export default function ContractOutputModal({
    isOpen,
    mode,
    canExportDocx = false,
    selectedDocs,
    meta,
    seller,
    buyer,
    items,
    onClose
}: ContractOutputModalProps) {
    const [checkedDocs, setCheckedDocs] = useState<ContractDocType[]>(selectedDocs);
    const [pdfMode, setPdfMode] = useState<PdfExportMode>('single');
    const [showAllPdfTemplates, setShowAllPdfTemplates] = useState(false);
    const [exportedDocs, setExportedDocs] = useState<Record<string, boolean>>({});
    const [isExportingDocx, setIsExportingDocx] = useState(false);
    const [pendingJob, setPendingJob] = useState<PendingPrintJob | null>(null);
    const [lastActionNotice, setLastActionNotice] = useState<string | null>(null);

    const hiddenPrintRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setCheckedDocs(selectedDocs.length > 0 ? selectedDocs : ['contract']);
        setPdfMode('single');
        setShowAllPdfTemplates(false);
        setExportedDocs({});
        setPendingJob(null);
        setLastActionNotice(null);
    }, [isOpen, mode, selectedDocs]);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (!pendingJob) return;
        const timer = window.setTimeout(() => {
            printContractDocuments(hiddenPrintRef.current, pendingJob.title);
            setPendingJob(null);
        }, 60);
        return () => window.clearTimeout(timer);
    }, [pendingJob]);

    const activeDocsForWarnings = useMemo<ContractDocType[]>(() => {
        if (mode === 'pdf' && pdfMode === 'single') {
            return selectedDocs.length > 0 ? selectedDocs : ['contract'];
        }
        return checkedDocs;
    }, [mode, pdfMode, selectedDocs, checkedDocs]);

    const warnings = useMemo(
        () => getContractOutputWarnings(activeDocsForWarnings, meta, buyer, items),
        [activeDocsForWarnings, meta, buyer, items]
    );

    const mergedFileName = useMemo(
        () => buildContractDocumentFileName(checkedDocs, meta, buyer),
        [checkedDocs, meta, buyer]
    );

    const singlePdfList = useMemo(() => {
        const list = showAllPdfTemplates
            ? CONTRACT_DOC_OPTIONS.map(o => o.id)
            : selectedDocs.length > 0
            ? selectedDocs
            : (['contract'] as ContractDocType[]);
        return list.map(docId => {
            const option = CONTRACT_DOC_OPTIONS.find(o => o.id === docId);
            return {
                id: docId,
                label: option?.label || docId,
                shortLabel: option?.shortLabel || docId,
                fileName: buildContractDocumentFileName([docId], meta, buyer),
                isSelectedOnForm: selectedDocs.includes(docId)
            };
        });
    }, [showAllPdfTemplates, selectedDocs, meta, buyer]);

    if (!isOpen) return null;

    const toggleDoc = (docId: ContractDocType) => {
        setCheckedDocs(prev => {
            if (prev.includes(docId)) {
                return prev.length > 1 ? prev.filter(d => d !== docId) : prev;
            }
            return [...prev, docId];
        });
    };

    const handleSelectAllToggle = () => {
        if (checkedDocs.length === CONTRACT_DOC_OPTIONS.length) {
            setCheckedDocs(selectedDocs.length > 0 ? [selectedDocs[0]] : ['contract']);
        } else {
            setCheckedDocs(CONTRACT_DOC_OPTIONS.map(d => d.id));
        }
    };

    const triggerOutput = (docs: ContractDocType[], title: string, keyForBadge: string, labelNotice: string) => {
        if (docs.length === 0) return;
        setPendingJob({ docs, title, token: Date.now() });
        setExportedDocs(prev => ({ ...prev, [keyForBadge]: true }));
        setLastActionNotice(labelNotice);
    };

    const triggerDocxExport = async (
        docs: ContractDocType[],
        fileName: string,
        keyForBadge: string,
        labelNotice: string
    ) => {
        if (docs.length === 0 || isExportingDocx) return;
        setIsExportingDocx(true);
        try {
            await exportContractDocumentsToDocx(
                docs,
                { meta, seller, buyer, items },
                fileName
            );
            setExportedDocs(prev => ({ ...prev, [keyForBadge]: true }));
            setLastActionNotice(labelNotice);
        } catch (err) {
            setLastActionNotice(
                err instanceof Error
                    ? `Không thể xuất file DOCX: ${err.message}`
                    : 'Không thể xuất file DOCX, vui lòng thử lại.'
            );
        } finally {
            setIsExportingDocx(false);
        }
    };

    const isPrintMode = mode === 'print';
    const allSelected = checkedDocs.length === CONTRACT_DOC_OPTIONS.length;

    return (
        <div
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contract-output-modal-title"
            onClick={e => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl flex flex-col max-h-[92vh] overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/80">
                    <div className="flex items-center gap-2 min-w-0">
                        <span
                            className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                                isPrintMode
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-emerald-600 text-white'
                            }`}
                        >
                            {isPrintMode ? (
                                <Printer className="w-4 h-4" aria-hidden="true" />
                            ) : (
                                <FileDown className="w-4 h-4" aria-hidden="true" />
                            )}
                        </span>
                        <div className="min-w-0">
                            <h2
                                id="contract-output-modal-title"
                                className="text-sm sm:text-base font-black text-slate-900 truncate"
                            >
                                {isPrintMode
                                    ? 'In ấn chứng từ (A4)'
                                    : canExportDocx
                                    ? 'Xuất file PDF / DOCX (A4)'
                                    : 'Xuất file PDF (Vector A4)'}
                            </h2>
                            <p className="text-[11px] text-slate-600 truncate">
                                {isPrintMode
                                    ? 'Chọn loại tài liệu cần in và kiểm tra cảnh báo trước khi mở hộp thoại in.'
                                    : canExportDocx
                                    ? 'Hỗ trợ xuất PDF sắc nét hoặc file Word (.docx) chuẩn định dạng A4 (VIP).'
                                    : 'Chữ sắc nét, tìm kiếm/bôi đen được, không cắt ngang dòng giữa trang.'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        aria-label="Đóng hộp thoại"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                    {/* Switcher chế độ khi ở Xuất PDF */}
                    {!isPrintMode && (
                        <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
                            <button
                                type="button"
                                onClick={() => setPdfMode('single')}
                                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors ${
                                    pdfMode === 'single'
                                        ? 'bg-white text-emerald-700 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <Files className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                Từng file riêng
                            </button>
                            <button
                                type="button"
                                onClick={() => setPdfMode('merged')}
                                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-colors ${
                                    pdfMode === 'merged'
                                        ? 'bg-white text-emerald-700 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                <FileStack className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                Gộp 1 bộ hồ sơ
                            </button>
                        </div>
                    )}

                    {/* Cảnh báo thiếu dữ liệu */}
                    {warnings.length > 0 && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                                Kiểm tra trước khi {isPrintMode ? 'in' : 'xuất file'} ({warnings.length})
                            </div>
                            <ul className="list-disc pl-5 space-y-0.5 text-[11.5px] text-amber-900">
                                {warnings.map((w, i) => (
                                    <li key={i}>{w}</li>
                                ))}
                            </ul>
                            <p className="text-[11px] text-amber-800 pt-0.5">
                                Bạn vẫn có thể tiếp tục {isPrintMode ? 'in' : 'xuất PDF'} nếu dự định điền tay sau.
                            </p>
                        </div>
                    )}

                    {/* Danh sách chọn tài liệu (In ấn hoặc Xuất PDF gộp) */}
                    {(isPrintMode || pdfMode === 'merged') && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                    Chọn tài liệu ({checkedDocs.length}/{CONTRACT_DOC_OPTIONS.length})
                                </span>
                                <button
                                    type="button"
                                    onClick={handleSelectAllToggle}
                                    className="text-xs font-bold text-blue-700 hover:underline"
                                >
                                    {allSelected ? 'Chỉ giữ 1 mẫu đầu' : 'Chọn tất cả'}
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {CONTRACT_DOC_OPTIONS.map(opt => {
                                    const checked = checkedDocs.includes(opt.id);
                                    return (
                                        <label
                                            key={opt.id}
                                            className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                                                checked
                                                    ? isPrintMode
                                                        ? 'bg-blue-50/70 border-blue-300 text-blue-950'
                                                        : 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                                                    : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleDoc(opt.id)}
                                                className={`mt-0.5 rounded border-slate-300 ${
                                                    isPrintMode ? 'text-blue-600' : 'text-emerald-600'
                                                }`}
                                            />
                                            <div className="min-w-0">
                                                <div className="text-xs font-bold leading-tight">{opt.label}</div>
                                                <div className="text-[10.5px] text-slate-600 mt-0.5">
                                                    {opt.shortLabel}
                                                </div>
                                            </div>
                                        </label>
                                    );
                                })}
                            </div>

                            {isPrintMode && checkedDocs.length > 1 && (
                                <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3 py-2 text-[11.5px] text-blue-900">
                                    <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>
                                        Đang gộp <b>{checkedDocs.length} loại tài liệu</b> (đã tự ngắt trang riêng giữa từng loại). Nếu máy in bật <b>in 2 mặt (duplex)</b>, trang đầu của mẫu sau có thể dính mặt sau mẫu trước — hãy chọn in 1 mặt hoặc in từng loại riêng.
                                    </span>
                                </div>
                            )}

                            {!isPrintMode && pdfMode === 'merged' && (
                                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11.5px] text-slate-700">
                                    Tên file gợi ý:{' '}
                                    <span className="font-mono font-bold text-slate-900 break-all">
                                        {mergedFileName}.pdf{canExportDocx ? ` / .docx` : ''}
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Danh sách xuất lẻ từng file PDF */}
                    {!isPrintMode && pdfMode === 'single' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800">
                                    Bấm xuất từng file ({singlePdfList.length})
                                </span>
                                {selectedDocs.length < CONTRACT_DOC_OPTIONS.length && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAllPdfTemplates(prev => !prev)}
                                        className="text-xs font-bold text-emerald-700 hover:underline"
                                    >
                                        {showAllPdfTemplates ? 'Chỉ hiện mẫu đã chọn' : 'Hiện cả 6 mẫu'}
                                    </button>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                {singlePdfList.map(doc => {
                                    const done = !!exportedDocs[doc.id] || !!exportedDocs[`docx-${doc.id}`];
                                    return (
                                        <div
                                            key={doc.id}
                                            className={`p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                                                done
                                                    ? 'bg-emerald-50/60 border-emerald-200'
                                                    : 'bg-white border-slate-200'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-xs font-bold text-slate-900">
                                                        {doc.label}
                                                    </span>
                                                    {done && (
                                                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                                            <Check className="w-3 h-3" aria-hidden="true" />
                                                            Đã mở lưu
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-600 font-mono truncate mt-0.5" title={`${doc.fileName}.pdf`}>
                                                    {doc.fileName}.pdf{canExportDocx ? ' / .docx' : ''}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                {canExportDocx && (
                                                    <button
                                                        type="button"
                                                        disabled={isExportingDocx || !!pendingJob}
                                                        onClick={() =>
                                                            void triggerDocxExport(
                                                                [doc.id],
                                                                doc.fileName,
                                                                `docx-${doc.id}`,
                                                                `Đã tải xuống file Word "${doc.shortLabel}" (${doc.fileName}.docx).`
                                                            )
                                                        }
                                                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                                                    >
                                                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                                        DOCX
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={!!pendingJob || isExportingDocx}
                                                    onClick={() =>
                                                        triggerOutput(
                                                            [doc.id],
                                                            doc.fileName,
                                                            doc.id,
                                                            `Đã mở hộp thoại lưu PDF cho "${doc.shortLabel}" (${doc.fileName}.pdf).`
                                                        )
                                                    }
                                                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shrink-0"
                                                >
                                                    <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                                                    Xuất PDF
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Lưu ý cài đặt hộp thoại in */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-700 flex items-start gap-2">
                        <Info className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                            {isPrintMode ? (
                                <>
                                    Mẹo in chuẩn: chọn <b>Khổ A4</b> • <b>Tỷ lệ 100%</b> • tắt <b>Headers and footers</b> (đầu/chân trang trình duyệt).
                                </>
                            ) : (
                                <>
                                    Trong hộp thoại hiện ra, chọn đích đến là <b>Save as PDF / Lưu dưới dạng PDF</b> • <b>Khổ A4</b> • tắt <b>Headers and footers</b>.
                                </>
                            )}
                        </span>
                    </div>

                    {lastActionNotice && (
                        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11.5px] font-medium text-emerald-900">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{lastActionNotice}</span>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/80 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100"
                    >
                        Đóng
                    </button>

                    {isPrintMode && (
                        <button
                            type="button"
                            disabled={checkedDocs.length === 0 || !!pendingJob}
                            onClick={() =>
                                triggerOutput(
                                    checkedDocs,
                                    mergedFileName,
                                    'print-batch',
                                    `Đã mở hộp thoại in cho ${checkedDocs.length} loại tài liệu.`
                                )
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 shadow-sm"
                        >
                            <Printer className="w-4 h-4" aria-hidden="true" />
                            {warnings.length > 0
                                ? `Vẫn mở hộp thoại in (${checkedDocs.length})`
                                : `Mở hộp thoại in (${checkedDocs.length})`}
                        </button>
                    )}

                    {!isPrintMode && pdfMode === 'merged' && (
                        <>
                            {canExportDocx && (
                                <button
                                    type="button"
                                    disabled={checkedDocs.length === 0 || isExportingDocx || !!pendingJob}
                                    onClick={() =>
                                        void triggerDocxExport(
                                            checkedDocs,
                                            mergedFileName,
                                            'docx-merged',
                                            `Đã tải xuống file Word gộp (${checkedDocs.length} loại tài liệu).`
                                        )
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
                                >
                                    <FileText className="w-4 h-4" aria-hidden="true" />
                                    {isExportingDocx ? 'Đang tạo DOCX...' : `DOCX gộp (${checkedDocs.length})`}
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={checkedDocs.length === 0 || !!pendingJob || isExportingDocx}
                                onClick={() =>
                                    triggerOutput(
                                        checkedDocs,
                                        mergedFileName,
                                        'pdf-merged',
                                        `Đã mở hộp thoại lưu PDF gộp (${checkedDocs.length} loại tài liệu).`
                                    )
                                }
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 shadow-sm"
                            >
                                <FileDown className="w-4 h-4" aria-hidden="true" />
                                Xuất PDF gộp ({checkedDocs.length})
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Vùng render ẩn chuyên biệt để đảm bảo in/xuất đúng 100% danh sách chọn, không phụ thuộc tab xem trước */}
            {pendingJob && (
                <div
                    ref={hiddenPrintRef}
                    aria-hidden="true"
                    className="fixed -left-[9999px] top-0 w-[820px] pointer-events-none opacity-0"
                >
                    {pendingJob.docs.map(docType => (
                        <div key={docType}>
                            {renderContractDocument(docType, {
                                meta,
                                seller,
                                buyer,
                                items
                            })}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
