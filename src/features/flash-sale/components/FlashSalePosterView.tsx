import { useEffect, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';
import { Camera, Zap, Sparkles, Clock, Layers } from 'lucide-react';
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

function formatVnd(val: number): string {
    if (!isFinite(val) || val <= 0) return '0đ';
    return `${Math.round(val).toLocaleString('vi-VN')}đ`;
}

interface GroupTheme {
    sectionBg: string;
    headerBg: string;
    countBadge: string;
    cardBorder: string;
}

function getGroupTheme(groupName: string): GroupTheme {
    const key = groupName.trim().toLowerCase();
    if (key.includes('tivi')) {
        return {
            sectionBg: 'bg-gradient-to-br from-blue-950 via-indigo-900 to-slate-900 border-sky-400',
            headerBg: 'bg-gradient-to-r from-sky-400 via-cyan-300 to-blue-400 text-slate-950',
            countBadge: 'bg-blue-950 text-sky-200',
            cardBorder: 'border-sky-300'
        };
    }
    if (key.includes('loa')) {
        return {
            sectionBg: 'bg-gradient-to-br from-purple-950 via-fuchsia-900 to-indigo-950 border-fuchsia-400',
            headerBg: 'bg-gradient-to-r from-fuchsia-400 via-pink-300 to-purple-400 text-purple-950',
            countBadge: 'bg-purple-950 text-pink-200',
            cardBorder: 'border-fuchsia-300'
        };
    }
    if (key.includes('tủ lạnh') || key.includes('tu lanh')) {
        return {
            sectionBg: 'bg-gradient-to-br from-cyan-950 via-teal-900 to-slate-900 border-cyan-300',
            headerBg: 'bg-gradient-to-r from-cyan-300 via-teal-200 to-emerald-300 text-teal-950',
            countBadge: 'bg-teal-950 text-cyan-200',
            cardBorder: 'border-cyan-300'
        };
    }
    if (key.includes('máy giặt') || key.includes('may giat')) {
        return {
            sectionBg: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-cyan-950 border-emerald-400',
            headerBg: 'bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 text-emerald-950',
            countBadge: 'bg-emerald-950 text-emerald-200',
            cardBorder: 'border-emerald-300'
        };
    }
    if (key.includes('lọc nước') || key.includes('loc nuoc')) {
        return {
            sectionBg: 'bg-gradient-to-br from-sky-950 via-blue-900 to-cyan-950 border-sky-300',
            headerBg: 'bg-gradient-to-r from-sky-300 via-blue-200 to-cyan-300 text-sky-950',
            countBadge: 'bg-sky-950 text-sky-200',
            cardBorder: 'border-sky-300'
        };
    }
    if (key.includes('xe đạp') || key.includes('xe dap')) {
        return {
            sectionBg: 'bg-gradient-to-br from-lime-950 via-green-900 to-emerald-950 border-lime-400',
            headerBg: 'bg-gradient-to-r from-lime-400 via-green-300 to-emerald-400 text-green-950',
            countBadge: 'bg-green-950 text-lime-200',
            cardBorder: 'border-lime-300'
        };
    }
    if (key.includes('quạt') || key.includes('quat')) {
        return {
            sectionBg: 'bg-gradient-to-br from-slate-900 via-violet-950 to-slate-950 border-violet-300',
            headerBg: 'bg-gradient-to-r from-violet-300 via-indigo-200 to-sky-300 text-slate-950',
            countBadge: 'bg-violet-950 text-violet-200',
            cardBorder: 'border-violet-300'
        };
    }
    return {
        sectionBg: 'bg-gradient-to-br from-amber-950 via-orange-900 to-red-950 border-amber-400',
        headerBg: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-amber-950',
        countBadge: 'bg-orange-950 text-amber-200',
        cardBorder: 'border-amber-300'
    };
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
    const [posterTime, setPosterTime] = useState<string>(defaultTimeRange || 'NGÀY 27 - 29.11.2026 | 9H - 12H & 14H - 20H');
    const [posterSubtitle, setPosterSubtitle] = useState<string>('SỐ LƯỢNG CÓ HẠN · ĐẶT CỌC GIỮ SUẤT NGAY HÔM NAY');
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [exportProgress, setExportProgress] = useState<string>('');
    const [qrMap, setQrMap] = useState<Record<string, string>>({});
    // null = chọn tất cả nhóm; string[] = chỉ hiển thị/xuất các nhóm được chọn để giảm chiều cao ảnh
    const [posterSelectedGroups, setPosterSelectedGroups] = useState<string[] | null>(null);
    const [batchOnlyGroup, setBatchOnlyGroup] = useState<string | null>(null);

    useEffect(() => {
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
    }, [items]);

    // Gom nhóm theo đúng thứ tự chuẩn & giữ nguyên sắp xếp Giá NY tăng dần
    const allGroupedSections = (() => {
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
    })();

    const groupedSections = allGroupedSections.filter(([g]) => {
        if (batchOnlyGroup) return g === batchOnlyGroup;
        return posterSelectedGroups === null || posterSelectedGroups.includes(g);
    });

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
        const scale = calculate8KScale(el, 880);
        return html2canvas(el, {
            scale,
            useCORS: true,
            backgroundColor: '#7f1d1d',
            logging: false,
            onclone: clonedDoc => {
                clonedDoc.documentElement.style.height = 'auto';
                clonedDoc.body.style.height = 'auto';
                const target = clonedDoc.querySelector('[data-gvgs-poster="true"]') as HTMLElement | null;
                if (target) {
                    target.style.width = '880px';
                    target.style.maxWidth = '880px';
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
                // Chờ React render xong nhóm đơn lẻ trước khi chụp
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

    return (
        <div className="space-y-3">
            {/* Thanh tùy chỉnh nhanh Poster (Chỉ chỉnh Tiêu đề & Thời gian mỗi kỳ) */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-500" aria-hidden="true" />
                        <span>Tùy chỉnh nhanh Poster Quảng Cáo (Mỗi kỳ chỉ cần sửa thời gian)</span>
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
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-amber-500 hover:from-rose-700 hover:to-amber-600 disabled:opacity-50 text-white text-xs font-black shadow-sm cursor-pointer transition"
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                        type="text"
                        value={posterTitle}
                        onChange={e => setPosterTitle(e.target.value)}
                        placeholder="Tiêu đề Poster (VD: GIỜ VÀNG GIÁ SỐC)"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <input
                        type="text"
                        value={posterTime}
                        onChange={e => setPosterTime(e.target.value)}
                        placeholder="Thời gian áp dụng (VD: 27-29.11.2026)"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <input
                        type="text"
                        value={posterSubtitle}
                        onChange={e => setPosterSubtitle(e.target.value)}
                        placeholder="Ghi chú nổi bật dưới thời gian"
                        className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-rose-500"
                    />
                </div>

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
                                    ? 'bg-rose-600 text-white border-rose-600'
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
                                            ? 'bg-amber-100 text-amber-950 border-amber-400'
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

            {/* Vùng Poster Quảng Cáo (Rộng chuẩn 880px khi xuất ảnh dọc Smartphone) */}
            <div className="overflow-x-auto pb-2">
                <div
                    ref={posterRef}
                    data-gvgs-poster="true"
                    className="mx-auto w-full max-w-[880px] rounded-3xl overflow-hidden shadow-2xl bg-gradient-to-b from-red-900 via-rose-800 to-red-950 border-4 border-amber-400/80 text-white"
                >
                    {/* Banner Header Poster */}
                    <div className="relative px-4 sm:px-8 py-6 text-center bg-gradient-to-br from-red-700 via-rose-600 to-amber-500 border-b-2 border-amber-300">
                        <div className="mb-2 flex justify-center">
                            <div
                                style={{ backgroundColor: '#fde047', color: '#7f1d1d' }}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider leading-normal"
                            >
                                <Zap className="w-3.5 h-3.5 fill-current shrink-0" style={{ color: '#7f1d1d' }} aria-hidden="true" />
                                <span style={{ color: '#7f1d1d' }}>CHƯƠNG TRÌNH KHUYẾN MÃI ĐẶC BIỆT</span>
                            </div>
                        </div>

                        <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                            {posterTitle || 'GIỜ VÀNG GIÁ SỐC'}
                        </h2>

                        <div className="mt-3 flex justify-center">
                            <div
                                style={{ backgroundColor: '#0f172a', color: '#fde047' }}
                                className="inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-2xl border-2 border-yellow-300 text-xs sm:text-sm font-black leading-normal"
                            >
                                <Clock className="w-4 h-4 shrink-0" style={{ color: '#fde047' }} aria-hidden="true" />
                                <span style={{ color: '#fde047' }}>
                                    {posterTime.trim() || 'NGÀY 27 - 29.11.2026 | 9H - 12H & 14H - 20H'}
                                </span>
                            </div>
                        </div>

                        {posterSubtitle && (
                            <p className="mt-2 text-[11px] sm:text-xs font-bold text-amber-100 tracking-wide">
                                {posterSubtitle}
                            </p>
                        )}
                    </div>

                    {/* Thân Poster: Danh sách Deal theo Nhóm hàng */}
                    <div className="p-3 sm:p-6 space-y-5">
                        {groupedSections.length === 0 ? (
                            <div className="py-12 text-center text-amber-200 font-bold text-sm">
                                Chưa có sản phẩm để hiển thị trên Poster.
                            </div>
                        ) : (
                            groupedSections.map(([groupName, groupItems]) => {
                                const theme = getGroupTheme(groupName);
                                return (
                                <div
                                    key={groupName}
                                    className={`rounded-2xl p-2.5 sm:p-3.5 border-2 space-y-2.5 shadow-lg ${theme.sectionBg}`}
                                >
                                    {/* Tiêu đề Nhóm hàng */}
                                    <div className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl shadow-sm ${theme.headerBg}`}>
                                        <span className="text-xs sm:text-sm font-black uppercase tracking-wider flex items-center gap-2">
                                            <FlashSaleGroupIllustration groupName={groupName} className="w-8 h-8 shrink-0" />
                                            <span>{groupName}</span>
                                        </span>
                                        <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full tabular-nums ${theme.countBadge}`}>
                                            {groupItems.length} mẫu sốc
                                        </span>
                                    </div>

                                    {/* Lưới Deal sản phẩm (2 cột trên Poster) */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {groupItems.map((it, idx) => {
                                            const qrSrc = it.product_code ? qrMap[it.product_code.trim()] : undefined;
                                            return (
                                            <div
                                                key={`${it.id}_${idx}`}
                                                className={`bg-white text-slate-900 rounded-2xl p-3 border-2 shadow-md flex items-center justify-between gap-2.5 ${theme.cardBorder}`}
                                            >
                                                <div className="min-w-0 flex-1 space-y-1">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        <span className="text-[10px] font-mono font-bold text-slate-500">
                                                            Mã: {it.product_code}
                                                        </span>
                                                        {it.daily_quota && (
                                                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[9.5px] font-black whitespace-nowrap">
                                                                {/không giới hạn/i.test(it.daily_quota) ? it.daily_quota : `${it.daily_quota}/ngày`}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="text-xs sm:text-sm font-black text-slate-900 leading-snug line-clamp-2">
                                                        {it.product_name}
                                                    </div>
                                                    <div className="flex items-baseline gap-2 flex-wrap pt-0.5">
                                                        <span className="text-base sm:text-lg font-black text-rose-600 tabular-nums">
                                                            {formatVnd(it.sale_price)}
                                                        </span>
                                                        <span className="text-[11px] font-bold text-slate-400 line-through tabular-nums">
                                                            {formatVnd(it.original_price)}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="shrink-0 flex items-center gap-1.5">
                                                    <div className="flex flex-col items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-sm border border-amber-300">
                                                        <span className="text-[8.5px] font-bold uppercase opacity-90">GIẢM</span>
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
                                        })}
                                    </div>
                                </div>
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
