import { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';
import {
    Camera,
    Sparkles,
    Clock,
    Layers,
    Calendar,
    Gift,
    CreditCard,
    ShieldCheck,
    Truck,
    Wrench,
    BadgeCheck,
    Zap,
    QrCode,
    LayoutGrid,
    Columns2,
    Flame,
    Info,
    RotateCcw
} from 'lucide-react';
import { calculate8KScale, buildReportImageFileName } from '../../../shared/utils/exportImage';
import type { FlashSaleItem } from '../types';
import { getFlashSaleGroupRank } from '../utils/gvgsParser';
import { FlashSaleGroupIllustration } from './FlashSaleGroupIllustrations';

interface Props {
    items: FlashSaleItem[];
    selectedGroup: string;
    defaultTitle: string;
    defaultTimeRange: string;
    groupOrder?: string[];
}

type PosterLayoutMode = 'FLYER' | 'MOBILE';

function formatVnd(val: number): string {
    if (!isFinite(val) || val <= 0) return '0đ';
    return `${Math.round(val).toLocaleString('vi-VN')}đ`;
}

function getShortQuotaLabel(quota?: string): string {
    if (!quota) return '';
    const trimmed = quota.trim();
    if (!trimmed) return '';
    if (/không giới hạn/i.test(trimmed)) return trimmed;
    if (/suất/i.test(trimmed) && /ngày/i.test(trimmed)) return trimmed;
    return `${trimmed}/ngày`;
}

function getUniformGroupQuota(groupItems: FlashSaleItem[]): string {
    const quotas = Array.from(
        new Set(groupItems.map(it => getShortQuotaLabel(it.daily_quota)).filter(Boolean))
    );
    return quotas.length === 1 ? quotas[0] : '';
}

interface GroupVisualTheme {
    headerBar: string;
    countPill: string;
    border: string;
    cardBorder: string;
}

function getGroupVisualTheme(groupName: string): GroupVisualTheme {
    const key = groupName.trim().toLowerCase();
    if (key.includes('tivi')) {
        return {
            headerBar: 'bg-gradient-to-r from-sky-500 via-blue-500 to-cyan-500 text-white',
            countPill: 'bg-blue-950/80 text-yellow-300',
            border: 'border-sky-300',
            cardBorder: 'border-sky-200'
        };
    }
    if (key.includes('loa')) {
        return {
            headerBar: 'bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500 text-white',
            countPill: 'bg-indigo-950/80 text-yellow-300',
            border: 'border-cyan-300',
            cardBorder: 'border-cyan-200'
        };
    }
    if (key.includes('tủ lạnh') || key.includes('tu lanh')) {
        return {
            headerBar: 'bg-gradient-to-r from-sky-400 via-cyan-500 to-blue-600 text-white',
            countPill: 'bg-blue-950/80 text-yellow-300',
            border: 'border-cyan-200',
            cardBorder: 'border-cyan-200'
        };
    }
    if (key.includes('máy giặt') || key.includes('may giat')) {
        return {
            headerBar: 'bg-gradient-to-r from-blue-500 via-sky-500 to-teal-500 text-white',
            countPill: 'bg-slate-950/75 text-yellow-300',
            border: 'border-sky-300',
            cardBorder: 'border-sky-200'
        };
    }
    if (key.includes('lọc nước') || key.includes('loc nuoc')) {
        return {
            headerBar: 'bg-gradient-to-r from-teal-500 via-cyan-500 to-sky-500 text-white',
            countPill: 'bg-cyan-950/80 text-yellow-300',
            border: 'border-teal-200',
            cardBorder: 'border-teal-200'
        };
    }
    return {
        headerBar: 'bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-500 text-white',
        countPill: 'bg-slate-950/75 text-yellow-300',
        border: 'border-sky-300',
        cardBorder: 'border-sky-200'
    };
}

interface PairedRow {
    items: Array<{
        groupName: string;
        groupItems: FlashSaleItem[];
        colSpanClass: string;
        innerGridClass: string;
    }>;
}

function buildFlyerRows(sections: Array<[string, FlashSaleItem[]]>): PairedRow[] {
    const rows: PairedRow[] = [];
    let i = 0;
    while (i < sections.length) {
        const [nameA, listA] = sections[i];
        const next = sections[i + 1];

        // Ghép 2 nhóm cạnh nhau khi nhóm trước >= 3 SP và nhóm sau chỉ có 1-2 SP (giống bố cục tờ rơi)
        if (next && listA.length >= 3 && listA.length <= 5 && next[1].length <= 2) {
            const [nameB, listB] = next;
            const bIsSingle = listB.length === 1;
            rows.push({
                items: [
                    {
                        groupName: nameA,
                        groupItems: listA,
                        colSpanClass: bIsSingle ? 'col-span-12 sm:col-span-9' : 'col-span-12 sm:col-span-8',
                        innerGridClass:
                            listA.length <= 3
                                ? 'grid-cols-2 sm:grid-cols-3'
                                : listA.length === 4
                                ? 'grid-cols-2 sm:grid-cols-4'
                                : 'grid-cols-2 sm:grid-cols-5'
                    },
                    {
                        groupName: nameB,
                        groupItems: listB,
                        colSpanClass: bIsSingle ? 'col-span-12 sm:col-span-3' : 'col-span-12 sm:col-span-4',
                        innerGridClass: bIsSingle ? 'grid-cols-1' : 'grid-cols-2'
                    }
                ]
            });
            i += 2;
            continue;
        }

        const count = listA.length;
        const innerGridClass =
            count === 1
                ? 'grid-cols-1'
                : count === 2
                ? 'grid-cols-2'
                : count === 3
                ? 'grid-cols-2 sm:grid-cols-3'
                : count === 4 || count === 8
                ? 'grid-cols-2 sm:grid-cols-4'
                : 'grid-cols-2 sm:grid-cols-5';

        rows.push({
            items: [
                {
                    groupName: nameA,
                    groupItems: listA,
                    colSpanClass: 'col-span-12',
                    innerGridClass
                }
            ]
        });
        i += 1;
    }
    return rows;
}

export default function FlashSalePosterView({
    items,
    selectedGroup,
    defaultTitle,
    defaultTimeRange,
    groupOrder
}: Props) {
    const posterRef = useRef<HTMLDivElement>(null);
    const [posterTitle, setPosterTitle] = useState<string>(defaultTitle || 'GIỜ VÀNG GIÁ SỐC');
    const [posterTime, setPosterTime] = useState<string>(defaultTimeRange || '18/12 - 20/12/2026');
    const [goldenHourSlot, setGoldenHourSlot] = useState<string>('9h - 12h & 14h - 20h');
    const [posterSubtitle, setPosterSubtitle] = useState<string>('SỐ LƯỢNG CÓ HẠN · ƯU ĐÃI TRONG KHUNG GIỜ VÀNG');

    // 3 thẻ ưu đãi nổi bật trên header (có thể chỉnh sửa nhanh mỗi kỳ)
    const [perk1, setPerk1] = useState<string>('Tặng quà hấp dẫn');
    const [perk2, setPerk2] = useState<string>('Trả chậm 0%');
    const [perk3, setPerk3] = useState<string>('Ưu đãi kèm theo');

    const [layoutMode, setLayoutMode] = useState<PosterLayoutMode>('FLYER');
    const [showQrCodes, setShowQrCodes] = useState<boolean>(false);
    const [showTrustBar, setShowTrustBar] = useState<boolean>(true);
    const [showSubBanner, setShowSubBanner] = useState<boolean>(true);
    const [subBannerTitle, setSubBannerTitle] = useState<string>('DEAL HOT NỔI BẬT');
    const [subBannerNote, setSubBannerNote] = useState<string>('Số lượng giới hạn · Đặt giữ suất ngay');
    const [subBannerPrice, setSubBannerPrice] = useState<string>('8.390.000đ');
    const [subBannerOrigPrice, setSubBannerOrigPrice] = useState<string>('12.990.000đ');
    const [subBannerBadge, setSubBannerBadge] = useState<string>('GIẢM 35%');
    const [subBannerTime, setSubBannerTime] = useState<string>('Từ 09/12 đến 18/12');
    const [subBannerMediaMode, setSubBannerMediaMode] = useState<'ILLUSTRATION' | 'QR' | 'NONE'>('ILLUSTRATION');
    const [subBannerIconGroup, setSubBannerIconGroup] = useState<string>('Máy Giặt');
    const [subBannerQrValue, setSubBannerQrValue] = useState<string>('');
    const [subBannerQrSrc, setSubBannerQrSrc] = useState<string>('');

    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [exportProgress, setExportProgress] = useState<string>('');
    const [qrMap, setQrMap] = useState<Record<string, string>>({});
    // null = chọn tất cả nhóm; string[] = chỉ hiển thị/xuất các nhóm được chọn để giảm chiều cao ảnh
    const [posterSelectedGroups, setPosterSelectedGroups] = useState<string[] | null>(null);
    const [batchOnlyGroup, setBatchOnlyGroup] = useState<string | null>(null);

    const exportWidth = layoutMode === 'FLYER' ? 920 : 880;

    useEffect(() => {
        if (!showQrCodes) return;
        let cancelled = false;
        const uniqueCodes = Array.from(
            new Set(items.map(it => it.product_code?.trim()).filter((c): c is string => Boolean(c && c !== '--')))
        );
        if (uniqueCodes.length === 0) {
            setQrMap({});
            return;
        }
        Promise.all(
            uniqueCodes.map(async code => {
                try {
                    const url = await QRCode.toDataURL(code, { width: 120, margin: 1 });
                    return [code, url] as const;
                } catch {
                    return [code, ''] as const;
                }
            })
        ).then(entries => {
            if (cancelled) return;
            const next: Record<string, string> = {};
            entries.forEach(([c, u]) => {
                if (u) next[c] = u;
            });
            setQrMap(next);
        });
        return () => {
            cancelled = true;
        };
    }, [items, showQrCodes]);

    useEffect(() => {
        if (!showSubBanner || subBannerMediaMode !== 'QR') {
            setSubBannerQrSrc('');
            return;
        }
        const value = subBannerQrValue.trim();
        if (!value) {
            setSubBannerQrSrc('');
            return;
        }
        let cancelled = false;
        QRCode.toDataURL(value, { width: 160, margin: 1 })
            .then(url => {
                if (!cancelled) setSubBannerQrSrc(url);
            })
            .catch(() => {
                if (!cancelled) setSubBannerQrSrc('');
            });
        return () => {
            cancelled = true;
        };
    }, [showSubBanner, subBannerMediaMode, subBannerQrValue]);

    // Gom nhóm theo đúng thứ tự chuẩn & giữ nguyên sắp xếp Giá NY tăng dần
    const allGroupedSections = useMemo(() => {
        const map = new Map<string, FlashSaleItem[]>();
        items.forEach(item => {
            const g = item.category_group || 'Khác';
            if (!map.has(g)) map.set(g, []);
            map.get(g)!.push(item);
        });
        return Array.from(map.entries()).sort(
            (a, b) =>
                getFlashSaleGroupRank(a[0], groupOrder) - getFlashSaleGroupRank(b[0], groupOrder) ||
                a[0].localeCompare(b[0], 'vi')
        );
    }, [items, groupOrder]);

    const groupedSections = useMemo(
        () =>
            allGroupedSections.filter(([g]) => {
                if (batchOnlyGroup) return g === batchOnlyGroup;
                return posterSelectedGroups === null || posterSelectedGroups.includes(g);
            }),
        [allGroupedSections, batchOnlyGroup, posterSelectedGroups]
    );

    const flyerRows = useMemo(() => buildFlyerRows(groupedSections), [groupedSections]);
    const visibleItemCount = groupedSections.reduce((sum, [, list]) => sum + list.length, 0);

    const togglePosterGroup = (groupName: string) => {
        const allNames = allGroupedSections.map(([g]) => g);
        setPosterSelectedGroups(prev => {
            const current = prev === null ? allNames : prev;
            const exists = current.includes(groupName);
            const next = exists ? current.filter(g => g !== groupName) : [...current, groupName];
            if (next.length === 0 || next.length === allNames.length) return null;
            return next;
        });
    };

    const capturePosterCanvas = async (el: HTMLElement) => {
        const scale = calculate8KScale(el, exportWidth);
        return html2canvas(el, {
            scale,
            useCORS: true,
            backgroundColor: '#063196',
            logging: false,
            onclone: clonedDoc => {
                clonedDoc.documentElement.style.height = 'auto';
                clonedDoc.body.style.height = 'auto';
                const target = clonedDoc.querySelector('[data-gvgs-poster="true"]') as HTMLElement | null;
                if (target) {
                    target.style.width = `${exportWidth}px`;
                    target.style.maxWidth = `${exportWidth}px`;
                    target.style.height = 'auto';
                    target.style.maxHeight = 'none';
                    target.style.overflow = 'visible';
                }
            }
        });
    };

    const handleDownloadPoster = async () => {
        if (!posterRef.current || groupedSections.length === 0) return;
        setIsExporting(true);
        setExportProgress('');
        try {
            const canvas = await capturePosterCanvas(posterRef.current);
            const scopeLabel =
                groupedSections.length === 1
                    ? groupedSections[0][0]
                    : selectedGroup === 'ALL'
                    ? 'Toan_Nganh'
                    : selectedGroup;

            const link = document.createElement('a');
            link.download = buildReportImageFileName({
                reportName: 'Poster_Gio_Vang_Gia_Soc',
                storeOrCluster: scopeLabel
            });
            link.href = canvas.toDataURL('image/png', 1.0);
            link.click();
        } finally {
            setIsExporting(false);
            setExportProgress('');
        }
    };

    const handleDownloadBatchByGroup = async () => {
        if (!posterRef.current || groupedSections.length <= 1) return;
        const targets = groupedSections.map(([g]) => g);
        setIsExporting(true);
        try {
            for (let i = 0; i < targets.length; i++) {
                const gName = targets[i];
                setExportProgress(`Đang xuất ${i + 1}/${targets.length}: ${gName}`);
                setBatchOnlyGroup(gName);
                await new Promise(resolve => setTimeout(resolve, 180));
                if (!posterRef.current) continue;
                const canvas = await capturePosterCanvas(posterRef.current);
                const link = document.createElement('a');
                link.download = buildReportImageFileName({
                    reportName: 'Poster_Gio_Vang_Gia_Soc',
                    storeOrCluster: gName
                });
                link.href = canvas.toDataURL('image/png', 1.0);
                link.click();
                await new Promise(resolve => setTimeout(resolve, 250));
            }
        } finally {
            setBatchOnlyGroup(null);
            setIsExporting(false);
            setExportProgress('');
        }
    };

    const renderDealCard = (it: FlashSaleItem, idx: number, theme: GroupVisualTheme, compact: boolean) => {
        const discountAmount = Math.max(0, Math.round((it.original_price || 0) - (it.sale_price || 0)));
        const qrSrc = showQrCodes && it.product_code ? qrMap[it.product_code.trim()] : undefined;
        const quotaLabel = getShortQuotaLabel(it.daily_quota);

        if (compact) {
            return (
                <div
                    key={`${it.id}_${idx}`}
                    className={`bg-white text-slate-900 rounded-xl p-2 border ${theme.cardBorder} shadow-sm flex flex-col justify-between gap-1.5 min-w-0`}
                >
                    <div className="space-y-1 min-w-0">
                        <div className="flex items-start justify-between gap-1">
                            <span className="text-[9.5px] font-mono font-bold text-slate-500 truncate">
                                {it.product_code}
                            </span>
                            {quotaLabel && (
                                <span className="shrink-0 px-1 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[8.5px] font-black leading-none whitespace-nowrap">
                                    {quotaLabel}
                                </span>
                            )}
                        </div>
                        <div className="text-[11px] font-extrabold text-slate-900 leading-tight line-clamp-2 min-h-[2.4em]">
                            {it.product_name}
                        </div>
                    </div>

                    {qrSrc && (
                        <div className="flex justify-center py-0.5">
                            <div className="w-12 h-12 bg-white rounded-lg p-0.5 border border-slate-200">
                                <img
                                    src={qrSrc}
                                    alt={`QR ${it.product_code}`}
                                    className="w-full h-full object-contain block"
                                />
                            </div>
                        </div>
                    )}

                    <div className="space-y-1 pt-0.5">
                        <div className="text-center text-[10px] font-bold text-slate-500 line-through tabular-nums leading-none">
                            {formatVnd(it.original_price)}
                        </div>
                        <div className="rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white text-center py-1 px-1.5 shadow-sm">
                            <span className="text-[12.5px] font-black tabular-nums leading-none tracking-tight whitespace-nowrap">
                                {formatVnd(it.sale_price)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                            <div className="min-w-0 leading-tight">
                                <div className="text-[8.5px] font-bold text-slate-500">Giảm</div>
                                <div className="text-[9.5px] font-extrabold text-slate-800 tabular-nums whitespace-nowrap">
                                    {formatVnd(discountAmount)}
                                </div>
                            </div>
                            <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-yellow-300 text-slate-950 text-[10px] font-black tabular-nums border border-yellow-400 leading-none">
                                -{it.discount_percent}%
                            </span>
                        </div>
                    </div>
                </div>
            );
        }

        // Chế độ Rõ chữ 2 cột (tối ưu đọc trên smartphone / Zalo)
        return (
            <div
                key={`${it.id}_${idx}`}
                className={`bg-white text-slate-900 rounded-2xl p-3 border-2 ${theme.cardBorder} shadow-md flex items-center justify-between gap-2.5`}
            >
                <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono font-bold text-slate-500">
                            Mã: {it.product_code}
                        </span>
                        {quotaLabel && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[9.5px] font-black whitespace-nowrap">
                                {quotaLabel}
                            </span>
                        )}
                    </div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 leading-snug line-clamp-2">
                        {it.product_name}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap pt-0.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white text-sm sm:text-base font-black tabular-nums shadow-xs">
                            {formatVnd(it.sale_price)}
                        </span>
                        <span className="text-[11px] font-bold text-slate-400 line-through tabular-nums">
                            {formatVnd(it.original_price)}
                        </span>
                    </div>
                    {discountAmount > 0 && (
                        <div className="text-[10px] font-bold text-slate-600 tabular-nums">
                            Tiết kiệm: {formatVnd(discountAmount)}
                        </div>
                    )}
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                    <div className="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-yellow-300 text-slate-950 shadow-sm border-2 border-yellow-400">
                        <span className="text-[8.5px] font-black uppercase">GIẢM</span>
                        <span className="text-xs sm:text-sm font-black tabular-nums leading-none">
                            -{it.discount_percent}%
                        </span>
                    </div>

                    {qrSrc && (
                        <div className="w-14 h-14 flex items-center justify-center bg-white rounded-xl p-1 border border-slate-200 shadow-2xs shrink-0">
                            <img
                                src={qrSrc}
                                alt={`QR ${it.product_code}`}
                                className="w-full h-full object-contain block"
                            />
                        </div>
                    )}
                </div>
            </div>
        );
    };

    const renderGroupSection = (groupName: string, groupItems: FlashSaleItem[], showTimeBadge: boolean) => {
        const theme = getGroupVisualTheme(groupName);
        const uniformQuota = getUniformGroupQuota(groupItems);
        const isCompact = layoutMode === 'FLYER';

        return (
            <div
                className={`rounded-2xl overflow-hidden border-2 ${theme.border} shadow-md bg-[#0a4cc9]/70 flex flex-col h-full`}
            >
                {/* Tiêu đề Nhóm hàng */}
                <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 flex-wrap ${theme.headerBar}`}>
                    <span className="text-xs sm:text-[13px] font-black uppercase tracking-wide flex items-center gap-1.5 min-w-0">
                        <FlashSaleGroupIllustration groupName={groupName} className="w-6 h-6 shrink-0" />
                        <span className="truncate">{groupName}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full tabular-nums shrink-0 ${theme.countPill}`}>
                            {groupItems.length} SP
                        </span>
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                        {uniformQuota && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white border border-yellow-300/80 text-[10px] font-black whitespace-nowrap">
                                <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Chỉ {uniformQuota}</span>
                            </span>
                        )}
                        {showTimeBadge && goldenHourSlot.trim() && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-300 text-slate-950 text-[10px] font-black whitespace-nowrap">
                                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>{goldenHourSlot.trim()}</span>
                            </span>
                        )}
                    </div>
                </div>

                {/* Lưới Deal sản phẩm */}
                <div className="p-2 flex-1">
                    <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
                        {groupItems.map((it, idx) => renderDealCard(it, idx, theme, isCompact))}
                    </div>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-3">
            {/* Thanh tùy chỉnh nhanh Poster */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-blue-600" aria-hidden="true" />
                        <span>Tùy chỉnh nhanh Poster Giờ Vàng Giá Sốc</span>
                    </span>

                    <div className="flex items-center gap-2 flex-wrap">
                        {groupedSections.length > 1 && (
                            <button
                                type="button"
                                disabled={isExporting || groupedSections.length === 0}
                                onClick={handleDownloadBatchByGroup}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer transition"
                            >
                                <Layers className="w-4 h-4 text-amber-300" aria-hidden="true" />
                                <span>{exportProgress || `Tách ảnh từng nhóm (${groupedSections.length} ảnh)`}</span>
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={isExporting || groupedSections.length === 0}
                            onClick={handleDownloadPoster}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 hover:from-blue-700 hover:to-sky-600 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer transition"
                        >
                            <Camera className="w-4 h-4" aria-hidden="true" />
                            <span>
                                {isExporting && !exportProgress
                                    ? 'Đang xuất Poster...'
                                    : `Tải Ảnh Poster (${visibleItemCount} SP)`}
                            </span>
                        </button>
                    </div>
                </div>

                {/* Dòng 1: Tiêu đề, Ngày áp dụng, Khung giờ vàng */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                        type="text"
                        value={posterTitle}
                        onChange={e => setPosterTitle(e.target.value)}
                        placeholder="Tiêu đề Poster (VD: GIỜ VÀNG GIÁ SỐC)"
                        aria-label="Tiêu đề Poster"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="text"
                        value={posterTime}
                        onChange={e => setPosterTime(e.target.value)}
                        placeholder="Ngày áp dụng (VD: 18/12 - 20/12/2026)"
                        aria-label="Ngày áp dụng"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="text"
                        value={goldenHourSlot}
                        onChange={e => setGoldenHourSlot(e.target.value)}
                        placeholder="Khung giờ (VD: 9h - 12h & 14h - 20h)"
                        aria-label="Khung giờ vàng"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                {/* Dòng 2: Ghi chú & 3 chip ưu đãi header */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                        type="text"
                        value={posterSubtitle}
                        onChange={e => setPosterSubtitle(e.target.value)}
                        placeholder="Ghi chú nổi bật dưới ngày"
                        aria-label="Ghi chú nổi bật"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="text"
                        value={perk1}
                        onChange={e => setPerk1(e.target.value)}
                        placeholder="Ưu đãi 1"
                        aria-label="Ưu đãi 1"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="text"
                        value={perk2}
                        onChange={e => setPerk2(e.target.value)}
                        placeholder="Ưu đãi 2"
                        aria-label="Ưu đãi 2"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                        type="text"
                        value={perk3}
                        onChange={e => setPerk3(e.target.value)}
                        placeholder="Ưu đãi 3"
                        aria-label="Ưu đãi 3"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>

                {/* Dòng 3: Tùy chọn bố cục lưới & hiển thị phụ */}
                <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-500 mr-0.5">Kiểu lưới:</span>
                        <button
                            type="button"
                            onClick={() => setLayoutMode('FLYER')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                layoutMode === 'FLYER'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tờ rơi nhiều cột</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setLayoutMode('MOBILE')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                layoutMode === 'MOBILE'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Rõ chữ 2 cột</span>
                        </button>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setShowQrCodes(v => !v)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                showQrCodes
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{showQrCodes ? 'Đang hiện mã QR' : 'Hiện mã QR'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowTrustBar(v => !v)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                showTrustBar
                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{showTrustBar ? 'Đang hiện cam kết' : 'Hiện cam kết'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowSubBanner(v => !v)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                showSubBanner
                                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{showSubBanner ? 'Đang hiện banner phụ' : 'Hiện banner phụ'}</span>
                        </button>
                    </div>
                </div>

                {/* Cấu hình nhanh Banner phụ (Hỗ trợ chọn 1 SP tự điền hoặc nhập tay) */}
                {showSubBanner && (
                    <div className="pt-2.5 border-t border-slate-100 space-y-2 rounded-xl bg-slate-50/70 p-2.5 border border-slate-200/80">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 text-[11px] font-black text-slate-800">
                                <Flame className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                                <span>Nội dung Banner phụ (Deal nổi bật)</span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                {items.length > 0 && (
                                    <select
                                        defaultValue=""
                                        aria-label="Chọn nhanh sản phẩm cho banner phụ"
                                        onChange={e => {
                                            const picked = items.find(it => `${it.id}` === e.target.value);
                                            if (!picked) return;
                                            const quota = getShortQuotaLabel(picked.daily_quota);
                                            setSubBannerTitle(picked.product_name);
                                            setSubBannerPrice(formatVnd(picked.sale_price));
                                            setSubBannerOrigPrice(formatVnd(picked.original_price));
                                            setSubBannerBadge(
                                                picked.discount_percent > 0
                                                    ? `GIẢM ${picked.discount_percent}%`
                                                    : 'DEAL HOT'
                                            );
                                            setSubBannerNote(
                                                quota
                                                    ? `Mã: ${picked.product_code} · ${quota}`
                                                    : `Mã: ${picked.product_code}`
                                            );
                                            setSubBannerIconGroup(picked.category_group || 'Gia Dụng');
                                            if (picked.product_code && picked.product_code !== '--') {
                                                setSubBannerQrValue(picked.product_code.trim());
                                            }
                                            e.target.value = '';
                                        }}
                                        className="px-2.5 py-1 rounded-lg border border-blue-200 bg-white text-[11px] font-bold text-blue-900 outline-none focus:ring-2 focus:ring-blue-500 max-w-[260px]"
                                    >
                                        <option value="">Chọn nhanh 1 SP từ danh sách...</option>
                                        {[...items]
                                            .sort((a, b) => (b.discount_percent || 0) - (a.discount_percent || 0))
                                            .slice(0, 40)
                                            .map((it, i) => (
                                                <option key={`${it.id}_${i}`} value={it.id}>
                                                    [-{it.discount_percent}%] {it.product_name}
                                                </option>
                                            ))}
                                    </select>
                                )}

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSubBannerTitle('');
                                        setSubBannerNote('');
                                        setSubBannerPrice('');
                                        setSubBannerOrigPrice('');
                                        setSubBannerBadge('');
                                        setSubBannerTime('');
                                        setSubBannerQrValue('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-[11px] font-bold text-slate-600 cursor-pointer transition"
                                >
                                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                    <span>Xóa trắng</span>
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Tiêu đề chính</span>
                                <input
                                    type="text"
                                    value={subBannerTitle}
                                    onChange={e => setSubBannerTitle(e.target.value)}
                                    placeholder="VD: LÔ GÓI MÁY GIẶT"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold outline-none focus:ring-2 focus:ring-rose-500"
                                />
                            </label>
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Mô tả / Mã SP</span>
                                <input
                                    type="text"
                                    value={subBannerNote}
                                    onChange={e => setSubBannerNote(e.target.value)}
                                    placeholder="VD: Số lượng giới hạn"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Giá sốc nổi bật</span>
                                <input
                                    type="text"
                                    value={subBannerPrice}
                                    onChange={e => setSubBannerPrice(e.target.value)}
                                    placeholder="VD: 8.390.000đ"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Giá niêm yết (gạch)</span>
                                <input
                                    type="text"
                                    value={subBannerOrigPrice}
                                    onChange={e => setSubBannerOrigPrice(e.target.value)}
                                    placeholder="VD: 12.990.000đ"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Chip ưu đãi vàng</span>
                                <input
                                    type="text"
                                    value={subBannerBadge}
                                    onChange={e => setSubBannerBadge(e.target.value)}
                                    placeholder="VD: GIẢM 35%"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                            <label className="space-y-0.5 block">
                                <span className="text-[10px] font-bold text-slate-600">Thời gian áp dụng</span>
                                <input
                                    type="text"
                                    value={subBannerTime}
                                    onChange={e => setSubBannerTime(e.target.value)}
                                    placeholder="VD: 09/12 - 18/12"
                                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                        </div>

                        {/* Chọn hình minh họa hoặc mã QR đặt trên bục phát sáng của banner phụ */}
                        <div className="pt-1.5 border-t border-slate-200/70 flex items-center gap-2 flex-wrap">
                            <span className="text-[10.5px] font-bold text-slate-600">
                                Điểm nhấn bục sáng:
                            </span>
                            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 gap-0.5">
                                {([
                                    { key: 'ILLUSTRATION', label: 'Hình minh họa' },
                                    { key: 'QR', label: 'QR mã SP' },
                                    { key: 'NONE', label: 'Không hiện' }
                                ] as const).map(opt => (
                                    <button
                                        key={opt.key}
                                        type="button"
                                        onClick={() => setSubBannerMediaMode(opt.key)}
                                        className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold cursor-pointer transition ${
                                            subBannerMediaMode === opt.key
                                                ? 'bg-blue-600 text-white shadow-2xs'
                                                : 'text-slate-600 hover:bg-slate-100'
                                        }`}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>

                            {subBannerMediaMode === 'ILLUSTRATION' && (
                                <select
                                    value={subBannerIconGroup}
                                    aria-label="Chọn hình minh họa banner phụ"
                                    onChange={e => setSubBannerIconGroup(e.target.value)}
                                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="Tivi">Tivi</option>
                                    <option value="Loa Kéo">Loa Kéo</option>
                                    <option value="Tủ Lạnh">Tủ Lạnh</option>
                                    <option value="Máy Giặt">Máy Giặt</option>
                                    <option value="Máy Lọc Nước">Máy Lọc Nước</option>
                                    <option value="Quạt Máy">Quạt Máy</option>
                                    <option value="Xe Đạp">Xe Đạp</option>
                                    <option value="Gia Dụng">Gia Dụng</option>
                                </select>
                            )}

                            {subBannerMediaMode === 'QR' && (
                                <input
                                    type="text"
                                    value={subBannerQrValue}
                                    onChange={e => setSubBannerQrValue(e.target.value)}
                                    placeholder="Nhập mã SP hoặc đường link tạo QR..."
                                    aria-label="Mã sản phẩm hoặc link tạo QR banner phụ"
                                    className="flex-1 min-w-[200px] max-w-[300px] px-2.5 py-1 rounded-lg border border-blue-200 bg-white text-[11px] font-mono font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            )}
                        </div>

                        <div className="flex items-start gap-1.5 text-[10.5px] text-slate-600 leading-snug">
                            <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                                Mẹo: Chọn nhanh 1 SP giảm sâu nhất ở ô góc phải để tự điền giá/mã, hoặc nhập tay chương trình phụ. Để trống ô giá nếu chỉ muốn quảng cáo thông điệp. Ở chế độ <strong>Tờ rơi nhiều cột</strong>, banner tự ghép cạnh nhóm cuối nếu nhóm đó có 1–4 SP.
                            </span>
                        </div>
                    </div>
                )}

                {/* Chọn từng nhóm hàng để chia đợt xuất ảnh gọn chiều cao */}
                {allGroupedSections.length > 1 && (
                    <div className="pt-1 border-t border-slate-100 flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] font-bold text-slate-500 mr-1">
                            Chọn nhóm xuất đợt:
                        </span>
                        <button
                            type="button"
                            onClick={() => setPosterSelectedGroups(null)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                posterSelectedGroups === null
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            Tất cả ({items.length})
                        </button>
                        {allGroupedSections.map(([gName, list]) => {
                            const active =
                                posterSelectedGroups === null || posterSelectedGroups.includes(gName);
                            return (
                                <button
                                    key={gName}
                                    type="button"
                                    onClick={() => togglePosterGroup(gName)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition ${
                                        active
                                            ? 'bg-sky-100 text-blue-950 border-sky-400'
                                            : 'bg-white text-slate-400 border-slate-200 hover:text-slate-700'
                                    }`}
                                >
                                    {gName} ({list.length})
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Vùng Poster Quảng Cáo (Cố định 880-920px khi xuất ảnh dọc Smartphone) */}
            <div className="overflow-x-auto pb-2">
                <div
                    ref={posterRef}
                    data-gvgs-poster="true"
                    className={`mx-auto w-full rounded-3xl overflow-hidden shadow-2xl border-4 border-sky-300/90 text-white ${
                        layoutMode === 'FLYER' ? 'max-w-[920px]' : 'max-w-[880px]'
                    }`}
                    style={{
                        background:
                            'linear-gradient(180deg, #063196 0%, #0b4fd6 35%, #0284c7 68%, #063196 100%)'
                    }}
                >
                    {/* Banner Header kết hợp nền đồ họa AI + lớp chữ HTML sắc nét */}
                    <div className="relative overflow-hidden bg-[#063196] px-4 sm:px-6 pt-5 pb-4 text-center">
                        <img
                            src="/print-assets/gvgs-header-banner.jpg"
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
                        />
                        {/* Lớp phủ chuyển mượt xuống thân poster xanh dương */}
                        <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    'linear-gradient(180deg, rgba(6,49,150,0.22) 0%, rgba(6,49,150,0.32) 55%, rgba(6,49,150,0.92) 100%)'
                            }}
                        />

                        <div className="relative z-10 max-w-[660px] mx-auto space-y-2">
                            <h2
                                className="text-3xl sm:text-5xl font-black uppercase tracking-tight leading-none text-yellow-300"
                                style={{
                                    textShadow:
                                        '0 3px 0 #1e3a8a, 0 6px 14px rgba(15, 23, 42, 0.72)'
                                }}
                            >
                                {posterTitle || 'GIỜ VÀNG GIÁ SỐC'}
                            </h2>

                            {/* Dải tổng hợp số sản phẩm */}
                            <div className="flex justify-center pt-0.5">
                                <div className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-blue-950/90 border-2 border-yellow-300 text-xs sm:text-sm font-black uppercase tracking-wide text-white shadow-md">
                                    <span>TỔNG HỢP</span>
                                    <span className="text-yellow-300 text-sm sm:text-base tabular-nums">
                                        {visibleItemCount}
                                    </span>
                                    <span>SẢN PHẨM HOT</span>
                                </div>
                            </div>

                            {/* Dải ngày áp dụng & khung giờ */}
                            <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
                                {posterTime.trim() && (
                                    <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-orange-500 border-2 border-yellow-200 text-white text-xs sm:text-sm font-black shadow-md">
                                        <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>NGÀY ÁP DỤNG: {posterTime.trim()}</span>
                                    </div>
                                )}
                                {goldenHourSlot.trim() && (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-yellow-300 border-2 border-white text-slate-950 text-xs font-black shadow-md">
                                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{goldenHourSlot.trim()}</span>
                                    </div>
                                )}
                            </div>

                            {posterSubtitle.trim() && (
                                <p
                                    className="text-[11px] sm:text-xs font-black uppercase tracking-wider text-sky-100"
                                    style={{ textShadow: '0 2px 6px rgba(15,23,42,0.8)' }}
                                >
                                    {posterSubtitle.trim()}
                                </p>
                            )}
                        </div>

                        {/* 3 Chip Ưu Đãi Nổi Bật (Gọn gàng ngay chân banner, không che nội dung) */}
                        {(perk1.trim() || perk2.trim() || perk3.trim()) && (
                            <div className="relative z-10 mt-3 flex items-center justify-center gap-2 flex-wrap">
                                {perk1.trim() && (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-yellow-300 text-slate-950 border border-white/80 text-[11px] font-black shadow-sm">
                                        <Gift className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                                        <span>{perk1.trim()}</span>
                                    </div>
                                )}
                                {perk2.trim() && (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-yellow-300 text-slate-950 border border-white/80 text-[11px] font-black shadow-sm">
                                        <CreditCard className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                        <span>{perk2.trim()}</span>
                                    </div>
                                )}
                                {perk3.trim() && (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-yellow-300 text-slate-950 border border-white/80 text-[11px] font-black shadow-sm">
                                        <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                        <span>{perk3.trim()}</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Thân Poster: Danh sách Deal theo Nhóm hàng + Banner phụ tùy chọn */}
                    <div className="p-2.5 sm:p-4 space-y-3">
                        {groupedSections.length === 0 ? (
                            <div className="py-12 text-center text-sky-100 font-bold text-sm">
                                Chưa có sản phẩm để hiển thị trên Poster.
                            </div>
                        ) : layoutMode === 'FLYER' ? (
                            (() => {
                                const lastRowIdx = flyerRows.length - 1;
                                const lastRow = flyerRows[lastRowIdx];
                                const canPairSubBanner =
                                    showSubBanner &&
                                    Boolean(lastRow) &&
                                    lastRow.items.length === 1 &&
                                    lastRow.items[0].groupItems.length <= 4;

                                const renderSubBannerVisual = (size: 'sm' | 'lg') => {
                                    if (subBannerMediaMode === 'NONE') return null;
                                    if (subBannerMediaMode === 'QR') {
                                        if (!subBannerQrSrc) return null;
                                        return (
                                            <div className="shrink-0 flex flex-col items-center gap-1">
                                                <div
                                                    className={`bg-white rounded-xl border-2 border-yellow-300 shadow-lg flex items-center justify-center ${
                                                        size === 'lg' ? 'w-20 h-20 p-1' : 'w-16 h-16 p-1'
                                                    }`}
                                                >
                                                    <img
                                                        src={subBannerQrSrc}
                                                        alt={`QR ${subBannerQrValue}`}
                                                        className="w-full h-full object-contain block"
                                                    />
                                                </div>
                                                <span className="px-1.5 py-0.5 rounded bg-blue-950/90 text-yellow-300 text-[8.5px] font-black uppercase tracking-wide whitespace-nowrap">
                                                    Quét mã SP
                                                </span>
                                            </div>
                                        );
                                    }
                                    return (
                                        <div
                                            className={`shrink-0 flex items-center justify-center rounded-2xl bg-blue-950/45 border border-sky-300/60 shadow-lg ${
                                                size === 'lg' ? 'w-24 h-24 p-2' : 'w-16 h-16 p-1.5'
                                            }`}
                                        >
                                            <FlashSaleGroupIllustration
                                                groupName={subBannerIconGroup}
                                                className="w-full h-full"
                                            />
                                        </div>
                                    );
                                };

                                const renderSubBannerCard = (isWide: boolean) => (
                                    <div className="relative rounded-2xl overflow-hidden border-2 border-yellow-300 shadow-lg h-full min-h-[190px] flex flex-col justify-between p-3 bg-[#063196]">
                                        <img
                                            src="/print-assets/gvgs-sub-banner.jpg"
                                            alt=""
                                            aria-hidden="true"
                                            className="absolute inset-0 w-full h-full object-cover object-left pointer-events-none select-none"
                                        />
                                        <div
                                            aria-hidden="true"
                                            className="absolute inset-0 pointer-events-none"
                                            style={{
                                                background: isWide
                                                    ? 'linear-gradient(90deg, rgba(6,49,150,0.18) 0%, rgba(6,49,150,0.72) 52%, rgba(6,49,150,0.92) 100%)'
                                                    : 'linear-gradient(135deg, rgba(6,49,150,0.28) 0%, rgba(6,49,150,0.78) 60%, rgba(6,49,150,0.94) 100%)'
                                            }}
                                        />
                                        <div
                                            className={`relative z-10 h-full ${
                                                isWide
                                                    ? `grid grid-cols-1 items-center gap-4 px-2 ${
                                                          subBannerMediaMode !== 'NONE' && (subBannerMediaMode !== 'QR' || subBannerQrSrc)
                                                              ? 'sm:grid-cols-[1fr_auto_1fr]'
                                                              : 'sm:grid-cols-[1.3fr_1fr]'
                                                      }`
                                                    : 'flex flex-col justify-between gap-2'
                                            }`}
                                        >
                                            <div className="space-y-1.5 min-w-0">
                                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-300 text-slate-950 text-[10px] font-black uppercase shadow-xs">
                                                    <Zap className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                                                    <span>{subBannerBadge.trim() || 'DEAL HOT'}</span>
                                                </div>
                                                <h3
                                                    className={`${
                                                        isWide ? 'text-2xl' : 'text-lg'
                                                    } font-black uppercase leading-tight text-yellow-300 line-clamp-2`}
                                                    style={{
                                                        textShadow: '0 2px 0 #1e3a8a, 0 4px 10px rgba(15,23,42,0.75)'
                                                    }}
                                                >
                                                    {subBannerTitle.trim() || 'DEAL HOT NỔI BẬT'}
                                                </h3>
                                                {subBannerNote.trim() && (
                                                    <p
                                                        className="text-[11px] font-bold text-sky-100 leading-snug line-clamp-2"
                                                        style={{ textShadow: '0 1px 4px rgba(15,23,42,0.8)' }}
                                                    >
                                                        {subBannerNote.trim()}
                                                    </p>
                                                )}
                                            </div>

                                            {isWide ? (
                                                <>
                                                    {subBannerMediaMode !== 'NONE' &&
                                                        (subBannerMediaMode !== 'QR' || subBannerQrSrc) && (
                                                            <div className="flex items-center justify-center">
                                                                {renderSubBannerVisual('lg')}
                                                            </div>
                                                        )}

                                                    <div className="text-right space-y-1 min-w-0">
                                                        {subBannerOrigPrice.trim() && (
                                                            <div className="text-[11px] font-bold text-sky-200 line-through tabular-nums">
                                                                Giá NY: {subBannerOrigPrice.trim()}
                                                            </div>
                                                        )}
                                                        {subBannerPrice.trim() && (
                                                            <div className="inline-block px-3.5 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 border-2 border-yellow-200 text-white text-lg font-black tabular-nums shadow-md leading-none">
                                                                {subBannerPrice.trim()}
                                                            </div>
                                                        )}
                                                        {subBannerTime.trim() && (
                                                            <div className="flex items-center justify-end gap-1 pt-0.5">
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-950/90 border border-yellow-300/80 text-yellow-300 text-[10px] font-black">
                                                                    <Calendar className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                                                    <span>{subBannerTime.trim()}</span>
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="flex items-end justify-between gap-2 w-full pt-1">
                                                    <div className="flex-1 flex items-end justify-center">
                                                        {subBannerMediaMode !== 'NONE' &&
                                                            (subBannerMediaMode !== 'QR' || subBannerQrSrc) &&
                                                            renderSubBannerVisual('sm')}
                                                    </div>

                                                    <div className="text-right space-y-1 shrink-0">
                                                        {subBannerOrigPrice.trim() && (
                                                            <div className="text-[11px] font-bold text-sky-200 line-through tabular-nums">
                                                                Giá NY: {subBannerOrigPrice.trim()}
                                                            </div>
                                                        )}
                                                        {subBannerPrice.trim() && (
                                                            <div className="inline-block px-3.5 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 border-2 border-yellow-200 text-white text-lg font-black tabular-nums shadow-md leading-none">
                                                                {subBannerPrice.trim()}
                                                            </div>
                                                        )}
                                                        {subBannerTime.trim() && (
                                                            <div className="flex items-center justify-end gap-1 pt-0.5">
                                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-950/90 border border-yellow-300/80 text-yellow-300 text-[10px] font-black">
                                                                    <Calendar className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                                                    <span>{subBannerTime.trim()}</span>
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );

                                return (
                                    <>
                                        {flyerRows.map((row, rowIdx) => {
                                            const pairHere = canPairSubBanner && rowIdx === lastRowIdx;
                                            return (
                                                <div key={`row_${rowIdx}`} className="grid grid-cols-12 gap-3 items-stretch">
                                                    {row.items.map(({ groupName, groupItems, colSpanClass, innerGridClass }) => {
                                                        const theme = getGroupVisualTheme(groupName);
                                                        const uniformQuota = getUniformGroupQuota(groupItems);
                                                        const resolvedSpan = pairHere
                                                            ? 'col-span-12 sm:col-span-7'
                                                            : colSpanClass;
                                                        const resolvedGrid = pairHere
                                                            ? groupItems.length <= 2
                                                                ? 'grid-cols-2'
                                                                : groupItems.length === 3
                                                                ? 'grid-cols-3'
                                                                : 'grid-cols-2 sm:grid-cols-4'
                                                            : innerGridClass;
                                                        return (
                                                            <div key={groupName} className={resolvedSpan}>
                                                                <div
                                                                    className={`rounded-2xl overflow-hidden border-2 ${theme.border} shadow-md bg-[#0a4cc9]/70 flex flex-col h-full`}
                                                                >
                                                                    <div
                                                                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 flex-wrap ${theme.headerBar}`}
                                                                    >
                                                                        <span className="text-xs font-black uppercase tracking-wide flex items-center gap-1.5 min-w-0">
                                                                            <FlashSaleGroupIllustration
                                                                                groupName={groupName}
                                                                                className="w-6 h-6 shrink-0"
                                                                            />
                                                                            <span className="truncate">{groupName}</span>
                                                                            <span
                                                                                className={`text-[10px] font-black px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${theme.countPill}`}
                                                                            >
                                                                                {groupItems.length} SP
                                                                            </span>
                                                                        </span>
                                                                        {uniformQuota && (
                                                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-white border border-yellow-300/80 text-[9.5px] font-black whitespace-nowrap">
                                                                                <Calendar className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                                                                                <span>Chỉ {uniformQuota}</span>
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <div className="p-2 flex-1">
                                                                        <div className={`grid ${resolvedGrid} gap-2`}>
                                                                            {groupItems.map((it, idx) =>
                                                                                renderDealCard(it, idx, theme, true)
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        );
                                                    })}

                                                    {pairHere && (
                                                        <div className="col-span-12 sm:col-span-5">
                                                            {renderSubBannerCard(false)}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}

                                        {showSubBanner && !canPairSubBanner && renderSubBannerCard(true)}
                                    </>
                                );
                            })()
                        ) : (
                            <>
                                {groupedSections.map(([groupName, groupItems], idx) => (
                                    <div key={groupName}>
                                        {renderGroupSection(groupName, groupItems, idx === 0)}
                                    </div>
                                ))}
                                {showSubBanner && (
                                    <div className="relative rounded-2xl overflow-hidden border-2 border-yellow-300 shadow-lg p-4 bg-[#063196]">
                                        <img
                                            src="/print-assets/gvgs-sub-banner.jpg"
                                            alt=""
                                            aria-hidden="true"
                                            className="absolute inset-0 w-full h-full object-cover object-left pointer-events-none select-none"
                                        />
                                        <div
                                            aria-hidden="true"
                                            className="absolute inset-0 pointer-events-none"
                                            style={{
                                                background:
                                                    'linear-gradient(90deg, rgba(6,49,150,0.22) 0%, rgba(6,49,150,0.78) 55%, rgba(6,49,150,0.92) 100%)'
                                            }}
                                        />
                                        <div
                                            className={`relative z-10 grid grid-cols-1 items-center gap-3 ${
                                                subBannerMediaMode !== 'NONE' && (subBannerMediaMode !== 'QR' || subBannerQrSrc)
                                                    ? 'sm:grid-cols-[1fr_auto_1fr]'
                                                    : 'sm:grid-cols-[1.3fr_1fr]'
                                            }`}
                                        >
                                            <div className="space-y-1 min-w-0">
                                                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-yellow-300 text-slate-950 text-[10px] font-black uppercase">
                                                    <Zap className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                                                    <span>{subBannerBadge.trim() || 'DEAL HOT'}</span>
                                                </div>
                                                <h3 className="text-xl sm:text-2xl font-black uppercase text-yellow-300 leading-tight">
                                                    {subBannerTitle.trim() || 'DEAL HOT NỔI BẬT'}
                                                </h3>
                                                {subBannerNote.trim() && (
                                                    <p className="text-xs font-bold text-sky-100">{subBannerNote.trim()}</p>
                                                )}
                                            </div>

                                            {subBannerMediaMode !== 'NONE' &&
                                                (subBannerMediaMode !== 'QR' || subBannerQrSrc) && (
                                                    <div className="flex items-center justify-center">
                                                        {subBannerMediaMode === 'QR' && subBannerQrSrc ? (
                                                            <div className="flex flex-col items-center gap-1 shrink-0">
                                                                <div className="w-20 h-20 p-1 bg-white rounded-xl border-2 border-yellow-300 shadow-lg flex items-center justify-center">
                                                                    <img
                                                                        src={subBannerQrSrc}
                                                                        alt={`QR ${subBannerQrValue}`}
                                                                        className="w-full h-full object-contain block"
                                                                    />
                                                                </div>
                                                                <span className="px-1.5 py-0.5 rounded bg-blue-950/90 text-yellow-300 text-[8.5px] font-black uppercase whitespace-nowrap">
                                                                    Quét mã SP
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <div className="w-20 h-20 p-2 shrink-0 flex items-center justify-center rounded-2xl bg-blue-950/45 border border-sky-300/60 shadow-lg">
                                                                <FlashSaleGroupIllustration
                                                                    groupName={subBannerIconGroup}
                                                                    className="w-full h-full"
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                )}

                                            <div className="sm:text-right space-y-1 min-w-0">
                                                {subBannerOrigPrice.trim() && (
                                                    <div className="text-xs font-bold text-sky-200 line-through tabular-nums">
                                                        Giá NY: {subBannerOrigPrice.trim()}
                                                    </div>
                                                )}
                                                {subBannerPrice.trim() && (
                                                    <div className="inline-block px-4 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 border-2 border-yellow-200 text-white text-lg font-black tabular-nums leading-none">
                                                        {subBannerPrice.trim()}
                                                    </div>
                                                )}
                                                {subBannerTime.trim() && (
                                                    <div className="pt-0.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-950/90 border border-yellow-300/80 text-yellow-300 text-[10px] font-black">
                                                            <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                                                            <span>{subBannerTime.trim()}</span>
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>

                    {/* Dải 4 Cam Kết Dịch Vụ Bán Hàng (Tùy chọn ẩn/hiện, không phải watermark hệ thống) */}
                    {showTrustBar && (
                        <div className="px-3 sm:px-4 pb-3.5 pt-1">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-[#04236b] border border-sky-400/50 px-3 py-2.5">
                                <div className="flex items-center gap-2 justify-center">
                                    <BadgeCheck className="w-6 h-6 text-yellow-300 shrink-0" aria-hidden="true" />
                                    <div className="leading-tight">
                                        <div className="text-[10px] font-black uppercase text-white">Hàng chính hãng</div>
                                        <div className="text-[11px] font-black text-yellow-300">100%</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 justify-center">
                                    <Truck className="w-6 h-6 text-yellow-300 shrink-0" aria-hidden="true" />
                                    <div className="leading-tight">
                                        <div className="text-[10px] font-black uppercase text-white">Giao hàng</div>
                                        <div className="text-[10.5px] font-black text-yellow-300">MIỄN PHÍ</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 justify-center">
                                    <Wrench className="w-6 h-6 text-yellow-300 shrink-0" aria-hidden="true" />
                                    <div className="leading-tight">
                                        <div className="text-[10px] font-black uppercase text-white">Lắp đặt</div>
                                        <div className="text-[10.5px] font-black text-yellow-300">MIỄN PHÍ</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 justify-center">
                                    <ShieldCheck className="w-6 h-6 text-yellow-300 shrink-0" aria-hidden="true" />
                                    <div className="leading-tight">
                                        <div className="text-[10px] font-black uppercase text-white">Bảo hành</div>
                                        <div className="text-[10.5px] font-black text-yellow-300">CHÍNH HÃNG</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
