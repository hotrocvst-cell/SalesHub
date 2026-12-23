import { useSystemTheme } from '../../contexts/ThemeContext';

/**
 * Cây Thông Noel Vector SVG siêu nhẹ (< 1KB, 0 băng thông ảnh ngoài)
 */
export function ChristmasTreeSvg({ className = 'w-14 h-16' }: { className?: string }) {
    return (
        <svg viewBox="0 0 80 96" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            {/* Thân cây */}
            <rect x="34" y="76" width="12" height="14" rx="2" fill="#78350F" />
            {/* Hộp quà dưới gốc */}
            <rect x="16" y="79" width="14" height="11" rx="2" fill="#DC2626" />
            <rect x="22" y="79" width="2.5" height="11" fill="#FDE047" />
            <rect x="16" y="83" width="14" height="2.5" fill="#FDE047" />
            <rect x="51" y="81" width="12" height="9" rx="2" fill="#2563EB" />
            <rect x="56" y="81" width="2" height="9" fill="#FBBF24" />

            {/* Tán lá thông 3 tầng */}
            <path d="M40 34L12 78H68L40 34Z" fill="#14532D" />
            <path d="M40 22L17 58H63L40 22Z" fill="#166534" />
            <path d="M40 12L23 40H57L40 12Z" fill="#15803D" />

            {/* Viền tuyết phủ nhẹ trên tán lá */}
            <path d="M23 40C28 38 34 42 40 39C46 42 52 38 57 40" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
            <path d="M17 58C24 55 32 60 40 57C48 60 56 55 63 58" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />

            {/* Đèn & Quả châu nhấp nháy */}
            <circle cx="32" cy="33" r="2.6" fill="#FDE047" className="animate-festive-twinkle" />
            <circle cx="47" cy="36" r="2.6" fill="#FB7185" className="animate-festive-twinkle" style={{ animationDelay: '0.4s' }} />
            <circle cx="26" cy="51" r="2.8" fill="#38BDF8" className="animate-festive-twinkle" style={{ animationDelay: '0.8s' }} />
            <circle cx="41" cy="49" r="3" fill="#EF4444" className="animate-festive-twinkle" style={{ animationDelay: '0.2s' }} />
            <circle cx="53" cy="52" r="2.6" fill="#FDE047" className="animate-festive-twinkle" style={{ animationDelay: '1.1s' }} />
            <circle cx="22" cy="69" r="3" fill="#FDE047" className="animate-festive-twinkle" style={{ animationDelay: '0.6s' }} />
            <circle cx="38" cy="68" r="3" fill="#FB7185" className="animate-festive-twinkle" style={{ animationDelay: '1.3s' }} />
            <circle cx="55" cy="70" r="3" fill="#34D399" className="animate-festive-twinkle" style={{ animationDelay: '0.9s' }} />

            {/* Ngôi sao vàng trên đỉnh */}
            <path
                d="M40 2L42.8 8.2L49.5 8.8L44.4 13.2L45.9 19.8L40 16.3L34.1 19.8L35.6 13.2L30.5 8.8L37.2 8.2L40 2Z"
                fill="#FACC15"
                stroke="#FEF08A"
                strokeWidth="1"
                className="animate-festive-twinkle"
            />
        </svg>
    );
}

/**
 * Ngôi Nhà Tuyết Ấm Áp Vector SVG (< 1KB, 0 băng thông ngoài)
 */
export function SnowHouseSvg({ className = 'w-16 h-16' }: { className?: string }) {
    return (
        <svg viewBox="0 0 96 88" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            {/* Ống khói & Khói ấm */}
            <rect x="64" y="18" width="10" height="20" rx="1.5" fill="#991B1B" />
            <circle cx="69" cy="12" r="3" fill="#E2E8F0" opacity="0.65" className="animate-pulse" />
            <circle cx="72" cy="6" r="4" fill="#F1F5F9" opacity="0.45" className="animate-pulse" style={{ animationDelay: '0.6s' }} />

            {/* Thân nhà gỗ */}
            <rect x="18" y="42" width="60" height="40" rx="3" fill="#92400E" />
            <rect x="20" y="42" width="56" height="38" rx="2" fill="#B45309" />

            {/* Cửa chính + Vòng nguyệt quế */}
            <rect x="41" y="56" width="14" height="24" rx="2" fill="#451A03" />
            <circle cx="48" cy="65" r="3.5" stroke="#16A34A" strokeWidth="2" fill="none" />
            <circle cx="48" cy="62" r="1" fill="#EF4444" />

            {/* Cửa sổ phát sáng vàng ấm */}
            <rect x="24" y="52" width="12" height="12" rx="2" fill="#FDE047" className="animate-festive-twinkle" />
            <path d="M30 52V64M24 58H36" stroke="#78350F" strokeWidth="1.4" />
            <rect x="60" y="52" width="12" height="12" rx="2" fill="#FDE047" className="animate-festive-twinkle" style={{ animationDelay: '0.7s' }} />
            <path d="M66 52V64M60 58H72" stroke="#78350F" strokeWidth="1.4" />

            {/* Mái nhà tam giác & Lớp tuyết trắng dày */}
            <path d="M10 44L48 16L86 44H10Z" fill="#B91C1C" />
            <path
                d="M8 44L48 14L88 44C84 47 78 46 74 43C69 47 62 46 58 43C53 47 45 47 40 43C35 47 28 46 23 43C18 47 12 47 8 44Z"
                fill="#F8FAFC"
            />
            {/* Nền tuyết dưới chân nhà */}
            <ellipse cx="48" cy="83" rx="42" ry="4" fill="#E2E8F0" opacity="0.9" />
        </svg>
    );
}

/**
 * Ông Già Noel Thân Thiện Vector SVG (< 1KB, 0 băng thông ngoài)
 */
export function SantaClausSvg({ className = 'w-12 h-14' }: { className?: string }) {
    return (
        <svg viewBox="0 0 72 88" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
            {/* Túi quà phía sau */}
            <circle cx="54" cy="54" r="12" fill="#B45309" />
            {/* Thân áo đỏ */}
            <path d="M20 48C20 40 52 40 52 48L55 74H17L20 48Z" fill="#DC2626" />
            {/* Thắt lưng đen & khóa vàng */}
            <rect x="18" y="59" width="36" height="5" fill="#1E293B" />
            <rect x="32" y="58" width="8" height="7" rx="1" stroke="#FACC15" strokeWidth="1.8" fill="none" />
            {/* Viền bông áo dưới */}
            <rect x="15" y="72" width="42" height="6" rx="3" fill="#F8FAFC" />
            {/* Giày */}
            <ellipse cx="26" cy="81" rx="6" ry="3.5" fill="#0F172A" />
            <ellipse cx="46" cy="81" rx="6" ry="3.5" fill="#0F172A" />

            {/* Khuôn mặt & Râu trắng */}
            <circle cx="36" cy="31" r="12" fill="#FDBA74" />
            <path d="M23 32C23 45 31 51 36 51C41 51 49 45 49 32C44 36 28 36 23 32Z" fill="#F8FAFC" />
            {/* Mắt & Mũi đỏ */}
            <circle cx="31.5" cy="29" r="1.6" fill="#1E293B" />
            <circle cx="40.5" cy="29" r="1.6" fill="#1E293B" />
            <circle cx="36" cy="32.5" r="2.4" fill="#EF4444" />

            {/* Mũ Noel */}
            <path d="M22 23C24 10 38 7 49 16L48 24H22V23Z" fill="#DC2626" />
            <rect x="21" y="21" width="30" height="5.5" rx="2.75" fill="#F8FAFC" />
            <circle cx="51" cy="17" r="3.5" fill="#F8FAFC" />

            {/* Tay vẫy chào */}
            <path d="M19 50L9 40" stroke="#DC2626" strokeWidth="6" strokeLinecap="round" />
            <circle cx="8" cy="39" r="3.5" fill="#F8FAFC" />
        </svg>
    );
}

/**
 * Cụm trang trí Giáng Sinh nổi tinh tế ở góc dưới bên trái (chỉ hiện trên desktop để không che nội dung mobile)
 */
export default function FestiveSceneDecorations() {
    const { activeTheme, themeConfig } = useSystemTheme();

    if (activeTheme !== 'CHRISTMAS' || !themeConfig.decorations_enabled) {
        return null;
    }

    return (
        <div
            className="fixed bottom-1 left-2 z-20 hidden xl:flex items-end gap-0.5 pointer-events-none select-none opacity-90 drop-shadow-md print:hidden"
            aria-hidden="true"
        >
            <SnowHouseSvg className="w-16 h-14 -mr-2" />
            <ChristmasTreeSvg className="w-14 h-16" />
            <SantaClausSvg className="w-11 h-13 -ml-2 animate-festive-sway" />
        </div>
    );
}
