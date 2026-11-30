import React, { useState } from 'react';
import { Calendar, Plus, RotateCcw, Tag, Trash2, Upload } from 'lucide-react';
import type { FifoEntryRow, FifoPrintConfig } from '../types';
import { parseFifoFiles } from '../utils/fifoFileParser';
import { getDefaultFifoConfig, getTodayMmDd } from '../utils/fifoSheetBuilder';

interface Props {
  config: FifoPrintConfig;
  onChange: (next: FifoPrintConfig) => void;
}

export const FifoPrintControls: React.FC<Props> = ({ config, onChange }) => {
  const [globalDate, setGlobalDate] = useState<string>(getTodayMmDd());
  const [parsing, setParsing] = useState(false);
  const [parseMsg, setParseMsg] = useState<string>('');

  const totalStickers = config.rows.reduce((sum, r) => sum + Math.max(0, Number(r.quantity) || 0), 0);
  const pageCount = Math.max(1, Math.ceil((Math.max(1, config.startPosition) - 1 + totalStickers) / 48));

  const updateRow = (id: string, patch: Partial<FifoEntryRow>) => {
    onChange({
      ...config,
      rows: config.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    });
  };

  const handleAddRow = () => {
    const newRow: FifoEntryRow = {
      id: `fifo_row_${Date.now()}`,
      dateStr: globalDate || getTodayMmDd(),
      color: '',
      quantity: 1,
      note: '',
    };
    onChange({ ...config, rows: [...config.rows, newRow] });
  };

  const handleRemoveRow = (id: string) => {
    onChange({ ...config, rows: config.rows.filter((r) => r.id !== id) });
  };

  const handleApplyGlobalDate = () => {
    const d = globalDate.trim();
    if (!d) return;
    onChange({
      ...config,
      rows: config.rows.map((r) => ({ ...r, dateStr: d })),
    });
  };

  const handleReset = () => {
    setParseMsg('');
    onChange(getDefaultFifoConfig());
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setParsing(true);
    setParseMsg('');
    try {
      const res = await parseFifoFiles(files, globalDate || getTodayMmDd());
      if (res.rows.length === 0) {
        setParseMsg('⚠️ Không tìm thấy cột Ngày nhập / Tên hàng / SL hợp lệ trong file vừa chọn.');
        return;
      }
      onChange({
        ...config,
        rows: res.rows,
      });
      setParseMsg(
        `✅ Đã lọc ${res.rows.length} nhóm tem (${res.totalStickers} tem) từ ${res.fileCount} file. Bạn có thể chỉnh sửa trực tiếp bên dưới trước khi in.`
      );
    } catch (err: any) {
      setParseMsg(`❌ Lỗi đọc file: ${err?.message || 'Không xác định'}`);
    } finally {
      setParsing(false);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
      {/* Thanh tiêu đề + Nạp file NCC / Điều động */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-950">
            <Tag className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Tạo Tem FIFO Tròn (48 tem/A4 · 8×6)</span>
          </span>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
            Tổng: {totalStickers} tem · {pageCount} trang A4
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <label className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-black text-white shadow-2xs hover:bg-amber-700 cursor-pointer">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{parsing ? 'Đang lọc file...' : 'Nạp file Nhập NCC / Điều động'}</span>
            <input
              type="file"
              multiple
              accept=".xlsx,.xls,.csv"
              onChange={handleFilesSelected}
              disabled={parsing}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Mặc định</span>
          </button>
        </div>
      </div>

      {parseMsg && (
        <div className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800">
          {parseMsg}
        </div>
      )}

      {/* Ngày chung & In từ vị trí */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <label htmlFor="fifo-global-date" className="font-bold text-slate-700">
            Ngày chung (mm/dd):
          </label>
          <input
            id="fifo-global-date"
            type="text"
            value={globalDate}
            onChange={(e) => setGlobalDate(e.target.value)}
            placeholder="11/28"
            className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold text-slate-900"
          />
          <button
            type="button"
            onClick={handleApplyGlobalDate}
            className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-900 cursor-pointer"
          >
            Áp dụng tất cả
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="fifo-start-pos" className="font-bold text-slate-700">
            In từ vị trí (1–48):
          </label>
          <input
            id="fifo-start-pos"
            type="number"
            min={1}
            max={48}
            value={config.startPosition}
            onChange={(e) =>
              onChange({
                ...config,
                startPosition: Math.max(1, Math.min(48, parseInt(e.target.value || '1', 10))),
              })
            }
            className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-bold text-slate-900 tabular-nums"
          />
        </div>
      </div>

      {/* Bảng nhập thủ công (nhận dữ liệu từ file nạp để user chỉnh sửa trực tiếp) */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full border-collapse text-xs">
          <thead className="bg-slate-100 text-slate-700 font-black">
            <tr>
              <th className="px-2 py-1.5 text-left w-24">Ngày (mm/dd)</th>
              <th className="px-2 py-1.5 text-left">Màu sắc</th>
              <th className="px-2 py-1.5 text-center w-20">SL</th>
              <th className="px-2 py-1.5 text-left">RAM / ROM</th>
              <th className="px-2 py-1.5 text-center w-10">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {config.rows.map((row) => (
              <tr key={row.id} className="hover:bg-amber-50/40">
                <td className="px-1.5 py-1">
                  <input
                    type="text"
                    value={row.dateStr}
                    onChange={(e) => updateRow(row.id, { dateStr: e.target.value })}
                    placeholder="11/28"
                    className="w-full rounded border border-slate-300 px-1.5 py-1 text-center font-bold text-slate-900"
                  />
                </td>
                <td className="px-1.5 py-1">
                  <input
                    type="text"
                    value={row.color}
                    onChange={(e) => updateRow(row.id, { color: e.target.value })}
                    placeholder="Đen / Xanh..."
                    title={row.productName || undefined}
                    className="w-full min-w-[90px] rounded border border-slate-300 px-2 py-1 font-semibold text-slate-900"
                  />
                </td>
                <td className="px-1.5 py-1">
                  <input
                    type="number"
                    min={0}
                    value={row.quantity}
                    onChange={(e) =>
                      updateRow(row.id, { quantity: Math.max(0, parseInt(e.target.value || '0', 10)) })
                    }
                    className="w-full rounded border border-slate-300 px-1.5 py-1 text-center font-black text-rose-600 tabular-nums"
                  />
                </td>
                <td className="px-1.5 py-1">
                  <input
                    type="text"
                    value={row.note}
                    onChange={(e) => updateRow(row.id, { note: e.target.value })}
                    placeholder="8/128GB"
                    className="w-full min-w-[90px] rounded border border-slate-300 px-2 py-1 font-semibold text-slate-900"
                  />
                </td>
                <td className="px-1.5 py-1 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(row.id)}
                    aria-label="Xóa dòng"
                    className="rounded p-1 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleAddRow}
          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Thêm dòng tem</span>
        </button>
        <span className="text-[11px] font-medium text-slate-600">
          Mẹo: Khi in chọn <b>Khổ A4</b> · <b>Lề: Không (None)</b> · <b>Tỷ lệ: Mặc định</b> (đã chỉnh khớp từng tem tròn).
        </span>
      </div>
    </div>
  );
};
