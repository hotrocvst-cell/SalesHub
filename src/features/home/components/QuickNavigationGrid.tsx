import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    Flame,
    ArrowRight,
    TrendingUp
} from 'lucide-react';
import { usePermissions } from '../../../shared/contexts/PermissionContext';
import { useAuth } from '../../../shared/contexts/AuthContext';
import { getLocalPageVisits, syncPageVisitsFromCloud } from '../../../core/lib/pageVisitService';
import { QUICK_NAV_CARDS } from '../data/quickNavCards';

export default function QuickNavigationGrid() {
    const { canAccessPage } = usePermissions();
    const { currentUser } = useAuth();

    // 1. Quản lý số lượt truy cập trang của người dùng
    const [pageVisits, setPageVisits] = useState<Record<string, number>>(() => {
        return getLocalPageVisits(currentUser?.employee_id || '');
    });

    // 2. Lắng nghe cập nhật realtime và đồng bộ từ Supabase Cloud
    useEffect(() => {
        const empId = currentUser?.employee_id || '';
        setPageVisits(getLocalPageVisits(empId));

        const handlePageVisited = (event: any) => {
            const detail = event?.detail;
            if (detail?.pagePath && typeof detail?.count === 'number') {
                setPageVisits(prev => ({
                    ...prev,
                    [detail.pagePath]: detail.count
                }));
            }
        };

        window.addEventListener('saleshub_page_visited', handlePageVisited);

        if (empId) {
            syncPageVisitsFromCloud(empId).then(cloudData => {
                if (cloudData) {
                    setPageVisits(cloudData);
                }
            });
        }

        return () => {
            window.removeEventListener('saleshub_page_visited', handlePageVisited);
        };
    }, [currentUser?.employee_id]);

    // 3. Lọc tất cả các thẻ mà người dùng được phân quyền truy cập
    const visibleCards = useMemo(() => {
        return QUICK_NAV_CARDS.filter(card => canAccessPage(card.path).allowed);
    }, [canAccessPage]);

    // 4. Danh sách Top 6 trang có lượt truy cập cao nhất của user
    const top6Cards = useMemo(() => {
        if (visibleCards.length === 0) return [];
        return [...visibleCards]
            .sort((a, b) => {
                const countA = pageVisits[a.path] || 0;
                const countB = pageVisits[b.path] || 0;
                return countB - countA;
            })
            .slice(0, 6);
    }, [visibleCards, pageVisits]);

    if (top6Cards.length === 0) {
        return null;
    }

    // Huy hiệu thứ hạng Top
    const getRankBadge = (index: number) => {
        if (index === 0) return { label: '#1 Top', bg: 'bg-amber-500 text-white shadow-amber-200 shadow-sm' };
        if (index === 1) return { label: '#2 Top', bg: 'bg-slate-700 text-white shadow-slate-200 shadow-sm' };
        if (index === 2) return { label: '#3 Top', bg: 'bg-amber-700 text-white shadow-amber-900/10 shadow-sm' };
        return { label: `#${index + 1}`, bg: 'bg-slate-100 text-slate-600 border border-slate-200/80' };
    };

    return (
        <div className="p-4 sm:p-5 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-500/5 via-orange-500/5 to-transparent border border-amber-200/70 shadow-sm space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="p-1.5 rounded-xl bg-amber-500 text-white shadow-sm shrink-0" aria-hidden="true">
                                <Flame className="w-4 h-4 fill-white" />
                            </span>
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                                        Trang Bạn Hay Dùng Nhất
                                    </h2>
                                    <span className="text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200/80">
                                        Top 6 Cá Nhân
                                    </span>
                                </div>
                                <p className="text-[10.5px] font-medium text-slate-600">
                                    Tự động xếp hạng theo số lần truy cập thực tế của bạn
                                </p>
                            </div>
                        </div>

                        <span className="text-[10px] font-bold text-slate-500 self-start sm:self-auto">
                            Tự động đồng bộ Cloud
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                        {top6Cards.map((card, idx) => {
                            const IconComponent = card.icon;
                            const visits = pageVisits[card.path] || 0;
                            const rank = getRankBadge(idx);

                            return (
                                <Link
                                    key={`top-${card.path}`}
                                    to={card.path}
                                    className={`group relative p-3 sm:p-3.5 rounded-2xl bg-white border border-slate-200/90 hover:border-amber-400 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden bg-gradient-to-br ${card.gradient} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
                                >
                                    <div>
                                        <div className="flex items-start justify-between gap-2 mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black shrink-0 transition group-hover:scale-105 ${card.iconBg}`} aria-hidden="true">
                                                    <IconComponent className="w-4 h-4" />
                                                </div>
                                                <span className={`text-[9.5px] font-black px-1.5 py-0.5 rounded-md tabular-nums ${rank.bg}`}>
                                                    {rank.label}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                {visits > 0 && (
                                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/60 tabular-nums" title={`Đã mở ${visits} lần`}>
                                                        {visits} lần
                                                    </span>
                                                )}
                                                {card.badge && (
                                                    <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-tight border ${card.badgeColor}`}>
                                                        {card.badge}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <h3 className="font-extrabold text-slate-900 text-xs sm:text-sm group-hover:text-blue-600 transition leading-snug line-clamp-1">
                                            {card.title}
                                        </h3>

                                        <p className="text-[10.5px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                                            {card.description}
                                        </p>
                                    </div>

                                    <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[10.5px] font-bold text-slate-500 group-hover:text-blue-600 transition">
                                        <span className="flex items-center gap-1 text-amber-600">
                                            <TrendingUp className="w-3 h-3 text-amber-500 shrink-0" aria-hidden="true" />
                                            <span>Mở nhanh</span>
                                        </span>
                                        <ArrowRight className="w-3 h-3 transition group-hover:translate-x-1 shrink-0" aria-hidden="true" />
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
        </div>
    );
}
