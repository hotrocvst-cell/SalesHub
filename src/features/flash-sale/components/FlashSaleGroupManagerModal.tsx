import { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Save, Settings2, X } from 'lucide-react';
import type { FlashSaleGroupConfig } from '../types';

interface Props {
    isOpen: boolean;
    config: FlashSaleGroupConfig;
    activeGroups: string[];
    onClose: () => void;
    onSaveOrder: (newOrder: string[]) => Promise<void>;
    onRenameGroup: (oldName: string, newName: string) => Promise<void>;
}

export default function FlashSaleGroupManagerModal({
    isOpen,
    config,
    activeGroups,
    onClose,
    onSaveOrder,
    onRenameGroup
}: Props) {
    // Hợp nhất thứ tự đã lưu và các nhóm đang xuất hiện trong đợt hiện tại
    const initialList = (() => {
        const list = [...config.group_order];
        activeGroups.forEach(g => {
            if (g && !list.some(x => x.toLowerCase() === g.toLowerCase())) {
                list.push(g);
            }
        });
        return list;
    })();

    const [orderList, setOrderList] = useState<string[]>(initialList);
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [editName, setEditName] = useState<string>('');
    const [newGroupName, setNewGroupName] = useState<string>('');
    const [isSaving, setIsSaving] = useState<boolean>(false);

    if (!isOpen) return null;

    const moveItem = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= orderList.length) return;
        const next = [...orderList];
        const tmp = next[idx];
        next[idx] = next[target];
        next[target] = tmp;
        setOrderList(next);
    };

    const handleConfirmRename = async (idx: number) => {
        const oldName = orderList[idx];
        const trimmed = editName.trim();
        if (!trimmed || trimmed === oldName) {
            setEditingIndex(null);
            return;
        }
        setIsSaving(true);
        const next = orderList.map((g, i) => (i === idx ? trimmed : g));
        setOrderList(next);
        setEditingIndex(null);
        await onRenameGroup(oldName, trimmed);
        setIsSaving(false);
    };

    const handleAddGroup = () => {
        const trimmed = newGroupName.trim();
        if (!trimmed || orderList.some(g => g.toLowerCase() === trimmed.toLowerCase())) return;
        setOrderList(prev => [...prev, trimmed]);
        setNewGroupName('');
    };

    const handleSave = async () => {
        setIsSaving(true);
        await onSaveOrder(orderList);
        setIsSaving(false);
        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[85vh]">
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
                    <span className="text-sm font-black flex items-center gap-2">
                        <Settings2 className="w-4 h-4 text-amber-400" aria-hidden="true" />
                        <span>Quản trị Phân loại &amp; Thứ tự Nhóm hàng</span>
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className="p-1 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                <div className="p-4 space-y-3 overflow-y-auto flex-1">
                    <p className="text-[11px] text-slate-600 font-medium">
                        Sắp xếp thứ tự ưu tiên hiển thị trên Bảng và Poster (từ trên xuống dưới), hoặc bấm bút chì để đổi tên nhóm hàng.
                    </p>

                    <div className="space-y-1.5">
                        {orderList.map((groupName, idx) => (
                            <div
                                key={`${groupName}_${idx}`}
                                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50"
                            >
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <span className="w-5 h-5 rounded-md bg-slate-200 text-slate-700 text-[10px] font-black flex items-center justify-center shrink-0 tabular-nums">
                                        {idx + 1}
                                    </span>
                                    {editingIndex === idx ? (
                                        <input
                                            type="text"
                                            value={editName}
                                            onChange={e => setEditName(e.target.value)}
                                            className="flex-1 min-w-0 px-2 py-1 rounded-lg border border-amber-400 bg-white text-xs font-bold"
                                        />
                                    ) : (
                                        <span className="text-xs font-bold text-slate-900 truncate">{groupName}</span>
                                    )}
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    {editingIndex === idx ? (
                                        <>
                                            <button
                                                type="button"
                                                disabled={isSaving}
                                                onClick={() => handleConfirmRename(idx)}
                                                aria-label="Lưu tên nhóm"
                                                className="p-1 rounded-lg bg-emerald-600 text-white cursor-pointer"
                                            >
                                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingIndex(null)}
                                                aria-label="Hủy"
                                                className="p-1 rounded-lg bg-slate-200 text-slate-700 cursor-pointer"
                                            >
                                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setEditingIndex(idx);
                                                    setEditName(groupName);
                                                }}
                                                aria-label={`Đổi tên ${groupName}`}
                                                title="Đổi tên nhóm"
                                                className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                                            >
                                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === 0}
                                                onClick={() => moveItem(idx, -1)}
                                                aria-label="Đưa lên"
                                                title="Đưa lên"
                                                className="p-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-slate-700 cursor-pointer"
                                            >
                                                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={idx === orderList.length - 1}
                                                onClick={() => moveItem(idx, 1)}
                                                aria-label="Đưa xuống"
                                                title="Đưa xuống"
                                                className="p-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-slate-700 cursor-pointer"
                                            >
                                                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                        <input
                            type="text"
                            value={newGroupName}
                            onChange={e => setNewGroupName(e.target.value)}
                            placeholder="Thêm nhóm hàng mới..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                        />
                        <button
                            type="button"
                            onClick={handleAddGroup}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
                        >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Thêm</span>
                        </button>
                    </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                    >
                        Đóng
                    </button>
                    <button
                        type="button"
                        disabled={isSaving}
                        onClick={handleSave}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer shadow-xs"
                    >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isSaving ? 'Đang lưu...' : 'Lưu thứ tự nhóm'}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
