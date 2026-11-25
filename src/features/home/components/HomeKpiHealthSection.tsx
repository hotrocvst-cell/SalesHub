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
            <section
                aria-label="Đang tải chỉ số sức khỏe"
                className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-blue-50/50 to-indigo-50/60 border border-blue-200/70 p-3 sm:p-4 shadow-xs space-y-2.5"
            >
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

    const statusBadgeOnDark = (status: 'GOOD' | 'WARN' | 'DANGER') => {
        if (status === 'GOOD') return { dot: 'bg-emerald-400', text: 'text-emerald-100 bg-emerald-500/25 border-emerald-300/40', label: 'Đạt tiến độ' };
        if (status === 'WARN') return { dot: 'bg-amber-400', text: 'text-amber-100 bg-amber-500/25 border-amber-300/40', label: 'Cần tăng tốc' };
        return { dot: 'bg-rose-400', text: 'text-rose-100 bg-rose-500/30 border-rose-300/40', label: 'Chậm' };
    };

    const rescueBadgeOnDark = (variant: 'safe' | 'rescued_rev' | 'rescued_emu' | 'thai_san' | 'warning') => {
        if (variant === 'safe') return 'bg-emerald-400/20 text-emerald-100 border-emerald-300/40';
        if (variant === 'rescued_rev') return 'bg-teal-400/20 text-teal-100 border-teal-300/40';
        if (variant === 'rescued_emu') return 'bg-purple-400/25 text-purple-100 border-purple-300/40';
        if (variant === 'thai_san') return 'bg-pink-400/25 text-pink-100 border-pink-300/40';
        return 'bg-rose-500/35 text-rose-100 border-rose-300/50';
    };

    const showStoreSelector = !isStaff && (isAdmin || allowedStores.length > 1);

    return (
        <section
            aria-label="Thẻ KPI Sức Khỏe Kinh Doanh"
            className="rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white via-blue-50/45 to-indigo-50/60 border border-blue-200/80 p-3 sm:p-4 shadow-sm space-y-3"
        >
            {/* Thanh tiêu đề nổi bật + Bộ lọc chọn ST cần xem cho QL/TC */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                    <span
                        className="p-1.5 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-xs shrink-0"
                        aria-hidden="true"
                    >
                        <BarChart3 className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                        {data.mode === 'MANAGER'
                            ? `Sức khỏe ${data.scopeLabel}`
                            : `Phong độ cá nhân · ${data.employeeId || data.employeeName}`}
                    </h2>
                    {data.reportDate && (
                        <span className="text-[10.5px] font-bold text-blue-800 bg-blue-100/80 border border-blue-200 px-2 py-0.5 rounded-full shrink-0">
                            Chốt: {formatDate(data.reportDate)}
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                    {showStoreSelector && (
                        <div className="relative flex items-center">
                            <Store className="w-3 h-3 text-blue-600 absolute left-2 pointer-events-none" aria-hidden="true" />
                            <select
                                aria-label="Chọn ST xem KPI"
                                value={selectedStore}
                                onChange={e => setSelectedStore(e.target.value)}
                                className="pl-6 pr-2 py-1 rounded-xl bg-white border border-blue-200 text-[11px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer max-w-[170px] sm:max-w-[220px] shadow-2xs"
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
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-xl transition cursor-pointer disabled:opacity-50 shrink-0 shadow-2xs"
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
                    {/* Card 1: DTQĐ Lũy Kế & %HT Target Tháng (Hero Blue-Indigo Gradient) */}
                    {(() => {
                        const st = statusBadgeOnDark(data.healthStatus);
                        return (
                            <button
                                type="button"
                                onClick={() => navigate('/bc-thang?tab=suc-khoe')}
                                className="relative overflow-hidden text-left bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 hover:from-blue-600 hover:to-indigo-700 active:scale-[0.98] border border-blue-500/50 rounded-2xl p-3 sm:p-3.5 shadow-md shadow-blue-900/15 transition cursor-pointer flex flex-col justify-between gap-2 group text-white"
                            >
                                <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-white/10 blur-xl pointer-events-none" aria-hidden="true" />
                                <div className="relative flex items-center justify-between gap-1.5">
                                    <span className="text-[10.5px] sm:text-xs font-extrabold text-blue-100 truncate">
                                        DTQĐ Lũy Kế
                                    </span>
                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9.5px] font-black border shrink-0 backdrop-blur-xs ${st.text}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                        <span className="hidden sm:inline">{st.label}</span>
                                    </span>
                                </div>

                                <div className="relative">
                                    <div className="text-lg sm:text-xl font-black text-white tabular-nums leading-tight drop-shadow-2xs">
                                        {formatMillion(data.totalRevQd)} <span className="text-xs font-bold text-blue-200">tr</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-[10.5px] font-extrabold mt-1">
                                        <span className="text-amber-300 tabular-nums">%HT: {data.completionRate.toFixed(1)}%</span>
                                        <span className="text-blue-300/60">•</span>
                                        <span className="text-cyan-200 tabular-nums">%DK: {data.forecastRate.toFixed(0)}%</span>
                                    </div>
                                </div>

                                <div className="relative flex items-center justify-between text-[10px] font-bold text-blue-100/90 group-hover:text-white pt-1.5 border-t border-white/15">
                                    <span className="truncate">Target: {formatMillion(data.totalTarget)} tr</span>
                                    <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                                </div>
                            </button>
                        );
                    })()}

                    {/* Card 2: Nhịp Doanh Thu Ngày (Sky-Cyan Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=nhip')}
                        className="text-left bg-gradient-to-br from-sky-50/95 via-white to-cyan-50/90 hover:border-sky-400 active:scale-[0.98] border border-sky-200 border-t-4 border-t-sky-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-sky-900 truncate">
                                Nhịp DT Ngày
                            </span>
                            <span className="p-1.5 rounded-xl bg-sky-500 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <Activity className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {formatMillion(data.latestDayRevQd)} <span className="text-xs font-bold text-slate-500">tr/ngày</span>
                            </div>
                            <p className="text-[10.5px] font-bold mt-1 tabular-nums text-slate-600 truncate">
                                Cần đạt: <span className={data.latestDayRevQd >= data.requiredDailyPace ? 'text-emerald-700 font-extrabold' : 'text-amber-700 font-extrabold'}>{formatMillion(data.requiredDailyPace)} tr/ngày</span>
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-sky-700/80 group-hover:text-sky-700 pt-1.5 border-t border-sky-100">
                            <span>Xem nhịp doanh thu</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 3: Sức Khỏe Thi Đua Ngành Hàng (Amber-Orange Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=thidua')}
                        className="text-left bg-gradient-to-br from-amber-50/95 via-white to-orange-50/85 hover:border-amber-400 active:scale-[0.98] border border-amber-200 border-t-4 border-t-amber-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-amber-950 truncate">
                                Thi Đua Ngành Hàng
                            </span>
                            <span className="p-1.5 rounded-xl bg-amber-500 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <Award className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.achievedCampaigns} <span className="text-xs font-bold text-slate-500">/ {data.totalCampaigns} đã đạt</span>
                            </div>
                            <p className="text-[10.5px] font-extrabold text-amber-800 mt-1 tabular-nums truncate">
                                Dự kiến đạt: {data.forecastAchievedCampaigns}/{data.totalCampaigns} NH ({data.totalCampaigns > 0 ? Math.round((data.forecastAchievedCampaigns / data.totalCampaigns) * 100) : 0}%)
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-amber-800/80 group-hover:text-amber-800 pt-1.5 border-t border-amber-100">
                            <span>Doanh thu &amp; Thi đua</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 4: Tỷ Trọng Trả Góp (TG) ST/Cụm (Emerald-Teal Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/bc-thang?tab=suc-khoe')}
                        className="text-left bg-gradient-to-br from-emerald-50/95 via-white to-teal-50/85 hover:border-emerald-400 active:scale-[0.98] border border-emerald-200 border-t-4 border-t-emerald-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-emerald-950 truncate">
                                Tỷ Trọng Trả Góp
                            </span>
                            <span className="p-1.5 rounded-xl bg-emerald-500 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <CreditCard className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.installmentRate.toFixed(1)}%
                            </div>
                            <p className="text-[10.5px] font-extrabold text-emerald-800 mt-1 tabular-nums truncate">
                                DT Trả góp: {formatMillion(data.installmentRev)} tr
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800/80 group-hover:text-emerald-800 pt-1.5 border-t border-emerald-100">
                            <span>Sức khỏe vượt trội</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                    {/* Card 1 (NV): Thứ Hạng Tại ST & Đánh Giá (Hero Indigo-Blue Gradient) */}
                    <button
                        type="button"
                        onClick={() => navigate('/tong-hop-xep-hang-nhan-vien')}
                        className="relative overflow-hidden text-left bg-gradient-to-br from-blue-600 via-indigo-700 to-violet-800 hover:from-blue-600 hover:to-violet-700 active:scale-[0.98] border border-blue-500/50 rounded-2xl p-3 sm:p-3.5 shadow-md shadow-indigo-900/15 transition cursor-pointer flex flex-col justify-between gap-2 group text-white"
                    >
                        <div className="absolute -top-6 -right-6 w-20 h-20 rounded-full bg-white/10 blur-xl pointer-events-none" aria-hidden="true" />
                        <div className="relative flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-indigo-100 truncate">
                                Xếp Hạng Tại ST
                            </span>
                            <span className="p-1.5 rounded-xl bg-amber-400 text-slate-950 shadow-2xs shrink-0" aria-hidden="true">
                                <Trophy className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div className="relative">
                            <div className="text-base sm:text-lg font-black text-white tabular-nums leading-tight">
                                DT: #{data.revenueRank || '--'} <span className="text-indigo-200/70">·</span> TĐ: #{data.emulationRank || '--'}
                            </div>
                            <div className="mt-1.5 flex items-center gap-1.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border backdrop-blur-xs ${rescueBadgeOnDark(data.badgeVariant)}`}>
                                    {data.badgeVariant === 'rescued_rev' || data.badgeVariant === 'rescued_emu' ? <span>🛟</span> : data.badgeVariant === 'thai_san' ? <span>🤰</span> : null}
                                    <span>{data.evaluationLabel}</span>
                                </span>
                            </div>
                        </div>

                        <div className="relative flex items-center justify-between text-[10px] font-bold text-indigo-100/90 group-hover:text-white pt-1.5 border-t border-white/15">
                            <span>Tổng {data.totalRankedEmployees} NV · Xem BXH</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 2 (NV): DTQĐ Cá Nhân & %HT Target Tháng (Sky-Blue Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-gradient-to-br from-sky-50/95 via-white to-blue-50/90 hover:border-sky-400 active:scale-[0.98] border border-sky-200 border-t-4 border-t-sky-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-sky-950 truncate">
                                DTQĐ Cá Nhân
                            </span>
                            <span className="p-1.5 rounded-xl bg-sky-500 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <Target className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {formatMillion(data.revenueQd)} <span className="text-xs font-bold text-slate-500">tr</span>
                            </div>
                            <p className="text-[10.5px] font-extrabold mt-1 tabular-nums text-blue-700 truncate">
                                %HT: {data.completionRate.toFixed(1)}% · {data.remainingToTarget > 0 ? `Thiếu ${formatMillion(data.remainingToTarget)} tr` : `Vượt +${formatMillion(Math.abs(data.remainingToTarget))} tr`}
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-sky-800/80 group-hover:text-sky-800 pt-1.5 border-t border-sky-100">
                            <span>Target: {formatMillion(data.revenueTarget)} tr</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 3 (NV): Tỷ Trọng Trả Góp & Nhóm Thi Đua Cá Nhân (Amber-Emerald Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-gradient-to-br from-emerald-50/95 via-white to-teal-50/85 hover:border-emerald-400 active:scale-[0.98] border border-emerald-200 border-t-4 border-t-emerald-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-emerald-950 truncate">
                                Trả Góp &amp; Thi Đua
                            </span>
                            <span className="p-1.5 rounded-xl bg-emerald-500 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <TrendingUp className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.installmentRate.toFixed(1)}% <span className="text-xs font-bold text-slate-500">TG</span>
                            </div>
                            <p className="text-[10.5px] font-extrabold text-emerald-800 mt-0.5 tabular-nums truncate">
                                Đạt: {data.achievedCampaigns}/{data.totalAssignedCampaigns} · DK: {data.forecastAchievedCampaigns}/{data.totalAssignedCampaigns} NH
                            </p>
                            {data.scoringMode === 'POINTS' && (
                                <p className="text-[10px] font-black text-blue-700 tabular-nums truncate">
                                    Điểm thi đua: {data.pointsAchieved}/{data.pointsTotal} đ
                                </p>
                            )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-emerald-800/80 group-hover:text-emerald-800 pt-1.5 border-t border-emerald-100">
                            <span>Chi tiết cá nhân</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>

                    {/* Card 4 (NV): Giờ Công & Năng Suất (Purple-Fuchsia Accent) */}
                    <button
                        type="button"
                        onClick={() => navigate('/chi-tiet-nhan-vien')}
                        className="text-left bg-gradient-to-br from-purple-50/95 via-white to-fuchsia-50/85 hover:border-purple-400 active:scale-[0.98] border border-purple-200 border-t-4 border-t-purple-500 rounded-2xl p-3 sm:p-3.5 shadow-xs transition cursor-pointer flex flex-col justify-between gap-2 group"
                    >
                        <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[10.5px] sm:text-xs font-extrabold text-purple-950 truncate">
                                Giờ Công &amp; Năng Suất
                            </span>
                            <span className="p-1.5 rounded-xl bg-purple-600 text-white shadow-2xs shrink-0" aria-hidden="true">
                                <Clock className="w-3.5 h-3.5" />
                            </span>
                        </div>

                        <div>
                            <div className="text-lg sm:text-xl font-black text-slate-900 tabular-nums leading-tight">
                                {data.workHours.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} <span className="text-xs font-bold text-slate-500">giờ</span>
                            </div>
                            <p className="text-[10.5px] font-extrabold text-purple-800 mt-1 tabular-nums truncate">
                                Năng suất: {data.productivityPerHour.toFixed(2)} tr/giờ
                            </p>
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-bold text-purple-800/80 group-hover:text-purple-800 pt-1.5 border-t border-purple-100">
                            <span>Xem hiệu suất chi tiết</span>
                            <ChevronRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </div>
                    </button>
                </div>
            )}
        </section>
    );
}
