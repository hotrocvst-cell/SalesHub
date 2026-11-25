import { useSystemTheme } from '../../contexts/ThemeContext';

export default function FestiveLogoDecorator() {
    const { activeTheme, themeConfig } = useSystemTheme();

    if (activeTheme === 'DEFAULT' || !themeConfig.decorations_enabled) {
        return null;
    }

    if (activeTheme === 'CHRISTMAS') {
        return (
            <span
                className="absolute -top-2.5 -right-2 text-base select-none pointer-events-none drop-shadow-md animate-festive-sway"
                title="Giáng Sinh An Lành"
                aria-hidden="true"
            >
                🎅
            </span>
        );
    }

    if (activeTheme === 'TET_LUNAR_NEW_YEAR') {
        return (
            <span
                className="absolute -top-2 -right-2 text-sm select-none pointer-events-none drop-shadow-md animate-festive-sway"
                title="Chúc Mừng Năm Mới"
                aria-hidden="true"
            >
                🏮
            </span>
        );
    }

    return null;
}
