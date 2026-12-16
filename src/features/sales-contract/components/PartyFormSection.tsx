import React, { useState } from 'react';
import { BookmarkPlus, Building2, ChevronDown, ChevronUp, MapPin, RotateCcw, Store } from 'lucide-react';
import type { PartyInfo, SavedParty, SellerPreset } from '../types';

interface PartyFormSectionProps {
    role: 'seller' | 'buyer';
    title: string;
    value: PartyInfo;
    onChange: (next: PartyInfo) => void;
    onReset: () => void;
    onSaveToDirectory: (label: string) => void;
    savedParties: SavedParty[];
    sellerPresets?: SellerPreset[];
    onApplySellerPreset?: (preset: SellerPreset) => void;
    onApplySavedParty: (party: SavedParty) => void;
}

export default function PartyFormSection({
    role,
    title,
    value,
    onChange,
    onReset,
    onSaveToDirectory,
    savedParties,
    sellerPresets = [],
    onApplySellerPreset,
    onApplySavedParty
}: PartyFormSectionProps) {
    const [showExtraFields, setShowExtraFields] = useState(false);
    const [saveLabel, setSaveLabel] = useState('');
    const [showSaveBox, setShowSaveBox] = useState(false);

    const updateField = (field: keyof PartyInfo, fieldVal: string) => {
        onChange({ ...value, [field]: fieldVal });
    };

    const handleSaveSubmit = () => {
        const label = saveLabel.trim() || value.companyName.trim() || value.representative.trim();
        if (!label) return;
        onSaveToDirectory(label);
        setSaveLabel('');
        setShowSaveBox(false);
    };

    const isSeller = role === 'seller';
    const theme = isSeller
        ? {
              cardBorder: 'border-emerald-300',
              headerBg: 'bg-emerald-50 border-b border-emerald-200',
              iconBox: 'bg-emerald-600 text-white',
              titleColor: 'text-emerald-950'
          }
        : {
              cardBorder: 'border-indigo-300',
              headerBg: 'bg-indigo-50 border-b border-indigo-200',
              iconBox: 'bg-indigo-600 text-white',
              titleColor: 'text-indigo-950'
          };

    return (
        <div className={`bg-white rounded-xl border ${theme.cardBorder} shadow-sm overflow-hidden`}>
            <div className={`px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 ${theme.headerBg}`}>
                <h3 className={`text-sm font-bold flex items-center gap-2 ${theme.titleColor}`}>
                    <span className={`w-6 h-6 rounded-lg inline-flex items-center justify-center ${theme.iconBox}`}>
                        {isSeller ? (
                            <Store className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                    </span>
                    {title}
                </h3>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={() => {
                            setSaveLabel(value.companyName || '');
                            setShowSaveBox(prev => !prev);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white text-blue-700 hover:bg-blue-50 border border-blue-200 transition-colors"
                    >
                        <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        Lưu để dùng lại
                    </button>
                    <button
                        type="button"
                        onClick={onReset}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium bg-white/90 text-slate-600 hover:bg-white border border-slate-200 transition-colors"
                        title="Xóa trắng thông tin"
                    >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                </div>
            </div>

            <div className="p-3 sm:p-4">

            {showSaveBox && (
                <div className="mb-3 p-2.5 rounded-lg bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row gap-2">
                    <input
                        type="text"
                        value={saveLabel}
                        onChange={e => setSaveLabel(e.target.value)}
                        placeholder="Nhập tên gợi nhớ (VD: Công ty ABC - Vũng Tàu)"
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-blue-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex gap-1.5">
                        <button
                            type="button"
                            onClick={handleSaveSubmit}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700"
                        >
                            Xác nhận lưu
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowSaveBox(false)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-300 text-slate-700 hover:bg-slate-50"
                        >
                            Hủy
                        </button>
                    </div>
                </div>
            )}

            {/* Gợi ý nhanh */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                {role === 'seller' && sellerPresets.length > 0 && onApplySellerPreset && (
                    <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            <MapPin className="w-3 h-3 inline mr-1 text-emerald-600" aria-hidden="true" />
                            Gợi ý Bên Bán theo Vùng / Khu vực
                        </label>
                        <select
                            defaultValue=""
                            onChange={e => {
                                const found = sellerPresets.find(p => p.id === e.target.value);
                                if (found) onApplySellerPreset(found);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-emerald-300 bg-emerald-50/40 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                            <option value="">-- Chọn cấu hình vùng miền --</option>
                            {sellerPresets.map(preset => (
                                <option key={preset.id} value={preset.id}>
                                    {preset.regionName} {preset.isDefault ? '(Mặc định)' : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {savedParties.length > 0 && (
                    <div className={role === 'buyer' ? 'sm:col-span-2' : ''}>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Chọn nhanh từ danh bạ đã lưu ({savedParties.length})
                        </label>
                        <select
                            defaultValue=""
                            onChange={e => {
                                const found = savedParties.find(p => p.id === e.target.value);
                                if (found) onApplySavedParty(found);
                            }}
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="">-- Chọn từ danh bạ đã lưu --</option>
                            {savedParties.map(party => (
                                <option key={party.id} value={party.id}>
                                    {party.label} {party.info.taxCode ? `(MST: ${party.info.taxCode})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {/* Các trường chính */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tên công ty / Đơn vị
                    </label>
                    <input
                        type="text"
                        value={value.companyName}
                        onChange={e => updateField('companyName', e.target.value)}
                        placeholder={role === 'seller' ? 'VD: CÔNG TY CỔ PHẦN ĐẦU TƯ ĐIỆN MÁY XANH' : 'VD: CÔNG TY TNHH ...'}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mã số thuế</label>
                    <input
                        type="text"
                        value={value.taxCode}
                        onChange={e => updateField('taxCode', e.target.value)}
                        placeholder="VD: 0303217354"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Điện thoại - Fax</label>
                    <input
                        type="text"
                        value={value.phoneFax}
                        onChange={e => updateField('phoneFax', e.target.value)}
                        placeholder="VD: 0909..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Trụ sở đăng ký</label>
                    <input
                        type="text"
                        value={value.registeredAddress}
                        onChange={e => updateField('registeredAddress', e.target.value)}
                        placeholder="Địa chỉ trên giấy phép kinh doanh"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Người đại diện</label>
                    <input
                        type="text"
                        value={value.representative}
                        onChange={e => updateField('representative', e.target.value)}
                        placeholder="Họ và tên người ký"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Chức vụ (Enter để xuống dòng)
                    </label>
                    <textarea
                        rows={2}
                        value={value.representativeTitle}
                        onChange={e => updateField('representativeTitle', e.target.value)}
                        placeholder={'VD: Giám đốc\n(hoặc kèm Giấy ủy quyền...)'}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Số tài khoản</label>
                    <input
                        type="text"
                        value={value.bankAccount}
                        onChange={e => updateField('bankAccount', e.target.value)}
                        placeholder="Số tài khoản ngân hàng"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Tại ngân hàng</label>
                    <input
                        type="text"
                        value={value.bankName}
                        onChange={e => updateField('bankName', e.target.value)}
                        placeholder="Tên ngân hàng"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
            </div>

            {/* Trường mở rộng */}
            <button
                type="button"
                onClick={() => setShowExtraFields(prev => !prev)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
                {showExtraFields ? (
                    <>
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        Thu gọn thông tin bổ sung (VPĐH, Siêu thị, Chi nhánh NH, Người liên hệ)
                    </>
                ) : (
                    <>
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        Mở rộng thông tin bổ sung (VPĐH, Siêu thị, Chi nhánh NH, Người liên hệ)
                    </>
                )}
            </button>

            {showExtraFields && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {role === 'seller' && (
                        <>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Văn phòng điều hành (VPĐH)
                                </label>
                                <input
                                    type="text"
                                    value={value.operatingAddress}
                                    onChange={e => updateField('operatingAddress', e.target.value)}
                                    placeholder="Địa chỉ văn phòng điều hành"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Siêu thị bán hàng (dùng cho BB Thanh lý & Báo giá)
                                </label>
                                <input
                                    type="text"
                                    value={value.storeName}
                                    onChange={e => updateField('storeName', e.target.value)}
                                    placeholder="VD: Siêu thị Điện máy Xanh 290 Trương Công Định"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">SwiftCode</label>
                                <input
                                    type="text"
                                    value={value.swiftCode}
                                    onChange={e => updateField('swiftCode', e.target.value)}
                                    placeholder="VD: BFTVVNVX"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </>
                    )}

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Người liên hệ (Báo giá)
                        </label>
                        <input
                            type="text"
                            value={value.contactPerson}
                            onChange={e => updateField('contactPerson', e.target.value)}
                            placeholder="Anh/Chị phụ trách"
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            SĐT liên hệ (Báo giá)
                        </label>
                        <input
                            type="text"
                            value={value.contactPhone}
                            onChange={e => updateField('contactPhone', e.target.value)}
                            placeholder="Số điện thoại liên hệ"
                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>
            )}
            </div>
        </div>
    );
}
