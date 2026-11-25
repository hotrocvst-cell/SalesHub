import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Calculator,
    Shield,
    Smartphone,
    Copy,
    Download,
    Check,
    AlertTriangle,
    RotateCcw,
    BookmarkPlus,
    Trash2,
    Calendar,
    ChevronDown,
    ChevronUp,
    Store,
    Info,
    Percent,
    Sparkles,
    CheckCircle2,
    Zap,
    Share2,
    SlidersHorizontal,
    Receipt,
    Settings
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useUserStoreFilter } from '../../shared/hooks/useUserStoreFilter';
import { fetchStores, type StoreItem } from '../../core/lib/storage';
import { formatStoreDisplayName, isStoreMatch } from '../../core/lib/formatters';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import {
    generateStandardReportCanvas,
    downloadReportCanvas,
    copyReportCanvasToClipboard,
    buildReportImageFileName
} from '../../shared/utils/exportImage';
import type {
    InstallmentCalculatorInput,
    ProductGroupId
} from './types/installmentTypes';
import {
    PRODUCT_GROUPS,
    calculateInstallmentConsultation,
    formatCurrencyVnd,
    INSTALLMENT_CONFIG_SQL_DDL,
    fetchInstallmentPresets,
    saveInstallmentPreset,
    deleteInstallmentPreset,
    getInsuranceFeeConfig,
    saveInsuranceFeeConfig,
    resetInsuranceFeeConfig,
    type InsuranceFeeConfig
} from './services/installmentCalculatorService';

const DEFAULT_INPUT: InstallmentCalculatorInput = {
    productName: 'iPhone 15 128GB',
    groupId: 1, // Điện thoại
    isIphone: true,
    isMacbook: false,
    originalPrice: 20490000,
    salePrice: 19490000,
    surcharge: 0,
    downPaymentType: 'percent',
    downPaymentValue: 20, // 20%
    termMonths: 6, // 6 tháng
    interestRatePercent: 0, // 0%
    collectionFee: 12000, // 12,000đ
    enableBhkv: true,
    enableBhrv: false,
    bhrvTerm: 12,
    bhrvDiscountPercent: 0,
    enableBhmr: true,
    bhmrTerm: 12,
    bhmrDiscountPercent: 0,
    enableBh11: false,
    bh11DiscountPercent: 0,
    enableBvmh: false,
    bvmhPackage: 5000000,
    bvmhTerm: 12
};

const DOWN_PAYMENT_PRESETS = [0, 10, 20, 30, 40, 50, 70];
const TERM_PRESETS = [3, 4, 6, 8, 9, 10, 12, 15, 18, 24];
const INTEREST_PRESETS = [
    { label: '0% (Góp 0%)', val: 0 },
    { label: '1.66%/tháng', val: 1.66 },
    { label: '2.2%/tháng', val: 2.2 },
    { label: '2.77%/tháng', val: 2.77 }
];

/**
 * Thành phần nhập liệu số tiền VNĐ có tự động định dạng phân tách phần nghìn (1.000.000đ)
 */
interface FormattedVndInputProps {
    value: number;
    onChange: (val: number) => void;
    placeholder?: string;
    className?: string;
    suffix?: string;
    disabled?: boolean;
}

function FormattedVndInput({
    value,
    onChange,
    placeholder = '0',
    className = '',
    suffix = 'đ',
    disabled = false
}: FormattedVndInputProps) {
    const displayValue = value ? value.toLocaleString('vi-VN') : '';

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const digitsOnly = e.target.value.replace(/\D/g, '');
        const num = digitsOnly ? parseInt(digitsOnly, 10) : 0;
        onChange(num);
    };

    return (
        <div className="relative w-full">
            <input
                type="text"
                inputMode="numeric"
                value={displayValue}
                placeholder={placeholder}
                onChange={handleChange}
                disabled={disabled}
                className={`w-full font-mono font-bold pl-2.5 pr-7 py-2 rounded-lg outline-none transition-all ${className}`}
            />
            {suffix && (
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none select-none">
                    {suffix}
                </span>
            )}
        </div>
    );
}

/**
 * Thành phần nhập liệu tỷ lệ phần trăm (%)
 */
interface FormattedPercentInputProps {
    value: number;
    onChange: (val: number) => void;
    step?: string;
    placeholder?: string;
    className?: string;
    disabled?: boolean;
}

function FormattedPercentInput({
    value,
    onChange,
    step = '0.01',
    placeholder = '0',
    className = '',
    disabled = false
}: FormattedPercentInputProps) {
    return (
        <div className="relative w-full">
            <input
                type="number"
                step={step}
                value={value !== undefined && value !== null ? value : ''}
                placeholder={placeholder}
                onChange={e => onChange(Number(e.target.value) || 0)}
                disabled={disabled}
                className={`w-full font-mono font-bold pl-2.5 pr-7 py-2 rounded-lg outline-none transition-all ${className}`}
            />
            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 pointer-events-none select-none">
                %
            </span>
        </div>
    );
}

export default function InstallmentInsurancePage() {
    const { currentUser, isAdmin } = useAuth();

    // ST Filter
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>('');
    const { allowedStores, isLockedToSingleStore, canViewAllStores } = useUserStoreFilter(
        stores,
        selectedStore,
        setSelectedStore
    );

    // Active mode: 'installment' | 'cash'
    const [activeTab, setActiveTab] = useState<'installment' | 'cash'>('installment');

    // State form input
    const [input, setInput] = useState<InstallmentCalculatorInput>(DEFAULT_INPUT);

    // UI state
    const [copiedSnippet, setCopiedSnippet] = useState(false);
    const [copiedImage, setCopiedImage] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [showPresetsModal, setShowPresetsModal] = useState(false);
    const [presetNameInput, setPresetNameInput] = useState('');
    const [presetsList, setPresetsList] = useState<any[]>([]);

    // Cấu hình biểu phí bảo hiểm (Admin có thể xem và điều chỉnh trực tiếp)
    const [feeConfig, setFeeConfig] = useState<InsuranceFeeConfig>(() => getInsuranceFeeConfig());
    const [showFeeConfigModal, setShowFeeConfigModal] = useState(false);
    const [tempFeeConfig, setTempFeeConfig] = useState<InsuranceFeeConfig>(feeConfig);
    const [activeFeeTab, setActiveFeeTab] = useState<'bhkv' | 'bhrv' | 'bhmr_bh11' | 'bvmh'>('bhkv');
    const [feeConfigSaved, setFeeConfigSaved] = useState(false);

    const reportRef = useRef<HTMLDivElement>(null);

    // Load stores
    useEffect(() => {
        fetchStores().then(res => {
            const list = Array.isArray(res) ? res : (res?.data || []);
            setStores(list);
            if (!selectedStore) {
                if (canViewAllStores) setSelectedStore('all');
                else if (list.length > 0) setSelectedStore(list[0].name);
            }
        });
    }, [canViewAllStores, selectedStore]);

    // Load presets (Lưu thuần LocalStorage theo yêu cầu)
    const reloadPresets = async () => {
        const res = await fetchInstallmentPresets(selectedStore);
        setPresetsList(res.data);
    };

    useEffect(() => {
        reloadPresets();
    }, [selectedStore]);

    // Current selected product group
    const currentGroup = useMemo(() => {
        return PRODUCT_GROUPS.find(g => g.id === input.groupId) || PRODUCT_GROUPS[0];
    }, [input.groupId]);

    // Auto toggle iPhone / MacBook check when changing group
    const handleGroupChange = (newGroupId: ProductGroupId) => {
        const group = PRODUCT_GROUPS.find(g => g.id === newGroupId);
        setInput(prev => ({
            ...prev,
            groupId: newGroupId,
            isIphone: newGroupId === 1 ? prev.isIphone : false,
            isMacbook: newGroupId === 3 ? prev.isMacbook : false,
            // Reset bảo hiểm không được phép cho nhóm này
            enableBhrv: group?.allowedInsurances.bhrv ? prev.enableBhrv : false,
            enableBhmr: group?.allowedInsurances.bhmr ? prev.enableBhmr : false,
            enableBh11: group?.allowedInsurances.bh11 ? prev.enableBh11 : false,
            enableBvmh: group?.allowedInsurances.bvmh ? prev.enableBvmh : false
        }));
    };

    // Calculate consultation results (Áp dụng cấu hình biểu phí mới nhất)
    const result = useMemo(() => {
        return calculateInstallmentConsultation(input, feeConfig);
    }, [input, feeConfig]);

    // Copy advice snippet
    const handleCopyAdviceSnippet = async () => {
        try {
            await navigator.clipboard.writeText(result.adviceSnippet);
            setCopiedSnippet(true);
            setTimeout(() => setCopiedSnippet(false), 2000);
        } catch {
            // ignore
        }
    };

    // Export image
    const handleExportImage = async () => {
        if (!reportRef.current || isExporting) return;
        setIsExporting(true);
        try {
            const canvas = await generateStandardReportCanvas(reportRef.current, {
                targetWidth: 840
            });
            if (canvas) {
                const fileName = buildReportImageFileName(
                    'Du_Toan_Tra_Cham_Bao_Hiem',
                    selectedStore || 'Chung',
                    input.productName
                );
                await downloadReportCanvas(canvas, fileName);
            }
        } finally {
            setIsExporting(false);
        }
    };

    // Copy image to clipboard
    const handleCopyImage = async () => {
        if (!reportRef.current || isExporting) return;
        setIsExporting(true);
        try {
            const canvas = await generateStandardReportCanvas(reportRef.current, {
                targetWidth: 840
            });
            if (canvas) {
                const ok = await copyReportCanvasToClipboard(canvas);
                if (ok) {
                    setCopiedImage(true);
                    setTimeout(() => setCopiedImage(false), 2000);
                }
            }
        } finally {
            setIsExporting(false);
        }
    };

    // Save Preset
    const handleSaveCurrentPreset = async () => {
        const title = presetNameInput.trim() || `${input.productName} - Góp ${input.termMonths}T`;
        await saveInstallmentPreset(selectedStore || 'Chung', title, input, currentUser?.full_name || currentUser?.employee_id || 'Nhân viên ST');
        setPresetNameInput('');
        await reloadPresets();
    };

    const handleApplyPreset = (presetItem: any) => {
        if (presetItem?.input_json) {
            setInput(presetItem.input_json);
            setShowPresetsModal(false);
        }
    };

    const handleDeletePreset = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        await deleteInstallmentPreset(id);
        await reloadPresets();
    };

    const handleSaveFeeConfig = () => {
        saveInsuranceFeeConfig(tempFeeConfig);
        setFeeConfig(tempFeeConfig);
        setFeeConfigSaved(true);
        setTimeout(() => setFeeConfigSaved(false), 2000);
    };

    const handleResetFeeConfig = () => {
        const def = resetInsuranceFeeConfig();
        setTempFeeConfig(def);
        setFeeConfig(def);
        setFeeConfigSaved(true);
        setTimeout(() => setFeeConfigSaved(false), 2000);
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800 pb-16 font-sans">
            {/* TẦNG 1: TRẠNG THÁI CLOUD (CHỈ HIỂN THỊ VỚI ADMIN THEO YÊU CẦU CẬP NHẬT) */}
            {isAdmin && (
                <div className="max-w-7xl mx-auto px-2 sm:px-4 pt-3" data-html2canvas-ignore="true" data-export-ignore="true">
                    <CloudDataSyncStatusBanner
                        tableName="sales_installment_presets"
                        storageType="local"
                        tableReady={true}
                        sqlDdl={INSTALLMENT_CONFIG_SQL_DDL}
                        customMessage="Mẫu dự toán của nhân viên đang lưu trữ trực tiếp trên thiết bị (LocalStorage)"
                        compact={true}
                    />
                </div>
            )}

            {/* TẦNG 2 & 3: TIÊU ĐỀ & ĐIỀU HƯỚNG */}
            <div className="max-w-7xl mx-auto px-2 sm:px-4 pt-2 pb-4">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-xl shadow-sm border border-slate-200">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-blue-500/20 shrink-0">
                            <Calculator className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                                    Trả chậm & Bảo hiểm
                                </h1>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                                    <Sparkles className="w-3 h-3 text-blue-600" />
                                    Tư Vấn Deal
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Tính toán dự toán trả góp, rơi vỡ, mở rộng, khoản vay & chốt deal thông minh
                            </p>
                        </div>
                    </div>

                    {/* Bộ điều khiển Tab & Thao tác nhanh */}
                    <div className="flex flex-wrap items-center gap-2" data-html2canvas-ignore="true" data-export-ignore="true">
                        <div className="bg-slate-100 p-1 rounded-lg flex items-center border border-slate-200 shrink-0">
                            <button
                                onClick={() => setActiveTab('installment')}
                                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                                    activeTab === 'installment'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                💳 Trả Chậm (Góp)
                            </button>
                            <button
                                onClick={() => setActiveTab('cash')}
                                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                                    activeTab === 'cash'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                💵 Tiền Mặt
                            </button>
                        </div>

                        {/* Nút Cấu hình Biểu Phí dành riêng cho ADMIN */}
                        {isAdmin && (
                            <button
                                onClick={() => {
                                    setTempFeeConfig(feeConfig);
                                    setShowFeeConfigModal(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-purple-300 bg-purple-50 text-purple-700 hover:bg-purple-100 transition-all shadow-sm"
                                title="Admin điều chỉnh tỷ lệ % và biểu phí các gói bảo hiểm"
                            >
                                <Settings className="w-3.5 h-3.5 text-purple-600" />
                                <span>Cấu hình Biểu Phí</span>
                            </button>
                        )}

                        <button
                            onClick={() => setShowPresetsModal(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-all shadow-sm"
                            title="Quản lý các mẫu dự toán đã lưu trên máy"
                        >
                            <BookmarkPlus className="w-3.5 h-3.5 text-amber-600" />
                            <span>Mẫu lưu ({presetsList.length})</span>
                        </button>

                        <button
                            onClick={() => setInput(DEFAULT_INPUT)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 transition-all"
                            title="Đặt lại các thông số mặc định"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Mặc định</span>
                        </button>
                    </div>
                </div>

                {/* TẦNG 4: BỘ LỌC CHUẨN SMARTPHONE (DÒNG 1: ST / CỤM RIÊNG BIỆT) */}
                <div className="mt-2.5 bg-white p-2.5 sm:p-3 rounded-xl shadow-sm border border-slate-200" data-html2canvas-ignore="true" data-export-ignore="true">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 shrink-0">
                                <Store className="w-3.5 h-3.5 text-blue-600" />
                                ST áp dụng:
                            </span>
                            <div className="relative min-w-[220px]">
                                <select
                                    value={selectedStore}
                                    onChange={e => setSelectedStore(e.target.value)}
                                    disabled={isLockedToSingleStore}
                                    className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    {canViewAllStores && (
                                        <option value="all">🏢 Toàn cụm / Áp dụng chung</option>
                                    )}
                                    {allowedStores.map(st => (
                                        <option key={st.name} value={st.name}>
                                            {formatStoreDisplayName(st.name)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Nút hành động kịch bản tư vấn */}
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                onClick={handleCopyAdviceSnippet}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
                            >
                                {copiedSnippet ? (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-white" />
                                        <span>Đã chép Zalo!</span>
                                    </>
                                ) : (
                                    <>
                                        <Share2 className="w-3.5 h-3.5" />
                                        <span>Chép lời tư vấn Zalo</span>
                                    </>
                                )}
                            </button>

                            <button
                                onClick={handleExportImage}
                                disabled={isExporting}
                                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all disabled:opacity-50"
                            >
                                <Download className="w-3.5 h-3.5" />
                                <span>{isExporting ? 'Đang xuất...' : 'Tải ảnh báo giá'}</span>
                            </button>

                            <button
                                onClick={handleCopyImage}
                                disabled={isExporting}
                                className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition-all disabled:opacity-50"
                                title="Sao chép ảnh báo giá vào bộ nhớ tạm"
                            >
                                {copiedImage ? (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Đã chép ảnh!</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Chép ảnh</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* KHỐI NỘI DUNG CHÍNH: 2 CỘT (NHẬP LIỆU BÊN TRÁI - KẾT QUẢ & SO SÁNH BÊN PHẢI) */}
            <div className="max-w-7xl mx-auto px-2 sm:px-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
                
                {/* CỘT TRÁI (5 CỘT DESKTOP / TOÀN BỘ MOBILE): BỘ NHẬP LIỆU THÔNG MINH */}
                <div className="lg:col-span-5 space-y-4">
                    
                    {/* THẺ 1: THÔNG TIN SẢN PHẨM */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                <Smartphone className="w-4 h-4 text-blue-600" />
                                1. Thông Tin Sản Phẩm
                            </h2>
                            <span className="text-[11px] text-slate-500 font-medium">
                                Nhóm: {currentGroup.name}
                            </span>
                        </div>

                        {/* Chọn nhóm hàng */}
                        <div className="space-y-3 text-xs">
                            <div>
                                <label className="block text-slate-600 font-bold mb-1">
                                    Nhóm ngành hàng:
                                </label>
                                <select
                                    value={input.groupId}
                                    onChange={e => handleGroupChange(Number(e.target.value) as ProductGroupId)}
                                    className="w-full font-bold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                >
                                    {PRODUCT_GROUPS.map(g => (
                                        <option key={g.id} value={g.id}>
                                            {g.icon} {g.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Tên sản phẩm */}
                            <div>
                                <label className="block text-slate-600 font-bold mb-1">
                                    Tên sản phẩm / Model:
                                </label>
                                <input
                                    type="text"
                                    value={input.productName}
                                    onChange={e => setInput(prev => ({ ...prev, productName: e.target.value }))}
                                    placeholder="VD: iPhone 15 Pro 128GB, Galaxy S24..."
                                    className="w-full font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-slate-800 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                                />
                            </div>

                            {/* Tùy chọn đặc thù iPhone / MacBook */}
                            {input.groupId === 1 && (
                                <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
                                    <input
                                        type="checkbox"
                                        id="check-is-iphone"
                                        checked={input.isIphone}
                                        onChange={e => setInput(prev => ({ ...prev, isIphone: e.target.checked }))}
                                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                    />
                                    <label htmlFor="check-is-iphone" className="font-bold text-slate-700 cursor-pointer select-none">
                                        🍎 Là iPhone (Áp dụng mức phí BH đặc thù PTI/PVI)
                                    </label>
                                </div>
                            )}

                            {input.groupId === 3 && (
                                <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border border-slate-200">
                                    <input
                                        type="checkbox"
                                        id="check-is-macbook"
                                        checked={input.isMacbook}
                                        onChange={e => setInput(prev => ({ ...prev, isMacbook: e.target.checked }))}
                                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                    />
                                    <label htmlFor="check-is-macbook" className="font-bold text-slate-700 cursor-pointer select-none">
                                        💻 Là MacBook Apple (Mức phí 1 đổi 1 6%)
                                    </label>
                                </div>
                            )}

                            {/* Giá Gốc & Giá Bán */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                    <label className="block text-slate-600 font-bold mb-1" title="Dùng để tính phí Bảo hiểm rơi vỡ PVI theo quy định">
                                        Giá gốc (VND):
                                    </label>
                                    <FormattedVndInput
                                        value={input.originalPrice}
                                        onChange={val => {
                                            setInput(prev => ({
                                                ...prev,
                                                originalPrice: val,
                                                // Nếu giá bán chưa có hoặc bằng giá gốc cũ, đồng bộ
                                                salePrice: prev.salePrice === prev.originalPrice ? val : prev.salePrice
                                            }));
                                        }}
                                        className="bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-slate-600 font-bold" title="Dùng để tính tiền trả chậm và các gói BHMR PTI">
                                            Giá bán KM (VND):
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => setInput(prev => ({ ...prev, salePrice: prev.originalPrice }))}
                                            className="text-[10px] text-blue-600 hover:underline font-bold"
                                        >
                                            = Giá gốc
                                        </button>
                                    </div>
                                    <FormattedVndInput
                                        value={input.salePrice}
                                        onChange={val => setInput(prev => ({ ...prev, salePrice: val }))}
                                        className="bg-amber-50/60 border border-amber-200 text-amber-900 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                                    />
                                </div>
                            </div>

                            {/* Phụ phí hồ sơ (nếu có) */}
                            <div>
                                <label className="block text-slate-600 font-bold mb-1">
                                    Phụ phí khác (nếu có - VND):
                                </label>
                                <FormattedVndInput
                                    value={input.surcharge}
                                    onChange={val => setInput(prev => ({ ...prev, surcharge: val }))}
                                    placeholder="0"
                                    className="bg-slate-50 border border-slate-200 text-slate-800 focus:bg-white"
                                />
                            </div>
                        </div>
                    </div>

                    {/* THẺ 2: THÔNG SỐ TRẢ CHẬM (CHỈ KHI Ở TAB INSTALLMENT) */}
                    {activeTab === 'installment' && (
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3.5 sm:p-4">
                            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                    <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
                                    2. Phương Án Trả Chậm
                                </h2>
                                <span className="text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                                    Kỳ hạn {input.termMonths}T
                                </span>
                            </div>

                            <div className="space-y-3.5 text-xs">
                                {/* Trả trước */}
                                <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <label className="font-bold text-slate-700">
                                            Trả trước:
                                        </label>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setInput(prev => ({ ...prev, downPaymentType: 'percent' }))}
                                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                                    input.downPaymentType === 'percent'
                                                        ? 'bg-blue-600 text-white'
                                                        : 'text-slate-500 bg-slate-100'
                                                }`}
                                            >
                                                Theo %
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setInput(prev => ({ ...prev, downPaymentType: 'amount' }))}
                                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                                    input.downPaymentType === 'amount'
                                                        ? 'bg-blue-600 text-white'
                                                        : 'text-slate-500 bg-slate-100'
                                                }`}
                                            >
                                                Số tiền (VNĐ)
                                            </button>
                                        </div>
                                    </div>

                                    {input.downPaymentType === 'percent' ? (
                                        <div>
                                            <div className="flex flex-wrap gap-1 mb-2">
                                                {DOWN_PAYMENT_PRESETS.map(pct => (
                                                    <button
                                                        key={pct}
                                                        type="button"
                                                        onClick={() => setInput(prev => ({ ...prev, downPaymentValue: pct }))}
                                                        className={`px-2 py-1 rounded text-xs font-bold transition-all ${
                                                            input.downPaymentValue === pct
                                                                ? 'bg-blue-600 text-white shadow-xs'
                                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                        }`}
                                                    >
                                                        {pct}%
                                                    </button>
                                                ))}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="90"
                                                    value={input.downPaymentValue}
                                                    onChange={e => setInput(prev => ({ ...prev, downPaymentValue: Number(e.target.value) || 0 }))}
                                                    className="w-24 font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-center text-slate-900"
                                                />
                                                <span className="font-bold text-slate-500">%</span>
                                                <span className="text-slate-500">
                                                    (= {formatCurrencyVnd((input.salePrice * input.downPaymentValue) / 100)}đ)
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2">
                                            <FormattedVndInput
                                                value={input.downPaymentValue}
                                                onChange={val => setInput(prev => ({ ...prev, downPaymentValue: val }))}
                                                placeholder="Nhập số tiền trả trước..."
                                                className="bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white"
                                            />
                                        </div>
                                    )}
                                </div>

                                {/* Kỳ hạn góp */}
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1.5">
                                        Kỳ hạn vay (tháng):
                                    </label>
                                    <div className="grid grid-cols-5 sm:grid-cols-5 gap-1.5">
                                        {TERM_PRESETS.map(t => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setInput(prev => ({ ...prev, termMonths: t }))}
                                                className={`py-1.5 rounded-lg text-xs font-bold transition-all border ${
                                                    input.termMonths === t
                                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {t} Tháng
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Lãi suất % & Phí thu hộ */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">
                                            Lãi suất (% / tháng):
                                        </label>
                                        <select
                                            value={input.interestRatePercent}
                                            onChange={e => setInput(prev => ({ ...prev, interestRatePercent: Number(e.target.value) }))}
                                            className="w-full font-bold bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-slate-800"
                                        >
                                            {INTEREST_PRESETS.map(opt => (
                                                <option key={opt.val} value={opt.val}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">
                                            Phí thu hộ (tháng):
                                        </label>
                                        <FormattedVndInput
                                            value={input.collectionFee}
                                            onChange={val => setInput(prev => ({ ...prev, collectionFee: val }))}
                                            className="bg-slate-50 border border-slate-200 text-slate-800 focus:bg-white"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* THẺ 3: TÙY CHỌN BẢO HIỂM ĐI KÈM */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3.5 sm:p-4">
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                <Shield className="w-4 h-4 text-emerald-600" />
                                3. Các Gói Bảo Hiểm Kèm Theo
                            </h2>
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                                PVI & PTI
                            </span>
                        </div>

                        <div className="space-y-3 text-xs">
                            {/* BHKV - Bảo hiểm khoản vay (Chỉ hiển thị khi Trả chậm) */}
                            {activeTab === 'installment' && (
                                <div className={`p-2.5 rounded-lg border transition-all ${
                                    input.enableBhkv ? 'bg-emerald-50/60 border-emerald-200' : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex items-center justify-between">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={input.enableBhkv}
                                                onChange={e => setInput(prev => ({ ...prev, enableBhkv: e.target.checked }))}
                                                className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                                            />
                                            <span className="font-extrabold text-slate-800">
                                                Bảo hiểm khoản vay (BHKV)
                                            </span>
                                        </label>
                                        <span className="font-mono font-bold text-emerald-700">
                                            {formatCurrencyVnd(result.withInsurancePlan.insurances.find(i => i.code === 'bhkv')?.finalFee || 0)}đ
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-1 pl-6">
                                        Tính trên dư nợ vay gốc (≤6T: 2.6%, 7-9T: 2.9%, ≥10T: 3.5%).
                                    </p>
                                </div>
                            )}

                            {/* BHRV - Bảo hiểm rơi vỡ PVI */}
                            {currentGroup.allowedInsurances.bhrv && (
                                <div className={`p-2.5 rounded-lg border transition-all ${
                                    input.enableBhrv ? 'bg-blue-50/60 border-blue-200' : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex items-center justify-between">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={input.enableBhrv}
                                                onChange={e => setInput(prev => ({ ...prev, enableBhrv: e.target.checked }))}
                                                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                                            />
                                            <span className="font-extrabold text-slate-800">
                                                Bảo hiểm rơi vỡ (PVI)
                                            </span>
                                        </label>
                                        <span className="font-mono font-bold text-blue-700">
                                            {formatCurrencyVnd(result.withInsurancePlan.insurances.find(i => i.code === 'bhrv')?.finalFee || 0)}đ
                                        </span>
                                    </div>

                                    {input.enableBhrv && (
                                        <div className="mt-2.5 pt-2 border-t border-blue-100 flex flex-wrap items-center justify-between gap-2 pl-6">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-semibold text-slate-600">Gói:</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bhrvTerm: 6 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bhrvTerm === 6 ? 'bg-blue-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    6 Tháng
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bhrvTerm: 12 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bhrvTerm === 12 ? 'bg-blue-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    12 Tháng
                                                </button>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                <span className="text-[11px] text-slate-500">Giảm:</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    value={input.bhrvDiscountPercent}
                                                    onChange={e => setInput(prev => ({ ...prev, bhrvDiscountPercent: Number(e.target.value) || 0 }))}
                                                    className="w-12 text-center font-bold bg-white border border-slate-200 rounded px-1 py-0.5"
                                                />
                                                <span className="text-[11px] text-slate-500">%</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* BHMR - Bảo hiểm mở rộng PTI */}
                            {currentGroup.allowedInsurances.bhmr && (
                                <div className={`p-2.5 rounded-lg border transition-all ${
                                    input.enableBhmr ? 'bg-indigo-50/60 border-indigo-200' : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex items-center justify-between">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={input.enableBhmr}
                                                onChange={e => setInput(prev => ({ ...prev, enableBhmr: e.target.checked }))}
                                                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                                            />
                                            <span className="font-extrabold text-slate-800">
                                                Bảo hiểm mở rộng (PTI)
                                            </span>
                                        </label>
                                        <span className="font-mono font-bold text-indigo-700">
                                            {formatCurrencyVnd(result.withInsurancePlan.insurances.find(i => i.code === 'bhmr')?.finalFee || 0)}đ
                                        </span>
                                    </div>

                                    {input.enableBhmr && (
                                        <div className="mt-2.5 pt-2 border-t border-indigo-100 flex flex-wrap items-center justify-between gap-2 pl-6">
                                            <div className="flex items-center gap-2">
                                                <span className="text-[11px] font-semibold text-slate-600">Gói:</span>
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bhmrTerm: 12 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bhmrTerm === 12 ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    12 Tháng
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bhmrTerm: 24 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bhmrTerm === 24 ? 'bg-indigo-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    24 Tháng
                                                </button>
                                            </div>

                                            <div className="flex items-center gap-1">
                                                <span className="text-[11px] text-slate-500">Giảm:</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    value={input.bhmrDiscountPercent}
                                                    onChange={e => setInput(prev => ({ ...prev, bhmrDiscountPercent: Number(e.target.value) || 0 }))}
                                                    className="w-12 text-center font-bold bg-white border border-slate-200 rounded px-1 py-0.5"
                                                />
                                                <span className="text-[11px] text-slate-500">%</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* BH 1 ĐỔI 1 - PVI */}
                            {currentGroup.allowedInsurances.bh11 && (
                                <div className={`p-2.5 rounded-lg border transition-all ${
                                    input.enableBh11 ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex items-center justify-between">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={input.enableBh11}
                                                onChange={e => setInput(prev => ({ ...prev, enableBh11: e.target.checked }))}
                                                className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500"
                                            />
                                            <span className="font-extrabold text-slate-800">
                                                Bảo hiểm 1 Đổi 1 (12 Tháng - PVI)
                                            </span>
                                        </label>
                                        <span className="font-mono font-bold text-amber-800">
                                            {formatCurrencyVnd(result.withInsurancePlan.insurances.find(i => i.code === 'bh11')?.finalFee || 0)}đ
                                        </span>
                                    </div>

                                    {input.enableBh11 && (
                                        <div className="mt-2.5 pt-2 border-t border-amber-100 flex items-center justify-end gap-1 pl-6">
                                            <span className="text-[11px] text-slate-500">Giảm chiết khấu:</span>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                value={input.bh11DiscountPercent}
                                                onChange={e => setInput(prev => ({ ...prev, bh11DiscountPercent: Number(e.target.value) || 0 }))}
                                                className="w-12 text-center font-bold bg-white border border-slate-200 rounded px-1 py-0.5"
                                            />
                                            <span className="text-[11px] text-slate-500">%</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* BVMH - Bảo vệ màn hình PVI (Điện thoại) */}
                            {currentGroup.allowedInsurances.bvmh && (
                                <div className={`p-2.5 rounded-lg border transition-all ${
                                    input.enableBvmh ? 'bg-purple-50/60 border-purple-200' : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex items-center justify-between">
                                        <label className="flex items-center gap-2 cursor-pointer select-none">
                                            <input
                                                type="checkbox"
                                                checked={input.enableBvmh}
                                                onChange={e => setInput(prev => ({ ...prev, enableBvmh: e.target.checked }))}
                                                className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500"
                                            />
                                            <span className="font-extrabold text-slate-800">
                                                Bảo vệ màn hình (PVI)
                                            </span>
                                        </label>
                                        <span className="font-mono font-bold text-purple-800">
                                            {formatCurrencyVnd(result.withInsurancePlan.insurances.find(i => i.code === 'bvmh')?.finalFee || 0)}đ
                                        </span>
                                    </div>

                                    {input.enableBvmh && (
                                        <div className="mt-2.5 pt-2 border-t border-purple-100 flex flex-wrap items-center justify-between gap-2 pl-6">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[11px] font-semibold text-slate-600">Gói đền bù:</span>
                                                <select
                                                    value={input.bvmhPackage}
                                                    onChange={e => setInput(prev => ({ ...prev, bvmhPackage: Number(e.target.value) as any }))}
                                                    className="font-bold bg-white border border-slate-200 rounded px-1.5 py-0.5"
                                                >
                                                    <option value={5000000}>Tối đa 5 Triệu</option>
                                                    <option value={6000000}>Tối đa 6 Triệu</option>
                                                    <option value={12000000}>Tối đa 12 Triệu</option>
                                                </select>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bvmhTerm: 6 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bvmhTerm === 6 ? 'bg-purple-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    6 Tháng
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setInput(prev => ({ ...prev, bvmhTerm: 12 }))}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                                        input.bvmhTerm === 12 ? 'bg-purple-600 text-white' : 'bg-white border text-slate-700'
                                                    }`}
                                                >
                                                    12 Tháng
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* CỘT PHẢI (7 CỘT DESKTOP / MOBILE): KẾT QUẢ TÍNH TOÁN & SO SÁNH DEAL */}
                <div className="lg:col-span-7 space-y-4">
                    
                    {/* CẢNH BÁO TÀI CHÍNH (NẾU CÓ) */}
                    {result.warnings.length > 0 && activeTab === 'installment' && (
                        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5">
                            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="text-xs text-amber-800 space-y-1">
                                {result.warnings.map((w, idx) => (
                                    <div key={idx} className="font-semibold leading-relaxed">
                                        • {w}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* VÙNG CHỤP ẢNH BÁO GIÁ DỌC SMARTPHONE (id: installment-quote-capture) */}
                    <div
                        ref={reportRef}
                        id="installment-quote-capture"
                        className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
                    >
                        {/* Header Báo Giá Phong Cách Hóa Đơn Tinh Tế */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white p-4 sm:p-5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <span className="text-[10px] uppercase tracking-widest text-blue-300 font-extrabold block">
                                        BẢNG DỰ TOÁN TRẢ CHẬM & BẢO HIỂM
                                    </span>
                                    <h2 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
                                        {input.productName || 'Sản phẩm kinh doanh'}
                                    </h2>
                                </div>
                                <div className="text-right">
                                    <div className="text-xs font-mono font-bold text-emerald-400">
                                        {formatCurrencyVnd(input.salePrice)}đ
                                    </div>
                                    <span className="text-[10px] text-slate-400">
                                        {selectedStore && selectedStore !== 'all' ? selectedStore : 'ST SalesHub'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {activeTab === 'installment' ? (
                            <div className="p-4 sm:p-5 space-y-5">
                                {/* KHỐI 4 THẺ CHỈ SỐ VÀNG CHO DEAL TƯ VẤN (MOBILE-FIRST) */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                    <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-2.5 text-center">
                                        <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-tight block">
                                            Góp mỗi tháng
                                        </span>
                                        <div className="text-sm sm:text-base font-mono font-black text-blue-900 mt-1">
                                            {formatCurrencyVnd(result.withInsurancePlan.monthlyPayment)}đ
                                        </div>
                                        <span className="text-[9.5px] text-blue-600 block mt-0.5">
                                            Có trọn gói bảo vệ
                                        </span>
                                    </div>

                                    <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-2.5 text-center shadow-xs">
                                        <span className="text-[10px] font-extrabold text-emerald-700 uppercase tracking-tight block">
                                            Chỉ thêm / ngày
                                        </span>
                                        <div className="text-sm sm:text-base font-mono font-black text-emerald-700 mt-1">
                                            ~{formatCurrencyVnd(result.comparison.dailyDiff)}đ
                                        </div>
                                        <span className="text-[9.5px] text-emerald-600 font-bold block mt-0.5">
                                            ☕ Bằng 1 ly trà đá!
                                        </span>
                                    </div>

                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight block">
                                            Trả trước có BH
                                        </span>
                                        <div className="text-sm sm:text-base font-mono font-bold text-slate-800 mt-1">
                                            {formatCurrencyVnd(result.withInsurancePlan.downPaymentTotal)}đ
                                        </div>
                                        <span className="text-[9.5px] text-slate-400 block mt-0.5">
                                            Gồm {input.downPaymentType === 'percent' ? `${input.downPaymentValue}%` : 'gốc'} + BH
                                        </span>
                                    </div>

                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight block">
                                            Kỳ hạn góp
                                        </span>
                                        <div className="text-sm sm:text-base font-mono font-bold text-slate-800 mt-1">
                                            {input.termMonths} Tháng
                                        </div>
                                        <span className="text-[9.5px] text-slate-400 block mt-0.5">
                                            Lãi {input.interestRatePercent}%/tháng
                                        </span>
                                    </div>
                                </div>

                                {/* BẢNG SO SÁNH 2 KỊCH BẢN: [CÓ BẢO HIỂM] VS [KHÔNG BẢO HIỂM] */}
                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                    <div className="bg-slate-100/80 px-3 py-2 border-b border-slate-200 flex items-center justify-between">
                                        <span className="text-xs font-black uppercase text-slate-700 tracking-wider">
                                            Bảng So Sánh Quyền Lợi & Chi Phí
                                        </span>
                                        <span className="text-[10px] font-semibold text-slate-500">
                                            Kỳ hạn {input.termMonths} tháng
                                        </span>
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs text-left">
                                            <thead>
                                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                                    <th className="px-3 py-2">Chỉ số thanh toán</th>
                                                    <th className="px-3 py-2 text-right bg-blue-50/50 text-blue-900 font-extrabold border-l border-r border-blue-100">
                                                        🛡️ Có Kèm Bảo Hiểm
                                                    </th>
                                                    <th className="px-3 py-2 text-right text-slate-600">
                                                        Không Bảo Hiểm
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 font-medium">
                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Giá bán sản phẩm</td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(input.salePrice)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(input.salePrice)}đ
                                                    </td>
                                                </tr>

                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Khoản trả trước thực tế</td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-blue-700 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(result.withInsurancePlan.downPaymentTotal)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(result.withoutInsurancePlan.downPaymentTotal)}đ
                                                    </td>
                                                </tr>

                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Nợ gốc cần vay</td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-800 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(result.withInsurancePlan.loanAmount)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(result.withoutInsurancePlan.loanAmount)}đ
                                                    </td>
                                                </tr>

                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Gốc + Lãi mỗi tháng</td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-800 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(result.withInsurancePlan.monthlyPrincipal + result.withInsurancePlan.monthlyInterest)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(result.withoutInsurancePlan.monthlyPrincipal + result.withoutInsurancePlan.monthlyInterest)}đ
                                                    </td>
                                                </tr>

                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Phí thu hộ hàng tháng</td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-700 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(input.collectionFee)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(input.collectionFee)}đ
                                                    </td>
                                                </tr>

                                                {/* Danh sách bảo hiểm đã chọn */}
                                                <tr className="bg-slate-50/60 font-semibold text-slate-700">
                                                    <td className="px-3 py-2">Tổng chi phí các gói bảo hiểm</td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-700 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(result.withInsurancePlan.insuranceTotalFee)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-400">
                                                        0đ
                                                    </td>
                                                </tr>

                                                {/* Góp mỗi tháng (Dòng then chốt) */}
                                                <tr className="bg-amber-50/70 text-slate-900 font-extrabold text-sm border-t-2 border-b-2 border-amber-200">
                                                    <td className="px-3 py-3 text-amber-950 flex items-center gap-1.5">
                                                        <Zap className="w-4 h-4 text-amber-600" />
                                                        GÓP MỖI THÁNG
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-mono font-black text-blue-900 bg-blue-100/60 border-l border-r border-blue-200 text-base">
                                                        {formatCurrencyVnd(result.withInsurancePlan.monthlyPayment)}đ
                                                    </td>
                                                    <td className="px-3 py-3 text-right font-mono text-slate-700">
                                                        {formatCurrencyVnd(result.withoutInsurancePlan.monthlyPayment)}đ
                                                    </td>
                                                </tr>

                                                {/* Tương đương mỗi ngày */}
                                                <tr className="bg-emerald-50/50 font-bold text-emerald-900">
                                                    <td className="px-3 py-2">Mỗi ngày tương đương</td>
                                                    <td className="px-3 py-2 text-right font-mono font-black text-emerald-700 bg-blue-50/30 border-l border-r border-blue-100">
                                                        ~{formatCurrencyVnd(Math.round(result.withInsurancePlan.monthlyPayment / 30))}đ/ngày
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        ~{formatCurrencyVnd(Math.round(result.withoutInsurancePlan.monthlyPayment / 30))}đ/ngày
                                                    </td>
                                                </tr>

                                                {/* Tổng tiền cả kỳ */}
                                                <tr>
                                                    <td className="px-3 py-2 text-slate-600">Tổng thanh toán cả kỳ</td>
                                                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-800 bg-blue-50/30 border-l border-r border-blue-100">
                                                        {formatCurrencyVnd(result.withInsurancePlan.totalPaid)}đ
                                                    </td>
                                                    <td className="px-3 py-2 text-right font-mono text-slate-600">
                                                        {formatCurrencyVnd(result.withoutInsurancePlan.totalPaid)}đ
                                                    </td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    {/* Footer bảng so sánh: Thông điệp chốt deal */}
                                    <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
                                            <div className="text-xs">
                                                <span className="font-extrabold text-white block">
                                                    Đặc quyền an tâm tuyệt đối:
                                                </span>
                                                <span className="text-[11px] text-blue-200">
                                                    Chỉ thêm <strong className="text-emerald-300 font-mono">~{formatCurrencyVnd(result.comparison.dailyDiff)}đ/ngày</strong> để máy được bảo vệ toàn diện, rơi vỡ hỏng hóc có hãng đền!
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* DANH SÁCH CHI TIẾT CÁC GÓI BẢO HIỂM ĐƯỢC CHỌN */}
                                {result.withInsurancePlan.insurances.filter(i => i.isSelected).length > 0 && (
                                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                                        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                                            Các gói bảo hiểm tích hợp trong phương án:
                                        </span>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                            {result.withInsurancePlan.insurances.filter(i => i.isSelected).map((ins, idx) => (
                                                <div key={idx} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 shadow-xs">
                                                    <div className="flex items-center gap-1.5">
                                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                        <div>
                                                            <div className="font-bold text-slate-800">{ins.name}</div>
                                                            <div className="text-[10px] text-slate-400">{ins.provider} • {ins.termText}</div>
                                                        </div>
                                                    </div>
                                                    <span className="font-mono font-bold text-slate-800">
                                                        {formatCurrencyVnd(ins.finalFee)}đ
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            /* TAB TIỀN MẶT */
                            <div className="p-4 sm:p-5 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-center">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase block">Giá máy sản phẩm</span>
                                        <div className="text-base font-mono font-black text-slate-800 mt-1">
                                            {formatCurrencyVnd(input.salePrice)}đ
                                        </div>
                                    </div>

                                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center">
                                        <span className="text-[10px] font-bold text-emerald-700 uppercase block">Tổng phí bảo hiểm</span>
                                        <div className="text-base font-mono font-black text-emerald-800 mt-1">
                                            {formatCurrencyVnd(result.cashPlan.insuranceTotal)}đ
                                        </div>
                                    </div>

                                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center shadow-xs">
                                        <span className="text-[10px] font-black text-blue-700 uppercase block">Tổng thanh toán tiền mặt</span>
                                        <div className="text-lg font-mono font-black text-blue-900 mt-1">
                                            {formatCurrencyVnd(result.cashPlan.totalWithInsurance)}đ
                                        </div>
                                    </div>
                                </div>

                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                        Chi tiết đơn hàng thanh toán ngay:
                                    </h3>
                                    <div className="divide-y divide-slate-200 text-xs">
                                        <div className="py-2 flex justify-between">
                                            <span className="text-slate-600">Giá bán sản phẩm:</span>
                                            <span className="font-mono font-bold text-slate-800">{formatCurrencyVnd(input.salePrice)}đ</span>
                                        </div>
                                        {input.surcharge > 0 && (
                                            <div className="py-2 flex justify-between">
                                                <span className="text-slate-600">Phụ phí phát sinh:</span>
                                                <span className="font-mono font-bold text-slate-800">{formatCurrencyVnd(input.surcharge)}đ</span>
                                            </div>
                                        )}
                                        {result.cashPlan.insurances.filter(i => i.isSelected).map((ins, idx) => (
                                            <div key={idx} className="py-2 flex justify-between text-emerald-800">
                                                <span>+ {ins.name} ({ins.provider} - {ins.termText}):</span>
                                                <span className="font-mono font-bold">{formatCurrencyVnd(ins.finalFee)}đ</span>
                                            </div>
                                        ))}
                                        <div className="pt-2.5 flex justify-between text-sm font-extrabold text-blue-900">
                                            <span>TỔNG CỘNG:</span>
                                            <span className="font-mono font-black text-base">{formatCurrencyVnd(result.cashPlan.totalWithInsurance)}đ</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* HỘP KỊCH BẢN TƯ VẤN NHANH (ZALO SNIPPET) */}
                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3.5 sm:p-4" data-html2canvas-ignore="true" data-export-ignore="true">
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                <Share2 className="w-4 h-4 text-emerald-600" />
                                Kịch Bản Tư Vấn Mẫu (Gửi Khách Hàng)
                            </span>
                            <button
                                onClick={handleCopyAdviceSnippet}
                                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 hover:text-emerald-700"
                            >
                                {copiedSnippet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedSnippet ? 'Đã sao chép!' : 'Sao chép tin nhắn'}</span>
                            </button>
                        </div>

                        <pre className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-800 font-mono whitespace-pre-wrap leading-relaxed select-all">
                            {result.adviceSnippet}
                        </pre>
                    </div>
                </div>
            </div>

            {/* MODAL QUẢN LÝ MẪU DỰ TOÁN ĐÃ LƯU */}
            {showPresetsModal && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
                    data-html2canvas-ignore="true"
                    data-export-ignore="true"
                >
                    <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4 sm:p-5 max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                                <BookmarkPlus className="w-5 h-5 text-amber-600" />
                                Mẫu Dự Toán Trả Chậm Đã Lưu
                            </h3>
                            <button
                                onClick={() => setShowPresetsModal(false)}
                                className="text-slate-400 hover:text-slate-600 text-lg font-bold px-2"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Thêm mới mẫu hiện tại */}
                        <div className="py-3 border-b border-slate-100 flex items-center gap-2">
                            <input
                                type="text"
                                value={presetNameInput}
                                onChange={e => setPresetNameInput(e.target.value)}
                                placeholder="Tên mẫu mới (VD: iPhone 15 - 0% 6T)..."
                                className="flex-1 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 outline-none focus:ring-2 focus:ring-blue-500/20"
                            />
                            <button
                                onClick={handleSaveCurrentPreset}
                                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0 shadow-sm"
                            >
                                Lưu cấu hình này
                            </button>
                        </div>

                        {/* Danh sách các mẫu */}
                        <div className="flex-1 overflow-y-auto py-3 space-y-2">
                            {presetsList.length === 0 ? (
                                <div className="text-center py-8 text-xs text-slate-400">
                                    Chưa có mẫu nào được lưu. Hãy bấm nút phía trên để lưu thông số hiện tại!
                                </div>
                            ) : (
                                presetsList.map((item, idx) => (
                                    <div
                                        key={item.id || idx}
                                        onClick={() => handleApplyPreset(item)}
                                        className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 rounded-xl cursor-pointer transition-all flex items-center justify-between group"
                                    >
                                        <div>
                                            <div className="text-xs font-bold text-slate-800 group-hover:text-blue-700">
                                                {item.preset_title}
                                            </div>
                                            <div className="text-[10px] text-slate-400 mt-0.5">
                                                {item.store_name} • {item.created_by || 'Nhân viên'} • {item.created_at ? new Date(item.created_at).toLocaleDateString('vi-VN') : ''}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-bold text-blue-600 group-hover:underline">
                                                Áp dụng
                                            </span>
                                            <button
                                                onClick={(e) => handleDeletePreset(item.id, e)}
                                                className="p-1 text-slate-400 hover:text-rose-600 rounded transition-all"
                                                title="Xóa mẫu này"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex justify-end">
                            <button
                                onClick={() => setShowPresetsModal(false)}
                                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL CẤU HÌNH BIỂU PHÍ BẢO HIỂM (DÀNH CHO ADMIN) */}
            {showFeeConfigModal && isAdmin && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
                    data-html2canvas-ignore="true"
                    data-export-ignore="true"
                >
                    <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-4 sm:p-5 max-h-[92vh] flex flex-col">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-purple-100 text-purple-700">
                                    <Settings className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                                        Cấu Hình Biểu Phí & Công Thức Bảo Hiểm
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Dành cho Quản trị viên điều chỉnh tỷ lệ % và mức phí các gói bảo hiểm
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowFeeConfigModal(false)}
                                className="text-slate-400 hover:text-slate-600 text-lg font-bold px-2"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Tabs phân nhóm biểu phí */}
                        <div className="flex items-center gap-1.5 pt-3 pb-2 border-b border-slate-100 overflow-x-auto text-xs font-bold shrink-0">
                            <button
                                onClick={() => setActiveFeeTab('bhkv')}
                                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                                    activeFeeTab === 'bhkv' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                1. Khoản Vay (BHKV)
                            </button>
                            <button
                                onClick={() => setActiveFeeTab('bhrv')}
                                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                                    activeFeeTab === 'bhrv' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                2. Rơi Vỡ (PVI)
                            </button>
                            <button
                                onClick={() => setActiveFeeTab('bhmr_bh11')}
                                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                                    activeFeeTab === 'bhmr_bh11' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                3. iPhone & 1 Đổi 1
                            </button>
                            <button
                                onClick={() => setActiveFeeTab('bvmh')}
                                className={`px-2.5 py-1.5 rounded-lg whitespace-nowrap transition-all ${
                                    activeFeeTab === 'bvmh' ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                            >
                                4. Màn Hình (PVI)
                            </button>
                        </div>

                        {/* Nội dung cấu hình chi tiết */}
                        <div className="flex-1 overflow-y-auto py-3 space-y-3 text-xs">
                            {activeFeeTab === 'bhkv' && (
                                <div className="space-y-3">
                                    <div className="p-2.5 bg-purple-50 rounded-lg text-purple-900 border border-purple-100 font-medium">
                                        Bảo hiểm khoản vay được tính dựa trên số tiền nợ gốc vay trả góp và kỳ hạn vay.
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Kỳ hạn ≤ 6 tháng (%):
                                            </label>
                                            <FormattedPercentInput
                                                step="0.1"
                                                value={tempFeeConfig.bhkv.rateUnder6M}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bhkv: { ...prev.bhkv, rateUnder6M: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Kỳ hạn 7 - 9 tháng (%):
                                            </label>
                                            <FormattedPercentInput
                                                step="0.1"
                                                value={tempFeeConfig.bhkv.rate7to9M}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bhkv: { ...prev.bhkv, rate7to9M: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Kỳ hạn ≥ 10 tháng (%):
                                            </label>
                                            <FormattedPercentInput
                                                step="0.1"
                                                value={tempFeeConfig.bhkv.rateOver10M}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bhkv: { ...prev.bhkv, rateOver10M: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Dư nợ tối thiểu tính phí (VNĐ):
                                            </label>
                                            <FormattedVndInput
                                                value={tempFeeConfig.bhkv.minLoanBase}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bhkv: { ...prev.bhkv, minLoanBase: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeFeeTab === 'bhrv' && (
                                <div className="space-y-3">
                                    <div className="p-2.5 bg-blue-50 rounded-lg text-blue-900 border border-blue-100 font-medium">
                                        Bảo hiểm rơi vỡ PVI được tính trên <strong>Giá Gốc</strong> của sản phẩm.
                                    </div>
                                    <div className="space-y-3">
                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">📱 Điện thoại:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 6 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.phone6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, phone6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 12 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.phone12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, phone12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">⌚ Đồng hồ thông minh:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 6 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.watch6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, watch6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 12 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.watch12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, watch12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">💻 Tablet & Laptop:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 6 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.laptopTablet6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, laptopTablet6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">Gói 12 tháng (%):</span>
                                                    <FormattedPercentInput
                                                        step="0.01"
                                                        value={tempFeeConfig.bhrv.laptopTablet12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bhrv: { ...prev.bhrv, laptopTablet12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeFeeTab === 'bhmr_bh11' && (
                                <div className="space-y-3">
                                    <div className="p-2.5 bg-amber-50 rounded-lg text-amber-900 border border-amber-100 font-medium">
                                        Mức phí cố định đặc thù dành cho iPhone và chính sách 1 đổi 1.
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                🍎 iPhone: BH Mở Rộng PTI 12T (VNĐ):
                                            </label>
                                            <FormattedVndInput
                                                value={tempFeeConfig.bhmr.iphoneFixed12M}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bhmr: { ...prev.bhmr, iphoneFixed12M: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                🍎 iPhone: BH 1 Đổi 1 PVI 12T (VNĐ):
                                            </label>
                                            <FormattedVndInput
                                                value={tempFeeConfig.bh11.iphoneFixed12M}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bh11: { ...prev.bh11, iphoneFixed12M: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                💻 Laptop khác (không phải MacBook) 12T (VNĐ):
                                            </label>
                                            <FormattedVndInput
                                                value={tempFeeConfig.bh11.laptopOtherFixed}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bh11: { ...prev.bh11, laptopOtherFixed: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Phí tối thiểu gói 1 Đổi 1 (VNĐ):
                                            </label>
                                            <FormattedVndInput
                                                value={tempFeeConfig.bh11.minFee}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bh11: { ...prev.bh11, minFee: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Tỷ lệ % BH 1 Đổi 1 Điện thoại (%):
                                            </label>
                                            <FormattedPercentInput
                                                step="0.01"
                                                value={tempFeeConfig.bh11.phoneRate}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bh11: { ...prev.bh11, phoneRate: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-slate-700 mb-1">
                                                Tỷ lệ % BH 1 Đổi 1 Tablet & MacBook (%):
                                            </label>
                                            <FormattedPercentInput
                                                step="0.1"
                                                value={tempFeeConfig.bh11.macbookRate}
                                                onChange={val => setTempFeeConfig(prev => ({
                                                    ...prev,
                                                    bh11: { ...prev.bh11, macbookRate: val, tabletRate: val }
                                                }))}
                                                className="bg-slate-50 border border-slate-200 focus:bg-white focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeFeeTab === 'bvmh' && (
                                <div className="space-y-3">
                                    <div className="p-2.5 bg-purple-50 rounded-lg text-purple-900 border border-purple-100 font-medium">
                                        Mức phí gói Bảo Vệ Màn Hình PVI dành cho điện thoại.
                                    </div>
                                    <div className="space-y-3">
                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">Gói đền bù tối đa 5 Triệu:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">6 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg5m6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg5m6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">12 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg5m12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg5m12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">Gói đền bù tối đa 6 Triệu:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">6 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg6m6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg6m6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">12 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg6m12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg6m12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                            <h4 className="font-extrabold text-slate-800 mb-2">Gói đền bù tối đa 12 Triệu:</h4>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <span className="text-slate-500 block mb-1">6 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg12m6M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg12m6M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                                <div>
                                                    <span className="text-slate-500 block mb-1">12 Tháng (VNĐ):</span>
                                                    <FormattedVndInput
                                                        value={tempFeeConfig.bvmh.pkg12m12M}
                                                        onChange={val => setTempFeeConfig(prev => ({
                                                            ...prev,
                                                            bvmh: { ...prev.bvmh, pkg12m12M: val }
                                                        }))}
                                                        className="bg-white border border-slate-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Footer action */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between shrink-0">
                            <button
                                onClick={handleResetFeeConfig}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition-all"
                            >
                                ↺ Khôi phục chuẩn
                            </button>

                            <div className="flex items-center gap-2">
                                {feeConfigSaved && (
                                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                        <Check className="w-3.5 h-3.5" /> Đã lưu thành công!
                                    </span>
                                )}
                                <button
                                    onClick={handleSaveFeeConfig}
                                    className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm transition-all"
                                >
                                    Lưu Cấu Hình Mới
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
