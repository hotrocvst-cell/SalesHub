import React from 'react';
import { MapPin, QrCode } from 'lucide-react';
import type { StoreAddressSlipConfig, StoreAddressSlipDensity } from '../types';

interface Props {
  config: StoreAddressSlipConfig;
  onChange: (next: StoreAddressSlipConfig) => void;
  activeStoreLabel?: string;
}

const DENSITY_OPTIONS: { value: StoreAddressSlipDensity; label: string }[] = [
  { value: 16, label: '16 phiếu (2×8 · Chữ lớn)' },
  { value: 18, label: '18 phiếu (2×9 · Cân đối)' },
  { value: 20, label: '20 phiếu (2×10 · Tiết kiệm)' },
];

export const StoreAddressSlipControls: React.FC<Props> = ({
  config,
  onChange,
  activeStoreLabel,
}) => {
  const updateField = <K extends keyof StoreAddressSlipConfig>(
    key: K,
    val: StoreAddressSlipConfig[K]
  ) => {
    onChange({ ...config, [key]: val });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-black text-sky-950">
          <MapPin className="h-4 w-4 text-sky-600" aria-hidden="true" />
          <span>Nhập hàng loạt Phiếu Địa Chỉ ST (bấm kèm tờ rơi A4 / A5)</span>
        </span>
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 tabular-nums">
          {config.density} phiếu / trang A4 Dọc
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="sas-category" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hàng 1: Tên nhóm hàng
          </label>
          <input
            id="sas-category"
            type="text"
            value={config.categoryLine}
            onChange={(e) => updateField('categoryLine', e.target.value)}
            placeholder="VD: Điện Thoại - Laptop - Phụ kiện"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="sas-promo" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hàng 2: Nhãn phụ
          </label>
          <input
            id="sas-promo"
            type="text"
            value={config.promoLabel}
            onChange={(e) => updateField('promoLabel', e.target.value)}
            placeholder="VD: RẺ HƠN tại"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="sas-store" className="text-[11px] font-bold text-slate-700">
              Hàng 3: Tên ST
            </label>
            {activeStoreLabel && activeStoreLabel !== 'all' && (
              <button
                type="button"
                onClick={() => updateField('storeTitle', `SIÊU THỊ ${activeStoreLabel}`)}
                className="cursor-pointer text-[10px] font-bold text-sky-700 hover:underline"
              >
                Dùng ST đang chọn
              </button>
            )}
          </div>
          <input
            id="sas-store"
            type="text"
            value={config.storeTitle}
            onChange={(e) => updateField('storeTitle', e.target.value)}
            placeholder="VD: SIÊU THỊ 290 TRƯƠNG CÔNG ĐỊNH"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="sas-address" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hàng 4: Địa chỉ ST
          </label>
          <input
            id="sas-address"
            type="text"
            value={config.storeAddress}
            onChange={(e) => updateField('storeAddress', e.target.value)}
            placeholder="VD: 290 Trương Công Định"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="sas-note" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hàng 5: Ghi chú (để trống nếu không có)
          </label>
          <input
            id="sas-note"
            type="text"
            value={config.note}
            onChange={(e) => updateField('note', e.target.value)}
            placeholder="VD: (Vòng xoay ngã 5)"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="sas-phone" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hàng 6: SĐT liên hệ
          </label>
          <input
            id="sas-phone"
            type="text"
            value={config.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="VD: 0979.029.248 hoặc Hotline ST"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label
            htmlFor="sas-qr-url"
            className="mb-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-700"
          >
            <QrCode className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
            <span>Cột 2: URL tự tạo mã QR</span>
          </label>
          <input
            id="sas-qr-url"
            type="url"
            value={config.qrUrl}
            onChange={(e) => updateField('qrUrl', e.target.value)}
            placeholder="https://zalo.me/... hoặc link Google Maps"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="sas-density" className="mb-1 block text-[11px] font-bold text-slate-700">
            Mật độ in trên khổ A4 Dọc
          </label>
          <select
            id="sas-density"
            value={config.density}
            onChange={(e) =>
              updateField('density', Number(e.target.value) as StoreAddressSlipDensity)
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-sky-500"
          >
            {DENSITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
