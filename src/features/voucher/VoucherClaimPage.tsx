import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
    Ticket,
    Sparkles,
    ShoppingBag,
    CheckCircle2,
    AlertCircle,
    ArrowUp,
    RefreshCw,
    History,
    ChevronDown,
    RotateCcw,
    X,
    Cloud,
    Store,
    Search,
    Check,
    Repeat
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { formatDate } from '../../core/lib/formatters';
import type { VoucherItem, VoucherCampaignSummary, VoucherCampaignStatusConfig } from './types';
import {
    fetchStoreVouchers,
    claimVoucher,
    resetClaimedVoucher,
    getCampaignSummaries,
    fetchVoucherCampaignStatuses,
    isCampaignHidden,
    cleanupLegacyLocalStorageVouchers
} from './services/voucherService';
import VoucherCard from './components/VoucherCard';
import { getDiscountHotStyle, formatVoucherDiscount, parseConditionLines } from './voucherFormatters';

interface VariantOptionItem {
    campaignName: string;
    isCampaignEnded: boolean;
    programCode: string;
    denomination: number;
    discountPercent?: number;
    available: number;
    isEnded: boolean;
    description?: string;
    isReusable?: boolean;
    earliestExpiry?: string | null;
    latestExpiry?: string | null;
}

export default function VoucherClaimPage() {
    const { currentUser } = useAuth();
    const formTopRef = useRef<HTMLDivElement>(null);

    const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [activeTab, setActiveTab] = useState<'claim' | 'history'>('claim');
    const [campaignFilter, setCampaignFilter] = useState<string>('ALL');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const [selectedCampaign, setSelectedCampaign] = useState<string>('');
    const [selectedProgramCode, setSelectedProgramCode] = useState<string>('');
    const [selectedDenomination, setSelectedDenomination] = useState<number>(0);
    const [orderId, setOrderId] = useState<string>('');
    const [termsAgreed, setTermsAgreed] = useState<boolean>(true);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string>('');
    const [justClaimedVoucher, setJustClaimedVoucher] = useState<VoucherItem | null>(null);
    const [toastMessage, setToastMessage] = useState<string>('');
    const [visibleHistoryCount, setVisibleHistoryCount] = useState<number>(5);
    const [voucherToReturn, setVoucherToReturn] = useState<VoucherItem | null>(null);
    const [isReturning, setIsReturning] = useState<boolean>(false);
    const [campaignStatuses, setCampaignStatuses] = useState<Record<string, VoucherCampaignStatusConfig>>({});
    const toastTimerRef = useRef<number | null>(null);
    const returnCloseBtnRef = useRef<HTMLButtonElement | null>(null);

    const userStoreName = currentUser.store_name || 'Toàn Cụm ST';
    const accessibleStores = useMemo(() => {
        if (currentUser.accessible_stores && currentUser.accessible_stores.length > 0) {
            return currentUser.accessible_stores;
        }
        return currentUser.store_name ? [currentUser.store_name] : [];
    }, [currentUser]);

    const loadData = async () => {
        cleanupLegacyLocalStorageVouchers();
        setLoading(true);
        try {
            const [list, statuses] = await Promise.all([
                fetchStoreVouchers(
                    userStoreName,
                    accessibleStores,
                    currentUser.full_name || currentUser.employee_id,
                    false
                ),
                fetchVoucherCampaignStatuses()
            ]);
            setVouchers(list);
            if (statuses) setCampaignStatuses(statuses);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [userStoreName, accessibleStores]);

    // Tóm tắt các chương trình và tồn kho (ẩn các chương trình đã kết thúc/lưu trữ/đã ẩn)
    const campaignSummaries = useMemo<VoucherCampaignSummary[]>(() => {
        const list = getCampaignSummaries(
            vouchers,
            userStoreName,
            accessibleStores,
            currentUser.full_name || currentUser.employee_id,
            false,
            campaignStatuses
        );
        return list
            .filter(c => {
                if (c.is_hidden || isCampaignHidden(campaignStatuses, c.campaign_name)) {
                    return false;
                }
                if (c.is_ended && c.total_available === 0) {
                    return false;
                }
                return true;
            })
            .map(c => {
                const visibleDenominations = c.denominations.filter(d => {
                    if (d.is_hidden || isCampaignHidden(campaignStatuses, c.campaign_name, d.denomination, d.program_code)) {
                        return false;
                    }
                    if (d.is_auto_ended && d.available === 0) {
                        return false;
                    }
                    return true;
                });
                return {
                    ...c,
                    denominations: visibleDenominations,
                    total_available: visibleDenominations.reduce((sum, d) => sum + d.available, 0)
                };
            })
            .filter(c => c.denominations.length > 0);
    }, [vouchers, userStoreName, accessibleStores, currentUser, campaignStatuses]);

    // Bản đồ hạn dùng (sớm nhất / muộn nhất) theo từng biến thể từ danh sách mã khả dụng
    const variantExpiryMap = useMemo(() => {
        const map = new Map<string, { earliest: string | null; latest: string | null }>();
        const addExpiry = (key: string, exp: string) => {
            const cur = map.get(key) || { earliest: null, latest: null };
            if (!cur.earliest || exp < cur.earliest) cur.earliest = exp;
            if (!cur.latest || exp > cur.latest) cur.latest = exp;
            map.set(key, cur);
        };

        vouchers.forEach(v => {
            if (v.status !== 'AVAILABLE' || !v.expires_at) return;
            const key = `${v.campaign_name}___${v.program_code || ''}___${v.denomination}`;
            addExpiry(key, v.expires_at);
        });

        vouchers.forEach(v => {
            if (!v.expires_at) return;
            const key = `${v.campaign_name}___${v.program_code || ''}___${v.denomination}`;
            if (!map.has(key)) {
                addExpiry(key, v.expires_at);
            }
        });

        return map;
    }, [vouchers]);

    // Danh sách phẳng tất cả biến thể PMH để tìm nhanh & hiển thị dạng thẻ ngang 1 cột
    const allVariants = useMemo<VariantOptionItem[]>(() => {
        const items: VariantOptionItem[] = [];
        campaignSummaries.forEach(c => {
            c.denominations.forEach(d => {
                const expKey = `${c.campaign_name}___${d.program_code || ''}___${d.denomination}`;
                const expInfo = variantExpiryMap.get(expKey);
                items.push({
                    campaignName: c.campaign_name,
                    isCampaignEnded: Boolean(c.is_ended),
                    programCode: d.program_code || '',
                    denomination: d.denomination,
                    discountPercent: d.discount_percent,
                    available: d.available,
                    isEnded: Boolean(d.is_ended || c.is_ended),
                    description: d.description,
                    isReusable: Boolean(d.is_reusable),
                    earliestExpiry: expInfo?.earliest || null,
                    latestExpiry: expInfo?.latest || null
                });
            });
        });
        return items;
    }, [campaignSummaries, variantExpiryMap]);

    // Danh sách biến thể sau khi lọc theo chip chương trình và ô tìm kiếm nhanh
    const filteredVariants = useMemo<VariantOptionItem[]>(() => {
        let list = allVariants;
        if (campaignFilter !== 'ALL') {
            list = list.filter(item => item.campaignName === campaignFilter);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            const qCompact = q.replace(/[.,\sđk]/g, '');
            list = list.filter(item => {
                const denomStr = String(item.denomination);
                const denomK = `${Math.round(item.denomination / 1000)}k`;
                return (
                    item.programCode.toLowerCase().includes(q) ||
                    item.campaignName.toLowerCase().includes(q) ||
                    (item.discountPercent && (`${item.discountPercent}%`.includes(q) || `giảm ${item.discountPercent}%`.includes(q))) ||
                    (item.description && item.description.toLowerCase().includes(q)) ||
                    denomStr.includes(qCompact) ||
                    denomK.includes(q)
                );
            });
        }
        return [...list].sort((a, b) => {
            const aAvail = a.available > 0 && !a.isEnded ? 1 : 0;
            const bAvail = b.available > 0 && !b.isEnded ? 1 : 0;
            if (bAvail !== aAvail) return bAvail - aAvail;
            return a.denomination - b.denomination;
        });
    }, [allVariants, campaignFilter, searchQuery]);

    // Tự động chọn biến thể khả dụng đầu tiên nếu chưa có lựa chọn hợp lệ
    useEffect(() => {
        if (allVariants.length === 0) {
            if (selectedCampaign || selectedDenomination) {
                setSelectedCampaign('');
                setSelectedProgramCode('');
                setSelectedDenomination(0);
            }
            return;
        }
        const stillValid = allVariants.some(
            v =>
                v.campaignName === selectedCampaign &&
                v.programCode === selectedProgramCode &&
                v.denomination === selectedDenomination &&
                v.available > 0 &&
                !v.isEnded
        );
        if (!stillValid) {
            const pool = filteredVariants.length > 0 ? filteredVariants : allVariants;
            const firstAvailable = pool.find(v => v.available > 0 && !v.isEnded);
            if (firstAvailable) {
                setSelectedCampaign(firstAvailable.campaignName);
                setSelectedProgramCode(firstAvailable.programCode);
                setSelectedDenomination(firstAvailable.denomination);
            } else {
                setSelectedCampaign('');
                setSelectedProgramCode('');
                setSelectedDenomination(0);
            }
        }
    }, [allVariants, filteredVariants, selectedCampaign, selectedProgramCode, selectedDenomination]);

    const handleSelectCampaignChip = (cName: string) => {
        setCampaignFilter(cName);
        setErrorMsg('');
        if (cName !== 'ALL') {
            const firstAvail = allVariants.find(v => v.campaignName === cName && v.available > 0 && !v.isEnded);
            if (firstAvail) {
                setSelectedCampaign(firstAvail.campaignName);
                setSelectedProgramCode(firstAvail.programCode);
                setSelectedDenomination(firstAvail.denomination);
            }
        }
    };

    const handleSelectVariant = (item: VariantOptionItem) => {
        if (item.available <= 0 || item.isEnded) return;
        setSelectedCampaign(item.campaignName);
        setSelectedProgramCode(item.programCode);
        setSelectedDenomination(item.denomination);
        setErrorMsg('');
    };

    const showToast = (msg: string) => {
        setToastMessage(msg);
        if (toastTimerRef.current) {
            window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3000);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) {
                window.clearTimeout(toastTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!voucherToReturn) return;
        returnCloseBtnRef.current?.focus();
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isReturning) {
                setVoucherToReturn(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [voucherToReturn, isReturning]);

    const selectedVariant = useMemo(
        () =>
            allVariants.find(
                v =>
                    v.campaignName === selectedCampaign &&
                    v.programCode === selectedProgramCode &&
                    v.denomination === selectedDenomination
            ) || null,
        [allVariants, selectedCampaign, selectedProgramCode, selectedDenomination]
    );
    const isSelectedReusable = Boolean(selectedVariant?.isReusable);

    // Thao tác Cấp Mã
    const handleClaim = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        if (!selectedVariant) {
            setErrorMsg('Vui lòng chọn loại PMH cần cấp!');
            return;
        }
        if (!isSelectedReusable && !orderId.trim()) {
            setErrorMsg('Vui lòng nhập Mã đơn hàng / Số hóa đơn để gắn với voucher!');
            return;
        }
        if (!termsAgreed) {
            setErrorMsg('Bạn cần xác nhận cam kết sử dụng mã trước khi lấy!');
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await claimVoucher({
                store_name: userStoreName,
                accessible_stores: accessibleStores,
                campaign_name: selectedCampaign,
                program_code: selectedProgramCode || undefined,
                denomination: selectedDenomination,
                order_id: orderId.trim() ? orderId.trim().toUpperCase() : undefined,
                employee_id: currentUser.employee_id || currentUser.id || 'NV',
                employee_name: currentUser.full_name || 'Nhân Viên'
            });

            if (!res.success || !res.voucher) {
                setErrorMsg(res.error || 'Không thể cấp mã lúc này.');
                return;
            }

            setJustClaimedVoucher(res.voucher);
            setOrderId('');
            showToast(isSelectedReusable ? '🎉 Đã lấy mã lặp lại thành công!' : '🎉 Đã cấp mã voucher thành công!');
            await loadData();
            formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch (e: any) {
            setErrorMsg(e.message || 'Lỗi hệ thống');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleRequestNewVoucher = () => {
        setJustClaimedVoucher(null);
        setErrorMsg('');
        formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const handleConfirmReturn = async () => {
        if (!voucherToReturn) return;
        setIsReturning(true);
        try {
            const res = await resetClaimedVoucher(
                voucherToReturn.code,
                currentUser.full_name || currentUser.employee_id || 'Nhân viên',
                userStoreName,
                accessibleStores
            );
            if (res.success) {
                if (justClaimedVoucher?.id === voucherToReturn.id || justClaimedVoucher?.code === voucherToReturn.code) {
                    setJustClaimedVoucher(null);
                }
                showToast(`✅ Đã trả lại mã "${voucherToReturn.code}" về kho thành công!`);
                setVoucherToReturn(null);
                await loadData();
            } else {
                showToast(`❌ Không thể trả lại mã: ${res.error}`);
            }
        } catch (e: any) {
            showToast(`❌ Lỗi hệ thống: ${e.message || String(e)}`);
        } finally {
            setIsReturning(false);
        }
    };

    // Toàn bộ lịch sử mã mà cá nhân user này đã nhận
    const myClaimedVouchers = useMemo(() => {
        const empId = (currentUser.employee_id || currentUser.id || '').trim();
        if (!empId) return [];
        return vouchers
            .filter(v => (v.claimed_by_id || '').trim() === empId)
            .sort((a, b) => new Date(b.claimed_at || 0).getTime() - new Date(a.claimed_at || 0).getTime());
    }, [vouchers, currentUser]);

    const displayedHistoryVouchers = useMemo(() => {
        return myClaimedVouchers.slice(0, visibleHistoryCount);
    }, [myClaimedVouchers, visibleHistoryCount]);

    const remainingHistoryCount = myClaimedVouchers.length - visibleHistoryCount;
    const totalAvailableAll = useMemo(() => allVariants.reduce((sum, v) => sum + (v.isEnded ? 0 : v.available), 0), [allVariants]);

    return (
        <div ref={formTopRef} className="space-y-3 pb-24 max-w-lg mx-auto">
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 border border-slate-700"
                >
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* 1. HERO BANNER DI ĐỘNG */}
            <div className="bg-blue-700 text-white rounded-2xl p-3.5 sm:p-4 border-2 border-blue-800 shadow-md">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black shrink-0 shadow-sm">
                            <Ticket className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-lg font-black text-white uppercase tracking-tight">
                                CẤP MÃ PHIẾU MUA HÀNG
                            </h1>
                            <div className="text-[11px] text-blue-100 font-semibold flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span className="inline-flex items-center gap-1 min-w-0">
                                    <Store className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{userStoreName}</span>
                                </span>
                                {accessibleStores.length > 1 && (
                                    <span className="bg-blue-800/90 text-amber-200 px-2 py-0.5 rounded-full text-[10px] font-bold border border-blue-500/60 tabular-nums">
                                        Cụm {accessibleStores.length} ST
                                    </span>
                                )}
                                <span className="bg-emerald-500 text-white px-2 py-0.5 rounded-full text-[10px] font-black flex items-center gap-1 shadow-xs">
                                    <Cloud className="w-3 h-3 text-white" aria-hidden="true" />
                                    <span>Cloud Realtime</span>
                                </span>
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        aria-label="Tải lại kho mã"
                        onClick={loadData}
                        disabled={loading}
                        className="p-2.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 text-white border border-blue-400/60 transition cursor-pointer shrink-0 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        title="Tải lại kho mã"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* 2. THANH CHUYỂN TAB GỌN (CẤP MÃ NHANH | LỊCH SỬ) */}
            <div className="grid grid-cols-2 gap-1.5 bg-blue-100/80 p-1 rounded-2xl border border-blue-200">
                <button
                    type="button"
                    onClick={() => setActiveTab('claim')}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        activeTab === 'claim'
                            ? 'bg-blue-700 text-white shadow-sm'
                            : 'text-blue-900 hover:bg-white/60'
                    }`}
                >
                    <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cấp Mã Nhanh</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className={`py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        activeTab === 'history'
                            ? 'bg-blue-700 text-white shadow-sm'
                            : 'text-blue-900 hover:bg-white/60'
                    }`}
                >
                    <History className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lịch Sử ({myClaimedVouchers.length})</span>
                </button>
            </div>

            {activeTab === 'claim' ? (
                <>
                    {/* KẾT QUẢ VỪA CẤP THÀNH CÔNG */}
                    {justClaimedVoucher && (
                        <div className="bg-emerald-100/85 border-2 border-emerald-500 rounded-3xl p-4 shadow-md space-y-3">
                            <div className="flex items-center justify-between text-emerald-950">
                                <div className="flex items-center gap-2 font-black text-sm">
                                    <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                                    <span>CẤP MÃ THÀNH CÔNG!</span>
                                </div>
                                <span className="text-[11px] font-black bg-emerald-600 text-white px-2.5 py-0.5 rounded-full">
                                    Sẵn Sàng Dùng
                                </span>
                            </div>

                            <VoucherCard
                                voucher={justClaimedVoucher}
                                onCopySuccess={() => showToast('📋 Đã copy mã vào bộ nhớ tạm!')}
                                onReturn={(v) => setVoucherToReturn(v)}
                                isReturning={isReturning && voucherToReturn?.id === justClaimedVoucher.id}
                            />

                            <button
                                type="button"
                                onClick={handleRequestNewVoucher}
                                className="w-full py-2.5 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-black text-xs transition cursor-pointer shadow-sm flex items-center justify-center gap-2 border border-blue-800"
                            >
                                <ArrowUp className="w-4 h-4 text-amber-300" aria-hidden="true" />
                                <span>LẤY MÃ MỚI CHO ĐƠN TIẾP THEO</span>
                            </button>
                        </div>
                    )}

                    {/* TÌM NHANH + CHIP CHƯƠNG TRÌNH CUỘN NGANG */}
                    <div className="bg-white rounded-3xl p-3.5 sm:p-4 border-2 border-blue-200 shadow-sm space-y-3">
                        {/* Ô tìm kiếm nhanh */}
                        <div className="relative">
                            <Search className="w-4 h-4 text-blue-600 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Tìm nhanh mã định danh, hãng, mệnh giá (VD: OPPO100, 100k)..."
                                aria-label="Tìm nhanh PMH"
                                className="w-full pl-9 pr-8 py-2 bg-blue-50/50 border border-blue-200 rounded-xl text-xs font-bold text-slate-900 placeholder-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-200 cursor-pointer"
                                >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        {/* Chip Chương Trình cuộn ngang */}
                        {campaignSummaries.length > 0 && (
                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                                <button
                                    type="button"
                                    onClick={() => handleSelectCampaignChip('ALL')}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-black shrink-0 transition cursor-pointer border ${
                                        campaignFilter === 'ALL'
                                            ? 'bg-blue-700 text-white border-blue-800 shadow-xs'
                                            : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-blue-50'
                                    }`}
                                >
                                    Tất cả ({allVariants.length})
                                </button>
                                {campaignSummaries.map(c => {
                                    const active = campaignFilter === c.campaign_name;
                                    const hasStock = c.total_available > 0 && !c.is_ended;
                                    return (
                                        <button
                                            key={c.campaign_name}
                                            type="button"
                                            onClick={() => handleSelectCampaignChip(c.campaign_name)}
                                            className={`px-3 py-1.5 rounded-full text-[11px] font-black shrink-0 transition cursor-pointer border flex items-center gap-1.5 ${
                                                active
                                                    ? 'bg-blue-700 text-white border-blue-800 shadow-xs'
                                                    : hasStock
                                                    ? 'bg-blue-50/60 text-blue-950 border-blue-200 hover:bg-blue-100'
                                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                                            }`}
                                        >
                                            <span
                                                className={`w-2 h-2 rounded-full shrink-0 ${
                                                    c.is_ended ? 'bg-slate-400' : hasStock ? 'bg-emerald-400' : 'bg-rose-500'
                                                }`}
                                                aria-hidden="true"
                                            />
                                            <span className="max-w-[140px] truncate">{c.campaign_name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        {/* DANH SÁCH THẺ NGANG 1 CỘT (LIST-CARD) */}
                        <div role="radiogroup" aria-label="Danh sách loại PMH khả dụng" className="space-y-2">
                            {loading ? (
                                <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-center text-slate-600 font-bold text-xs flex items-center justify-center gap-2">
                                    <RefreshCw className="w-4 h-4 animate-spin text-blue-700" aria-hidden="true" />
                                    <span>Đang đồng bộ kho mã từ hệ thống...</span>
                                </div>
                            ) : filteredVariants.length === 0 ? (
                                <div className="p-5 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
                                    <div className="text-slate-600 font-bold text-xs">
                                        {searchQuery
                                            ? `Không tìm thấy PMH nào khớp với "${searchQuery}".`
                                            : 'Chưa có PMH nào khả dụng cho ST này.'}
                                    </div>
                                    {searchQuery ? (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchQuery('');
                                                setCampaignFilter('ALL');
                                            }}
                                            className="px-3 py-1.5 bg-blue-700 text-white rounded-xl text-[11px] font-black cursor-pointer"
                                        >
                                            Xóa bộ lọc
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={loadData}
                                            className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                            <span>Tải lại kho mã</span>
                                        </button>
                                    )}
                                </div>
                            ) : (
                                filteredVariants.map(item => {
                                    const isSelected =
                                        selectedCampaign === item.campaignName &&
                                        selectedProgramCode === item.programCode &&
                                        selectedDenomination === item.denomination;
                                    const isAvailable = item.available > 0 && !item.isEnded;
                                    const hot = getDiscountHotStyle(item.denomination, item.discountPercent);
                                    const condLines = item.description ? parseConditionLines(item.description) : [];

                                    return (
                                        <button
                                            key={`${item.campaignName}___${item.programCode}___${item.denomination}___${item.discountPercent || 0}`}
                                            type="button"
                                            role="radio"
                                            aria-checked={isSelected}
                                            disabled={!isAvailable}
                                            onClick={() => handleSelectVariant(item)}
                                            className={`w-full p-3 rounded-2xl border-2 text-left transition cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                                                isSelected
                                                    ? `${hot.activeClass} shadow-sm`
                                                    : isAvailable
                                                    ? `${hot.bgClass} ${hot.borderClass} hover:border-blue-500`
                                                    : 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed opacity-75'
                                            }`}
                                        >
                                            {/* Trái: Mã định danh, Chương trình, Điều kiện đầy đủ, Tồn kho */}
                                            <div className="min-w-0 flex-1 space-y-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    {item.programCode && (
                                                        <span className={`font-mono text-[10.5px] font-black px-2 py-0.5 rounded-md border ${
                                                            isSelected
                                                                ? 'bg-amber-300 text-slate-950 border-amber-400'
                                                                : 'bg-white text-blue-900 border-blue-300'
                                                        }`}>
                                                            {item.programCode}
                                                        </span>
                                                    )}
                                                    <span className={`text-[10.5px] font-bold truncate max-w-[160px] ${
                                                        isSelected ? 'text-white/95' : 'text-slate-700'
                                                    }`}>
                                                        {item.campaignName}
                                                    </span>
                                                    <span className={`text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded border ${
                                                        isSelected ? 'bg-white/20 text-white border-white/35' : hot.badgeClass
                                                    }`}>
                                                        {hot.label}
                                                    </span>
                                                    {item.isReusable && (
                                                        <span className={`text-[9.5px] font-black px-1.5 py-0.5 rounded border inline-flex items-center gap-0.5 ${
                                                            isSelected
                                                                ? 'bg-amber-300 text-slate-950 border-amber-400'
                                                                : 'bg-blue-100 text-blue-900 border-blue-300'
                                                        }`}>
                                                            <Repeat className="w-2.5 h-2.5" aria-hidden="true" />
                                                            <span>Mã lặp</span>
                                                        </span>
                                                    )}
                                                </div>

                                                {condLines.length > 0 && (
                                                    <div className={`text-[11px] leading-snug space-y-0.5 ${
                                                        isSelected ? 'text-white/95' : 'text-slate-800'
                                                    }`}>
                                                        {condLines.map((line, idx) => (
                                                            <div key={idx} className="flex items-start gap-1 font-medium">
                                                                <span className="shrink-0" aria-hidden="true">•</span>
                                                                <span>{line}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                <div className={`text-[10.5px] font-black tabular-nums ${
                                                    isSelected
                                                        ? 'text-amber-200'
                                                        : item.isEnded
                                                        ? 'text-slate-600'
                                                        : isAvailable
                                                        ? 'text-emerald-800'
                                                        : 'text-rose-700'
                                                }`}>
                                                    {item.isEnded
                                                        ? '⛔ Đã kết thúc'
                                                        : item.isReusable && isAvailable
                                                        ? '🔁 Dùng lặp suốt CT • Không bắt buộc mã đơn'
                                                        : isAvailable
                                                        ? '🟢 Còn mã'
                                                        : '🔴 Tạm hết • Liên hệ QL/TC nạp thêm'}
                                                    {item.earliestExpiry && (
                                                        <span className={isSelected ? 'text-white/95' : 'text-slate-700'}>
                                                            {' • '}HSD:{' '}
                                                            {item.latestExpiry && item.latestExpiry !== item.earliestExpiry
                                                                ? `${formatDate(item.earliestExpiry)} – ${formatDate(item.latestExpiry)}`
                                                                : formatDate(item.earliestExpiry)}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Phải: Mệnh giá + Checkmark */}
                                            <div className="shrink-0 text-right flex flex-col items-end gap-1">
                                                <div className={`font-mono tabular-nums font-black text-base sm:text-lg ${
                                                    isSelected ? 'text-white' : hot.textClass
                                                }`}>
                                                    {formatVoucherDiscount(item.denomination, item.discountPercent)}
                                                </div>
                                                {isSelected && (
                                                    <span className="inline-flex items-center gap-1 text-[10px] font-black bg-white text-slate-950 px-2 py-0.5 rounded-full">
                                                        <Check className="w-3 h-3 stroke-[3] text-emerald-700" aria-hidden="true" />
                                                        <span>Đang chọn</span>
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* THANH CẤP MÃ GHIM ĐÁY (STICKY BOTTOM ACTION BAR) */}
                    <form
                        onSubmit={handleClaim}
                        className="sticky bottom-2 z-30 bg-white rounded-2xl p-3 border-2 border-blue-600 shadow-xl space-y-2"
                    >
                        {errorMsg && (
                            <div role="alert" className="p-2 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-1.5 text-[11px] font-bold">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>{errorMsg}</span>
                            </div>
                        )}

                        <div className="flex items-center justify-between gap-2 text-[11px]">
                            <div className="font-bold text-slate-700 truncate">
                                {selectedVariant ? (
                                    <span>
                                        Đang chọn:{' '}
                                        {selectedProgramCode && (
                                            <strong className="font-mono text-blue-800 mr-1">{selectedProgramCode}</strong>
                                        )}
                                        <strong className="text-orange-700 font-mono tabular-nums">
                                            {formatVoucherDiscount(selectedVariant.denomination, selectedVariant.discountPercent)}
                                        </strong>
                                    </span>
                                ) : (
                                    <span className="text-rose-700">Chưa có PMH khả dụng được chọn</span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-stretch gap-2">
                            <div className="relative flex-1 min-w-0">
                                <ShoppingBag className="w-4 h-4 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                                <input
                                    id="voucher-order-id"
                                    name="orderId"
                                    type="text"
                                    value={orderId}
                                    onChange={(e) => setOrderId(e.target.value)}
                                    placeholder={isSelectedReusable ? 'Mã đơn hàng (không bắt buộc)' : 'Mã đơn hàng (00123SO...)'}
                                    aria-label={isSelectedReusable ? 'Mã đơn hàng (không bắt buộc)' : 'Mã đơn hàng'}
                                    className="w-full h-full pl-8 pr-2.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-mono text-xs sm:text-sm font-bold text-slate-900 placeholder-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600 uppercase"
                                    required={!isSelectedReusable}
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={isSubmitting || !termsAgreed || !selectedVariant}
                                className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 active:scale-[0.98] text-white font-black text-xs sm:text-sm uppercase tracking-wide transition cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 shrink-0"
                            >
                                <Ticket className="w-4 h-4 text-white" aria-hidden="true" />
                                <span>{isSubmitting ? 'ĐANG LẤY...' : isSelectedReusable ? 'LẤY MÃ' : 'CẤP MÃ'}</span>
                            </button>
                        </div>

                        <label htmlFor="voucher-terms-agree" className="flex items-center gap-2 cursor-pointer text-[10.5px] text-slate-600">
                            <input
                                id="voucher-terms-agree"
                                name="termsAgreed"
                                type="checkbox"
                                checked={termsAgreed}
                                onChange={(e) => setTermsAgreed(e.target.checked)}
                                className="w-3.5 h-3.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer shrink-0"
                            />
                            <span>Cam kết cấp đúng đơn hàng thực tế, không đầu cơ tích trữ mã.</span>
                        </label>
                    </form>
                </>
            ) : (
                /* TAB 2: LỊCH SỬ MÃ ĐÃ NHẬN */
                <div className="bg-white rounded-3xl p-4 sm:p-5 border-2 border-blue-200 shadow-sm space-y-3">
                    <div className="flex items-center justify-between text-xs font-black text-blue-950 border-b border-blue-100 pb-2.5 flex-wrap gap-1">
                        <div className="flex items-center gap-1.5">
                            <History className="w-4 h-4 text-blue-600" aria-hidden="true" />
                            <span>Lịch Sử Mã Voucher Bạn Đã Nhận:</span>
                        </div>
                        <span className="text-[10px] text-white bg-blue-600 px-2.5 py-0.5 rounded-full font-black tabular-nums">
                            {displayedHistoryVouchers.length}/{myClaimedVouchers.length} mã
                        </span>
                    </div>

                    {myClaimedVouchers.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-600 font-semibold">
                            Bạn chưa cấp mã voucher nào trong phiên làm việc gần đây.
                        </div>
                    ) : (
                        <>
                            <div className="space-y-2.5">
                                {displayedHistoryVouchers.map(v => (
                                    <VoucherCard
                                        key={v.id}
                                        voucher={v}
                                        compact
                                        onCopySuccess={() => showToast('📋 Đã copy mã!')}
                                        onReturn={(voucher) => setVoucherToReturn(voucher)}
                                        isReturning={isReturning && voucherToReturn?.id === v.id}
                                    />
                                ))}
                            </div>

                            <div className="pt-1 flex items-center justify-center gap-2">
                                {remainingHistoryCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setVisibleHistoryCount(prev => prev + 5)}
                                        className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.99]"
                                    >
                                        <ChevronDown className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                        <span>Xem thêm 5 mã (còn {remainingHistoryCount} mã nữa)</span>
                                    </button>
                                )}
                                {visibleHistoryCount > 5 && (
                                    <button
                                        type="button"
                                        onClick={() => setVisibleHistoryCount(5)}
                                        className="py-2.5 px-4 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                                    >
                                        Thu gọn
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* MODAL XÁC NHẬN HOÀN TRẢ MÃ VOUCHER VỀ KHO */}
            {voucherToReturn && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="voucher-return-modal-title"
                    className="!mt-0 fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
                >
                    <div className="bg-white rounded-3xl max-w-sm w-full border border-slate-200 shadow-2xl p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center font-bold shrink-0">
                                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                </div>
                                <div>
                                    <h3 id="voucher-return-modal-title" className="font-black text-sm text-slate-900">
                                        Trả Lại Mã Phiếu Mua Hàng
                                    </h3>
                                    <p className="text-[10.5px] text-slate-600 font-medium">
                                        Hoàn trả về kho cho nhân viên khác
                                    </p>
                                </div>
                            </div>
                            <button
                                ref={returnCloseBtnRef}
                                type="button"
                                aria-label="Đóng hộp thoại trả lại mã voucher"
                                onClick={() => !isReturning && setVoucherToReturn(null)}
                                className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer rounded-lg hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                            >
                                <X className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="bg-amber-50/70 rounded-2xl p-3 border border-amber-200 space-y-1.5 text-xs text-slate-700">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase font-bold text-slate-600">Mã voucher:</span>
                                <span className="font-mono font-black text-amber-950 text-sm tracking-wider">
                                    {voucherToReturn.code}
                                </span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] uppercase font-bold text-slate-600">Mệnh giá:</span>
                                <span className="font-mono font-black text-rose-700 tabular-nums">
                                    {Number(voucherToReturn.denomination).toLocaleString('vi-VN')}đ
                                </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                                <span className="text-[10px] uppercase font-bold text-slate-600">Chương trình:</span>
                                <span className="font-bold text-slate-800 line-clamp-1 text-right max-w-[180px]">
                                    {voucherToReturn.campaign_name}
                                </span>
                            </div>
                            {voucherToReturn.order_id && (
                                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-dashed border-amber-200">
                                    <span className="text-[10px] uppercase font-bold text-slate-600">Đã gắn đơn:</span>
                                    <span className="font-mono font-bold text-blue-800">
                                        {voucherToReturn.order_id}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="bg-slate-50 rounded-2xl p-2.5 border border-slate-200 text-[11px] text-slate-700 leading-relaxed space-y-1">
                            <p className="font-bold text-slate-900">Lưu ý:</p>
                            <p>
                                Chỉ hoàn trả khi mã này <strong>thực sự chưa áp dụng vào đơn thanh toán</strong> của khách hàng. Mã sẽ lập tức quay về trạng thái sẵn sàng để đồng nghiệp khác sử dụng.
                            </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setVoucherToReturn(null)}
                                disabled={isReturning}
                                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                            >
                                Giữ Lại Mã
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmReturn}
                                disabled={isReturning}
                                className="px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 disabled:opacity-50 active:scale-[0.98]"
                            >
                                <RotateCcw className={`w-3.5 h-3.5 ${isReturning ? 'animate-spin' : ''}`} aria-hidden="true" />
                                <span>{isReturning ? 'Đang Hoàn Trả...' : 'Xác Nhận Trả Lại'}</span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
