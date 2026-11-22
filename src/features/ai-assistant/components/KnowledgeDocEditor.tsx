import React, { useState, useRef } from 'react';
import {
    UploadCloud,
    Sparkles,
    Save,
    X,
    Image as ImageIcon,
    FileText,
    Loader2,
    Trash2,
    Calendar,
    Hash
} from 'lucide-react';
import {
    KNOWLEDGE_CATEGORIES,
    DEFAULT_DOCUMENT_VALID_UNTIL,
    type KnowledgeDocument,
    type KnowledgeSourceType
} from '../types/aiAssistantTypes';
import { parseUploadedDocumentFile } from '../utils/documentParser';
import { uploadKnowledgeImage, getSignedImageUrlsBatch } from '../services/knowledgeStorageService';
import { saveKnowledgeDocument } from '../services/knowledgeService';
import type { StoreItem } from '../../../core/lib/storage';
import RoleStoreScopeSelector from './RoleStoreScopeSelector';

function normalizeTag(raw: string): string {
    const cleaned = raw
        .trim()
        .toLowerCase()
        .replace(/^#+/, '')
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9_à-ỹ]/gi, '');
    return cleaned ? `#${cleaned}` : '';
}

interface Props {
    editingDoc?: KnowledgeDocument | null;
    availableStores: StoreItem[];
    availableTags?: string[];
    currentUserName: string;
    onSaved: () => void;
    onCancel: () => void;
    onToast: (msg: string) => void;
}

export default function KnowledgeDocEditor({
    editingDoc,
    availableStores,
    availableTags = [],
    currentUserName,
    onSaved,
    onCancel,
    onToast
}: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const extraImageInputRef = useRef<HTMLInputElement>(null);

    const [title, setTitle] = useState(editingDoc?.title || '');
    const [category, setCategory] = useState<string>(editingDoc?.category || KNOWLEDGE_CATEGORIES[0]);
    const [tags, setTags] = useState<string[]>(editingDoc?.tags || []);
    const [tagInput, setTagInput] = useState('');
    const [sourceType, setSourceType] = useState<KnowledgeSourceType>(editingDoc?.source_type || 'TEXT');
    const [rawContent, setRawContent] = useState(editingDoc?.raw_content || '');
    const [imagePaths, setImagePaths] = useState<string[]>(editingDoc?.image_paths || []);
    const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
    const [allowedRoles, setAllowedRoles] = useState<string[]>(editingDoc?.allowed_roles || ['ALL']);
    const [allowedStores, setAllowedStores] = useState<string[]>(editingDoc?.allowed_stores || ['ALL']);
    const [validUntil, setValidUntil] = useState<string>(
        editingDoc?.valid_until || DEFAULT_DOCUMENT_VALID_UNTIL
    );
    const [isParsingFile, setIsParsingFile] = useState(false);
    const [isUploadingImg, setIsUploadingImg] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    React.useEffect(() => {
        if (imagePaths.length > 0) {
            getSignedImageUrlsBatch(imagePaths).then(setPreviewUrls);
        }
    }, [imagePaths]);

    const handleUploadDocumentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';

        setIsParsingFile(true);
        try {
            const parsed = await parseUploadedDocumentFile(file);
            if (!title.trim()) {
                setTitle(file.name.replace(/\.[^.]+$/, ''));
            }
            setSourceType(parsed.sourceType);
            setRawContent((prev) => (prev.trim() ? `${prev.trim()}\n\n---\n\n${parsed.markdown}` : parsed.markdown));

            if (parsed.isImage) {
                const upRes = await uploadKnowledgeImage(file, 'docs');
                if (upRes.success && upRes.storagePath) {
                    setImagePaths((prev) => [...prev, upRes.storagePath!]);
                    onToast(`Đã đọc ảnh & lưu ảnh gốc (${upRes.sizeKb || 0} KB) lên Supabase Storage!`);
                } else {
                    onToast(`⚠️ Đã đọc chữ nhưng chưa lưu được ảnh gốc: ${upRes.error}`);
                }
            } else {
                onToast(`Đã bóc tách thành công file ${parsed.sourceType}! Hãy rà soát lại nội dung trước khi lưu.`);
            }
        } catch (err: any) {
            onToast(`⚠️ ${err?.message || 'Lỗi đọc file tài liệu'}`);
        } finally {
            setIsParsingFile(false);
        }
    };

    const handleUploadExtraImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        e.target.value = '';

        setIsUploadingImg(true);
        let added = 0;
        for (const f of files.slice(0, 5)) {
            const res = await uploadKnowledgeImage(f, 'docs');
            if (res.success && res.storagePath) {
                setImagePaths((prev) => [...prev, res.storagePath!]);
                added++;
            } else if (res.error) {
                onToast(`⚠️ ${res.error}`);
            }
        }
        if (added > 0) {
            onToast(`Đã nén và tải ${added} ảnh gốc lên Supabase Storage!`);
        }
        setIsUploadingImg(false);
    };

    const setDatePreset = (preset: '1M' | '3M' | 'YEAR_END' | 'DEFAULT') => {
        const now = new Date();
        if (preset === '1M') {
            now.setMonth(now.getMonth() + 1);
            setValidUntil(now.toISOString().slice(0, 10));
        } else if (preset === '3M') {
            now.setMonth(now.getMonth() + 3);
            setValidUntil(now.toISOString().slice(0, 10));
        } else if (preset === 'YEAR_END') {
            setValidUntil(`${now.getFullYear()}-12-31`);
        } else {
            setValidUntil(DEFAULT_DOCUMENT_VALID_UNTIL);
        }
    };

    const handleAddTag = (raw: string) => {
        const normalized = normalizeTag(raw);
        if (!normalized) return;
        if (!tags.includes(normalized)) {
            setTags((prev) => [...prev, normalized]);
        }
    };

    const handleAddTagFromInput = () => {
        if (!tagInput.trim()) return;
        const tokens = tagInput.split(/[,;\s]+/);
        tokens.forEach(handleAddTag);
        setTagInput('');
    };

    const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === ',' || e.key === ' ') {
            e.preventDefault();
            handleAddTagFromInput();
        }
    };

    const handleRemoveTag = (t: string) => {
        setTags((prev) => prev.filter((item) => item !== t));
    };

    const availableSuggestions = React.useMemo(() => {
        const set = new Set(tags);
        return (availableTags || []).filter((t) => !set.has(t)).slice(0, 6);
    }, [availableTags, tags]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !rawContent.trim()) {
            onToast('⚠️ Vui lòng nhập tiêu đề và nội dung tài liệu!');
            return;
        }
        setIsSaving(true);
        const res = await saveKnowledgeDocument({
            id: editingDoc?.id,
            title,
            category,
            source_type: sourceType,
            raw_content: rawContent,
            image_paths: imagePaths,
            allowed_roles: allowedRoles,
            allowed_stores: allowedStores,
            valid_until: validUntil,
            tags,
            is_active: editingDoc?.is_active ?? true,
            created_by: currentUserName
        });
        setIsSaving(false);

        if (!res.success) {
            onToast(`⚠️ Lỗi lưu tài liệu: ${res.error}`);
            return;
        }
        onToast(`Đã lưu tài liệu "${title}" (${res.chunkCount} phân đoạn tri thức)!`);
        onSaved();
    };

    return (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2 text-xs font-black text-slate-900 uppercase">
                    <FileText className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                    <span>{editingDoc ? 'Chỉnh Sửa Tài Liệu Tri Thức' : 'Nạp Tài Liệu / Ảnh Mới Vào Kho'}</span>
                </div>
                <button
                    type="button"
                    onClick={onCancel}
                    aria-label="Đóng trình soạn tài liệu"
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                    <X className="w-4 h-4" aria-hidden="true" />
                </button>
            </div>

            {/* Vùng nạp file đa định dạng */}
            <div className="p-3 bg-blue-50/60 border border-dashed border-blue-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs text-blue-900 space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                        <span>Tải lên đa nguồn (Word, Excel, PDF, Ảnh, Text)</span>
                    </div>
                    <p className="text-[11px] text-blue-800/85">
                        Hỗ trợ .docx, .xlsx, .pdf, .txt, .md và ảnh chụp .jpg/.png (tự động nén &amp; trích xuất chữ).
                    </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <input ref={fileInputRef} type="file" accept=".txt,.md,.csv,.xlsx,.xls,.docx,.pdf,image/*" className="hidden" onChange={handleUploadDocumentFile} />
                    <button
                        type="button"
                        disabled={isParsingFile}
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                        {isParsingFile ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" /> : <UploadCloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        <span>{isParsingFile ? 'Đang bóc tách...' : 'Chọn File / Ảnh'}</span>
                    </button>

                    <input ref={extraImageInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleUploadExtraImages} />
                    <button
                        type="button"
                        disabled={isUploadingImg}
                        onClick={() => extraImageInputRef.current?.click()}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        title="Đính kèm thêm hình ảnh gốc minh họa (không OCR lại chữ)"
                    >
                        {isUploadingImg ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" /> : <ImageIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />}
                        <span>+ Ảnh minh họa</span>
                    </button>
                </div>
            </div>

            {/* Tiêu đề & Danh mục */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="doc-title" className="block text-[11px] font-bold text-slate-700">Tiêu đề tài liệu: <span className="text-rose-500">*</span></label>
                    <input
                        id="doc-title"
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Ví dụ: Quy định thưởng thi đua ngành hàng Gia dụng T11..."
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white"
                    />
                </div>
                <div className="space-y-1">
                    <label htmlFor="doc-category" className="block text-[11px] font-bold text-slate-700">Chuyên mục:</label>
                    <select
                        id="doc-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        {KNOWLEDGE_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Hashtags (#tag) */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <label htmlFor="doc-tag-input" className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                        <span>Hashtags đa chiều (#tag):</span>
                    </label>
                    <span className="text-[10px] text-slate-500">
                        Nhấn <strong>Enter</strong>, <strong>dấu phẩy (,)</strong> hoặc <strong>cách (Space)</strong> để thêm tag
                    </span>
                </div>

                <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-xs select-none">#</span>
                        <input
                            id="doc-tag-input"
                            type="text"
                            value={tagInput}
                            onChange={(e) => setTagInput(e.target.value)}
                            onKeyDown={handleTagKeyDown}
                            placeholder="ví dụ: tragop, homecredit, tet2026..."
                            className="w-full pl-6 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={handleAddTagFromInput}
                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                    >
                        + Thêm tag
                    </button>
                </div>

                {/* Danh sách tag đã gắn */}
                {tags.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="text-[10px] font-bold text-slate-500">Đã gắn:</span>
                        {tags.map((t) => (
                            <span
                                key={t}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold"
                            >
                                <span>{t}</span>
                                <button
                                    type="button"
                                    onClick={() => handleRemoveTag(t)}
                                    className="p-0.5 hover:bg-blue-200/60 rounded text-blue-600 hover:text-rose-600 transition cursor-pointer"
                                    title={`Xóa tag ${t}`}
                                    aria-label={`Xóa tag ${t}`}
                                >
                                    <X className="w-3 h-3" aria-hidden="true" />
                                </button>
                            </span>
                        ))}
                    </div>
                )}

                {/* Gợi ý tag sẵn có */}
                {availableSuggestions.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap pt-0.5 text-[11px] text-slate-600">
                        <span className="text-[10px] text-slate-500">Gợi ý tag:</span>
                        {availableSuggestions.map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => handleAddTag(st)}
                                className="px-2 py-0.5 rounded-md bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 text-[10.5px] font-semibold transition cursor-pointer"
                            >
                                +{st}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Bộ chọn phân quyền 4 cấp & phạm vi ST */}
            <RoleStoreScopeSelector
                allowedRoles={allowedRoles}
                allowedStores={allowedStores}
                availableStores={availableStores}
                onChangeRoles={setAllowedRoles}
                onChangeStores={setAllowedStores}
            />

            {/* Cấu hình Thời Hạn Áp Dụng (valid_until) */}
            <div className="p-3 bg-amber-50/70 border border-amber-200/90 rounded-2xl space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label htmlFor="doc-valid-until" className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                        <span>Thời hạn áp dụng (HSD tài liệu):</span>
                        <span className="text-[10px] font-normal text-amber-800/80">(Tự động loại bỏ khỏi AI khi hết hạn)</span>
                    </label>
                    <div className="flex items-center gap-1 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setDatePreset('1M')}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-[10px] font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                        >
                            +1 Tháng
                        </button>
                        <button
                            type="button"
                            onClick={() => setDatePreset('3M')}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-[10px] font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                        >
                            +3 Tháng
                        </button>
                        <button
                            type="button"
                            onClick={() => setDatePreset('YEAR_END')}
                            className="px-2 py-0.5 rounded-md bg-white border border-amber-300 text-[10px] font-bold text-amber-900 hover:bg-amber-100 transition cursor-pointer"
                        >
                            Hết năm nay
                        </button>
                        <button
                            type="button"
                            onClick={() => setDatePreset('DEFAULT')}
                            className="px-2 py-0.5 rounded-md bg-amber-700 text-white text-[10px] font-bold hover:bg-amber-800 transition cursor-pointer"
                        >
                            Mặc định 2030
                        </button>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <input
                        id="doc-valid-until"
                        type="date"
                        value={validUntil}
                        onChange={(e) => setValidUntil(e.target.value)}
                        className="h-8 px-2.5 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    <span className="text-[10.5px] text-amber-950 font-medium">
                        {validUntil < new Date().toISOString().slice(0, 10) ? (
                            <span className="text-rose-600 font-bold">⚠️ Ngày đã chọn đã qua (tài liệu sẽ bị ẩn khỏi AI ngay)</span>
                        ) : (
                            <span>Còn hiệu lực đến hết ngày: <b>{validUntil.split('-').reverse().join('/')}</b></span>
                        )}
                    </span>
                </div>
            </div>

            {/* Xem trước ảnh đính kèm nếu có */}
            {imagePaths.length > 0 && (
                <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700 tabular-nums">Hình ảnh gốc đính kèm ({imagePaths.length}):</div>
                    <div className="flex items-center gap-2 flex-wrap">
                        {imagePaths.map((p, idx) => (
                            <div key={p + idx} className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
                                {previewUrls[p] ? (
                                    <img src={previewUrls[p]} alt={`Ảnh đính kèm #${idx + 1}`} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold text-slate-600 tabular-nums">Ảnh #{idx + 1}</div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setImagePaths((prev) => prev.filter((_, i) => i !== idx))}
                                    aria-label={`Gỡ ảnh đính kèm #${idx + 1}`}
                                    className="absolute top-1 right-1 w-6 h-6 flex items-center justify-center bg-rose-600 hover:bg-rose-700 text-white rounded-full shadow cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                                    title="Gỡ ảnh khỏi tài liệu"
                                >
                                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Nội dung văn bản Markdown */}
            <div className="space-y-1">
                <label htmlFor="doc-content" className="block text-[11px] font-bold text-slate-700">Nội dung chi tiết (hỗ trợ Markdown &amp; Bảng): <span className="text-rose-500">*</span></label>
                <textarea
                    id="doc-content"
                    required
                    rows={8}
                    value={rawContent}
                    onChange={(e) => setRawContent(e.target.value)}
                    placeholder="Dán nội dung quy định, hướng dẫn hoặc tải file phía trên để AI tự bóc tách vào đây..."
                    className="w-full p-3 bg-slate-50 border border-slate-300 rounded-2xl text-xs font-mono leading-relaxed text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:bg-white"
                />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                    type="button"
                    onClick={onCancel}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                    Hủy
                </button>
                <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1"
                >
                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" /> : <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>{isSaving ? 'Đang lưu Cloud...' : 'Lưu Kho Tri Thức'}</span>
                </button>
            </div>
        </form>
    );
}
