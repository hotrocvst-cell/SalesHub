import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
    PackageCheck,
    AlertTriangle,
    Flame,
    Plus,
    Clock,
    TrendingUp,
    ShieldAlert,
    CheckCircle2,
    Calendar,
    Filter,
    ArrowUpRight,
    Layers,
    FileText,
    ChevronDown,
    ChevronUp,
    Ban,
    Search,
    Eye,
    EyeOff,
    Trash2,
    Edit3,
    Repeat
} from 'lucide-react';
import type { VoucherItem, VoucherStockForecast, VoucherCampaignStatusConfig } from '../types';
import { calculateStockForecasts, getDiscountHotStyle, formatVoucherDiscount, parseConditionLines } from '../voucherFormatters';

interface Props {
    vouchers: VoucherItem[];
    campaignStatuses?: Record<string, VoucherCampaignStatusConfig>;
    onOpenImportModalWithPreset?: (campaignName: string, denomination: number, description?: string, programCode?: string) => void;
    onToggleCampaignEndStatus?: (campaignName: string, denomination: number, currentIsEnded: boolean, programCode?: string) => void;
    onToggleCampaignHiddenStatus?: (campaignName: string, currentIsHidden: boolean, denomination?: number, programCode?: string) => void;
    onToggleQuotaPolicy?: (campaignName: string, denomination: number, currentIsFixedQuota: boolean, programCode?: string, discountPercent?: number) => void;
    onOpenDeleteCampaignModal?: () => void;
    onDeleteCampaign?: (campaignName: string) => Promise<void>;
    onOpenRenameCampaignModal?: (campaignName: string) => void;
    defaultExpanded?: boolean;
}

export default function VoucherStockSummaryTable({
    vouchers,
    campaignStatuses,
    onOpenImportModalWithPreset,
    onToggleCampaignEndStatus,
    onToggleCampaignHiddenStatus,
    onToggleQuotaPolicy,
    onOpenDeleteCampaignModal,
    onDeleteCampaign,
    onOpenRenameCampaignModal,
    defaultExpanded = false
}: Props) {
    // Mặc định hiển thị thu gọn theo yêu cầu
    const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
    // Tùy chọn xem cả các chương trình đã ẩn (lưu trữ)
    const [showHidden, setShowHidden] = useState<boolean>(false);
    // Bộ lọc xem theo chương trình
    const [selectedCampaign, setSelectedCampaign] = useState<string>('ALL');
    // Bộ lọc trạng thái: mặc định hiển thị Cần nạp gấp và Sắp hết (NEED_ATTENTION)
    const [openMenu, setOpenMenu] = useState<{
        key: string;
        top: number;
        left: number;
        item: VoucherStockForecast;
    } | null>(null);

    useEffect(() => {
        if (!openMenu) return;
        const closeMenu = () => setOpenMenu(null);
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeMenu();
        };
        window.addEventListener('scroll', closeMenu, true);
        window.addEventListener('resize', closeMenu);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('scroll', closeMenu, true);
            window.removeEventListener('resize', closeMenu);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [openMenu]);
    const [filterAlert, setFilterAlert] = useState<'NEED_ATTENTION' | 'SAFE' | 'ENDED' | 'EXPIRED' | 'ALL'>('NEED_ATTENTION');
    const [searchKeyword, setSearchKeyword] = useState<string>('');

    // Tính toán số liệu dự báo tồn kho và tốc độ tiêu thụ
    const forecasts = useMemo<VoucherStockForecast[]>(() => {
        return calculateStockForecasts(vouchers, campaignStatuses);
    }, [vouchers, campaignStatuses]);

    // Thống kê số lượng chương trình bị ẩn
    const hiddenForecastsCount = useMemo(() => {
        return forecasts.filter(f => f.is_hidden).length;
    }, [forecasts]);

    const hiddenCampaignNames = useMemo(() => {
        const set = new Set<string>();
        forecasts.forEach(f => {
            if (f.is_hidden) set.add(f.campaign_name.trim());
        });
        return Array.from(set);
    }, [forecasts]);

    // Danh sách các chương trình duy nhất từ dự báo
    const campaignOptions = useMemo<string[]>(() => {
        const set = new Set<string>();
        forecasts.forEach(f => {
            if (f.campaign_name && (showHidden || !f.is_hidden)) {
                set.add(f.campaign_name.trim());
            }
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
    }, [forecasts, showHidden]);

    // Các chương trình đang hoạt động (loại trừ đã ẩn) phục vụ thống kê cảnh báo chính
    const activeForecasts = useMemo(() => {
        return forecasts.filter(f => !f.is_hidden);
    }, [forecasts]);

    const urgentCount = useMemo(() => {
        return activeForecasts.filter(f => f.alertLevel === 'OUT_OF_STOCK' || f.alertLevel === 'CRITICAL').length;
    }, [activeForecasts]);

    const warningCount = useMemo(() => {
        return activeForecasts.filter(f => f.alertLevel === 'WARNING').length;
    }, [activeForecasts]);

    const activeExpiredForecastCount = useMemo(() => {
        return activeForecasts.filter(f => (f.expired || 0) > 0).length;
    }, [activeForecasts]);

    // Dữ liệu theo chương trình đang chọn (nếu có) để tính số lượng badge trên các nút lọc trạng thái
    const campaignScopedForecasts = useMemo(() => {
        let base = forecasts;
        if (!showHidden) {
            base = base.filter(f => !f.is_hidden);
        }
        if (selectedCampaign === 'ALL') return base;
        return base.filter(f => f.campaign_name.trim() === selectedCampaign.trim());
    }, [forecasts, showHidden, selectedCampaign]);

    const needAttentionCount = useMemo(() => {
        return campaignScopedForecasts.filter(f => f.alertLevel === 'OUT_OF_STOCK' || f.alertLevel === 'CRITICAL' || f.alertLevel === 'WARNING').length;
    }, [campaignScopedForecasts]);

    const safeCount = useMemo(() => {
        return campaignScopedForecasts.filter(f => f.alertLevel === 'SAFE' || f.alertLevel === 'INACTIVE').length;
    }, [campaignScopedForecasts]);

    const endedCount = useMemo(() => {
        return campaignScopedForecasts.filter(f => f.alertLevel === 'ENDED').length;
    }, [campaignScopedForecasts]);

    const expiredForecastCount = useMemo(() => {
        return campaignScopedForecasts.filter(f => (f.expired || 0) > 0).length;
    }, [campaignScopedForecasts]);

    // Lọc theo chương trình, trạng thái cảnh báo, ẩn/hiện và từ khóa
    const filteredForecasts = useMemo(() => {
        let list = forecasts;

        // 0. Lọc theo ẩn/hiện chương trình
        if (!showHidden) {
            list = list.filter(f => !f.is_hidden);
        }

        // 1. Lọc theo chương trình
        if (selectedCampaign !== 'ALL') {
            list = list.filter(f => f.campaign_name.trim() === selectedCampaign.trim());
        }

        // 2. Lọc theo trạng thái cảnh báo (gộp chung Cần nạp gấp & Sắp hết, Đủ dùng, Đã kết thúc, Tất cả)
        if (filterAlert === 'NEED_ATTENTION') {
            list = list.filter(f => f.alertLevel === 'OUT_OF_STOCK' || f.alertLevel === 'CRITICAL' || f.alertLevel === 'WARNING');
        } else if (filterAlert === 'SAFE') {
            list = list.filter(f => f.alertLevel === 'SAFE' || f.alertLevel === 'INACTIVE');
        } else if (filterAlert === 'ENDED') {
            list = list.filter(f => f.alertLevel === 'ENDED');
        } else if (filterAlert === 'EXPIRED') {
            list = list.filter(f => (f.expired || 0) > 0);
        }
        // filterAlert === 'ALL' => không lọc bỏ theo trạng thái

        // 3. Lọc theo từ khóa tìm kiếm (nếu có)
        if (searchKeyword.trim()) {
            const q = searchKeyword.trim().toLowerCase();
            list = list.filter(f =>
                f.campaign_name.toLowerCase().includes(q) ||
                (f.program_code && f.program_code.toLowerCase().includes(q)) ||
                (f.description && f.description.toLowerCase().includes(q)) ||
                (f.discount_percent && (`${f.discount_percent}%`.includes(q) || `giảm ${f.discount_percent}%`.includes(q))) ||
                String(f.denomination).includes(q)
            );
        }

        return list;
    }, [forecasts, showHidden, selectedCampaign, filterAlert, searchKeyword]);

    if (forecasts.length === 0) {
        return null;
    }

    return (
        <div className="bg-white rounded-3xl border-2 border-blue-200 shadow-sm overflow-hidden">
            {/* Header phân hệ Tổng Hợp & Cảnh Báo Tồn Kho (Click vào để mở rộng/thu gọn) */}
            <div
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                onClick={() => setIsExpanded(!isExpanded)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setIsExpanded(prev => !prev);
                    }
                }}
                className="bg-blue-700 p-4 sm:p-5 text-white border-b-4 border-amber-400 flex flex-wrap items-center justify-between gap-3 cursor-pointer select-none hover:bg-blue-800 transition"
                title="Bấm để mở rộng hoặc thu ẩn bảng tổng hợp dự báo"
            >
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                        <TrendingUp className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="text-sm sm:text-base font-black uppercase tracking-wide text-white">
                                Tổng Hợp Số Lượng &amp; Cảnh báo tồn kho PMH
                            </h2>
                            <span className="bg-blue-800 text-amber-200 text-[10px] font-black px-2 py-0.5 rounded-full border border-blue-500">
                                {filteredForecasts.length} loại PMH
                            </span>
                            {hiddenCampaignNames.length > 0 && (
                                <span className="bg-blue-800 text-amber-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500 flex items-center gap-1">
                                    <EyeOff className="w-2.5 h-2.5 text-amber-300" aria-hidden="true" />
                                    <span>Đã ẩn {hiddenCampaignNames.length} CT</span>
                                </span>
                            )}
                            {urgentCount > 0 && (
                                <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-300">
                                    🚨 {urgentCount} loại cần bổ sung gấp
                                </span>
                            )}
                            {warningCount > 0 && (
                                <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2 py-0.5 rounded-full border border-amber-200">
                                    ⚠️ {warningCount} loại sắp hết
                                </span>
                            )}
                            {activeExpiredForecastCount > 0 && (
                                <span className="bg-rose-900 text-rose-100 text-[10px] font-black px-2 py-0.5 rounded-full border border-rose-400/60">
                                    ⏰ {activeExpiredForecastCount} loại có mã quá hạn
                                </span>
                            )}
                            {urgentCount === 0 && warningCount === 0 && (
                                <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                                    🟢 Tồn kho an toàn
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-blue-100 mt-0.5">
                            Phân tích trung bình cấp mã mỗi ngày và cảnh báo tồn kho PMH
                        </p>
                    </div>
                </div>

                {/* Nút bấm chuyển đổi thu gọn / mở rộng */}
                <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-950 bg-amber-300 hover:bg-amber-400 px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition shadow-xs">
                        <span>{isExpanded ? 'Thu Gọn' : 'Xem Chi Tiết'}</span>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-950" aria-hidden="true" /> : <ChevronDown className="w-4 h-4 text-slate-950" aria-hidden="true" />}
                    </span>
                </div>
            </div>

            {/* VÙNG NỘI DUNG MỞ RỘNG */}
            {isExpanded && (
                <>
                    {/* Thanh lọc chương trình, từ khóa & trạng thái cảnh báo */}
                    <div className="bg-slate-900/95 px-4 py-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                        {/* Nhóm 1: Bộ lọc Chương trình & Ô tìm kiếm */}
                        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <label htmlFor="stock-summary-campaign-filter" className="text-xs font-bold text-slate-300 flex items-center gap-1.5 shrink-0 cursor-pointer">
                                    <Filter className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                                    <span>Chương trình:</span>
                                </label>
                                <select
                                    id="stock-summary-campaign-filter"
                                    name="stock_summary_campaign"
                                    value={selectedCampaign}
                                    onChange={(e) => setSelectedCampaign(e.target.value)}
                                    className="bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-xl px-3 py-1.5 text-xs font-bold text-amber-300 focus:outline-none focus:border-amber-400 flex-1 sm:flex-initial sm:max-w-[260px] truncate cursor-pointer shadow-sm transition"
                                >
                                    <option value="ALL">✨ Tất Cả Chương Trình ({campaignOptions.length})</option>
                                    {campaignOptions.map((c) => (
                                        <option key={c} value={c} className="bg-slate-900 text-white">
                                            {c}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Ô tìm kiếm nhanh */}
                            <div className="relative w-full sm:w-auto sm:min-w-[160px] sm:max-w-[210px]">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                                <input
                                    id="stock-summary-search"
                                    name="stock_summary_search"
                                    type="text"
                                    aria-label="Tìm mệnh giá hoặc ghi chú chương trình"
                                    value={searchKeyword}
                                    onChange={(e) => setSearchKeyword(e.target.value)}
                                    placeholder="Tìm mệnh giá, ghi chú..."
                                    className="w-full pl-8 pr-7 py-1.5 bg-slate-800 border border-slate-700 rounded-xl text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                                />
                                {searchKeyword && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchKeyword('')}
                                        aria-label="Xóa từ khóa tìm kiếm"
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white text-xs cursor-pointer"
                                        title="Xóa tìm kiếm"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Nhóm 2: Bộ lọc 4 trạng thái cảnh báo */}
                        <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto">
                            {/* 1. Tất Cả */}
                            <button
                                type="button"
                                onClick={() => setFilterAlert('ALL')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${filterAlert === 'ALL'
                                    ? 'bg-white text-slate-900 shadow-sm'
                                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                                    }`}
                            >
                                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Tất Cả ({campaignScopedForecasts.length})</span>
                            </button>

                            {/* 2. Gộp chung Cần nạp gấp & Sắp hết */}
                            <button
                                type="button"
                                onClick={() => setFilterAlert('NEED_ATTENTION')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${filterAlert === 'NEED_ATTENTION'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-slate-800/80 text-rose-300 hover:bg-rose-950/50'
                                    }`}
                            >
                                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Cần Nạp Gấp &amp; Sắp Hết ({needAttentionCount})</span>
                            </button>

                            {/* 3. Đủ dùng */}
                            <button
                                type="button"
                                onClick={() => setFilterAlert('SAFE')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${filterAlert === 'SAFE'
                                    ? 'bg-emerald-700 text-white shadow-sm'
                                    : 'bg-slate-800/80 text-emerald-300 hover:bg-emerald-950/50'
                                    }`}
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Đủ Dùng ({safeCount})</span>
                            </button>

                            {/* 4. Đã kết thúc */}
                            <button
                                type="button"
                                onClick={() => setFilterAlert('ENDED')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${filterAlert === 'ENDED'
                                    ? 'bg-slate-700 text-white shadow-sm'
                                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                                    }`}
                            >
                                <Ban className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                                <span>Đã Kết Thúc ({endedCount})</span>
                            </button>

                            {/* 5. PMH có mã quá hạn sử dụng */}
                            <button
                                type="button"
                                onClick={() => setFilterAlert('EXPIRED')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${filterAlert === 'EXPIRED'
                                    ? 'bg-rose-700 text-white shadow-sm'
                                    : 'bg-slate-800/80 text-rose-300 hover:bg-rose-950/50'
                                    }`}
                                title="Lọc các loại PMH đang có mã quá hạn sử dụng"
                            >
                                <Clock className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                                <span>Quá Hạn ({expiredForecastCount})</span>
                            </button>

                            {/* 5. Nút bật/tắt hiển thị các chương trình đã ẩn */}
                            {hiddenForecastsCount > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setShowHidden(!showHidden)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 border ${
                                        showHidden
                                            ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                                            : 'bg-slate-800/80 text-amber-300 hover:bg-slate-800 border-slate-700'
                                    }`}
                                    title={showHidden ? "Đang xem cả các chương trình đã ẩn (bấm để ẩn lại)" : "Bấm để xem các chương trình đã ẩn (lưu trữ)"}
                                >
                                    {showHidden ? <Eye className="w-3.5 h-3.5 text-slate-950" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />}
                                    <span>{showHidden ? `Đang Hiện Đã Ẩn (${hiddenForecastsCount})` : `Hiện Đã Ẩn (${hiddenForecastsCount})`}</span>
                                </button>
                            )}

                            {/* 6. Nút mở Modal Lựa chọn Xóa CT đã kết thúc/hết hạn */}
                            {onOpenDeleteCampaignModal && (
                                <button
                                    type="button"
                                    onClick={onOpenDeleteCampaignModal}
                                    className="px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-500/60 shadow-sm sm:ml-auto"
                                    title="Mở bảng lựa chọn xóa vĩnh viễn các chương trình PMH đã kết thúc (hết hạn)"
                                >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                                    <span>Lựa Chọn Xóa CT Hết Hạn</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Bảng Dữ Liệu Tổng Hợp */}
                    <div className="sm:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                        <span>Chi tiết tồn kho &amp; dự báo theo CT</span>
                        <span className="text-emerald-700">Vuốt ngang →</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black uppercase text-slate-700">
                                    <th className="py-2.5 px-2.5">Chương Trình &amp; Diễn Giải</th>
                                    <th className="py-2.5 px-2 text-center whitespace-nowrap" style={{ width: '122px' }}>Mệnh Giá</th>
                                    <th className="py-2.5 px-1.5 text-right whitespace-nowrap">Tổng Kho</th>
                                    <th className="py-2.5 px-1.5 text-right whitespace-nowrap">Đã Cấp</th>
                                    <th className="py-2.5 px-2 text-right whitespace-nowrap">Còn Lại</th>
                                    <th className="py-2.5 px-2 text-center whitespace-nowrap" style={{ minWidth: '132px' }}>Thao Tác</th>
                                    <th className="py-2.5 px-2 text-center whitespace-nowrap" style={{ width: '98px' }}>TB/Ngày</th>
                                    <th className="py-2.5 px-2 text-center whitespace-nowrap" style={{ width: '96px' }}>Dự Báo Còn</th>
                                    <th className="py-2.5 px-2 text-center whitespace-nowrap">Tình Trạng</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredForecasts.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-8 text-center text-slate-600 font-bold">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                                                    {filterAlert === 'NEED_ATTENTION' ? (
                                                        <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                                                    ) : (
                                                        <Filter className="w-5 h-5 text-slate-500" aria-hidden="true" />
                                                    )}
                                                </div>
                                                <div className="text-sm font-black text-slate-800">
                                                    {filterAlert === 'NEED_ATTENTION'
                                                        ? 'Không có loại PMH nào ở trạng thái Cần nạp gấp hoặc Sắp hết.'
                                                        : 'Không có loại PMH nào thỏa mãn điều kiện lọc.'}
                                                </div>
                                                {filterAlert === 'NEED_ATTENTION' && campaignScopedForecasts.length > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setFilterAlert('ALL')}
                                                        className="mt-1 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm inline-flex items-center gap-1.5"
                                                    >
                                                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                                        <span>Xem tất cả ({campaignScopedForecasts.length} loại PMH)</span>
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredForecasts.map((item) => {
                                        const hot = getDiscountHotStyle(item.denomination, item.discount_percent);
                                        const discountLabel = formatVoucherDiscount(item.denomination, item.discount_percent);
                                        const isEnded = item.alertLevel === 'ENDED' || Boolean(item.is_ended);
                                        const isAutoEnded = Boolean(item.is_auto_ended);
                                        const isFixedQuota = Boolean(item.is_fixed_quota);
                                        const isReusable = Boolean(item.is_reusable);
                                        const isOutOfStock = !isEnded && !isReusable && item.alertLevel === 'OUT_OF_STOCK';
                                        const isCritical = !isEnded && !isReusable && item.alertLevel === 'CRITICAL';
                                        const isWarning = !isEnded && !isReusable && item.alertLevel === 'WARNING';
                                        const percentAvailable = item.total > 0 ? Math.round((item.available / item.total) * 100) : 0;
                                        const rowKey = `${item.campaign_name}_${item.program_code || ''}_${item.denomination}_${item.discount_percent || 0}`;
                                        const hasEditActions = Boolean(
                                            (onToggleQuotaPolicy && !isReusable) ||
                                            onToggleCampaignEndStatus ||
                                            onToggleCampaignHiddenStatus ||
                                            onOpenRenameCampaignModal ||
                                            (onDeleteCampaign && (isEnded || item.alertLevel === 'ENDED' || item.available === 0))
                                        );

                                        return (
                                            <tr
                                                key={rowKey}
                                                className={`hover:bg-slate-50/80 transition ${isEnded
                                                    ? 'bg-slate-100/60 opacity-85'
                                                    : isOutOfStock
                                                        ? 'bg-rose-50/40'
                                                        : isCritical
                                                            ? 'bg-amber-50/30'
                                                            : ''
                                                    }`}
                                            >
                                                {/* Chương Trình & Diễn Giải Điều Kiện */}
                                                <td className="py-2.5 px-2.5">
                                                    <div className="font-black text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                                                        <span>{item.campaign_name}</span>
                                                        {item.program_code && (
                                                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300">
                                                                {item.program_code}
                                                            </span>
                                                        )}
                                                        {isReusable && (
                                                            <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-300 inline-flex items-center gap-0.5" title="Loại PMH chỉ dùng 1 mã lặp lại xuyên suốt chương trình, không lưu lịch sử cấp">
                                                                <Repeat className="w-2.5 h-2.5 text-blue-700" aria-hidden="true" />
                                                                <span>Mã lặp</span>
                                                            </span>
                                                        )}
                                                        {isFixedQuota && !isReusable && (
                                                            <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 border border-slate-700" title="Số lượng cố định: hết mã tự động kết thúc; nếu reset mã chưa dùng sẽ mở lại khả dụng">
                                                                SL cố định
                                                            </span>
                                                        )}
                                                        {onOpenRenameCampaignModal && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onOpenRenameCampaignModal(item.campaign_name)}
                                                                aria-label={`Đổi tên chương trình ${item.campaign_name}`}
                                                                className="p-0.5 rounded text-slate-500 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
                                                                title={`Đổi / Chỉnh sửa tên chương trình "${item.campaign_name}"`}
                                                            >
                                                                <Edit3 className="w-3 h-3" aria-hidden="true" />
                                                            </button>
                                                        )}
                                                        {item.is_hidden && (
                                                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 border border-slate-300 inline-flex items-center gap-0.5" title="Chương trình này đã được ẩn khỏi danh sách lấy mã">
                                                                <EyeOff className="w-2.5 h-2.5 text-slate-600" aria-hidden="true" />
                                                                <span>Đã ẩn</span>
                                                            </span>
                                                        )}
                                                        {isEnded && !item.is_hidden && (
                                                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                                                                Đã đóng
                                                            </span>
                                                        )}
                                                        {(item.expired || 0) > 0 && (
                                                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 inline-flex items-center gap-0.5">
                                                                <Clock className="w-2.5 h-2.5 text-rose-700" aria-hidden="true" />
                                                                <span>{item.expired} quá hạn</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                    {item.description ? (
                                                        <div className="mt-1 space-y-0.5" title={item.description}>
                                                            {parseConditionLines(item.description).map((cond, cIdx) => (
                                                                <div key={cIdx} className="text-[10px] font-medium text-amber-950 flex items-start gap-1 leading-tight">
                                                                    <span className="text-amber-700 font-bold shrink-0">•</span>
                                                                    <span className="truncate max-w-[230px]">{cond}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="text-[10px] text-slate-500 italic mt-0.5">
                                                            Chưa cài đặt điều kiện
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Mệnh Giá (Hiển thị theo thang màu độ hot hoặc giảm theo %) */}
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                    <div className="inline-flex flex-col items-center">
                                                        <div className={`px-2 py-0.5 rounded-lg border font-mono font-black text-xs flex items-center gap-1 ${hot.badgeClass}`}>
                                                            <span className="text-[10px]">{hot.tagIcon}</span>
                                                            <span>{discountLabel}</span>
                                                        </div>
                                                        <span className="text-[9px] font-bold text-slate-500 mt-0.5">
                                                            {hot.label}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Tổng Kho Nạp */}
                                                <td className="py-2.5 px-1.5 text-right font-mono font-bold text-slate-700 whitespace-nowrap">
                                                    {isReusable ? '1 mã' : item.total.toLocaleString('vi-VN')}
                                                </td>

                                                {/* Đã Cấp (Claimed + Used) */}
                                                <td className="py-2.5 px-1.5 text-right font-mono font-bold text-blue-800 whitespace-nowrap" title={isReusable ? 'Mã lặp không lưu lịch sử đã cấp' : undefined}>
                                                    {isReusable ? '—' : (item.claimed + item.used).toLocaleString('vi-VN')}
                                                </td>

                                                {/* Tồn Kho Khả Dụng */}
                                                <td className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                                                    {isReusable ? (
                                                        <>
                                                            <span className="inline-block px-2 py-0.5 rounded font-black text-xs text-blue-900 bg-blue-50 border border-blue-200">
                                                                ∞ Vô hạn
                                                            </span>
                                                            <div className="text-[9.5px] text-blue-700 font-semibold mt-0.5 whitespace-nowrap">
                                                                dùng lặp
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span className={`inline-block px-2 py-0.5 rounded font-black text-xs ${isEnded
                                                                ? 'bg-slate-200 text-slate-700'
                                                                : isOutOfStock
                                                                    ? 'bg-rose-600 text-white'
                                                                    : isCritical
                                                                        ? 'bg-amber-100 text-amber-900 border border-amber-300 font-black'
                                                                        : 'text-emerald-800 font-black bg-emerald-50'
                                                                }`}>
                                                                {item.available.toLocaleString('vi-VN')}
                                                            </span>
                                                            <div className="text-[9.5px] text-slate-500 font-normal mt-0.5 whitespace-nowrap">
                                                                còn {percentAvailable}%
                                                            </div>
                                                        </>
                                                    )}
                                                </td>

                                                {/* Thao Tác Nhanh: Đặt ngay sau "Còn Lại" gồm "Nạp Thêm" & dropdown "Sửa" */}
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-center gap-1">
                                                        {onOpenImportModalWithPreset && !isEnded && !isReusable && (
                                                            <button
                                                                type="button"
                                                                onClick={() => onOpenImportModalWithPreset(item.campaign_name, item.denomination, item.description, item.program_code)}
                                                                className={`px-2 py-1 rounded-xl text-[10.5px] font-black transition cursor-pointer inline-flex items-center gap-1 shadow-sm active:scale-[0.98] whitespace-nowrap ${isOutOfStock || isCritical
                                                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                                                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                                    }`}
                                                                title={`Nạp thêm mã cho chương trình "${item.campaign_name}" (${discountLabel})`}
                                                            >
                                                                <Plus className="w-3 h-3" aria-hidden="true" />
                                                                <span>Nạp Thêm</span>
                                                            </button>
                                                        )}

                                                        {hasEditActions && (
                                                            <button
                                                                type="button"
                                                                aria-haspopup="menu"
                                                                aria-expanded={openMenu?.key === rowKey}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (openMenu?.key === rowKey) {
                                                                        setOpenMenu(null);
                                                                        return;
                                                                    }
                                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                                    const menuWidth = 192;
                                                                    const estimatedHeight = 230;
                                                                    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                                                                    const openUpward = rect.bottom + estimatedHeight > window.innerHeight && rect.top > estimatedHeight;
                                                                    const top = openUpward ? rect.top - 6 : rect.bottom + 6;
                                                                    setOpenMenu({ key: rowKey, top, left, item });
                                                                }}
                                                                className={`px-2 py-1 rounded-xl text-[10.5px] font-bold transition cursor-pointer inline-flex items-center gap-0.5 shadow-sm active:scale-[0.98] whitespace-nowrap border ${
                                                                    openMenu?.key === rowKey
                                                                        ? 'bg-slate-800 text-white border-slate-800'
                                                                        : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                                                                }`}
                                                                title={`Thao tác sửa / quản lý "${item.campaign_name}"`}
                                                            >
                                                                <span>Sửa</span>
                                                                <ChevronDown className={`w-3 h-3 transition-transform ${openMenu?.key === rowKey ? 'rotate-180' : ''}`} aria-hidden="true" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Tốc Độ Tiêu Thụ TB/Ngày */}
                                                <td className="py-2.5 px-2 text-center font-mono whitespace-nowrap">
                                                    {isReusable ? (
                                                        <div className="text-[10px] font-bold text-blue-800">
                                                            Không giới hạn
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <div className="font-bold text-slate-800 text-xs">
                                                                ~{item.avgDailyUsage > 0 ? item.avgDailyUsage : 0} mã/ngày
                                                            </div>
                                                            <div className="text-[9px] text-slate-500">
                                                                {item.claimed + item.used > 0 ? 'theo lịch sử cấp' : 'chưa có dữ liệu'}
                                                            </div>
                                                        </>
                                                    )}
                                                </td>

                                                {/* Dự Báo Còn Bao Nhiêu Ngày */}
                                                <td className="py-2.5 px-2 text-center font-mono whitespace-nowrap">
                                                    {isEnded ? (
                                                        <span className="text-slate-500 font-bold text-xs">
                                                            Đã kết thúc
                                                        </span>
                                                    ) : isReusable ? (
                                                        <span className="text-blue-800 font-bold text-xs">
                                                            Suốt CT
                                                        </span>
                                                    ) : isOutOfStock ? (
                                                        <span className="text-rose-600 font-black text-xs">
                                                            0 ngày
                                                        </span>
                                                    ) : item.daysRemaining !== Infinity ? (
                                                        <span className={`font-black text-xs ${isCritical ? 'text-rose-600' : isWarning ? 'text-amber-800' : 'text-slate-800'
                                                            }`}>
                                                            ~{item.daysRemaining} ngày
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-500 text-[10px]">
                                                            Dồi dào (∞)
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Tình Trạng & Cảnh Báo Bổ Sung */}
                                                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                                                    {isAutoEnded ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-900 text-amber-300 border border-amber-500/50 shadow-sm whitespace-nowrap" title="Đã phát hết số lượng cố định nên tự động kết thúc. Reset mã chưa dùng sẽ mở lại khả dụng.">
                                                            <Ban className="w-3 h-3 text-amber-400" aria-hidden="true" /> HẾT SL - KẾT THÚC
                                                        </span>
                                                    ) : isEnded ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-slate-900 text-rose-300 border border-rose-500/40 shadow-sm whitespace-nowrap">
                                                            <Ban className="w-3 h-3 text-rose-400" aria-hidden="true" /> HẾT MÃ - KẾT THÚC
                                                        </span>
                                                    ) : isReusable ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-900 border border-blue-300 whitespace-nowrap">
                                                            <Repeat className="w-3 h-3 text-blue-700" aria-hidden="true" /> DÙNG LẶP
                                                        </span>
                                                    ) : isOutOfStock ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-600 text-white shadow-sm whitespace-nowrap">
                                                            <Flame className="w-3 h-3" aria-hidden="true" /> TẠM HẾT (CHỜ NẠP)
                                                        </span>
                                                    ) : isCritical ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-black bg-rose-100 text-rose-800 border border-rose-300 whitespace-nowrap">
                                                            <AlertTriangle className="w-3 h-3 text-rose-700" aria-hidden="true" /> SẮP HẾT GẤP
                                                        </span>
                                                    ) : isWarning ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 whitespace-nowrap">
                                                            <Clock className="w-3 h-3 text-amber-700" aria-hidden="true" /> SẮP HẾT
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
                                                            <CheckCircle2 className="w-3 h-3 text-emerald-700" aria-hidden="true" /> ĐỦ DÙNG
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Dropdown Menu thao tác "Sửa" render qua Portal để không bao giờ bị cắt bởi overflow-x-auto */}
            {openMenu && createPortal(
                <div
                    className="fixed inset-0 z-50"
                    onClick={() => setOpenMenu(null)}
                >
                    <div
                        role="menu"
                        style={{
                            position: 'fixed',
                            top: `${openMenu.top}px`,
                            left: `${openMenu.left}px`,
                            width: '192px'
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="bg-white rounded-2xl border border-slate-200 shadow-2xl py-1.5 text-xs font-bold text-slate-800 divide-y divide-slate-100"
                    >
                        {(() => {
                            const menuItem = openMenu.item;
                            const isMenuEnded = menuItem.alertLevel === 'ENDED' || Boolean(menuItem.is_ended);
                            const isMenuReusable = Boolean(menuItem.is_reusable);
                            const isMenuFixedQuota = Boolean(menuItem.is_fixed_quota);
                            const menuDiscountLabel = formatVoucherDiscount(menuItem.denomination, menuItem.discount_percent);

                            return (
                                <>
                                    <div className="px-3 py-1.5 text-[10px] font-black uppercase text-slate-500 truncate">
                                        {menuItem.program_code || menuItem.campaign_name}
                                    </div>
                                    <div className="py-1 space-y-0.5">
                                        {onToggleQuotaPolicy && !isMenuReusable && (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    onToggleQuotaPolicy(menuItem.campaign_name, menuItem.denomination, isMenuFixedQuota, menuItem.program_code, menuItem.discount_percent);
                                                }}
                                                className="w-full px-3 py-2 text-left hover:bg-slate-100 flex items-center gap-2 cursor-pointer"
                                            >
                                                <Layers className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                                                <span>{isMenuFixedQuota ? 'Đổi về: Chờ nạp thêm' : 'Đổi sang: SL cố định'}</span>
                                            </button>
                                        )}

                                        {onToggleCampaignEndStatus && (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    onToggleCampaignEndStatus(menuItem.campaign_name, menuItem.denomination, isMenuEnded, menuItem.program_code);
                                                }}
                                                className={`w-full px-3 py-2 text-left flex items-center gap-2 cursor-pointer ${isMenuEnded ? 'hover:bg-emerald-50 text-emerald-800' : 'hover:bg-rose-50 text-rose-700'}`}
                                            >
                                                {isMenuEnded ? (
                                                    <>
                                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                                        <span>Mở Lại PMH</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Ban className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                                                        <span>Kết Thúc PMH</span>
                                                    </>
                                                )}
                                            </button>
                                        )}

                                        {onToggleCampaignHiddenStatus && (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    onToggleCampaignHiddenStatus(menuItem.campaign_name, Boolean(menuItem.is_hidden), menuItem.denomination, menuItem.program_code);
                                                }}
                                                className="w-full px-3 py-2 text-left hover:bg-amber-50 text-amber-900 flex items-center gap-2 cursor-pointer"
                                                title={`${menuItem.is_hidden ? 'Hiện lại' : 'Ẩn riêng'} PMH "${menuItem.campaign_name}" (${menuDiscountLabel})`}
                                            >
                                                {menuItem.is_hidden ? (
                                                    <>
                                                        <Eye className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                                        <span>Hiện PMH</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <EyeOff className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                                                        <span>Ẩn PMH</span>
                                                    </>
                                                )}
                                            </button>
                                        )}

                                        {onOpenRenameCampaignModal && (
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    onOpenRenameCampaignModal(menuItem.campaign_name);
                                                }}
                                                className="w-full px-3 py-2 text-left hover:bg-blue-50 text-blue-800 flex items-center gap-2 cursor-pointer"
                                            >
                                                <Edit3 className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                                <span>Sửa Tên CT</span>
                                            </button>
                                        )}
                                    </div>

                                    {onDeleteCampaign && (isMenuEnded || menuItem.alertLevel === 'ENDED' || menuItem.available === 0) && (
                                        <div className="py-1">
                                            <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                    setOpenMenu(null);
                                                    onDeleteCampaign(menuItem.campaign_name);
                                                }}
                                                className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-700 flex items-center gap-2 cursor-pointer"
                                            >
                                                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                                                <span>Xóa Vĩnh Viễn CT</span>
                                            </button>
                                        </div>
                                    )}
                                </>
                            );
                        })()}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
