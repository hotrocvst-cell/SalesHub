export type SystemThemeId = 'DEFAULT' | 'CHRISTMAS' | 'TET_LUNAR_NEW_YEAR';

export type FallingEffectType = 'NONE' | 'SNOW' | 'BLOSSOMS';

export interface SystemThemeConfig {
    id: string;
    theme_id: SystemThemeId;
    theme_title: string;
    banner_enabled: boolean;
    banner_text: string;
    custom_banner_texts?: Partial<Record<SystemThemeId, string>>;
    falling_effect: FallingEffectType;
    decorations_enabled: boolean;
    auto_schedule_enabled: boolean;
    updated_by?: string;
    updated_at?: string;
}

export interface ThemePreset {
    theme_id: SystemThemeId;
    name: string;
    subtitle: string;
    banner_text: string;
    falling_effect: FallingEffectType;
    primaryColor: string;
    accentColor: string;
    iconEmoji: string;
    description: string;
}

export const THEME_PRESETS: Record<SystemThemeId, ThemePreset> = {
    DEFAULT: {
        theme_id: 'DEFAULT',
        name: 'Mặc Định',
        subtitle: 'Chuẩn Doanh Nghiệp SalesHub',
        banner_text: '',
        falling_effect: 'NONE',
        primaryColor: '#2563EB', // Blue 600
        accentColor: '#1E293B',  // Slate 800
        iconEmoji: '🏢',
        description: 'Giao diện chuẩn hiện đại, thanh lịch của hệ thống bán hàng SalesHub.'
    },
    CHRISTMAS: {
        theme_id: 'CHRISTMAS',
        name: 'Giáng Sinh & Noel',
        subtitle: 'Merry Christmas & Happy Holidays',
        banner_text: '🎄 Giáng Sinh An Lành - Chúc Team Bứt Phá Doanh Số & Chinh Phục Mọi Mục Tiêu! ❄️',
        falling_effect: 'SNOW',
        primaryColor: '#DC2626', // Red 600
        accentColor: '#15803D',  // Green 700
        iconEmoji: '🎄',
        description: 'Sắc đỏ Noel ấm áp kết hợp cành thông xanh, nón Noel và tuyết trắng rơi nhẹ nhàng.'
    },
    TET_LUNAR_NEW_YEAR: {
        theme_id: 'TET_LUNAR_NEW_YEAR',
        name: 'Tết Âm Lịch & Mừng Xuân',
        subtitle: 'Happy Lunar New Year - Vạn Sự Như Ý',
        banner_text: '🌸 Chúc Mừng Năm Mới - Vạn Sự Như Ý - Tấn Tài Tấn Lộc - Doanh Số Thăng Hoa! 🧧',
        falling_effect: 'BLOSSOMS',
        primaryColor: '#B91C1C', // Red 700
        accentColor: '#EAB308',  // Yellow 500
        iconEmoji: '🌸',
        description: 'Sắc đỏ may mắn, vàng hoàng kim cùng cánh hoa mai đào bay lượn và đèn lồng đón lộc đầu năm.'
    }
};

export const DEFAULT_THEME_CONFIG: SystemThemeConfig = {
    id: 'current_theme',
    theme_id: 'CHRISTMAS', // Mặc định mở đầu bằng Giáng Sinh theo yêu cầu người dùng!
    theme_title: 'Giáng Sinh & Noel',
    banner_enabled: true,
    banner_text: THEME_PRESETS.CHRISTMAS.banner_text,
    custom_banner_texts: {
        CHRISTMAS: THEME_PRESETS.CHRISTMAS.banner_text,
        TET_LUNAR_NEW_YEAR: THEME_PRESETS.TET_LUNAR_NEW_YEAR.banner_text,
        DEFAULT: THEME_PRESETS.DEFAULT.banner_text
    },
    falling_effect: 'SNOW',
    decorations_enabled: true,
    auto_schedule_enabled: false,
    updated_by: 'Hệ thống',
    updated_at: new Date().toISOString()
};
