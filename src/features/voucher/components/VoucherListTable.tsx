import React, { useState, useMemo, useEffect } from 'react';
import {
    Search,
    Filter,
    Copy,
    Check,
    RotateCcw,
    CheckCircle2,
    Clock,
    Store,
    QrCode,
    Zap,
    CheckSquare,
    Square,
    Trash2,
    Pencil,
    Edit3,
    ChevronDown,
    ChevronUp,
    FileSpreadsheet,
    EyeOff,
    Repeat
} from 'lucide-react';
import type { VoucherItem, VoucherCampaignStatusConfig } from '../types';
import { isCampaignHidden, isReusableVoucher, isFixedQuotaVoucher, getVoucherDiscountPercent } from '../services/voucherService';
import { formatDate, formatDateTime, getShortStoreName, isStoreMatch } from '../../../core/lib/formatters';
import { getDiscountHotStyle, formatVoucherDiscount, parseConditionLines } from '../voucherFormatters';

/**
 * Trợ thủ phân tích thời gian thao tác nhập kho của voucher
 */
function getImportMeta(createdAt?: string) {
    if (!createdAt) return { isToday: false, isWithin24h: false, relText: '' };
    const date = new Date(createdAt);
    if (isNaN(date.getTime())) return { isToday: false, isWithin24h: false, relText: '' };

    const now = new Date();
    const isToday = date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();

    const diffMinutes = Math.floor((now.getTime() - date.getTime()) / (60 * 1000));
    const isWithin24h = diffMinutes >= 0 && diffMinutes <= 24 * 60;

    let relText = '';
    if (diffMinutes < 1) {
        relText = 'Vừa nạp';
    } else if (diffMinutes < 60) {
        relText = `${diffMinutes}p trước`;
    } else if (diffMinutes < 24 * 60 && isToday) {
        const h = Math.floor(diffMinutes / 60);
        relText = `${h}h trước`;
    } else if (isToday) {
        relText = 'Hôm nay';
    }

    return { isToday, isWithin24h, relText };
}

interface Props {
    vouchers: VoucherItem[];
    onResetVoucher: (code: string) => void;
    onMarkUsed?: (code: string) => void;
    onDeleteVoucher?: (code: string) => void;
    onDeleteMultiple?: (codes: string[]) => void;
    onEditVoucher?: (voucher: VoucherItem) => void;
    onBatchEdit?: (selectedVouchers: VoucherItem[]) => void;
    onOpenCleanModal?: () => void;
    prefilterEmployeeId?: string;
    prefilterStatus?: string;
    onOpenQrModal?: (selectedVouchers: VoucherItem[]) => void;
    onClearEmployeeFilter?: () => void;
    onFilterEmployee?: (empId: string) => void;
    onExportExcel?: () => void;
    isExportingExcel?: boolean;
    campaignStatuses?: Record<string, VoucherCampaignStatusConfig>;
}

export default function VoucherListTable({
    vouchers,
    onResetVoucher,
    onMarkUsed,
    onDeleteVoucher,
    onDeleteMultiple,
    onEditVoucher,
    onBatchEdit,
    onOpenCleanModal,
    prefilterEmployeeId,
    prefilterStatus,
    onOpenQrModal,
    onClearEmployeeFilter,
    onFilterEmployee,
    onExportExcel,
    isExportingExcel,
    campaignStatuses
}: Props) {
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<string>(prefilterStatus || 'ALL');
    const [filterCampaign, setFilterCampaign] = useState<string>('ALL');
    const [filterProgramCodeDenom, setFilterProgramCodeDenom] = useState<string>('ALL');
    const [filterDenomination, setFilterDenomination] = useState<string>('ALL');
    const [filterStore, setFilterStore] = useState<string>('ALL');
    const [filterImportTime, setFilterImportTime] = useState<string>('ALL');
    const [sortBy, setSortBy] = useState<string>('CREATED_DESC');
    const [copiedCode, setCopiedCode] = useState<string>('');
    const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());
    const [visibleCount, setVisibleCount] = useState<number>(20);

    // Tự động reset số lượng hiển thị về 20 khi thay đổi bất kỳ bộ lọc nào
    useEffect(() => {
        setVisibleCount(20);
    }, [searchQuery, filterStatus, filterCampaign, filterProgramCodeDenom, filterDenomination, filterStore, prefilterEmployeeId, filterImportTime, sortBy]);

    useEffect(() => {
        if (prefilterStatus) {
            setFilterStatus(prefilterStatus);
        }
    }, [prefilterStatus]);

    // Danh sách chương trình duy nhất
    const campaignOptions = useMemo(() => {
        const set = new Set<string>();
        vouchers.forEach(v => set.add(v.campaign_name.trim()));
        return Array.from(set).sort();
    }, [vouchers]);

    // Danh sách cặp (Mã định danh - Mệnh giá) duy nhất
    const programCodeDenomOptions = useMemo(() => {
        const map = new Map<string, { key: string; programCode: string; denomination: number; label: string }>();
        vouchers.forEach(v => {
            if (filterCampaign !== 'ALL' && v.campaign_name.trim() !== filterCampaign) return;
            const pCode = (v.program_code || '').trim().toUpperCase();
            const denom = Number(v.denomination) || 0;
            const pct = getVoucherDiscountPercent(v);
            const key = `${pCode}___${denom}`;
            if (!map.has(key)) {
                const valueLabel = formatVoucherDiscount(denom, pct);
                map.set(key, {
                    key,
                    programCode: pCode,
                    denomination: denom,
                    label: pCode ? `${pCode} - ${valueLabel}` : `(Chưa có mã) - ${valueLabel}`
                });
            }
        });
        return Array.from(map.values()).sort((a, b) => {
            if (a.programCode !== b.programCode) {
                if (!a.programCode) return 1;
                if (!b.programCode) return -1;
                return a.programCode.localeCompare(b.programCode);
            }
            return a.denomination - b.denomination;
        });
    }, [vouchers, filterCampaign]);

    useEffect(() => {
        if (filterProgramCodeDenom !== 'ALL' && !programCodeDenomOptions.some(o => o.key === filterProgramCodeDenom)) {
            setFilterProgramCodeDenom('ALL');
        }
    }, [filterProgramCodeDenom, programCodeDenomOptions]);

    // Danh sách mệnh giá duy nhất
    const denominationOptions = useMemo(() => {
        const set = new Set<number>();
        vouchers.forEach(v => set.add(Number(v.denomination)));
        return Array.from(set).sort((a, b) => a - b);
    }, [vouchers]);

    // Danh sách ST của các nhân viên đã thao tác lấy mã
    const storeOptions = useMemo(() => {
        const set = new Set<string>();
        vouchers.forEach(v => {
            if (v.claimed_by_store) set.add(v.claimed_by_store.trim());
        });
        return Array.from(set).sort();
    }, [vouchers]);

    // Danh sách nhân viên đã nhận mã
    const employeeOptions = useMemo(() => {
        const map = new Map<string, string>();
        vouchers.forEach(v => {
            if (v.claimed_by_id) {
                map.set(v.claimed_by_id.trim(), v.claimed_by_name?.trim() || v.claimed_by_id.trim());
            }
        });
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [vouchers]);

    const filteredEmployeeName = useMemo(() => {
        if (!prefilterEmployeeId) return '';
        const found = vouchers.find(v => (v.claimed_by_id || '').trim() === prefilterEmployeeId.trim());
        return found?.claimed_by_name || prefilterEmployeeId;
    }, [vouchers, prefilterEmployeeId]);

    // Số lượng voucher nạp vào trong hôm nay
    const todayImportCount = useMemo(() => {
        const nowDate = new Date();
        return vouchers.filter(v => {
            if (!v.created_at) return false;
            const d = new Date(v.created_at);
            return !isNaN(d.getTime()) &&
                d.getDate() === nowDate.getDate() &&
                d.getMonth() === nowDate.getMonth() &&
                d.getFullYear() === nowDate.getFullYear();
        }).length;
    }, [vouchers]);

    // Lọc danh sách
    const filteredList = useMemo(() => {
        let list = vouchers;

        if (prefilterEmployeeId) {
            list = list.filter(v => (v.claimed_by_id || '').trim() === prefilterEmployeeId.trim());
        }

        const todayStr = new Date().toISOString().slice(0, 10);
        const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        if (filterStatus === 'EXPIRED') {
            list = list.filter(v => v.expires_at && v.expires_at < todayStr && v.status !== 'USED');
        } else if (filterStatus === 'NEAR_EXPIRY') {
            list = list.filter(v => v.expires_at && v.expires_at >= todayStr && v.expires_at <= threeDaysLater && v.status === 'AVAILABLE');
        } else if (filterStatus === 'AVAILABLE') {
            list = list.filter(v => v.status === 'AVAILABLE' && (!v.expires_at || v.expires_at >= todayStr));
        } else if (filterStatus !== 'ALL') {
            list = list.filter(v => v.status === filterStatus);
        }

        if (filterCampaign !== 'ALL') {
            list = list.filter(v => v.campaign_name.trim() === filterCampaign);
        }

        if (filterProgramCodeDenom !== 'ALL') {
            const [targetCode, targetDenomStr] = filterProgramCodeDenom.split('___');
            const targetDenom = Number(targetDenomStr);
            list = list.filter(v =>
                (v.program_code || '').trim().toUpperCase() === targetCode &&
                Number(v.denomination) === targetDenom
            );
        }

        if (filterDenomination !== 'ALL') {
            const dVal = Number(filterDenomination);
            list = list.filter(v => Number(v.denomination) === dVal);
        }

        if (filterStore !== 'ALL') {
            list = list.filter(v => v.claimed_by_store && isStoreMatch(v.claimed_by_store, filterStore));
        }

        // Lọc theo thời gian thao tác nhập kho
        if (filterImportTime !== 'ALL') {
            const now = Date.now();
            list = list.filter(v => {
                if (!v.created_at) return false;
                const time = new Date(v.created_at).getTime();
                if (isNaN(time)) return false;
                const diffHours = (now - time) / (1000 * 60 * 60);

                if (filterImportTime === '1H') return diffHours <= 1;
                if (filterImportTime === 'TODAY') {
                    const d = new Date(time);
                    const nowDate = new Date();
                    return d.getDate() === nowDate.getDate() &&
                           d.getMonth() === nowDate.getMonth() &&
                           d.getFullYear() === nowDate.getFullYear();
                }
                if (filterImportTime === '3DAYS') return diffHours <= 24 * 3;
                if (filterImportTime === '7DAYS') return diffHours <= 24 * 7;
                if (filterImportTime === 'THIS_MONTH') {
                    const d = new Date(time);
                    const nowDate = new Date();
                    return d.getMonth() === nowDate.getMonth() && d.getFullYear() === nowDate.getFullYear();
                }
                return true;
            });
        }

        if (searchQuery.trim()) {
            const q = searchQuery.trim().toLowerCase();
            list = list.filter(v => {
                const pct = getVoucherDiscountPercent(v);
                return (
                    v.code.toLowerCase().includes(q) ||
                    (v.program_code && v.program_code.toLowerCase().includes(q)) ||
                    (pct && (`${pct}%`.includes(q) || `giảm ${pct}%`.includes(q))) ||
                    (v.order_id && v.order_id.toLowerCase().includes(q)) ||
                    (v.claimed_by_name && v.claimed_by_name.toLowerCase().includes(q)) ||
                    (v.claimed_by_id && v.claimed_by_id.toLowerCase().includes(q)) ||
                    (v.claimed_by_store && v.claimed_by_store.toLowerCase().includes(q)) ||
                    (v.store_name && v.store_name.toLowerCase().includes(q)) ||
                    (v.created_by && v.created_by.toLowerCase().includes(q))
                );
            });
        }

        // Sắp xếp mã theo cấu hình người dùng
        return [...list].sort((a, b) => {
            if (sortBy === 'CREATED_DESC') {
                const timeA = new Date(a.created_at || a.claimed_at || 0).getTime();
                const timeB = new Date(b.created_at || b.claimed_at || 0).getTime();
                if (timeB !== timeA) return timeB - timeA;
            } else if (sortBy === 'CREATED_ASC') {
                const timeA = new Date(a.created_at || a.claimed_at || 0).getTime();
                const timeB = new Date(b.created_at || b.claimed_at || 0).getTime();
                if (timeA !== timeB) return timeA - timeB;
            } else if (sortBy === 'DENOM_DESC') {
                const dDiff = (Number(b.denomination) || 0) - (Number(a.denomination) || 0);
                if (dDiff !== 0) return dDiff;
            } else if (sortBy === 'DENOM_ASC') {
                const dDiff = (Number(a.denomination) || 0) - (Number(b.denomination) || 0);
                if (dDiff !== 0) return dDiff;
            }
            return (b.id || '').localeCompare(a.id || '');
        });
    }, [vouchers, prefilterEmployeeId, filterStatus, filterCampaign, filterProgramCodeDenom, filterDenomination, filterStore, filterImportTime, sortBy, searchQuery]);

    // Danh sách hiển thị thực tế (mặc định 20 mã mới nhất, người dùng có thể nạp thêm 20 mã)
    const displayedList = useMemo(() => {
        return filteredList.slice(0, visibleCount);
    }, [filteredList, visibleCount]);

    // Các mã CLAIMED (chưa double check) trong danh sách đang lọc
    const unclaimedFilteredCodes = useMemo(() => {
        return filteredList.filter(v => v.status === 'CLAIMED').map(v => v.code);
    }, [filteredList]);

    // Checkbox toggle
    const toggleSelectCode = (code: string) => {
        setSelectedCodes(prev => {
            const next = new Set(prev);
            if (next.has(code)) next.delete(code);
            else next.add(code);
            return next;
        });
    };

    // Chọn tất cả mã đang hiển thị
    const isAllDisplayedSelected = displayedList.length > 0 && displayedList.every(v => selectedCodes.has(v.code));
    const toggleSelectAllDisplayed = () => {
        if (isAllDisplayedSelected) {
            setSelectedCodes(prev => {
                const next = new Set(prev);
                displayedList.forEach(v => next.delete(v.code));
                return next;
            });
        } else {
            setSelectedCodes(prev => {
                const next = new Set(prev);
                displayedList.forEach(v => next.add(v.code));
                return next;
            });
        }
    };

    // Chọn tất cả mã theo toàn bộ bộ lọc
    const isAllFilteredSelected = filteredList.length > 0 && filteredList.every(v => selectedCodes.has(v.code));
    const toggleSelectAllFiltered = () => {
        if (isAllFilteredSelected) {
            setSelectedCodes(prev => {
                const next = new Set(prev);
                filteredList.forEach(v => next.delete(v.code));
                return next;
            });
        } else {
            setSelectedCodes(prev => {
                const next = new Set(prev);
                filteredList.forEach(v => next.add(v.code));
                return next;
            });
        }
    };

    // Chọn nhanh tất cả mã CLAIMED (Chưa Double Check)
    const handleSelectClaimedOnly = () => {
        setSelectedCodes(new Set(unclaimedFilteredCodes));
    };

    // Xóa lựa chọn
    const handleClearSelection = () => {
        setSelectedCodes(new Set());
    };

    // Kích hoạt mở Modal tạo QR Code
    const handleLaunchQrModal = () => {
        if (!onOpenQrModal) return;

        if (selectedCodes.size > 0) {
            const targets = vouchers.filter(v => selectedCodes.has(v.code));
            onOpenQrModal(targets);
            return;
        }

        // Nếu chưa tích chọn thủ công: ưu tiên lấy các mã CLAIMED (chưa double check)
        const claimedList = filteredList.filter(v => v.status === 'CLAIMED');
        if (claimedList.length > 0) {
            onOpenQrModal(claimedList);
        } else {
            onOpenQrModal(filteredList);
        }
    };

    const handleCopy = async (code: string) => {
        try {
            await navigator.clipboard.writeText(code);
            setCopiedCode(code);
            setTimeout(() => setCopiedCode(''), 2000);
        } catch {}
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {/* Thanh Công Cụ & Bộ Lọc Đa Chiều */}
            <div className="p-3 sm:p-4 border-b border-slate-200 space-y-3 bg-slate-50/50">
                {/* Banner cảnh báo đang lọc theo NV (Kèm nút xóa lọc quay lại tức thì) */}
                {prefilterEmployeeId && (
                    <div className="bg-blue-50 border border-blue-200 text-blue-950 p-3 rounded-2xl flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                            <div>
                                <div className="text-xs font-black flex items-center gap-1.5 flex-wrap">
                                    <span>👤 Đang lọc danh sách theo nhân sự:</span>
                                    <span className="bg-white px-2 py-0.5 rounded-lg border border-blue-200 font-black text-blue-800">
                                        {filteredEmployeeName}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-600">
                                        (Mã: {prefilterEmployeeId})
                                    </span>
                                </div>
                                <div className="text-[11px] text-blue-900 font-bold mt-0.5">
                                    Đang hiển thị {filteredList.length} mã đã nhận bởi nhân sự này
                                </div>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onClearEmployeeFilter && onClearEmployeeFilter()}
                            className="px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 hover:border-rose-400 text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-[0.98]"
                            title="Xóa bộ lọc để quay lại xem toàn bộ mã"
                        >
                            <RotateCcw className="w-4 h-4 text-rose-600" aria-hidden="true" />
                            <span>✕ Quay Lại Xem Tất Cả Mã</span>
                        </button>
                    </div>
                )}

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5">
                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:flex-1 sm:min-w-[260px]">
                        {/* Tìm kiếm */}
                        <div className="relative w-full sm:flex-1 sm:min-w-[160px] sm:max-w-xs">
                            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                            <input
                                id="voucher-list-search"
                                name="voucher_list_search"
                                type="text"
                                aria-label="Tìm mã voucher, đơn hàng, nhân viên hoặc ST"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Tìm mã, đơn, NV, ST..."
                                className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-500 focus:outline-emerald-600"
                            />
                        </div>

                        {/* Lọc Trạng thái (Hỗ trợ Double-Check & Cảnh báo hết hạn) */}
                        {(() => {
                            const todayStr = new Date().toISOString().slice(0, 10);
                            const threeDaysLater = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
                            const availableCount = vouchers.filter(v => v.status === 'AVAILABLE' && (!v.expires_at || v.expires_at >= todayStr)).length;
                            const claimedCount = vouchers.filter(v => v.status === 'CLAIMED').length;
                            const usedCount = vouchers.filter(v => v.status === 'USED').length;
                            const expiredCount = vouchers.filter(v => Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED')).length;
                            const nearExpiryCount = vouchers.filter(v => Boolean(v.expires_at && v.expires_at >= todayStr && v.expires_at <= threeDaysLater && v.status === 'AVAILABLE')).length;

                            return (
                                <select
                                    id="voucher-filter-status"
                                    name="voucher_filter_status"
                                    aria-label="Lọc theo trạng thái voucher"
                                    value={filterStatus}
                                    onChange={(e) => setFilterStatus(e.target.value)}
                                    className="w-full sm:w-auto bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                                >
                                    <option value="ALL">📋 Tất cả TT ({vouchers.length})</option>
                                    <option value="AVAILABLE">✅ Khả dụng ({availableCount})</option>
                                    <option value="CLAIMED">⏳ Đang giữ / Chưa dùng ({claimedCount})</option>
                                    <option value="USED">🎉 Đã dùng ({usedCount})</option>
                                    <option value="EXPIRED">⚠️ Đã hết hạn ({expiredCount})</option>
                                    {nearExpiryCount > 0 && (
                                        <option value="NEAR_EXPIRY">⏰ Sắp hết hạn 3 ngày ({nearExpiryCount})</option>
                                    )}
                                </select>
                            );
                        })()}

                        {/* Lọc Chương trình */}
                        <select
                            id="voucher-filter-campaign"
                            name="voucher_filter_campaign"
                            aria-label="Lọc theo chương trình khuyến mãi"
                            value={filterCampaign}
                            onChange={(e) => setFilterCampaign(e.target.value)}
                            className="w-full sm:w-auto sm:max-w-[200px] truncate bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                            <option value="ALL">🎁 Tất cả CT</option>
                            {campaignOptions.map(c => {
                                const isHidden = isCampaignHidden(campaignStatuses, c);
                                return (
                                    <option key={c} value={c}>
                                        {isHidden ? `📦 [Đã ẩn] ${c}` : c}
                                    </option>
                                );
                            })}
                        </select>

                        {/* Lọc Mã định danh - Mệnh giá */}
                        {programCodeDenomOptions.length > 0 && (
                            <select
                                id="voucher-filter-program-code"
                                name="voucher_filter_program_code"
                                aria-label="Lọc theo mã định danh và mệnh giá"
                                value={filterProgramCodeDenom}
                                onChange={(e) => setFilterProgramCodeDenom(e.target.value)}
                                className={`w-full sm:w-auto sm:max-w-[220px] truncate border rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer font-mono ${
                                    filterProgramCodeDenom !== 'ALL'
                                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-black'
                                        : 'bg-white border-slate-200 text-slate-700'
                                }`}
                                title="Lọc theo Mã định danh - Mệnh giá"
                            >
                                <option value="ALL">🏷️ Tất cả Mã ĐD - MG</option>
                                {programCodeDenomOptions.map(opt => (
                                    <option key={opt.key} value={opt.key}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        )}

                        {/* Lọc Mệnh giá */}
                        <select
                            id="voucher-filter-denomination"
                            name="voucher_filter_denomination"
                            aria-label="Lọc theo mệnh giá voucher"
                            value={filterDenomination}
                            onChange={(e) => setFilterDenomination(e.target.value)}
                            className="w-full sm:w-auto bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer font-mono"
                        >
                            <option value="ALL">💵 Tất cả mệnh giá</option>
                            {denominationOptions.map(d => (
                                <option key={d} value={d}>{d.toLocaleString('vi-VN')}đ</option>
                            ))}
                        </select>

                        {/* Lọc ST thao tác của user */}
                        {storeOptions.length > 0 && (
                            <select
                                id="voucher-filter-store"
                                name="voucher_filter_store"
                                aria-label="Lọc theo ST nhận"
                                value={filterStore}
                                onChange={(e) => setFilterStore(e.target.value)}
                                className="w-full sm:w-auto sm:max-w-[190px] truncate bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                                <option value="ALL">🏪 Tất cả ST nhận</option>
                                {storeOptions.map(st => (
                                    <option key={st} value={st}>{getShortStoreName(st)}</option>
                                ))}
                            </select>
                        )}

                        {/* Lọc theo Nhân Viên nhận mã trực tiếp */}
                        {employeeOptions.length > 0 && (
                            <select
                                id="voucher-filter-employee"
                                name="voucher_filter_employee"
                                aria-label="Lọc theo nhân viên nhận"
                                value={prefilterEmployeeId || 'ALL'}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'ALL') {
                                        if (onClearEmployeeFilter) onClearEmployeeFilter();
                                    } else {
                                        if (onFilterEmployee) onFilterEmployee(val);
                                    }
                                }}
                                className={`w-full sm:w-auto sm:max-w-[195px] truncate border rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                                    prefilterEmployeeId
                                        ? 'bg-blue-50 border-blue-400 text-blue-900 font-black'
                                        : 'bg-white border-slate-200 text-slate-700'
                                }`}
                                title="Lọc danh sách mã theo nhân viên đã nhận"
                            >
                                <option value="ALL">👤 Tất cả nhân viên</option>
                                {employeeOptions.map(emp => (
                                    <option key={emp.id} value={emp.id}>
                                        👤 {emp.name} ({emp.id})
                                    </option>
                                ))}
                            </select>
                        )}

                        {/* Lọc theo Thời gian nhập kho (Trọng tâm nhận diện mã nạp mới) */}
                        <select
                            id="voucher-filter-import-time"
                            name="voucher_filter_import_time"
                            aria-label="Lọc theo thời gian nhập kho"
                            value={filterImportTime}
                            onChange={(e) => setFilterImportTime(e.target.value)}
                            className={`w-full sm:w-auto border rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                                filterImportTime !== 'ALL'
                                    ? 'bg-amber-50 border-amber-400 text-amber-950 font-black ring-1 ring-amber-300'
                                    : 'bg-white border-slate-200 text-slate-700'
                            }`}
                            title="Lọc voucher theo thời gian thao tác nhập kho"
                        >
                            <option value="ALL">⏰ Mọi lúc nhập kho</option>
                            <option value="1H">⚡ Vừa nạp 1 giờ qua</option>
                            <option value="TODAY">✨ Nạp hôm nay ({todayImportCount})</option>
                            <option value="3DAYS">📅 3 ngày gần đây</option>
                            <option value="7DAYS">📅 7 ngày gần đây</option>
                            <option value="THIS_MONTH">📆 Trong tháng này</option>
                        </select>

                        {/* Sắp xếp danh sách */}
                        <select
                            id="voucher-sort-by"
                            name="voucher_sort_by"
                            aria-label="Sắp xếp danh sách voucher"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="w-full sm:w-auto bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                            title="Sắp xếp danh sách voucher"
                        >
                            <option value="CREATED_DESC">⏱️ Mới nhập kho nhất</option>
                            <option value="CREATED_ASC">⏱️ Cũ nhất trước</option>
                            <option value="DENOM_DESC">💵 Mệnh giá giảm dần</option>
                            <option value="DENOM_ASC">💵 Mệnh giá tăng dần</option>
                        </select>
                    </div>

                    <div className="text-xs font-black text-slate-600 shrink-0 self-end sm:self-auto">
                        Hiển thị <span className="text-emerald-700">{filteredList.length}</span>/{vouchers.length} mã
                    </div>
                </div>

                {/* THANH TÁC VỤ CHỌN NHANH & TẠO QR DOUBLE CHECK */}
                <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {/* Nút lọc nhanh các mã vừa nạp hôm nay */}
                        {todayImportCount > 0 && (
                            <button
                                type="button"
                                onClick={() => setFilterImportTime(prev => prev === 'TODAY' ? 'ALL' : 'TODAY')}
                                className={`px-2.5 py-1.5 rounded-xl border text-xs font-black transition cursor-pointer flex items-center gap-1.5 active:scale-95 ${
                                    filterImportTime === 'TODAY'
                                        ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                                        : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
                                }`}
                                title="Lọc nhanh toàn bộ voucher vừa nhập kho hôm nay để rà soát mệnh giá và chương trình"
                            >
                                <Clock className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                                <span>Mã nạp hôm nay ({todayImportCount})</span>
                            </button>
                        )}

                        {/* Nút Chọn nhanh mã CLAIMED */}
                        {unclaimedFilteredCodes.length > 0 && (
                            <button
                                type="button"
                                onClick={handleSelectClaimedOnly}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                                title="Chọn nhanh các mã đang giữ chưa double check"
                            >
                                <Zap className="w-3.5 h-3.5 text-amber-700 fill-amber-400" aria-hidden="true" />
                                <span>Chọn mã Chưa Dùng ({unclaimedFilteredCodes.length})</span>
                            </button>
                        )}

                        {/* Nút Chọn tất cả mã hiển thị */}
                        <button
                            type="button"
                            onClick={toggleSelectAllFiltered}
                            className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                        >
                            {isAllFilteredSelected ? (
                                <>
                                    <CheckSquare className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                                    <span>Bỏ chọn tất cả</span>
                                </>
                            ) : (
                                <>
                                    <Square className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                    <span>Chọn tất cả ({filteredList.length})</span>
                                </>
                            )}
                        </button>

                        {/* Badge số mã đang chọn */}
                        {selectedCodes.size > 0 && (
                            <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-200 text-blue-900 px-2.5 py-1 rounded-xl text-xs font-bold">
                                <span>Đã chọn: <strong>{selectedCodes.size}</strong> mã</span>
                                <button
                                    type="button"
                                    onClick={handleClearSelection}
                                    className="text-slate-600 hover:text-slate-900 font-bold cursor-pointer text-[11px] underline"
                                >
                                    Bỏ chọn
                                </button>
                            </div>
                        )}

                        {/* Nút Sửa các mã đã chọn (Cập nhật hàng loạt) */}
                        {selectedCodes.size > 0 && onBatchEdit && (
                            <button
                                type="button"
                                onClick={() => {
                                    const targets = vouchers.filter(v => selectedCodes.has(v.code));
                                    onBatchEdit(targets);
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm border border-blue-800"
                                title="Cập nhật hàng loạt cụm/kho, chương trình, mệnh giá, HSD cho các mã đã chọn"
                            >
                                <Edit3 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                                <span>Sửa ({selectedCodes.size}) mã</span>
                            </button>
                        )}

                        {/* Nút Xóa các mã đã chọn */}
                        {selectedCodes.size > 0 && onDeleteMultiple && (
                            <button
                                type="button"
                                onClick={() => {
                                    const list = Array.from(selectedCodes);
                                    if (window.confirm(`⚠️ XÁC NHẬN XÓA:\nBạn có chắc chắn muốn XÓA VĨNH VIỄN ${list.length} mã voucher đã chọn khỏi kho? Thao tác này sẽ làm sạch dữ liệu và không thể hoàn tác.`)) {
                                        onDeleteMultiple(list);
                                        setSelectedCodes(new Set());
                                    }
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                                title="Xóa vĩnh viễn các mã đang chọn khỏi hệ thống"
                            >
                                <Trash2 className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
                                <span>Xóa ({selectedCodes.size}) mã</span>
                            </button>
                        )}

                        {/* Nút Làm sạch kho mã */}
                        {onOpenCleanModal && (
                            <button
                                type="button"
                                onClick={onOpenCleanModal}
                                className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:border-rose-200 border border-slate-200 text-slate-700 hover:text-rose-700 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                                title="Làm sạch dữ liệu tồn kho quá hạn"
                            >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                                <span>Làm sạch kho</span>
                            </button>
                        )}

                        {/* Nút Xuất Excel toàn cụm */}
                        {onExportExcel && (
                            <button
                                type="button"
                                onClick={onExportExcel}
                                disabled={isExportingExcel}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                                title="Xuất toàn bộ data tồn kho mã voucher của cụm ST ra file Excel (.xlsx)"
                            >
                                <FileSpreadsheet className={`w-3.5 h-3.5 text-emerald-700 ${isExportingExcel ? 'opacity-60' : ''}`} aria-hidden="true" />
                                <span>{isExportingExcel ? 'Đang xuất...' : 'Xuất Excel'}</span>
                            </button>
                        )}
                    </div>

                    {/* NÚT TẠO QR CODE DOUBLE CHECK */}
                    {onOpenQrModal && (
                        <button
                            type="button"
                            onClick={handleLaunchQrModal}
                            disabled={filteredList.length === 0}
                            className="px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed border border-blue-800"
                            title="Tạo mã QR code quét trên máy POS để double check"
                        >
                            <QrCode className="w-4 h-4 text-amber-300" aria-hidden="true" />
                            <span>
                                {selectedCodes.size > 0
                                    ? `Tạo QR Double Check (${selectedCodes.size} mã)`
                                    : unclaimedFilteredCodes.length > 0
                                    ? `Tạo QR Double Check (${unclaimedFilteredCodes.length} mã Chưa Dùng)`
                                    : `Tạo QR Double Check (${filteredList.length} mã)`}
                            </span>
                        </button>
                    )}
                </div>

                {/* Banner Thông Báo Khi Đang Lọc Theo Thời Gian Nhập Kho */}
                {filterImportTime !== 'ALL' && (
                    <div className="bg-amber-50/90 border border-amber-200 text-amber-950 px-3 py-2 rounded-xl flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0" />
                            <span>
                                Đang lọc <strong>{filteredList.length}</strong> mã nạp kho{' '}
                                {filterImportTime === '1H' ? 'trong 1 giờ qua' :
                                 filterImportTime === 'TODAY' ? 'hôm nay' :
                                 filterImportTime === '3DAYS' ? '3 ngày gần đây' :
                                 filterImportTime === '7DAYS' ? '7 ngày gần đây' : 'trong tháng này'}.
                                {' '}Dễ dàng kiểm tra mệnh giá / chương trình, bấm <strong>Sửa</strong> hoặc tích chọn để sửa hàng loạt.
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => setFilterImportTime('ALL')}
                            className="text-amber-800 hover:text-amber-950 underline font-black ml-2 cursor-pointer shrink-0"
                        >
                            ✕ Xem tất cả
                        </button>
                    </div>
                )}
            </div>

            {/* Chỉ dẫn cuộn ngang trên mobile */}
            <div className="sm:hidden px-3 py-1.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 flex items-center justify-between">
                <span>Danh sách chi tiết mã PMH</span>
                <span className="text-emerald-700">Vuốt ngang →</span>
            </div>

            {/* Bảng Dữ Liệu Tinh Gọn */}
            <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                    <thead>
                        <tr className="bg-slate-100/80 border-b border-slate-200 text-[10.5px] font-black uppercase text-slate-700">
                            <th className="py-2 px-1.5 text-center w-[30px]">
                                <input
                                    id="voucher-select-all-visible"
                                    name="voucher_select_all_visible"
                                    type="checkbox"
                                    aria-label={isAllDisplayedSelected ? 'Bỏ chọn tất cả mã đang hiển thị' : 'Chọn tất cả mã đang hiển thị'}
                                    checked={isAllDisplayedSelected}
                                    onChange={toggleSelectAllDisplayed}
                                    className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                    title={isAllDisplayedSelected ? "Bỏ chọn tất cả mã đang hiển thị" : "Chọn tất cả mã đang hiển thị"}
                                />
                            </th>
                            <th className="py-2 px-1 text-center w-[32px]">STT</th>
                            <th className="py-2 px-1.5 whitespace-nowrap">Mã Voucher</th>
                            <th className="py-2 px-1.5">Chương Trình</th>
                            <th className="py-2 px-1.5 text-right whitespace-nowrap">Mệnh Giá</th>
                            <th className="py-2 px-1.5 text-center whitespace-nowrap w-[84px]">Hạn Dùng</th>
                            <th className="py-2 px-1.5 text-center whitespace-nowrap">Trạng Thái</th>
                            <th className="py-2 px-1.5 whitespace-nowrap">Nhập Kho &amp; Người Thao Tác</th>
                            <th className="py-2 px-1.5 text-right whitespace-nowrap">Thao Tác</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {filteredList.length === 0 ? (
                            <tr>
                                <td colSpan={9} className="py-8 text-center text-slate-600 font-bold">
                                    Không có mã voucher nào thỏa mãn điều kiện lọc.
                                </td>
                            </tr>
                        ) : (
                            displayedList.map((item, idx) => {
                                const isAvailable = item.status === 'AVAILABLE';
                                const isClaimed = item.status === 'CLAIMED';
                                const isUsed = item.status === 'USED';
                                const isReusable = isReusableVoucher(item);
                                const isFixedQuota = !isReusable && isFixedQuotaVoucher(item);
                                const isSelected = selectedCodes.has(item.code);

                                const todayStr = new Date().toISOString().slice(0, 10);
                                const isExpired = item.expires_at ? item.expires_at < todayStr : false;
                                const isNearExpiry = item.expires_at && !isExpired ? (
                                    new Date(item.expires_at).getTime() - new Date(todayStr).getTime() <= 3 * 24 * 60 * 60 * 1000
                                ) : false;

                                return (
                                    <tr key={item.id} className={`hover:bg-slate-50/70 transition ${isSelected ? 'bg-blue-50/50' : ''}`}>
                                        {/* Checkbox chọn dòng */}
                                        <td className="py-2 px-1.5 text-center">
                                            <input
                                                id={`voucher-select-${item.code}`}
                                                name={`voucher_select_${item.code}`}
                                                type="checkbox"
                                                aria-label={`Chọn mã voucher ${item.code}`}
                                                checked={isSelected}
                                                onChange={() => toggleSelectCode(item.code)}
                                                className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                            />
                                        </td>

                                        <td className="py-2 px-1 text-center font-mono text-[11px] text-slate-500">
                                            #{idx + 1}
                                        </td>

                                        {/* Mã voucher + click copy */}
                                        <td className="py-2 px-1.5 whitespace-nowrap">
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(item.code)}
                                                    className="font-mono font-black text-xs text-slate-900 hover:text-emerald-700 transition cursor-pointer flex items-center gap-1 group"
                                                    title="Bấm để copy mã"
                                                >
                                                    <span>{item.code}</span>
                                                    {copiedCode === item.code ? (
                                                        <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                                    ) : (
                                                        <Copy className="w-3 h-3 text-slate-500 group-hover:text-slate-700 shrink-0" aria-hidden="true" />
                                                    )}
                                                </button>
                                            </div>
                                        </td>

                                        {/* Chương trình & Điều kiện áp dụng */}
                                        <td className="py-2 px-1.5 max-w-[148px]">
                                            <div className="font-bold text-slate-800 truncate flex items-center gap-1" title={item.campaign_name}>
                                                <span className="truncate">{item.campaign_name}</span>
                                                {item.program_code && (
                                                    <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300 shrink-0">
                                                        {item.program_code}
                                                    </span>
                                                )}
                                                {isReusable && (
                                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-300 inline-flex items-center gap-0.5 shrink-0" title="Mã dùng lặp suốt chương trình">
                                                        <Repeat className="w-2.5 h-2.5 text-blue-700" aria-hidden="true" />
                                                        <span>Lặp</span>
                                                    </span>
                                                )}
                                                {isFixedQuota && (
                                                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 shrink-0" title="SL cố định: hết là kết thúc, reset mã chưa dùng sẽ mở lại">
                                                        SL cố định
                                                    </span>
                                                )}
                                                {isCampaignHidden(campaignStatuses, item.campaign_name, item.denomination, item.program_code) && (
                                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 border border-slate-300 inline-flex items-center gap-0.5 shrink-0" title="Loại PMH / Chương trình này đã được ẩn">
                                                        <EyeOff className="w-2.5 h-2.5 text-slate-600" aria-hidden="true" />
                                                        <span>Đã ẩn</span>
                                                    </span>
                                                )}
                                            </div>
                                            {item.description ? (
                                                <div className="mt-0.5 space-y-0.5" title={item.description}>
                                                    {parseConditionLines(item.description).map((cond, cIdx) => (
                                                        <div key={cIdx} className="text-[9.5px] font-medium text-amber-950 flex items-start gap-1 leading-tight">
                                                            <span className="text-amber-700 font-bold shrink-0">•</span>
                                                            <span className="truncate max-w-[136px]">{cond}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </td>

                                        {/* Mệnh giá / Giảm theo % */}
                                        <td className="py-2 px-1.5 text-right whitespace-nowrap">
                                            {(() => {
                                                const pct = getVoucherDiscountPercent(item);
                                                const hot = getDiscountHotStyle(item.denomination, pct);
                                                return (
                                                    <div className="inline-flex flex-col items-end">
                                                        <span className={`inline-block font-mono font-black text-xs px-1.5 py-0.5 rounded border ${hot.badgeClass}`}>
                                                            {formatVoucherDiscount(item.denomination, pct)}
                                                        </span>
                                                        <span className="text-[9px] font-bold text-slate-500 mt-0.5">
                                                            {hot.tagIcon} {hot.label}
                                                        </span>
                                                    </div>
                                                );
                                            })()}
                                        </td>

                                        {/* Hạn Dùng */}
                                        <td className="py-2 px-1.5 text-center whitespace-nowrap">
                                            {item.expires_at ? (
                                                <div className="space-y-0.5">
                                                    <span className={`inline-block font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded ${
                                                        isExpired
                                                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                                            : isNearExpiry
                                                            ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                                            : 'bg-slate-100 text-slate-700'
                                                    }`}>
                                                        {formatDate(item.expires_at)}
                                                    </span>
                                                    {isExpired && item.status !== 'USED' && (
                                                        <div className="text-[9px] font-black text-rose-600 uppercase">Quá hạn</div>
                                                    )}
                                                    {!isExpired && isNearExpiry && item.status !== 'USED' && (
                                                        <div className="text-[9px] font-bold text-amber-800">Sắp hết hạn</div>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-slate-500 text-[10.5px]">-</span>
                                            )}
                                        </td>

                                        {/* Trạng thái */}
                                        <td className="py-2 px-1.5 text-center whitespace-nowrap">
                                            {isReusable && !isExpired ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-900 border border-blue-200">
                                                    <Repeat className="w-2.5 h-2.5 text-blue-700" aria-hidden="true" />
                                                    <span>Dùng Lặp</span>
                                                </span>
                                            ) : isAvailable ? (
                                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">
                                                    Khả Dụng
                                                </span>
                                            ) : isClaimed ? (
                                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900">
                                                    Đã Cấp (Chưa Dùng)
                                                </span>
                                            ) : isUsed ? (
                                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-800">
                                                    Đã Dùng
                                                </span>
                                            ) : (
                                                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                                    Hết Hạn
                                                </span>
                                            )}
                                        </td>

                                        {/* Thông Tin Thao Tác & Người Nhận (Kèm Thời Gian Nhập Kho) */}
                                        <td className="py-2 px-1.5 max-w-[225px]">
                                            {(() => {
                                                const importMeta = getImportMeta(item.created_at);
                                                return item.claimed_by_name ? (
                                                    <div className="text-[11px] space-y-1">
                                                        {/* Tên nhân viên & Mã NV */}
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-black text-slate-900">{item.claimed_by_name}</span>
                                                            <span className="text-slate-500 font-mono text-[10px]">({item.claimed_by_id})</span>
                                                        </div>

                                                        {/* Tên ST của user thao tác */}
                                                        {item.claimed_by_store ? (
                                                            <div
                                                                className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded max-w-[165px] truncate"
                                                                title={`ST thao tác: ${item.claimed_by_store}`}
                                                            >
                                                                <span className="shrink-0">🏪</span>
                                                                <span className="truncate">{getShortStoreName(item.claimed_by_store)}</span>
                                                            </div>
                                                        ) : (
                                                            <div className="text-[10px] text-slate-500 italic">Chưa rõ ST</div>
                                                        )}

                                                        {/* Mã đơn hàng & Thời gian cấp */}
                                                        <div className="flex items-center gap-2 flex-wrap text-[10.5px]">
                                                            {item.order_id && (
                                                                <span className="text-blue-800 font-mono font-bold">
                                                                    Đơn: {item.order_id}
                                                                </span>
                                                            )}
                                                            {item.claimed_at && (
                                                                <span className="text-slate-600 text-[10px] flex items-center gap-0.5" title={`Thời gian cấp: ${formatDateTime(item.claimed_at, true)}`}>
                                                                    <Clock className="w-3 h-3 text-slate-500 inline shrink-0" aria-hidden="true" />
                                                                    <span>
                                                                        Cấp: {formatDateTime(item.claimed_at)}
                                                                    </span>
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Thời gian nhập kho ban đầu */}
                                                        {item.created_at && (
                                                            <div className="text-[9.5px] text-slate-500 flex items-center gap-1 pt-0.5 border-t border-slate-100 font-mono" title={`Thời điểm nhập kho: ${formatDateTime(item.created_at, true)}`}>
                                                                <Clock className="w-2.5 h-2.5 text-slate-500 shrink-0" aria-hidden="true" />
                                                                <span>Nhập kho: {formatDateTime(item.created_at)}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="text-[11px] space-y-1">
                                                        {/* Cụm / Kho & Người nạp */}
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="inline-block text-[10px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                                                🏢 {item.store_name === 'Toàn Cụm' || item.store_name === 'Toàn Cụm ST' ? 'Kho Toàn Cụm' : getShortStoreName(item.store_name)}
                                                            </span>
                                                            {item.created_by && (
                                                                <div className="text-[10px] text-slate-600 font-medium">
                                                                    Nạp bởi: <strong className="text-slate-800">{item.created_by}</strong>
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* THỜI GIAN THAO TÁC NHẬP KHO */}
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <div
                                                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono font-bold ${
                                                                    importMeta.isToday
                                                                        ? 'bg-amber-50 text-amber-900 border border-amber-300'
                                                                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                                                                }`}
                                                                title={`Thời gian thao tác nhập kho: ${item.created_at ? formatDateTime(item.created_at, true) : 'Chưa ghi nhận'}`}
                                                            >
                                                                <Clock className="w-3 h-3 text-emerald-700 shrink-0" aria-hidden="true" />
                                                                <span>
                                                                    {item.created_at ? formatDateTime(item.created_at) : 'Chưa ghi nhận'}
                                                                </span>
                                                            </div>

                                                            {/* Huy hiệu nạp mới */}
                                                            {importMeta.isWithin24h && (
                                                                <span
                                                                    className="inline-flex items-center gap-0.5 text-[9.5px] font-black text-emerald-900 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded-full"
                                                                    title="Mã vừa được nhập kho gần đây"
                                                                >
                                                                    ✨ {importMeta.relText || 'Mới nạp'}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {isReusable && (
                                                            <div className="text-[10px] font-bold text-blue-800 flex items-center gap-1">
                                                                <Repeat className="w-3 h-3 shrink-0" aria-hidden="true" />
                                                                <span>Không lưu lịch sử cấp</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })()}
                                        </td>

                                        {/* Thao tác */}
                                        <td className="py-2 px-1.5 text-right whitespace-nowrap">
                                            <div className="flex items-center justify-end gap-1">
                                                {/* Nút chỉnh sửa mã - luôn hiển thị */}
                                                {onEditVoucher && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onEditVoucher(item)}
                                                        className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[10.5px] font-black transition cursor-pointer flex items-center gap-1 shadow-sm active:scale-95 whitespace-nowrap"
                                                        title="Sửa mã này: Đổi mệnh giá, chương trình, HSD, kho..."
                                                    >
                                                        <Pencil className="w-3 h-3 text-blue-700" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                )}
                                                {!isReusable && isClaimed && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onResetVoucher(item.code)}
                                                        className="px-2 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-black transition cursor-pointer flex items-center gap-1 shadow-sm whitespace-nowrap"
                                                        title="Reset mã này về danh sách chờ khả dụng"
                                                    >
                                                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                                        <span>Reset</span>
                                                    </button>
                                                )}
                                                {!isReusable && isClaimed && onMarkUsed && (
                                                    <button
                                                        type="button"
                                                        onClick={() => onMarkUsed(item.code)}
                                                        className="px-2 py-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[10px] font-bold transition cursor-pointer flex items-center gap-1 whitespace-nowrap"
                                                        title="Xác nhận mã đã thanh toán xong"
                                                    >
                                                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                                        <span>Đã Dùng</span>
                                                    </button>
                                                )}
                                                {onDeleteVoucher && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (window.confirm(`Bạn có chắc muốn XÓA VĨNH VIỄN mã voucher "${item.code}" (${item.campaign_name} - ${formatVoucherDiscount(item.denomination, getVoucherDiscountPercent(item))}) khỏi kho?`)) {
                                                                onDeleteVoucher(item.code);
                                                            }
                                                        }}
                                                        aria-label={`Xóa mã voucher ${item.code}`}
                                                        className="p-1 rounded bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 transition cursor-pointer shrink-0"
                                                        title="Xóa mã voucher này khỏi hệ thống"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Phân trang / Nạp thêm 20 mã tiếp theo */}
            {filteredList.length > 0 && (
                <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="text-slate-600 font-medium text-center sm:text-left">
                        Đang hiển thị <span className="font-black text-slate-900">{displayedList.length}</span> / <span className="font-black text-slate-900">{filteredList.length}</span> mã voucher mới nhất
                        {visibleCount < filteredList.length && (
                            <span className="text-slate-500 ml-1">
                                (còn {filteredList.length - visibleCount} mã chưa hiển thị)
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap justify-center">
                        {visibleCount < filteredList.length && (
                            <button
                                type="button"
                                onClick={() => setVisibleCount(prev => Math.min(prev + 20, filteredList.length))}
                                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 active:scale-[0.98] text-white rounded-xl font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer text-xs"
                            >
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Nạp thêm 20 mã tiếp theo</span>
                                <span className="bg-emerald-800 text-[10.5px] px-2 py-0.5 rounded-full font-black">
                                    +{Math.min(20, filteredList.length - visibleCount)}
                                </span>
                            </button>
                        )}
                        {visibleCount < filteredList.length && (
                            <button
                                type="button"
                                onClick={() => setVisibleCount(filteredList.length)}
                                className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl font-bold transition cursor-pointer text-xs shadow-sm"
                                title="Hiển thị tất cả mã voucher thỏa mãn bộ lọc"
                            >
                                Xem tất cả ({filteredList.length})
                            </button>
                        )}
                        {visibleCount > 20 && (
                            <button
                                type="button"
                                onClick={() => setVisibleCount(20)}
                                className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 rounded-xl font-medium transition cursor-pointer text-xs flex items-center gap-1"
                                title="Thu gọn danh sách về 20 mã mới nhất"
                            >
                                <ChevronUp className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                <span>Thu gọn về 20 mã</span>
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
