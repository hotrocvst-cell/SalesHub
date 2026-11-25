import { supabase } from '../lib/supabase';
import {
    type SystemThemeConfig,
    type SystemThemeId,
    DEFAULT_THEME_CONFIG,
    THEME_PRESETS
} from '../types/theme';

export const THEME_CACHE_KEY = 'saleshub_theme_config_cache_v1';
export const USER_EFFECT_DISABLED_KEY = 'saleshub_user_effect_disabled_v1';
export const THEME_UPDATE_EVENT = 'saleshub_theme_updated';

export const SYSTEM_THEME_CONFIG_SQL = `-- BẢNG QUẢN TRỊ GIAO DIỆN & CHỦ ĐỀ HỆ THỐNG SALESHUB
CREATE TABLE IF NOT EXISTS system_theme_config (
    id VARCHAR(50) PRIMARY KEY DEFAULT 'current_theme',
    theme_id VARCHAR(50) NOT NULL DEFAULT 'CHRISTMAS',
    theme_title VARCHAR(100) NOT NULL DEFAULT 'Giáng Sinh & Noel',
    banner_enabled BOOLEAN DEFAULT true,
    banner_text TEXT DEFAULT '🎄 Giáng Sinh An Lành - Chúc Team Bứt Phá Doanh Số & Chinh Phục Mọi Mục Tiêu! ❄️',
    custom_banner_texts JSONB DEFAULT '{}'::jsonb,
    falling_effect VARCHAR(50) DEFAULT 'SNOW',
    decorations_enabled BOOLEAN DEFAULT true,
    auto_schedule_enabled BOOLEAN DEFAULT false,
    updated_by VARCHAR(100) DEFAULT 'Hệ thống',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- KÍCH HOẠT BẢO MẬT RLS (ROW LEVEL SECURITY)
ALTER TABLE system_theme_config ENABLE ROW LEVEL SECURITY;

-- POLICIES
DROP POLICY IF EXISTS "Cho phép đọc cấu hình giao diện" ON system_theme_config;
CREATE POLICY "Cho phép đọc cấu hình giao diện" ON system_theme_config 
FOR SELECT USING (true);

DROP POLICY IF EXISTS "Cho phép cập nhật cấu hình giao diện" ON system_theme_config;
CREATE POLICY "Cho phép cập nhật cấu hình giao diện" ON system_theme_config 
FOR ALL USING (true);

-- BẢN GHI KHỞI TẠO MẶC ĐỊNH (GIÁNG SINH NOEL)
INSERT INTO system_theme_config (id, theme_id, theme_title, banner_enabled, banner_text, custom_banner_texts, falling_effect, decorations_enabled, auto_schedule_enabled, updated_by)
VALUES (
    'current_theme',
    'CHRISTMAS',
    'Giáng Sinh & Noel',
    true,
    '🎄 Giáng Sinh An Lành - Chúc Team Bứt Phá Doanh Số & Chinh Phục Mọi Mục Tiêu! ❄️',
    '{"CHRISTMAS": "🎄 Giáng Sinh An Lành - Chúc Team Bứt Phá Doanh Số & Chinh Phục Mọi Mục Tiêu! ❄️", "TET_LUNAR_NEW_YEAR": "🌸 Chúc Mừng Năm Mới - Vạn Sự Như Ý - Tấn Tài Tấn Lộc - Doanh Số Thăng Hoa! 🧧"}'::jsonb,
    'SNOW',
    true,
    false,
    'Hệ thống'
)
ON CONFLICT (id) DO NOTHING;
`;

/**
 * Đọc cấu hình theme từ bộ nhớ đệm LocalStorage
 */
export function getLocalThemeConfig(): SystemThemeConfig {
    try {
        const cached = localStorage.getItem(THEME_CACHE_KEY);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.theme_id) {
                return { ...DEFAULT_THEME_CONFIG, ...parsed };
            }
        }
    } catch {
        // Fallback default
    }
    return DEFAULT_THEME_CONFIG;
}

/**
 * Lưu cấu hình theme vào LocalStorage cache
 */
export function setLocalThemeConfig(config: SystemThemeConfig): void {
    try {
        localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(config));
    } catch {
        // Ignore
    }
}

/**
 * Đọc trạng thái người dùng muốn tắt hiệu ứng rơi trên máy riêng của mình
 */
export function getIsUserEffectDisabled(): boolean {
    try {
        return localStorage.getItem(USER_EFFECT_DISABLED_KEY) === 'true';
    } catch {
        return false;
    }
}

/**
 * Lưu tùy chọn tắt/bật hiệu ứng rơi của người dùng
 */
export function setIsUserEffectDisabled(disabled: boolean): void {
    try {
        localStorage.setItem(USER_EFFECT_DISABLED_KEY, String(disabled));
    } catch {
        // Ignore
    }
}

/**
 * Tự động tính toán chủ đề phù hợp theo ngày thực tế (nếu bật auto_schedule_enabled)
 */
export function detectScheduledTheme(): SystemThemeId {
    const now = new Date();
    const month = now.getMonth() + 1; // 1 - 12
    const day = now.getDate();

    // 1. Mùa Giáng Sinh: Tháng 12 từ ngày 1 đến hết ngày 26
    if (month === 12 && day <= 26) {
        return 'CHRISTMAS';
    }

    // 2. Mùa Tết Dương Lịch & Tết Âm Lịch: Cuối tháng 12 đến hết tháng 2
    if ((month === 12 && day > 26) || month === 1 || month === 2) {
        return 'TET_LUNAR_NEW_YEAR';
    }

    return 'DEFAULT';
}

/**
 * Tải cấu hình Theme từ Supabase Cloud
 */
export async function fetchThemeConfigFromCloud(): Promise<{
    success: boolean;
    data: SystemThemeConfig;
    isFromCloud: boolean;
    tableExists: boolean;
    error?: string;
}> {
    const local = getLocalThemeConfig();

    try {
        const { data, error } = await supabase
            .from('system_theme_config')
            .select('*')
            .eq('id', 'current_theme')
            .maybeSingle();

        if (error) {
            // Nhận diện lỗi chưa tạo bảng PGRST205
            const isTableMissing = error.code === 'PGRST205' || error.message?.includes('does not exist');
            return {
                success: false,
                data: local,
                isFromCloud: false,
                tableExists: !isTableMissing,
                error: error.message
            };
        }

        if (data) {
            let customBannerTexts: Partial<Record<SystemThemeId, string>> = data.custom_banner_texts;
            if (!customBannerTexts || typeof customBannerTexts !== 'object') {
                customBannerTexts = local.custom_banner_texts || {
                    CHRISTMAS: THEME_PRESETS.CHRISTMAS.banner_text,
                    TET_LUNAR_NEW_YEAR: THEME_PRESETS.TET_LUNAR_NEW_YEAR.banner_text,
                    DEFAULT: THEME_PRESETS.DEFAULT.banner_text
                };
            }
            if (data.theme_id && data.banner_text) {
                customBannerTexts = {
                    ...customBannerTexts,
                    [data.theme_id as SystemThemeId]: data.banner_text
                };
            }

            const config: SystemThemeConfig = {
                id: data.id || 'current_theme',
                theme_id: (data.theme_id as SystemThemeId) || 'DEFAULT',
                theme_title: data.theme_title || THEME_PRESETS[data.theme_id as SystemThemeId]?.name || 'Mặc định',
                banner_enabled: data.banner_enabled ?? true,
                banner_text: data.banner_text ?? '',
                custom_banner_texts: customBannerTexts,
                falling_effect: data.falling_effect || 'NONE',
                decorations_enabled: data.decorations_enabled ?? true,
                auto_schedule_enabled: data.auto_schedule_enabled ?? false,
                updated_by: data.updated_by || 'Hệ thống',
                updated_at: data.updated_at || new Date().toISOString()
            };

            setLocalThemeConfig(config);
            return {
                success: true,
                data: config,
                isFromCloud: true,
                tableExists: true
            };
        }

        return {
            success: true,
            data: local,
            isFromCloud: false,
            tableExists: true
        };
    } catch (e: any) {
        return {
            success: false,
            data: local,
            isFromCloud: false,
            tableExists: false,
            error: e?.message || 'Lỗi kết nối Cloud'
        };
    }
}

/**
 * Lưu cấu hình Theme lên Supabase Cloud (Dành riêng cho Admin)
 */
export async function saveThemeConfigToCloud(
    config: Partial<SystemThemeConfig>,
    adminName: string
): Promise<{ success: boolean; data?: SystemThemeConfig; error?: string }> {
    const current = getLocalThemeConfig();
    const updatedCustomTexts = {
        ...(current.custom_banner_texts || {}),
        ...(config.custom_banner_texts || {})
    };
    if (config.theme_id && config.banner_text) {
        updatedCustomTexts[config.theme_id] = config.banner_text;
    }

    const updated: SystemThemeConfig = {
        ...current,
        ...config,
        custom_banner_texts: updatedCustomTexts,
        id: 'current_theme',
        updated_by: adminName || 'Admin',
        updated_at: new Date().toISOString()
    };

    // Cập nhật local trước để phản hồi mượt mà
    setLocalThemeConfig(updated);
    window.dispatchEvent(new CustomEvent(THEME_UPDATE_EVENT, { detail: updated }));

    try {
        const { error } = await supabase
            .from('system_theme_config')
            .upsert([updated], { onConflict: 'id' });

        if (error) {
            // Nếu lỗi do Supabase chưa có cột custom_banner_texts (PGRST204)
            if (error.code === 'PGRST204' || error.message?.includes('custom_banner_texts')) {
                const { custom_banner_texts, ...standardFields } = updated;
                const { error: fallbackErr } = await supabase
                    .from('system_theme_config')
                    .upsert([standardFields], { onConflict: 'id' });
                if (fallbackErr) {
                    return { success: false, data: updated, error: fallbackErr.message };
                }
                return { success: true, data: updated };
            }
            return { success: false, data: updated, error: error.message };
        }

        return { success: true, data: updated };
    } catch (e: any) {
        return { success: false, data: updated, error: e?.message || 'Lỗi lưu Cloud' };
    }
}
