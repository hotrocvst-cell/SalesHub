import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    CalendarDays,
    CheckSquare,
    Eye,
    EyeOff,
    FileCheck2,
    FileDown,
    FilePlus2,
    FileSearch,
    FileText,
    FolderOpen,
    MapPin,
    Maximize2,
    Package,
    PenLine,
    Plus,
    Printer,
    Save,
    Tag,
    Trash2,
    X
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { getEffectiveAccountTier } from '../../core/lib/authService';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import type {
    ContractDocType,
    ContractMeta,
    ContractProductItem,
    PartyInfo,
    PriceInputMode,
    SavedContractRecord,
    SavedParty,
    SellerPreset
} from './types';
import { CONTRACT_DOC_OPTIONS, MAX_SAVED_CONTRACTS_PER_USER, MAX_SAVED_CONTRACTS_PER_VIP_OR_ADMIN } from './types';
import {
    SALES_CONTRACT_SQL_DDL,
    SALES_CONTRACT_TABLE_NAME,
    STORE_NAME_RECORD_PREFIX,
    type SavedStoreName,
    createDefaultContractMeta,
    createEmptyPartyInfo,
    deleteSavedContract,
    deleteSavedParty,
    deleteSavedStoreName,
    deleteSellerPreset,
    getDefaultSellerPresets,
    loadAllContractData,
    upsertSavedContract,
    upsertSavedParty,
    upsertSavedStoreName,
    upsertSellerPreset
} from './services/salesContractService';
import {
    buildSellerStoreNameSuggestions,
    calculateContractTotals,
    calculateProductItem,
    formatVnd,
    numberToVietnameseWords
} from './utils/contractHelpers';
import { renderContractDocument } from './components/ContractDocumentTemplates';
import ContractOutputModal, { type ContractOutputMode } from './components/ContractOutputModal';
import PartyFormSection from './components/PartyFormSection';
import PresetAndDirectoryTab from './components/PresetAndDirectoryTab';
import ContractComplianceTab from './components/ContractComplianceTab';
import {
    canAccessContractCompliance,
    type ExtractedContractFields
} from './utils/contractComplianceChecker';
import { canExportContractDocx } from './utils/contractDocxExporter';

type MainTab = 'editor' | 'saved' | 'directory' | 'compliance';
type MobilePane = 'form' | 'preview';

function createEmptyItem(): ContractProductItem {
    return {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: '',
        quantity: 1,
        inputMode: 'before_and_vat',
        unitPriceBeforeVat: 0,
        vatPercent: 10,
        unitPriceAfterVat: 0,
        retailPrice: 0
    };
}

export default function SalesContractPage() {
    const { currentUser, isAdmin } = useAuth();
    const ownerId = currentUser?.employee_id || 'guest';
    const ownerName = currentUser?.full_name || ownerId;
    const canUseComplianceChecker = useMemo(
        () => isAdmin || canAccessContractCompliance(currentUser),
        [isAdmin, currentUser]
    );
    const canDownloadDocx = useMemo(
        () => isAdmin || canExportContractDocx(currentUser),
        [isAdmin, currentUser]
    );
    const maxSavedContracts = useMemo(() => {
        if (isAdmin) return MAX_SAVED_CONTRACTS_PER_VIP_OR_ADMIN;
        const effectiveTier = getEffectiveAccountTier(currentUser);
        return effectiveTier === 'VIP' || effectiveTier === 'PREMIUM'
            ? MAX_SAVED_CONTRACTS_PER_VIP_OR_ADMIN
            : MAX_SAVED_CONTRACTS_PER_USER;
    }, [isAdmin, currentUser]);

    // Cloud sync states
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [syncStatus, setSyncStatus] = useState<'synced' | 'unsynced' | 'syncing' | 'error'>('synced');
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

    // Data states
    const [sellerPresets, setSellerPresets] = useState<SellerPreset[]>(getDefaultSellerPresets());
    const [savedParties, setSavedParties] = useState<SavedParty[]>([]);
    const [savedStoreNames, setSavedStoreNames] = useState<SavedStoreName[]>([]);
    const [savedContracts, setSavedContracts] = useState<SavedContractRecord[]>([]);

    const workingStoreSuggestions = useMemo(
        () => buildSellerStoreNameSuggestions(currentUser?.store_name),
        [currentUser?.store_name]
    );

    // Active form states
    const [activeTab, setActiveTab] = useState<MainTab>('editor');
    const [mobilePane, setMobilePane] = useState<MobilePane>('form');
    const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
    const [recordTitle, setRecordTitle] = useState<string>('');
    const [selectedDocs, setSelectedDocs] = useState<ContractDocType[]>(['contract']);
    const [meta, setMeta] = useState<ContractMeta>(() => createDefaultContractMeta());
    const [seller, setSeller] = useState<PartyInfo>(() => {
        const def = getDefaultSellerPresets().find(p => p.isDefault) || getDefaultSellerPresets()[0];
        return def ? { ...def.info } : createEmptyPartyInfo();
    });
    const [buyer, setBuyer] = useState<PartyInfo>(() => createEmptyPartyInfo());
    const [items, setItems] = useState<ContractProductItem[]>(() => [createEmptyItem()]);

    // Preview & UI feedback
    const [showInlinePreview, setShowInlinePreview] = useState<boolean>(false);
    const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
    const [outputModalMode, setOutputModalMode] = useState<ContractOutputMode | null>(null);
    const [previewDocFilter, setPreviewDocFilter] = useState<ContractDocType | 'all'>('all');
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [isSavingRecord, setIsSavingRecord] = useState(false);

    const showToast = useCallback((type: 'success' | 'error', text: string) => {
        setFeedback({ type, text });
        window.setTimeout(() => {
            setFeedback(prev => (prev?.text === text ? null : prev));
        }, 4000);
    }, []);

    const refreshData = useCallback(async () => {
        setSyncStatus('syncing');
        const res = await loadAllContractData(ownerId, maxSavedContracts);
        setSellerPresets(res.presets);
        setSavedParties(res.savedParties);
        setSavedStoreNames(res.savedStoreNames);
        setSavedContracts(res.savedContracts);
        setStorageType(res.storageType);
        setTableReady(res.tableReady);
        setSyncStatus(res.syncStatus);
        setLastSyncTime(res.lastSyncTime);
    }, [ownerId, maxSavedContracts]);

    useEffect(() => {
        refreshData();
    }, [refreshData]);

    const calculatedItems = useMemo(() => items.map(calculateProductItem), [items]);
    const totals = useMemo(() => calculateContractTotals(calculatedItems, meta), [calculatedItems, meta]);

    const sellerSavedParties = useMemo(
        () => savedParties.filter(p => p.role === 'seller'),
        [savedParties]
    );
    const buyerSavedParties = useMemo(
        () => savedParties.filter(p => p.role === 'buyer'),
        [savedParties]
    );

    const toggleDocSelection = (docId: ContractDocType) => {
        setSelectedDocs(prev => {
            if (prev.includes(docId)) {
                return prev.length > 1 ? prev.filter(d => d !== docId) : prev;
            }
            return [...prev, docId];
        });
    };

    const handleApplySellerPreset = (preset: SellerPreset) => {
        setSeller({ ...preset.info });
        setMeta(prev => ({
            ...prev,
            contractPrefix: preset.contractPrefix || 'KD-DMX/HĐMB'
        }));
        showToast('success', `Đã áp dụng thông tin Bên Bán: ${preset.regionName}`);
        setActiveTab('editor');
    };

    const handleApplySavedParty = (party: SavedParty) => {
        if (party.role === 'seller') {
            setSeller({ ...party.info });
        } else {
            setBuyer({ ...party.info });
        }
        showToast('success', `Đã nạp thông tin "${party.label}"`);
        setActiveTab('editor');
    };

    const handleSavePartyToDirectory = async (role: 'seller' | 'buyer', label: string) => {
        const party: SavedParty = {
            id: `party-${role}-${Date.now()}`,
            role,
            label,
            info: role === 'seller' ? { ...seller } : { ...buyer },
            ownerEmployeeId: ownerId,
            updatedAt: new Date().toISOString()
        };
        const res = await upsertSavedParty(party);
        setSavedParties(prev => [party, ...prev.filter(p => p.id !== party.id)]);
        if (!res.tableReady) setTableReady(false);
        showToast(res.ok ? 'success' : 'error', res.ok ? `Đã lưu "${label}" vào danh bạ` : res.error || 'Lưu thất bại');
    };

    const handleSaveStoreName = async (name: string) => {
        const cleanName = name.trim();
        if (!cleanName) return;
        const item: SavedStoreName = {
            id: `${STORE_NAME_RECORD_PREFIX}${Date.now()}`,
            name: cleanName,
            ownerEmployeeId: ownerId,
            updatedAt: new Date().toISOString()
        };
        const res = await upsertSavedStoreName(item);
        setSavedStoreNames(prev => [
            item,
            ...prev.filter(s => s.name.trim().toLowerCase() !== cleanName.toLowerCase())
        ]);
        if (!res.tableReady) setTableReady(false);
        showToast(
            res.ok ? 'success' : 'error',
            res.ok ? `Đã lưu tên siêu thị "${cleanName}"` : res.error || 'Đã lưu cục bộ (chưa đồng bộ Cloud)'
        );
    };

    const handleDeleteStoreName = async (id: string) => {
        setSavedStoreNames(prev => prev.filter(s => s.id !== id));
        const res = await deleteSavedStoreName(id);
        showToast(res.ok ? 'success' : 'error', res.ok ? 'Đã xóa tên siêu thị đã lưu' : res.error || 'Xóa thất bại');
    };

    const handleDeleteSavedParty = async (id: string) => {
        const res = await deleteSavedParty(id);
        if (!res.ok) {
            showToast('error', res.error || 'Không thể xóa danh bạ trên Supabase');
            return;
        }
        setSavedParties(prev => prev.filter(p => p.id !== id));
        showToast('success', 'Đã xóa khỏi danh bạ');
    };

    const handleUpdateItem = (id: string, patch: Partial<ContractProductItem>) => {
        setItems(prev =>
            prev.map(it => {
                if (it.id !== id) return it;
                const next = { ...it, ...patch };
                if (next.inputMode === 'before_and_vat') {
                    next.unitPriceAfterVat = Math.round(
                        (Number(next.unitPriceBeforeVat) || 0) * (1 + (Number(next.vatPercent) || 0) / 100)
                    );
                } else {
                    const before = Number(next.unitPriceBeforeVat) || 0;
                    const after = Number(next.unitPriceAfterVat) || 0;
                    next.vatPercent = before > 0 ? Number((((after - before) / before) * 100).toFixed(2)) : 0;
                }
                return next;
            })
        );
    };

    const handleSaveContractRecord = async (asNew: boolean) => {
        const targetId = !asNew && editingRecordId ? editingRecordId : `contract-${Date.now()}`;
        const isCreatingNew = asNew || !editingRecordId;

        if (isCreatingNew && savedContracts.length >= maxSavedContracts) {
            showToast(
                'error',
                `Mỗi tài khoản chỉ lưu tối đa ${maxSavedContracts} hợp đồng. Vui lòng xóa bớt trong tab "Đã lưu" hoặc cập nhật bản đang mở.`
            );
            return;
        }

        const autoTitle =
            recordTitle.trim() ||
            [
                meta.contractNumber ? `HĐ ${meta.contractNumber}` : 'Hồ sơ',
                buyer.companyName || buyer.representative || 'Chưa rõ Bên Mua'
            ].join(' - ');

        const nowIso = new Date().toISOString();
        const existing = savedContracts.find(r => r.id === targetId);
        const record: SavedContractRecord = {
            id: targetId,
            title: autoTitle,
            ownerEmployeeId: ownerId,
            ownerName,
            selectedDocs,
            meta,
            seller,
            buyer,
            items,
            createdAt: existing?.createdAt || nowIso,
            updatedAt: nowIso
        };

        setIsSavingRecord(true);
        try {
            const res = await upsertSavedContract(record, maxSavedContracts);
            setSavedContracts(prev =>
                [record, ...prev.filter(r => r.id !== record.id)].slice(0, maxSavedContracts)
            );
            setEditingRecordId(record.id);
            setRecordTitle(record.title);
            if (!res.tableReady) setTableReady(false);
            showToast(
                res.ok ? 'success' : 'error',
                res.ok ? `Đã lưu hồ sơ "${record.title}"` : res.error || 'Đã lưu cục bộ (chưa đồng bộ Cloud)'
            );
        } finally {
            setIsSavingRecord(false);
        }
    };

    const handleLoadSavedContract = (record: SavedContractRecord) => {
        setEditingRecordId(record.id);
        setRecordTitle(record.title);
        setSelectedDocs(record.selectedDocs.length > 0 ? record.selectedDocs : ['contract']);
        setMeta({ ...createDefaultContractMeta(), ...record.meta });
        setSeller({ ...createEmptyPartyInfo(), ...record.seller });
        setBuyer({ ...createEmptyPartyInfo(), ...record.buyer });
        setItems(record.items.length > 0 ? record.items : [createEmptyItem()]);
        setActiveTab('editor');
        showToast('success', `Đã nạp hồ sơ "${record.title}" lên form để chỉnh sửa`);
    };

    const handleResetNewContract = () => {
        setEditingRecordId(null);
        setRecordTitle('');
        setMeta(createDefaultContractMeta());
        setBuyer(createEmptyPartyInfo());
        setItems([createEmptyItem()]);
        showToast('success', 'Đã tạo form hợp đồng mới');
    };

    const docsToRender = useMemo(() => {
        if (previewDocFilter === 'all') return selectedDocs;
        return selectedDocs.includes(previewDocFilter) ? [previewDocFilter] : selectedDocs;
    }, [previewDocFilter, selectedDocs]);

    return (
        <div className="max-w-7xl mx-auto px-2 sm:px-4 py-3 space-y-3">
            {/* Tầng 1: Dải trạng thái Cloud */}
            <CloudDataSyncStatusBanner
                storageType={storageType}
                syncStatus={syncStatus}
                tableReady={tableReady}
                tableName={SALES_CONTRACT_TABLE_NAME}
                sqlDdl={SALES_CONTRACT_SQL_DDL}
                lastSyncTime={lastSyncTime}
                onSyncNow={refreshData}
                compact
            />

            {/* Tầng 2: Tiêu đề & Segmented Tabs */}
            <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                    <h1 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
                        <FileText className="w-5 h-5 text-blue-600" aria-hidden="true" />
                        Hợp đồng mua bán
                    </h1>
                </div>

                <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
                    <button
                        type="button"
                        onClick={() => setActiveTab('editor')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            activeTab === 'editor'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                        Soạn thảo &amp; In
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('saved')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            activeTab === 'saved'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                        Đã lưu ({savedContracts.length}/{maxSavedContracts})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('directory')}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            activeTab === 'directory'
                                ? 'bg-white text-blue-700 shadow-sm'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        Danh bạ &amp; Vùng miền
                    </button>
                    {canUseComplianceChecker && (
                        <button
                            type="button"
                            onClick={() => setActiveTab('compliance')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                activeTab === 'compliance'
                                    ? 'bg-white text-violet-700 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                            Đối chiếu mẫu
                        </button>
                    )}
                </div>
            </div>

            {feedback && (
                <div
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border ${
                        feedback.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                >
                    {feedback.text}
                </div>
            )}

            {/* TAB 1: SOẠN THẢO & XEM TRƯỚC */}
            {activeTab === 'editor' && (
                <>
                    {/* Thanh điều khiển Xem trước & In trên Desktop */}
                    <div className="hidden xl:flex items-center justify-between gap-3 bg-white rounded-xl border border-slate-200 px-3.5 py-2.5 shadow-sm">
                        <div className="text-xs text-slate-600">
                            Đang chọn <b className="text-slate-900">{selectedDocs.length}</b> tài liệu • Giá trị:{' '}
                            <b className="text-blue-700 tabular-nums">{formatVnd(totals.totalAfterVat)} đ</b>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowInlinePreview(prev => !prev)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                    showInlinePreview
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                                }`}
                            >
                                {showInlinePreview ? (
                                    <>
                                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                        Tắt khung xem trước
                                    </>
                                ) : (
                                    <>
                                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                        Bật xem trước bên cạnh
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={() => setShowPreviewModal(true)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                            >
                                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                                Xem trước A4 (Riêng)
                            </button>
                            <button
                                type="button"
                                onClick={() => setOutputModalMode('print')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
                            >
                                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                                In ấn
                            </button>
                            <button
                                type="button"
                                onClick={() => setOutputModalMode('pdf')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                            >
                                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                                Xuất PDF
                            </button>
                        </div>
                    </div>

                    {/* Thanh chuyển nhanh Form / Preview trên mobile */}
                    <div className="xl:hidden grid grid-cols-2 gap-2 sticky top-2 z-20 bg-slate-100/95 backdrop-blur p-1.5 rounded-xl border border-slate-200 shadow-sm">
                        <button
                            type="button"
                            onClick={() => setMobilePane('form')}
                            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                                mobilePane === 'form'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-white text-slate-700'
                            }`}
                        >
                            <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                            1. Nhập thông tin
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobilePane('preview')}
                            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                                mobilePane === 'preview'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-white text-slate-700'
                            }`}
                        >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            2. Xem &amp; In ({selectedDocs.length})
                        </button>
                    </div>

                    <div
                        className={`grid grid-cols-1 gap-4 items-start ${
                            showInlinePreview ? 'xl:grid-cols-12' : 'xl:grid-cols-1 max-w-5xl mx-auto'
                        }`}
                    >
                        {/* Cột trái: Form nhập liệu */}
                        <div
                            className={`${showInlinePreview ? 'xl:col-span-5' : ''} space-y-3 ${
                                mobilePane === 'form' ? 'block' : 'hidden xl:block'
                            }`}
                        >
                            {/* Chọn loại tài liệu */}
                            <div className="bg-white rounded-xl border border-blue-300 shadow-sm overflow-hidden">
                                <div className="px-3 sm:px-4 py-2.5 bg-blue-50 border-b border-blue-200 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-blue-950 flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-lg bg-blue-600 text-white inline-flex items-center justify-center">
                                            <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                                        </span>
                                        Chọn tài liệu cần tạo ({selectedDocs.length}/6)
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSelectedDocs(
                                                selectedDocs.length === CONTRACT_DOC_OPTIONS.length
                                                    ? ['contract']
                                                    : CONTRACT_DOC_OPTIONS.map(d => d.id)
                                            )
                                        }
                                        className="text-xs font-bold text-blue-700 hover:underline"
                                    >
                                        {selectedDocs.length === CONTRACT_DOC_OPTIONS.length
                                            ? 'Chỉ chọn HĐMB'
                                            : 'Chọn tất cả'}
                                    </button>
                                </div>
                                <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {CONTRACT_DOC_OPTIONS.map(doc => {
                                        const checked = selectedDocs.includes(doc.id);
                                        return (
                                            <label
                                                key={doc.id}
                                                className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                                                    checked
                                                        ? 'bg-blue-50/70 border-blue-300 text-blue-950'
                                                        : 'bg-slate-50/50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleDocSelection(doc.id)}
                                                    className="mt-0.5 rounded border-slate-300 text-blue-600"
                                                />
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold leading-tight">{doc.label}</div>
                                                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                                                        {doc.description}
                                                    </div>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Thông tin chung / Số chứng từ */}
                            <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
                                <div className="px-3 sm:px-4 py-2.5 bg-slate-100 border-b border-slate-300 flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-slate-700 text-white inline-flex items-center justify-center">
                                        <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                                    </span>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Thông tin chứng từ &amp; Ngày tháng
                                    </h3>
                                </div>
                                <div className="p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Số HĐ
                                        </label>
                                        <input
                                            type="text"
                                            value={meta.contractNumber}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, contractNumber: e.target.value }))
                                            }
                                            placeholder="VD: 01"
                                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Năm</label>
                                        <input
                                            type="text"
                                            value={meta.contractYear}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, contractYear: e.target.value }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Tiền tố HĐ
                                        </label>
                                        <input
                                            type="text"
                                            value={meta.contractPrefix}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, contractPrefix: e.target.value }))
                                            }
                                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="block text-xs font-semibold text-slate-700">
                                                Ngày ký HĐ
                                            </label>
                                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={!meta.signDate}
                                                    onChange={e =>
                                                        setMeta(prev => ({
                                                            ...prev,
                                                            signDate: e.target.checked
                                                                ? ''
                                                                : new Date().toISOString().slice(0, 10)
                                                        }))
                                                    }
                                                    className="rounded border-slate-300 text-blue-600"
                                                />
                                                Để trống
                                            </label>
                                        </div>
                                        {meta.signDate ? (
                                            <input
                                                type="date"
                                                value={meta.signDate}
                                                onChange={e =>
                                                    setMeta(prev => ({ ...prev, signDate: e.target.value }))
                                                }
                                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                                            />
                                        ) : (
                                            <div className="w-full px-2 py-1.5 text-xs rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-500">
                                                ___/___/202_ (điền tay)
                                            </div>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Ngày bàn giao
                                        </label>
                                        <input
                                            type="date"
                                            value={meta.handoverDate}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, handoverDate: e.target.value }))
                                            }
                                            className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Ngày thanh lý
                                        </label>
                                        <input
                                            type="date"
                                            value={meta.liquidationDate}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, liquidationDate: e.target.value }))
                                            }
                                            className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>

                                    <div className="col-span-2 sm:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Địa điểm giao hàng (Điều 2.2 HĐMB)
                                        </label>
                                        <input
                                            type="text"
                                            value={meta.deliveryAddress}
                                            onChange={e =>
                                                setMeta(prev => ({ ...prev, deliveryAddress: e.target.value }))
                                            }
                                            placeholder="Địa chỉ giao hàng thực tế"
                                            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Bên Bán (Bên B) */}
                            <PartyFormSection
                                role="seller"
                                title="Thông tin Bên Bán (Bên B)"
                                value={seller}
                                onChange={setSeller}
                                onReset={() => setSeller(createEmptyPartyInfo())}
                                onSaveToDirectory={label => handleSavePartyToDirectory('seller', label)}
                                savedParties={sellerSavedParties}
                                sellerPresets={sellerPresets}
                                onApplySellerPreset={handleApplySellerPreset}
                                onApplySavedParty={handleApplySavedParty}
                                storeNameSuggestions={workingStoreSuggestions}
                                savedStoreNames={savedStoreNames}
                                onSaveStoreName={handleSaveStoreName}
                                onDeleteStoreName={handleDeleteStoreName}
                                onDeleteSavedParty={handleDeleteSavedParty}
                            />

                            {/* Bên Mua (Bên A) */}
                            <PartyFormSection
                                role="buyer"
                                title="Thông tin Bên Mua (Bên A)"
                                value={buyer}
                                onChange={setBuyer}
                                onReset={() => setBuyer(createEmptyPartyInfo())}
                                onSaveToDirectory={label => handleSavePartyToDirectory('buyer', label)}
                                savedParties={buyerSavedParties}
                                onApplySavedParty={handleApplySavedParty}
                                onDeleteSavedParty={handleDeleteSavedParty}
                            />

                            {/* Hàng hóa & Thuế VAT */}
                            <div className="bg-white rounded-xl border border-amber-300 shadow-sm overflow-hidden">
                                <div className="px-3 sm:px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-lg bg-amber-600 text-white inline-flex items-center justify-center">
                                            <Package className="w-3.5 h-3.5" aria-hidden="true" />
                                        </span>
                                        Hàng hóa &amp; Thuế VAT ({items.length})
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={() => setItems(prev => [...prev, createEmptyItem()])}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700"
                                    >
                                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                        Thêm dòng
                                    </button>
                                </div>

                                <div className="p-3 sm:p-4 space-y-3">
                                <div className="space-y-2.5">
                                    {calculatedItems.map((item, idx) => (
                                        <div
                                            key={item.id}
                                            className="p-2.5 rounded-xl border border-amber-200 bg-amber-50/30 space-y-2"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-bold text-slate-700">
                                                    Sản phẩm #{idx + 1}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <select
                                                        value={item.inputMode}
                                                        onChange={e =>
                                                            handleUpdateItem(item.id, {
                                                                inputMode: e.target.value as PriceInputMode
                                                            })
                                                        }
                                                        className="px-2 py-1 text-[11px] font-semibold rounded-md border border-slate-300 bg-white text-slate-700"
                                                    >
                                                        <option value="before_and_vat">
                                                            Nhập Trước thuế + %VAT → Tính Sau thuế
                                                        </option>
                                                        <option value="before_and_after">
                                                            Nhập Trước thuế + Sau thuế → Tính %VAT
                                                        </option>
                                                    </select>
                                                    {items.length > 1 && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setItems(prev => prev.filter(p => p.id !== item.id))
                                                            }
                                                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                                                            aria-label="Xóa sản phẩm"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <input
                                                type="text"
                                                value={item.name}
                                                onChange={e => handleUpdateItem(item.id, { name: e.target.value })}
                                                placeholder="Tên / Mô tả chi tiết hàng hóa"
                                                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                                            />

                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                        Số lượng
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        value={item.quantity}
                                                        onChange={e =>
                                                            handleUpdateItem(item.id, {
                                                                quantity: Math.max(1, Number(e.target.value) || 1)
                                                            })
                                                        }
                                                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-right tabular-nums"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                        Đơn giá trước thuế
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        value={item.unitPriceBeforeVat || ''}
                                                        onChange={e =>
                                                            handleUpdateItem(item.id, {
                                                                unitPriceBeforeVat: Number(e.target.value) || 0
                                                            })
                                                        }
                                                        placeholder="0"
                                                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-right tabular-nums"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                        % VAT
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        step="0.1"
                                                        disabled={item.inputMode === 'before_and_after'}
                                                        value={item.effectiveVatPercent}
                                                        onChange={e =>
                                                            handleUpdateItem(item.id, {
                                                                vatPercent: Number(e.target.value) || 0
                                                            })
                                                        }
                                                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-right tabular-nums"
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                        Đơn giá sau thuế
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        disabled={item.inputMode === 'before_and_vat'}
                                                        value={item.unitPriceAfterVat || ''}
                                                        onChange={e =>
                                                            handleUpdateItem(item.id, {
                                                                unitPriceAfterVat: Number(e.target.value) || 0
                                                            })
                                                        }
                                                        placeholder="0"
                                                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white disabled:bg-slate-100 text-right tabular-nums"
                                                    />
                                                </div>
                                            </div>

                                            {selectedDocs.includes('quotation') && (
                                                <div className="grid grid-cols-2 gap-2 pt-1">
                                                    <div>
                                                        <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                                                            Giá niêm yết (nếu khác giá sau KM, dùng cho bảng báo giá)
                                                        </label>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            value={item.retailPrice || ''}
                                                            onChange={e =>
                                                                handleUpdateItem(item.id, {
                                                                    retailPrice: Number(e.target.value) || 0
                                                                })
                                                            }
                                                            placeholder={String(item.unitPriceAfterVat || 0)}
                                                            className="w-full px-2 py-1 text-xs rounded-lg border border-slate-300 bg-white text-right tabular-nums"
                                                        />
                                                    </div>
                                                    <div className="flex items-end justify-end text-[11px] text-slate-600 pb-1">
                                                        Thành tiền sau thuế:{' '}
                                                        <b className="ml-1 text-slate-900 tabular-nums">
                                                            {formatVnd(item.amountAfterVat)} đ
                                                        </b>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {/* Tổng hợp tiền */}
                                <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-slate-600">Tổng tiền (chưa thuế):</span>
                                        <span className="font-bold tabular-nums">{formatVnd(totals.totalBeforeVat)} đ</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-600">Thuế giá trị gia tăng (VAT):</span>
                                        <span className="font-bold tabular-nums">{formatVnd(totals.totalVat)} đ</span>
                                    </div>
                                    <div className="flex justify-between text-sm pt-1 border-t border-blue-200">
                                        <span className="font-bold text-blue-950">Tổng tiền (đã gồm VAT):</span>
                                        <span className="font-black text-blue-700 tabular-nums">
                                            {formatVnd(totals.totalAfterVat)} đ
                                        </span>
                                    </div>
                                    <div className="text-[11px] italic text-slate-700 pt-0.5">
                                        Bằng chữ: <b>{numberToVietnameseWords(totals.totalAfterVat)}</b>
                                    </div>
                                </div>
                                </div>
                            </div>

                            {/* Tùy chọn Bảng báo giá */}
                            {selectedDocs.includes('quotation') && (
                                <div className="bg-white rounded-xl border border-violet-300 shadow-sm overflow-hidden">
                                    <div className="px-3 sm:px-4 py-2.5 bg-violet-50 border-b border-violet-200 flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-lg bg-violet-600 text-white inline-flex items-center justify-center">
                                            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                                        </span>
                                        <h3 className="text-sm font-bold text-violet-950">Tùy chọn Bảng báo giá</h3>
                                    </div>
                                    <div className="p-3 sm:p-4 space-y-2.5">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Ngày báo giá
                                            </label>
                                            <input
                                                type="date"
                                                value={meta.quoteDate}
                                                onChange={e =>
                                                    setMeta(prev => ({ ...prev, quoteDate: e.target.value }))
                                                }
                                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                                Hiệu lực đến
                                            </label>
                                            <input
                                                type="date"
                                                value={meta.quoteValidUntil}
                                                onChange={e =>
                                                    setMeta(prev => ({ ...prev, quoteValidUntil: e.target.value }))
                                                }
                                                className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 pt-1">
                                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                            <input
                                                type="checkbox"
                                                checked={meta.enableComboDiscount}
                                                onChange={e =>
                                                    setMeta(prev => ({
                                                        ...prev,
                                                        enableComboDiscount: e.target.checked
                                                    }))
                                                }
                                                className="rounded border-slate-300 text-blue-600"
                                            />
                                            Áp dụng ưu đãi combo (%)
                                        </label>
                                        {meta.enableComboDiscount && (
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                step="0.5"
                                                value={meta.comboDiscountPercent}
                                                onChange={e =>
                                                    setMeta(prev => ({
                                                        ...prev,
                                                        comboDiscountPercent: Number(e.target.value) || 0
                                                    }))
                                                }
                                                className="w-20 px-2 py-1 text-xs rounded-lg border border-slate-300 text-right"
                                            />
                                        )}
                                    </div>

                                    <div>
                                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                                            <input
                                                type="checkbox"
                                                checked={meta.enableGeneralPromo}
                                                onChange={e =>
                                                    setMeta(prev => ({
                                                        ...prev,
                                                        enableGeneralPromo: e.target.checked
                                                    }))
                                                }
                                                className="rounded border-slate-300 text-blue-600"
                                            />
                                            Hiển thị khối Chương trình khuyến mãi chung
                                        </label>
                                        {meta.enableGeneralPromo && (
                                            <div className="space-y-1.5">
                                                <input
                                                    type="text"
                                                    value={meta.generalPromoTitle}
                                                    onChange={e =>
                                                        setMeta(prev => ({
                                                            ...prev,
                                                            generalPromoTitle: e.target.value
                                                        }))
                                                    }
                                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                                />
                                                <textarea
                                                    rows={4}
                                                    value={meta.generalPromoContent}
                                                    onChange={e =>
                                                        setMeta(prev => ({
                                                            ...prev,
                                                            generalPromoContent: e.target.value
                                                        }))
                                                    }
                                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                                />
                                            </div>
                                        )}
                                    </div>
                                    </div>
                                </div>
                            )}

                            {/* Lưu hồ sơ hợp đồng */}
                            <div className="bg-white rounded-xl border border-teal-300 shadow-sm overflow-hidden">
                                <div className="px-3 sm:px-4 py-2.5 bg-teal-50 border-b border-teal-200 flex items-center justify-between">
                                    <h3 className="text-sm font-bold text-teal-950 flex items-center gap-2">
                                        <span className="w-6 h-6 rounded-lg bg-teal-600 text-white inline-flex items-center justify-center">
                                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                        </span>
                                        Lưu hồ sơ ({savedContracts.length}/{maxSavedContracts})
                                    </h3>
                                    <button
                                        type="button"
                                        onClick={handleResetNewContract}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950"
                                    >
                                        <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        Tạo mới
                                    </button>
                                </div>
                                <div className="p-3 sm:p-4 space-y-2.5">
                                <input
                                    type="text"
                                    value={recordTitle}
                                    onChange={e => setRecordTitle(e.target.value)}
                                    placeholder="Tên gợi nhớ hồ sơ (VD: HĐ 01 - Công ty Thời Trang Danh Giá)"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300"
                                />
                                <div className="flex flex-wrap gap-2">
                                    {editingRecordId && (
                                        <button
                                            type="button"
                                            disabled={isSavingRecord}
                                            onClick={() => handleSaveContractRecord(false)}
                                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                            Cập nhật bản đang mở
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={isSavingRecord}
                                        onClick={() => handleSaveContractRecord(true)}
                                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                                    >
                                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                        {editingRecordId ? 'Lưu thành bản mới' : 'Lưu hồ sơ hợp đồng'}
                                    </button>
                                </div>
                                </div>
                            </div>
                        </div>

                        {/* Cột phải: Xem trước chuẩn A4 cố định chiều cao 1 trang + scrollbar */}
                        <div
                            className={`${showInlinePreview ? 'xl:col-span-7 xl:sticky xl:top-2' : 'xl:hidden'} space-y-3 ${
                                mobilePane === 'preview' ? 'block' : 'hidden'
                            }`}
                        >
                            <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setPreviewDocFilter('all')}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                                            previewDocFilter === 'all'
                                                ? 'bg-slate-900 text-white'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                        }`}
                                    >
                                        Tất cả ({selectedDocs.length})
                                    </button>
                                    {selectedDocs.map(docId => {
                                        const info = CONTRACT_DOC_OPTIONS.find(d => d.id === docId);
                                        return (
                                            <button
                                                key={docId}
                                                type="button"
                                                onClick={() => setPreviewDocFilter(docId)}
                                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                                                    previewDocFilter === docId
                                                        ? 'bg-blue-600 text-white'
                                                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                }`}
                                            >
                                                {info?.shortLabel || docId}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setShowPreviewModal(true)}
                                        className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                                        title="Mở cửa sổ xem trước riêng"
                                    >
                                        <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOutputModalMode('print')}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
                                    >
                                        <Printer className="w-4 h-4" aria-hidden="true" />
                                        In ấn
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setOutputModalMode('pdf')}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
                                    >
                                        <FileDown className="w-4 h-4" aria-hidden="true" />
                                        Xuất PDF
                                    </button>
                                </div>
                            </div>

                            <div className="bg-slate-200/70 rounded-xl p-2 sm:p-4 overflow-auto h-[820px] max-h-[calc(100vh-170px)] border border-slate-300">
                                <div className="space-y-6">
                                    {docsToRender.map(docType => (
                                        <div key={docType}>
                                            {renderContractDocument(docType, {
                                                meta,
                                                seller,
                                                buyer,
                                                items: calculatedItems
                                            })}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Modal Xem trước A4 riêng */}
                    {showPreviewModal && (
                        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
                            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl flex flex-col max-h-[94vh]">
                                <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setPreviewDocFilter('all')}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                                                previewDocFilter === 'all'
                                                    ? 'bg-slate-900 text-white'
                                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                        >
                                            Tất cả ({selectedDocs.length})
                                        </button>
                                        {selectedDocs.map(docId => {
                                            const info = CONTRACT_DOC_OPTIONS.find(d => d.id === docId);
                                            return (
                                                <button
                                                    key={docId}
                                                    type="button"
                                                    onClick={() => setPreviewDocFilter(docId)}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                                        previewDocFilter === docId
                                                            ? 'bg-blue-600 text-white'
                                                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {info?.shortLabel || docId}
                                                </button>
                                            );
                                        })}
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setOutputModalMode('print')}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700"
                                        >
                                            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                                            In ấn
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setOutputModalMode('pdf')}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700"
                                        >
                                            <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                                            Xuất PDF
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setShowPreviewModal(false)}
                                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                            aria-label="Đóng cửa sổ xem trước"
                                        >
                                            <X className="w-4 h-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-auto bg-slate-200/80 p-3 sm:p-6">
                                    <div className="space-y-6">
                                        {docsToRender.map(docType => (
                                            <div key={docType}>
                                                {renderContractDocument(docType, {
                                                    meta,
                                                    seller,
                                                    buyer,
                                                    items: calculatedItems
                                                })}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Modal In ấn (có cảnh báo) & Xuất PDF / DOCX (lẻ từng file / gộp bộ hồ sơ) */}
                    <ContractOutputModal
                        isOpen={outputModalMode !== null}
                        mode={outputModalMode || 'print'}
                        canExportDocx={canDownloadDocx}
                        selectedDocs={selectedDocs}
                        meta={meta}
                        seller={seller}
                        buyer={buyer}
                        items={calculatedItems}
                        onClose={() => setOutputModalMode(null)}
                    />
                </>
            )}

            {/* TAB 2: LỊCH SỬ ĐÃ LƯU */}
            {activeTab === 'saved' && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div>
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <FileCheck2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
                                Hồ sơ hợp đồng đã lưu ({savedContracts.length}/{maxSavedContracts})
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Chọn &ldquo;Nạp lên form&rdquo; để chỉnh sửa lại thông tin, in hoặc xuất PDF lại bất cứ lúc nào.
                            </p>
                        </div>
                    </div>

                    {savedContracts.length === 0 ? (
                        <div className="text-center py-8 text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
                            Chưa có hồ sơ hợp đồng nào được lưu.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {savedContracts.map(rec => {
                                const recTotal = calculateContractTotals(
                                    rec.items.map(calculateProductItem),
                                    rec.meta
                                );
                                return (
                                    <div
                                        key={rec.id}
                                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-2.5"
                                    >
                                        <div>
                                            <div className="text-xs font-bold text-slate-900">{rec.title}</div>
                                            <div className="text-[11px] text-slate-600 mt-1">
                                                Bên Mua: <b>{rec.buyer.companyName || '---'}</b>
                                            </div>
                                            <div className="text-[11px] text-slate-600">
                                                Giá trị (VAT):{' '}
                                                <b className="text-blue-700 tabular-nums">
                                                    {formatVnd(recTotal.totalAfterVat)} đ
                                                </b>
                                            </div>
                                            <div className="text-[10.5px] text-slate-500 mt-1">
                                                Tài liệu: {rec.selectedDocs.length} mẫu • Cập nhật:{' '}
                                                {new Date(rec.updatedAt).toLocaleString('vi-VN')}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                                            <button
                                                type="button"
                                                onClick={() => handleLoadSavedContract(rec)}
                                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700"
                                            >
                                                Nạp lên form
                                            </button>
                                            <button
                                                type="button"
                                                onClick={async () => {
                                                    const res = await deleteSavedContract(rec.id);
                                                    if (!res.ok) {
                                                        showToast('error', res.error || 'Không thể xóa hồ sơ trên Cloud');
                                                        return;
                                                    }
                                                    setSavedContracts(prev => prev.filter(c => c.id !== rec.id));
                                                    if (editingRecordId === rec.id) setEditingRecordId(null);
                                                    showToast('success', `Đã xóa hồ sơ "${rec.title}"`);
                                                }}
                                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                                                aria-label="Xóa hồ sơ"
                                            >
                                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: DANH BẠ & VÙNG MIỀN */}
            {activeTab === 'directory' && (
                <PresetAndDirectoryTab
                    isAdmin={isAdmin}
                    sellerPresets={sellerPresets}
                    savedParties={savedParties}
                    onApplySellerPreset={handleApplySellerPreset}
                    onApplySavedParty={handleApplySavedParty}
                    onSavePreset={async preset => {
                        const res = await upsertSellerPreset(preset, ownerName);
                        setSellerPresets(prev => [preset, ...prev.filter(p => p.id !== preset.id)]);
                        if (!res.tableReady) setTableReady(false);
                        showToast(
                            res.ok ? 'success' : 'error',
                            res.ok ? `Đã lưu cấu hình vùng "${preset.regionName}"` : res.error || 'Lỗi lưu cấu hình'
                        );
                    }}
                    onDeletePreset={async id => {
                        const res = await deleteSellerPreset(id);
                        if (!res.ok) {
                            showToast('error', res.error || 'Không thể xóa cấu hình vùng trên Supabase');
                            return;
                        }
                        setSellerPresets(prev => prev.filter(p => p.id !== id));
                        showToast('success', 'Đã xóa cấu hình vùng trên Cloud');
                    }}
                    onDeleteSavedParty={handleDeleteSavedParty}
                />
            )}

            {/* TAB 4: ĐỐI CHIẾU MẪU (ADMIN / VIP / NV 26479) */}
            {activeTab === 'compliance' && canUseComplianceChecker && (
                <ContractComplianceTab
                    formSnapshot={{
                        meta,
                        seller,
                        buyer,
                        totalAfterVat: totals.totalAfterVat
                    }}
                    onApplyExtractedFields={(fields: ExtractedContractFields) => {
                        if (fields.contractNumber) {
                            setMeta(prev => ({
                                ...prev,
                                contractNumber: prev.contractNumber || fields.contractNumber || ''
                            }));
                        }
                        if (fields.buyerCompanyName || fields.taxCodes.length > 0) {
                            setBuyer(prev => ({
                                ...prev,
                                companyName: prev.companyName || fields.buyerCompanyName || '',
                                taxCode: prev.taxCode || fields.taxCodes[0] || ''
                            }));
                        }
                        setActiveTab('editor');
                        showToast('success', 'Đã nạp các thông tin đọc được sang form Soạn thảo (không ghi đè ô đã nhập)');
                    }}
                />
            )}
        </div>
    );
}
