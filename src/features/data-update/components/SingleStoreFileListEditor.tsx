import React from 'react';
import { Plus, Store, Trash2, X } from 'lucide-react';
import type { StoreItem } from '../../../core/lib/storage';
import { formatStoreDisplayName } from '../../../core/lib/formatters';
import type { SingleStoreEmulationEntry } from '../types/ocrTypes';

interface Props {
    idPrefix: string;
    theme: 'blue' | 'purple' | 'amber';
    entries: SingleStoreEmulationEntry[];
    selectableStores: StoreItem[];
    onChange: (next: SingleStoreEmulationEntry[]) => void;
    addFileLabel: string;
    addStoreLabel: string;
}

const THEME_STYLES = {
    blue: {
        cardBorder: 'border-blue-200/90',
        storeIcon: 'text-blue-600',
        selectText: 'text-blue-950 bg-blue-50/60 border-blue-300 focus:ring-blue-500',
        fileRow: 'bg-blue-50/50 border-blue-200',
        uploadLabel: 'border-blue-300 hover:border-blue-500 hover:bg-blue-50 text-blue-800',
        addStoreBtn: 'bg-blue-50 hover:bg-blue-100 border-blue-300 text-blue-900',
    },
    purple: {
        cardBorder: 'border-purple-200/90',
        storeIcon: 'text-purple-600',
        selectText: 'text-purple-950 bg-purple-50/60 border-purple-300 focus:ring-purple-500',
        fileRow: 'bg-purple-50/50 border-purple-200',
        uploadLabel: 'border-purple-300 hover:border-purple-500 hover:bg-purple-50 text-purple-800',
        addStoreBtn: 'bg-purple-50 hover:bg-purple-100 border-purple-300 text-purple-900',
    },
    amber: {
        cardBorder: 'border-amber-200/90',
        storeIcon: 'text-amber-600',
        selectText: 'text-amber-950 bg-amber-50/60 border-amber-300 focus:ring-amber-500',
        fileRow: 'bg-amber-50/50 border-amber-200',
        uploadLabel: 'border-amber-300 hover:border-amber-500 hover:bg-amber-50 text-amber-800',
        addStoreBtn: 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900',
    },
};

export default function SingleStoreFileListEditor({
    idPrefix,
    theme,
    entries,
    selectableStores,
    onChange,
    addFileLabel,
    addStoreLabel,
}: Props) {
    const t = THEME_STYLES[theme];

    const handleAddStore = () => {
        const usedNames = new Set(entries.map(e => e.storeName));
        const nextStore = selectableStores.find(s => !usedNames.has(s.name)) || selectableStores[0];
        if (!nextStore) return;
        onChange([...entries, { storeName: nextStore.name, files: [] }]);
    };

    const handleRemoveStore = (idx: number) => {
        if (entries.length <= 1) return;
        onChange(entries.filter((_, i) => i !== idx));
    };

    const handleUpdateStoreName = (idx: number, storeName: string) => {
        onChange(entries.map((e, i) => (i === idx ? { ...e, storeName } : e)));
    };

    const handleAddFiles = (idx: number, fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        const added = Array.from(fileList);
        onChange(entries.map((e, i) => (i === idx ? { ...e, files: [...e.files, ...added] } : e)));
    };

    const handleRemoveFile = (idx: number, fileIdx: number) => {
        onChange(
            entries.map((e, i) =>
                i === idx ? { ...e, files: e.files.filter((_, fi) => fi !== fileIdx) } : e
            )
        );
    };

    return (
        <div className="space-y-2.5">
            {entries.map((entry, entryIdx) => {
                const inputId = `${idPrefix}-${entryIdx}`;
                return (
                    <div
                        key={entryIdx}
                        className={`bg-white border ${t.cardBorder} rounded-xl p-2.5 space-y-2 shadow-2xs`}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                <Store className={`w-3.5 h-3.5 ${t.storeIcon} shrink-0`} aria-hidden="true" />
                                <span className="text-[11px] font-bold text-slate-700 shrink-0">ST:</span>
                                <select
                                    value={entry.storeName}
                                    onChange={e => handleUpdateStoreName(entryIdx, e.target.value)}
                                    className={`text-xs font-bold border rounded-lg px-2 py-1 w-full focus:outline-none focus:ring-1 cursor-pointer truncate ${t.selectText}`}
                                >
                                    {selectableStores.length > 0 ? (
                                        selectableStores.map(st => (
                                            <option key={st.id || st.code || st.name} value={st.name}>
                                                {formatStoreDisplayName(st.name)}
                                            </option>
                                        ))
                                    ) : (
                                        <option value={entry.storeName || ''}>
                                            {entry.storeName ? formatStoreDisplayName(entry.storeName) : 'Chọn ST...'}
                                        </option>
                                    )}
                                </select>
                            </div>

                            {entries.length > 1 && (
                                <button
                                    type="button"
                                    onClick={() => handleRemoveStore(entryIdx)}
                                    aria-label="Xóa ST khỏi danh sách"
                                    className="p-1 text-slate-500 hover:text-rose-700 rounded-lg hover:bg-rose-50 transition cursor-pointer"
                                    title="Xóa ST này"
                                >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        <input
                            id={inputId}
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={e => {
                                handleAddFiles(entryIdx, e.target.files);
                                e.target.value = '';
                            }}
                        />

                        {entry.files && entry.files.length > 0 && (
                            <div className="max-h-20 overflow-y-auto space-y-1 pr-1">
                                {entry.files.map((file, fIdx) => (
                                    <div
                                        key={`${file.name}-${fIdx}`}
                                        className={`${t.fileRow} border rounded-md px-2 py-0.5 flex items-center justify-between gap-1 text-[10.5px]`}
                                    >
                                        <span className="truncate text-slate-800 font-medium" title={file.name}>
                                            #{fIdx + 1}. {file.name}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveFile(entryIdx, fIdx)}
                                            aria-label={`Xóa ảnh ${file.name}`}
                                            className="text-slate-500 hover:text-rose-700 transition cursor-pointer p-0.5"
                                        >
                                            <X className="w-3 h-3" aria-hidden="true" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <label
                            htmlFor={inputId}
                            className={`w-full py-1.5 px-2 border border-dashed ${t.uploadLabel} rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer`}
                        >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                                {entry.files && entry.files.length > 0
                                    ? `Thêm ảnh (${entry.files.length} ảnh)...`
                                    : addFileLabel}
                            </span>
                        </label>
                    </div>
                );
            })}

            {selectableStores.length > entries.length && (
                <button
                    type="button"
                    onClick={handleAddStore}
                    className={`w-full py-1.5 px-3 border ${t.addStoreBtn} rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs`}
                >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{addStoreLabel}</span>
                </button>
            )}
        </div>
    );
}
