import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import ExcelJS from 'exceljs';
import html2canvas from 'html2canvas';
import {
    Zap,
    Upload,
    Search,
    Layers,
    Percent,
    Tag,
    Calendar,
    Camera,
    Download,
    Save,
    RefreshCw,
    ArrowUpDown,
    CheckCircle2,
    AlertTriangle,
    FileSpreadsheet,
    Table2,
    LayoutGrid,
    Pencil,
    Trash2,
    Check,
    X,
    Settings2
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import { calculate8KScale, buildReportImageFileName } from '../../shared/utils/exportImage';
import type { FlashSaleCampaign, FlashSaleGroupConfig, FlashSaleItem } from './types';
import {
    FLASH_SALE_GROUP_ORDER,
    parseMultipleGvgsFiles,
    cleanFlashSaleProductName,
    normalizeFlashSaleGroup,
    getFlashSaleGroupRank,
    shortenDailyQuotaText,
    isUnlimitedQuotaFlashSaleGroup
} from './utils/gvgsParser';
import FlashSalePosterView from './components/FlashSalePosterView';
import FlashSaleGroupManagerModal from './components/FlashSaleGroupManagerModal';
import {
    FLASH_SALE_SQL_DDL,
    fetchFlashSaleCampaigns,
    fetchFlashSaleItems,
    saveFlashSaleCampaignToCloud,
    updateFlashSaleItemInCloud,
    deleteFlashSaleItemInCloud,
    deleteFlashSaleCampaignFromCloud,
    fetchFlashSaleGroupConfig,
    saveFlashSaleGroupConfig,
    renameFlashSaleGroupInCloud
} from './services/flashSaleService';

function formatVnd(val: number): string {
    if (!isFinite(val) || val <= 0) return '0';
    return Math.round(val).toLocaleString('vi-VN');
}

interface GroupColorStyle {
    badgeClass: string;
    dotClass: string;
    borderLeftClass: string;
    chipActiveClass: string;
    groupHeaderClass: string;
}

function getGroupColorStyle(groupName: string): GroupColorStyle {
    const key = groupName.trim().toLowerCase();
    if (key.includes('tivi')) {
        return {
            badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
            dotClass: 'bg-sky-500',
            borderLeftClass: 'border-l-sky-500',
            chipActiveClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
            groupHeaderClass: 'bg-sky-50 text-sky-900 border-y-2 border-sky-300 border-l-4 border-l-sky-500'
        };
    }
    if (key.includes('loa')) {
        return {
            badgeClass: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-300',
            dotClass: 'bg-fuchsia-500',
            borderLeftClass: 'border-l-fuchsia-500',
            chipActiveClass: 'bg-fuchsia-600 text-white border-fuchsia-600 shadow-xs',
            groupHeaderClass: 'bg-fuchsia-50 text-fuchsia-900 border-y-2 border-fuchsia-300 border-l-4 border-l-fuchsia-500'
        };
    }
    if (key.includes('tủ lạnh') || key.includes('tu lanh')) {
        return {
            badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-300',
            dotClass: 'bg-cyan-500',
            borderLeftClass: 'border-l-cyan-500',
            chipActiveClass: 'bg-cyan-600 text-white border-cyan-600 shadow-xs',
            groupHeaderClass: 'bg-cyan-50 text-cyan-900 border-y-2 border-cyan-300 border-l-4 border-l-cyan-500'
        };
    }
    if (key.includes('máy giặt') || key.includes('may giat')) {
        return {
            badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
            dotClass: 'bg-emerald-500',
            borderLeftClass: 'border-l-emerald-500',
            chipActiveClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
            groupHeaderClass: 'bg-emerald-50 text-emerald-900 border-y-2 border-emerald-300 border-l-4 border-l-emerald-500'
        };
    }
    if (key.includes('lọc nước') || key.includes('loc nuoc')) {
        return {
            badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-300',
            dotClass: 'bg-indigo-500',
            borderLeftClass: 'border-l-indigo-500',
            chipActiveClass: 'bg-indigo-600 text-white border-indigo-600 shadow-xs',
            groupHeaderClass: 'bg-indigo-50 text-indigo-900 border-y-2 border-indigo-300 border-l-4 border-l-indigo-500'
        };
    }
    if (key.includes('xe đạp') || key.includes('xe dap')) {
        return {
            badgeClass: 'bg-lime-50 text-lime-800 border-lime-300',
            dotClass: 'bg-lime-600',
            borderLeftClass: 'border-l-lime-500',
            chipActiveClass: 'bg-lime-600 text-white border-lime-600 shadow-xs',
            groupHeaderClass: 'bg-lime-50 text-lime-900 border-y-2 border-lime-300 border-l-4 border-l-lime-500'
        };
    }
    if (key.includes('quạt trần') || key.includes('quat tran')) {
        return {
            badgeClass: 'bg-teal-50 text-teal-800 border-teal-300',
            dotClass: 'bg-teal-500',
            borderLeftClass: 'border-l-teal-500',
            chipActiveClass: 'bg-teal-600 text-white border-teal-600 shadow-xs',
            groupHeaderClass: 'bg-teal-50 text-teal-900 border-y-2 border-teal-300 border-l-4 border-l-teal-500'
        };
    }
    if (key.includes('quạt') || key.includes('quat')) {
        return {
            badgeClass: 'bg-violet-50 text-violet-800 border-violet-300',
            dotClass: 'bg-violet-500',
            borderLeftClass: 'border-l-violet-500',
            chipActiveClass: 'bg-violet-600 text-white border-violet-600 shadow-xs',
            groupHeaderClass: 'bg-violet-50 text-violet-900 border-y-2 border-violet-300 border-l-4 border-l-violet-500'
        };
    }
    if (key.includes('gia dụng') || key.includes('gia dung')) {
        return {
            badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
            dotClass: 'bg-amber-500',
            borderLeftClass: 'border-l-amber-500',
            chipActiveClass: 'bg-amber-600 text-white border-amber-600 shadow-xs',
            groupHeaderClass: 'bg-amber-50 text-amber-900 border-y-2 border-amber-300 border-l-4 border-l-amber-500'
        };
    }
    return {
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
        dotClass: 'bg-slate-500',
        borderLeftClass: 'border-l-slate-400',
        chipActiveClass: 'bg-slate-700 text-white border-slate-700 shadow-xs',
        groupHeaderClass: 'bg-slate-100 text-slate-800 border-y-2 border-slate-300 border-l-4 border-l-slate-400'
    };
}

export default function FlashSalePage() {
    const { currentUser, isAdmin } = useAuth();
    const { canExportExcel } = useExcelExportPermission('/gio-vang-gia-soc');
    // Chỉ tài khoản ADMIN có quyền quản trị (nạp file, lưu Cloud, chỉnh sửa/xóa bảng chi tiết)
    const canManage = !currentUser?.is_guest && isAdmin;
    const reportRef = useRef<HTMLDivElement>(null);

    const [tableReady, setTableReady] = useState<boolean>(true);
    const [isFromCloud, setIsFromCloud] = useState<boolean>(false);
    const [campaigns, setCampaigns] = useState<FlashSaleCampaign[]>([]);
    const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
    const [items, setItems] = useState<FlashSaleItem[]>([]);
    const [loading, setLoading] = useState<boolean>(true);

    // Trạng thái nạp file mới (Preview trước khi lưu Cloud)
    const [isDraftMode, setIsDraftMode] = useState<boolean>(false);
    const [draftTitle, setDraftTitle] = useState<string>('');
    const [draftDateRange, setDraftDateRange] = useState<string>('');
    const [draftSourceFiles, setDraftSourceFiles] = useState<string[]>([]);
    const [isParsing, setIsParsing] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Bộ lọc hiển thị
    const [viewMode, setViewMode] = useState<'TABLE' | 'POSTER'>('TABLE');
    const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [sortBy, setSortBy] = useState<'GROUP_ORIG_PRICE' | 'DISCOUNT_DESC' | 'ORIG_PRICE_ASC'>('GROUP_ORIG_PRICE');
    const [isExportingImg, setIsExportingImg] = useState<boolean>(false);

    // Trạng thái chỉnh sửa trực tiếp trên bảng chi tiết (chỉ ADMIN)
    const [editingItemId, setEditingItemId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<{
        category_group: string;
        product_code: string;
        product_name: string;
        original_price: string;
        sale_price: string;
        daily_quota: string;
    } | null>(null);
    const [isUpdatingItem, setIsUpdatingItem] = useState<boolean>(false);

    // Quản trị phân loại & thứ tự nhóm hàng (chỉ ADMIN)
    const [groupConfig, setGroupConfig] = useState<FlashSaleGroupConfig>({
        group_order: [...FLASH_SALE_GROUP_ORDER],
        group_renames: {}
    });
    const [showGroupManager, setShowGroupManager] = useState<boolean>(false);

    useEffect(() => {
        document.title = 'Giờ Vàng Giá Sốc | SalesHub';
        fetchFlashSaleGroupConfig().then(cfg => setGroupConfig(cfg));
    }, []);

    const loadCampaigns = useCallback(async () => {
        setLoading(true);
        const res = await fetchFlashSaleCampaigns();
        setCampaigns(res.data);
        setIsFromCloud(res.isFromCloud);
        setTableReady(res.tableReady);
        if (res.data.length > 0 && !selectedCampaignId) {
            setSelectedCampaignId(res.data[0].id);
        } else if (res.data.length === 0) {
            setLoading(false);
        }
    }, [selectedCampaignId]);

    useEffect(() => {
        loadCampaigns();
    }, [loadCampaigns]);

    useEffect(() => {
        if (!selectedCampaignId || isDraftMode) return;
        let active = true;
        setLoading(true);
        fetchFlashSaleItems(selectedCampaignId).then(list => {
            if (!active) return;
            setItems(list);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, [selectedCampaignId, isDraftMode]);

    const handleFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!canManage) return;
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (files.length === 0) return;

        setIsParsing(true);
        setStatusMsg(null);
        try {
            const res = await parseMultipleGvgsFiles(files);
            if (res.items.length === 0) {
                setStatusMsg({
                    type: 'error',
                    text: '⚠️ Không tìm thấy bảng sản phẩm Giờ Vàng Giá Sốc hợp lệ trong các file vừa chọn.'
                });
                return;
            }
            setIsDraftMode(true);
            setItems(res.items);
            setDraftSourceFiles(res.fileNames);
            setDraftTitle(`Giờ Vàng Giá Sốc (${new Date().toLocaleDateString('vi-VN')})`);
            setDraftDateRange('');
            setSelectedGroups([]);
            setStatusMsg({
                type: 'success',
                text: `✅ Đã lọc ${res.items.length} sản phẩm duy nhất từ ${res.fileNames.length} file (đã loại bỏ ${Math.max(0, res.rawCount - res.items.length)} dòng trùng lặp theo vùng). Bấm "Lưu lên Cloud" để chia sẻ cho toàn bộ ST.`
            });
        } catch (err: any) {
            setStatusMsg({ type: 'error', text: `❌ Lỗi đọc file: ${err?.message || 'Không xác định'}` });
        } finally {
            setIsParsing(false);
        }
    };

    const handleSaveToCloud = async () => {
        if (!canManage || items.length === 0) return;
        setIsSaving(true);
        setStatusMsg(null);
        const creator = currentUser?.full_name || currentUser?.employee_id || 'Admin';
        const res = await saveFlashSaleCampaignToCloud(
            draftTitle,
            draftDateRange,
            draftSourceFiles,
            items,
            creator
        );
        setIsSaving(false);

        if (res.success) {
            setIsDraftMode(false);
            setSelectedCampaignId(res.campaign.id);
            await loadCampaigns();
            setStatusMsg({
                type: 'success',
                text: `✅ Đã lưu đợt "${res.campaign.title}" (${res.campaign.total_items} sản phẩm) lên Supabase Cloud!`
            });
        } else {
            setStatusMsg({
                type: 'error',
                text: `⚠️ Lưu Cloud lỗi (${res.error}). Dữ liệu đã được lưu tạm vào bộ nhớ đệm máy này.`
            });
        }
    };

    const startEditItem = (it: FlashSaleItem) => {
        if (!canManage) return;
        setEditingItemId(it.id);
        setEditForm({
            category_group: it.category_group,
            product_code: it.product_code,
            product_name: it.product_name,
            original_price: String(it.original_price),
            sale_price: String(it.sale_price),
            daily_quota: it.daily_quota || ''
        });
    };

    const handleSaveEditItem = async (itemId: string) => {
        if (!canManage || !editForm) return;
        const origPrice = Math.max(0, Math.round(Number(editForm.original_price) || 0));
        const salePrice = Math.max(0, Math.round(Number(editForm.sale_price) || 0));
        const finalOrig = origPrice > 0 ? origPrice : salePrice;
        const finalSale = salePrice > 0 ? salePrice : origPrice;
        const discountPct =
            finalOrig > 0 && finalOrig >= finalSale
                ? Math.round(((finalOrig - finalSale) / finalOrig) * 100)
                : 0;

        const targetItem = items.find(it => it.id === itemId);
        if (!targetItem) return;

        const cleanName = cleanFlashSaleProductName(editForm.product_name.trim() || targetItem.product_name);
        const updatedItem: FlashSaleItem = {
            ...targetItem,
            category_group: editForm.category_group.trim() || targetItem.category_group,
            product_code: editForm.product_code.trim() || targetItem.product_code,
            product_name: cleanName,
            original_price: finalOrig,
            sale_price: finalSale,
            discount_percent: discountPct,
            daily_quota: editForm.daily_quota.trim() || undefined
        };

        setIsUpdatingItem(true);
        setItems(prev => prev.map(it => (it.id === itemId ? updatedItem : it)));
        setEditingItemId(null);
        setEditForm(null);

        if (!isDraftMode && selectedCampaignId) {
            const res = await updateFlashSaleItemInCloud(selectedCampaignId, updatedItem);
            setStatusMsg(
                res.success
                    ? { type: 'success', text: `✅ Đã cập nhật sản phẩm "${updatedItem.product_name}" lên Cloud.` }
                    : { type: 'error', text: `⚠️ Cập nhật Cloud lỗi (${res.error}), đã lưu tạm trên máy.` }
            );
        }
        setIsUpdatingItem(false);
    };

    const handleDeleteItem = async (it: FlashSaleItem) => {
        if (!canManage) return;
        const nextItems = items.filter(x => x.id !== it.id);
        setItems(nextItems);
        if (editingItemId === it.id) {
            setEditingItemId(null);
            setEditForm(null);
        }

        if (!isDraftMode && selectedCampaignId) {
            setCampaigns(prev =>
                prev.map(c => (c.id === selectedCampaignId ? { ...c, total_items: nextItems.length } : c))
            );
            const res = await deleteFlashSaleItemInCloud(selectedCampaignId, it.id, nextItems.length);
            setStatusMsg(
                res.success
                    ? { type: 'success', text: `🗑️ Đã xóa "${it.product_name}" khỏi danh sách.` }
                    : { type: 'error', text: `⚠️ Xóa Cloud lỗi (${res.error}).` }
            );
        }
    };

    const handleDeleteCampaign = async () => {
        if (!canManage || isDraftMode || !selectedCampaignId) return;
        const target = campaigns.find(c => c.id === selectedCampaignId);
        const ok = window.confirm(`Bạn có chắc chắn muốn xóa kỳ khuyến mãi "${target?.title || selectedCampaignId}"? Thao tác này sẽ xóa toàn bộ sản phẩm trong kỳ này.`);
        if (!ok) return;

        const res = await deleteFlashSaleCampaignFromCloud(selectedCampaignId);
        const remaining = campaigns.filter(c => c.id !== selectedCampaignId);
        setCampaigns(remaining);
        if (remaining.length > 0) {
            setSelectedCampaignId(remaining[0].id);
        } else {
            setSelectedCampaignId('');
            setItems([]);
        }
        setStatusMsg(
            res.success
                ? { type: 'success', text: `🗑️ Đã xóa kỳ khuyến mãi "${target?.title || selectedCampaignId}".` }
                : { type: 'error', text: `⚠️ Lỗi xóa kỳ khuyến mãi trên Cloud (${res.error}).` }
        );
    };

    const handleSaveGroupOrder = async (newOrder: string[]) => {
        const nextCfg: FlashSaleGroupConfig = { ...groupConfig, group_order: newOrder };
        setGroupConfig(nextCfg);
        const res = await saveFlashSaleGroupConfig(nextCfg);
        setStatusMsg(
            res.success
                ? { type: 'success', text: '✅ Đã lưu thứ tự sắp xếp nhóm hàng lên Cloud.' }
                : { type: 'error', text: `⚠️ Lưu thứ tự nhóm hàng lên Cloud lỗi (${res.error}), đã lưu tạm trên máy.` }
        );
    };

    const handleRenameGroup = async (oldName: string, newName: string) => {
        const nextRenames = { ...groupConfig.group_renames, [oldName]: newName };
        const nextOrder = groupConfig.group_order.map(g => (g === oldName ? newName : g));
        const nextCfg: FlashSaleGroupConfig = { group_order: nextOrder, group_renames: nextRenames };
        setGroupConfig(nextCfg);
        await saveFlashSaleGroupConfig(nextCfg);

        setItems(prev => prev.map(it => (it.category_group === oldName ? { ...it, category_group: newName } : it)));
        if (!isDraftMode && selectedCampaignId) {
            await renameFlashSaleGroupInCloud(selectedCampaignId, oldName, newName);
        }
        setSelectedGroups(prev => prev.map(g => (g === oldName ? newName : g)));
        setStatusMsg({ type: 'success', text: `✅ Đã đổi tên nhóm "${oldName}" thành "${newName}".` });
    };

    // Chuẩn hóa tên SP (cắt (imei)), nhóm hàng & rút gọn suất bán kể cả dữ liệu đã lưu từ trước
    const normalizedItems = useMemo(() => {
        return items.map(it => {
            const cleanName = cleanFlashSaleProductName(it.product_name);
            const baseGroup = normalizeFlashSaleGroup(it.category_group, cleanName);
            const cleanGroup = normalizeFlashSaleGroup(it.category_group, cleanName, groupConfig.group_renames);
            const isUnlimitedGroup =
                isUnlimitedQuotaFlashSaleGroup(baseGroup) || isUnlimitedQuotaFlashSaleGroup(cleanGroup);
            const cleanQuota = isUnlimitedGroup
                ? 'Không giới hạn'
                : it.daily_quota
                  ? shortenDailyQuotaText(it.daily_quota) || it.daily_quota
                  : undefined;
            return {
                ...it,
                product_name: cleanName,
                category_group: cleanGroup,
                daily_quota: cleanQuota
            };
        });
    }, [items, groupConfig.group_renames]);

    const categoryGroups = useMemo(() => {
        const set = new Set<string>();
        normalizedItems.forEach(it => {
            if (it.category_group) set.add(it.category_group);
        });
        return Array.from(set).sort(
            (a, b) =>
                getFlashSaleGroupRank(a, groupConfig.group_order) - getFlashSaleGroupRank(b, groupConfig.group_order) ||
                a.localeCompare(b, 'vi')
        );
    }, [normalizedItems, groupConfig.group_order]);

    const groupCounts = useMemo(() => {
        const counts = new Map<string, number>();
        normalizedItems.forEach(it => {
            if (!it.category_group) return;
            counts.set(it.category_group, (counts.get(it.category_group) || 0) + 1);
        });
        return counts;
    }, [normalizedItems]);

    const toggleGroupFilter = (group: string) => {
        setSelectedGroups(prev => {
            const exists = prev.includes(group);
            const next = exists ? prev.filter(g => g !== group) : [...prev, group];
            return next.length === categoryGroups.length ? [] : next;
        });
    };

    const selectedGroupLabel = selectedGroups.length === 0 ? 'ALL' : selectedGroups.join(', ');

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = normalizedItems.filter(it => {
            if (selectedGroups.length > 0 && !selectedGroups.includes(it.category_group)) return false;
            if (q) {
                return (
                    it.product_code.toLowerCase().includes(q) ||
                    it.product_name.toLowerCase().includes(q) ||
                    it.category_group.toLowerCase().includes(q)
                );
            }
            return true;
        });

        return [...filtered].sort((a, b) => {
            if (sortBy === 'DISCOUNT_DESC') {
                return b.discount_percent - a.discount_percent || a.original_price - b.original_price;
            }
            if (sortBy === 'ORIG_PRICE_ASC') {
                return a.original_price - b.original_price;
            }
            // Mặc định: Thứ tự nhóm hàng chuẩn -> Giá niêm yết tăng dần
            return (
                getFlashSaleGroupRank(a.category_group, groupConfig.group_order) -
                    getFlashSaleGroupRank(b.category_group, groupConfig.group_order) ||
                a.category_group.localeCompare(b.category_group, 'vi') ||
                a.original_price - b.original_price
            );
        });
    }, [normalizedItems, selectedGroups, searchQuery, sortBy, groupConfig.group_order]);

    const maxDiscountPct = useMemo(() => {
        if (filteredItems.length === 0) return 0;
        return Math.max(...filteredItems.map(i => i.discount_percent));
    }, [filteredItems]);

    const activeCampaign = campaigns.find(c => c.id === selectedCampaignId);

    // Xuất ảnh dọc chuẩn smartphone (không watermark footer, không giới hạn chiều dài)
    const handleExportImage = async () => {
        if (!reportRef.current || filteredItems.length === 0) return;
        setIsExportingImg(true);
        try {
            const el = reportRef.current;
            const scale = calculate8KScale(el, 880);
            const canvas = await html2canvas(el, {
                scale,
                useCORS: true,
                backgroundColor: '#ffffff',
                logging: false,
                onclone: clonedDoc => {
                    clonedDoc.documentElement.style.height = 'auto';
                    clonedDoc.body.style.height = 'auto';
                    const clonedTarget = clonedDoc.querySelector('[data-flash-sale-export="true"]') as HTMLElement | null;
                    if (clonedTarget) {
                        clonedTarget.style.width = '880px';
                        clonedTarget.style.maxWidth = '880px';
                        clonedTarget.style.height = 'auto';
                        clonedTarget.style.maxHeight = 'none';
                        clonedTarget.style.overflow = 'visible';
                        clonedTarget.querySelectorAll('.overflow-x-auto, .overflow-y-auto').forEach(node => {
                            const hNode = node as HTMLElement;
                            hNode.style.overflow = 'visible';
                            hNode.style.maxHeight = 'none';
                        });
                        // Tối ưu khoảng trống giữa các dòng sản phẩm khi xuất ảnh dọc smartphone
                        clonedTarget.querySelectorAll('th, td').forEach(cell => {
                            const elCell = cell as HTMLElement;
                            elCell.style.paddingTop = '4px';
                            elCell.style.paddingBottom = '4px';
                            elCell.style.lineHeight = '1.25';
                        });
                    }
                }
            });

            const link = document.createElement('a');
            link.download = buildReportImageFileName({
                reportName: 'Gio_Vang_Gia_Soc',
                storeOrCluster: selectedGroups.length === 0 ? 'Toan_Nganh' : selectedGroups.join('_')
            });
            link.href = canvas.toDataURL('image/png', 1.0);
            link.click();
        } finally {
            setIsExportingImg(false);
        }
    };

    // Xuất Excel 6 cột chuẩn (chỉ mở theo phân quyền useExcelExportPermission)
    const handleExportExcel = async () => {
        if (!canExportExcel || filteredItems.length === 0) return;
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Gio_Vang_Gia_Soc');

        ws.columns = [
            { header: 'Nhóm hàng', key: 'category_group', width: 22 },
            { header: 'Mã sản phẩm', key: 'product_code', width: 18 },
            { header: 'Tên sản phẩm', key: 'product_name', width: 42 },
            { header: 'Giá niêm yết', key: 'original_price', width: 16 },
            { header: 'Giá giảm', key: 'sale_price', width: 16 },
            { header: '%KM (Giảm giá)', key: 'discount_percent', width: 16 },
            { header: 'Suất/ngày', key: 'daily_quota', width: 16 }
        ];

        ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDC2626' } };

        filteredItems.forEach(item => {
            ws.addRow({
                category_group: item.category_group,
                product_code: item.product_code,
                product_name: item.product_name,
                original_price: item.original_price,
                sale_price: item.sale_price,
                discount_percent: `${item.discount_percent}%`,
                daily_quota: item.daily_quota || '--'
            });
        });

        const buf = await wb.xlsx.writeBuffer();
        const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Gio_Vang_Gia_Soc_${new Date().toISOString().slice(0, 10)}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-4 max-w-6xl mx-auto pb-12 px-2 sm:px-4">
            {/* Tầng 1: Banner Cloud Sync (SQL DDL chỉ hiện với Admin) */}
            <CloudDataSyncStatusBanner
                storageType={isFromCloud ? 'cloud' : 'local'}
                syncStatus={tableReady ? 'synced' : 'unsynced'}
                tableReady={tableReady}
                tableName="flash_sale_campaigns & flash_sale_items"
                sqlDdl={isAdmin ? FLASH_SALE_SQL_DDL : undefined}
                customMessage="Danh mục Sản phẩm Giờ Vàng Giá Sốc (6 cột chuẩn)"
                compact={true}
            />

            {/* Tầng 2: Tiêu đề & 4 Thẻ KPI (2x2 Mobile / 4x1 PC) */}
            <div className="bg-gradient-to-r from-rose-600 via-red-600 to-amber-500 rounded-2xl p-4 text-white shadow-md flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                    <span className="p-2.5 rounded-2xl bg-white/15 border border-white/20 shrink-0" aria-hidden="true">
                        <Zap className="w-5 h-5 text-yellow-200" />
                    </span>
                    <div>
                        <h1 className="text-base sm:text-xl font-black tracking-tight">
                            Giờ Vàng Giá Sốc
                        </h1>
                        
                    </div>
                </div>

                {canManage && (
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setShowGroupManager(true)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-black text-xs cursor-pointer transition"
                        >
                            <Settings2 className="w-4 h-4" aria-hidden="true" />
                            <span>Quản trị Nhóm hàng</span>
                        </button>
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white text-rose-700 hover:bg-rose-50 font-black text-xs shadow-sm cursor-pointer transition">
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>{isParsing ? 'Đang lọc file...' : 'Nạp file .xlsx / .docx'}</span>
                            <input
                                type="file"
                                multiple
                                accept=".xlsx,.xls,.docx"
                                onChange={handleFilesUpload}
                                disabled={isParsing}
                                className="hidden"
                            />
                        </label>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Tag className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                        <span>Tổng sản phẩm</span>
                    </span>
                    <p className="text-lg font-black text-slate-900 tabular-nums mt-0.5">{filteredItems.length}</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        <span>Nhóm hàng</span>
                    </span>
                    <p className="text-lg font-black text-slate-900 tabular-nums mt-0.5">{categoryGroups.length}</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Percent className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                        <span>Giảm sâu nhất</span>
                    </span>
                    <p className="text-lg font-black text-rose-600 tabular-nums mt-0.5">-{maxDiscountPct}%</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Đợt đang xem</span>
                    </span>
                    <p className="text-xs font-black text-slate-800 truncate mt-1" title={isDraftMode ? draftTitle : activeCampaign?.title}>
                        {isDraftMode ? `Nháp: ${draftTitle}` : activeCampaign?.title || 'Chưa có đợt'}
                    </p>
                </div>
            </div>

            {/* Thanh xác nhận lưu Cloud khi vừa nạp file mới */}
            {isDraftMode && canManage && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                            <FileSpreadsheet className="w-4 h-4 text-amber-700" aria-hidden="true" />
                            <span>Xem trước dữ liệu vừa lọc ({items.length} SP từ {draftSourceFiles.length} file)</span>
                        </span>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsDraftMode(false);
                                    if (campaigns[0]) setSelectedCampaignId(campaigns[0].id);
                                    else setItems([]);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                                Hủy nháp
                            </button>
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={handleSaveToCloud}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isSaving ? 'Đang lưu...' : 'Lưu lên Cloud'}</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                            type="text"
                            value={draftTitle}
                            onChange={e => setDraftTitle(e.target.value)}
                            placeholder="Tên đợt chương trình (VD: GVGS 27-29.11.2026)"
                            className="px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold"
                        />
                        <input
                            type="text"
                            value={draftDateRange}
                            onChange={e => setDraftDateRange(e.target.value)}
                            placeholder="Thời gian áp dụng (VD: 27/11 - 29/11/2026)"
                            className="px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold"
                        />
                    </div>
                </div>
            )}

            {statusMsg && (
                <div
                    className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                        statusMsg.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                >
                    {statusMsg.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    )}
                    <span>{statusMsg.text}</span>
                </div>
            )}

            {/* Tầng 3: Bộ lọc 2 dòng chuẩn Smartphone */}
            <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-2.5">
                {/* Dòng 1: Chọn đợt chương trình + nút làm mới */}
                <div className="flex items-center gap-2">
                    <select
                        aria-label="Chọn đợt Giờ Vàng Giá Sốc"
                        value={isDraftMode ? '__DRAFT__' : selectedCampaignId}
                        disabled={isDraftMode}
                        onChange={e => setSelectedCampaignId(e.target.value)}
                        className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-rose-500"
                    >
                        {isDraftMode && <option value="__DRAFT__">Bản nháp vừa nạp ({draftTitle})</option>}
                        {campaigns.length === 0 && !isDraftMode && <option value="">Chưa có đợt nào được lưu</option>}
                        {campaigns.map(c => (
                            <option key={c.id} value={c.id}>
                                {c.title} ({c.total_items} SP)
                            </option>
                        ))}
                    </select>

                    <button
                        type="button"
                        onClick={loadCampaigns}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="Làm mới danh sách"
                        aria-label="Làm mới danh sách"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                    </button>

                    {canManage && !isDraftMode && selectedCampaignId && (
                        <button
                            type="button"
                            onClick={handleDeleteCampaign}
                            className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                            title="Xóa kỳ khuyến mãi đang chọn"
                            aria-label="Xóa kỳ khuyến mãi đang chọn"
                        >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                    )}
                </div>

                {/* Dòng 2: Tìm kiếm + Sắp xếp + Chế độ xem + Xuất */}
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative flex-1 min-w-[160px]">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            placeholder="Tìm mã SP hoặc tên sản phẩm..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium outline-none focus:ring-2 focus:ring-rose-500"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={() =>
                            setSortBy(prev =>
                                prev === 'GROUP_ORIG_PRICE'
                                    ? 'ORIG_PRICE_ASC'
                                    : prev === 'ORIG_PRICE_ASC'
                                    ? 'DISCOUNT_DESC'
                                    : 'GROUP_ORIG_PRICE'
                            )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                        <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                            {sortBy === 'GROUP_ORIG_PRICE'
                                ? 'Nhóm & Giá NY ↑'
                                : sortBy === 'ORIG_PRICE_ASC'
                                ? 'Giá NY tăng dần'
                                : '%KM cao nhất'}
                        </span>
                    </button>

                    {/* Chuyển đổi Bảng số liệu vs Poster Quảng Cáo */}
                    <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
                        <button
                            type="button"
                            onClick={() => setViewMode('TABLE')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                                viewMode === 'TABLE' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bảng</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('POSTER')}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                                viewMode === 'POSTER' ? 'bg-rose-600 text-white shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                            }`}
                        >
                            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Poster</span>
                        </button>
                    </div>

                    {viewMode === 'TABLE' && (
                        <button
                            type="button"
                            disabled={isExportingImg || filteredItems.length === 0}
                            onClick={handleExportImage}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                        >
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isExportingImg ? 'Đang xuất...' : 'Lưu Ảnh'}</span>
                        </button>
                    )}

                    {canExportExcel && (
                        <button
                            type="button"
                            disabled={filteredItems.length === 0}
                            onClick={handleExportExcel}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Xuất Excel</span>
                        </button>
                    )}
                </div>

                {/* Dòng 3: Bộ lọc chọn nhiều nhóm hàng để xem & xuất hình ảnh */}
                {categoryGroups.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100">
                        <span className="text-[11px] font-bold text-slate-500 mr-0.5">Nhóm hàng:</span>
                        <button
                            type="button"
                            onClick={() => setSelectedGroups([])}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                selectedGroups.length === 0
                                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            <span>Tất cả ({normalizedItems.length})</span>
                        </button>
                        {categoryGroups.map(g => {
                            const isSelected = selectedGroups.includes(g);
                            const color = getGroupColorStyle(g);
                            const count = groupCounts.get(g) || 0;
                            return (
                                <button
                                    key={g}
                                    type="button"
                                    onClick={() => toggleGroupFilter(g)}
                                    aria-pressed={isSelected}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                        isSelected
                                            ? color.chipActiveClass
                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                    }`}
                                >
                                    <span
                                        className={`w-2 h-2 rounded-full shrink-0 ${
                                            isSelected ? 'bg-white' : color.dotClass
                                        }`}
                                        aria-hidden="true"
                                    />
                                    <span>{g}</span>
                                    <span className={`tabular-nums ${isSelected ? 'text-white/85' : 'text-slate-400'}`}>
                                        ({count})
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Tầng 4: Hiển thị Bảng 6 cột hoặc Poster Quảng Cáo */}
            {viewMode === 'POSTER' ? (
                <FlashSalePosterView
                    items={filteredItems}
                    selectedGroup={selectedGroupLabel}
                    defaultTitle={isDraftMode ? draftTitle : activeCampaign?.title || 'GIỜ VÀNG GIÁ SỐC'}
                    defaultTimeRange={isDraftMode ? draftDateRange : activeCampaign?.date_range || ''}
                    groupOrder={groupConfig.group_order}
                />
            ) : (
            <div
                ref={reportRef}
                data-flash-sale-export="true"
                data-report-table="true"
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
            >
                <div className="px-3 py-2 bg-slate-900 text-white flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-black truncate">
                        {(() => {
                            const rawDateRange = (isDraftMode ? draftDateRange : activeCampaign?.date_range || '').trim();
                            const fallbackTitleDate =
                                !rawDateRange && activeCampaign?.title
                                    ? (activeCampaign.title.match(/\(([^)]*\d{1,2}[^)]*)\)/)?.[1] || '').trim()
                                    : '';
                            const displayDateRange = rawDateRange || fallbackTitleDate;
                            return (
                                <>
                                    ⚡ DANH SÁCH GIỜ VÀNG GIÁ SỐC
                                    {displayDateRange ? ` (${displayDateRange.toUpperCase()})` : ''}
                                    {selectedGroups.length > 0 ? ` — ${selectedGroups.join(', ').toUpperCase()}` : ''}
                                </>
                            );
                        })()}
                    </span>
                    <span className="text-[11px] font-bold text-amber-300 shrink-0 tabular-nums">
                        {filteredItems.length} sản phẩm
                    </span>
                </div>

                <div className="overflow-x-auto">
                    {(() => {
                        const isGroupedView = sortBy === 'GROUP_ORIG_PRICE';
                        const totalTableCols = (isGroupedView ? 6 : 7) + (canManage ? 1 : 0);
                        return (
                    <table className="w-full text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-700 font-black border-b-2 border-slate-300">
                            <tr>
                                {!isGroupedView && (
                                    <th className="py-1.5 px-1.5 sm:px-2 text-left">Nhóm hàng</th>
                                )}
                                <th className="py-1.5 px-1.5 sm:px-2 text-left">Mã SP</th>
                                <th className="py-1.5 px-1.5 sm:px-2 text-left">Tên sản phẩm</th>
                                <th className="py-1.5 px-1.5 sm:px-2 text-right">Giá NY</th>
                                <th className="py-1.5 px-1.5 sm:px-2 text-right">Giá giảm</th>
                                <th className="py-1.5 px-1.5 sm:px-2 text-right">%KM</th>
                                <th className="py-1.5 px-1.5 sm:px-2 text-center">Suất/ngày</th>
                                {canManage && (
                                    <th
                                        data-html2canvas-ignore="true"
                                        data-export-ignore="true"
                                        className="py-1.5 px-1.5 sm:px-2 text-center"
                                    >
                                        Thao tác
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300">
                            {loading ? (
                                <tr>
                                    <td colSpan={totalTableCols} className="py-8 text-center text-slate-400 font-bold">
                                        Đang tải danh sách sản phẩm...
                                    </td>
                                </tr>
                            ) : filteredItems.length === 0 ? (
                                <tr>
                                    <td colSpan={totalTableCols} className="py-10 text-center text-slate-400 font-bold">
                                        {canManage
                                            ? 'Chưa có dữ liệu sản phẩm. Hãy bấm "Nạp file .xlsx / .docx" ở góc trên để lọc tự động!'
                                            : 'Chưa có dữ liệu sản phẩm Giờ Vàng Giá Sốc.'}
                                    </td>
                                </tr>
                            ) : (
                                filteredItems.map((it, idx) => {
                                    const isEditing = canManage && editingItemId === it.id && editForm;
                                    const groupColor = getGroupColorStyle(it.category_group);
                                    const showGroupHeader =
                                        isGroupedView &&
                                        (idx === 0 || filteredItems[idx - 1].category_group !== it.category_group);
                                    const groupItemCount = showGroupHeader
                                        ? filteredItems.filter(x => x.category_group === it.category_group).length
                                        : 0;
                                    return (
                                    <React.Fragment key={`${it.id}_${idx}`}>
                                    {showGroupHeader && (
                                        <tr>
                                            <td
                                                colSpan={totalTableCols}
                                                className={`py-1 px-2 text-[11px] font-black uppercase tracking-wide ${groupColor.groupHeaderClass}`}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <span className={`w-2 h-2 rounded-full shrink-0 ${groupColor.dotClass}`} aria-hidden="true" />
                                                        <span>{it.category_group}</span>
                                                    </span>
                                                    <span className="text-[10px] font-bold opacity-80 tabular-nums">
                                                        {groupItemCount} mẫu
                                                    </span>
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                    <tr className={isEditing ? 'bg-amber-50/70' : 'bg-white hover:bg-slate-50/80'}>
                                        {!isGroupedView && (
                                            <td className={`py-1.5 px-1.5 sm:px-2 border-l-4 ${groupColor.borderLeftClass}`}>
                                                {isEditing ? (
                                                    <input
                                                        type="text"
                                                        value={editForm.category_group}
                                                        onChange={e => setEditForm({ ...editForm, category_group: e.target.value })}
                                                        className="w-24 px-1.5 py-1 rounded border border-amber-400 bg-white text-[11px] font-bold"
                                                    />
                                                ) : (
                                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${groupColor.badgeClass}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${groupColor.dotClass}`} aria-hidden="true" />
                                                        <span>{it.category_group}</span>
                                                    </span>
                                                )}
                                            </td>
                                        )}
                                        <td className={`py-1.5 px-1.5 sm:px-2 font-mono text-[11px] font-bold text-slate-700 whitespace-nowrap tabular-nums ${
                                            isGroupedView ? `border-l-4 ${groupColor.borderLeftClass}` : ''
                                        }`}>
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    value={editForm.product_code}
                                                    onChange={e => setEditForm({ ...editForm, product_code: e.target.value })}
                                                    className="w-24 px-1.5 py-1 rounded border border-amber-400 bg-white font-mono text-[11px] font-bold"
                                                />
                                            ) : (
                                                it.product_code
                                            )}
                                        </td>
                                        <td className="py-1.5 px-1.5 sm:px-2 font-bold text-slate-900 min-w-[160px] leading-snug">
                                            {isEditing ? (
                                                <div className="space-y-1">
                                                    {isGroupedView && (
                                                        <input
                                                            type="text"
                                                            value={editForm.category_group}
                                                            onChange={e => setEditForm({ ...editForm, category_group: e.target.value })}
                                                            placeholder="Nhóm hàng"
                                                            className="w-full min-w-[160px] px-1.5 py-0.5 rounded border border-amber-300 bg-white text-[11px] font-bold text-slate-600"
                                                        />
                                                    )}
                                                    <input
                                                        type="text"
                                                        value={editForm.product_name}
                                                        onChange={e => setEditForm({ ...editForm, product_name: e.target.value })}
                                                        className="w-full min-w-[160px] px-1.5 py-1 rounded border border-amber-400 bg-white text-xs font-bold"
                                                    />
                                                </div>
                                            ) : (
                                                it.product_name
                                            )}
                                        </td>
                                        <td className="py-1.5 px-1.5 sm:px-2 text-right text-slate-400 line-through tabular-nums whitespace-nowrap">
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    value={editForm.original_price}
                                                    onChange={e => setEditForm({ ...editForm, original_price: e.target.value })}
                                                    className="w-24 px-1.5 py-1 rounded border border-amber-400 bg-white text-right text-xs font-bold text-slate-800"
                                                />
                                            ) : (
                                                formatVnd(it.original_price)
                                            )}
                                        </td>
                                        <td className="py-1.5 px-1.5 sm:px-2 text-right font-black text-rose-600 tabular-nums whitespace-nowrap">
                                            {isEditing ? (
                                                <input
                                                    type="number"
                                                    value={editForm.sale_price}
                                                    onChange={e => setEditForm({ ...editForm, sale_price: e.target.value })}
                                                    className="w-24 px-1.5 py-1 rounded border border-amber-400 bg-white text-right text-xs font-black text-rose-600"
                                                />
                                            ) : (
                                                formatVnd(it.sale_price)
                                            )}
                                        </td>
                                        <td className="py-1.5 px-1.5 sm:px-2 text-right whitespace-nowrap">
                                            <span className="inline-block px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black tabular-nums">
                                                -{it.discount_percent}%
                                            </span>
                                        </td>
                                        <td className="py-1.5 px-1.5 sm:px-2 text-center whitespace-nowrap">
                                            {isEditing ? (
                                                <input
                                                    type="text"
                                                    value={editForm.daily_quota}
                                                    onChange={e => setEditForm({ ...editForm, daily_quota: e.target.value })}
                                                    placeholder="VD: 3 suất"
                                                    className="w-20 px-1.5 py-1 rounded border border-amber-400 bg-white text-center text-[11px] font-bold"
                                                />
                                            ) : it.daily_quota ? (
                                                <span className="inline-block px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                                    {it.daily_quota}
                                                </span>
                                            ) : (
                                                <span className="text-slate-300 font-bold">--</span>
                                            )}
                                        </td>
                                        {canManage && (
                                            <td
                                                data-html2canvas-ignore="true"
                                                data-export-ignore="true"
                                                className="py-1.5 px-1.5 sm:px-2 text-center whitespace-nowrap"
                                            >
                                                {isEditing ? (
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            disabled={isUpdatingItem}
                                                            onClick={() => handleSaveEditItem(it.id)}
                                                            aria-label="Lưu thay đổi"
                                                            title="Lưu thay đổi"
                                                            className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                                        >
                                                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingItemId(null);
                                                                setEditForm(null);
                                                            }}
                                                            aria-label="Hủy chỉnh sửa"
                                                            title="Hủy chỉnh sửa"
                                                            className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 cursor-pointer"
                                                        >
                                                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="inline-flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => startEditItem(it)}
                                                            aria-label={`Sửa ${it.product_name}`}
                                                            title="Sửa thông tin"
                                                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDeleteItem(it)}
                                                            aria-label={`Xóa ${it.product_name}`}
                                                            title="Xóa sản phẩm"
                                                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                    </React.Fragment>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                        );
                    })()}
                </div>
            </div>
            )}

            {canManage && showGroupManager && (
                <FlashSaleGroupManagerModal
                    isOpen={showGroupManager}
                    config={groupConfig}
                    activeGroups={categoryGroups}
                    onClose={() => setShowGroupManager(false)}
                    onSaveOrder={handleSaveGroupOrder}
                    onRenameGroup={handleRenameGroup}
                />
            )}
        </div>
    );
}
