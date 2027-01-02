import { useState } from 'react';
import {
    AlertTriangle,
    ArrowDown,
    ArrowUp,
    Plus,
    RotateCcw,
    Save,
    Trash2,
    X
} from 'lucide-react';
import {
    DEFAULT_TEMPLATE_CONFIG,
    type SalesClosingTemplateConfig,
    type TemplateFieldConfig,
    cloneTemplate
} from '../types';

interface TemplateEditorModalProps {
    open: boolean;
    storeName: string;
    initialConfig: SalesClosingTemplateConfig;
    isSaving: boolean;
    onClose: () => void;
    onSave: (config: SalesClosingTemplateConfig) => Promise<void> | void;
}

function createFieldKey(prefix: 'pay' | 'addon'): string {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

export function TemplateEditorModal({
    open,
    storeName,
    initialConfig,
    isSaving,
    onClose,
    onSave
}: TemplateEditorModalProps) {
    const [draft, setDraft] = useState<SalesClosingTemplateConfig>(() => cloneTemplate(initialConfig));
    const [section, setSection] = useState<'addon' | 'payment' | 'text'>('addon');

    if (!open) return null;

    const updateField = (
        listKey: 'paymentFields' | 'addonFields',
        idx: number,
        patch: Partial<TemplateFieldConfig>
    ) => {
        setDraft((prev) => ({
            ...prev,
            [listKey]: prev[listKey].map((item, i) => (i === idx ? { ...item, ...patch } : item))
        }));
    };

    const moveField = (listKey: 'paymentFields' | 'addonFields', idx: number, dir: -1 | 1) => {
        setDraft((prev) => {
            const target = idx + dir;
            if (target < 0 || target >= prev[listKey].length) return prev;
            const copy = [...prev[listKey]];
            const [moved] = copy.splice(idx, 1);
            copy.splice(target, 0, moved);
            return { ...prev, [listKey]: copy };
        });
    };

    const removeField = (listKey: 'paymentFields' | 'addonFields', idx: number) => {
        setDraft((prev) => {
            if (prev[listKey].length <= 1) return prev;
            return {
                ...prev,
                [listKey]: prev[listKey].filter((_, i) => i !== idx)
            };
        });
    };

    const addField = (listKey: 'paymentFields' | 'addonFields') => {
        const isPay = listKey === 'paymentFields';
        const newField: TemplateFieldConfig = {
            key: createFieldKey(isPay ? 'pay' : 'addon'),
            emoji: isPay ? '🔹' : '➕',
            label: isPay ? 'Mục mới' : 'NGÀNH MỚI',
            shortLabel: isPay ? 'Mục mới' : 'Mới',
            messageLabel: isPay ? '🔹 Mục mới:' : '➕ NGÀNH MỚI:',
            placeholder: 'VD: 1 / Có',
            enabled: true
        };
        setDraft((prev) => ({
            ...prev,
            [listKey]: [...prev[listKey], newField]
        }));
    };

    const handleResetDefault = () => {
        setDraft(cloneTemplate(DEFAULT_TEMPLATE_CONFIG));
    };

    const activeListKey = section === 'payment' ? 'paymentFields' : 'addonFields';

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tpl-editor-title"
        >
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
                    <div>
                        <h2 id="tpl-editor-title" className="text-sm sm:text-base font-black text-slate-900">
                            Cấu hình mẫu báo cáo chốt sale
                        </h2>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                            Áp dụng chung toàn ST <span className="font-bold text-slate-800">{storeName || 'Mặc định'}</span>{' '}
                            (lưu trên Supabase Cloud — sửa 1 lần, mọi máy tự nhận mẫu mới).
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="px-4 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto">
                    <button
                        type="button"
                        onClick={() => setSection('addon')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                            section === 'addon'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                    >
                        Bán kèm ({draft.addonFields.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setSection('payment')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                            section === 'payment'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                    >
                        Thanh toán ({draft.paymentFields.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setSection('text')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                            section === 'text'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                    >
                        Ngưỡng & Câu chữ
                    </button>
                </div>

                {/* Body */}
                <div className="p-4 overflow-y-auto flex-1 space-y-2.5">
                    {section === 'text' ? (
                        <div className="space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">
                                        Tiêu đề nhóm bán kèm
                                    </span>
                                    <input
                                        type="text"
                                        value={draft.addonSectionTitle}
                                        onChange={(e) =>
                                            setDraft((p) => ({ ...p, addonSectionTitle: e.target.value }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">
                                        Ngưỡng cảnh báo ngành hàng (đạt dưới N)
                                    </span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={20}
                                        value={draft.minAchievedThreshold}
                                        onChange={(e) =>
                                            setDraft((p) => ({
                                                ...p,
                                                minAchievedThreshold: Math.max(0, Number(e.target.value) || 0)
                                            }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-bold text-slate-900 tabular-nums"
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">Nhãn dòng Đạt</span>
                                    <input
                                        type="text"
                                        value={draft.achievedLabel}
                                        onChange={(e) =>
                                            setDraft((p) => ({ ...p, achievedLabel: e.target.value }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">Đơn vị đếm</span>
                                    <input
                                        type="text"
                                        value={draft.achievedUnit}
                                        onChange={(e) =>
                                            setDraft((p) => ({ ...p, achievedUnit: e.target.value }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">Nhãn dòng PMH</span>
                                    <input
                                        type="text"
                                        value={draft.pmhLabel}
                                        onChange={(e) => setDraft((p) => ({ ...p, pmhLabel: e.target.value }))}
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                                    />
                                </label>
                                <label className="block">
                                    <span className="text-[11px] font-bold text-slate-700">
                                        Tiêu đề Sử dụng khai thác
                                    </span>
                                    <input
                                        type="text"
                                        value={draft.pmhUsageTitle}
                                        onChange={(e) =>
                                            setDraft((p) => ({ ...p, pmhUsageTitle: e.target.value }))
                                        }
                                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                                    />
                                </label>
                            </div>

                            <label className="block">
                                <span className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Nội dung cảnh báo khi đạt dưới ngưỡng</span>
                                </span>
                                <textarea
                                    rows={3}
                                    value={draft.warningText}
                                    onChange={(e) =>
                                        setDraft((p) => ({ ...p, warningText: e.target.value }))
                                    }
                                    className="mt-1 w-full rounded-lg border border-amber-300 bg-amber-50/40 px-2.5 py-2 text-xs text-slate-900"
                                />
                            </label>
                        </div>
                    ) : (
                        <>
                            {draft[activeListKey].map((field, idx) => (
                                <div
                                    key={field.key}
                                    className={`rounded-xl border p-2.5 space-y-2 ${
                                        field.enabled
                                            ? 'border-slate-200 bg-white'
                                            : 'border-slate-200 bg-slate-50 opacity-65'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={field.enabled}
                                                onChange={(e) =>
                                                    updateField(activeListKey, idx, {
                                                        enabled: e.target.checked
                                                    })
                                                }
                                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />
                                            <span>
                                                {field.emoji} {field.label}
                                            </span>
                                        </label>

                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => moveField(activeListKey, idx, -1)}
                                                disabled={idx === 0}
                                                aria-label="Đưa lên"
                                                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                                            >
                                                <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => moveField(activeListKey, idx, 1)}
                                                disabled={idx === draft[activeListKey].length - 1}
                                                aria-label="Đưa xuống"
                                                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
                                            >
                                                <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => removeField(activeListKey, idx)}
                                                disabled={draft[activeListKey].length <= 1}
                                                aria-label="Xóa mục"
                                                className="p-1 rounded text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-12 gap-2">
                                        <input
                                            type="text"
                                            value={field.emoji}
                                            onChange={(e) =>
                                                updateField(activeListKey, idx, { emoji: e.target.value })
                                            }
                                            placeholder="Icon"
                                            aria-label="Emoji"
                                            className="col-span-2 rounded-lg border border-slate-300 px-2 py-1.5 text-xs text-center"
                                        />
                                        <input
                                            type="text"
                                            value={field.label}
                                            onChange={(e) =>
                                                updateField(activeListKey, idx, {
                                                    label: e.target.value,
                                                    shortLabel: e.target.value
                                                })
                                            }
                                            placeholder="Tên hiển thị"
                                            aria-label="Tên hiển thị"
                                            className="col-span-5 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold"
                                        />
                                        <input
                                            type="text"
                                            value={field.messageLabel}
                                            onChange={(e) =>
                                                updateField(activeListKey, idx, {
                                                    messageLabel: e.target.value
                                                })
                                            }
                                            placeholder="Nhãn trong tin nhắn"
                                            aria-label="Nhãn trong tin nhắn"
                                            className="col-span-5 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                                        />
                                    </div>
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={() => addField(activeListKey)}
                                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-blue-300 bg-blue-50/70 hover:bg-blue-100 text-blue-700 py-2 text-xs font-bold"
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                <span>
                                    {activeListKey === 'addonFields'
                                        ? 'Thêm mục bán kèm'
                                        : 'Thêm mục thanh toán'}
                                </span>
                            </button>
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={handleResetDefault}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-200/70"
                    >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Khôi phục mặc định</span>
                    </button>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            Hủy
                        </button>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onSave(draft)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-extrabold"
                        >
                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isSaving ? 'Đang lưu...' : 'Lưu mẫu lên Cloud'}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
