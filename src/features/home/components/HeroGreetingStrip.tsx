import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Clock,
    Sparkles,
    User,
    Store,
    Shield,
    Crown,
    Star,
    Sun,
    Cloud,
    CloudSun,
    CloudRain,
    CloudLightning,
    CloudFog,
    Droplets,
    Wind,
    Thermometer,
    MapPin,
    Navigation,
    RotateCw,
    X,
    ChevronDown,
    Quote
} from 'lucide-react';
import { useAuth } from '../../../shared/contexts/AuthContext';
import { useSystemTheme } from '../../../shared/contexts/ThemeContext';
import { ChristmasTreeSvg, SnowHouseSvg, SantaClausSvg } from '../../../shared/components/theme/FestiveSceneDecorations';
import { ROLE_LABELS } from '../../../core/lib/authService';
import { getLunarDate } from '../utils/lunarCalendar';

interface CityOption {
    name: string;
    lat: number;
    lon: number;
    isCurrentLocation?: boolean;
}

const POPULAR_CITIES: CityOption[] = [
    { name: 'Bà Rịa - Vũng Tàu', lat: 10.346, lon: 107.084 },
    { name: 'TP. Hồ Chí Minh', lat: 10.823, lon: 106.63 },
    { name: 'Hà Nội', lat: 21.028, lon: 105.854 },
    { name: 'Đà Nẵng', lat: 16.054, lon: 108.202 },
    { name: 'Cần Thơ', lat: 10.045, lon: 105.747 },
    { name: 'Bình Dương', lat: 11.166, lon: 106.65 },
    { name: 'Đồng Nai', lat: 10.957, lon: 106.842 },
    { name: 'Khánh Hòa (Nha Trang)', lat: 12.238, lon: 109.196 },
    { name: 'Hải Phòng', lat: 20.844, lon: 106.688 }
];

const MOTIVATIONAL_QUOTES = [
    {
        quote: 'Thành công trong bán hàng đến từ sự thấu hiểu sâu sắc nhu cầu khách hàng và kiên trì phục vụ tận tâm.',
        author: 'Nguyên lý bán lẻ hiện đại'
    },
    {
        quote: 'Mỗi lời từ chối là một bước đệm giúp bạn tiến gần hơn đến một giao dịch thành công rực rỡ.',
        author: 'Kỹ năng kinh doanh thực chiến'
    },
    {
        quote: 'Chất lượng phục vụ vượt trội chính là vũ khí cạnh tranh mạnh mẽ nhất của một người làm kinh doanh xuất sắc.',
        author: 'Văn hóa phục vụ khách hàng'
    },
    {
        quote: 'Mục tiêu tháng không tự nhiên hoàn thành; nó được tạo nên từ sự bứt phá và kỷ luật trong từng ca làm việc.',
        author: 'Động lực bứt phá doanh số'
    },
    {
        quote: 'Hãy làm việc hôm nay với sự đam mê để ngày mai tự hào về những cột mốc doanh thu mới đã chinh phục!',
        author: 'Tinh thần chiến binh'
    },
    {
        quote: 'Khách hàng có thể quên những gì bạn nói, nhưng họ sẽ không bao giờ quên cảm xúc tuyệt vời bạn mang lại.',
        author: 'Nghệ thuật chăm sóc khách hàng'
    },
    {
        quote: 'Năng lượng tạo ra ngân lượng. Giữ vững nụ cười và tinh thần nhiệt huyết trong từng cuộc tư vấn!',
        author: 'Bí quyết bứt phá doanh thu'
    }
];

interface WeatherData {
    temperature: number;
    apparentTemperature: number;
    humidity: number;
    windspeed: number;
    precipitationProb: number;
    weatherCode: number;
    isDay: boolean;
    updatedAt: string;
}

const LOCAL_STORAGE_WEATHER_LOC = 'saleshub_weather_current_location_v1';

export default function HeroGreetingStrip() {
    const { currentUser, isAuthenticated } = useAuth();
    const { activeTheme, themeConfig } = useSystemTheme();
    const [currentTime, setCurrentTime] = useState<Date>(new Date());
    const weatherModalRef = useRef<HTMLDivElement | null>(null);

    // Đồng hồ số
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    const hours = currentTime.getHours();
    const minutes = currentTime.getMinutes();
    const seconds = currentTime.getSeconds();

    // Lời chào thông minh theo ca
    const greeting = useMemo(() => {
        if (hours >= 5 && hours < 12) return { text: 'Chào buổi sáng', icon: '🌅', sub: 'Chúc bạn một ngày tràn đầy năng lượng & bứt phá doanh số!' };
        if (hours >= 12 && hours < 14) return { text: 'Chào buổi trưa', icon: '☀️', sub: 'Nghỉ trưa tái tạo năng lượng cho ca chiều bùng nổ nhé!' };
        if (hours >= 14 && hours < 18) return { text: 'Chào buổi chiều', icon: '🌤️', sub: 'Tăng tốc hoàn thành các mục tiêu trọng tâm trong ngày!' };
        if (hours >= 18 && hours < 23) return { text: 'Chào buổi tối', icon: '🌙', sub: 'Tổng kết doanh thu và chốt số ca tối thành công nhé!' };
        return { text: 'Đêm muộn rồi', icon: '✨', sub: 'Nghỉ ngơi thật tốt để sẵn sàng cho ngày làm việc mới nhé!' };
    }, [hours]);

    // Thứ ngày tháng tiếng Việt & Âm lịch
    const DAYS_OF_WEEK = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    const dayOfWeekStr = DAYS_OF_WEEK[currentTime.getDay()];
    const dateFormatted = `${String(currentTime.getDate()).padStart(2, '0')}/${String(currentTime.getMonth() + 1).padStart(2, '0')}/${currentTime.getFullYear()}`;

    const lunarDate = useMemo(() => {
        return getLunarDate(currentTime.getDate(), currentTime.getMonth() + 1, currentTime.getFullYear());
    }, [currentTime]);

    // Thời tiết
    const [selectedCity, setSelectedCity] = useState<CityOption>(() => {
        try {
            const cached = localStorage.getItem(LOCAL_STORAGE_WEATHER_LOC);
            if (cached) {
                const parsed = JSON.parse(cached);
                if (parsed.lat && parsed.lon) return parsed;
            }
        } catch { }
        return POPULAR_CITIES[0];
    });

    const [weather, setWeather] = useState<WeatherData>({
        temperature: 29,
        apparentTemperature: 32,
        humidity: 75,
        windspeed: 7,
        precipitationProb: 15,
        weatherCode: 1,
        isDay: true,
        updatedAt: 'Vừa xong'
    });

    const [isWeatherModalOpen, setIsWeatherModalOpen] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [locationNotice, setLocationNotice] = useState('');

    const fetchWeather = useCallback(async (city: CityOption) => {
        try {
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current_weather=true&hourly=relativehumidity_2m,apparent_temperature,precipitation_probability&timezone=Asia%2FBangkok`;
            const res = await fetch(url);
            if (!res.ok) throw new Error('Weather API error');
            const data = await res.json();

            const current = data.current_weather;
            const currentHourIndex = new Date().getHours();
            const hourlyHum = data.hourly?.relativehumidity_2m?.[currentHourIndex] ?? 75;
            const hourlyApparent = data.hourly?.apparent_temperature?.[currentHourIndex] ?? Math.round(current.temperature + 2.5);
            const hourlyPrecip = data.hourly?.precipitation_probability?.[currentHourIndex] ?? 10;

            setWeather({
                temperature: Math.round(current.temperature),
                apparentTemperature: Math.round(hourlyApparent),
                humidity: Math.round(hourlyHum),
                windspeed: Math.round(current.windspeed),
                precipitationProb: Math.round(hourlyPrecip),
                weatherCode: current.weathercode,
                isDay: current.is_day === 1,
                updatedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
            });
        } catch (e) {
            console.warn('Lỗi lấy thời tiết, dùng dự phòng:', e);
        }
    }, []);

    useEffect(() => {
        fetchWeather(selectedCity);
    }, [selectedCity, fetchWeather]);

    // Định vị GPS
    const handleDetectCurrentLocation = () => {
        if (!navigator.geolocation) {
            setLocationNotice('Trình duyệt không hỗ trợ định vị GPS.');
            setTimeout(() => setLocationNotice(''), 3000);
            return;
        }

        setIsLocating(true);
        setLocationNotice('Đang xác định tọa độ GPS...');

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const lat = position.coords.latitude;
                const lon = position.coords.longitude;
                let locationName = 'Vị trí hiện tại';

                try {
                    const geoRes = await fetch(
                        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=vi`
                    );
                    if (geoRes.ok) {
                        const geoData = await geoRes.json();
                        const locality = geoData.locality || geoData.city || geoData.principalSubdivision || '';
                        const province = geoData.principalSubdivision || geoData.countryName || '';
                        if (locality && province && locality !== province) {
                            locationName = `${locality}, ${province}`;
                        } else if (locality || province) {
                            locationName = locality || province;
                        }
                    }
                } catch { }

                const currentLocOption: CityOption = {
                    name: `📍 ${locationName}`,
                    lat,
                    lon,
                    isCurrentLocation: true
                };

                try {
                    localStorage.setItem(LOCAL_STORAGE_WEATHER_LOC, JSON.stringify(currentLocOption));
                } catch { }

                setSelectedCity(currentLocOption);
                setIsLocating(false);
                setLocationNotice(`✅ Đã cập nhật: ${locationName}`);
                setTimeout(() => setLocationNotice(''), 3000);
            },
            (error) => {
                setIsLocating(false);
                let msg = 'Không thể lấy vị trí hiện tại.';
                if (error.code === error.PERMISSION_DENIED) {
                    msg = 'Bạn đã từ chối quyền vị trí trên trình duyệt.';
                }
                setLocationNotice(`⚠️ ${msg}`);
                setTimeout(() => setLocationNotice(''), 3500);
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    };

    // Dịch thời tiết
    const weatherInfo = useMemo(() => {
        const code = weather.weatherCode;
        const isDay = weather.isDay;
        if (code === 0) return { label: isDay ? 'Nắng quang' : 'Đêm quang', icon: Sun, color: 'text-amber-400' };
        if (code === 1 || code === 2) return { label: 'Mây rải rác', icon: isDay ? CloudSun : Cloud, color: 'text-blue-300' };
        if (code === 3) return { label: 'Nhiều mây', icon: Cloud, color: 'text-slate-300' };
        if (code === 45 || code === 48) return { label: 'Sương mù', icon: CloudFog, color: 'text-teal-300' };
        if (code >= 51 && code <= 67) return { label: 'Mưa rào nhẹ', icon: CloudRain, color: 'text-cyan-300' };
        if (code >= 80 && code <= 82) return { label: 'Mưa rào', icon: CloudRain, color: 'text-blue-300' };
        if (code >= 95) return { label: 'Có dông sét', icon: CloudLightning, color: 'text-amber-400' };
        return { label: 'Thời tiết êm dịu', icon: CloudSun, color: 'text-blue-300' };
    }, [weather.weatherCode, weather.isDay]);

    const WeatherIcon = weatherInfo.icon;

    // Quote động lực
    const [quoteIndex, setQuoteIndex] = useState<number>(() => {
        return new Date().getDate() % MOTIVATIONAL_QUOTES.length;
    });

    const currentQuote = MOTIVATIONAL_QUOTES[quoteIndex];

    const handleNextQuote = () => {
        setQuoteIndex(prev => (prev + 1) % MOTIVATIONAL_QUOTES.length);
    };

    // Đóng modal thời tiết khi click bên ngoài hoặc bấm phím Escape
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (weatherModalRef.current && !weatherModalRef.current.contains(e.target as Node)) {
                setIsWeatherModalOpen(false);
            }
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsWeatherModalOpen(false);
            }
        };
        if (isWeatherModalOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            document.addEventListener('keydown', handleKeyDown);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
        };
    }, [isWeatherModalOpen]);

    const containerGradient = activeTheme === 'CHRISTMAS'
        ? 'bg-gradient-to-br from-red-950 via-slate-900 to-emerald-950 border-red-500/25'
        : activeTheme === 'TET_LUNAR_NEW_YEAR'
        ? 'bg-gradient-to-br from-red-950 via-slate-900 to-amber-950 border-amber-500/25'
        : 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border-white/10';

    return (
        <div className={`${containerGradient} rounded-2xl sm:rounded-3xl p-4 sm:p-5 text-white shadow-xl border relative space-y-3.5`}>
            {/* Vệt sáng trang trí nền được bọc trong container có overflow-hidden */}
            <div className="absolute inset-0 rounded-2xl sm:rounded-3xl overflow-hidden pointer-events-none">
                <div className="absolute top-0 right-0 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-10 -left-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl" />

                {/* Cụm trang trí Giáng Sinh trên nền Hero Card (hiển thị đẹp trên cả Mobile & Desktop, 0% cản chữ) */}
                {activeTheme === 'CHRISTMAS' && themeConfig.decorations_enabled && (
                    <div className="absolute bottom-7 right-2 sm:right-5 flex items-end gap-0.5 opacity-35 sm:opacity-55">
                        <SnowHouseSvg className="w-12 h-11 sm:w-16 sm:h-14 -mr-1.5" />
                        <ChristmasTreeSvg className="w-11 h-12 sm:w-14 sm:h-16" />
                        <SantaClausSvg className="w-9 h-11 sm:w-11 sm:h-13 -ml-1.5" />
                    </div>
                )}
            </div>

            {/* DÒNG 1: LỜI CHÀO + ĐỒNG HỒ & THỜI TIẾT CHIP */}
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Khối bên trái: Chào & Người dùng */}
                <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        {activeTheme === 'CHRISTMAS' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-200 text-[10px] font-black uppercase tracking-wider border border-red-400/30">
                                <Sparkles className="w-3 h-3 text-yellow-300 shrink-0" aria-hidden="true" />
                                <span>🎄 Giáng Sinh An Lành</span>
                            </span>
                        ) : activeTheme === 'TET_LUNAR_NEW_YEAR' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-black uppercase tracking-wider border border-amber-400/30">
                                <Sparkles className="w-3 h-3 text-yellow-300 shrink-0" aria-hidden="true" />
                                <span>🌸 Mừng Xuân Bính Ngọ • Đón Lộc Đầu Năm</span>
                            </span>
                        ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 text-[10px] font-black uppercase tracking-wider border border-blue-400/30">
                                <Sparkles className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                                <span>Trang chủ</span>
                            </span>
                        )}

                        {isAuthenticated && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-white/10 text-white text-[11px] font-bold backdrop-blur-sm border border-white/15">
                                    {currentUser.role === 'ADMIN' ? (
                                        <Crown className="w-3 h-3 text-amber-400 shrink-0" aria-hidden="true" />
                                    ) : currentUser.role === 'QUAN_LY' ? (
                                        <Star className="w-3 h-3 text-blue-400 shrink-0" aria-hidden="true" />
                                    ) : currentUser.role === 'TRUONG_CA' ? (
                                        <Shield className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
                                    ) : (
                                        <User className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>{ROLE_LABELS[currentUser.role] || currentUser.role_title}</span>
                                </span>

                                {currentUser.store_name && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-blue-500/20 text-blue-200 text-[11px] font-bold backdrop-blur-sm border border-blue-400/30 truncate max-w-[220px]" title={currentUser.store_name}>
                                        <Store className="w-3 h-3 text-blue-300 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{currentUser.store_name}</span>
                                    </span>
                                )}
                            </div>
                        )}
                    </div>

                    <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight flex items-center gap-1.5 truncate">
                        <span>{greeting.text}, {isAuthenticated ? currentUser.full_name : 'Bạn'}!</span>
                        <span className="text-xl sm:text-2xl select-none shrink-0">{greeting.icon}</span>
                    </h1>
                </div>

                {/* Khối bên phải: Đồng hồ số + Chip thời tiết thông minh */}
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap md:flex-nowrap md:self-center shrink-0">
                    {/* Chip Thời tiết tinh gọn */}
                    <div className="relative">
                        <button
                            type="button"
                            onClick={() => setIsWeatherModalOpen(prev => !prev)}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 text-white backdrop-blur-md border border-white/15 transition cursor-pointer text-xs font-bold"
                            title="Bấm để xem chi tiết thời tiết hoặc đổi khu vực"
                        >
                            <WeatherIcon className={`w-4 h-4 ${weatherInfo.color} shrink-0`} aria-hidden="true" />
                            <span className="font-extrabold text-sm">{weather.temperature}°C</span>
                            <span className="text-slate-300 text-[11px] max-w-[95px] sm:max-w-[120px] truncate">{selectedCity.name.replace('📍 ', '')}</span>
                            <span className="text-[10px] text-blue-300 flex items-center gap-0.5 shrink-0">
                                <Droplets className="w-2.5 h-2.5" />
                                {weather.humidity}%
                            </span>
                            <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isWeatherModalOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {/* Modal Popover chọn khu vực thời tiết (Portal to document.body) */}
                        {isWeatherModalOpen && typeof document !== 'undefined' && createPortal(
                            <div
                                className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
                                onClick={(e) => {
                                    if (e.target === e.currentTarget) {
                                        setIsWeatherModalOpen(false);
                                    }
                                }}
                                aria-modal="true"
                                role="dialog"
                            >
                                <div
                                    ref={weatherModalRef}
                                    className="w-full max-w-sm sm:max-w-md bg-slate-900 border border-slate-700/80 rounded-3xl p-4 sm:p-5 shadow-2xl text-slate-100 text-xs space-y-4 ring-1 ring-white/15 animate-in zoom-in-95 duration-150 relative"
                                    onClick={(e) => e.stopPropagation()}
                                >
                                    <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                                        <div className="flex items-center gap-2.5">
                                            <span className="p-2 rounded-2xl bg-slate-800/90 border border-slate-700 text-amber-400 shadow-inner">
                                                <WeatherIcon className={`w-5 h-5 ${weatherInfo.color}`} />
                                            </span>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-black text-base text-white">
                                                        {weather.temperature}°C
                                                    </span>
                                                    <span className="text-xs font-bold text-slate-300">
                                                        • {weatherInfo.label}
                                                    </span>
                                                </div>
                                                <span className="text-[11px] text-slate-400 block truncate max-w-[200px] sm:max-w-[240px]">
                                                    {selectedCity.name}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setIsWeatherModalOpen(false)}
                                            className="p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer border border-slate-700/50"
                                            aria-label="Đóng"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="p-2.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 shadow-xs">
                                            <span className="text-slate-400 block text-[10px] font-medium">Cảm giác như</span>
                                            <span className="font-black text-white text-base mt-0.5 block">{weather.apparentTemperature}°C</span>
                                        </div>
                                        <div className="p-2.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 shadow-xs">
                                            <span className="text-slate-400 block text-[10px] font-medium">Độ ẩm</span>
                                            <span className="font-black text-blue-300 text-base mt-0.5 block">{weather.humidity}%</span>
                                        </div>
                                        <div className="p-2.5 rounded-2xl bg-slate-800/80 border border-slate-700/60 shadow-xs">
                                            <span className="text-slate-400 block text-[10px] font-medium">Tốc độ gió</span>
                                            <span className="font-black text-teal-300 text-base mt-0.5 block">{weather.windspeed} km/h</span>
                                        </div>
                                    </div>

                                    {/* Nút GPS định vị tự động */}
                                    <button
                                        type="button"
                                        onClick={handleDetectCurrentLocation}
                                        disabled={isLocating}
                                        className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-bold flex items-center justify-center gap-2 transition text-xs cursor-pointer disabled:opacity-50 shadow-md shadow-blue-900/30 border border-blue-400/30"
                                    >
                                        <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-spin' : ''}`} />
                                        <span>{isLocating ? 'Đang xác định tọa độ GPS...' : '📍 Định vị vị trí hiện tại của bạn'}</span>
                                    </button>

                                    {locationNotice && (
                                        <p className="text-[10.5px] text-amber-300 text-center font-semibold bg-amber-500/15 p-2 rounded-xl border border-amber-500/30 animate-in fade-in">
                                            {locationNotice}
                                        </p>
                                    )}

                                    {/* Danh sách thành phố */}
                                    <div className="space-y-1.5 pt-1 border-t border-slate-800">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">
                                            Chọn nhanh tỉnh thành phố:
                                        </span>
                                        <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                                            {POPULAR_CITIES.map(city => {
                                                const isSelected = selectedCity.name === city.name;
                                                return (
                                                    <button
                                                        key={city.name}
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedCity(city);
                                                            try {
                                                                localStorage.setItem(LOCAL_STORAGE_WEATHER_LOC, JSON.stringify(city));
                                                            } catch { }
                                                            setIsWeatherModalOpen(false);
                                                        }}
                                                        className={`py-2 px-2.5 rounded-xl text-left text-xs font-bold truncate transition cursor-pointer flex items-center justify-between border ${
                                                            isSelected
                                                                ? 'bg-blue-600 text-white border-blue-400 shadow-sm'
                                                                : 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border-slate-700/50'
                                                        }`}
                                                    >
                                                        <span className="truncate">{city.name}</span>
                                                        {isSelected && <span className="text-[11px] font-black">✓</span>}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>,
                            document.body
                        )}
                    </div>

                    {/* Đồng hồ số & Ngày âm dương */}
                    <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15">
                        <Clock className="w-4 h-4 text-blue-300 shrink-0" aria-hidden="true" />
                        <div className="flex flex-col text-right leading-tight">
                            <span className="font-mono font-black text-sm sm:text-base tracking-wider tabular-nums">
                                {String(hours).padStart(2, '0')}:{String(minutes).padStart(2, '0')}:
                                <span className="text-blue-300 text-xs sm:text-sm">{String(seconds).padStart(2, '0')}</span>
                            </span>
                            <span className="text-[10px] text-slate-300 font-medium">
                                {dayOfWeekStr}, {dateFormatted}
                            </span>
                        </div>
                        <div className="hidden sm:block border-l border-white/15 pl-2 text-left leading-tight">
                            <span className="text-[10px] font-bold text-amber-300 block">
                                Âm lịch: {lunarDate.day}/{lunarDate.month}
                            </span>
                            <span className="text-[9px] text-slate-400 block truncate max-w-[90px]">
                                {lunarDate.canChiYear}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* DÒNG 2: TICKER QUOTE ĐỘNG LỰC 1 DÒNG TINH TẾ */}
            <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-300">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="p-1 rounded-md bg-amber-400/20 text-amber-300 shrink-0" aria-hidden="true">
                        <Quote className="w-3 h-3" />
                    </span>
                    <p className="truncate italic">
                        &ldquo;{currentQuote.quote}&rdquo;
                        <span className="text-slate-400 font-bold not-italic ml-1.5">— {currentQuote.author}</span>
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleNextQuote}
                    className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition shrink-0 cursor-pointer active:rotate-180"
                    title="Đổi câu truyền cảm hứng"
                    aria-label="Đổi câu truyền cảm hứng"
                >
                    <RotateCw className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}
