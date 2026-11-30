import React from 'react';
import { PhoneCall, QrCode } from 'lucide-react';
import type { WarrantyDeliveryConfig } from '../types';

interface Props {
  config: WarrantyDeliveryConfig;
  onChange: (next: WarrantyDeliveryConfig) => void;
}

export const WarrantyDeliveryControls: React.FC<Props> = ({ config, onChange }) => {
  const updateField = <K extends keyof WarrantyDeliveryConfig>(
    key: K,
    val: WarrantyDeliveryConfig[K]
  ) => {
    onChange({ ...config, [key]: val });
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-black text-indigo-950">
          <PhoneCall className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <span>Tùy chỉnh Tổng đài Bảo hành &amp; QR Zalo theo ST/User</span>
        </span>
        <span className="text-[11px] font-bold text-indigo-700">
          Có thể bấm &quot;Lưu mẫu&quot; phía trên để lưu cấu hình riêng cho ST
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div>
          <label htmlFor="wd-hotline" className="mb-1 block text-[11px] font-bold text-slate-700">
            Số tổng đài bảo hành
          </label>
          <input
            id="wd-hotline"
            type="text"
            value={config.hotline}
            onChange={(e) => updateField('hotline', e.target.value)}
            placeholder="VD: 1800.232465"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="wd-hours" className="mb-1 block text-[11px] font-bold text-slate-700">
            Khung giờ hỗ trợ
          </label>
          <input
            id="wd-hours"
            type="text"
            value={config.supportHours}
            onChange={(e) => updateField('supportHours', e.target.value)}
            placeholder="VD: 09h00 – 21h00"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="wd-zalo-url" className="mb-1 flex items-center gap-1 text-[11px] font-bold text-slate-700">
            <QrCode className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <span>URL tạo mã QR Zalo</span>
          </label>
          <input
            id="wd-zalo-url"
            type="url"
            value={config.zaloUrl}
            onChange={(e) => updateField('zaloUrl', e.target.value)}
            placeholder="https://zalo.me/..."
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500"
          />
        </div>
      </div>
    </div>
  );
};
