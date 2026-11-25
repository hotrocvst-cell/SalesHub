import { useNavigate } from 'react-router-dom';
import {
    TrendingUp,
    Activity,
    Award,
    CreditCard,
    Trophy,
    Target,
    Clock,
    RefreshCw,
    ChevronRight,
    BarChart3,
    Store
} from 'lucide-react';
import { useHomeKpiHealth } from '../hooks/useHomeKpiHealth';
import { formatDate, getShortStoreName } from '../../../core/lib/formatters';

function formatMillion(val: number): string {
    if (!isFinite(val)) return '0';
    return val.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export default function HomeKpiHealthSection() {
    const navigate = useNavigate();
    const {
        data,
        loading,
        refresh,
        isStaff,
        isAdmin,
        allowedStores,
        selectedStore,
        setSelectedStore
    } = useHomeKpiHealth();

    if (loading && !data) {
        return (
            <section aria-label="Đang tải chỉ số sức khỏe" className="space-y-2">
                <div className="h-4 w-48 bg-slate-200 rounded animate-pulse" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-24 sm:h-28 rounded-2xl bg-white border border-slate-200 p-3 animate-pulse space-y-2">
                            <div className="h-3 w-20 bg-slate-200 rounded" />
                            <div className="h-6 w-24 bg-slate-200 rounded" />
                            <div className="h-2.5 w-28 bg-slate-100 rounded" />
                        </div>
                    ))}
                </div>
            </section>
        );
    }

    if (!data) return null;

    const statusBadge = (status: 'GOOD' | 'WARN' | 'DANGER') => {
        if (status === 'GOOD') return { dot: 'bg-emerald-500', text: 'text-emerald-700 bg-emerald-50 border-emerald-200', label: 'Đạt tiến độ' };
        if (status === 'WARN') return { dot: 'bg-amber-500', text: 'text-amber-700 bg-amber-50 border-amber-200', label: 'Cần tăng tốc' };
        return { dot: 'bg-rose-500', text: 'text-rose-700 bg-rose-50 border-rose-200', label: 'Chậm' };
    };

    const rescueBadgeStyle = (variant: 'safe' | 'rescued_rev' | 'rescued_emu' | 'thai_san' | 'warning') => {
        if (variant === 'safe') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
        if (variant === 'rescued_rev') return 'bg-teal-50 text-teal-800 border-teal-300';
        if (variant === 'rescued_emu') return 'bg-purple-50 text-purple-800 border-purple-300';
        if (variant === 'thai_san') return 'bg-pink-50 text-pink-800 border-pink-300';
        return 'bg-rose-100 text-rose-800 border-rose-300';
    };

    const showStoreSelector = !isStaff && (isAdmin || allowedStores.length > 1);

    return (
        <section aria-label="Thẻ KPI Sức Khỏe Kinh Doanh" className="space-y-2">
            {/* Thanh tiêu đề + Bộ lọc chọn ST cần xem cho QL/TC */}
            <div className="flex items-center justify-between gap-2 flex-wrap px-1">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="p-1 rounded-lg bg-blue-100 text-blue-700 shrink-0" aria-hidden="true">
                        <BarChart3 className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-xs sm:text-sm font-black text-slate-800 truncate">
                        {data.mode === 'MANAGER'
                            ? `Sức khỏe ${data.scopeLabel}`
                            : `Phong độ cá nhân · ${data.employeeId || data.employeeName}`}
                    </h2>
                    {data.reportDate && (
                        <span className="text-[10.5px] font-semibold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-full shrink-0">
                            Chốt: {formatDate(data.reportDate)}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {showStoreSelector && (
                        <div className="relative flex items-center">
                            <Store className="w-3 h-3 text-slate-500 absolute left-2 pointer-events-none" aria-hidden="true" />
                            <select
                                aria-label="Chọn ST xem KPI"
                                value={selectedStore}
                                onChange={e => setSelectedStore(e.target.value)}
                                className="pl-6 pr-2 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[170px] sm:max-w-[220px]"
                            >
                                {(isAdmin || allowedStores.length > 1) && (
                                    <option value="all">{isAdmin ? 'Toàn Cụm' : 'Tất cả ST phụ trách'}</option>
                                )}
                                {allowedStores.map(s => (
                                    <option key={s.code || s.id || s.name} value={s.name}>
                                        {s.code ? `ST ${s.code} - ` : ''}{getShortStoreName(s.name)}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={refresh}
                        disabled={loading}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-blue-600 px-2 py-1 rounded-lg hover:bg-slate-200/60 transition cursor-pointer disabled:opacity-50 shrink-0"
                        title="Làm mới chỉ số KPI"
                        aria-label="Làm mới chỉ số KPI"
                    >
                        <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                        <span className="hidden sm:inline">Làm mới</span>
                    </button>
                </div>
            </div>

            {/* Lưới 4 thẻ KPI: 2x2 trên Mobile, 4x1 trên PC */}
            {data.mode === 'MANAGER' ? (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                    {/* Card 1: DTQĐ Lũy Kế & %HT Target Tháng */}
                    {(() => {
                        const st = statusBadge(data.healthStatus);
                        return (
                            <button
                                type="button"
                                onClick={() => navigate('/bc-thang?tab=suc-khoe')}
                                className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                            >
                                <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                        DTQĐ Lũy Kế
                                    </span>
                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-black border shrink-0 ${st.text}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                        <span className="hidden sm:inline">{st.label}</span>
                                    </span>
                                </div>

                                <div>
                                    <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                        {formatMillion(data.totalRevQd)} <span className="text-xs font-bold text-slate-500">tr</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10.5px] font-bold mt-1">
                                        <span className="text-blue-700 tabular-nums">%HT: {data.completionRate.toFixed(1)}%</span>
                                        <span className="text-slate-300">•</span>
                                        <span className="text-indigo-600 tabular-nums">%DK: {data.forecastRate.toFixed(0)}%</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                                    <span className="truncate">Target: {formatMillion(data.totalTarget)} tr</span>
                                    <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                                </div>
                            </button>
                        );
                    })()}

                    {/* Card 2: Nhịp Doanh Thu Ngày */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=nhip')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Nhịp DT Ngày
                            </span>
                            <span className="p-1 rounded-lg bg-sky-50 text-sky-600 shrink-0" aria-hidden="true">
                                <Activity className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {formatMillion(data.latestDayRevQd)} <span className="text-xs font-bold text-slate-500">tr/ngày</span>
                            </div>
                            <p className="text-[10.5px] font-bold mt-1 tabular-nums text-slate-600 truncate">
                                Mục tiêu cần: <span className={data.latestDayRevQd >= data.requiredDailyPace ? 'text-emerald-600' : 'text-amber-600'}>{formatMillion(data.requiredDailyPace)} tr/ngày</span>
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Xem nhịp doanh thu</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 3: Sức Khỏe Thi Đua Ngành Hàng */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=thidua')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Thi Đua Ngành Hàng
                            </span>
                            <span className="p-1 rounded-lg bg-amber-50 text-amber-600 shrink-0" aria-hidden="true">
                                <Award className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.achievedCampaigns} <span className="text-xs font-bold text-slate-500">/ {data.totalCampaigns} đã đạt</span>
                            </div>
                            <p className="text-[10.5px] font-bold text-amber-700 mt-1 tabular-nums truncate">
                                Dự kiến đạt: {data.forecastAchievedCampaigns}/{data.totalCampaigns} NH ({data.totalCampaigns > 0 ? Math.round((data.forecastAchievedCampaigns / data.totalCampaigns) * 100) : 0}%)
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Doanh thu &amp; Thi đua</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 4: Tỷ Trọng Trả Góp (TG) ST/Cụm */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=suc-khoe')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Tỷ Trọng Trả Góp
                            </span>
                            <span className="p-1 rounded-lg bg-emerald-50 text-emerald-600 shrink-0" aria-hidden="true">
                                <CreditCard className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.installmentRate.toFixed(1)}%
                            </div>
                            <p className="text-[10.5px] font-bold text-emerald-700 mt-1 tabular-nums truncate">
                                DT Trả góp: {formatMillion(data.installmentRev)} tr
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Sức khỏe vượt trội</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                    {/* Card 1 (NV): Thứ Hạng Tại ST & Đánh Giá (từ cột cuối bảng xếp hạng) */}
                    <button
                        type="button"
                        onClick={() => navigate('/tong-hop-xep-hang-nhan-vien')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Xếp Hạng Tại ST
                            </span>
                            <span className="p-1 rounded-lg bg-amber-50 text-amber-600 shrink-0" aria-hidden="true">
                                <Trophy className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-base sm:text-lg font-black text-slate-900 tabular-nums leading-tight">
                                DT: #{data.revenueRank || '--'} <span className="text-slate-300">·</span> TĐ: #{data.emulationRank || '--'}
                            </div>
                            <div className="mt-1 flex items-center gap-1.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border ${rescueBadgeStyle(data.badgeVariant)}`}>
                                    {data.badgeVariant === 'rescued_rev' || data.badgeVariant === 'rescued_emu' ? <span>🛟</span> : data.badgeVariant === 'thai_san' ? <span>🤰</span> : null}
                                    <span>{data.evaluationLabel}</span>
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Tổng {data.totalRankedEmployees} NV · Xem BXH</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 2 (NV): DTQĐ Cá Nhân & %HT Target Tháng */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                DTQĐ Cá Nhân
                            </span>
                            <span className="p-1 rounded-lg bg-blue-50 text-blue-600 shrink-0" aria-hidden="true">
                                <Target className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {formatMillion(data.revenueQd)} <span className="text-xs font-bold text-slate-500">tr</span>
                            </div>
                            <p className="text-[10.5px] font-bold mt-1 tabular-nums text-blue-700 truncate">
                                %HT: {data.completionRate.toFixed(1)}% · {data.remainingToTarget > 0 ? `Thiếu ${formatMillion(data.remainingToTarget)} tr` : `Vượt +${formatMillion(Math.abs(data.remainingToTarget))} tr`}
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Target: {formatMillion(data.revenueTarget)} tr</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 3 (NV): Tỷ Trọng Trả Góp & Nhóm Thi Đua Cá Nhân */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Trả Góp &amp; Thi Đua
                            </span>
                            <span className="p-1 rounded-lg bg-emerald-50 text-emerald-600 shrink-0" aria-hidden="true">
                                <TrendingUp className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.installmentRate.toFixed(1)}% <span className="text-xs font-bold text-slate-500">TG</span>
                            </div>
                            <p className="text-[10.5px] font-bold text-emerald-700 mt-0.5 tabular-nums truncate">
                                Đã đạt: {data.achievedCampaigns}/{data.totalAssignedCampaigns} · DK: {data.forecastAchievedCampaigns}/{data.totalAssignedCampaigns} NH
                            </p>
                            {data.scoringMode === 'POINTS' && (
                                <p className="text-[10px] font-black text-blue-700 tabular-nums truncate">
                                    Điểm thi đua: {data.pointsAchieved}/{data.pointsTotal} đ
                                </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Chi tiết cá nhân</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 4 (NV): Giờ Công & Năng Suất */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-white hover:border-blue-400 active:scale-[0.98] border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-bold text-slate-500 truncate">
                                Giờ Công &amp; Năng Suất
                            </span>
                            <span className="p-1 rounded-lg bg-purple-50 text-purple-600 shrink-0" aria-hidden="true">
                                <Clock className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.workHours.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} <span className="text-xs font-bold text-slate-500">giờ</span>
                            </div>
                            <p className="text-[10.5px] font-bold text-purple-700 mt-1 tabular-nums truncate">
                                Năng suất: {data.productivityPerHour.toFixed(2)} tr/giờ
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 group-hover:text-blue-600 pt-1 border-t border-slate-100">
                            <span>Xem hiệu suất chi tiết</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>
                </div>
            )}
        </section>
    );
}
