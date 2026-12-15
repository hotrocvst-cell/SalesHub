import React, { useMemo, useState } from 'react';
import {
    Filter,
    Plus,
    X,
    Trash2,
    Bookmark,
    BookmarkPlus,
    RotateCcw,
    History,
    Check
} from 'lucide-react';
import type {
    TransferFilterKeyword,
    TransferFilterPreset,
    TransferFilterTrashItem
} from '../types';

export interface UndoBannerState {
    message: string;
    onUndo: () => void;
}

interface TransferFilterPanelProps {
    keywords: TransferFilterKeyword[];
    presets: TransferFilterPreset[];
    trash: TransferFilterTrashItem[];
    activePresetId: string | null;
    undoBanner: UndoBannerState | null;
    onDismissUndo: () => void;
    onAddKeywords: (rawInput: string) => void;
    onToggleKeyword: (id: string) => void;
    onRemoveKeyword: (id: string) => void;
    onClearAllKeywords: () => void;
    onSavePreset: (name: string) => void;
    onUpdatePreset: (presetId: string) => void;
    onApplyPreset: (preset: TransferFilterPreset) => void;
    onDeletePreset: (presetId: string) => void;
    onRestoreTrashItem: (trashId: string) => void;
    onRemoveTrashItem: (trashId: string) => void;
    onClearTrash: () => void;
}

function formatTrashTime(iso: string): string {
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '';
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const mo = String(d.getMonth() + 1).padStart(2, '0');
        return `${hh}:${mm} ${dd}/${mo}`;
    } catch {
        return '';
    }
}

export default function TransferFilterPanel({
    keywords,
    presets,
    trash,
    activePresetId,
    undoBanner,
    onDismissUndo,
    onAddKeywords,
    onToggleKeyword,
    onRemoveKeyword,
    onClearAllKeywords,
    onSavePreset,
    onUpdatePreset,
    onApplyPreset,
    onDeletePreset,
    onRestoreTrashItem,
    onRemoveTrashItem,
    onClearTrash
}: TransferFilterPanelProps) {
    const [keywordInput, setKeywordInput] = useState('');
    const [isSavingPreset, setIsSavingPreset] = useState(false);
    const [presetNameInput, setPresetNameInput] = useState('');
    const [showTrash, setShowTrash] = useState(false);

    const activeFilterCount = useMemo(
        () => keywords.filter((k) => k.enabled && k.keyword.trim()).length,
        [keywords]
    );

    const activePreset = useMemo(
        () => presets.find((p) => p.id === activePresetId) || null,
        [presets, activePresetId]
    );

    const isActivePresetModified = useMemo(() => {
        if (!activePreset) return false;
        if (activePreset.keywords.length !== keywords.length) return true;
        return activePreset.keywords.some((pk, idx) => {
            const cur = keywords[idx];
            return !cur || cur.keyword !== pk.keyword || cur.enabled !== pk.enabled;
        });
    }, [activePreset, keywords]);

    const handleSubmitKeywords = () => {
        if (!keywordInput.trim()) return;
        onAddKeywords(keywordInput);
        setKeywordInput('');
    };

    const handleSubmitPreset = () => {
        const trimmed = presetNameInput.trim();
        if (!trimmed || keywords.length === 0) return;
        onSavePreset(trimmed);
        setPresetNameInput('');
        setIsSavingPreset(false);
    };

    return (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 space-y-2.5">
            {/* Tiêu đề khối lọc */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Filter className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    <span>Lọc theo cụm từ trong tên ST</span>
                </h2>
                <div className="flex items-center gap-2">
                    {keywords.length > 0 && (
                        <span className="text-xs font-semibold text-slate-500 tabular-nums">
                            Đang bật {activeFilterCount}/{keywords.length}
                        </span>
                    )}
                    {trash.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setShowTrash((v) => !v)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                showTrash
                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <History className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Khôi phục ({trash.length})</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Thanh bộ cụm từ lọc đã lưu */}
            <div className="rounded-xl bg-slate-50/80 border border-slate-200/80 p-2 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1">
                        <Bookmark className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Bộ cụm từ đã lưu ({presets.length})</span>
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {activePreset && isActivePresetModified && keywords.length > 0 && (
                            <button
                                type="button"
                                onClick={() => onUpdatePreset(activePreset.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                            >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>Cập nhật &ldquo;{activePreset.name}&rdquo;</span>
                            </button>
                        )}
                        {keywords.length > 0 && !isSavingPreset && (
                            <button
                                type="button"
                                onClick={() => setIsSavingPreset(true)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 transition-colors"
                            >
                                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Lưu bộ lọc</span>
                            </button>
                        )}
                    </div>
                </div>

                {isSavingPreset && (
                    <div className="flex items-center gap-1.5">
                        <input
                            type="text"
                            value={presetNameInput}
                            onChange={(e) => setPresetNameInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSubmitPreset();
                                } else if (e.key === 'Escape') {
                                    setIsSavingPreset(false);
                                    setPresetNameInput('');
                                }
                            }}
                            placeholder="Nhập tên bộ lọc (vd: Cụm 290, Ca sáng...)"
                            autoFocus
                            className="flex-1 min-w-0 rounded-lg border border-indigo-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <button
                            type="button"
                            onClick={handleSubmitPreset}
                            disabled={!presetNameInput.trim()}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0"
                        >
                            Lưu
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setIsSavingPreset(false);
                                setPresetNameInput('');
                            }}
                            className="px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors shrink-0"
                        >
                            Hủy
                        </button>
                    </div>
                )}

                {presets.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                        Chưa có bộ lọc nào. Thêm cụm từ bên dưới rồi bấm &ldquo;Lưu bộ lọc&rdquo; để dùng lại nhanh.
                    </p>
                ) : (
                    <div className="flex flex-wrap gap-1.5">
                        {presets.map((preset) => {
                            const isActive = preset.id === activePresetId;
                            return (
                                <div
                                    key={preset.id}
                                    className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                        isActive
                                            ? 'bg-indigo-600 text-white border-indigo-600'
                                            : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-300'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => onApplyPreset(preset)}
                                        className="text-left inline-flex items-center gap-1"
                                        title={`Áp dụng bộ lọc "${preset.name}" (${preset.keywords.length} cụm từ)`}
                                    >
                                        <span>{preset.name}</span>
                                        <span
                                            className={`text-[10px] px-1 rounded tabular-nums ${
                                                isActive
                                                    ? 'bg-white/20 text-white'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {preset.keywords.length}
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onDeletePreset(preset.id)}
                                        aria-label={`Xóa bộ lọc ${preset.name}`}
                                        className={`p-0.5 rounded transition-colors ${
                                            isActive ? 'hover:bg-white/20' : 'hover:bg-slate-100 text-slate-500'
                                        }`}
                                    >
                                        <X className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Thanh hoàn tác nhanh khi vừa xóa nhầm */}
            {undoBanner && (
                <div
                    role="status"
                    className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-950"
                >
                    <span className="font-medium truncate">{undoBanner.message}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={undoBanner.onUndo}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 transition-colors"
                        >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Hoàn tác</span>
                        </button>
                        <button
                            type="button"
                            onClick={onDismissUndo}
                            aria-label="Đóng thông báo hoàn tác"
                            className="p-1 rounded-lg text-amber-800 hover:bg-amber-200/60"
                        >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            )}

            {/* Khung khôi phục các mục đã xóa */}
            {showTrash && trash.length > 0 && (
                <div className="rounded-xl bg-amber-50/50 border border-amber-200/90 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-950 inline-flex items-center gap-1">
                            <History className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                            <span>Lịch sử đã xóa gần đây</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => {
                                onClearTrash();
                                setShowTrash(false);
                            }}
                            className="text-[11px] font-semibold text-rose-700 hover:text-rose-800"
                        >
                            Dọn sạch
                        </button>
                    </div>

                    <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                        {trash.map((item) => (
                            <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 rounded-lg bg-white border border-amber-200/70 px-2.5 py-1.5 text-xs"
                            >
                                <div className="min-w-0">
                                    <div className="font-semibold text-slate-800 truncate">
                                        {item.label}
                                    </div>
                                    <div className="text-[11px] text-slate-500 tabular-nums">
                                        {item.type === 'preset'
                                            ? 'Bộ lọc đã lưu'
                                            : item.type === 'batch'
                                              ? 'Danh sách cụm từ'
                                              : 'Cụm từ đơn'}{' '}
                                        • {formatTrashTime(item.deletedAt)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => onRestoreTrashItem(item.id)}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600 text-white font-bold hover:bg-emerald-700 transition-colors"
                                    >
                                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                        <span>Khôi phục</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onRemoveTrashItem(item.id)}
                                        aria-label={`Xóa vĩnh viễn ${item.label}`}
                                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                    >
                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Ô nhập thêm cụm từ */}
            <div className="flex gap-2 items-start">
                <textarea
                    rows={2}
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleSubmitKeywords();
                        }
                    }}
                    placeholder="Dán danh sách mỗi dòng 1 cụm từ (vd: HCM_BRI), hoặc cách nhau dấu phẩy..."
                    className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-y"
                />
                <button
                    type="button"
                    onClick={handleSubmitKeywords}
                    disabled={!keywordInput.trim()}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors shrink-0"
                >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Thêm</span>
                </button>
            </div>

            {/* Danh sách chip cụm từ */}
            {keywords.length === 0 ? (
                <p className="text-xs text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-xl px-3 py-2.5">
                    Chưa cấu hình cụm từ lọc — hệ thống đang hiển thị toàn bộ danh sách ST trong file.
                </p>
            ) : (
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-0.5">
                    {keywords.map((item) => (
                        <div
                            key={item.id}
                            className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                                item.enabled
                                    ? 'bg-blue-50 text-blue-900 border-blue-300'
                                    : 'bg-slate-100 text-slate-500 border-slate-200 line-through'
                            }`}
                        >
                            <button
                                type="button"
                                onClick={() => onToggleKeyword(item.id)}
                                className="text-left hover:opacity-80"
                                title={
                                    item.enabled
                                        ? 'Bấm để tạm tắt lọc từ khóa này'
                                        : 'Bấm để bật lọc'
                                }
                            >
                                {item.keyword}
                            </button>
                            <button
                                type="button"
                                onClick={() => onRemoveKeyword(item.id)}
                                aria-label={`Xóa từ khóa ${item.keyword}`}
                                className="p-0.5 rounded hover:bg-black/10"
                            >
                                <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {keywords.length > 0 && (
                <div className="flex items-center justify-between pt-0.5 text-xs">
                    <span className="text-slate-500">
                        Bấm vào chip để bật/tắt nhanh từ khóa
                    </span>
                    <button
                        type="button"
                        onClick={onClearAllKeywords}
                        className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-semibold"
                    >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Xóa tất cả</span>
                    </button>
                </div>
            )}
        </section>
    );
}
