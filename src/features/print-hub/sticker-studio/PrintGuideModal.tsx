import React from 'react';
import { Printer, X } from 'lucide-react';
import type { StickerLayoutMetrics } from './types';

interface PrintGuideModalProps {
  isOpen: boolean;
  metrics: StickerLayoutMetrics;
  onClose: () => void;
  onPrintNow: () => void;
}

export default function PrintGuideModal({
  isOpen,
  metrics,
  onClose,
  onPrintNow,
}: PrintGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Hướng dẫn in chuẩn Vector"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
          <h2 className="text-sm font-black uppercase tracking-wide">
            Hướng dẫn in chuẩn Vector (100% khổ giấy)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn in"
            className="rounded-lg p-1 hover:bg-white/15"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-slate-700 max-h-[75vh] overflow-y-auto">
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 font-bold text-blue-900">
            Cấu hình hiện tại: {metrics.paperLabel} • {metrics.totalCount} tem ({metrics.totalPages} trang) • Kích thước tem {metrics.stickerWidthMm}×{metrics.stickerHeightMm} mm
          </div>

          <div className="space-y-1.5">
            <p className="font-black text-slate-900 uppercase text-[11px]">
              Thiết lập hộp thoại in Chrome / Edge (Bắt buộc để đúng từng mm):
            </p>
            <ol className="list-decimal pl-4 space-y-1 font-medium">
              <li><strong>Destination</strong>: Chọn máy in ST hoặc <em>Save as PDF</em>.</li>
              <li><strong>Paper size</strong>: Chọn đúng khổ <strong>A4</strong> hoặc <strong>A5</strong> tương ứng.</li>
              <li><strong>Margins (Lề)</strong>: Chọn <strong>None (Không có)</strong>.</li>
              <li><strong>Scale (Tỷ lệ)</strong>: Chọn <strong>Default / Custom 100%</strong> (không dùng Fit to page).</li>
              <li><strong>Background graphics (Đồ họa nền)</strong>: <strong>Bắt buộc tích chọn</strong> để in đủ màu khung & nền.</li>
              <li><strong>Headers and footers</strong>: <strong>Bỏ tích chọn</strong> để không dính ngày/URL ở mép giấy.</li>
              <li>Nếu in từ điện thoại: chọn <em>Save as PDF</em> rồi in qua Brother iPrint&amp;Scan / AirPrint.</li>
            </ol>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPrintNow();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFD400] px-4 py-2 text-xs font-black text-slate-900 hover:bg-yellow-300"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            BẤM ĐỂ IN NGAY
          </button>
        </div>
      </div>
    </div>
  );
}

