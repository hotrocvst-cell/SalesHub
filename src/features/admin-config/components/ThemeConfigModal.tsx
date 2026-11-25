import { useState, useEffect } from 'react';
import {
    type SystemThemeId,
    type FallingEffectType,
    type SystemThemeConfig,
    THEME_PRESETS
} from '../../../core/types/theme';
import { SYSTEM_THEME_CONFIG_SQL } from '../../../core/services/themeService';
import { useSystemTheme } from '../../../shared/contexts/ThemeContext';
import {
    Palette,
    X,
    Sparkles,
    Check,
    Save,
    RotateCcw,
    Code,
    CheckCircle2,
    Calendar,
    Flame,
    Copy,
    AlertCircle
} from 'lucide-react';

interface Props {
    isOpen: boolean;
    onClose: () => void;
}

export default function ThemeConfigModal({ isOpen, onClose }: Props) {
    const { themeConfig, updateTheme, isCloudSynced, isTableReady, reloadTheme } = useSystemTheme();

    const getInitialBannerTexts = (): Record<SystemThemeId, string> => ({
        DEFAULT: themeConfig.custom_banner_texts?.DEFAULT ?? (themeConfig.theme_id === 'DEFAULT' ? themeConfig.banner_text : THEME_PRESETS.DEFAULT.banner_text),
        CHRISTMAS: themeConfig.custom_banner_texts?.CHRISTMAS ?? (themeConfig.theme_id === 'CHRISTMAS' ? themeConfig.banner_text : THEME_PRESETS.CHRISTMAS.banner_text),
        TET_LUNAR_NEW_YEAR: themeConfig.custom_banner_texts?.TET_LUNAR_NEW_YEAR ?? (themeConfig.theme_id === 'TET_LUNAR_NEW_YEAR' ? themeConfig.banner_text : THEME_PRESETS.TET_LUNAR_NEW_YEAR.banner_text)
    });

    const [selectedThemeId, setSelectedThemeId] = useState<SystemThemeId>(themeConfig.theme_id);
    const [bannerEnabled, setBannerEnabled] = useState<boolean>(themeConfig.banner_enabled);
    const [bannerTexts, setBannerTexts] = useState<Record<SystemThemeId, string>>(getInitialBannerTexts);
    const [fallingEffect, setFallingEffect] = useState<FallingEffectType>(themeConfig.falling_effect);
    const [decorationsEnabled, setDecorationsEnabled] = useState<boolean>(themeConfig.decorations_enabled);
    const [autoScheduleEnabled, setAutoScheduleEnabled] = useState<boolean>(themeConfig.auto_schedule_enabled);

    const [isSaving, setIsSaving] = useState(false);
    const [saveStatus, setSaveStatus] = useState<string>('');
    const [showSql, setShowSql] = useState(false);
    const [isCopied, setIsCopied] = useState(false);

    // Đồng bộ form khi modal mở hoặc themeConfig thay đổi
    useEffect(() => {
        if (isOpen) {
            setSelectedThemeId(themeConfig.theme_id);
            setBannerEnabled(themeConfig.banner_enabled);
            setBannerTexts({
                DEFAULT: themeConfig.custom_banner_texts?.DEFAULT ?? (themeConfig.theme_id === 'DEFAULT' ? themeConfig.banner_text : THEME_PRESETS.DEFAULT.banner_text),
                CHRISTMAS: themeConfig.custom_banner_texts?.CHRISTMAS ?? (themeConfig.theme_id === 'CHRISTMAS' ? themeConfig.banner_text : THEME_PRESETS.CHRISTMAS.banner_text),
                TET_LUNAR_NEW_YEAR: themeConfig.custom_banner_texts?.TET_LUNAR_NEW_YEAR ?? (themeConfig.theme_id === 'TET_LUNAR_NEW_YEAR' ? themeConfig.banner_text : THEME_PRESETS.TET_LUNAR_NEW_YEAR.banner_text)
            });
            setFallingEffect(themeConfig.falling_effect);
            setDecorationsEnabled(themeConfig.decorations_enabled);
            setAutoScheduleEnabled(themeConfig.auto_schedule_enabled);
            setSaveStatus('');
        }
    }, [isOpen, themeConfig]);

    if (!isOpen) return null;

    // Khi chọn 1 Preset
    const handleSelectPreset = (presetId: SystemThemeId) => {
        setSelectedThemeId(presetId);
        const preset = THEME_PRESETS[presetId];
        // Giữ nguyên nội dung đã có/đã edit của chủ đề đó, không bao giờ tự ý ghi đè về mặc định
        setBannerTexts(prev => {
            if (prev[presetId] !== undefined && prev[presetId] !== '') {
                return prev;
            }
            return {
                ...prev,
                [presetId]: preset.banner_text
            };
        });
        setFallingEffect(preset.falling_effect);
        setBannerEnabled(presetId !== 'DEFAULT');
    };

    // Lưu cấu hình
    const handleSave = async () => {
        setIsSaving(true);
        setSaveStatus('');

        const preset = THEME_PRESETS[selectedThemeId];
        const currentBannerText = bannerTexts[selectedThemeId] ?? '';
        const res = await updateTheme({
            theme_id: selectedThemeId,
            theme_title: preset.name,
            banner_enabled: bannerEnabled,
            banner_text: currentBannerText,
            custom_banner_texts: bannerTexts,
            falling_effect: fallingEffect,
            decorations_enabled: decorationsEnabled,
            auto_schedule_enabled: autoScheduleEnabled
        });

        setIsSaving(false);

        if (res.success) {
            setSaveStatus('✅ Đã lưu và áp dụng chủ đề thành công cho toàn hệ thống!');
            setTimeout(() => {
                onClose();
            }, 1200);
        } else {
            setSaveStatus(`⚠️ Lưu Cloud thất bại: ${res.error}. Đã áp dụng tạm thời tại máy này.`);
        }
    };

    const handleCopySql = () => {
        navigator.clipboard.writeText(SYSTEM_THEME_CONFIG_SQL);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2500);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
                    <div className="flex items-center gap-2.5">
                        <span className="p-2 rounded-xl bg-white/10 text-white backdrop-blur-md border border-white/10" aria-hidden="true">
                            <Palette className="w-5 h-5 text-amber-400" />
                        </span>
                        <div>
                            <h2 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                                <span>Quản Trị Giao Diện & Chủ Đề Hệ Thống</span>
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                                    Admin
                                </span>
                            </h2>
                            <p className="text-xs text-slate-300">
                                Đổi phong cách lễ hội (Giáng Sinh, Tết Âm Lịch) áp dụng tức thì cho toàn bộ người dùng
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setShowSql(prev => !prev)}
                            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
                            title="Xem câu lệnh tạo bảng SQL Supabase"
                        >
                            <Code className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Body cuộn */}
                <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
                    {/* Hướng dẫn SQL nếu chưa tạo bảng */}
                    {!isTableReady && (
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <span className="font-bold block">Bảng [system_theme_config] chưa được khởi tạo trên Cloud</span>
                                <p className="text-[11px] text-amber-800">
                                    Hệ thống đang chạy bộ nhớ đệm. Nhấn nút <strong>&quot;Mã SQL&quot;</strong> bên trên để sao chép lệnh dán vào Supabase SQL Editor.
                                </p>
                            </div>
                        </div>
                    )}

                    {showSql && (
                        <div className="p-3.5 rounded-2xl bg-slate-900 text-slate-200 text-xs space-y-2 border border-slate-800">
                            <div className="flex items-center justify-between">
                                <span className="font-bold text-amber-300 text-[11px]">Mã SQL Supabase (system_theme_config)</span>
                                <button
                                    type="button"
                                    onClick={handleCopySql}
                                    className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10.5px] flex items-center gap-1 transition"
                                >
                                    {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                    <span>{isCopied ? 'Đã sao chép' : 'Sao chép'}</span>
                                </button>
                            </div>
                            <pre className="text-[10px] font-mono bg-slate-950 p-2.5 rounded-xl overflow-x-auto max-h-40 text-slate-300">
                                {SYSTEM_THEME_CONFIG_SQL}
                            </pre>
                        </div>
                    )}

                    {/* 1. LỰA CHỌN CHỦ ĐỀ CHÍNH */}
                    <div className="space-y-2.5">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
                            1. Lựa chọn Chủ đề Giao diện
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {(['DEFAULT', 'CHRISTMAS', 'TET_LUNAR_NEW_YEAR'] as SystemThemeId[]).map((themeId) => {
                                const preset = THEME_PRESETS[themeId];
                                const isSelected = selectedThemeId === themeId;

                                return (
                                    <button
                                        key={themeId}
                                        type="button"
                                        onClick={() => handleSelectPreset(themeId)}
                                        className={`p-3.5 rounded-2xl border text-left transition-all relative flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                                            isSelected
                                                ? 'bg-blue-50/70 border-blue-500 ring-2 ring-blue-500/20 shadow-sm'
                                                : 'bg-white hover:bg-slate-50 border-slate-200'
                                        }`}
                                    >
                                        <div>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-2xl select-none">{preset.iconEmoji}</span>
                                                {isSelected && (
                                                    <span className="p-1 rounded-full bg-blue-600 text-white" aria-hidden="true">
                                                        <Check className="w-3 h-3" />
                                                    </span>
                                                )}
                                            </div>

                                            <h3 className="font-black text-sm text-slate-900 leading-tight">
                                                {preset.name}
                                            </h3>
                                            <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                                                {preset.subtitle}
                                            </p>
                                        </div>

                                        <p className="text-[11px] text-slate-600 mt-2.5 line-clamp-2 leading-relaxed">
                                            {preset.description}
                                        </p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. LIVE PREVIEW VÙNG BANNER */}
                    <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                            Xem trước thanh thông điệp chào mừng:
                        </span>

                        <div
                            className={`py-2 px-3.5 rounded-xl text-white text-xs font-bold shadow-xs flex items-center justify-between ${
                                selectedThemeId === 'CHRISTMAS'
                                    ? 'bg-gradient-to-r from-red-700 via-rose-700 to-emerald-800'
                                    : selectedThemeId === 'TET_LUNAR_NEW_YEAR'
                                    ? 'bg-gradient-to-r from-red-700 via-amber-600 to-yellow-600'
                                    : 'bg-slate-800'
                            }`}
                        >
                            <span className="truncate">
                                {bannerTexts[selectedThemeId] || '(Chưa nhập nội dung banner chúc mừng)'}
                            </span>
                            <span className="text-xs select-none">
                                {selectedThemeId === 'CHRISTMAS' ? '❄️' : selectedThemeId === 'TET_LUNAR_NEW_YEAR' ? '🌸' : '✨'}
                            </span>
                        </div>
                    </div>

                    {/* 3. TÙY BIẾN CHI TIẾT */}
                    <div className="space-y-3 pt-2 border-t border-slate-100">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-700 block">
                            2. Tùy chỉnh chi tiết hiển thị
                        </label>

                        {/* Banner toggle & text */}
                        <div className="space-y-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div className="flex items-center justify-between">
                                <label htmlFor="toggle-banner" className="text-xs font-bold text-slate-800 cursor-pointer">
                                    Bật Dải Banner Thông Điệp Chúc Mừng trên đầu trang
                                </label>
                                <input
                                    id="toggle-banner"
                                    type="checkbox"
                                    checked={bannerEnabled}
                                    onChange={(e) => setBannerEnabled(e.target.checked)}
                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                                />
                            </div>

                            {bannerEnabled && (
                                <div className="space-y-1.5 pt-1">
                                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                                        <span>
                                            Thông điệp cho: <strong className="text-slate-800">{THEME_PRESETS[selectedThemeId].name}</strong>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const defaultText = THEME_PRESETS[selectedThemeId].banner_text;
                                                setBannerTexts(prev => ({
                                                    ...prev,
                                                    [selectedThemeId]: defaultText
                                                }));
                                            }}
                                            className="text-blue-600 hover:text-blue-700 font-semibold inline-flex items-center gap-1 cursor-pointer transition text-[10.5px]"
                                            title="Khôi phục câu mẫu ban đầu của chủ đề này"
                                        >
                                            <RotateCcw className="w-3 h-3" />
                                            <span>Đặt lại câu mẫu</span>
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        value={bannerTexts[selectedThemeId] ?? ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            setBannerTexts(prev => ({
                                                ...prev,
                                                [selectedThemeId]: val
                                            }));
                                        }}
                                        placeholder="Nhập câu chúc mừng lễ hội..."
                                        className="w-full px-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Falling effect toggle */}
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                            <span className="text-xs font-bold text-slate-800 block">
                                Hiệu ứng rơi tự do trên toàn màn hình (Canvas 60fps)
                            </span>

                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'NONE', label: 'Tắt hiệu ứng', icon: '🚫' },
                                    { id: 'SNOW', label: 'Bông tuyết trắng', icon: '❄️' },
                                    { id: 'BLOSSOMS', label: 'Cánh hoa mai & đào', icon: '🌸' }
                                ].map((eff) => (
                                    <button
                                        key={eff.id}
                                        type="button"
                                        onClick={() => setFallingEffect(eff.id as FallingEffectType)}
                                        className={`py-1.5 px-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                                            fallingEffect === eff.id
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                                : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                                        }`}
                                    >
                                        <span>{eff.icon}</span>
                                        <span className="truncate">{eff.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Decorations on Logo */}
                        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div>
                                <label htmlFor="toggle-decorations" className="text-xs font-bold text-slate-800 block cursor-pointer">
                                    Trang trí biểu tượng trên Logo SalesHub (Nón Noel / Hoa mai)
                                </label>
                                <span className="text-[11px] text-slate-500">
                                    Gắn biểu tượng lễ hội xinh xắn vào góc logo của hệ thống
                                </span>
                            </div>
                            <input
                                id="toggle-decorations"
                                type="checkbox"
                                checked={decorationsEnabled}
                                onChange={(e) => setDecorationsEnabled(e.target.checked)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                            />
                        </div>

                        {/* Auto schedule toggle */}
                        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                            <div>
                                <label htmlFor="toggle-auto-schedule" className="text-xs font-bold text-slate-800 block cursor-pointer">
                                    Chế độ Tự Động Theo Lịch Lễ Hội Hàng Năm
                                </label>
                                <span className="text-[11px] text-slate-500">
                                    Tự kích hoạt Giáng Sinh từ 01/12 - 26/12; tự chuyển Tết Âm Lịch từ cuối tháng 12 đến hết tháng 2
                                </span>
                            </div>
                            <input
                                id="toggle-auto-schedule"
                                type="checkbox"
                                checked={autoScheduleEnabled}
                                onChange={(e) => setAutoScheduleEnabled(e.target.checked)}
                                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                            />
                        </div>
                    </div>

                    {saveStatus && (
                        <p className={`text-xs font-bold p-3 rounded-xl ${saveStatus.includes('✅') ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                            {saveStatus}
                        </p>
                    )}
                </div>

                {/* Footer Buttons */}
                <div className="p-4 sm:p-5 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                    >
                        Hủy bỏ
                    </button>

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={isSaving}
                        className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs transition shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                        <Save className="w-4 h-4" />
                        <span>{isSaving ? 'Đang lưu Cloud...' : 'Lưu & Áp Dụng Toàn Hệ Thống'}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
