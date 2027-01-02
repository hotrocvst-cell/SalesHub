import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Upload, Check, AlertCircle, Layers, Calendar, Store, Shield, Copy, ChevronDown, ChevronUp, Repeat } from 'lucide-react';
import { importVouchers, getDefaultExpiryDate, getVoucherDiscountPercent, extractClusterStoresFromNote } from '../services/voucherService';
import { formatDate, getShortStoreName } from '../../../core/lib/formatters';
import { getDenominationHotStyle, getDiscountHotStyle, formatCurrency, formatVoucherDiscount, parseCurrencyInput } from '../voucherFormatters';
import type { VoucherItem } from '../types';
import VoucherAutoFetchPanel from './VoucherAutoFetchPanel';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    currentStoreName?: string;
    currentUserDisplayName: string;
    existingCampaigns: string[];
    existingVouchers?: VoucherItem[];
    allowedStores?: Array<{ name: string; id?: string }>;
    accessibleStores?: string[];
    isAdmin?: boolean;
    onSuccess: (addedCount: number, duplicateCount: number, cloudWarning?: string) => void;
    presetCampaignName?: string;
    presetProgramCode?: string;
    presetDenomination?: number;
    presetDescription?: string;
    presetCodes?: string[];
    quickTopUpOnly?: boolean;
}

const COMMON_DENOMINATIONS = [50000, 100000, 200000, 500000, 1000000, 2000000, 3000000];
const COMMON_PERCENTS = [5, 10, 15, 20, 25, 30, 50];

export default function VoucherImportModal({
    isOpen,
    onClose,
    currentUserDisplayName,
    existingCampaigns,
    existingVouchers = [],
    allowedStores = [],
    accessibleStores = [],
    isAdmin = false,
    onSuccess,
    presetCampaignName,
    presetProgramCode,
    presetDenomination,
    presetDescription,
    presetCodes,
    quickTopUpOnly = false
}: Props) {
    // Phạm vi áp dụng: 'CLUSTER' (toàn cụm của user), hoặc tên một ST cụ thể
    const [scopeType, setScopeType] = useState<string>('CLUSTER');
    const [campaignName, setCampaignName] = useState<string>('');
    const [customCampaign, setCustomCampaign] = useState<string>('');
    const [programCode, setProgramCode] = useState<string>('');
    const [discountType, setDiscountType] = useState<'FIXED_AMOUNT' | 'PERCENT'>('FIXED_AMOUNT');
    const [denomination, setDenomination] = useState<number>(50000);
    const [discountPercent, setDiscountPercent] = useState<number>(10);
    const [description, setDescription] = useState<string>('');
    const [expiresAt, setExpiresAt] = useState<string>(getDefaultExpiryDate());
    const [usageMode, setUsageMode] = useState<'SINGLE_USE' | 'REUSABLE'>('SINGLE_USE');
    const [isFixedQuota, setIsFixedQuota] = useState<boolean>(false);
    const [singleCode, setSingleCode] = useState<string>('');
    const [rawCodesText, setRawCodesText] = useState<string>('');
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [errorMsg, setErrorMsg] = useState<string>('');
    const [showDuplicateDetails, setShowDuplicateDetails] = useState<boolean>(false);
    const [isDuplicateCopied, setIsDuplicateCopied] = useState<boolean>(false);
    const formRef = useRef<HTMLFormElement | null>(null);
    const [pendingAutoSubmit, setPendingAutoSubmit] = useState<boolean>(false);

    // Bản đồ tra cứu Mã Định Danh PMH đã tồn tại trong kho để tránh tạo trùng
    const existingProgramCodeMap = useMemo(() => {
        const map = new Map<string, { programCode: string; campaignName: string; denomination: number; discountPercent?: number; count: number }>();
        existingVouchers.forEach(v => {
            const pCode = (v.program_code || '').trim().toUpperCase();
            if (!pCode) return;
            const existing = map.get(pCode);
            if (existing) {
                existing.count += 1;
            } else {
                map.set(pCode, {
                    programCode: pCode,
                    campaignName: v.campaign_name.trim(),
                    denomination: Number(v.denomination) || 0,
                    discountPercent: getVoucherDiscountPercent(v),
                    count: 1
                });
            }
        });
        return map;
    }, [existingVouchers]);

    React.useEffect(() => {
        if (isOpen) {
            if (presetCampaignName) {
                if (existingCampaigns.includes(presetCampaignName)) {
                    setCampaignName(presetCampaignName);
                    setCustomCampaign('');
                } else {
                    setCampaignName('NEW');
                    setCustomCampaign(presetCampaignName);
                }
            }
            if (presetDenomination && presetDenomination > 0) {
                setDenomination(presetDenomination);
            }
            setProgramCode(presetProgramCode ? presetProgramCode.trim().toUpperCase() : '');

            if (presetDescription) {
                setDescription(presetDescription);
            } else if (!presetCampaignName) {
                setDescription('');
            }

            if (presetCodes && presetCodes.length > 0) {
                setRawCodesText(presetCodes.join('\n'));
            }

            if (quickTopUpOnly && presetCampaignName) {
                const targetCode = (presetProgramCode || '').trim().toUpperCase();
                const sample = existingVouchers.find(v => {
                    if (v.campaign_name.trim() !== presetCampaignName.trim()) return false;
                    if (targetCode) {
                        return (v.program_code || '').trim().toUpperCase() === targetCode;
                    }
                    return (Number(v.denomination) || 0) === (Number(presetDenomination) || 0);
                });
                if (sample) {
                    const samplePercent = getVoucherDiscountPercent(sample);
                    if (samplePercent && samplePercent > 0) {
                        setDiscountType('PERCENT');
                        setDiscountPercent(samplePercent);
                        setDenomination(0);
                    } else {
                        setDiscountType('FIXED_AMOUNT');
                        setDenomination(Number(sample.denomination) || presetDenomination || 50000);
                    }
                    if (sample.expires_at) setExpiresAt(sample.expires_at.slice(0, 10));
                    if (sample.description && !presetDescription) setDescription(sample.description);
                    setIsFixedQuota(Boolean(sample.is_fixed_quota));
                    setUsageMode('SINGLE_USE');
                    const sampleClusters = extractClusterStoresFromNote(sample.note);
                    if (sampleClusters.length > 0) {
                        setScopeType('CLUSTER');
                    } else if (sample.store_name && sample.store_name !== 'Toàn Cụm ST') {
                        setScopeType(sample.store_name);
                    } else if (isAdmin) {
                        setScopeType('ALL_GLOBAL');
                    }
                }
            }
        }
    }, [isOpen, presetCampaignName, presetProgramCode, presetDenomination, presetDescription, presetCodes, existingCampaigns, quickTopUpOnly, existingVouchers, isAdmin]);

    // Danh sách ST trong cụm của người dùng
    const clusterStoreNames = useMemo(() => {
        if (allowedStores && allowedStores.length > 0) {
            return allowedStores.map(s => s.name);
        }
        if (accessibleStores && accessibleStores.length > 0) {
            return accessibleStores;
        }
        return [];
    }, [allowedStores, accessibleStores]);

    // Tách và chuẩn hóa danh sách mã (nếu REUSABLE thì chỉ lấy 1 mã duy nhất)
    const parsedCodes = useMemo(() => {
        if (usageMode === 'REUSABLE') {
            const clean = singleCode.trim().toUpperCase();
            return clean ? [clean] : [];
        }
        if (!rawCodesText.trim()) return [];
        const lines = rawCodesText.split('\n');
        const set = new Set<string>();
        lines.forEach(l => {
            const clean = l.trim().toUpperCase();
            if (clean) set.add(clean);
        });
        return Array.from(set);
    }, [usageMode, singleCode, rawCodesText]);

    // Bản đồ tra cứu mã đã tồn tại trong kho
    const existingCodeMap = useMemo(() => {
        const map = new Map<string, VoucherItem>();
        existingVouchers.forEach(v => {
            const clean = v.code.trim().toUpperCase();
            if (clean) map.set(clean, v);
        });
        return map;
    }, [existingVouchers]);

    // Phân loại mã nhập vào thành: Mã trùng và Mã hợp lệ
    const { duplicateCodes, validCodes } = useMemo(() => {
        const dups: Array<{ code: string; existing: VoucherItem }> = [];
        const valids: string[] = [];
        parsedCodes.forEach(code => {
            const found = existingCodeMap.get(code);
            if (found) {
                dups.push({ code, existing: found });
            } else {
                valids.push(code);
            }
        });
        return { duplicateCodes: dups, validCodes: valids };
    }, [parsedCodes, existingCodeMap]);

    const cleanProgramCode = programCode.trim().toUpperCase();
    const cleanPresetProgramCode = (presetProgramCode || '').trim().toUpperCase();
    const duplicateProgramCodeInfo = useMemo(() => {
        if (!cleanProgramCode) return null;
        // Nếu đang mở từ nút "Nạp Thêm" của chính mã định danh này thì cho phép nạp tiếp
        if (cleanPresetProgramCode && cleanProgramCode === cleanPresetProgramCode) return null;
        return existingProgramCodeMap.get(cleanProgramCode) || null;
    }, [cleanProgramCode, cleanPresetProgramCode, existingProgramCodeMap]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !isSubmitting) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, isSubmitting, onClose]);

    // Cầu nối nhận danh sách mã PMH tự động từ Chrome Extension / Userscript (SalesHub PMH Sync)
    useEffect(() => {
        if (!isOpen) return;
        const handleExtensionCodes = (e: Event) => {
            const customEvent = e as CustomEvent<{ codes?: string[]; autoSubmit?: boolean }>;
            const incoming = Array.isArray(customEvent.detail?.codes)
                ? customEvent.detail.codes.map(c => String(c || '').trim().toUpperCase()).filter(Boolean)
                : [];
            if (incoming.length === 0) return;
            setErrorMsg('');
            setUsageMode('SINGLE_USE');
            setRawCodesText(prev => {
                const existingLines = prev
                    .split('\n')
                    .map(l => l.trim().toUpperCase())
                    .filter(Boolean);
                const merged = Array.from(new Set([...existingLines, ...incoming]));
                return merged.join('\n');
            });
            if (customEvent.detail?.autoSubmit) {
                setPendingAutoSubmit(true);
            }
        };
        window.addEventListener('saleshub:pmh-codes-received', handleExtensionCodes);
        return () => window.removeEventListener('saleshub:pmh-codes-received', handleExtensionCodes);
    }, [isOpen]);

    // Tự động bấm Xác Nhận Nạp khi Userscript trả mã về và user đã bật tùy chọn tự nạp
    useEffect(() => {
        if (!pendingAutoSubmit) return;
        setPendingAutoSubmit(false);
        if (validCodes.length > 0 && duplicateCodes.length === 0 && !duplicateProgramCodeInfo && !isSubmitting) {
            formRef.current?.requestSubmit();
        }
    }, [pendingAutoSubmit, validCodes.length, duplicateCodes.length, duplicateProgramCodeInfo, isSubmitting]);

    if (!isOpen) return null;

    const effectiveCampaign = (campaignName === 'NEW' ? customCampaign : campaignName).trim();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');

        if (!effectiveCampaign) {
            setErrorMsg('Vui lòng chọn hoặc nhập tên chương trình áp dụng mã voucher!');
            return;
        }

        if (!cleanProgramCode) {
            setErrorMsg('Vui lòng nhập Mã Định Danh PMH (VD: ICT100, OPPO100)!');
            return;
        }

        if (duplicateProgramCodeInfo) {
            setErrorMsg(
                `Mã định danh "${cleanProgramCode}" đã tồn tại trong kho (CT: ${duplicateProgramCodeInfo.campaignName} • ${formatVoucherDiscount(duplicateProgramCodeInfo.denomination, duplicateProgramCodeInfo.discountPercent)}). Vui lòng đặt mã định danh khác!`
            );
            return;
        }

        if (discountType === 'PERCENT') {
            if (!discountPercent || isNaN(discountPercent) || discountPercent <= 0 || discountPercent > 100) {
                setErrorMsg('Phần trăm giảm giá phải lớn hơn 0% và tối đa 100%!');
                return;
            }
        } else if (denomination <= 0) {
            setErrorMsg('Mệnh giá voucher phải lớn hơn 0đ!');
            return;
        }

        if (!expiresAt) {
            setErrorMsg('Vui lòng chọn ngày hết hạn sử dụng cho mã voucher!');
            return;
        }

        if (parsedCodes.length === 0) {
            setErrorMsg('Vui lòng nhập ít nhất 1 mã voucher vào ô danh sách!');
            return;
        }

        if (validCodes.length === 0) {
            setErrorMsg('Tất cả các mã vừa nhập đều đã tồn tại trong kho! Vui lòng kiểm tra lại danh sách mã.');
            return;
        }

        // Xác định store_name và cluster_stores
        let targetStoreName: string;
        let targetClusterStores: string[] | undefined;

        if (scopeType === 'CLUSTER') {
            // Nạp cho Toàn Cụm của Quản lý: Lấy ST đầu tiên làm đại diện và gắn danh sách cả Cụm
            targetStoreName = clusterStoreNames[0] || 'Toàn Cụm ST';
            targetClusterStores = clusterStoreNames.length > 0 ? clusterStoreNames : undefined;
        } else if (scopeType === 'ALL_GLOBAL' && isAdmin) {
            // Chỉ dành cho Admin tối cao nạp toàn quốc
            targetStoreName = 'Toàn Cụm ST';
            targetClusterStores = undefined;
        } else {
            // Nạp riêng cho 1 ST cụ thể
            targetStoreName = scopeType;
            targetClusterStores = undefined;
        }

        setIsSubmitting(true);
        try {
            const res = await importVouchers({
                store_name: targetStoreName,
                cluster_stores: targetClusterStores,
                campaign_name: effectiveCampaign,
                program_code: programCode.trim().toUpperCase() || undefined,
                denomination: discountType === 'PERCENT' ? 0 : denomination,
                discount_percent: discountType === 'PERCENT' ? discountPercent : undefined,
                description: description.trim() || undefined,
                expires_at: expiresAt,
                codes: validCodes,
                is_reusable: usageMode === 'REUSABLE',
                is_fixed_quota: usageMode === 'SINGLE_USE' && isFixedQuota,
                created_by: currentUserDisplayName
            });

            if (!res.success) {
                setErrorMsg(res.error || 'Lỗi khi nạp mã');
                return;
            }

            onSuccess(res.addedCount, res.duplicateCount, res.cloudWarning);
            setRawCodesText('');
            setSingleCode('');
            setUsageMode('SINGLE_USE');
            setIsFixedQuota(false);
            setDiscountType('FIXED_AMOUNT');
            onClose();
        } catch (err: any) {
            setErrorMsg(err.message || 'Lỗi không xác định');
        } finally {
            setIsSubmitting(false);
        }
    };

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="voucher-import-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => !isSubmitting && onClose()}
        >
            <div
                className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="bg-emerald-700 px-5 py-4 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Plus className="w-5 h-5 text-amber-300" aria-hidden="true" />
                        <div>
                            <h3 id="voucher-import-modal-title" className="font-black text-sm uppercase tracking-wide">
                                {quickTopUpOnly ? 'Nạp Thêm Mã PMH' : 'Nạp Mã Voucher Mới Vào Kho'}
                            </h3>
                            <div className="text-[11px] text-emerald-100">
                                {quickTopUpOnly ? (
                                    <span>
                                        <strong>{effectiveCampaign || presetCampaignName}</strong>
                                        {cleanProgramCode ? ` • ${cleanProgramCode}` : ''}
                                        {' • '}
                                        {formatVoucherDiscount(discountType === 'PERCENT' ? 0 : denomination, discountType === 'PERCENT' ? discountPercent : undefined)}
                                    </span>
                                ) : (
                                    <span>Quản lý: <strong>{currentUserDisplayName}</strong></span>
                                )}
                            </div>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSubmitting}
                        aria-label="Đóng hộp thoại nạp mã mới"
                        className="p-1.5 rounded-xl hover:bg-emerald-800 text-white transition cursor-pointer disabled:opacity-50"
                    >
                        <X className="w-5 h-5" aria-hidden="true" />
                    </button>
                </div>

                {/* Form Body */}
                <form ref={formRef} onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs">
                    {errorMsg && (
                        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-center gap-2 font-bold">
                            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{errorMsg}</span>
                        </div>
                    )}

                    {!quickTopUpOnly && (
                        <>
                    {/* 0. PHÂN QUYỀN SỬ DỤNG THEO CỤM (BẢO VỆ RIÊNG TƯ) */}
                    <div className="bg-emerald-50/90 border border-emerald-200 rounded-2xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                            <label htmlFor="voucher-import-scope-select" className="font-black text-emerald-950 flex items-center gap-1.5 cursor-pointer">
                                <Shield className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                                <span>Phạm Vi Phân Quyền Cụm &amp; Riêng Tư:</span>
                            </label>
                            <span className="text-[10px] bg-emerald-200/90 text-emerald-900 px-2 py-0.5 rounded-full font-bold">
                                Bảo Vệ Dữ Liệu
                            </span>
                        </div>

                        <select
                            id="voucher-import-scope-select"
                            name="voucher_import_scope"
                            value={scopeType}
                            onChange={(e) => setScopeType(e.target.value)}
                            className="w-full bg-white border border-emerald-300 rounded-xl p-2 font-bold text-slate-900 focus:outline-emerald-600 cursor-pointer text-xs"
                        >
                            {clusterStoreNames.length > 1 && (
                                <option value="CLUSTER">
                                    🏢 Toàn Cụm Của Tôi ({clusterStoreNames.length} ST - Dùng chung nội bộ cụm)
                                </option>
                            )}
                            {clusterStoreNames.map(name => (
                                <option key={name} value={name}>
                                    🏪 Riêng ST: {getShortStoreName(name)}
                                </option>
                            ))}
                            {isAdmin && (
                                <option value="ALL_GLOBAL">
                                    🌐 Toàn Hệ Thống (Tất Cả Cụm - Dành riêng Admin)
                                </option>
                            )}
                        </select>

                        <p className="text-[10.5px] text-emerald-800 leading-relaxed">
                            {scopeType === 'CLUSTER'
                                ? `Mã chỉ cấp cho nhân viên thuộc ${clusterStoreNames.length} ST trong cụm của bạn. Các cụm khác hoàn toàn không thể xem hoặc lấy mã.`
                                : scopeType === 'ALL_GLOBAL'
                                    ? 'Mã dùng chung cho toàn bộ nhân viên trên toàn quốc.'
                                    : `Mã chỉ dành riêng cho nhân viên tại ST ${getShortStoreName(scopeType)}.`}
                        </p>
                    </div>

                    {/* 1. Chọn Chương Trình */}
                    <div>
                        <label htmlFor="voucher-import-campaign" className="block text-[11px] font-black uppercase text-slate-700 mb-1.5 cursor-pointer">
                            1. Chương Trình Áp Dụng <span className="text-rose-500">*</span>
                        </label>
                        <select
                            id="voucher-import-campaign"
                            name="voucher_import_campaign"
                            value={campaignName}
                            onChange={(e) => {
                                setCampaignName(e.target.value);
                            }}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-bold text-slate-800 focus:outline-emerald-600 cursor-pointer"
                        >
                            <option value="">-- Chọn chương trình --</option>
                            {existingCampaigns.map(c => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                            <option value="NEW">➕ Thêm chương trình mới...</option>
                        </select>

                        {campaignName === 'NEW' && (
                            <input
                                id="voucher-import-custom-campaign"
                                name="voucher_import_custom_campaign"
                                type="text"
                                aria-label="Tên chương trình mới"
                                value={customCampaign}
                                onChange={(e) => {
                                    setCustomCampaign(e.target.value);
                                }}
                                placeholder="Nhập tên chương trình mới (vd: Đồng Hồ Thông Minh, Gia Dụng Sunhouse...)"
                                className="mt-2 w-full bg-white border border-emerald-300 rounded-xl p-2.5 font-bold text-slate-900 focus:outline-emerald-600"
                                autoFocus
                            />
                        )}
                    </div>

                    {/* 1b. Mã định danh biến thể PMH (bắt buộc, double check chống trùng mã định danh) */}
                    <div>
                        <label htmlFor="voucher-import-program-code" className="block text-[11px] font-black uppercase text-slate-700 mb-1.5 cursor-pointer">
                            Mã Định Danh PMH <span className="text-rose-500">*</span> <span className="text-slate-500 font-semibold normal-case">(Bắt buộc • VD: ICT100, OPPO100)</span>
                        </label>
                        <input
                            id="voucher-import-program-code"
                            name="voucher_import_program_code"
                            type="text"
                            value={programCode}
                            onChange={(e) => {
                                setProgramCode(e.target.value.toUpperCase());
                            }}
                            placeholder="VD: ICT100 (All ICT) hoặc OPPO100 (Chỉ OPPO)..."
                            className={`w-full border rounded-xl p-2.5 font-mono font-bold text-slate-900 uppercase focus:bg-white ${
                                duplicateProgramCodeInfo
                                    ? 'bg-rose-50 border-rose-400 focus:outline-rose-600'
                                    : 'bg-slate-50 border-slate-200 focus:outline-emerald-600'
                            }`}
                            required
                        />
                        {duplicateProgramCodeInfo && (
                            <div className="mt-1.5 p-2.5 bg-rose-50 border border-rose-300 rounded-xl text-[11px] text-rose-900 flex items-start gap-2 font-bold">
                                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                                <span>
                                    Mã định danh <strong className="font-mono">{duplicateProgramCodeInfo.programCode}</strong> đã tồn tại trong kho
                                    (CT: <strong>{duplicateProgramCodeInfo.campaignName}</strong> • Giá trị: <strong>{formatVoucherDiscount(duplicateProgramCodeInfo.denomination, duplicateProgramCodeInfo.discountPercent)}</strong> • {duplicateProgramCodeInfo.count} mã).
                                    Vui lòng nhập mã định danh mới hoặc dùng nút <strong>Nạp Thêm</strong> trên bảng tồn kho để bổ sung mã!
                                </span>
                            </div>
                        )}
                    </div>

                    {/* 2. Chọn Mệnh Giá / Giảm Theo % */}
                    <div className="space-y-2">
                        <span className="block text-[11px] font-black uppercase text-slate-700">
                            2. Giá Trị Ưu Đãi PMH <span className="text-rose-500">*</span>
                        </span>

                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                            <button
                                type="button"
                                onClick={() => setDiscountType('FIXED_AMOUNT')}
                                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                    discountType === 'FIXED_AMOUNT'
                                        ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Số tiền cố định (VNĐ)
                            </button>
                            <button
                                type="button"
                                onClick={() => setDiscountType('PERCENT')}
                                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                    discountType === 'PERCENT'
                                        ? 'bg-indigo-700 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-indigo-800'
                                }`}
                            >
                                Giảm theo %
                            </button>
                        </div>

                        {discountType === 'PERCENT' ? (
                            <div className="space-y-2">
                                <div className="flex flex-wrap gap-1.5">
                                    {COMMON_PERCENTS.map(pct => {
                                        const hot = getDiscountHotStyle(0, pct);
                                        const isSelected = discountPercent === pct;
                                        return (
                                            <button
                                                key={pct}
                                                type="button"
                                                onClick={() => setDiscountPercent(pct)}
                                                className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-black transition cursor-pointer border ${
                                                    isSelected
                                                        ? hot.activeClass
                                                        : `${hot.bgClass} ${hot.textClass} ${hot.borderClass} hover:opacity-90`
                                                }`}
                                            >
                                                -{pct}%
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="flex items-center gap-2">
                                    <label htmlFor="voucher-import-percent" className="text-slate-600 font-bold shrink-0 text-xs cursor-pointer">
                                        Tỷ lệ % tùy chỉnh:
                                    </label>
                                    <div className="relative flex-1">
                                        <input
                                            id="voucher-import-percent"
                                            name="voucher_import_percent"
                                            type="number"
                                            min="0.1"
                                            max="100"
                                            step="0.5"
                                            value={discountPercent || ''}
                                            onChange={(e) => setDiscountPercent(parseFloat(e.target.value) || 0)}
                                            placeholder="VD: 10"
                                            className="w-full bg-indigo-50/40 border border-indigo-300 rounded-xl py-2 pl-3 pr-10 font-mono font-black text-sm text-slate-900 focus:bg-white focus:outline-indigo-600"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 font-black text-indigo-700 text-xs">
                                            %
                                        </span>
                                    </div>
                                </div>
                                <p className="text-[10.5px] text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-xl px-2.5 py-1.5 font-semibold">
                                    PMH không có mệnh giá cố định, hiển thị là <strong>Giảm {discountPercent || 0}%</strong> trên thẻ cấp mã và bảng tồn kho.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="flex flex-wrap gap-1.5">
                                    {COMMON_DENOMINATIONS.map(d => {
                                        const hot = getDenominationHotStyle(d);
                                        const isSelected = denomination === d;
                                        return (
                                            <button
                                                key={d}
                                                type="button"
                                                onClick={() => {
                                                    setDenomination(d);
                                                }}
                                                className={`px-2.5 py-1.5 rounded-xl font-mono text-xs font-black transition cursor-pointer border flex items-center gap-1 ${isSelected
                                                    ? hot.activeClass
                                                    : `${hot.bgClass} ${hot.textClass} ${hot.borderClass} hover:opacity-90`
                                                    }`}
                                            >
                                                <span className="text-[10px]">{hot.tagIcon}</span>
                                                <span>{formatCurrency(d)}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                                <div className="flex items-center gap-2">
                                    <label htmlFor="voucher-import-denomination" className="text-slate-600 font-bold shrink-0 text-xs cursor-pointer">
                                        Mệnh giá tùy chỉnh:
                                    </label>
                                    <div className="relative flex-1">
                                        <input
                                            id="voucher-import-denomination"
                                            name="voucher_import_denomination"
                                            type="text"
                                            inputMode="numeric"
                                            value={denomination > 0 ? denomination.toLocaleString('vi-VN') : ''}
                                            onChange={(e) => {
                                                const parsed = parseCurrencyInput(e.target.value);
                                                setDenomination(parsed);
                                            }}
                                            placeholder="Nhập mệnh giá (VD: 50.000)..."
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-3 pr-12 font-mono font-black text-sm text-slate-900 focus:bg-white focus:outline-emerald-600"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 font-bold text-slate-500 text-xs">
                                            VNĐ
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* 3. Diễn Giải / Điều Kiện Sử Dụng Mệnh Giá (Nhiều dòng) */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                            <label htmlFor="voucher-import-description" className="text-[11px] font-black uppercase text-slate-700 cursor-pointer">
                                3. Diễn Giải / Điều Kiện Sử Dụng (Nhiều dòng)
                            </label>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-bold">
                                    Nhấn Enter để xuống dòng
                                </span>
                            </div>
                        </div>
                        <textarea
                            id="voucher-import-description"
                            name="voucher_import_description"
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Nhập các điều kiện áp dụng, mỗi dòng 1 điều kiện:&#10;• Áp dụng cho đơn từ 500.000đ&#10;• Chỉ áp dụng nhóm Gia Dụng & Phụ Kiện&#10;• Không áp dụng cùng CTKM khác"
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-bold text-xs text-slate-900 focus:bg-white focus:outline-emerald-600 placeholder:text-slate-500 font-sans leading-relaxed"
                        />
                        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                            <span>Bấm để thêm nhanh điều kiện xuống dòng:</span>
                            {description.trim() && (
                                <button
                                    type="button"
                                    onClick={() => setDescription('')}
                                    className="text-rose-600 hover:underline font-bold cursor-pointer"
                                >
                                    Xóa hết
                                </button>
                            )}
                        </div>
                        {/* Gợi ý điều kiện mẫu - tự động thêm xuống dòng */}
                        <div className="flex flex-wrap items-center gap-1 mt-1">
                            {['Đơn từ 300K', 'Đơn từ 1tr', 'Áp dụng NH', 'Áp dụng Model', 'Không áp dụng kèm KM khác', 'HSD đến ngày'].map(preset => (
                                <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setDescription(prev => {
                                        const clean = prev.trim();
                                        return clean ? `${clean}\n• ${preset}` : `• ${preset}`;
                                    })}
                                    className="text-[10px] font-semibold bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-600 px-2 py-0.5 rounded-lg border border-slate-200 transition cursor-pointer"
                                >
                                    + {preset}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* 4. Thời Hạn Sử Dụng (HSD) - Mặc định ngày cuối tháng */}
                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label htmlFor="voucher-import-expires" className="text-[11px] font-black uppercase text-slate-700 flex items-center gap-1.5 cursor-pointer">
                                <Calendar className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                                <span>4. Thời Hạn Sử Dụng (HSD)</span>
                                <span className="text-rose-500">*</span>
                            </label>
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                Mặc định: Cuối tháng hiện tại
                            </span>
                        </div>
                        <input
                            id="voucher-import-expires"
                            name="voucher_import_expires"
                            type="date"
                            value={expiresAt}
                            onChange={(e) => setExpiresAt(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-mono font-bold text-slate-900 focus:outline-emerald-600 cursor-pointer"
                            required
                        />
                        {/* Gợi ý chọn nhanh hạn dùng */}
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <button
                                type="button"
                                onClick={() => setExpiresAt(getDefaultExpiryDate())}
                                className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold transition border cursor-pointer ${expiresAt === getDefaultExpiryDate()
                                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                    }`}
                            >
                                📅 Cuối tháng này ({formatDate(getDefaultExpiryDate())})
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const now = new Date();
                                    const nextMonthEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0);
                                    const yyyy = nextMonthEnd.getFullYear();
                                    const mm = String(nextMonthEnd.getMonth() + 1).padStart(2, '0');
                                    const dd = String(nextMonthEnd.getDate()).padStart(2, '0');
                                    setExpiresAt(`${yyyy}-${mm}-${dd}`);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
                            >
                                📅 Cuối tháng sau
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const now = new Date();
                                    const threeMonthsEnd = new Date(now.getFullYear(), now.getMonth() + 4, 0);
                                    const yyyy = threeMonthsEnd.getFullYear();
                                    const mm = String(threeMonthsEnd.getMonth() + 1).padStart(2, '0');
                                    const dd = String(threeMonthsEnd.getDate()).padStart(2, '0');
                                    setExpiresAt(`${yyyy}-${mm}-${dd}`);
                                }}
                                className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100 transition cursor-pointer"
                            >
                                📅 3 tháng tới
                            </button>
                        </div>
                    </div>

                    {/* 5. Loại Mã & Danh Sách Mã Voucher */}
                    </>
                    )}
                    <div className="space-y-2.5">
                        {quickTopUpOnly && (
                            <VoucherAutoFetchPanel
                                mappingKey={cleanProgramCode || effectiveCampaign || presetCampaignName || ''}
                            />
                        )}
                        <div className="flex items-center justify-between flex-wrap gap-1.5">
                            <label htmlFor={usageMode === 'REUSABLE' ? 'voucher-import-single-code' : 'voucher-import-codes'} className="text-[11px] font-black uppercase text-slate-700 cursor-pointer">
                                {quickTopUpOnly
                                    ? 'Danh Sách Mã PMH Nạp Thêm'
                                    : usageMode === 'REUSABLE'
                                        ? '5. Mã PMH Dùng Lặp Duy Nhất'
                                        : '5. Danh Sách Mã Voucher'}{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                {duplicateCodes.length > 0 && (
                                    <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-300">
                                        ⚠️ {duplicateCodes.length} mã trùng kho
                                    </span>
                                )}
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                    validCodes.length > 0
                                        ? 'text-emerald-700 bg-emerald-50 border-emerald-300'
                                        : 'text-slate-500 bg-slate-100 border-slate-200'
                                }`}>
                                    {usageMode === 'REUSABLE'
                                        ? (validCodes.length > 0 ? '1 mã dùng lặp hợp lệ' : 'Nhập 1 mã duy nhất')
                                        : `${validCodes.length} mã mới hợp lệ`}
                                </span>
                            </div>
                        </div>

                        {/* Bộ chọn loại mã: Đơn lẻ vs Lặp lại suốt chương trình */}
                        {!quickTopUpOnly && (
                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                            <button
                                type="button"
                                onClick={() => {
                                    setUsageMode('SINGLE_USE');
                                    setErrorMsg('');
                                }}
                                className={`py-2 px-2.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                    usageMode === 'SINGLE_USE'
                                        ? 'bg-white text-slate-900 shadow-sm border border-slate-200'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Mã đơn lẻ (1 lần / mã)
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setUsageMode('REUSABLE');
                                    setErrorMsg('');
                                }}
                                className={`py-2 px-2.5 rounded-lg text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1 ${
                                    usageMode === 'REUSABLE'
                                        ? 'bg-blue-700 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-blue-800'
                                }`}
                            >
                                <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Mã lặp lại (Suốt CT)</span>
                            </button>
                        </div>
                        )}

                        {usageMode === 'REUSABLE' ? (
                            <div className="space-y-2">
                                <input
                                    id="voucher-import-single-code"
                                    name="voucher_import_single_code"
                                    type="text"
                                    value={singleCode}
                                    onChange={(e) => setSingleCode(e.target.value.toUpperCase())}
                                    placeholder="Nhập 1 mã PMH dùng chung suốt chương trình (VD: SALE100K)..."
                                    className={`w-full border rounded-xl p-3 font-mono text-sm text-slate-900 focus:bg-white placeholder:text-slate-400 font-black uppercase transition ${
                                        duplicateCodes.length > 0
                                            ? 'bg-rose-50/40 border-rose-400 focus:outline-rose-500'
                                            : 'bg-blue-50/40 border-blue-300 focus:outline-blue-600'
                                    }`}
                                />
                                <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-950 font-semibold leading-relaxed flex items-start gap-2">
                                    <Repeat className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>
                                        Chế độ <strong>mã lặp lại suốt chương trình</strong>: chỉ cần 1 mã duy nhất, không trừ tồn kho, không lưu lịch sử đã cấp và nhân viên <strong>không bắt buộc nhập mã đơn hàng</strong>.
                                    </span>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {!quickTopUpOnly && (
                                <div className="bg-slate-50 border border-slate-300 rounded-xl p-2.5 space-y-1.5">
                                    <span className="block text-[10.5px] font-black uppercase text-slate-700">
                                        Chính sách tồn kho khi hết mã:
                                    </span>
                                    <div className="grid grid-cols-2 gap-1.5">
                                        <button
                                            type="button"
                                            onClick={() => setIsFixedQuota(false)}
                                            className={`py-2 px-2 rounded-lg text-[11px] font-black transition cursor-pointer border ${
                                                !isFixedQuota
                                                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            Hết → Chờ nạp thêm
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setIsFixedQuota(true)}
                                            className={`py-2 px-2 rounded-lg text-[11px] font-black transition cursor-pointer border ${
                                                isFixedQuota
                                                    ? 'bg-slate-900 text-amber-300 border-slate-950 shadow-sm'
                                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            SL cố định → Hết là kết thúc
                                        </button>
                                    </div>
                                    {isFixedQuota && (
                                        <div className="p-2 rounded-lg bg-amber-50 border border-amber-300 text-[10.5px] text-amber-950 font-semibold leading-snug">
                                            Khi cấp hết mã khả dụng, loại PMH này sẽ <strong>tự động chuyển sang trạng thái Kết thúc</strong>. Nếu có mã chưa dùng được <strong>Reset</strong> trả về kho, loại PMH sẽ tự động khả dụng trở lại.
                                        </div>
                                    )}
                                </div>
                                )}
                                <textarea
                                    id="voucher-import-codes"
                                    name="voucher_import_codes"
                                    rows={quickTopUpOnly ? 7 : 5}
                                    autoFocus={quickTopUpOnly}
                                    value={rawCodesText}
                                    onChange={(e) => setRawCodesText(e.target.value)}
                                    placeholder="Dán hoặc nhập danh sách mã tại đây, mỗi mã 1 dòng:&#10;VD:&#10;VOUCHER-50K-ABC1&#10;VOUCHER-50K-ABC2&#10;VOUCHER-50K-ABC3"
                                    className={`w-full border rounded-2xl p-3 font-mono text-xs text-slate-900 focus:bg-white placeholder:text-slate-400 font-bold transition ${
                                        duplicateCodes.length > 0
                                            ? 'bg-rose-50/30 border-rose-300 focus:outline-rose-500'
                                            : 'bg-slate-50 border-slate-200 focus:outline-emerald-600'
                                    }`}
                                />
                            </div>
                        )}

                        {/* Cảnh Báo & Bảng Đối Soát Khi Phát Hiện Mã Trùng */}
                        {duplicateCodes.length > 0 && (
                            <div className="mt-2.5 p-3 sm:p-3.5 bg-rose-50/95 border-2 border-rose-300 rounded-2xl space-y-2 text-xs text-rose-950 shadow-sm">
                                <div className="flex items-start justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                                        <div>
                                            <span className="font-black text-rose-900 block text-xs">
                                                ⚠️ Phát hiện {duplicateCodes.length} mã đã tồn tại trong kho voucher!
                                            </span>
                                            <span className="text-[11px] text-rose-800">
                                                {validCodes.length > 0
                                                    ? `Hệ thống sẽ giữ lại ${validCodes.length} mã mới hợp lệ để nạp.`
                                                    : 'Tất cả mã vừa nhập đều đã có trong kho! Vui lòng kiểm tra lại.'}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {validCodes.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setRawCodesText(validCodes.join('\n'));
                                                    setShowDuplicateDetails(false);
                                                }}
                                                className="px-2.5 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-[11px] transition shadow-sm cursor-pointer flex items-center gap-1"
                                                title="Tự động loại bỏ các mã bị trùng, chỉ giữ lại mã mới hợp lệ"
                                            >
                                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>Chỉ Giữ {validCodes.length} Mã Khả Dụng</span>
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const text = duplicateCodes.map(d => d.code).join('\n');
                                                navigator.clipboard.writeText(text);
                                                setIsDuplicateCopied(true);
                                                setTimeout(() => setIsDuplicateCopied(false), 2000);
                                            }}
                                            className="px-2.5 py-1 rounded-xl bg-white hover:bg-rose-100 border border-rose-300 text-rose-800 font-bold text-[11px] transition cursor-pointer flex items-center gap-1 shadow-sm"
                                        >
                                            <Copy className="w-3 h-3 text-rose-600" aria-hidden="true" />
                                            <span>{isDuplicateCopied ? 'Đã copy!' : `Copy ${duplicateCodes.length} Mã Trùng`}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setShowDuplicateDetails(!showDuplicateDetails)}
                                            className="px-2 py-1 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-[11px] transition cursor-pointer flex items-center gap-1"
                                        >
                                            <span>{showDuplicateDetails ? 'Thu gọn' : `Xem chi tiết (${duplicateCodes.length})`}</span>
                                            {showDuplicateDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                        </button>
                                    </div>
                                </div>

                                {/* Bảng chi tiết các mã bị trùng */}
                                {showDuplicateDetails && (
                                    <div className="mt-2 border border-rose-200 rounded-xl overflow-hidden bg-white max-h-48 overflow-y-auto no-scrollbar shadow-inner">
                                        <table className="w-full text-left text-[11px] border-collapse">
                                            <thead className="bg-rose-100/80 text-rose-900 font-black text-[10px] uppercase sticky top-0 border-b border-rose-200">
                                                <tr>
                                                    <th className="py-1.5 px-2.5">MÃ TRÙNG</th>
                                                    <th className="py-1.5 px-2.5">CHƯƠNG TRÌNH TRONG KHO</th>
                                                    <th className="py-1.5 px-2.5 text-right">MỆNH GIÁ</th>
                                                    <th className="py-1.5 px-2.5 text-center">TRẠNG THÁI</th>
                                                    <th className="py-1.5 px-2.5">HSD</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-rose-100 text-slate-700 font-medium">
                                                {duplicateCodes.map((d) => (
                                                    <tr key={d.code} className="hover:bg-rose-50/50">
                                                        <td className="py-1.5 px-2.5 font-mono font-black text-rose-700">
                                                            {d.code}
                                                        </td>
                                                        <td className="py-1.5 px-2.5 font-bold text-slate-800 truncate max-w-[150px]">
                                                            {d.existing.campaign_name}
                                                        </td>
                                                        <td className="py-1.5 px-2.5 text-right font-mono font-black text-slate-900">
                                                            {formatCurrency(d.existing.denomination)}
                                                        </td>
                                                        <td className="py-1.5 px-2.5 text-center font-bold">
                                                            {d.existing.status === 'AVAILABLE' ? (
                                                                <span className="text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded text-[10px]">
                                                                    🟢 Trong kho
                                                                </span>
                                                            ) : d.existing.status === 'CLAIMED' ? (
                                                                <span className="text-amber-900 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[10px]" title={`Đơn: ${d.existing.order_id}`}>
                                                                    🟡 Đã cấp NV
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded text-[10px]">
                                                                    {d.existing.status}
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-1.5 px-2.5 font-mono text-[10px] text-slate-600">
                                                            {d.existing.expires_at ? formatDate(d.existing.expires_at) : '-'}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}

                        <p className="text-[10px] text-slate-600 mt-1">
                            * Hệ thống tự động in hoa, xóa khoảng cách thừa và loại trừ các mã đã có trong kho ST.
                        </p>
                    </div>

                    {/* Submit Button */}
                    <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold transition cursor-pointer"
                        >
                            Hủy Bỏ
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting || validCodes.length === 0 || Boolean(duplicateProgramCodeInfo)}
                            className={`px-5 py-2.5 rounded-xl font-black transition cursor-pointer shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 ${
                                duplicateCodes.length > 0 && validCodes.length > 0
                                    ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 border border-amber-500'
                                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                            }`}
                        >
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>
                                {isSubmitting
                                    ? 'Đang Nạp...'
                                    : validCodes.length === 0 && parsedCodes.length > 0
                                    ? `Tất cả ${parsedCodes.length} mã đều bị trùng`
                                    : duplicateCodes.length > 0
                                    ? `Nạp ${validCodes.length} Mã Khả Dụng (Bỏ qua ${duplicateCodes.length} mã trùng)`
                                    : `Xác Nhận Nạp ${validCodes.length} Mã`}
                            </span>
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
