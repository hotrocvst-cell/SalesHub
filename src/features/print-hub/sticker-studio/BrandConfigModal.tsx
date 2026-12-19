import React, { useState } from 'react';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import type { StickerBrandConfig } from './types';

interface BrandConfigModalProps {
  isOpen: boolean;
  initialBrand: StickerBrandConfig;
  onClose: () => void;
  onSave: (brand: StickerBrandConfig) => void;
}

const BRAND_PRESETS: {
  id: StickerBrandConfig['presetId'];
  label: string;
  brandName: string;
  primaryColor: string;
  accentColor: string;
}[] = [
  {
    id: 'blue-yellow',
    label: 'Xanh Dương • Vàng',
    brandName: 'SIÊU THỊ BÁN LẺ',
    primaryColor: '#003DA5',
    accentColor: '#FFD400',
  },
  {
    id: 'black-yellow',
    label: 'Đen • Vàng Nổi Bật',
    brandName: 'SIÊU THỊ CÔNG NGHỆ',
    primaryColor: '#111827',
    accentColor: '#FFD400',
  },
  {
    id: 'custom',
    label: 'Tùy Chỉnh Riêng (ST)',
    brandName: 'SIÊU THỊ ST',
    primaryColor: '#DC2626',
    accentColor: '#FEF08A',
  },
];

export default function BrandConfigModal({
  isOpen,
  initialBrand,
  onClose,
  onSave,
}: BrandConfigModalProps) {
  const [draft, setDraft] = useState<StickerBrandConfig>(initialBrand);
  const [uploadError, setUploadError] = useState('');

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      setUploadError('Logo vượt quá 1.5MB. Vui lòng chọn ảnh nhẹ hơn.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cấu hình nhận diện ST"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-[#003DA5] px-4 py-3 text-white">
          <h2 className="text-sm font-black uppercase tracking-wide">
            Cấu hình nhận diện ST
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại cấu hình nhận diện ST"
            className="rounded-lg p-1 hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4 max-h-[78vh] overflow-y-auto">
          <div>
            <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">
              Bộ màu nhận diện nhanh
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {BRAND_PRESETS.map((preset) => {
                const active = draft.presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        presetId: preset.id,
                        brandName: preset.id === 'custom' ? prev.brandName : preset.brandName,
                        primaryColor: preset.primaryColor,
                        accentColor: preset.accentColor,
                      }))
                    }
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                      active
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className="h-3 w-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: preset.primaryColor }}
                      />
                      <span
                        className="h-3 w-3 rounded-full border border-slate-300"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                    </div>
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-bold uppercase text-slate-600">
                Tên thương hiệu hiển thị
              </span>
              <input
                type="text"
                value={draft.brandName}
                onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-600 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold uppercase text-slate-600">
                Tên ST / Cửa hàng
              </span>
              <input
                type="text"
                value={draft.storeDisplayName}
                onChange={(e) => setDraft({ ...draft, storeDisplayName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-blue-600 focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] font-bold uppercase text-slate-600">
                Màu thương hiệu chính
              </span>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-2 py-1.5">
                <input
                  type="color"
                  value={draft.primaryColor}
                  onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                  className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                />
                <span className="font-mono text-xs font-bold text-slate-700">
                  {draft.primaryColor.toUpperCase()}
                </span>
              </div>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold uppercase text-slate-600">
                Màu nhấn thương hiệu
              </span>
              <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-300 px-2 py-1.5">
                <input
                  type="color"
                  value={draft.accentColor}
                  onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                  className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                />
                <span className="font-mono text-xs font-bold text-slate-700">
                  {draft.accentColor.toUpperCase()}
                </span>
              </div>
            </label>
          </div>

          <div>
            <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
              Logo ST (PNG / SVG / JPG tối đa 1.5MB)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-blue-400 bg-blue-50/70 px-3 py-2 text-xs font-bold text-blue-800 hover:bg-blue-100">
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Tải logo ST
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {draft.logoDataUrl && (
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                  <img
                    src={draft.logoDataUrl}
                    alt="Logo ST"
                    className="h-7 max-w-[100px] object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, logoDataUrl: '' })}
                    aria-label="Xóa logo hiện tại"
                    className="rounded p-1 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
            {uploadError && <p className="mt-1 text-xs font-semibold text-rose-600">{uploadError}</p>}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => onSave(draft)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#003DA5] px-4 py-2 text-xs font-black text-white hover:bg-blue-800"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            LƯU & ÁP DỤNG
          </button>
        </div>
      </div>
    </div>
  );
}

