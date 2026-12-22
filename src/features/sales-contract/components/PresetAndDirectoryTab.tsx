import React, { useState } from 'react';
import { Building2, Check, MapPin, Plus, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import type { PartyInfo, SavedParty, SellerPreset } from '../types';
import { createEmptyPartyInfo } from '../services/salesContractService';

interface PresetAndDirectoryTabProps {
    isAdmin: boolean;
    sellerPresets: SellerPreset[];
    savedParties: SavedParty[];
    onApplySellerPreset: (preset: SellerPreset) => void;
    onApplySavedParty: (party: SavedParty) => void;
    onSavePreset: (preset: SellerPreset) => Promise<void>;
    onDeletePreset: (id: string) => Promise<void>;
    onDeleteSavedParty: (id: string) => Promise<void>;
}

export default function PresetAndDirectoryTab({
    isAdmin,
    sellerPresets,
    savedParties,
    onApplySellerPreset,
    onApplySavedParty,
    onSavePreset,
    onDeletePreset,
    onDeleteSavedParty
}: PresetAndDirectoryTabProps) {
    const [editingPreset, setEditingPreset] = useState<SellerPreset | null>(null);
    const [saving, setSaving] = useState(false);

    const startCreatePreset = () => {
        setEditingPreset({
            id: `preset-${Date.now()}`,
            regionName: '',
            contractPrefix: 'KD-DMX/HĐMB',
            isDefault: false,
            info: createEmptyPartyInfo()
        });
    };

    const handleSavePreset = async () => {
        if (!editingPreset || !editingPreset.regionName.trim() || !editingPreset.info.companyName.trim()) {
            return;
        }
        setSaving(true);
        try {
            await onSavePreset(editingPreset);
            setEditingPreset(null);
        } finally {
            setSaving(false);
        }
    };

    const updateEditingInfo = (field: keyof PartyInfo, val: string) => {
        if (!editingPreset) return;
        setEditingPreset({
            ...editingPreset,
            info: { ...editingPreset.info, [field]: val }
        });
    };

    return (
        <div className="space-y-4">
            {/* Gợi ý Bên Bán theo vùng miền */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            Thông tin Bên Bán gợi ý theo Vùng / Khu vực
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Admin cấu hình sẵn để người dùng chọn nhanh khi tạo hợp đồng.
                        </p>
                    </div>
                    {isAdmin && (
                        <button
                            type="button"
                            onClick={startCreatePreset}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            Thêm cấu hình vùng
                        </button>
                    )}
                </div>

                {editingPreset && isAdmin && (
                    <div className="mb-4 p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-900 flex items-center gap-1">
                                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                                Cấu hình Bên Bán theo khu vực (Admin)
                            </span>
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={Boolean(editingPreset.isDefault)}
                                    onChange={e =>
                                        setEditingPreset({ ...editingPreset, isDefault: e.target.checked })
                                    }
                                    className="rounded border-slate-300 text-emerald-600"
                                />
                                Đặt làm mặc định
                            </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Tên vùng / Khu vực *
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.regionName}
                                    onChange={e =>
                                        setEditingPreset({ ...editingPreset, regionName: e.target.value })
                                    }
                                    placeholder="VD: Cụm Bà Rịa - Vũng Tàu"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Tiền tố số hợp đồng
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.contractPrefix}
                                    onChange={e =>
                                        setEditingPreset({ ...editingPreset, contractPrefix: e.target.value })
                                    }
                                    placeholder="VD: KD-DMX/HĐMB"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Tên công ty Bên Bán *
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.info.companyName}
                                    onChange={e => updateEditingInfo('companyName', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Trụ sở đăng ký
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.info.registeredAddress}
                                    onChange={e => updateEditingInfo('registeredAddress', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Văn phòng điều hành / Siêu thị
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.info.operatingAddress}
                                    onChange={e => updateEditingInfo('operatingAddress', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Tên siêu thị bán hàng
                                </label>
                                <input
                                    type="text"
                                    value={editingPreset.info.storeName}
                                    onChange={e => updateEditingInfo('storeName', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Mã số thuế</label>
                                <input
                                    type="text"
                                    value={editingPreset.info.taxCode}
                                    onChange={e => updateEditingInfo('taxCode', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Điện thoại</label>
                                <input
                                    type="text"
                                    value={editingPreset.info.phoneFax}
                                    onChange={e => updateEditingInfo('phoneFax', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Số tài khoản</label>
                                <input
                                    type="text"
                                    value={editingPreset.info.bankAccount}
                                    onChange={e => updateEditingInfo('bankAccount', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Ngân hàng</label>
                                <input
                                    type="text"
                                    value={editingPreset.info.bankName}
                                    onChange={e => updateEditingInfo('bankName', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">Người đại diện</label>
                                <input
                                    type="text"
                                    value={editingPreset.info.representative}
                                    onChange={e => updateEditingInfo('representative', e.target.value)}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Chức vụ (bấm Enter để xuống dòng nếu kèm Giấy ủy quyền)
                                </label>
                                <textarea
                                    rows={2}
                                    value={editingPreset.info.representativeTitle}
                                    onChange={e => updateEditingInfo('representativeTitle', e.target.value)}
                                    placeholder={'VD: Giám Đốc Vùng\nTheo Giấy ủy quyền số ... ngày ...'}
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setEditingPreset(null)}
                                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700"
                            >
                                Hủy
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={handleSavePreset}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                {saving ? 'Đang lưu...' : 'Lưu cấu hình vùng'}
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {sellerPresets.map(preset => (
                        <div
                            key={preset.id}
                            className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between gap-2"
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-900">{preset.regionName}</span>
                                    {preset.isDefault && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                            Mặc định
                                        </span>
                                    )}
                                </div>
                                <div className="text-xs font-semibold text-blue-800 mt-1">{preset.info.companyName}</div>
                                <div className="text-[11px] text-slate-600 mt-0.5">
                                    MST: {preset.info.taxCode || '---'} • Tiền tố: {preset.contractPrefix}
                                </div>
                                {preset.info.registeredAddress && (
                                    <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                                        {preset.info.registeredAddress}
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                                <button
                                    type="button"
                                    onClick={() => onApplySellerPreset(preset)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                                >
                                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                    Áp dụng vào Bên Bán
                                </button>
                                {isAdmin && (
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setEditingPreset(preset)}
                                            className="px-2 py-1 rounded text-xs font-semibold text-slate-700 hover:bg-slate-200"
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onDeletePreset(preset.id)}
                                            className="p-1 rounded text-rose-600 hover:bg-rose-50"
                                            aria-label="Xóa cấu hình vùng"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Danh bạ đã lưu cá nhân */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-1">
                    <Building2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    Danh bạ Bên Mua / Bên Bán đã lưu ({savedParties.length})
                </h2>
                <p className="text-xs text-slate-500 mb-3">
                    Các thông tin bạn đã lưu từ form soạn thảo để tái sử dụng nhanh cho lần sau.
                </p>

                {savedParties.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                        Chưa có thông tin nào được lưu. Bạn có thể bấm nút <b>&ldquo;Lưu để dùng lại&rdquo;</b> ở khung Bên Mua hoặc Bên Bán.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {savedParties.map(party => (
                            <div
                                key={party.id}
                                className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-2"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-bold text-slate-900">{party.label}</span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                party.role === 'buyer'
                                                    ? 'bg-indigo-100 text-indigo-800'
                                                    : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {party.role === 'buyer' ? 'Bên Mua' : 'Bên Bán'}
                                        </span>
                                    </div>
                                    <div className="text-xs text-slate-700 mt-1">{party.info.companyName}</div>
                                    <div className="text-[11px] text-slate-500 mt-0.5">
                                        MST: {party.info.taxCode || '---'} • ĐD: {party.info.representative || '---'}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                    <button
                                        type="button"
                                        onClick={() => onApplySavedParty(party)}
                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100"
                                    >
                                        Nạp vào form
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (window.confirm(`Xóa "${party.label}" khỏi danh bạ đã lưu?`)) {
                                                void onDeleteSavedParty(party.id);
                                            }
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50"
                                        aria-label={`Xóa danh bạ ${party.label}`}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        Xóa
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
