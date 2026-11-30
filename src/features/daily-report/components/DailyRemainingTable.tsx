import React from 'react';
import { BarChart3, Filter, Layers, Target, Zap } from 'lucide-react';
import { formatValue } from '../../../core/lib/formatters';
import type {
    RemainingProjectedFilter,
    RemainingCampaignItem,
    RemainingSortMode,
    RemainingTargetViewMode
} from '../utils/dailyRemainingUtils';

interface DailyRemainingTableProps {
    campaigns: RemainingCampaignItem[];
    showCompletedCampaigns: boolean;
    onToggleShowCompleted: (checked: boolean) => void;
    completedCount: number;
    sortMode: RemainingSortMode;
    onSortModeChange: (mode: RemainingSortMode) => void;
    targetViewMode: RemainingTargetViewMode;
    onTargetViewModeChange: (mode: RemainingTargetViewMode) => void;
    projectedFilter: RemainingProjectedFilter;
    onProjectedFilterChange: (filter: RemainingProjectedFilter) => void;
    projectedGroupCounts: { ALL: number; HIGH_CHANCE_90_PLUS: number; NEAR_80_PLUS: number; SLOW_UNDER_80: number };
    hasRealtimeData?: boolean;
    isLoading?: boolean;
}

export default function DailyRemainingTable({
    campaigns,
    showCompletedCampaigns,
    onToggleShowCompleted,
    completedCount,
    sortMode,
    onSortModeChange,
    targetViewMode,
    onTargetViewModeChange,
    projectedFilter,
    onProjectedFilterChange,
    projectedGroupCounts,
    hasRealtimeData = true,
    isLoading = false
}: DailyRemainingTableProps) {
    const isCombined = targetViewMode === 'OVERALL_COMBINED';
    return (
        <div className="space-y-2.5">
            {/* Thanh tùy chọn & Chú giải màu sắc phân loại hiệu quả */}
            <div
                className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-1 text-xs"
                data-html2canvas-ignore="true"
                data-export-ignore="true"
            >
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Toggle Chế độ Mục tiêu: TB ngày còn lại vs Mục tiêu chung (LK + RT) */}
                    <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
                        <span className="text-[11px] font-black text-slate-600 uppercase px-1.5 hidden sm:inline">
                            Mục tiêu:
                        </span>
                        <button
                            type="button"
                            aria-pressed={!isCombined}
                            onClick={() => onTargetViewModeChange('DAILY_AVG')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                !isCombined
                                    ? 'bg-slate-900 text-white shadow-sm font-black'
                                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 font-bold'
                            }`}
                            title="Tính mục tiêu TB ngày còn lại dựa trên số còn thiếu tháng"
                        >
                            <Target className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>TB ngày còn lại</span>
                        </button>
                        <button
                            type="button"
                            aria-pressed={isCombined}
                            onClick={() => onTargetViewModeChange('OVERALL_COMBINED')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                                isCombined
                                    ? 'bg-indigo-700 text-white shadow-sm font-black'
                                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 font-bold'
                            }`}
                            title="Cộng dồn Lũy kế + Realtime để tính tiến độ chung và số cần thực hiện còn lại của tháng"
                        >
                            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Mục tiêu chung (LK + RT)</span>
                        </button>
                    </div>

                    {/* Toggle Sắp xếp 2 lựa chọn: Lũy kế vs Realtime */}
                    <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shadow-sm">
                        <span className="text-[11px] font-black text-slate-600 uppercase px-1.5 hidden sm:inline">
                            Sắp xếp:
                        </span>
                        <button
                            type="button"
                            aria-pressed={sortMode === 'CUMULATIVE'}
                            onClick={() => onSortModeChange('CUMULATIVE')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
                                sortMode === 'CUMULATIVE'
                                    ? 'bg-amber-700 text-white shadow-sm font-black ring-1 ring-amber-800/50'
                                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 font-bold'
                            }`}
                            title="Sắp xếp danh sách theo % Hoàn thành Lũy Kế Tháng giảm dần"
                        >
                            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>% HT Lũy kế</span>
                        </button>
                        <button
                            type="button"
                            aria-pressed={sortMode === 'REALTIME'}
                            onClick={() => onSortModeChange('REALTIME')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                sortMode === 'REALTIME'
                                    ? 'bg-blue-700 text-white shadow-sm font-black ring-1 ring-blue-800/50'
                                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 font-bold'
                            }`}
                            title="Sắp xếp danh sách theo % Hoàn thành Realtime Ngày giảm dần"
                        >
                            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>% HT Realtime</span>
                        </button>
                    </div>

                    {/* Checkbox hiện cả thi đua đã đạt tháng */}
                    <label
                        htmlFor="remaining-show-completed"
                        className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer select-none text-slate-700 font-medium"
                    >
                        <input
                            id="remaining-show-completed"
                            name="showCompleted"
                            type="checkbox"
                            checked={showCompletedCampaigns}
                            onChange={(e) => onToggleShowCompleted(e.target.checked)}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                        />
                        <span className="text-xs">
                            Hiện đã đạt tháng{' '}
                            {completedCount > 0 && (
                                <span className="font-bold text-emerald-700">({completedCount} mục)</span>
                            )}
                        </span>
                    </label>
                </div>

                {/* Chú giải màu sắc trạng thái hiệu quả */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-950 border border-emerald-300 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-emerald-700" aria-hidden="true"></span> Đạt (≥100%)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-950 border border-amber-300 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-amber-700" aria-hidden="true"></span> Cận đích (80-99%)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-orange-100 text-orange-950 border border-orange-300 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-orange-700" aria-hidden="true"></span> Tăng tốc (50-79%)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-950 border border-rose-300 shadow-sm">
                        <span className="w-2 h-2 rounded-full bg-rose-700" aria-hidden="true"></span> Yếu/Chậm (&lt;50%)
                    </span>
                </div>
            </div>

            <div
                className="flex flex-wrap items-center gap-1.5 px-1 pt-0.5 text-[11px]"
                data-html2canvas-ignore="true"
                data-export-ignore="true"
            >
                <span className="inline-flex items-center gap-1 font-bold text-slate-600 mr-0.5">
                    <Filter className="w-3 h-3 text-slate-500" aria-hidden="true" />
                    <span>Đánh giá Dự kiến %HT lũy kế:</span>
                </span>
                <button
                    type="button"
                    aria-pressed={projectedFilter === 'ALL'}
                    onClick={() => onProjectedFilterChange('ALL')}
                    className={`px-2.5 py-1 rounded-lg border font-bold transition cursor-pointer ${
                        projectedFilter === 'ALL'
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                >
                    Tất cả ({projectedGroupCounts.ALL})
                </button>
                <button
                    type="button"
                    aria-pressed={projectedFilter === 'HIGH_CHANCE_90_PLUS'}
                    onClick={() =>
                        onProjectedFilterChange(projectedFilter === 'HIGH_CHANCE_90_PLUS' ? 'ALL' : 'HIGH_CHANCE_90_PLUS')
                    }
                    className={`px-2.5 py-1 rounded-lg border font-bold transition cursor-pointer ${
                        projectedFilter === 'HIGH_CHANCE_90_PLUS'
                            ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                            : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
                    }`}
                    title="Các ngành hàng có Dự kiến %HT lũy kế ≥ 90% (bao gồm cả trường hợp %HT chưa đạt 100% nhưng Dự kiến ≥ 100%)"
                >
                    🎯 Cơ hội cao (DK ≥90%) ({projectedGroupCounts.HIGH_CHANCE_90_PLUS})
                </button>
                <button
                    type="button"
                    aria-pressed={projectedFilter === 'NEAR_80_PLUS'}
                    onClick={() =>
                        onProjectedFilterChange(projectedFilter === 'NEAR_80_PLUS' ? 'ALL' : 'NEAR_80_PLUS')
                    }
                    className={`px-2.5 py-1 rounded-lg border font-bold transition cursor-pointer ${
                        projectedFilter === 'NEAR_80_PLUS'
                            ? 'bg-amber-700 text-white border-amber-800 shadow-sm'
                            : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
                    }`}
                    title="Các ngành hàng có Dự kiến %HT lũy kế ≥ 80% (bao gồm cả trường hợp %HT chưa đạt 100% nhưng Dự kiến ≥ 100%)"
                >
                    ⚡ Cận đích (DK ≥80%) ({projectedGroupCounts.NEAR_80_PLUS})
                </button>
                <button
                    type="button"
                    aria-pressed={projectedFilter === 'SLOW_UNDER_80'}
                    onClick={() =>
                        onProjectedFilterChange(projectedFilter === 'SLOW_UNDER_80' ? 'ALL' : 'SLOW_UNDER_80')
                    }
                    className={`px-2.5 py-1 rounded-lg border font-bold transition cursor-pointer ${
                        projectedFilter === 'SLOW_UNDER_80'
                            ? 'bg-rose-700 text-white border-rose-800 shadow-sm'
                            : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
                    }`}
                    title="Các ngành hàng có Dự kiến %HT lũy kế < 80%"
                >
                    🚨 Chậm (DK &lt;80%) ({projectedGroupCounts.SLOW_UNDER_80})
                </button>
            </div>

            {/* BẢNG SỐ LIỆU CHI TIẾT */}
            <div className="overflow-x-auto rounded-xl border border-slate-300 shadow-sm">
                <table className="w-full text-left border-collapse text-xs font-avo report-table">
                    {/* THEAD 2 TẦNG ĐỘ TƯƠNG PHẢN CAO */}
                    <thead>
                        {/* HÀNG 1: TIÊU ĐỀ GOM NHÓM ĐẬM NÉT */}
                        <tr className="border-b border-slate-300 text-white">
                            <th
                                rowSpan={2}
                                className="py-2 px-1.5 text-center w-8 align-middle bg-slate-900 border-r border-slate-700 font-black tracking-wider"
                            >
                                #
                            </th>
                            <th
                                rowSpan={2}
                                className="py-2 px-2 sm:px-2.5 text-left align-middle bg-slate-900 border-r border-slate-700 font-black tracking-wide"
                            >
                                THI ĐUA
                            </th>

                            {/* Gom nhóm Lũy Kế Tháng */}
                            <th
                                colSpan={4}
                                className="py-1.5 px-2 text-center bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 text-white font-black uppercase tracking-wider border-r border-amber-950/60 shadow-sm text-[11px]"
                            >
                                📊 LŨY KẾ THÁNG
                            </th>

                            {/* Gom nhóm Realtime / Mục tiêu chung */}
                            <th
                                colSpan={4}
                                className={`py-1.5 px-2 text-center text-white font-black uppercase tracking-wider shadow-sm text-[11px] ${
                                    isCombined
                                        ? 'bg-gradient-to-r from-indigo-700 via-indigo-800 to-indigo-900'
                                        : 'bg-gradient-to-r from-blue-700 via-blue-800 to-blue-900'
                                }`}
                            >
                                {isCombined
                                    ? '🧩 MỤC TIÊU (LK + RT)'
                                    : hasRealtimeData
                                        ? '⚡ THỰC HIỆN REALTIME'
                                        : '🌅 MỤC TIÊU NGÀY MỚI'}                                
                            </th>
                        </tr>

                        {/* HÀNG 2: CÁC CỘT CHI TIẾT CÓ NỀN TƯƠNG PHẢN */}
                        <tr className="text-[10.5px] border-b-2 border-slate-300">
                            {/* Cột con nhóm Lũy Kế Tháng */}
                            <th className="py-1.5 px-1.5 sm:px-2 text-center bg-amber-100 text-amber-950 font-black">
                                TARGET
                            </th>
                            <th className={`py-1.5 px-1.5 sm:px-2 text-center font-black ${
                                sortMode === 'CUMULATIVE'
                                    ? 'bg-amber-200 text-amber-950 ring-2 ring-inset ring-amber-700/60'
                                    : 'bg-amber-100 text-amber-950'
                            }`}>
                                LŨY KẾ (% HT) {sortMode === 'CUMULATIVE' && '↓'}
                            </th>
                            <th className="py-1.5 px-1.5 sm:px-2 text-center bg-amber-100 text-rose-900 font-black">
                                CÒN LẠI
                            </th>
                            <th className="py-1.5 px-1.5 sm:px-2 text-center bg-amber-100 text-amber-950 font-black border-r-2 border-slate-300">
                                TB/NGÀY
                            </th>

                            {/* Cột con nhóm Realtime / Mục tiêu chung */}
                            {isCombined ? (
                                <>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-indigo-100 text-indigo-950 font-black">
                                        RT
                                    </th>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-indigo-100 text-indigo-950 font-black">
                                        LK + RT
                                    </th>
                                    <th className={`py-1.5 px-1.5 sm:px-2 text-center font-black w-20 ${
                                        sortMode === 'REALTIME'
                                            ? 'bg-indigo-200 text-indigo-950 ring-2 ring-inset ring-indigo-700/60'
                                            : 'bg-indigo-100 text-indigo-950'
                                    }`}>
                                        % HT LK+RT {sortMode === 'REALTIME' && '↓'}
                                    </th>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-indigo-100 text-rose-900 font-black">
                                        CÒN LẠI
                                    </th>
                                </>
                            ) : (
                                <>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-blue-100 text-blue-950 font-black">
                                        TARGET NGÀY
                                    </th>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-blue-100 text-blue-950 font-black">
                                        REALTIME
                                    </th>
                                    <th className={`py-1.5 px-1.5 sm:px-2 text-center font-black w-20 ${
                                        sortMode === 'REALTIME'
                                            ? 'bg-blue-200 text-blue-950 ring-2 ring-inset ring-blue-700/60'
                                            : 'bg-blue-100 text-blue-950'
                                    }`}>
                                        % HT NGÀY {sortMode === 'REALTIME' && '↓'}
                                    </th>
                                    <th className="py-1.5 px-1.5 sm:px-2 text-center bg-blue-100 text-rose-900 font-black">
                                        THIẾU
                                    </th>
                                </>
                            )}
                        </tr>
                    </thead>

                    {/* TBODY: MÀU DÒNG PHÂN BIỆT THEO TIẾN ĐỘ THI ĐUA */}
                    <tbody className="divide-y divide-slate-200/90 font-medium">
                        {isLoading && campaigns.length === 0 ? (
                            <tr>
                                <td colSpan={10} className="p-8 text-center text-slate-600 font-semibold bg-white">
                                    Đang tải số liệu Mục Tiêu Còn Lại từ Cloud...
                                </td>
                            </tr>
                        ) : campaigns.length === 0 ? (
                            <tr>
                                <td colSpan={10} className="p-8 text-center text-slate-600 font-medium italic bg-white">
                                    Không có số liệu thi đua phù hợp. Hãy nạp dữ liệu hoặc tích chọn &ldquo;Hiện đã đạt tháng&rdquo;.
                                </td>
                            </tr>
                        ) : (
                            campaigns.map((c, idx) => {
                                const activePct = !hasRealtimeData
                                    ? c.monthPctHT
                                    : isCombined
                                        ? c.combinedPctHT
                                        : c.appliedPctHT;
                                const isPassed = activePct >= 100;
                                const isNear = activePct >= 80 && activePct < 100;
                                const isSpeed = activePct >= 50 && activePct < 80;
                                const isAlert = activePct < 50;

                                // Màu nền dòng dựa trên mức độ hoàn thành
                                const rowBg = isPassed
                                    ? 'bg-emerald-50/70 hover:bg-emerald-100/80 text-emerald-950'
                                    : isNear
                                        ? 'bg-amber-50/70 hover:bg-amber-100/80 text-amber-950'
                                        : isSpeed
                                            ? 'bg-orange-50/50 hover:bg-orange-100/70 text-orange-950'
                                            : 'bg-rose-50/80 hover:bg-rose-100/90 text-rose-950';

                                return (
                                    <tr
                                        key={c.label + idx}
                                        className={`border-b border-slate-200 transition-colors ${rowBg}`}
                                    >
                                        {/* STT */}
                                        <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center text-slate-700 font-mono tabular-nums text-[10.5px] border-r border-slate-200/70 font-bold">
                                            {idx + 1}
                                        </td>

                                        {/* Tên Thi Đua & Badge Trạng Thái */}
                                        <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 border-r border-slate-200/70">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="font-black text-slate-900 text-xs">
                                                    {c.label}
                                                </span>

                                                {c.isMonthCompleted ? (
                                                    <span className="text-[9px] font-black bg-emerald-700 text-white px-1.5 py-0.5 rounded shadow-sm">
                                                        🏆 Đạt tháng
                                                    </span>
                                                ) : isPassed ? (
                                                    <span className="text-[9px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-1.5 py-0.5 rounded">
                                                        ✓ Đạt ngày
                                                    </span>
                                                ) : isNear ? (
                                                    <span className="text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded">
                                                        ⚡ Cận đích
                                                    </span>
                                                ) : isAlert ? (
                                                    <span className="text-[9px] font-bold bg-rose-700 text-white px-1.5 py-0.5 rounded shadow-sm">
                                                        🚨 Chậm
                                                    </span>
                                                ) : null}
                                            </div>
                                        </td>

                                        {/* Target Tháng */}
                                        <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-bold text-slate-800">
                                            {c.monthTarget > 0 ? formatValue(c.monthTarget) : '-'}
                                        </td>

                                        {/* Lũy kế đã đạt (A) kèm % HT Tháng */}
                                        <td className={`px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums ${sortMode === 'CUMULATIVE' ? 'bg-amber-100/40' : ''}`}>
                                            <div className="font-black text-slate-900">
                                                {c.cumulativeActual > 0 ? formatValue(c.cumulativeActual) : '-'}
                                            </div>
                                            {c.monthTarget > 0 ? (
                                                <div className={`text-[10px] font-black leading-tight mt-0.5 ${
                                                    c.monthPctHT >= 100
                                                        ? 'text-emerald-800 font-bold'
                                                        : c.monthPctHT >= 80
                                                            ? 'text-amber-800 font-bold'
                                                            : 'text-slate-700 font-bold'
                                                }`}>
                                                    ({c.monthPctHT.toFixed(0)}% • DK {c.projectedCumulativePctHT.toFixed(0)}%)
                                                </div>
                                            ) : null}
                                        </td>

                                        {/* Còn thiếu tháng (B) */}
                                        <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-black text-rose-700">
                                            {c.remainingTarget > 0 ? formatValue(c.remainingTarget) : (
                                                <span className="text-emerald-800 font-bold">0</span>
                                            )}
                                        </td>

                                        {/* Trung bình ngày cần (C) */}
                                        <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-bold text-amber-900 border-r-2 border-slate-300">
                                            {c.requiredDailyAverage > 0 ? c.requiredDailyAverage : '0'}
                                        </td>

                                        {/* Cột nhóm Realtime / Mục tiêu chung */}
                                        {isCombined ? (
                                            <>
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-bold text-slate-900 text-xs">
                                                    {formatValue(c.actual)}
                                                </td>
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-black text-indigo-950 text-xs">
                                                    {formatValue(c.combinedActual)}
                                                </td>
                                                <td className={`px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums ${sortMode === 'REALTIME' ? 'bg-indigo-100/40' : ''}`}>
                                                    <span
                                                        className={`px-2 py-0.5 rounded-md text-[11px] font-black inline-block shadow-sm ${isPassed
                                                            ? 'bg-emerald-700 text-white ring-1 ring-emerald-800/40'
                                                            : isNear
                                                                ? 'bg-amber-700 text-white ring-1 ring-amber-800/40'
                                                                : isSpeed
                                                                    ? 'bg-orange-700 text-white ring-1 ring-orange-800/40'
                                                                    : 'bg-rose-700 text-white ring-1 ring-rose-800/40'
                                                            }`}
                                                    >
                                                        {c.combinedPctHT.toFixed(0)}%
                                                    </span>
                                                </td>
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-black">
                                                    {c.combinedRemaining > 0 ? (
                                                        <span className="text-rose-700 font-black">
                                                            {formatValue(c.combinedRemaining)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-emerald-800 font-bold">0</span>
                                                    )}
                                                </td>
                                            </>
                                        ) : (
                                            <>
                                                {/* Target Ngày Áp Dụng */}
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums">
                                                    <div className="font-black text-blue-900 text-xs">
                                                        {formatValue(c.appliedDailyTarget)}
                                                    </div>
                                                </td>

                                                {/* Thực hiện RT */}
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-black text-slate-900 text-xs">
                                                    {formatValue(c.actual)}
                                                </td>

                                                {/* % HT Ngày */}
                                                <td className={`px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums ${sortMode === 'REALTIME' ? 'bg-blue-100/40' : ''}`}>
                                                    <span
                                                        className={`px-2 py-0.5 rounded-md text-[11px] font-black inline-block shadow-sm ${isPassed
                                                            ? 'bg-emerald-700 text-white ring-1 ring-emerald-800/40'
                                                            : isNear
                                                                ? 'bg-amber-700 text-white ring-1 ring-amber-800/40'
                                                                : isSpeed
                                                                    ? 'bg-orange-700 text-white ring-1 ring-orange-800/40'
                                                                    : 'bg-rose-700 text-white ring-1 ring-rose-800/40'
                                                            }`}
                                                    >
                                                        {c.appliedPctHT.toFixed(0)}%
                                                    </span>
                                                </td>

                                                {/* Thiếu ngày / Còn lại */}
                                                <td className="px-1.5 sm:px-2 py-1.5 sm:py-2 text-center font-mono tabular-nums font-black">
                                                    {c.appliedShortage > 0 ? (
                                                        <span className="text-rose-700 font-black">
                                                            {formatValue(c.appliedShortage)}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-600 font-bold">0</span>
                                                    )}
                                                </td>
                                            </>
                                        )}
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
