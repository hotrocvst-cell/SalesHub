import React from 'react';
import { PackageCheck } from 'lucide-react';
import type { StoreItem } from '../../../core/lib/storage';
import type { TransferPackageConfig } from '../types';

interface Props {
  config: TransferPackageConfig;
  onChange: (next: TransferPackageConfig) => void;
  allowedStores: StoreItem[];
  activeStoreLabel?: string;
}

export const TransferPackageControls: React.FC<Props> = ({
  config,
  onChange,
  allowedStores,
  activeStoreLabel,
}) => {
  const from = Math.max(1, Math.floor(Number(config.tuKien) || 1));
  const total = Math.max(from, Math.floor(Number(config.denKien) || from));
  const count = total - from + 1;
  const pageCount = Math.ceil(count / 6);

  const updateField = <K extends keyof TransferPackageConfig>(
    key: K,
    val: TransferPackageConfig[K]
  ) => {
    onChange({ ...config, [key]: val });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-black text-sky-950">
          <PackageCheck className="h-4 w-4 text-sky-600" aria-hidden="true" />
          <span>Thông tin Tem Kiện Chuyển Kho</span>
        </span>
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800 tabular-nums">
          {count} tem · {pageCount} trang A4 (6 tem/trang)
        </span>
      </div>

      <datalist id="tp-store-suggestions">
        {allowedStores.map((st, idx) => (
          <option key={st.id || `${st.name}_${idx}`} value={st.name} />
        ))}
      </datalist>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="tp-noi-gui" className="text-[11px] font-bold text-slate-700">
              Nơi gửi
            </label>
            {activeStoreLabel && activeStoreLabel !== 'all' && (
              <button
                type="button"
                onClick={() => updateField('noiGui', activeStoreLabel)}
                className="text-[10px] font-bold text-sky-700 hover:underline cursor-pointer"
              >
                Dùng ST đang chọn
              </button>
            )}
          </div>
          <input
            id="tp-noi-gui"
            type="text"
            list="tp-store-suggestions"
            value={config.noiGui}
            onChange={(e) => updateField('noiGui', e.target.value)}
            placeholder="VD: [111] - TGD_BRV_VTA - 290 TCD"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="tp-noi-nhan" className="mb-1 block text-[11px] font-bold text-slate-700">
            Nơi nhận
          </label>
          <input
            id="tp-noi-nhan"
            type="text"
            list="tp-store-suggestions"
            value={config.noiNhan}
            onChange={(e) => updateField('noiNhan', e.target.value)}
            placeholder="VD: [10335] - AAR_BRV_VTA - 290 TCD"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="tp-so-hd" className="mb-1 block text-[11px] font-bold text-slate-700">
            Hóa đơn / Chứng từ
          </label>
          <input
            id="tp-so-hd"
            type="text"
            value={config.soHD}
            onChange={(e) => updateField('soHD', e.target.value)}
            placeholder="Số hóa đơn / Mã chứng từ"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div>
          <label htmlFor="tp-ngay" className="mb-1 block text-[11px] font-bold text-slate-700">
            Ngày tháng
          </label>
          <input
            id="tp-ngay"
            type="date"
            value={config.ngayThang}
            onChange={(e) => updateField('ngayThang', e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-sky-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="tp-tu-kien" className="mb-1 block text-[11px] font-bold text-slate-700">
              Từ kiện
            </label>
            <input
              id="tp-tu-kien"
              type="number"
              min={1}
              value={config.tuKien}
              onChange={(e) => {
                const v = Math.max(1, parseInt(e.target.value || '1', 10));
                onChange({
                  ...config,
                  tuKien: v,
                  denKien: Math.max(v, config.denKien),
                });
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label htmlFor="tp-den-kien" className="mb-1 block text-[11px] font-bold text-slate-700">
              Tổng số kiện
            </label>
            <input
              id="tp-den-kien"
              type="number"
              min={from}
              value={config.denKien}
              onChange={(e) =>
                updateField('denKien', Math.max(from, parseInt(e.target.value || String(from), 10)))
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div>
          <label htmlFor="tp-noi-dung" className="mb-1 block text-[11px] font-bold text-slate-700">
            Nội dung hàng hóa
          </label>
          <input
            id="tp-noi-dung"
            type="text"
            value={config.noiDung}
            onChange={(e) => updateField('noiDung', e.target.value)}
            placeholder="CHUYỂN HÀNG"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold uppercase text-slate-900 outline-none focus:border-sky-500"
          />
        </div>
      </div>
    </div>
  );
};
