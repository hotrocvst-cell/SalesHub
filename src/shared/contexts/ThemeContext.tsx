import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from 'react';
import {
    type SystemThemeConfig,
    type SystemThemeId,
    DEFAULT_THEME_CONFIG
} from '../../core/types/theme';
import {
    getLocalThemeConfig,
    fetchThemeConfigFromCloud,
    saveThemeConfigToCloud,
    getIsUserEffectDisabled,
    setIsUserEffectDisabled,
    detectScheduledTheme,
    THEME_UPDATE_EVENT
} from '../../core/services/themeService';
import { useAuth } from './AuthContext';

interface ThemeContextValue {
    themeConfig: SystemThemeConfig;
    activeTheme: SystemThemeId;
    isUserEffectDisabled: boolean;
    toggleUserEffect: () => void;
    isBannerDismissed: boolean;
    dismissBanner: () => void;
    restoreBanner: () => void;
    updateTheme: (newConfig: Partial<SystemThemeConfig>) => Promise<{ success: boolean; error?: string }>;
    reloadTheme: () => Promise<void>;
    isCloudSynced: boolean;
    isTableReady: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const { currentUser, isActualAdmin } = useAuth();
    const [themeConfig, setThemeConfig] = useState<SystemThemeConfig>(() => getLocalThemeConfig());
    const [isUserEffectDisabledState, setIsUserEffectDisabledState] = useState<boolean>(() => getIsUserEffectDisabled());
    const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);
    const [isTableReady, setIsTableReady] = useState<boolean>(true);

    // Trạng thái ẩn tạm thời Dải Banner: chỉ lưu trong RAM (F5 tự hiện lại) & tự mở lại khi qua ngày mới
    const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(false);
    const dismissedDateRef = useRef<string | null>(null);

    const dismissBanner = useCallback(() => {
        dismissedDateRef.current = new Date().toDateString();
        setIsBannerDismissed(true);
    }, []);

    const restoreBanner = useCallback(() => {
        dismissedDateRef.current = null;
        setIsBannerDismissed(false);
    }, []);

    // Tự động mở lại banner nếu người dùng giữ tab mở qua ngày mới
    useEffect(() => {
        if (!isBannerDismissed) return;
        const checkNewDay = () => {
            const today = new Date().toDateString();
            if (dismissedDateRef.current && dismissedDateRef.current !== today) {
                dismissedDateRef.current = null;
                setIsBannerDismissed(false);
            }
        };
        const timer = window.setInterval(checkNewDay, 60000);
        window.addEventListener('focus', checkNewDay);
        document.addEventListener('visibilitychange', checkNewDay);
        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', checkNewDay);
            document.removeEventListener('visibilitychange', checkNewDay);
        };
    }, [isBannerDismissed]);

    // Tính toán chủ đề thực tế áp dụng (tự động theo lịch nếu được bật)
    const activeTheme = useMemo<SystemThemeId>(() => {
        if (themeConfig.auto_schedule_enabled) {
            return detectScheduledTheme();
        }
        return themeConfig.theme_id;
    }, [themeConfig.auto_schedule_enabled, themeConfig.theme_id]);

    // Tải và đồng bộ cấu hình từ Supabase
    const reloadTheme = useCallback(async () => {
        const res = await fetchThemeConfigFromCloud();
        setThemeConfig(res.data);
        setIsCloudSynced(res.isFromCloud);
        setIsTableReady(res.tableExists);
    }, []);

    useEffect(() => {
        reloadTheme();

        // Lắng nghe sự kiện cập nhật theme trong cùng phiên
        const handleThemeUpdated = (e: any) => {
            if (e.detail) {
                setThemeConfig(e.detail);
            }
        };

        window.addEventListener(THEME_UPDATE_EVENT, handleThemeUpdated);
        return () => {
            window.removeEventListener(THEME_UPDATE_EVENT, handleThemeUpdated);
        };
    }, [reloadTheme]);

    // Bật/tắt hiệu ứng rơi riêng cho thiết bị của user
    const toggleUserEffect = useCallback(() => {
        setIsUserEffectDisabledState(prev => {
            const next = !prev;
            setIsUserEffectDisabled(next);
            return next;
        });
    }, []);

    // Cập nhật cấu hình theme (Admin)
    const updateTheme = useCallback(async (newConfig: Partial<SystemThemeConfig>) => {
        const adminName = currentUser?.full_name || 'Admin';
        const res = await saveThemeConfigToCloud(newConfig, adminName);
        if (res.success && res.data) {
            setThemeConfig(res.data);
            setIsCloudSynced(true);
            setIsBannerDismissed(false);
            dismissedDateRef.current = null;
            return { success: true };
        }
        return { success: false, error: res.error };
    }, [currentUser]);

    const value = useMemo<ThemeContextValue>(() => ({
        themeConfig,
        activeTheme,
        isUserEffectDisabled: isUserEffectDisabledState,
        toggleUserEffect,
        isBannerDismissed,
        dismissBanner,
        restoreBanner,
        updateTheme,
        reloadTheme,
        isCloudSynced,
        isTableReady
    }), [
        themeConfig,
        activeTheme,
        isUserEffectDisabledState,
        toggleUserEffect,
        isBannerDismissed,
        dismissBanner,
        restoreBanner,
        updateTheme,
        reloadTheme,
        isCloudSynced,
        isTableReady
    ]);

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
}

export function useSystemTheme() {
    const context = useContext(ThemeContext);
    if (!context) {
        // Fallback default an toàn
        return {
            themeConfig: DEFAULT_THEME_CONFIG,
            activeTheme: DEFAULT_THEME_CONFIG.theme_id,
            isUserEffectDisabled: false,
            toggleUserEffect: () => {},
            isBannerDismissed: false,
            dismissBanner: () => {},
            restoreBanner: () => {},
            updateTheme: async () => ({ success: false, error: 'Chưa khởi tạo ThemeContext' }),
            reloadTheme: async () => {},
            isCloudSynced: false,
            isTableReady: true
        };
    }
    return context;
}
