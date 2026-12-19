import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Eye, EyeOff, Search, Ban, CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, Layers, Trash2, Edit3 } from 'lucide-react';
import type { VoucherItem, VoucherCampaignStatusConfig } from '../types';
import { isCampaignHidden, isCampaignOrDenomEnded } from '../services/voucherService';
import { formatCurrency } from '../voucherFormatters';

export interface VoucherHideVariantTarget {
    campaign_name: string;
    denomination?: number;
    program_code?: string;
}

interface Props {
    isOpen: boolean;
    onClose: () => void;
    vouchers: VoucherItem[];
    campaignStatuses: Record<string, VoucherCampaignStatusConfig>;
    onToggleHideCampaign: (campaignName: string, currentIsHidden: boolean, denomination?: number, programCode?: string) => Promise<void>;
    onBulkHideEndedCampaigns?: (items: VoucherHideVariantTarget[]) => Promise<void>;
    onOpenDeleteCampaignModal?: () => void;
    onDeleteCampaign?: (campaignName: string) => Promise<void>;
    onOpenRenameCampaignModal?: (campaignName: string) => void;
}

export default function VoucherHideCampaignModal({
    isOpen,
    onClose,
    vouchers,
    campaignStatuses,
    onToggleHideCampaign,
    onBulkHideEndedCampaigns,
    onOpenDeleteCampaignModal,
    onDeleteCampaign,
    onOpenRenameCampaignModal
}: Props) {
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterTab, setFilterTab] = useState<'ALL' | 'ACTIVE' | 'HIDDEN' | 'EXPIRED_HAS'>('ALL');
    const [processingCampaign, setProcessingCampaign] = useState<string | null>(null);
    const [isBulkProcessing, setIsBulkProcessing] = useState<boolean>(false);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !processingCampaign && !isBulkProcessing) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, processingCampaign, isBulkProcessing, onClose]);

    const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

    // Tổng hợp thông tin của từng chương trình và các biến thể (mệnh giá / mã định danh)
    const campaignList = useMemo(() => {
        type VariantItem = {
            key: string;
            program_code?: string;
            denomination: number;
            total: number;
            available: number;
            claimed: number;
            used: number;
            expired: number;
            is_ended: boolean;
            is_hidden: boolean;
        };

        const map = new Map<string, {
            campaign_name: string;
            total: number;
            available: number;
            claimed: number;
            used: number;
            expired: number;
            is_ended: boolean;
            is_hidden: boolean;
            variantsMap: Map<string, VariantItem>;
        }>();

        vouchers.forEach(v => {
            const cName = v.campaign_name.trim();
            const pCode = (v.program_code || '').trim().toUpperCase();
            const denom = Number(v.denomination) || 0;
            const vKey = `${pCode}___${denom}`;

            if (!map.has(cName)) {
                const isEnded = isCampaignOrDenomEnded(campaignStatuses, cName);
                const isHidden = isCampaignHidden(campaignStatuses, cName);
                map.set(cName, {
                    campaign_name: cName,
                    total: 0,
                    available: 0,
                    claimed: 0,
                    used: 0,
                    expired: 0,
                    is_ended: isEnded,
                    is_hidden: isHidden,
                    variantsMap: new Map()
                });
            }

            const item = map.get(cName)!;
            if (!item.variantsMap.has(vKey)) {
                item.variantsMap.set(vKey, {
                    key: vKey,
                    program_code: pCode || undefined,
                    denomination: denom,
                    total: 0,
                    available: 0,
                    claimed: 0,
                    used: 0,
                    expired: 0,
                    is_ended: isCampaignOrDenomEnded(campaignStatuses, cName, denom, pCode || undefined),
                    is_hidden: isCampaignHidden(campaignStatuses, cName, denom, pCode || undefined)
                });
            }

            const variant = item.variantsMap.get(vKey)!;
            item.total++;
            variant.total++;

            const isExpired = Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED');
            if (isExpired) {
                item.expired++;
                variant.expired++;
            }

            if (v.status === 'AVAILABLE' && !isExpired) {
                item.available++;
                variant.available++;
            } else if (v.status === 'CLAIMED') {
                item.claimed++;
                variant.claimed++;
            } else if (v.status === 'USED') {
                item.used++;
                variant.used++;
            }
        });

        return Array.from(map.values())
            .map(item => {
                const variants = Array.from(item.variantsMap.values()).sort((a, b) => {
                    if (a.is_hidden !== b.is_hidden) return a.is_hidden ? 1 : -1;
                    if (a.expired !== b.expired) return b.expired - a.expired;
                    return a.denomination - b.denomination;
                });
                const allVariantsHidden = variants.length > 0 && variants.every(v => v.is_hidden);
                return {
                    campaign_name: item.campaign_name,
                    total: item.total,
                    available: item.available,
                    claimed: item.claimed,
                    used: item.used,
                    expired: item.expired,
                    is_ended: item.is_ended,
                    is_hidden: item.is_hidden || allVariantsHidden,
                    variants
                };
            })
            .sort((a, b) => {
                // Đưa các chương trình có mã hết hạn và chưa ẩn lên trước để tiện xử lý
                if (a.is_hidden !== b.is_hidden) return a.is_hidden ? 1 : -1;
                if (a.expired !== b.expired) return b.expired - a.expired;
                return a.campaign_name.localeCompare(b.campaign_name, 'vi');
            });
    }, [vouchers, campaignStatuses, todayStr]);

    // Các biến thể (mệnh giá / mã định danh) đang có mã hết hạn hoặc đã kết thúc nhưng CHƯA ĐƯỢC ẨN
    const unhiddenExpiredVariants = useMemo<VoucherHideVariantTarget[]>(() => {
        const list: VoucherHideVariantTarget[] = [];
        campaignList.forEach(c => {
            c.variants.forEach(v => {
                if (!v.is_hidden && (v.expired > 0 || v.is_ended)) {
                    list.push({
                        campaign_name: c.campaign_name,
                        denomination: v.denomination,
                        program_code: v.program_code
                    });
                }
            });
        });
        return list;
    }, [campaignList]);

    // Lọc danh sách hiển thị trong modal
    const filteredCampaigns = useMemo(() => {
        let list = campaignList;

        if (filterTab === 'ACTIVE') {
            list = list.filter(c => !c.is_hidden);
        } else if (filterTab === 'HIDDEN') {
            list = list.filter(c => c.is_hidden || c.variants.some(v => v.is_hidden));
        } else if (filterTab === 'EXPIRED_HAS') {
            list = list.filter(c => c.expired > 0);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            list = list.filter(c =>
                c.campaign_name.toLowerCase().includes(q) ||
                c.variants.some(v =>
                    (v.program_code && v.program_code.toLowerCase().includes(q)) ||
                    String(v.denomination).includes(q)
                )
            );
        }

        return list;
    }, [campaignList, filterTab, searchQuery]);

    if (!isOpen) return null;

    const handleToggle = async (cName: string, currentIsHidden: boolean, denom?: number, pCode?: string) => {
        const targetKey = `${cName}:::${pCode || ''}:::${denom || 0}`;
        setProcessingCampaign(targetKey);
        try {
            await onToggleHideCampaign(cName, currentIsHidden, denom, pCode);
        } finally {
            setProcessingCampaign(null);
        }
    };

    const handleBulkHide = async () => {
        if (!onBulkHideEndedCampaigns || unhiddenExpiredVariants.length === 0) return;
        const confirmMsg = `Xác nhận ẩn riêng ${unhiddenExpiredVariants.length} loại PMH (theo mệnh giá / mã định danh) đang có mã hết hạn hoặc đã kết thúc?\n\n• Các mệnh giá / mã định danh khác còn hạn trong cùng chương trình VẪN HIỂN THỊ BÌNH THƯỜNG.\n• Dữ liệu lịch sử được bảo toàn 100% trong kho và hệ thống sẽ tắt cảnh báo quá hạn cho các loại PMH này.`;
        if (!window.confirm(confirmMsg)) return;

        setIsBulkProcessing(true);
        try {
            await onBulkHideEndedCampaigns(unhiddenExpiredVariants);
        } finally {
            setIsBulkProcessing(false);
        }
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voucher-hide-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm"
            onClick={() => !processingCampaign && !isBulkProcessing && onClose()}
        >
            <div
                className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header modal */}
                <div className="bg-slate-900 p-4 sm:p-5 text-white flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                            <EyeOff className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h2 id="voucher-hide-modal-title" className="text-sm sm:text-base font-black uppercase tracking-wide text-amber-300 flex items-center gap-2 flex-wrap">
                                <span>Quản Lý Ẩn / Hiện Chương Trình PMH</span>
                                <span className="text-[10px] font-bold bg-amber-400/20 text-amber-200 px-2 py-0.5 rounded-full border border-amber-400/30">
                                    Lưu Trữ Kho
                                </span>
                            </h2>
                            <p className="text-xs text-slate-300 mt-0.5">
                                Ẩn các chương trình đã kết thúc để lưu trữ an toàn, không mất dữ liệu và tránh cảnh báo quấy rầy
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng quản lý ẩn hiện chương trình"
                        className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>

                {/* Banner gợi ý tính năng */}
                <div className="bg-blue-50/70 border-b border-blue-100 p-3 sm:px-5 flex items-start justify-between gap-3 text-xs shrink-0 flex-wrap sm:flex-nowrap">
                    <div className="flex items-start gap-2 text-blue-950 leading-relaxed">
                        <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                            <strong>Lợi ích khi chọn Ẩn Chương Trình:</strong> Vừa lưu trữ được 100% dữ liệu lịch sử voucher (không sợ mất data như khi xóa dọn kho), vừa tắt được cảnh báo hết hạn và rút gọn giao diện cấp mã của nhân viên.
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {unhiddenExpiredVariants.length > 0 && onBulkHideEndedCampaigns && (
                            <button
                                type="button"
                                onClick={handleBulkHide}
                                disabled={isBulkProcessing}
                                className="px-3 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer shadow-sm inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                                title="Ẩn riêng từng loại PMH (mệnh giá / mã định danh) đã hết hạn chỉ bằng 1 cú nhấp chuột, giữ nguyên các loại PMH còn hạn"
                            >
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                                <span>{isBulkProcessing ? 'Đang xử lý...' : `Ẩn nhanh ${unhiddenExpiredVariants.length} loại PMH hết hạn`}</span>
                            </button>
                        )}

                        {onOpenDeleteCampaignModal && (
                            <button
                                type="button"
                                onClick={() => {
                                    onClose();
                                    onOpenDeleteCampaignModal();
                                }}
                                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white font-black text-xs transition cursor-pointer shadow-sm inline-flex items-center gap-1.5 shrink-0"
                                title="Chuyển sang màn hình lựa chọn xóa vĩnh viễn các chương trình PMH đã kết thúc (hết hạn)"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Xóa CT Hết Hạn</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Thanh tìm kiếm và bộ lọc tab */}
                <div className="p-3 sm:px-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2.5 flex-wrap shrink-0">
                    <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                            id="hide-campaign-search"
                            name="hide_campaign_search"
                            type="text"
                            aria-label="Tìm tên chương trình"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm tên chương trình..."
                            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-500 focus:outline-none focus:border-blue-600 shadow-sm"
                        />
                    </div>

                    <div className="flex items-center gap-1 flex-wrap text-xs">
                        <button
                            type="button"
                            onClick={() => setFilterTab('ALL')}
                            className={`px-2.5 py-1 rounded-xl font-bold transition cursor-pointer ${
                                filterTab === 'ALL'
                                    ? 'bg-slate-900 text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Tất cả ({campaignList.length})
                        </button>

                        <button
                            type="button"
                            onClick={() => setFilterTab('ACTIVE')}
                            className={`px-2.5 py-1 rounded-xl font-bold transition cursor-pointer ${
                                filterTab === 'ACTIVE'
                                    ? 'bg-emerald-700 text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Đang hiện ({campaignList.filter(c => !c.is_hidden).length})
                        </button>

                        <button
                            type="button"
                            onClick={() => setFilterTab('HIDDEN')}
                            className={`px-2.5 py-1 rounded-xl font-bold transition cursor-pointer ${
                                filterTab === 'HIDDEN'
                                    ? 'bg-amber-400 text-slate-950 border border-amber-500 shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Đã ẩn ({campaignList.filter(c => c.is_hidden || c.variants.some(v => v.is_hidden)).length})
                        </button>

                        <button
                            type="button"
                            onClick={() => setFilterTab('EXPIRED_HAS')}
                            className={`px-2.5 py-1 rounded-xl font-bold transition cursor-pointer ${
                                filterTab === 'EXPIRED_HAS'
                                    ? 'bg-rose-600 text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                        >
                            Có mã hết hạn ({campaignList.filter(c => c.expired > 0).length})
                        </button>
                    </div>
                </div>

                {/* Danh sách chương trình */}
                <div className="overflow-y-auto p-3 sm:p-5 divide-y divide-slate-100 space-y-2 flex-1">
                    {filteredCampaigns.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 font-bold text-xs space-y-2">
                            <Layers className="w-8 h-8 mx-auto text-slate-300" />
                            <div>Không tìm thấy chương trình nào phù hợp.</div>
                        </div>
                    ) : (
                        filteredCampaigns.map(c => {
                            const isCampaignProcessing = processingCampaign === `${c.campaign_name}::::::0`;

                            return (
                                <div
                                    key={c.campaign_name}
                                    className={`p-3 rounded-2xl border transition space-y-2.5 ${
                                        c.is_hidden
                                            ? 'bg-slate-50/80 border-slate-200 opacity-85'
                                            : c.expired > 0
                                            ? 'bg-rose-50/30 border-rose-200'
                                            : 'bg-white border-slate-200'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                                        <div className="space-y-1 min-w-[200px]">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-black text-slate-900 text-xs">
                                                    {c.campaign_name}
                                                </span>
                                                {c.is_hidden && (
                                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 border border-slate-300 inline-flex items-center gap-1">
                                                        <EyeOff className="w-3 h-3 text-slate-500" />
                                                        <span>Đã Ẩn Cả CT</span>
                                                    </span>
                                                )}
                                                {c.is_ended && !c.is_hidden && (
                                                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200 inline-flex items-center gap-1">
                                                        <Ban className="w-3 h-3 text-rose-600" />
                                                        <span>Đã Kết Thúc</span>
                                                    </span>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-3 text-[11px] text-slate-600 font-mono flex-wrap">
                                                <span>Tổng: <strong>{c.total}</strong></span>
                                                <span className="text-emerald-800">Khả dụng: <strong>{c.available}</strong></span>
                                                <span className="text-blue-800">Đã cấp/dùng: <strong>{c.claimed + c.used}</strong></span>
                                                {c.expired > 0 && (
                                                    <span className="text-rose-800 font-bold bg-rose-100/70 px-1.5 py-0.5 rounded border border-rose-200">
                                                        ⚠️ Quá hạn: {c.expired} mã
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Nút hành động Ẩn / Hiện toàn chương trình & Xóa */}
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {c.is_hidden ? (
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggle(c.campaign_name, true)}
                                                    disabled={isCampaignProcessing}
                                                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                                                    title="Mở lại hiển thị cho toàn bộ chương trình này"
                                                >
                                                    <Eye className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                                                    <span>{isCampaignProcessing ? 'Đang lưu...' : 'Mở Cả CT'}</span>
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggle(c.campaign_name, false)}
                                                    disabled={isCampaignProcessing}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-amber-100 text-slate-800 hover:text-amber-900 border border-slate-300 hover:border-amber-400 text-xs font-black transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                                                    title="Ẩn toàn bộ chương trình này để lưu trữ kho"
                                                >
                                                    <EyeOff className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                                                    <span>{isCampaignProcessing ? 'Đang lưu...' : 'Ẩn Cả CT'}</span>
                                                </button>
                                            )}

                                            {onOpenRenameCampaignModal && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        onClose();
                                                        onOpenRenameCampaignModal(c.campaign_name);
                                                    }}
                                                    aria-label={`Đổi tên chương trình ${c.campaign_name}`}
                                                    className="p-1.5 rounded-xl bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 border border-slate-200 hover:border-blue-300 transition cursor-pointer shadow-sm active:scale-95"
                                                    title={`Đổi / Chỉnh sửa tên chương trình "${c.campaign_name}"`}
                                                >
                                                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                                </button>
                                            )}

                                            {onDeleteCampaign && (c.is_ended || c.expired > 0 || c.is_hidden) && (
                                                <button
                                                    type="button"
                                                    onClick={() => onDeleteCampaign(c.campaign_name)}
                                                    aria-label={`Xóa chương trình ${c.campaign_name}`}
                                                    className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-rose-200 hover:border-rose-300 transition cursor-pointer shadow-sm active:scale-95"
                                                    title={`Xóa vĩnh viễn chương trình "${c.campaign_name}" khỏi kho`}
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Danh sách chi tiết theo Mệnh giá / Mã định danh để ẩn riêng từng loại PMH */}
                                    {c.variants.length > 0 && (
                                        <div className="pl-2 sm:pl-3 border-l-2 border-slate-200 space-y-1.5">
                                            {c.variants.map((v) => {
                                                const vTargetKey = `${c.campaign_name}:::${v.program_code || ''}:::${v.denomination || 0}`;
                                                const isVariantProcessing = processingCampaign === vTargetKey;
                                                return (
                                                    <div
                                                        key={v.key}
                                                        className={`px-2.5 py-1.5 rounded-xl border flex items-center justify-between gap-2 flex-wrap ${
                                                            v.is_hidden
                                                                ? 'bg-slate-100/80 border-slate-200 text-slate-600'
                                                                : v.expired > 0
                                                                ? 'bg-rose-50/70 border-rose-200'
                                                                : 'bg-slate-50/70 border-slate-200/80'
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                                                            {v.program_code && (
                                                                <span className="font-mono font-black text-[10px] px-1.5 py-0.5 rounded bg-white text-slate-800 border border-slate-300">
                                                                    {v.program_code}
                                                                </span>
                                                            )}
                                                            <span className="font-mono font-black text-slate-900">
                                                                {formatCurrency(v.denomination)}
                                                            </span>
                                                            <span className="text-slate-500 font-mono">
                                                                (Còn: <strong className="text-emerald-700">{v.available}</strong>/{v.total})
                                                            </span>
                                                            {v.expired > 0 && (
                                                                <span className="text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-200">
                                                                    Quá hạn: {v.expired}
                                                                </span>
                                                            )}
                                                            {v.is_hidden && (
                                                                <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-1.5 py-0.5 rounded">
                                                                    Đã ẩn
                                                                </span>
                                                            )}
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() => handleToggle(c.campaign_name, v.is_hidden, v.denomination, v.program_code)}
                                                            disabled={isVariantProcessing}
                                                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black transition cursor-pointer inline-flex items-center gap-1 shrink-0 disabled:opacity-50 ${
                                                                v.is_hidden
                                                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                                                                    : 'bg-white hover:bg-amber-100 text-slate-800 hover:text-amber-900 border border-slate-300 hover:border-amber-400'
                                                            }`}
                                                            title={v.is_hidden ? 'Mở lại hiển thị cho riêng loại PMH này' : 'Ẩn riêng loại PMH này (mệnh giá / mã định danh), giữ nguyên các loại khác'}
                                                        >
                                                            {v.is_hidden ? (
                                                                <>
                                                                    <Eye className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                                                                    <span>{isVariantProcessing ? 'Đang lưu...' : 'Hiện PMH'}</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <EyeOff className="w-3 h-3 text-slate-600" aria-hidden="true" />
                                                                    <span>{isVariantProcessing ? 'Đang lưu...' : 'Ẩn PMH'}</span>
                                                                </>
                                                            )}
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Footer modal */}
                <div className="p-3 sm:px-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3 text-xs shrink-0">
                    <span className="text-slate-600 font-bold">
                        Đang hiển thị {filteredCampaigns.length}/{campaignList.length} chương trình
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-black text-xs transition cursor-pointer shadow-sm"
                    >
                        Đóng
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
