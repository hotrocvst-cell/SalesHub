import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
    FileText,
    Upload,
    FileSpreadsheet,
    Camera,
    Copy,
    Edit3,
    Save,
    Plus,
    Trash2,
    Search,
    X,
    Loader2,
    CheckCircle2,
    AlertTriangle,
    KeyRound
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { generateStandardReportCanvas, buildReportImageFileName } from '../../shared/utils/exportImage';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import GeminiApiKeyModal from '../data-update/components/GeminiApiKeyModal';
import {
    fetchAdminGeminiKeyCloud,
    resolveActiveGeminiKey
} from '../data-update/services/geminiApiKeyService';
import {
    PROMO_COLOR_PALETTE,
    PROMO_PROGRAM_SQL_DDL,
    fetchPromoBoards,
    savePromoBoard,
    deletePromoBoard,
    parsePromoPdfWithGemini,
    parsePromoExcelFile,
    type PromoProgramBoard,
    type PromoSection,
    type PromoSectionColor
} from './services/promoProgramService';

const HIGHLIGHT_CONDITION_REGEX =
    /((?:chỉ\s+)?áp\s+dụng\s+online|từ\s+[\d.,]+\s*(?:tr(?:iệu)?|k|đ|vnđ|lít)?\s+trở\s+lên|đơn\s+từ\s+[\d.,]+\s*(?:tr(?:iệu)?|k|đ|vnđ)?(?:\s+trở\s+lên)?|trừ\s+(?:hãng\s+)?[A-Za-zÀ-ỹ0-9][A-Za-zÀ-ỹ0-9\s,.\-/]*(?=[);]|$)|>=\s*[\d.,]+\s*(?:inch|triệu|tr|lít|đ)?|trên\s+[\d.,]+\s*(?:triệu|tr|cc))/gi;

function renderHighlightedPromoText(text: string): React.ReactNode {
    if (!text) return null;
    const parts = text.split(HIGHLIGHT_CONDITION_REGEX);
    if (parts.length <= 1) return text;

    return parts.map((part, idx) => {
        if (!part) return null;
        HIGHLIGHT_CONDITION_REGEX.lastIndex = 0;
        const isMatch = HIGHLIGHT_CONDITION_REGEX.test(part);
        HIGHLIGHT_CONDITION_REGEX.lastIndex = 0;
        if (isMatch) {
            return (
                <span key={idx} className="text-rose-600 font-black">
                    {part}
                </span>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

function createEmptyBoard(): PromoProgramBoard {
    return {
        id: `pmh_${Date.now()}`,
        title: 'CHƯƠNG TRÌNH KHUYẾN MÃI TẶNG PHIẾU MUA HÀNG',
        time_range: '',
        method: '',
        note: '',
        sections: [],
        source_type: 'MANUAL',
        is_active: true
    };
}

export default function PromoProgramPage() {
    const { currentUser, isAdmin } = useAuth();

    const [boards, setBoards] = useState<PromoProgramBoard[]>([]);
    const [selectedBoardId, setSelectedBoardId] = useState<string>('');
    const [draftBoard, setDraftBoard] = useState<PromoProgramBoard | null>(null);
    const [isEditing, setIsEditing] = useState<boolean>(false);

    const [tableReady, setTableReady] = useState<boolean>(true);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isImporting, setIsImporting] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
    const [isCopyingImage, setIsCopyingImage] = useState<boolean>(false);
    const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [isKeyModalOpen, setIsKeyModalOpen] = useState<boolean>(false);

    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedSectionId, setSelectedSectionId] = useState<string>('ALL');

    const exportRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        document.title = 'Chương Trình PMH | SalesHub';
    }, []);

    const loadBoards = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetchPromoBoards();
            setBoards(res.boards);
            setTableReady(res.tableReady);
            setStorageType(res.source);
            if (res.boards.length > 0) {
                setSelectedBoardId(prev =>
                    prev && res.boards.some(b => b.id === prev) ? prev : res.boards[0].id
                );
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBoards();
        if (isAdmin) {
            fetchAdminGeminiKeyCloud().catch(() => {});
        }
    }, [loadBoards, isAdmin]);

    const activeBoard = useMemo(() => {
        if (draftBoard) return draftBoard;
        return boards.find(b => b.id === selectedBoardId) || boards[0] || null;
    }, [boards, selectedBoardId, draftBoard]);

    const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !isAdmin) return;
        setIsImporting(true);
        setStatusNotice(null);
        try {
            const parsed = await parsePromoPdfWithGemini(file);
            const newBoard: PromoProgramBoard = {
                ...parsed,
                id: activeBoard?.id || `pmh_${Date.now()}`,
                updated_by: currentUser?.employee_id
            };
            setDraftBoard(newBoard);
            setIsEditing(true);
            setStatusNotice({
                type: 'success',
                text: `Đã bóc tách xong ${newBoard.sections.length} nhóm từ file PDF. Kiểm tra lại và bấm "Lưu lên Cloud".`
            });
        } catch (err: any) {
            const msg = err?.message || 'Lỗi đọc file PDF.';
            setStatusNotice({
                type: 'error',
                text: msg
            });
            if (/api key/i.test(msg)) {
                setIsKeyModalOpen(true);
            }
        } finally {
            setIsImporting(false);
        }
    };

    const handleUploadExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file || !isAdmin) return;
        setIsImporting(true);
        setStatusNotice(null);
        try {
            const parsed = await parsePromoExcelFile(file);
            const newBoard: PromoProgramBoard = {
                ...parsed,
                id: activeBoard?.id || `pmh_${Date.now()}`,
                updated_by: currentUser?.employee_id
            };
            setDraftBoard(newBoard);
            setIsEditing(true);
            setStatusNotice({
                type: 'success',
                text: `Đã đọc xong ${newBoard.sections.length} nhóm từ file Excel. Kiểm tra lại và bấm "Lưu lên Cloud".`
            });
        } catch (err: any) {
            setStatusNotice({
                type: 'error',
                text: err?.message || 'Lỗi đọc file Excel.'
            });
        } finally {
            setIsImporting(false);
        }
    };

    const handleSaveCloud = async () => {
        if (!isAdmin || !activeBoard || isSaving) return;
        setIsSaving(true);
        setStatusNotice(null);
        try {
            const payload: PromoProgramBoard = {
                ...activeBoard,
                updated_by: currentUser?.employee_id
            };
            const res = await savePromoBoard(payload);
            setTableReady(res.tableReady);
            if (res.success) {
                setStatusNotice({ type: 'success', text: 'Đã lưu chương trình PMH lên Supabase Cloud.' });
                setDraftBoard(null);
                setIsEditing(false);
                setSelectedBoardId(payload.id);
                await loadBoards();
            } else {
                setStatusNotice({
                    type: 'error',
                    text: res.error || 'Đã lưu cache máy khách, chưa đồng bộ được lên Cloud.'
                });
            }
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteCurrent = async () => {
        if (!isAdmin || !activeBoard) return;
        if (draftBoard) {
            setDraftBoard(null);
            setIsEditing(false);
            return;
        }
        await deletePromoBoard(activeBoard.id);
        setSelectedBoardId('');
        await loadBoards();
    };

    const handleExportImage = async () => {
        if (!exportRef.current || !activeBoard || isExportingImage) return;
        setIsExportingImage(true);
        try {
            const canvas = await generateStandardReportCanvas(exportRef.current, {
                targetWidth: 800,
                onCustomClone: (_doc, clonedReport) => {
                    clonedReport.style.padding = '0px';
                    clonedReport.style.paddingBottom = '0px';
                    clonedReport.style.margin = '0px';
                }
            });
            if (!canvas) return;
            const link = document.createElement('a');
            link.download = buildReportImageFileName('Chuong_Trinh_PMH', null, activeBoard.time_range || undefined);
            link.href = canvas.toDataURL('image/png');
            link.click();
        } finally {
            setIsExportingImage(false);
        }
    };

    const handleCopyImage = async () => {
        if (!exportRef.current || !activeBoard || isCopyingImage) return;
        setIsCopyingImage(true);
        setStatusNotice(null);
        try {
            const canvas = await generateStandardReportCanvas(exportRef.current, {
                targetWidth: 800,
                onCustomClone: (_doc, clonedReport) => {
                    clonedReport.style.padding = '0px';
                    clonedReport.style.paddingBottom = '0px';
                    clonedReport.style.margin = '0px';
                }
            });
            if (!canvas) return;
            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('Không thể tạo dữ liệu ảnh.');

            if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
                throw new Error('Trình duyệt không hỗ trợ copy ảnh trực tiếp, vui lòng dùng nút Xuất ảnh dọc.');
            }
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            setStatusNotice({ type: 'success', text: 'Đã copy hình ảnh vào bộ nhớ tạm (Ctrl+V để dán gửi ngay).' });
        } catch (err: any) {
            setStatusNotice({
                type: 'error',
                text: err?.message || 'Không thể copy ảnh. Vui lòng dùng nút Xuất ảnh dọc.'
            });
        } finally {
            setIsCopyingImage(false);
        }
    };

    // Các hàm chỉnh sửa trực tiếp cho Admin
    const ensureDraft = (): PromoProgramBoard => {
        if (draftBoard) return draftBoard;
        if (activeBoard) return JSON.parse(JSON.stringify(activeBoard)) as PromoProgramBoard;
        return createEmptyBoard();
    };

    const updateBoardField = (field: 'title' | 'time_range' | 'method' | 'note', val: string) => {
        const next = ensureDraft();
        setDraftBoard({ ...next, [field]: val });
    };

    const updateSection = (secId: string, patch: Partial<PromoSection>) => {
        const next = ensureDraft();
        setDraftBoard({
            ...next,
            sections: next.sections.map(s => (s.id === secId ? { ...s, ...patch } : s))
        });
    };

    const addSection = () => {
        const next = ensureDraft();
        const colors = Object.keys(PROMO_COLOR_PALETTE) as PromoSectionColor[];
        const newSec: PromoSection = {
            id: `sec_${Date.now()}`,
            title: `NHÓM ƯU ĐÃI ${next.sections.length + 1}`,
            note: '',
            colorTheme: colors[next.sections.length % colors.length],
            rows: [{ id: `row_${Date.now()}`, stt: '1', content: '', value: '' }]
        };
        setDraftBoard({ ...next, sections: [...next.sections, newSec] });
    };

    const removeSection = (secId: string) => {
        const next = ensureDraft();
        setDraftBoard({ ...next, sections: next.sections.filter(s => s.id !== secId) });
    };

    const addRow = (secId: string) => {
        const next = ensureDraft();
        setDraftBoard({
            ...next,
            sections: next.sections.map(s => {
                if (s.id !== secId) return s;
                return {
                    ...s,
                    rows: [
                        ...s.rows,
                        { id: `row_${Date.now()}`, stt: String(s.rows.length + 1), content: '', value: '' }
                    ]
                };
            })
        });
    };

    const updateRow = (secId: string, rowId: string, field: 'stt' | 'content' | 'value', val: string) => {
        const next = ensureDraft();
        setDraftBoard({
            ...next,
            sections: next.sections.map(s => {
                if (s.id !== secId) return s;
                return {
                    ...s,
                    rows: s.rows.map(r => (r.id === rowId ? { ...r, [field]: val } : r))
                };
            })
        });
    };

    const removeRow = (secId: string, rowId: string) => {
        const next = ensureDraft();
        setDraftBoard({
            ...next,
            sections: next.sections.map(s =>
                s.id === secId ? { ...s, rows: s.rows.filter(r => r.id !== rowId) } : s
            )
        });
    };

    // Lọc hiển thị theo nhóm và từ khóa (khi đang không ở chế độ sửa)
    const visibleSections = useMemo(() => {
        if (!activeBoard) return [];
        if (isEditing) return activeBoard.sections;
        const q = searchTerm.trim().toLowerCase();
        return activeBoard.sections
            .filter(sec => selectedSectionId === 'ALL' || sec.id === selectedSectionId)
            .map(sec => {
                if (!q) return sec;
                const matchedRows = sec.rows.filter(
                    r => r.content.toLowerCase().includes(q) || r.value.toLowerCase().includes(q)
                );
                return { ...sec, rows: matchedRows };
            })
            .filter(sec => !q || sec.rows.length > 0);
    }, [activeBoard, isEditing, searchTerm, selectedSectionId]);

    return (
        <div className="space-y-3 sm:space-y-4 pb-12 max-w-5xl mx-auto">
            {/* Tầng 1: Trạng thái lưu trữ Cloud & SQL (Admin-only) */}
            <div data-html2canvas-ignore="true">
                <CloudDataSyncStatusBanner
                    storageType={storageType}
                    syncStatus={isLoading ? 'syncing' : 'synced'}
                    tableReady={tableReady}
                    tableName="promo_program_boards"
                    sqlDdl={PROMO_PROGRAM_SQL_DDL}
                    onSyncNow={loadBoards}
                    compact
                />
            </div>

            {/* Tầng 2 & 3: Tiêu đề, Bộ lọc & Công cụ Admin */}
            <div
                data-html2canvas-ignore="true"
                className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3"
            >
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <FileText className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                Chương Trình PMH (Bản Dọc)
                            </h1>
                            <p className="text-[11px] text-slate-500">
                                Chuyển đổi bảng khuyến mãi chiều ngang từ PDF / Excel sang bản dọc chuẩn smartphone
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {activeBoard && !isEditing && (
                            <>
                                <button
                                    type="button"
                                    disabled={isCopyingImage}
                                    onClick={handleCopyImage}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                                >
                                    {isCopyingImage ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                    )}
                                    <span>Copy ảnh</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={isExportingImage}
                                    onClick={handleExportImage}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-xs font-bold transition-colors"
                                >
                                    {isExportingImage ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                                    )}
                                    <span>Xuất ảnh dọc</span>
                                </button>
                            </>
                        )}

                        {isAdmin && (
                            <>
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors">
                                    {isImporting ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                    )}
                                    <span>Nhập PDF</span>
                                    <input
                                        type="file"
                                        accept=".pdf,application/pdf"
                                        disabled={isImporting}
                                        onChange={handleUploadPdf}
                                        className="hidden"
                                    />
                                </label>

                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors">
                                    <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Nhập Excel</span>
                                    <input
                                        type="file"
                                        accept=".xlsx"
                                        disabled={isImporting}
                                        onChange={handleUploadExcel}
                                        className="hidden"
                                    />
                                </label>

                                <button
                                    type="button"
                                    onClick={() => setIsKeyModalOpen(true)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-xs font-bold"
                                    title="Cấu hình Gemini API Key dùng để đọc file PDF"
                                >
                                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Key AI</span>
                                </button>

                                {!isEditing ? (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setDraftBoard(ensureDraft());
                                            setIsEditing(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>{activeBoard ? 'Chỉnh sửa' : 'Tạo mới'}</span>
                                    </button>
                                ) : (
                                    <>
                                        <button
                                            type="button"
                                            disabled={isSaving}
                                            onClick={handleSaveCloud}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold"
                                        >
                                            {isSaving ? (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                            ) : (
                                                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                            )}
                                            <span>Lưu lên Cloud</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setDraftBoard(null);
                                                setIsEditing(false);
                                            }}
                                            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                        >
                                            Hủy sửa
                                        </button>
                                    </>
                                )}
                            </>
                        )}
                    </div>
                </div>

                {/* Thanh lọc tìm kiếm nhanh */}
                {activeBoard && !isEditing && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        {boards.length > 1 && (
                            <select
                                value={selectedBoardId}
                                onChange={e => setSelectedBoardId(e.target.value)}
                                aria-label="Chọn bảng chương trình"
                                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 max-w-xs"
                            >
                                {boards.map(b => (
                                    <option key={b.id} value={b.id}>
                                        {b.title} {b.time_range ? `(${b.time_range})` : ''}
                                    </option>
                                ))}
                            </select>
                        )}

                        <select
                            value={selectedSectionId}
                            onChange={e => setSelectedSectionId(e.target.value)}
                            aria-label="Lọc theo nhóm ưu đãi"
                            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                        >
                            <option value="ALL">Tất cả nhóm ({activeBoard.sections.length})</option>
                            {activeBoard.sections.map(sec => (
                                <option key={sec.id} value={sec.id}>
                                    {sec.title}
                                </option>
                            ))}
                        </select>

                        <div className="relative flex-1 min-w-[180px] max-w-sm">
                            <Search
                                className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                            />
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                placeholder="Tìm nhanh sản phẩm / mệnh giá PMH..."
                                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    aria-label="Xóa tìm kiếm"
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {isAdmin && boards.length > 0 && (
                            <button
                                type="button"
                                onClick={handleDeleteCurrent}
                                className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Xóa bản này</span>
                            </button>
                        )}
                    </div>
                )}

                {statusNotice && (
                    <div
                        className={`flex items-start gap-2 p-2.5 rounded-xl border text-xs ${
                            statusNotice.type === 'success'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}
                    >
                        {statusNotice.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                        ) : (
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                        )}
                        <span>{statusNotice.text}</span>
                    </div>
                )}
            </div>

            {/* Trạng thái trống */}
            {!activeBoard && (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
                    <p className="text-sm font-bold text-slate-700">Chưa có nội dung Chương trình PMH nào</p>
                    <p className="text-xs text-slate-500">
                        {isAdmin
                            ? 'Admin có thể bấm "Nhập PDF" hoặc "Nhập Excel" ở trên để tự động chuyển đổi bố cục ngang sang dọc.'
                            : 'Vui lòng chờ Quản trị viên (Admin) cập nhật nội dung chương trình.'}
                    </p>
                </div>
            )}

            {/* CHẾ ĐỘ CHỈNH SỬA (CHỈ ADMIN) */}
            {activeBoard && isEditing && isAdmin && (
                <div className="bg-white rounded-2xl border-2 border-blue-300 p-3 sm:p-4 space-y-4 shadow-sm">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div className="sm:col-span-2">
                            <label className="block font-bold text-slate-700 mb-1">Tiêu đề chương trình</label>
                            <input
                                type="text"
                                value={activeBoard.title}
                                onChange={e => updateBoardField('title', e.target.value)}
                                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 font-bold text-slate-900"
                            />
                        </div>
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">THỜI GIAN</label>
                            <input
                                type="text"
                                value={activeBoard.time_range}
                                onChange={e => updateBoardField('time_range', e.target.value)}
                                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-slate-800"
                            />
                        </div>
                        <div>
                            <label className="block font-bold text-slate-700 mb-1">HÌNH THỨC</label>
                            <input
                                type="text"
                                value={activeBoard.method}
                                onChange={e => updateBoardField('method', e.target.value)}
                                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-slate-800"
                            />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block font-bold text-slate-700 mb-1">NOTE</label>
                            <input
                                type="text"
                                value={activeBoard.note}
                                onChange={e => updateBoardField('note', e.target.value)}
                                className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-slate-800"
                            />
                        </div>
                    </div>

                    <div className="space-y-3">
                        {activeBoard.sections.map((sec, sIdx) => (
                            <div key={sec.id} className="rounded-xl border border-slate-300 overflow-hidden">
                                <div className="p-2.5 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center gap-2 text-xs">
                                    <span className="font-black text-slate-600">Nhóm {sIdx + 1}:</span>
                                    <input
                                        type="text"
                                        value={sec.title}
                                        onChange={e => updateSection(sec.id, { title: e.target.value })}
                                        className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-900"
                                    />
                                    <select
                                        value={sec.colorTheme}
                                        onChange={e =>
                                            updateSection(sec.id, { colorTheme: e.target.value as PromoSectionColor })
                                        }
                                        aria-label="Màu tiêu đề nhóm"
                                        className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold"
                                    >
                                        {(Object.keys(PROMO_COLOR_PALETTE) as PromoSectionColor[]).map(c => (
                                            <option key={c} value={c}>
                                                {PROMO_COLOR_PALETTE[c].label}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        onClick={() => removeSection(sec.id)}
                                        className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold"
                                    >
                                        Xóa nhóm
                                    </button>
                                </div>
                                <div className="p-2.5 space-y-2 bg-white text-xs">
                                    <input
                                        type="text"
                                        value={sec.note || ''}
                                        onChange={e => updateSection(sec.id, { note: e.target.value })}
                                        placeholder="Ghi chú riêng của nhóm (nếu có)..."
                                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-slate-700"
                                    />
                                    <div className="space-y-1.5">
                                        {sec.rows.map(row => (
                                            <div key={row.id} className="flex items-center gap-1.5">
                                                <input
                                                    type="text"
                                                    value={row.stt}
                                                    onChange={e => updateRow(sec.id, row.id, 'stt', e.target.value)}
                                                    className="w-10 text-center rounded-lg border border-slate-300 px-1 py-1 font-bold"
                                                />
                                                <input
                                                    type="text"
                                                    value={row.content}
                                                    onChange={e => updateRow(sec.id, row.id, 'content', e.target.value)}
                                                    placeholder="Nội dung ưu đãi..."
                                                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1"
                                                />
                                                <input
                                                    type="text"
                                                    value={row.value}
                                                    onChange={e => updateRow(sec.id, row.id, 'value', e.target.value)}
                                                    placeholder="Mệnh giá..."
                                                    className="w-36 sm:w-44 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeRow(sec.id, row.id)}
                                                    aria-label="Xóa dòng"
                                                    className="p-1 text-slate-400 hover:text-rose-600"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => addRow(sec.id)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Thêm dòng
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    <button
                        type="button"
                        onClick={addSection}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
                    >
                        <Plus className="w-4 h-4" /> Thêm nhóm ưu đãi mới
                    </button>
                </div>
            )}

            {/* CHẾ ĐỘ XEM & XUẤT ẢNH CHIỀU DỌC CHUẨN SMARTPHONE (KHÔNG WATERMARK) */}
            {activeBoard && !isEditing && (
                <div
                    ref={exportRef}
                    data-report-table="true"
                    className="max-w-[820px] mx-auto bg-white border-2 border-slate-900 shadow-sm overflow-hidden"
                >
                    {/* Banner tiêu đề vàng nổi bật */}
                    <div className="bg-yellow-300 border-b-2 border-slate-900 px-3 py-2.5 text-center">
                        <h2 className="text-base sm:text-xl font-black text-slate-950 uppercase tracking-tight leading-snug">
                            {activeBoard.title}
                        </h2>
                    </div>

                    {/* Khối thông tin THỜI GIAN / HÌNH THỨC / NOTE */}
                    {(activeBoard.time_range || activeBoard.method || activeBoard.note) && (
                        <div className="px-3.5 py-2 bg-white text-xs sm:text-[13px] font-bold text-slate-900 space-y-0.5 leading-snug">
                            {activeBoard.time_range && (
                                <div>
                                    <span className="uppercase">THỜI GIAN:</span> {activeBoard.time_range}
                                </div>
                            )}
                            {activeBoard.method && (
                                <div>
                                    <span className="uppercase">HÌNH THỨC:</span> {activeBoard.method}
                                </div>
                            )}
                            {activeBoard.note && (
                                <div>
                                    <span className="uppercase">NOTE:</span> {activeBoard.note}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Các nhóm bảng xếp dọc nối tiếp nhau */}
                    {visibleSections.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500 border-t border-slate-300">
                            Không tìm thấy ưu đãi nào khớp với từ khóa "{searchTerm}".
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {visibleSections.map((sec, idx) => {
                                const palette = PROMO_COLOR_PALETTE[sec.colorTheme] || PROMO_COLOR_PALETTE.yellow;
                                const isLastSection = idx === visibleSections.length - 1;
                                return (
                                    <div key={sec.id}>
                                        {sec.note && (
                                            <div className="px-3 py-1 bg-slate-50 border-t border-slate-400 text-[11px] sm:text-xs font-bold text-rose-700">
                                                {sec.note}
                                            </div>
                                        )}
                                        <table
                                            className={`w-full border-collapse border-t-2 border-slate-900 text-xs sm:text-[13px] ${
                                                isLastSection ? 'border-b-0' : 'border-b-2'
                                            }`}
                                        >
                                            <thead>
                                                <tr className={`${palette.headerClass} border-b border-slate-900`}>
                                                    <th className="w-9 sm:w-11 px-1 py-1.5 text-center font-black border-r border-slate-900">
                                                        STT
                                                    </th>
                                                    <th className="px-2.5 py-1.5 text-center font-black uppercase border-r border-slate-900">
                                                        {sec.title}
                                                    </th>
                                                    <th className="w-[125px] sm:w-[195px] px-2 py-1.5 text-center font-black uppercase">
                                                        MỆNH GIÁ
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {sec.rows.map(row => (
                                                    <tr key={row.id} className="border-t border-slate-800 bg-white">
                                                        <td className="px-1 py-1.5 text-center font-bold text-slate-900 border-r border-slate-900 tabular-nums align-middle">
                                                            {row.stt}
                                                        </td>
                                                        <td className="px-2.5 py-1.5 font-bold text-slate-900 border-r border-slate-900 leading-snug align-middle">
                                                            {renderHighlightedPromoText(row.content)}
                                                        </td>
                                                        <td className="px-2 py-1.5 font-bold text-slate-900 leading-snug align-middle">
                                                            {renderHighlightedPromoText(row.value)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Modal cấu hình Gemini API Key (Admin) */}
            {isAdmin && (
                <GeminiApiKeyModal
                    isOpen={isKeyModalOpen}
                    onClose={() => setIsKeyModalOpen(false)}
                    isAdmin={isAdmin}
                    isQuotaExceeded={false}
                    onKeySaved={() => {
                        const updated = resolveActiveGeminiKey();
                        setStatusNotice({
                            type: 'success',
                            text: `Đã áp dụng ${updated.source === 'USER' ? 'Key Cá Nhân' : 'Key Hệ Thống'}. Bạn có thể nhập file PDF ngay!`
                        });
                    }}
                />
            )}
        </div>
    );
}
