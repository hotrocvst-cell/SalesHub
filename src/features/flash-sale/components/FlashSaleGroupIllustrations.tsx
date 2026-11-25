/**
 * Bộ hình minh họa Vector SVG siêu nhẹ cho 8 nhóm hàng Giờ Vàng Giá Sốc (0 KB băng thông ngoài)
 */
export function FlashSaleGroupIllustration({
    groupName,
    className = 'w-10 h-10'
}: {
    groupName: string;
    className?: string;
}) {
    const norm = groupName.toLowerCase();

    if (norm.includes('tivi')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <rect x="4" y="9" width="40" height="25" rx="3" fill="#0F172A" stroke="#38BDF8" strokeWidth="2.5" />
                <rect x="8" y="13" width="32" height="17" rx="1.5" fill="url(#tvGrad)" />
                <path d="M18 39H30M24 34V39" stroke="#FDE047" strokeWidth="2.5" strokeLinecap="round" />
                <defs>
                    <linearGradient id="tvGrad" x1="8" y1="13" x2="40" y2="30" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#2563EB" />
                        <stop offset="1" stopColor="#EC4899" />
                    </linearGradient>
                </defs>
            </svg>
        );
    }

    if (norm.includes('loa')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <rect x="12" y="6" width="24" height="36" rx="4" fill="#1E293B" stroke="#FBBF24" strokeWidth="2" />
                <circle cx="24" cy="17" r="4.5" fill="#0F172A" stroke="#F87171" strokeWidth="2" />
                <circle cx="24" cy="31" r="7" fill="#0F172A" stroke="#FBBF24" strokeWidth="2" />
                <circle cx="24" cy="31" r="2.5" fill="#FBBF24" />
            </svg>
        );
    }

    if (norm.includes('tủ lạnh')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <rect x="13" y="5" width="22" height="38" rx="3.5" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.5" />
                <line x1="13" y1="20" x2="35" y2="20" stroke="#0284C7" strokeWidth="2" />
                <line x1="30" y1="10" x2="30" y2="16" stroke="#0369A1" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="30" y1="24" x2="30" y2="32" stroke="#0369A1" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
        );
    }

    if (norm.includes('máy giặt')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <rect x="9" y="6" width="30" height="36" rx="4" fill="#F8FAFC" stroke="#2563EB" strokeWidth="2.5" />
                <line x1="9" y1="14" x2="39" y2="14" stroke="#93C5FD" strokeWidth="2" />
                <circle cx="15" cy="10" r="1.5" fill="#EF4444" />
                <circle cx="20" cy="10" r="1.5" fill="#22C55E" />
                <circle cx="24" cy="27" r="8.5" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.5" />
                <path d="M18 28C21 25 27 30 30 26" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" />
            </svg>
        );
    }

    if (norm.includes('lọc nước')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <rect x="14" y="6" width="20" height="36" rx="3" fill="#ECFEFF" stroke="#0891B2" strokeWidth="2.5" />
                <path d="M24 14C24 14 19 20 19 23.5C19 26.5 21.2 28.5 24 28.5C26.8 28.5 29 26.5 29 23.5C29 20 24 14 24 14Z" fill="#06B6D4" />
                <rect x="18" y="33" width="12" height="5" rx="1.5" fill="#0E7490" />
            </svg>
        );
    }

    if (norm.includes('xe đạp')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <circle cx="12" cy="31" r="8" stroke="#F59E0B" strokeWidth="2.5" />
                <circle cx="36" cy="31" r="8" stroke="#F59E0B" strokeWidth="2.5" />
                <path d="M12 31L21 19H31L36 31M21 19L24 31H12M30 15H34" stroke="#EF4444" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        );
    }

    if (norm.includes('quạt')) {
        return (
            <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
                <line x1="24" y1="6" x2="24" y2="18" stroke="#FDE047" strokeWidth="2.5" />
                <circle cx="24" cy="21" r="4" fill="#F59E0B" />
                <ellipse cx="14" cy="24" rx="8" ry="3.2" transform="rotate(-12 14 24)" fill="#38BDF8" />
                <ellipse cx="34" cy="24" rx="8" ry="3.2" transform="rotate(12 34 24)" fill="#38BDF8" />
                <ellipse cx="24" cy="31" rx="3.2" ry="7.5" fill="#38BDF8" />
            </svg>
        );
    }

    // GIA DỤNG mặc định
    return (
        <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
            <rect x="8" y="14" width="32" height="22" rx="4" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.5" />
            <rect x="12" y="19" width="16" height="12" rx="2" fill="#1E293B" />
            <circle cx="34" cy="22" r="2" fill="#DC2626" />
            <circle cx="34" cy="28" r="2" fill="#D97706" />
        </svg>
    );
}
