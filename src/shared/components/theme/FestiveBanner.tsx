import { useSystemTheme } from '../../contexts/ThemeContext';
import { Sparkles, X } from 'lucide-react';

const CHRISTMAS_LIGHTS = [
    'bg-yellow-300 shadow-[0_0_10px_2px_rgba(253,224,71,0.95)]',
    'bg-rose-400 shadow-[0_0_10px_2px_rgba(251,113,133,0.95)]',
    'bg-emerald-300 shadow-[0_0_10px_2px_rgba(110,231,183,0.95)]',
    'bg-sky-300 shadow-[0_0_10px_2px_rgba(125,211,252,0.95)]'
];

export default function FestiveBanner() {
    const { activeTheme, themeConfig, isBannerDismissed, dismissBanner } = useSystemTheme();

    if (activeTheme === 'DEFAULT' || !themeConfig.banner_enabled || isBannerDismissed) {
        return null;
    }

    const isChristmas = activeTheme === 'CHRISTMAS';

    const bannerText = (themeConfig.custom_banner_texts && themeConfig.custom_banner_texts[activeTheme])
        || (activeTheme === themeConfig.theme_id ? themeConfig.banner_text : '')
        || (
            isChristmas
                ? '🎄 Giáng Sinh An Lành - Chúc Team Bứt Phá Doanh Số & Chinh Phục Mọi Mục Tiêu! ❄️'
                : '🌸 Chúc Mừng Năm Mới - Vạn Sự Như Ý - Tấn Tài Tấn Lộc - Doanh Số Thăng Hoa! 🧧'
        );

    return (
        <div
            className={`relative px-3 sm:px-5 text-white text-sm sm:text-base md:text-lg font-black shadow-md select-none transition-all z-35 flex items-center justify-between gap-2 overflow-hidden print:hidden ${
                isChristmas
                    ? 'pt-4 pb-2.5 sm:pt-4 sm:pb-3 bg-gradient-to-r from-red-900 via-rose-800 to-emerald-900 border-b-2 border-amber-300/60'
                    : 'py-2.5 sm:py-3 bg-gradient-to-r from-red-800 via-red-600 to-amber-600 border-b border-yellow-300/60'
            }`}
        >
            {/* Vệt ánh sáng lướt nhẹ tạo độ lung linh */}
            <div
                className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-festive-shimmer"
                aria-hidden="true"
            />

            {/* Dây đèn LED treo gọn gàng dọc mép trên (không đè lên chữ) hoặc Đèn lồng Tết */}
            {isChristmas ? (
                <div
                    className="pointer-events-none absolute top-0 left-0 right-0 flex items-start justify-around px-4"
                    aria-hidden="true"
                >
                    <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-slate-950/50" />
                    {Array.from({ length: 12 }).map((_, idx) => (
                        <div
                            key={idx}
                            className={`flex flex-col items-center ${idx >= 8 ? 'hidden sm:flex' : 'flex'}`}
                        >
                            <span className="w-1.5 h-1 bg-slate-900 rounded-b-xs" />
                            <span
                                style={{ animationDelay: `${(idx % 4) * 0.4}s` }}
                                className={`w-2 h-2.5 rounded-full animate-festive-twinkle ${CHRISTMAS_LIGHTS[idx % CHRISTMAS_LIGHTS.length]}`}
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <div
                    className="pointer-events-none absolute inset-y-0 left-2 right-10 flex items-center justify-between opacity-90"
                    aria-hidden="true"
                >
                    <span className="text-sm animate-festive-sway hidden sm:inline drop-shadow">🏮</span>
                    <span className="text-sm animate-festive-sway hidden sm:inline drop-shadow" style={{ animationDelay: '0.8s' }}>🏮</span>
                </div>
            )}

            <div className="relative z-10 flex items-center justify-center gap-2 sm:gap-2.5 flex-1 text-center min-w-0">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 animate-pulse shrink-0 hidden sm:inline" aria-hidden="true" />
                <p className="truncate tracking-wide drop-shadow-sm leading-snug">
                    {bannerText}
                </p>
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-yellow-300 animate-pulse shrink-0 hidden sm:inline" aria-hidden="true" />
            </div>

            <button
                type="button"
                onClick={dismissBanner}
                className="relative z-10 p-1 rounded-lg hover:bg-black/25 text-white/85 hover:text-white transition shrink-0 cursor-pointer"
                title="Tạm ẩn thông báo (F5 hoặc sang ngày mới tự hiện lại, hoặc bấm Hiện lời chúc ở góc dưới phải)"
                aria-label="Đóng thông báo lễ hội"
            >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
        </div>
    );
}
