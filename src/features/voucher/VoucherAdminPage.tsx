import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
    Ticket,
    Plus,
    RotateCcw,
    Store,
    RefreshCw,
    Sparkles,
    ShieldAlert,
    Database,
    Code,
    Lock,
    QrCode,
    AlertTriangle,
    CheckCircle2,
    Cloud,
    CloudOff,
    UploadCloud,
    Trash2,
    Search,
    Sliders,
    Zap,
    FileSpreadsheet,
    Eye,
    EyeOff,
    Edit3,
    Hash,
    Copy,
    Download,
    Puzzle,
    X
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import { exportVoucherInventoryToExcel } from './utils/voucherExcelHelper';
import { fetchStores, type StoreItem } from '../../core/lib/storage';
import { getShortStoreName, isStoreMatch, formatDate } from '../../core/lib/formatters';
import type { VoucherItem, VoucherDistributionRule } from './types';
import {
    fetchStoreVouchers,
    analyzeHoardingRisks,
    resetClaimedVoucher,
    markVoucherUsed,
    deleteVoucher,
    deleteVouchersBatch,
    deleteCampaignVouchers,
    deleteCampaignsBatch,
    renameVoucherCampaign,
    checkSupabaseVoucherTable,
    cleanupLegacyLocalStorageVouchers,
    type SupabaseStorageStatus,
    STORE_VOUCHERS_SQL,
    VOUCHER_MIGRATION_ADD_IS_HIDDEN_SQL,
    getVoucherDistributionConfig,
    fetchVoucherCampaignStatuses,
    saveVoucherCampaignStatus,
    saveVoucherCampaignHiddenStatus,
    isCampaignHidden,
    isCampaignOrDenomEnded,
    isCampaignEndedOrHidden,
    updateVariantQuotaPolicy
} from './services/voucherService';
import type { VoucherCampaignStatusConfig } from './types';
import VoucherAdminStats from './components/VoucherAdminStats';
import VoucherStockSummaryTable from './components/VoucherStockSummaryTable';
import VoucherHoardingTable from './components/VoucherHoardingTable';
import VoucherListTable from './components/VoucherListTable';
import VoucherImportModal from './components/VoucherImportModal';
import VoucherBulkCheckModal from './components/VoucherBulkCheckModal';
import VoucherResetModal from './components/VoucherResetModal';
import VoucherQrDoubleCheckModal from './components/VoucherQrDoubleCheckModal';
import VoucherCleanModal from './components/VoucherCleanModal';
import VoucherEditModal from './components/VoucherEditModal';
import VoucherBatchEditModal from './components/VoucherBatchEditModal';
import VoucherRuleConfigModal from './components/VoucherRuleConfigModal';
import VoucherHideCampaignModal, { type VoucherHideVariantTarget } from './components/VoucherHideCampaignModal';
import VoucherDeleteCampaignModal from './components/VoucherDeleteCampaignModal';
import VoucherRenameCampaignModal from './components/VoucherRenameCampaignModal';

export default function VoucherAdminPage() {
    const { currentUser, isAdmin, canConfigure } = useAuth();
    const canManageVouchers = isAdmin || canConfigure || ['ADMIN', 'QUAN_LY', 'TRUONG_CA'].includes(currentUser.role);

    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>('all');
    const [vouchers, setVouchers] = useState<VoucherItem[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [toastMessage, setToastMessage] = useState<string>('');
    const [cloudStatus, setCloudStatus] = useState<SupabaseStorageStatus | null>(null);
    const [campaignStatuses, setCampaignStatuses] = useState<Record<string, VoucherCampaignStatusConfig>>({});

    // Modal state
    const [isImportModalOpen, setIsImportModalOpen] = useState<boolean>(false);
    const [isExtensionModalOpen, setIsExtensionModalOpen] = useState<boolean>(false);
    const [importPresetCodes, setImportPresetCodes] = useState<string[]>([]);
    const [isBulkCheckModalOpen, setIsBulkCheckModalOpen] = useState<boolean>(false);
    const [importPreset, setImportPreset] = useState<{
        campaignName: string;
        programCode?: string;
        denomination: number;
        description?: string;
    } | null>(null);
    const [isResetModalOpen, setIsResetModalOpen] = useState<boolean>(false);
    const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);
    const [isCleanModalOpen, setIsCleanModalOpen] = useState<boolean>(false);
    const [isHideCampaignModalOpen, setIsHideCampaignModalOpen] = useState<boolean>(false);
    const [isDeleteCampaignModalOpen, setIsDeleteCampaignModalOpen] = useState<boolean>(false);
    const [isRenameCampaignModalOpen, setIsRenameCampaignModalOpen] = useState<boolean>(false);
    const [renameTargetCampaign, setRenameTargetCampaign] = useState<string>('');
    const [qrModalVouchers, setQrModalVouchers] = useState<VoucherItem[]>([]);
    const [filterEmployeeId, setFilterEmployeeId] = useState<string>('');
    const [filterStatusFromStats, setFilterStatusFromStats] = useState<string>('ALL');
    const [showSqlModal, setShowSqlModal] = useState<boolean>(false);
    // Cấu hình quy tắc cấp mã voucher (FIFO / FEFO / LIFO)
    const [distributionRule, setDistributionRule] = useState<VoucherDistributionRule>('FIFO');
    const [isRuleModalOpen, setIsRuleModalOpen] = useState<boolean>(false);
    const { canExportExcel } = useExcelExportPermission('/quan-ly-voucher');
    const [isExportingExcel, setIsExportingExcel] = useState<boolean>(false);
    // Edit / Batch-edit modal
    const [editingVoucher, setEditingVoucher] = useState<VoucherItem | null>(null);
    const [batchEditVouchers, setBatchEditVouchers] = useState<VoucherItem[]>([]);

    const accessible = useMemo(() => {
        return currentUser.accessible_stores && currentUser.accessible_stores.length > 0
            ? currentUser.accessible_stores
            : (currentUser.store_name ? [currentUser.store_name] : []);
    }, [currentUser]);

    // Phân quyền ST cho quản lý xem số liệu
    const allowedStores = useMemo<StoreItem[]>(() => {
        if (!stores || stores.length === 0) return [];
        if (isAdmin) return stores;
        if (accessible.length === 0) return stores;
        return stores.filter(s => accessible.some(acc => isStoreMatch(s.name, acc, stores)));
    }, [stores, accessible, isAdmin]);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 3500);
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const [storesRes, voucherList, statusRes, configRes, statusesRes] = await Promise.all([
                fetchStores(),
                fetchStoreVouchers(selectedStore, accessible, currentUser.full_name || currentUser.employee_id, isAdmin),
                checkSupabaseVoucherTable(),
                getVoucherDistributionConfig(),
                fetchVoucherCampaignStatuses()
            ]);
            if (storesRes.success) setStores(storesRes.data);
            setVouchers(voucherList);
            setCloudStatus(statusRes);
            if (statusesRes) setCampaignStatuses(statusesRes);
            if (configRes && configRes.rule_type) {
                setDistributionRule(configRes.rule_type);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleToggleCampaignEndStatus = async (campaignName: string, denomination: number, currentIsEnded: boolean, programCode?: string) => {
        const denomLabel = denomination > 0 ? `${denomination.toLocaleString('vi-VN')}đ` : 'tất cả mệnh giá';
        const pCodeLabel = programCode ? ` [${programCode}]` : '';
        if (!currentIsEnded) {
            const confirm = window.confirm(
                `Xác nhận đánh dấu HẾT MÃ HOÀN TOÀN - KẾT THÚC CHƯƠNG TRÌNH cho:\n\n• Chương trình: "${campaignName}"${pCodeLabel}\n• Mệnh giá: ${denomLabel}\n\nSau khi xác nhận, nhân viên tại trang Cấp mã sẽ thấy thông báo: "Hết mã - Kết thúc chương trình" và không thể lấy mã loại này nữa.`
            );
            if (!confirm) return;

            const res = await saveVoucherCampaignStatus(
                campaignName,
                denomination,
                true,
                currentUser.full_name || currentUser.employee_id || 'Quản lý',
                programCode
            );
            if (res.success) {
                showToast(`⛔ Đã đánh dấu kết thúc chương trình cho "${campaignName}"${pCodeLabel} (${denomLabel})!`);
                await loadData();
            } else {
                showToast(`❌ Lỗi cập nhật: ${res.error}`);
            }
        } else {
            const confirm = window.confirm(
                `Mở lại chương trình "${campaignName}"${pCodeLabel} (${denomLabel}) để tiếp tục nạp thêm mã và cho phép nhân viên nhận mã?`
            );
            if (!confirm) return;

            const res = await saveVoucherCampaignStatus(
                campaignName,
                denomination,
                false,
                currentUser.full_name || currentUser.employee_id || 'Quản lý',
                programCode
            );
            if (res.success) {
                showToast(`🟢 Đã mở lại chương trình "${campaignName}"${pCodeLabel} (${denomLabel})!`);
                await loadData();
            } else {
                showToast(`❌ Lỗi cập nhật: ${res.error}`);
            }
        }
    };

    const handleToggleCampaignHiddenStatus = async (
        campaignName: string,
        currentIsHidden: boolean,
        denomination?: number,
        programCode?: string
    ) => {
        const cleanPCode = (programCode || '').trim().toUpperCase();
        const cleanDenom = Number(denomination) || 0;
        const isVariantScoped = cleanDenom > 0 || Boolean(cleanPCode);
        const variantLabel = isVariantScoped
            ? `"${campaignName}"${cleanPCode ? ` [${cleanPCode}]` : ''}${cleanDenom > 0 ? ` (${cleanDenom.toLocaleString('vi-VN')}đ)` : ''}`
            : `chương trình "${campaignName}"`;

        if (!currentIsHidden) {
            const confirmMsg = isVariantScoped
                ? `Xác nhận ẨN RIÊNG loại PMH ${variantLabel}?\n\n• Các mệnh giá / mã định danh khác trong cùng chương trình VẪN HIỂN THỊ BÌNH THƯỜNG.\n• Dữ liệu mã voucher của loại PMH này được BẢO TOÀN LƯU TRỮ 100% trong kho.\n• Hệ thống sẽ TẮT CẢNH BÁO MÃ HẾT HẠN cho loại PMH này.\n\nBạn có thể mở lại hiển thị bất kỳ lúc nào!`
                : `Xác nhận ẨN CHƯƠNG TRÌNH "${campaignName}"?\n\n• Dữ liệu toàn bộ mã voucher của chương trình này vẫn được BẢO TOÀN LƯU TRỮ 100% trong kho.\n• Hệ thống sẽ TẮT CẢNH BÁO MÃ HẾT HẠN của chương trình này.\n• Chương trình sẽ được ẩn khỏi danh sách lấy mã của nhân viên để rút gọn giao diện.\n\nBạn có thể mở lại hiển thị bất kỳ lúc nào!`;
            const confirm = window.confirm(confirmMsg);
            if (!confirm) return;

            const res = await saveVoucherCampaignHiddenStatus(
                campaignName,
                true,
                currentUser.full_name || currentUser.employee_id || 'Quản lý',
                cleanDenom || undefined,
                cleanPCode || undefined
            );
            if (res.success) {
                showToast(`👁️‍🗨️ Đã ẩn & lưu trữ ${variantLabel}!`);
                await loadData();
            } else {
                showToast(`❌ Lỗi cập nhật: ${res.error}`);
            }
        } else {
            const confirm = window.confirm(
                `Mở lại hiển thị cho ${variantLabel} trên hệ thống và danh sách lấy mã?`
            );
            if (!confirm) return;

            const res = await saveVoucherCampaignHiddenStatus(
                campaignName,
                false,
                currentUser.full_name || currentUser.employee_id || 'Quản lý',
                cleanDenom || undefined,
                cleanPCode || undefined
            );
            if (res.success) {
                showToast(`🟢 Đã mở lại hiển thị cho ${variantLabel}!`);
                await loadData();
            } else {
                showToast(`❌ Lỗi cập nhật: ${res.error}`);
            }
        }
    };

    const handleBulkHideEndedCampaigns = async (items: VoucherHideVariantTarget[]) => {
        let count = 0;
        const updatedBy = currentUser.full_name || currentUser.employee_id || 'Quản lý';
        for (const item of items) {
            const res = await saveVoucherCampaignHiddenStatus(
                item.campaign_name,
                true,
                updatedBy,
                item.denomination,
                item.program_code
            );
            if (res.success) count++;
        }
        showToast(`🎉 Đã ẩn thành công ${count} loại PMH để lưu trữ kho an toàn!`);
        await loadData();
    };

    const handleToggleQuotaPolicy = async (
        campaignName: string,
        denomination: number,
        currentIsFixedQuota: boolean,
        programCode?: string,
        discountPercent?: number
    ) => {
        const nextIsFixed = !currentIsFixedQuota;
        const pCodeLabel = programCode ? ` [${programCode}]` : '';
        const confirmMsg = nextIsFixed
            ? `Chuyển loại PMH "${campaignName}"${pCodeLabel} sang chế độ SỐ LƯỢNG CỐ ĐỊNH?\n\n• Khi cấp hết mã khả dụng, loại PMH sẽ TỰ ĐỘNG KẾT THÚC.\n• Nếu có mã chưa dùng được Reset trả về kho, loại PMH sẽ tự động khả dụng trở lại.`
            : `Chuyển loại PMH "${campaignName}"${pCodeLabel} về chế độ CHỜ NẠP THÊM?\n\n• Khi hết mã khả dụng, hệ thống sẽ báo TẠM HẾT (CHỜ NẠP) để quản lý nạp bổ sung.`;
        if (!window.confirm(confirmMsg)) return;

        const res = await updateVariantQuotaPolicy(
            {
                campaign_name: campaignName,
                program_code: programCode,
                denomination,
                discount_percent: discountPercent,
                is_fixed_quota: nextIsFixed
            },
            {
                userStoreName: selectedStore,
                accessibleStores: accessible,
                currentUserDisplayName: currentUser.full_name || currentUser.employee_id,
                isAdmin
            }
        );

        if (res.success) {
            showToast(
                nextIsFixed
                    ? `✅ Đã chuyển ${res.updatedCount} mã "${campaignName}"${pCodeLabel} sang SL cố định (hết là kết thúc)!`
                    : `✅ Đã chuyển ${res.updatedCount} mã "${campaignName}"${pCodeLabel} về Chờ nạp thêm!`
            );
            await loadData();
        } else {
            showToast(`❌ Lỗi cập nhật: ${res.error}`);
        }
    };

    useEffect(() => {
        loadData();
    }, [selectedStore, accessible, isAdmin]);

    useEffect(() => {
        if (!showSqlModal) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowSqlModal(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showSqlModal]);

    // Các chương trình hiện có để gợi ý trong modal nạp
    const existingCampaigns = useMemo(() => {
        const set = new Set<string>();
        vouchers.forEach(v => set.add(v.campaign_name.trim()));
        return Array.from(set).sort();
    }, [vouchers]);

    // Danh sách cảnh báo đầu cơ
    const hoardingAlerts = useMemo(() => {
        return analyzeHoardingRisks(vouchers, selectedStore, accessible);
    }, [vouchers, selectedStore, accessible]);

    const handleResetVoucher = async (code: string) => {
        const confirm = window.confirm(`Bạn có chắc muốn reset mã "${code}" về danh sách chờ khả dụng?`);
        if (!confirm) return;

        const res = await resetClaimedVoucher(code, currentUser.full_name || 'Quản lý', selectedStore, accessible);
        if (res.success) {
            showToast(`✅ Đã reset mã "${code}" về kho chờ!`);
            loadData();
        } else {
            showToast(`❌ Lỗi: ${res.error}`);
        }
    };

    const handleMarkUsed = async (code: string) => {
        const res = await markVoucherUsed(code);
        if (res.success) {
            showToast(`✅ Đã đánh dấu mã "${code}" đã sử dụng!`);
            loadData();
        }
    };

    const handleDeleteSingleVoucher = async (code: string) => {
        const clusterCtx = {
            userStoreName: selectedStore,
            accessibleStores: accessible,
            currentUserDisplayName: currentUser.full_name || currentUser.employee_id,
            isAdmin
        };
        const res = await deleteVoucher(code, clusterCtx);
        if (res.success) {
            showToast(`🗑️ Đã xóa vĩnh viễn mã "${code}" khỏi kho!`);
            loadData();
        } else {
            showToast(`❌ Lỗi khi xóa: ${res.error}`);
        }
    };

    const handleDeleteMultipleVouchers = async (codes: string[]) => {
        const clusterCtx = {
            userStoreName: selectedStore,
            accessibleStores: accessible,
            currentUserDisplayName: currentUser.full_name || currentUser.employee_id,
            isAdmin
        };
        const res = await deleteVouchersBatch(codes, clusterCtx);
        if (res.success) {
            showToast(`🗑️ Đã xóa thành công ${res.deletedCount} mã voucher khỏi kho!`);
            loadData();
        } else {
            showToast(`❌ Lỗi khi xóa: ${res.error}`);
        }
    };

    const handleDeleteSingleCampaign = async (campaignName: string) => {
        const confirmMsg = `⚠️ XÁC NHẬN XÓA VĨNH VIỄN CHƯƠNG TRÌNH PMH:\n\nBạn có chắc chắn muốn XÓA TOÀN BỘ chương trình "${campaignName}" khỏi kho?\n\n• Toàn bộ mã voucher thuộc chương trình này sẽ bị xóa khỏi kho.\n• Trạng thái chương trình sẽ bị dọn sạch.\n• Thao tác này KHÔNG THỂ HOÀN TÁC!`;
        if (!window.confirm(confirmMsg)) return;

        const clusterCtx = {
            userStoreName: selectedStore,
            accessibleStores: accessible,
            currentUserDisplayName: currentUser.full_name || currentUser.employee_id,
            isAdmin
        };
        const res = await deleteCampaignVouchers(campaignName, clusterCtx);
        if (res.success) {
            showToast(`🗑️ Đã xóa vĩnh viễn chương trình "${campaignName}" (${res.deletedCount} mã PMH)!`);
            await loadData();
        } else {
            showToast(`❌ Lỗi khi xóa: ${res.error}`);
        }
    };

    const handleDeleteCampaignsSuccess = async (deletedVoucherCount: number, message: string) => {
        showToast(message);
        await loadData();
    };

    const handleRenameCampaignSuccess = async (updatedCount: number, message: string) => {
        showToast(message);
        await loadData();
    };

    // Thống kê mã quá hạn phục vụ cảnh báo tồn kho
    const todayStr = new Date().toISOString().slice(0, 10);
    const allExpiredVouchers = useMemo(() => {
        return vouchers.filter(v => Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED'));
    }, [vouchers, todayStr]);

    // Phân tách: Mã quá hạn của chương trình/biến thể ĐANG HOẠT ĐỘNG (cần cảnh báo) vs ĐÃ ẨN HOẶC ĐÃ KẾT THÚC (được bảo toàn lưu trữ an toàn, không cảnh báo)
    const activeExpiredVouchers = useMemo(() => {
        return allExpiredVouchers.filter(v => !isCampaignEndedOrHidden(campaignStatuses, v.campaign_name, v.denomination, v.program_code));
    }, [allExpiredVouchers, campaignStatuses]);

    const hiddenExpiredVouchers = useMemo(() => {
        return allExpiredVouchers.filter(v => isCampaignEndedOrHidden(campaignStatuses, v.campaign_name, v.denomination, v.program_code));
    }, [allExpiredVouchers, campaignStatuses]);

    const expiredCount = activeExpiredVouchers.length;
    const expiredTotalValue = useMemo(() => {
        return activeExpiredVouchers.reduce((sum, v) => sum + (Number(v.denomination) || 0), 0);
    }, [activeExpiredVouchers]);

    // Thống kê số lượng chương trình đang bị ẩn
    const hiddenCampaignsCount = useMemo(() => {
        return Object.values(campaignStatuses).filter(s => s.is_hidden).length;
    }, [campaignStatuses]);

    // Thống kê số lượng chương trình đã kết thúc hoặc có mã hết hạn
    const endedCampaignsCount = useMemo(() => {
        const set = new Set<string>();
        vouchers.forEach(v => {
            const cName = (v.campaign_name || '').trim();
            if (!cName) return;
            const isEnded = isCampaignOrDenomEnded(campaignStatuses, cName);
            const isExpired = Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED');
            if (isEnded || isExpired) {
                set.add(cName);
            }
        });
        Object.values(campaignStatuses).forEach(s => {
            if (s && s.is_ended && s.campaign_name) {
                set.add(s.campaign_name.trim());
            }
        });
        return set.size;
    }, [vouchers, campaignStatuses, todayStr]);

    const handleOpenQrDoubleCheck = (customList?: VoucherItem[]) => {
        if (customList && customList.length > 0) {
            setQrModalVouchers(customList);
            setIsQrModalOpen(true);
            return;
        }

        // Lấy danh sách mã CLAIMED (chưa double check) trong kho hiện tại
        const claimedList = vouchers.filter(v => v.status === 'CLAIMED');
        if (claimedList.length > 0) {
            setQrModalVouchers(claimedList);
            setIsQrModalOpen(true);
        } else if (vouchers.length > 0) {
            showToast('ℹ️ Không có mã nào đang ở trạng thái CLAIMED. Đang hiển thị toàn bộ mã khả dụng.');
            setQrModalVouchers(vouchers);
            setIsQrModalOpen(true);
        } else {
            showToast('⚠️ Kho voucher hiện tại đang trống!');
        }
    };

    // Xuất toàn bộ data tồn kho mã voucher của cụm ST đang phụ trách ra file Excel (.xlsx)
    const handleExportExcel = async () => {
        setIsExportingExcel(true);
        try {
            // Nạp toàn bộ kho mã của cụm ST đang phụ trách
            let exportVouchers = vouchers;
            if (selectedStore !== 'all') {
                exportVouchers = await fetchStoreVouchers(
                    'all',
                    accessible,
                    currentUser.full_name || currentUser.employee_id,
                    isAdmin
                );
            }

            if (!exportVouchers || exportVouchers.length === 0) {
                showToast('⚠️ Kho voucher của cụm hiện chưa có mã nào để xuất!');
                return;
            }

            const clusterName = selectedStore !== 'all'
                ? selectedStore
                : (currentUser.store_name || (accessible.length > 0 ? accessible[0] : 'Toàn Cụm ST'));

            await exportVoucherInventoryToExcel({
                vouchers: exportVouchers,
                clusterName,
                exportedBy: currentUser.full_name || currentUser.employee_id || 'Quản lý'
            });

            showToast(`🎉 Đã xuất thành công ${exportVouchers.length.toLocaleString('vi-VN')} mã voucher toàn cụm ra file Excel!`);
        } catch (e: any) {
            console.error('Lỗi xuất file Excel voucher:', e);
            showToast(`❌ Lỗi khi xuất Excel: ${e.message || String(e)}`);
        } finally {
            setIsExportingExcel(false);
        }
    };

    if (!canManageVouchers) {
        return (
            <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center max-w-md mx-auto my-12 shadow-sm">
                <Lock className="w-10 h-10 text-amber-600 mx-auto mb-3" aria-hidden="true" />
                <h2 className="text-base font-black text-slate-900">Quyền Truy Cập Bị Giới Hạn</h2>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    Phân hệ Quản Lý Kho Voucher chỉ dành riêng cho Quản lý ST, Trưởng ca và Quản trị viên (Admin).
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4 pb-16">
            {toastMessage && (
                <div role="status" aria-live="polite" className="fixed top-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold flex items-center gap-2 border border-slate-700">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* 1. HEADER & THANH TÁC VỤ */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-black shadow-md shrink-0">
                        <Ticket className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2 flex-wrap">
                            <span>Quản Lý Tồn Kho PMH</span>
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">
                                QL / TC / Admin
                            </span>
                            {cloudStatus && cloudStatus.tableExists ? (
                                <span className="text-[10px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-full flex items-center gap-1" title="Dữ liệu lưu trữ và đồng bộ đám mây Supabase">
                                    <Cloud className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                                    <span>Cloud OK ({cloudStatus.cloudCount ?? vouchers.length} mã)</span>
                                </span>
                            ) : cloudStatus && !cloudStatus.tableExists ? (
                                <span className="text-[10px] font-bold bg-amber-100 border border-amber-300 text-amber-950 px-2 py-0.5 rounded-full flex items-center gap-1" title="Chưa tạo bảng trên Supabase">
                                    <CloudOff className="w-3 h-3 text-amber-800" aria-hidden="true" />
                                    <span>Chưa Có Bảng Cloud</span>
                                </span>
                            ) : null}
                        </h1>
                        <p className="text-xs text-slate-600 hidden sm:block">
                            Nạp mã PMH, lọc mã chưa dùng, cảnh báo đầu cơ &amp; reset PMH
                        </p>
                    </div>
                </div>

                {/* Các nút hành động */}
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        onClick={() => setIsRuleModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-slate-900 hover:bg-black active:scale-[0.99] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-slate-700 hover:border-emerald-500"
                        title="Cài đặt ưu tiên quy tắc cấp mã voucher (FIFO - Nhập trước cấp trước)"
                    >
                        <Sliders className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        <span>Quy tắc Cấp: <span className="text-emerald-400 font-black">{distributionRule}</span></span>
                    </button>

                    <button
                        type="button"
                        onClick={() => handleOpenQrDoubleCheck()}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-blue-800"
                        title="Tạo mã QR code quét trên máy POS để double check"
                    >
                        <QrCode className="w-4 h-4 text-amber-300" aria-hidden="true" />
                        <span>Tạo QR Double Check</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsBulkCheckModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-sky-700 hover:bg-sky-800 active:scale-[0.99] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-sky-800"
                        title="Kiểm tra hàng loạt mã voucher xem đã tồn trong kho hay chưa"
                    >
                        <Search className="w-4 h-4 text-amber-200" aria-hidden="true" />
                        <span>Kiểm Tra Mã Hàng Loạt</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setImportPresetCodes([]);
                            setIsImportModalOpen(true);
                        }}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-emerald-800"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        <span>Nạp Mã Mới</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsExtensionModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-300 text-indigo-900 text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                        title="Tải Chrome Extension SalesHub PMH Sync để tự động lấy mã từ Kho Tổng"
                    >
                        <Puzzle className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                        <span>Tải Extension PMH</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsResetModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-amber-500"
                    >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>Reset Mã Đã Lấy</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsCleanModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                        title="Dọn dẹp mã hết hạn hoặc đã dùng để làm sạch kho"
                    >
                        <Trash2 className="w-4 h-4 text-rose-700" aria-hidden="true" />
                        <span>Làm Sạch Kho</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsDeleteCampaignModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-rose-700"
                        title="Lựa chọn và xóa vĩnh viễn các chương trình PMH đã kết thúc hoặc hết hạn"
                    >
                        <Trash2 className="w-4 h-4 text-white" aria-hidden="true" />
                        <span>Xóa CT Hết Hạn</span>
                        {endedCampaignsCount > 0 && (
                            <span className="bg-white text-rose-700 text-[10px] font-black px-1.5 py-0.5 rounded-full shadow-sm">
                                {endedCampaignsCount}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setRenameTargetCampaign('');
                            setIsRenameCampaignModalOpen(true);
                        }}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-900 border border-slate-300 hover:border-blue-300 text-slate-800 text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                        title="Đổi tên / Chỉnh sửa tên chương trình voucher trên toàn kho"
                    >
                        <Edit3 className="w-4 h-4 text-blue-700" aria-hidden="true" />
                        <span>Sửa Tên CT</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsHideCampaignModalOpen(true)}
                        className="px-3 py-1.5 min-h-[34px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-slate-300"
                        title="Quản lý ẩn/hiện các chương trình voucher để lưu trữ kho an toàn và rút gọn giao diện"
                    >
                        <EyeOff className="w-4 h-4 text-slate-600" aria-hidden="true" />
                        <span>Quản Lý Ẩn/Hiện CT</span>
                        {hiddenCampaignsCount > 0 && (
                            <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full">
                                {hiddenCampaignsCount}
                            </span>
                        )}
                    </button>

                    {canExportExcel && (
                        <button
                            type="button"
                            onClick={handleExportExcel}
                            disabled={isExportingExcel}
                            className="px-3 py-1.5 min-h-[34px] rounded-xl bg-emerald-700 hover:bg-emerald-800 active:scale-[0.99] text-white text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5 border border-emerald-800 disabled:opacity-60"
                            title="Xuất toàn bộ data tồn kho mã voucher của cụm ST ra file Excel (.xlsx)"
                        >
                            <FileSpreadsheet className={`w-4 h-4 text-emerald-200 ${isExportingExcel ? 'opacity-60' : ''}`} aria-hidden="true" />
                            <span>{isExportingExcel ? 'Đang xuất Excel...' : 'Xuất Excel'}</span>
                        </button>
                    )}

                    <div
                        className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 text-xs font-bold shrink-0 shadow-sm"
                        title="Dữ liệu vận hành 100% thời gian thực trên Supabase Cloud"
                    >
                        <Cloud className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <span className="sm:hidden">Cloud Live</span>
                        <span className="hidden sm:inline">100% Cloud Live</span>
                    </div>

                    {isAdmin && (
                        <button
                            type="button"
                            onClick={() => setShowSqlModal(true)}
                            aria-label="Xem mã lệnh SQL Supabase"
                            className="p-2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                            title="Xem mã lệnh SQL Supabase"
                        >
                            <Code className="w-4 h-4" aria-hidden="true" />
                        </button>
                    )}

                    <Link
                        to="/tao-ma-don-hang"
                        className="px-2.5 py-1.5 min-h-[34px] rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 transition cursor-pointer text-xs font-bold flex items-center gap-1.5 shrink-0"
                        title="Mở công cụ tự động sinh mã đơn hàng hàng loạt"
                    >
                        <Hash className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Sinh Mã Đơn</span>
                    </Link>

                    <button
                        type="button"
                        onClick={() => {
                            setFilterEmployeeId('');
                            setFilterStatusFromStats('ALL');
                            loadData();
                        }}
                        aria-label="Tải lại số liệu và làm mới toàn bộ bộ lọc"
                        className="p-2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition cursor-pointer"
                        title="Tải lại số liệu & Làm mới toàn bộ bộ lọc"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-700' : ''}`} aria-hidden="true" />
                    </button>
                </div>
            </div>

            {/* BANNER BÁO CÁO TRẠNG THÁI LƯU TRỮ CLOUD (RULE 8 GEMINI.MD) */}
            <div data-html2canvas-ignore="true" data-export-ignore="true">
                <CloudDataSyncStatusBanner
                    storageType="cloud"
                    syncStatus={cloudStatus?.tableExists ? 'synced' : 'error'}
                    tableReady={cloudStatus?.tableExists ?? true}
                    tableName="store_vouchers"
                    unsyncedCount={0}
                    sqlDdl={STORE_VOUCHERS_SQL}
                    lastSyncTime={new Date()}
                    customMessage="Kho voucher vận hành 100% thời gian thực trên Supabase Cloud - Mọi thao tác Nạp mã, Cấp phát, Reset, Đổi tên và Xóa mã đều tự động đồng bộ tức thời trên toàn bộ thiết bị (smartphone & desktop), không sử dụng bộ nhớ đệm LocalStorage."
                />
            </div>

            {/* CẢNH BÁO THIẾU CỘT IS_HIDDEN CHO ADMIN (RULE 12 GEMINI.MD) */}
            {isAdmin && cloudStatus?.hasIsHiddenColumn === false && (
                <div data-html2canvas-ignore="true" data-export-ignore="true" className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-center justify-between gap-3 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                        <span>
                            <strong>Lưu ý Cloud:</strong> Bảng <code>store_voucher_campaign_statuses</code> đang thiếu cột <code>is_hidden</code>. Tính năng Kết thúc sớm đã được cấu hình tự động thích ứng an toàn. Bạn có thể sao chép lệnh SQL để bổ sung cột phục vụ tính năng Ẩn chương trình.
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            navigator.clipboard.writeText(VOUCHER_MIGRATION_ADD_IS_HIDDEN_SQL);
                            showToast('📋 Đã copy lệnh SQL bổ sung cột is_hidden!');
                        }}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold shrink-0 flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                    >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sao Chép SQL</span>
                    </button>
                </div>
            )}

            {/* 2. CHỌN ST & PHẠM VI DỮ LIỆU */}
            <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-sm flex items-center justify-between gap-3 text-xs flex-wrap">
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 shrink-0">
                        <Store className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                        <label htmlFor="voucher-admin-store-filter" className="font-bold text-slate-700 cursor-pointer">
                            Xem theo Cụm/ST:
                        </label>
                    </div>
                    <select
                        id="voucher-admin-store-filter"
                        name="voucher_store_filter"
                        value={selectedStore}
                        onChange={(e) => {
                            setSelectedStore(e.target.value);
                            setFilterEmployeeId('');
                        }}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 font-bold text-slate-800 cursor-pointer w-full sm:w-auto sm:max-w-[260px] truncate"
                    >
                        <option value="all">
                            {isAdmin
                                ? '🏢 Toàn Bộ Hệ Thống (Tất Cả Cụm)'
                                : allowedStores.length > 1
                                    ? `🏢 Toàn Cụm Của Tôi (${allowedStores.length} ST)`
                                    : '🏢 Kho ST Của Tôi'}
                        </option>
                        {allowedStores.map(s => (
                            <option key={s.id || s.name} value={s.name}>
                                🏪 {getShortStoreName(s.name)}
                            </option>
                        ))}
                    </select>
                </div>

                {filterEmployeeId && (
                    <div className="flex items-center gap-2 text-xs bg-indigo-50 border border-indigo-200 text-indigo-900 px-3 py-1 rounded-xl">
                        <span>Đang lọc theo NV: <strong>{filterEmployeeId}</strong></span>
                        <button
                            type="button"
                            onClick={() => setFilterEmployeeId('')}
                            className="font-black text-rose-600 hover:underline cursor-pointer"
                        >
                            Xóa lọc
                        </button>
                    </div>
                )}
            </div>

            {/* BANNER CẢNH BÁO TỒN KHO MÃ HẾT HẠN (Chỉ hiển thị với các chương trình đang hoạt động/chưa ẩn) */}
            {expiredCount > 0 && (
                <div className="bg-rose-50 border border-rose-300 rounded-2xl p-4 sm:p-5 text-slate-800 space-y-2.5">
                    <div className="flex items-start justify-between gap-3 flex-wrap sm:flex-nowrap">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center font-black shrink-0 shadow-sm">
                                <AlertTriangle className="w-5 h-5 text-white" aria-hidden="true" />
                            </div>
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-sm font-black text-rose-950 uppercase tracking-wide">
                                        Cảnh Báo Tồn Kho: Có {expiredCount} Mã Coupon Đã Quá Hạn Sử Dụng ({expiredTotalValue.toLocaleString('vi-VN')}đ)
                                    </h3>
                                    <span className="text-[10px] font-bold bg-rose-200 text-rose-900 px-2 py-0.5 rounded-full">
                                        Cần Xử Lý
                                    </span>
                                </div>
                                <p className="text-xs text-rose-900 leading-relaxed">
                                    Các mã này đã hết hạn trước ngày <strong>{formatDate(todayStr)}</strong> nhưng vẫn đang chiếm chỗ trong kho. Bạn có thể chọn <strong>Ẩn PMH Hết Hạn</strong> để ẩn riêng theo từng mệnh giá/mã định danh (hoặc cả chương trình) mà không mất dữ liệu, hoặc <strong>Làm Sạch Kho</strong> nếu muốn xóa dọn.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pt-1 sm:pt-0 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setFilterStatusFromStats('EXPIRED')}
                                className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-800 text-xs font-bold transition cursor-pointer"
                            >
                                Xem {expiredCount} Mã
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsHideCampaignModalOpen(true)}
                                className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-500 active:scale-[0.99] text-slate-950 border border-amber-500 rounded-xl text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                                title="Ẩn riêng từng loại PMH (mệnh giá / mã định danh) hoặc cả chương trình hết hạn để lưu trữ mà không mất dữ liệu"
                            >
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Ẩn PMH Hết Hạn</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsCleanModalOpen(true)}
                                className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 active:scale-[0.99] text-white rounded-xl text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Làm Sạch Kho</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setIsDeleteCampaignModalOpen(true)}
                                className="px-3.5 py-1.5 bg-rose-700 hover:bg-rose-800 active:scale-[0.99] text-white rounded-xl text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                                title="Lựa chọn và xóa vĩnh viễn các chương trình PMH đã kết thúc (hết hạn)"
                            >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Xóa CT Hết Hạn</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* BANNER THÔNG BÁO LƯU TRỮ CHƯƠNG TRÌNH ĐÃ ẨN (Khi không có mã hết hạn đang hoạt động) */}
            {expiredCount === 0 && hiddenExpiredVouchers.length > 0 && (
                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 px-4 text-xs text-emerald-950 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                        <span className="text-sm shrink-0">📦</span>
                        <span>
                            Đang lưu trữ an toàn <strong>{hiddenExpiredVouchers.length}</strong> mã voucher quá hạn của <strong>{hiddenCampaignsCount}</strong> chương trình đã ẩn (Dữ liệu lịch sử được bảo toàn 100%, không phát cảnh báo quấy rầy).
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsHideCampaignModalOpen(true)}
                        className="px-3 py-1 bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-xl font-bold transition cursor-pointer shrink-0"
                    >
                        Quản lý {hiddenCampaignsCount} CT đã ẩn
                    </button>
                </div>
            )}

            {/* 3. THẺ THỐNG KÊ TỔNG QUAN */}
            <VoucherAdminStats
                vouchers={vouchers}
                hoardingAlerts={hoardingAlerts}
                campaignStatuses={campaignStatuses}
                onFilterExpired={() => setFilterStatusFromStats('EXPIRED')}
                onOpenCleanModal={() => setIsCleanModalOpen(true)}
            />

            {/* 4. BẢNG TỔNG HỢP SỐ LƯỢNG MÃ & DỰ BÁO TIÊU THỤ (BURN RATE & CẢNH BÁO BỔ SUNG) */}
            <VoucherStockSummaryTable
                vouchers={vouchers}
                campaignStatuses={campaignStatuses}
                onToggleCampaignEndStatus={handleToggleCampaignEndStatus}
                onToggleCampaignHiddenStatus={handleToggleCampaignHiddenStatus}
                onToggleQuotaPolicy={handleToggleQuotaPolicy}
                onOpenDeleteCampaignModal={() => setIsDeleteCampaignModalOpen(true)}
                onDeleteCampaign={handleDeleteSingleCampaign}
                onOpenRenameCampaignModal={(cName) => {
                    setRenameTargetCampaign(cName);
                    setIsRenameCampaignModalOpen(true);
                }}
                defaultExpanded={false}
                onOpenImportModalWithPreset={(cName, denom, desc, pCode) => {
                    setImportPreset({
                        campaignName: cName,
                        programCode: pCode,
                        denomination: denom,
                        description: desc
                    });
                    setIsImportModalOpen(true);
                }}
            />

            {/* 5. BẢNG THEO DÕI & CẢNH BÁO ĐẦU CƠ TÍCH TRỮ */}
            <VoucherHoardingTable
                alerts={hoardingAlerts}
                currentFilteredEmployeeId={filterEmployeeId}
                defaultExpanded={false}
                onFilterEmployee={(empId) => setFilterEmployeeId(empId)}
            />

            {/* 6. DANH SÁCH MÃ VÀ DOUBLE CHECK */}
            <VoucherListTable
                vouchers={vouchers}
                campaignStatuses={campaignStatuses}
                onResetVoucher={handleResetVoucher}
                onMarkUsed={handleMarkUsed}
                onDeleteVoucher={handleDeleteSingleVoucher}
                onDeleteMultiple={handleDeleteMultipleVouchers}
                onEditVoucher={(v) => setEditingVoucher(v)}
                onBatchEdit={(targets) => setBatchEditVouchers(targets)}
                onOpenCleanModal={() => setIsCleanModalOpen(true)}
                prefilterEmployeeId={filterEmployeeId}
                prefilterStatus={filterStatusFromStats}
                onOpenQrModal={handleOpenQrDoubleCheck}
                onClearEmployeeFilter={() => setFilterEmployeeId('')}
                onFilterEmployee={(empId) => setFilterEmployeeId(empId)}
                onExportExcel={canExportExcel ? handleExportExcel : undefined}
                isExportingExcel={isExportingExcel}
            />

            {/* MODAL NẠP MÃ */}
            <VoucherImportModal
                isOpen={isImportModalOpen}
                onClose={() => {
                    setIsImportModalOpen(false);
                    setImportPreset(null);
                    setImportPresetCodes([]);
                }}
                currentUserDisplayName={currentUser.full_name || 'Admin'}
                existingCampaigns={existingCampaigns}
                existingVouchers={vouchers}
                allowedStores={allowedStores}
                accessibleStores={accessible}
                isAdmin={isAdmin}
                currentStoreName={selectedStore}
                presetCampaignName={importPreset?.campaignName}
                presetProgramCode={importPreset?.programCode}
                presetDenomination={importPreset?.denomination}
                presetDescription={importPreset?.description}
                presetCodes={importPresetCodes}
                quickTopUpOnly={Boolean(importPreset?.campaignName)}
                onSuccess={(added, dup, cloudWarning) => {
                    if (cloudWarning) {
                        showToast(`🎉 Đã nạp ${added} mã! ⚠️ ${cloudWarning}`);
                    } else {
                        showToast(`🎉 Đã nạp thành công ${added} mã voucher (${dup} mã trùng bị bỏ qua)!`);
                    }
                    setImportPreset(null);
                    setImportPresetCodes([]);
                    loadData();
                }}
            />

            {/* MODAL KIỂM TRA HÀNG LOẠT MÃ VOUCHER */}
            <VoucherBulkCheckModal
                isOpen={isBulkCheckModalOpen}
                onClose={() => setIsBulkCheckModalOpen(false)}
                allVouchers={vouchers}
                onOpenImportWithCodes={(codes) => {
                    setIsBulkCheckModalOpen(false);
                    setImportPresetCodes(codes);
                    setIsImportModalOpen(true);
                }}
            />

            {/* MODAL RESET MÃ */}
            <VoucherResetModal
                isOpen={isResetModalOpen}
                onClose={() => setIsResetModalOpen(false)}
                currentStoreName={selectedStore}
                currentUserDisplayName={currentUser.full_name || 'Admin'}
                allVouchers={vouchers}
                onSuccess={(code) => {
                    showToast(`✅ Đã reset thành công mã "${code}" về kho chờ!`);
                    loadData();
                }}
            />

            {/* MODAL LÀM SẠCH KHO DỮ LIỆU */}
            <VoucherCleanModal
                isOpen={isCleanModalOpen}
                onClose={() => setIsCleanModalOpen(false)}
                vouchers={vouchers}
                currentStoreName={selectedStore}
                accessibleStores={accessible}
                currentUserDisplayName={currentUser.full_name || currentUser.employee_id}
                isAdmin={isAdmin}
                onSuccess={(affected, msg) => {
                    showToast(msg);
                    loadData();
                }}
            />

            {/* MODAL CHỈNH SỬA ĐƠN LẺ MÃ COUPON */}
            <VoucherEditModal
                isOpen={editingVoucher !== null}
                onClose={() => setEditingVoucher(null)}
                voucher={editingVoucher}
                currentUserDisplayName={currentUser.full_name || 'Admin'}
                allowedStores={allowedStores}
                accessibleStores={accessible}
                isAdmin={isAdmin}
                existingCampaigns={existingCampaigns}
                onSuccess={(updated) => {
                    showToast(`✅ Đã cập nhật mã "${updated.code}" thành công!`);
                    setEditingVoucher(null);
                    loadData();
                }}
            />

            {/* MODAL CẬP NHẬT HÀNG LOẠT MÃ COUPON */}
            <VoucherBatchEditModal
                isOpen={batchEditVouchers.length > 0}
                onClose={() => setBatchEditVouchers([])}
                selectedVouchers={batchEditVouchers}
                currentUserDisplayName={currentUser.full_name || 'Admin'}
                allowedStores={allowedStores}
                accessibleStores={accessible}
                isAdmin={isAdmin}
                existingCampaigns={existingCampaigns}
                onSuccess={(updatedCount) => {
                    showToast(`✅ Đã cập nhật hàng loạt ${updatedCount} mã coupon thành công!`);
                    setBatchEditVouchers([]);
                    loadData();
                }}
            />

            {/* MODAL QR DOUBLE CHECK */}
            <VoucherQrDoubleCheckModal
                isOpen={isQrModalOpen}
                onClose={() => setIsQrModalOpen(false)}
                vouchers={qrModalVouchers}
                onResetVoucher={async (code) => {
                    const res = await resetClaimedVoucher(code, currentUser.full_name || 'Quản lý', selectedStore, accessible);
                    if (res.success) {
                        showToast(`✅ Đã reset mã "${code}" về kho chờ!`);
                        loadData();
                        return true;
                    } else {
                        showToast(`❌ Lỗi: ${res.error}`);
                        return false;
                    }
                }}
                onMarkUsed={async (code, newOrderId) => {
                    const res = await markVoucherUsed(code, newOrderId);
                    if (res.success) {
                        const orderText = newOrderId ? ` (Đơn: ${newOrderId})` : '';
                        showToast(`🎉 Đã đánh dấu mã "${code}" là ĐÃ DÙNG${orderText}!`);
                        loadData();
                        return true;
                    }
                    showToast(`❌ Lỗi: ${res.error || 'Không thể cập nhật'}`);
                    return false;
                }}
            />

            {/* MODAL HƯỚNG DẪN & XUẤT SQL SUPABASE (CHỈ DÀNH CHO ADMIN) */}
            {showSqlModal && isAdmin && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="voucher-sql-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
                    onClick={() => setShowSqlModal(false)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-xl w-full border border-slate-200 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                                <Database className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                                <h3 id="voucher-sql-modal-title" className="font-black text-sm text-slate-900">
                                    Khởi Tạo Bảng Supabase (store_vouchers)
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSqlModal(false)}
                                aria-label="Đóng hộp thoại mã SQL"
                                className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer rounded-lg hover:bg-slate-100 text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Hướng dẫn thao tác 3 bước */}
                        <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3.5 text-xs text-emerald-950 space-y-1.5">
                            <div className="font-black text-emerald-900 flex items-center gap-1.5">
                                <span>⚡ Hướng dẫn kích hoạt lưu trữ Cloud (Chỉ cần làm 1 lần):</span>
                            </div>
                            <ol className="list-decimal list-inside space-y-1 text-[11.5px] text-emerald-800 leading-relaxed font-medium">
                                <li>Mở <strong>Cloud Dashboard</strong> dự án SalesHub, chọn mục <strong>SQL Editor</strong> ở menu trái.</li>
                                <li>Bấm <strong>New Query</strong>, dán toàn bộ đoạn mã SQL bên dưới vào ô soạn thảo.</li>
                                <li>Bấm nút <strong>Run</strong> (hoặc nhấn tổ hợp phím <code>Ctrl + Enter</code>) để tạo bảng.</li>
                                <li>Quay lại trang này và bấm nút <strong>"Kiểm Tra & Đồng Bộ Local Lên Cloud"</strong> bên dưới.</li>
                            </ol>
                        </div>

                        {/* Textarea mã SQL */}
                        <div className="space-y-1">
                            <label htmlFor="voucher-sql-ddl" className="flex items-center justify-between text-[11px] font-bold text-slate-600 cursor-pointer">
                                <span>Mã Lệnh SQL Chuẩn (Bao Gồm RLS &amp; Cột Thời Hạn expires_at):</span>
                            </label>
                            <textarea
                                id="voucher-sql-ddl"
                                name="voucher_sql_ddl"
                                readOnly
                                rows={10}
                                value={STORE_VOUCHERS_SQL}
                                className="w-full bg-slate-950 text-emerald-400 p-3.5 rounded-2xl font-mono text-[11px] border border-slate-800 focus:outline-emerald-500 selection:bg-emerald-800"
                            />
                        </div>

                        {/* Nút hành động */}
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 flex-wrap">
                            <button
                                type="button"
                                onClick={() => {
                                    loadData();
                                    showToast('🔄 Đang kiểm tra lại trạng thái kết nối Cloud...');
                                }}
                                disabled={loading}
                                className="px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-black transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                            >
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                                <span>{loading ? 'Đang kiểm tra...' : 'Kiểm Tra Lại Kết Nối Cloud'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText(STORE_VOUCHERS_SQL);
                                    showToast('📋 Đã copy lệnh SQL vào bộ nhớ tạm!');
                                }}
                                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition cursor-pointer shadow-sm flex items-center gap-1.5"
                            >
                                <Code className="w-4 h-4 text-amber-300" aria-hidden="true" />
                                <span>Sao Chép Lệnh SQL</span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL CÀI ĐẶT QUY TẮC CẤP PHÁT VOUCHER (FIFO / FEFO / LIFO) */}
            <VoucherRuleConfigModal
                isOpen={isRuleModalOpen}
                onClose={() => setIsRuleModalOpen(false)}
                currentRule={distributionRule}
                onSaved={(newRule) => setDistributionRule(newRule)}
                currentUserDisplayName={currentUser.full_name || currentUser.employee_id}
                showToast={showToast}
            />

            {/* MODAL QUẢN LÝ ẨN / HIỆN CHƯƠNG TRÌNH VOUCHER */}
            <VoucherHideCampaignModal
                isOpen={isHideCampaignModalOpen}
                onClose={() => setIsHideCampaignModalOpen(false)}
                vouchers={vouchers}
                campaignStatuses={campaignStatuses}
                onToggleHideCampaign={handleToggleCampaignHiddenStatus}
                onBulkHideEndedCampaigns={handleBulkHideEndedCampaigns}
                onOpenDeleteCampaignModal={() => {
                    setIsHideCampaignModalOpen(false);
                    setIsDeleteCampaignModalOpen(true);
                }}
                onDeleteCampaign={handleDeleteSingleCampaign}
                onOpenRenameCampaignModal={(cName) => {
                    setRenameTargetCampaign(cName);
                    setIsRenameCampaignModalOpen(true);
                }}
            />

            {/* MODAL LỰA CHỌN XÓA CHƯƠNG TRÌNH PMH ĐÃ KẾT THÚC / HẾT HẠN */}
            <VoucherDeleteCampaignModal
                isOpen={isDeleteCampaignModalOpen}
                onClose={() => setIsDeleteCampaignModalOpen(false)}
                vouchers={vouchers}
                campaignStatuses={campaignStatuses}
                currentStoreName={selectedStore}
                accessibleStores={accessible}
                currentUserDisplayName={currentUser.full_name || currentUser.employee_id}
                isAdmin={isAdmin}
                onSuccess={handleDeleteCampaignsSuccess}
            />

            {/* MODAL ĐỔI TÊN / CHỈNH SỬA TÊN CHƯƠNG TRÌNH PMH */}
            <VoucherRenameCampaignModal
                isOpen={isRenameCampaignModalOpen}
                onClose={() => setIsRenameCampaignModalOpen(false)}
                initialCampaignName={renameTargetCampaign}
                vouchers={vouchers}
                campaignStatuses={campaignStatuses}
                currentStoreName={selectedStore}
                accessibleStores={accessible}
                currentUserDisplayName={currentUser.full_name || currentUser.employee_id}
                isAdmin={isAdmin}
                onSuccess={handleRenameCampaignSuccess}
            />

            {/* MODAL TẢI & HƯỚNG DẪN CÀI EXTENSION ĐỒNG BỘ PMH */}
            {isExtensionModalOpen && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="pmh-extension-modal-title"
                    className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
                    onClick={() => setIsExtensionModalOpen(false)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-lg w-full border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="bg-indigo-700 px-5 py-4 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <Puzzle className="w-5 h-5 text-amber-300 shrink-0" aria-hidden="true" />
                                <div>
                                    <h3 id="pmh-extension-modal-title" className="font-black text-sm uppercase tracking-wide">
                                        Extension Đồng Bộ PMH
                                    </h3>
                                    <p className="text-[11px] text-indigo-100">
                                        Tự động lấy mã từ Kho Tổng Apps Script &amp; đẩy vào SalesHub
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsExtensionModalOpen(false)}
                                aria-label="Đóng hộp thoại tải extension"
                                className="p-1.5 rounded-xl hover:bg-indigo-800 text-white transition cursor-pointer"
                            >
                                <X className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs text-slate-800">
                            {/* Lựa chọn 1: Userscript (.user.js) chạy cả Laptop, Android & iPhone Safari */}
                            <div className="p-3.5 rounded-2xl bg-indigo-50/80 border-2 border-indigo-200 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="font-black text-indigo-950 text-xs">
                                        1. Userscript (.user.js) — Laptop &amp; Smartphone
                                    </span>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-700 text-white">
                                        Khuyên dùng
                                    </span>
                                </div>
                                <a
                                    href="/downloads/saleshub-pmh-sync.user.js"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-black text-xs transition shadow-sm flex items-center justify-center gap-2"
                                >
                                    <Download className="w-4 h-4" aria-hidden="true" />
                                    <span>Cài / Tải saleshub-pmh-sync.user.js (v1.0)</span>
                                </a>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-700">
                                    <div className="p-2 rounded-xl bg-white border border-indigo-100 space-y-0.5">
                                        <div className="font-black text-slate-900">Laptop</div>
                                        <p className="leading-snug">Cài <strong>Tampermonkey</strong> (Chrome/Edge) rồi mở link trên để cài.</p>
                                    </div>
                                    <div className="p-2 rounded-xl bg-white border border-indigo-100 space-y-0.5">
                                        <div className="font-black text-slate-900">Android</div>
                                        <p className="leading-snug">Dùng <strong>Firefox</strong> / Mises / Kiwi + addon <strong>Tampermonkey</strong>.</p>
                                    </div>
                                    <div className="p-2 rounded-xl bg-white border border-indigo-100 space-y-0.5">
                                        <div className="font-black text-slate-900">iPhone (iOS)</div>
                                        <p className="leading-snug"><strong>Safari</strong> + app <strong>Userscripts</strong> (App Store), bật trong Cài đặt Safari.</p>
                                    </div>
                                </div>
                                <p className="text-[10.5px] text-indigo-900 leading-snug">
                                    Hỗ trợ <strong>bắt đầu trực tiếp từ nút Nạp Thêm trên SalesHub</strong>: tự mở Kho Tổng → tự đăng nhập (nếu lưu trong menu Tampermonkey) → tự lấy đủ N mã → tự quay về điền/nạp vào kho.
                                </p>
                            </div>

                            {/* Lựa chọn 2: Chrome Extension (.zip) */}
                            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                                <div className="font-black text-slate-900 text-xs">
                                    2. Chrome Extension (.zip) — Chỉ Laptop Chrome / Edge
                                </div>
                                <a
                                    href="/downloads/saleshub-pmh-sync.zip"
                                    download="saleshub-pmh-sync.zip"
                                    className="w-full py-2 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs transition shadow-sm flex items-center justify-center gap-2"
                                >
                                    <Download className="w-4 h-4" aria-hidden="true" />
                                    <span>Tải về saleshub-pmh-sync.zip (v1.0.3)</span>
                                </a>
                                <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-700 leading-snug">
                                    <li>Giải nén <code>.zip</code> → mở <code>chrome://extensions/</code></li>
                                    <li>Bật <strong>Developer mode</strong> → bấm <strong>Load unpacked</strong> → chọn thư mục vừa giải nén.</li>
                                </ol>
                            </div>
                        </div>

                        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setIsExtensionModalOpen(false)}
                                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
