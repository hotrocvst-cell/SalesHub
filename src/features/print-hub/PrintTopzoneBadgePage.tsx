import React, { useMemo, useRef, useState } from 'react';
import {
    Copy,
    Download,
    IdCard,
    ImagePlus,
    Printer,
    RotateCcw,
    Sparkles,
    User,
    Users,
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { TopzoneBadgeCard } from './topzone-badge/TopzoneBadgeCard';
import { exportBadgeNodeToPng, printTopzoneBadges } from './topzone-badge/topzoneBadgePrint';
import {
    createDefaultBadge,
    DEFAULT_MEMOJI_TRANSFORM,
    MEMOJI_LIBRARY,
    type BadgeDraft,
    type MemojiGender,
    type PrintLayoutMode,
} from './topzone-badge/types';

export default function PrintTopzoneBadgePage() {
    const { currentUser } = useAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const exportAreaRef = useRef<HTMLDivElement>(null);

    const [layoutMode, setLayoutMode] = useState<PrintLayoutMode>('single');
    const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
    const [genderFilter, setGenderFilter] = useState<MemojiGender>('all');
    const [isExporting, setIsExporting] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Dữ liệu tạm trên phiên hiện tại (không lưu trữ theo yêu cầu)
    const [badges, setBadges] = useState<[BadgeDraft, BadgeDraft]>([
        createDefaultBadge({
            fullName: 'NHỰT HUY',
            userCode: '172770',
            memojiSrc: MEMOJI_LIBRARY[0].src,
        }),
        createDefaultBadge({
            fullName: 'MINH ANH',
            userCode: '185420',
            memojiSrc: MEMOJI_LIBRARY[10].src,
        }),
    ]);

    const currentSlot: 0 | 1 = layoutMode === 'double_diff' ? activeSlot : 0;
    const currentBadge = badges[currentSlot];

    const filteredMemojis = useMemo(() => {
        if (genderFilter === 'all') return MEMOJI_LIBRARY;
        return MEMOJI_LIBRARY.filter((m) => m.gender === genderFilter);
    }, [genderFilter]);

    const updateCurrentBadge = (patch: Partial<BadgeDraft>) => {
        setBadges((prev) => {
            const next: [BadgeDraft, BadgeDraft] = [prev[0], prev[1]];
            next[currentSlot] = { ...prev[currentSlot], ...patch };
            return next;
        });
    };

    const handleResetTransform = () => {
        updateCurrentBadge({
            memojiScale: DEFAULT_MEMOJI_TRANSFORM.memojiScale,
            memojiX: DEFAULT_MEMOJI_TRANSFORM.memojiX,
            memojiY: DEFAULT_MEMOJI_TRANSFORM.memojiY,
        });
    };

    const handleUploadMemoji = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setErrorMsg('Vui lòng chọn tệp hình ảnh (PNG, JPG, WEBP).');
            e.target.value = '';
            return;
        }
        setErrorMsg(null);
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                updateCurrentBadge({ memojiSrc: reader.result });
            }
        };
        reader.onerror = () => {
            setErrorMsg('Không thể đọc file ảnh. Vui lòng thử lại với ảnh khác.');
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handlePrint = () => {
        setErrorMsg(null);
        const cardsToPrint =
            layoutMode === 'single'
                ? [badges[0]]
                : layoutMode === 'double_same'
                  ? [badges[0], badges[0]]
                  : [badges[0], badges[1]];

        try {
            printTopzoneBadges(cardsToPrint);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Không thể mở cửa sổ in.');
        }
    };

    const handleExportPng = async () => {
        if (!exportAreaRef.current) return;
        setErrorMsg(null);
        setIsExporting(true);
        try {
            const suffix =
                layoutMode === 'single'
                    ? 'Bang_Ten_TopZone'
                    : layoutMode === 'double_same'
                      ? 'Bang_Ten_TopZone_x2'
                      : 'Bang_Ten_TopZone_2NV';
            await exportBadgeNodeToPng(exportAreaRef.current, currentUser?.store_name || 'ST_10335', suffix);
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Không thể xuất ảnh PNG.');
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="mx-auto w-full max-w-6xl space-y-4 p-2 pb-10 sm:p-4">
            {/* Đầu trang tinh gọn */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                        <IdCard className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                                In Bảng Tên TopZone
                            </h1>
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                                54 × 86 mm
                            </span>
                        </div>
                        <p className="text-xs text-slate-500">
                            Kéo thả trực tiếp ảnh Memoji để căn chỉnh • Dữ liệu không lưu sau khi đóng trang
                        </p>
                    </div>
                </div>

                {/* Cụm nút hành động chính */}
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={handleExportPng}
                        disabled={isExporting}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
                    >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span>{isExporting ? 'Đang xuất...' : 'Tải ảnh PNG'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800 sm:flex-none"
                    >
                        <Printer className="h-4 w-4" aria-hidden="true" />
                        <span>
                            {layoutMode === 'single' ? 'In 1 thẻ (6×9 cm)' : 'In 2 thẻ (13×18 cm)'}
                        </span>
                    </button>
                </div>
            </div>

            {errorMsg && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                >
                    {errorMsg}
                </div>
            )}

            {/* Chọn chế độ in: 1 thẻ / 2 thẻ giống nhau / 2 thẻ khác nhau */}
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap">
                    <button
                        type="button"
                        onClick={() => {
                            setLayoutMode('single');
                            setActiveSlot(0);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                            layoutMode === 'single'
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>1 thẻ đơn</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setLayoutMode('double_same');
                            setActiveSlot(0);
                        }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                            layoutMode === 'double_same'
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>2 thẻ (cùng NV)</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setLayoutMode('double_diff')}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                            layoutMode === 'double_diff'
                                ? 'bg-slate-900 text-white shadow-sm'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                    >
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>2 thẻ (khác NV)</span>
                    </button>
                </div>

                {layoutMode === 'double_diff' && (
                    <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 p-1">
                        {([0, 1] as const).map((slot) => (
                            <button
                                key={slot}
                                type="button"
                                onClick={() => setActiveSlot(slot)}
                                className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition sm:flex-none ${
                                    activeSlot === slot
                                        ? 'bg-white text-slate-900 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Đang sửa Thẻ {slot + 1}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {/* Bố cục chính: Dọc trên mobile, 2 cột trên màn hình lớn */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Cột xem trước trực tiếp (kéo thả Memoji tại đây) */}
                <div className="lg:col-span-6">
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5">
                        <div className="mb-3 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-700">
                                Xem trước bảng tên
                                {layoutMode === 'double_diff' ? ` (Chạm để chọn / kéo thả)` : ''}
                            </span>
                            <button
                                type="button"
                                onClick={handleResetTransform}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                Đặt lại ảnh
                            </button>
                        </div>

                        <div className="flex min-h-[340px] items-center justify-center rounded-xl bg-slate-100/90 p-3 sm:p-5">
                            {layoutMode === 'single' ? (
                                <div className="w-full max-w-[270px] overflow-hidden rounded-[2px] shadow-xl ring-1 ring-black/10">
                                    <TopzoneBadgeCard
                                        badge={badges[0]}
                                        interactive
                                        onChangePosition={(x, y) =>
                                            updateCurrentBadge({ memojiX: x, memojiY: y })
                                        }
                                    />
                                </div>
                            ) : (
                                <div className="relative grid w-full max-w-[540px] grid-cols-2 gap-0 overflow-hidden rounded-[2px] shadow-xl ring-1 ring-black/10">
                                    {([0, 1] as const).map((idx) => {
                                        const cardData =
                                            layoutMode === 'double_same' ? badges[0] : badges[idx];
                                        const isSelected =
                                            layoutMode === 'double_same'
                                                ? idx === 0
                                                : activeSlot === idx;
                                        return (
                                            <div
                                                key={idx}
                                                onClick={() => {
                                                    if (layoutMode === 'double_diff') {
                                                        setActiveSlot(idx);
                                                    }
                                                }}
                                                className={`relative overflow-hidden transition ${
                                                    isSelected && layoutMode === 'double_diff'
                                                        ? 'z-10 ring-2 ring-inset ring-sky-400'
                                                        : ''
                                                }`}
                                            >
                                                <TopzoneBadgeCard
                                                    badge={cardData}
                                                    interactive={isSelected}
                                                    onChangePosition={(x, y) =>
                                                        setBadges((prev) => {
                                                            const next: [BadgeDraft, BadgeDraft] = [
                                                                prev[0],
                                                                prev[1],
                                                            ];
                                                            const targetSlot =
                                                                layoutMode === 'double_same'
                                                                    ? 0
                                                                    : idx;
                                                            next[targetSlot] = {
                                                                ...prev[targetSlot],
                                                                memojiX: x,
                                                                memojiY: y,
                                                            };
                                                            return next;
                                                        })
                                                    }
                                                />
                                            </div>
                                        );
                                    })}
                                    {/* Đường viền mảnh duy nhất ở giữa để tiện cắt đôi */}
                                    <div
                                        aria-hidden="true"
                                        className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-0 -translate-x-1/2 border-l border-white/65"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Cột điều khiển nhập liệu & kho mẫu Memoji */}
                <div className="space-y-4 lg:col-span-6">
                    {/* Thông tin Họ tên & User */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
                        <h2 className="mb-3 text-sm font-black text-slate-900">
                            {layoutMode === 'double_diff'
                                ? `Thông tin Thẻ ${currentSlot + 1}`
                                : 'Thông tin nhân viên'}
                        </h2>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="topzone-fullname"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    Họ và tên
                                </label>
                                <input
                                    id="topzone-fullname"
                                    type="text"
                                    value={currentBadge.fullName}
                                    onChange={(e) =>
                                        updateCurrentBadge({ fullName: e.target.value })
                                    }
                                    placeholder="VD: NHỰT HUY"
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none transition focus:border-slate-900 focus:bg-white focus:ring-2 focus:ring-slate-900/10"
                                />
                            </div>
                            <div>
                                <label
                                    htmlFor="topzone-usercode"
                                    className="mb-1 block text-xs font-bold text-slate-700"
                                >
                                    User / Mã NV
                                </label>
                                <input
                                    id="topzone-usercode"
                                    type="text"
                                    value={currentBadge.userCode}
                                    onChange={(e) =>
                                        updateCurrentBadge({ userCode: e.target.value })
                                    }
                                    placeholder="VD: 172770"
                                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm font-bold text-slate-900 outline-none transition focus:border-slate-900 focus:bg-white focus:ring-2 focus:ring-slate-900/10"
                                />
                            </div>
                        </div>

                        {/* Điều chỉnh cỡ chữ & hiệu ứng nền */}
                        <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                            <label className="block">
                                <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                                    <span>Cỡ chữ Họ tên</span>
                                    <span className="tabular-nums">
                                        {Math.round(currentBadge.nameScale * 100)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0.7}
                                    max={1.35}
                                    step={0.05}
                                    value={currentBadge.nameScale}
                                    onChange={(e) =>
                                        updateCurrentBadge({
                                            nameScale: parseFloat(e.target.value),
                                        })
                                    }
                                    className="h-1.5 w-full cursor-pointer accent-slate-900"
                                />
                            </label>
                            <label className="block">
                                <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                                    <span>Cỡ chữ User</span>
                                    <span className="tabular-nums">
                                        {Math.round(currentBadge.userScale * 100)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0.7}
                                    max={1.35}
                                    step={0.05}
                                    value={currentBadge.userScale}
                                    onChange={(e) =>
                                        updateCurrentBadge({
                                            userScale: parseFloat(e.target.value),
                                        })
                                    }
                                    className="h-1.5 w-full cursor-pointer accent-slate-900"
                                />
                            </label>
                        </div>

                        <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                            <input
                                type="checkbox"
                                checked={currentBadge.showGlow}
                                onChange={(e) =>
                                    updateCurrentBadge({ showGlow: e.target.checked })
                                }
                                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                            />
                            <Sparkles className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                            <span>Bật vùng sáng mờ phía sau Memoji</span>
                        </label>
                    </div>

                    {/* Resize & Vị trí Memoji */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="text-sm font-black text-slate-900">
                                Kích thước & Vị trí Memoji
                            </h2>
                            <button
                                type="button"
                                onClick={handleResetTransform}
                                className="text-[11px] font-bold text-sky-700 hover:underline"
                            >
                                Mặc định
                            </button>
                        </div>

                        <div className="space-y-2.5">
                            <label className="block">
                                <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                                    <span>Phóng to / Thu nhỏ (Resize)</span>
                                    <span className="font-mono font-bold tabular-nums text-slate-900">
                                        {Math.round(currentBadge.memojiScale * 100)}%
                                    </span>
                                </div>
                                <input
                                    type="range"
                                    min={0.45}
                                    max={1.65}
                                    step={0.02}
                                    value={currentBadge.memojiScale}
                                    onChange={(e) =>
                                        updateCurrentBadge({
                                            memojiScale: parseFloat(e.target.value),
                                        })
                                    }
                                    className="h-1.5 w-full cursor-pointer accent-sky-600"
                                />
                            </label>

                            <div className="grid grid-cols-2 gap-3">
                                <label className="block">
                                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                                        <span>Ngang (X)</span>
                                        <span className="font-mono tabular-nums">
                                            {currentBadge.memojiX}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={-45}
                                        max={45}
                                        step={0.5}
                                        value={currentBadge.memojiX}
                                        onChange={(e) =>
                                            updateCurrentBadge({
                                                memojiX: parseFloat(e.target.value),
                                            })
                                        }
                                        className="h-1.5 w-full cursor-pointer accent-slate-700"
                                    />
                                </label>
                                <label className="block">
                                    <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
                                        <span>Dọc (Y)</span>
                                        <span className="font-mono tabular-nums">
                                            {currentBadge.memojiY}%
                                        </span>
                                    </div>
                                    <input
                                        type="range"
                                        min={-45}
                                        max={35}
                                        step={0.5}
                                        value={currentBadge.memojiY}
                                        onChange={(e) =>
                                            updateCurrentBadge({
                                                memojiY: parseFloat(e.target.value),
                                            })
                                        }
                                        className="h-1.5 w-full cursor-pointer accent-slate-700"
                                    />
                                </label>
                            </div>
                        </div>
                    </div>

                    {/* Kho mẫu Memoji & Tải ảnh riêng */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-sm font-black text-slate-900">
                                Ảnh Memoji ({filteredMemojis.length} mẫu)
                            </h2>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 transition hover:bg-sky-100"
                            >
                                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Tải ảnh riêng</span>
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleUploadMemoji}
                                className="hidden"
                            />
                        </div>

                        {/* Lọc Nam / Nữ */}
                        <div className="mb-3 flex gap-1.5">
                            {(
                                [
                                    { key: 'all', label: 'Tất cả (18)' },
                                    { key: 'man', label: 'Nam (10)' },
                                    { key: 'woman', label: 'Nữ (8)' },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setGenderFilter(tab.key)}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                        genderFilter === tab.key
                                            ? 'bg-slate-900 text-white'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="grid max-h-[260px] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
                            {filteredMemojis.map((item) => {
                                const isActive = currentBadge.memojiSrc === item.src;
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        onClick={() => updateCurrentBadge({ memojiSrc: item.src })}
                                        title={item.label}
                                        className={`group relative flex aspect-square flex-col items-center justify-end overflow-hidden rounded-xl border p-1 transition ${
                                            isActive
                                                ? 'border-sky-600 bg-sky-50 ring-2 ring-sky-500/40'
                                                : 'border-slate-200 bg-slate-50 hover:border-slate-400 hover:bg-slate-100'
                                        }`}
                                    >
                                        <img
                                            src={item.src}
                                            alt={item.label}
                                            loading="lazy"
                                            className="h-full w-full object-contain object-bottom transition group-hover:scale-105"
                                        />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Vùng ẩn cố định kích thước để xuất ảnh PNG sắc nét, không footer watermark */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed left-[-9999px] top-0 opacity-100"
            >
                <div
                    ref={exportAreaRef}
                    className="relative inline-flex items-start gap-0 bg-white"
                >
                    {layoutMode === 'single' ? (
                        <TopzoneBadgeCard badge={badges[0]} fixedWidthPx={540} />
                    ) : layoutMode === 'double_same' ? (
                        <>
                            <TopzoneBadgeCard badge={badges[0]} fixedWidthPx={540} />
                            <TopzoneBadgeCard badge={badges[0]} fixedWidthPx={540} />
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-0 -translate-x-1/2 border-l border-white/65"
                            />
                        </>
                    ) : (
                        <>
                            <TopzoneBadgeCard badge={badges[0]} fixedWidthPx={540} />
                            <TopzoneBadgeCard badge={badges[1]} fixedWidthPx={540} />
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-0 -translate-x-1/2 border-l border-white/65"
                            />
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
