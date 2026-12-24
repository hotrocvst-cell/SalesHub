import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '../../shared/contexts/PermissionContext';
import { type UserRole, type AccountTier } from '../../shared/contexts/AuthContext';
import {
    SYSTEM_PAGE_PERMISSIONS_SQL,
    BADGE_MIGRATION_SQL,
    auditRouteCoverage,
    syncMissingPagesToPermissions,
    isGuestPathRestricted,
    type SystemPagePermission
} from '../../core/lib/permissions';
import { AUTH_SYSTEM_SQL } from '../../core/lib/authService';
import { EMPLOYEE_DATA_SESSIONS_SQL } from '../employee-cumulative/utils/sessionStorage';
import { CLUSTER_REPORT_SQL } from '../cluster-report/services/clusterTargetService';
import { fetchStores, type StoreItem } from '../../core/lib/storage';
import { getShortStoreName, isStoreMatch } from '../../core/lib/formatters';
import ApprovalModal from '../auth/components/ApprovalModal';
import StorePermissionConfigModal from './components/StorePermissionConfigModal';
import BadgeConfigModal from './components/BadgeConfigModal';
import AddNewPageModal from './components/AddNewPageModal';
import ReorderSidebarModal from './components/ReorderSidebarModal';
import ChangeGroupModal from './components/ChangeGroupModal';
import EditPageModal from './components/EditPageModal';
import ExcelExportPermissionModal from './components/ExcelExportPermissionModal';
import ThemeConfigModal from './components/ThemeConfigModal';
import { SYSTEM_THEME_CONFIG_SQL } from '../../core/services/themeService';
import { getBadgeStyles } from '../../core/lib/badgeConfig';
import {
    ShieldCheck,
    Save,
    RotateCcw,
    Database,
    Palette,
    Search,
    CheckCircle2,
    AlertCircle,
    Eye,
    EyeOff,
    Check,
    Copy,
    Code,
    Layers,
    Cloud,
    CloudUpload,
    RefreshCw,
    ExternalLink,
    UserCheck,
    Users,
    Sparkles,
    Building2,
    Tag,
    Plus,
    MoveVertical,
    ChevronUp,
    ChevronDown,
    Edit3,
    FileSpreadsheet,
    Lock,
    Crown,
    Star,
    User,
    Gift,
    X,
    Filter
} from 'lucide-react';

export default function SystemAdminPage() {
    const navigate = useNavigate();
    const { permissions, isSyncedWithSupabase, hasBadgeColumnsOnCloud, updatePermissions, resetToDefault, checkCloudConnection } = usePermissions();

    const [pageList, setPageList] = useState<SystemPagePermission[]>(permissions);
    const [hasChanges, setHasChanges] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isCheckingCloud, setIsCheckingCloud] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
    const [selectedRoleFilter, setSelectedRoleFilter] = useState<'ALL' | 'ADMIN_ONLY' | 'QUAN_LY' | 'TRUONG_CA' | 'NHAN_VIEN' | 'GUEST'>('ALL');
    const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | 'RESTRICTED' | 'OPEN_ALL' | 'BASIC' | 'VIP' | 'PREMIUM'>('ALL');
    const [selectedStoreFilter, setSelectedStoreFilter] = useState<string>('ALL');
    const [selectedStatusFilter, setSelectedStatusFilter] = useState<'ALL' | 'ENABLED' | 'DISABLED'>('ALL');
    const [toastMessage, setToastMessage] = useState<string>('');
    const [isSqlModalOpen, setIsSqlModalOpen] = useState<boolean>(false);
    const [isApprovalModalOpen, setIsApprovalModalOpen] = useState<boolean>(false);
    const [isAddPageModalOpen, setIsAddPageModalOpen] = useState<boolean>(false);
    const [isReorderModalOpen, setIsReorderModalOpen] = useState<boolean>(false);
    const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
    const [reorderModalTab, setReorderModalTab] = useState<'GROUPS' | 'PAGES'>('GROUPS');
    const [sqlTab, setSqlTab] = useState<'PERMISSIONS' | 'BADGE' | 'AUTH' | 'SESSIONS' | 'CLUSTER' | 'THEME' | 'ALL'>('PERMISSIONS');
    const [isCopied, setIsCopied] = useState<boolean>(false);

    // Quản lý phân quyền theo ST cho từng trang
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedPageForStores, setSelectedPageForStores] = useState<SystemPagePermission | null>(null);
    const [isStoreModalOpen, setIsStoreModalOpen] = useState<boolean>(false);

    // Quản lý cấu hình Badge Sidebar cho từng trang
    const [selectedPageForBadge, setSelectedPageForBadge] = useState<SystemPagePermission | null>(null);
    const [isBadgeModalOpen, setIsBadgeModalOpen] = useState<boolean>(false);

    // Quản lý thay đổi nhóm chức năng cho từng trang
    const [selectedPageForGroup, setSelectedPageForGroup] = useState<SystemPagePermission | null>(null);
    const [isGroupModalOpen, setIsGroupModalOpen] = useState<boolean>(false);

    // Quản lý thay đổi tên phân hệ / trang
    const [selectedPageForEdit, setSelectedPageForEdit] = useState<SystemPagePermission | null>(null);
    const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);

    // Quản lý cấu hình quyền Xuất File Excel theo vai trò cho từng trang
    const [selectedPageForExcel, setSelectedPageForExcel] = useState<SystemPagePermission | null>(null);
    const [isExcelModalOpen, setIsExcelModalOpen] = useState<boolean>(false);

    // Tải danh sách ST từ cơ sở dữ liệu
    useEffect(() => {
        fetchStores().then(res => {
            if (res.success && res.data) {
                setStores(res.data);
            }
        });
    }, []);

    const handleSavePageStores = (path: string, allowedStores?: string[]) => {
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return {
                    ...p,
                    allowed_stores: allowedStores && allowedStores.length > 0 ? allowedStores : undefined
                };
            }
            return p;
        }));
        setHasChanges(true);
        const count = allowedStores?.length || 0;
        showToast(count > 0
            ? `🏢 Đã giới hạn quyền cho ${count} ST! Nhấn "Lưu lên Cloud" để kích hoạt.`
            : `🌍 Đã mở quyền cho tất cả ST! Nhấn "Lưu lên Cloud" để kích hoạt.`
        );
    };

    // Lưu cấu hình quyền xuất file Excel theo vai trò cho trang
    const handleSavePageExcel = (path: string, allowExcel: boolean, allowedRoles: UserRole[]) => {
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return {
                    ...p,
                    allow_excel_export: allowExcel,
                    allowed_excel_roles: allowedRoles
                };
            }
            return p;
        }));
        setHasChanges(true);
        showToast(allowExcel
            ? `📥 Đã cập nhật quyền Xuất Excel (${allowedRoles.length} vai trò)! Nhấn "Lưu lên Cloud" để kích hoạt.`
            : `🔒 Đã khóa tính năng Xuất Excel cho trang này! Nhấn "Lưu lên Cloud" để kích hoạt.`
        );
    };

    // Lưu cấu hình badge cho trang
    const handleSavePageBadge = (
        path: string,
        badgeConfig: {
            badge_enabled: boolean;
            badge_text: string;
            badge_icon: string;
            badge_color: string;
        }
    ) => {
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return {
                    ...p,
                    badge_enabled: badgeConfig.badge_enabled,
                    badge_text: badgeConfig.badge_text,
                    badge_icon: badgeConfig.badge_icon,
                    badge_color: badgeConfig.badge_color
                };
            }
            return p;
        }));
        setHasChanges(true);
        showToast(`🏷️ Đã cập nhật badge cho trang! Nhấn "Lưu lên Cloud" để kích hoạt.`);
    };

    // Toggle nhanh trạng thái Bật / Tắt badge
    const handleToggleBadgeEnabled = (path: string) => {
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                const currentEnabled = p.badge_enabled !== undefined ? p.badge_enabled : true;
                return { ...p, badge_enabled: !currentEnabled };
            }
            return p;
        }));
        setHasChanges(true);
        showToast('🏷️ Đã đổi trạng thái hiển thị badge! Nhấn "Lưu lên Cloud" để lưu.');
    };

    // Lưu cấu hình thay đổi nhóm chức năng cho trang
    const handleSavePageGroup = (path: string, newGroup: string, applyToAllInCurrentGroup?: boolean) => {
        const targetPage = pageList.find(p => p.path === path);
        if (!targetPage) return;
        const oldGroup = targetPage.group_title;

        if (applyToAllInCurrentGroup && oldGroup) {
            setPageList(prev => prev.map(p => {
                if (p.group_title === oldGroup) {
                    return { ...p, group_title: newGroup };
                }
                return p;
            }));
            showToast(`📁 Đã đổi tên nhóm "${oldGroup}" thành "${newGroup}" cho toàn bộ trang liên quan! Nhấn "Lưu lên Cloud" để lưu.`);
        } else {
            setPageList(prev => prev.map(p => {
                if (p.path === path) {
                    return { ...p, group_title: newGroup };
                }
                return p;
            }));
            showToast(`📁 Đã chuyển trang "${targetPage.page_name}" sang nhóm "${newGroup}"! Nhấn "Lưu lên Cloud" để lưu.`);
        }
        setHasChanges(true);
    };

    // Cập nhật tên và mô tả cho phân hệ / trang
    const handleSavePageName = (path: string, newPageName: string, newDescription?: string) => {
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return {
                    ...p,
                    page_name: newPageName,
                    description: newDescription !== undefined ? newDescription : p.description
                };
            }
            return p;
        }));
        setHasChanges(true);
        showToast(`✏️ Đã đổi tên trang thành "${newPageName}"! Nhấn "Lưu lên Cloud" để lưu.`);
    };

    const getActiveSql = () => {
        if (sqlTab === 'BADGE') return BADGE_MIGRATION_SQL;
        if (sqlTab === 'PERMISSIONS') return SYSTEM_PAGE_PERMISSIONS_SQL;
        if (sqlTab === 'AUTH') return AUTH_SYSTEM_SQL;
        if (sqlTab === 'SESSIONS') return EMPLOYEE_DATA_SESSIONS_SQL;
        if (sqlTab === 'CLUSTER') return CLUSTER_REPORT_SQL;
        if (sqlTab === 'THEME') return SYSTEM_THEME_CONFIG_SQL;
        return `-- ==================================================\n-- TOÀN BỘ LỆNH TẠO BẢNG SQL CHO SALES HUB\n-- ==================================================\n\n` +
            SYSTEM_PAGE_PERMISSIONS_SQL + '\n\n' +
            BADGE_MIGRATION_SQL + '\n\n' +
            AUTH_SYSTEM_SQL + '\n\n' +
            EMPLOYEE_DATA_SESSIONS_SQL + '\n\n' +
            CLUSTER_REPORT_SQL + '\n\n' +
            SYSTEM_THEME_CONFIG_SQL;
    };

    // Đồng bộ khi permissions từ context thay đổi lần đầu
    useMemo(() => {
        if (!hasChanges) {
            setPageList(permissions);
        }
    }, [permissions]);

    // Kiểm toán tính toàn vẹn giữa các trang thực tế và danh sách phân quyền
    const routeAudit = useMemo(() => auditRouteCoverage(pageList), [pageList]);

    // Đồng bộ nhanh tất cả trang thực tế chưa được quản trị
    const handleSyncMissingRoutes = () => {
        const full = syncMissingPagesToPermissions(pageList);
        setPageList(full);
        setHasChanges(true);
        showToast(`⚡ Đã bổ sung ${routeAudit.unmanagedRoutes.length} trang mới vào danh sách! Nhấn "Lưu lên Cloud" để hoàn tất.`);
    };

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 3500);
    };

    // Kiểm tra kết nối bảng Supabase Cloud
    const handleCheckCloud = async () => {
        setIsCheckingCloud(true);
        const res = await checkCloudConnection();
        setIsCheckingCloud(false);
        if (res.exists) {
            if (!res.hasBadgeColumns) {
                showToast(`⚠️ Bảng đã kết nối nhưng chưa có cột Badge Sidebar. Bấm "Mã SQL" > "Cột Badge" để cập nhật!`);
            } else {
                showToast(`✅ Kết nối Cloud hoàn tất! Bảng [system_page_permissions] và cột Badge đã sẵn sàng (${res.count} bản ghi).`);
            }
        } else {
            showToast(`⚠️ Chưa tìm thấy bảng [system_page_permissions] trên Cloud! Đang mở hướng dẫn tạo bảng...`);
            setIsSqlModalOpen(true);
        }
    };

    // Toggle trạng thái Bật/Tắt một trang
    const handleToggleStatus = (path: string) => {
        // Trang Quản trị không được phép tắt
        if (path === '/quan-tri-he-thong') {
            showToast('⚠️ Trang Quản trị Hệ Thống luôn luôn phải hoạt động!');
            return;
        }

        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return { ...p, is_enabled: !p.is_enabled };
            }
            return p;
        }));
        setHasChanges(true);
    };

    // Toggle phân quyền vai trò
    const handleToggleRole = (path: string, role: UserRole) => {
        if (path === '/quan-tri-he-thong' && role !== 'ADMIN') {
            showToast('⚠️ Trang Quản trị Hệ Thống chỉ dành riêng cho Admin!');
            return;
        }

        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                const currentRoles = p.allowed_roles || [];
                const hasRole = currentRoles.includes(role);
                const nextRoles = hasRole
                    ? currentRoles.filter(r => r !== role)
                    : [...currentRoles, role];

                return { ...p, allowed_roles: nextRoles };
            }
            return p;
        }));
        setHasChanges(true);
    };

    // Bật / Tắt quyền truy cập theo Hạng tài khoản (Basic / VIP / Premium)
    const handleToggleTier = (path: string, tier: AccountTier) => {
        if (path === '/quan-tri-he-thong') return;
        setPageList(prev => prev.map(p => {
            if (p.path !== path) return p;
            const currentTiers: AccountTier[] = (p.allowed_tiers && p.allowed_tiers.length > 0)
                ? p.allowed_tiers
                : ['BASIC', 'VIP', 'PREMIUM'];
            const hasTier = currentTiers.includes(tier);
            const nextTiers = hasTier
                ? currentTiers.filter(t => t !== tier)
                : [...currentTiers, tier];
            // Nếu bỏ hết thì giữ nguyên hoặc nếu đủ cả 3 hạng thì đưa về undefined (tất cả hạng)
            if (nextTiers.length === 0) {
                showToast('⚠️ Mỗi trang cần ít nhất 1 hạng tài khoản được phép truy cập.');
                return p;
            }
            const normalizedTiers = nextTiers.length === 3 ? undefined : nextTiers;
            return { ...p, allowed_tiers: normalizedTiers };
        }));
        setHasChanges(true);
    };

    // Bật / Tắt quyền truy cập cho Tài khoản Trải nghiệm (Guest Trial)
    const handleToggleGuest = (path: string) => {
        if (isGuestPathRestricted(path)) return;
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return { ...p, allow_guest: !p.allow_guest };
            }
            return p;
        }));
        setHasChanges(true);
    };

    // Cấp quyền tất cả vai trò cho 1 trang
    const handleGrantAll = (path: string) => {
        if (path === '/quan-tri-he-thong') return;
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return { ...p, allowed_roles: ['ADMIN', 'QUAN_LY', 'TRUONG_CA', 'NHAN_VIEN'] };
            }
            return p;
        }));
        setHasChanges(true);
    };

    // Thu hồi chỉ để Quản lý & Admin
    const handleRestrictToManagers = (path: string) => {
        if (path === '/quan-tri-he-thong') return;
        setPageList(prev => prev.map(p => {
            if (p.path === path) {
                return { ...p, allowed_roles: ['ADMIN', 'QUAN_LY'] };
            }
            return p;
        }));
        setHasChanges(true);
    };

    // Di chuyển thứ tự 1 trang lên hoặc xuống trực tiếp trên bảng
    const handleMovePage = (path: string, direction: 'UP' | 'DOWN') => {
        const sorted = [...pageList].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
        const currentIndex = sorted.findIndex(p => p.path === path);
        if (currentIndex === -1) return;

        const targetIndex = direction === 'UP' ? currentIndex - 1 : currentIndex + 1;
        if (targetIndex < 0 || targetIndex >= sorted.length) return;

        // Tráo đổi vị trí
        const temp = sorted[currentIndex];
        sorted[currentIndex] = sorted[targetIndex];
        sorted[targetIndex] = temp;

        // Chuẩn hóa order_index 1..N
        const updated = sorted.map((item, idx) => ({
            ...item,
            order_index: idx + 1
        }));

        setPageList(updated);
        setHasChanges(true);
        showToast('↕️ Đã đổi thứ tự trang! Nhấn "Lưu lên Cloud" để lưu.');
    };

    // Thêm trang mới
    const handleAddPage = (newPage: SystemPagePermission) => {
        setPageList(prev => [...prev, newPage]);
        setHasChanges(true);
        showToast(`✅ Đã thêm trang "${newPage.page_name}"! Nhấn "Lưu lên Cloud" để lưu.`);
    };

    // Nhận danh sách trang đã sắp xếp từ modal
    const handleReorderPages = (reorderedPages: SystemPagePermission[]) => {
        setPageList(reorderedPages);
        setHasChanges(true);
        showToast('↕️ Đã cập nhật thứ tự các trang! Nhấn "Lưu lên Cloud" để lưu.');
    };

    // Lưu cấu hình
    const handleSave = async () => {
        setIsSaving(true);
        const res = await updatePermissions(pageList);
        setIsSaving(false);

        if (res.success) {
            setHasChanges(false);
            if (res.fromSupabase) {
                showToast('☁️ Đã lưu cấu hình lên Cloud thành công! Áp dụng ngay cho mọi thiết bị.');
            } else if (res.error && res.error.includes('badge')) {
                showToast('⚠️ Đã lưu cấu hình an toàn trên máy này. Dữ liệu chưa có cột Badge, hãy chạy 4 dòng SQL để đồng bộ Cloud!');
            } else {
                showToast(`⚠️ Đã lưu cấu hình tạm vào máy này (${res.error ? `Lỗi Cloud: ${res.error}` : 'Chưa kết nối Cloud'}). Bấm "Mã SQL" để kiểm tra.`);
            }
        } else {
            showToast('⚠️ Lỗi khi lưu cấu hình: ' + (res.error || 'Vui lòng thử lại!'));
        }
    };

    // Khôi phục mặc định
    const handleReset = async () => {
        if (window.confirm('Bạn có chắc chắn muốn khôi phục ma trận phân quyền về trạng thái mặc định ban đầu của hệ thống?')) {
            setIsSaving(true);
            await resetToDefault();
            setIsSaving(false);
            setHasChanges(false);
            showToast('🔄 Đã khôi phục ma trận phân quyền về mặc định!');
        }
    };

    // Copy SQL
    const handleCopySql = () => {
        navigator.clipboard.writeText(getActiveSql());
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    // Danh sách ST có thể lọc (ưu tiên danh sách từ DB, kèm mã ST nếu có)
    const storeFilterOptions = useMemo(() => {
        const seen = new Set<string>();
        const opts: Array<{ value: string; label: string }> = [];

        stores.forEach(s => {
            const key = s.name || s.code;
            if (!key || seen.has(key)) return;
            seen.add(key);
            const shortName = getShortStoreName(s.name || s.code);
            const codePrefix = s.code && !shortName.includes(s.code) ? `${s.code} - ` : '';
            opts.push({
                value: s.name || s.code,
                label: `${codePrefix}${shortName}`
            });
        });

        return opts;
    }, [stores]);

    // Số lượng trang tương ứng từng bộ lọc phân quyền để dễ tra cứu
    const filterCounts = useMemo(() => {
        let adminOnly = 0;
        let quanLy = 0;
        let truongCa = 0;
        let nhanVien = 0;
        let guest = 0;
        let tierRestricted = 0;
        let tierOpenAll = 0;
        let tierBasic = 0;
        let tierVip = 0;
        let tierPremium = 0;
        let storeRestricted = 0;
        let storeOpenAll = 0;
        let enabled = 0;
        let disabled = 0;

        pageList.forEach(item => {
            const isAdminPage = item.path === '/quan-tri-he-thong';
            const roles = item.allowed_roles || [];
            if (isAdminPage || roles.length === 0 || (roles.length === 1 && roles[0] === 'ADMIN')) adminOnly++;
            if (!isAdminPage && roles.includes('QUAN_LY')) quanLy++;
            if (!isAdminPage && roles.includes('TRUONG_CA')) truongCa++;
            if (!isAdminPage && roles.includes('NHAN_VIEN')) nhanVien++;
            if (!isAdminPage && !isGuestPathRestricted(item.path) && item.allow_guest) guest++;

            const isAllTiers = !item.allowed_tiers || item.allowed_tiers.length === 0 || item.allowed_tiers.length === 3;
            if (!isAdminPage) {
                if (isAllTiers) tierOpenAll++;
                else tierRestricted++;
                if (isAllTiers || item.allowed_tiers!.includes('BASIC')) tierBasic++;
                if (isAllTiers || item.allowed_tiers!.includes('VIP')) tierVip++;
                if (isAllTiers || item.allowed_tiers!.includes('PREMIUM')) tierPremium++;

                const isAllStores = !item.allowed_stores || item.allowed_stores.length === 0 || item.allowed_stores.includes('ALL');
                if (isAllStores) storeOpenAll++;
                else storeRestricted++;
            }

            if (item.is_enabled) enabled++;
            else disabled++;
        });

        return {
            adminOnly, quanLy, truongCa, nhanVien, guest,
            tierRestricted, tierOpenAll, tierBasic, tierVip, tierPremium,
            storeRestricted, storeOpenAll,
            enabled, disabled
        };
    }, [pageList]);

    const hasActiveFilters = searchQuery !== '' ||
        selectedGroup !== 'ALL' ||
        selectedRoleFilter !== 'ALL' ||
        selectedTierFilter !== 'ALL' ||
        selectedStoreFilter !== 'ALL' ||
        selectedStatusFilter !== 'ALL';

    const handleResetAllFilters = () => {
        setSearchQuery('');
        setSelectedGroup('ALL');
        setSelectedRoleFilter('ALL');
        setSelectedTierFilter('ALL');
        setSelectedStoreFilter('ALL');
        setSelectedStatusFilter('ALL');
    };

    // Lọc danh sách hiển thị
    const filteredList = useMemo(() => {
        return pageList.filter(item => {
            const isAdminPage = item.path === '/quan-tri-he-thong';
            const roles = item.allowed_roles || [];

            const matchesQuery = searchQuery === '' ||
                item.page_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.group_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (item.badge_text && item.badge_text.toLowerCase().includes(searchQuery.toLowerCase()));

            const matchesGroup = selectedGroup === 'ALL' || item.group_title === selectedGroup;

            const matchesRole = (() => {
                if (selectedRoleFilter === 'ALL') return true;
                if (selectedRoleFilter === 'ADMIN_ONLY') {
                    return isAdminPage || roles.length === 0 || (roles.length === 1 && roles[0] === 'ADMIN');
                }
                if (selectedRoleFilter === 'GUEST') {
                    return !isAdminPage && !isGuestPathRestricted(item.path) && Boolean(item.allow_guest);
                }
                return !isAdminPage && roles.includes(selectedRoleFilter);
            })();

            const matchesTier = (() => {
                if (selectedTierFilter === 'ALL') return true;
                if (isAdminPage) return false;
                const isAllTiers = !item.allowed_tiers || item.allowed_tiers.length === 0 || item.allowed_tiers.length === 3;
                if (selectedTierFilter === 'RESTRICTED') return !isAllTiers;
                if (selectedTierFilter === 'OPEN_ALL') return isAllTiers;
                return isAllTiers || item.allowed_tiers!.includes(selectedTierFilter);
            })();

            const matchesStore = (() => {
                if (selectedStoreFilter === 'ALL') return true;
                if (isAdminPage) return false;
                const isAllStores = !item.allowed_stores || item.allowed_stores.length === 0 || item.allowed_stores.includes('ALL');
                if (selectedStoreFilter === 'RESTRICTED') return !isAllStores;
                if (selectedStoreFilter === 'OPEN_ALL') return isAllStores;
                if (isAllStores) return false;
                return item.allowed_stores!.some(allowed => isStoreMatch(allowed, selectedStoreFilter, stores));
            })();

            const matchesStatus = (() => {
                if (selectedStatusFilter === 'ALL') return true;
                return selectedStatusFilter === 'ENABLED' ? item.is_enabled : !item.is_enabled;
            })();

            return matchesQuery && matchesGroup && matchesRole && matchesTier && matchesStore && matchesStatus;
        });
    }, [pageList, searchQuery, selectedGroup, selectedRoleFilter, selectedTierFilter, selectedStoreFilter, selectedStatusFilter, stores]);

    // Danh sách các nhóm menu
    const groups = useMemo(() => {
        const set = new Set<string>();
        pageList.forEach(p => set.add(p.group_title));
        return Array.from(set);
    }, [pageList]);

    // Thống kê
    const activeCount = pageList.filter(p => p.is_enabled).length;
    const disabledCount = pageList.length - activeCount;

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1360px] mx-auto w-full min-w-0">
            {toastMessage && (
                <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-3 duration-200 max-w-[calc(100vw-2.5rem)]">
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* Header & Thanh tác vụ điều hành */}
            <header className="space-y-3 border-b border-slate-200 pb-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs shrink-0">
                            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                                    Quản Trị Hệ Thống &amp; Phân Quyền
                                </h1>
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold tracking-wider uppercase shrink-0">
                                    Admin Only
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Bật/ẩn phân hệ, phân quyền vai trò, ST, hạng tài khoản và cấu hình sidebar.
                            </p>
                        </div>
                    </div>

                    {/* Nhóm CTA chính */}
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {hasChanges && (
                            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Chưa lưu</span>
                            </span>
                        )}

                        <button
                            type="button"
                            onClick={() => setIsApprovalModalOpen(true)}
                            className="px-3 py-2 bg-white hover:bg-indigo-50 border border-slate-300 hover:border-indigo-300 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                            title="Xét duyệt các yêu cầu đăng ký tài khoản & khai báo ST mới"
                        >
                            <UserCheck className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                            <span>Xét Duyệt TK &amp; ST</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsAddPageModalOpen(true)}
                            className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                            title="Đăng ký thêm trang hoặc phân hệ mới vào hệ thống"
                        >
                            <Plus className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                            <span>Thêm Trang</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={isSaving}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50 ${hasChanges
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                }`}
                        >
                            {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />}
                            <span>{isSaving ? 'Đang lưu...' : 'Lưu lên Cloud'}</span>
                        </button>
                    </div>
                </div>

                {/* Thanh công cụ phụ trợ gọn */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    <button
                        type="button"
                        onClick={handleCheckCloud}
                        disabled={isCheckingCloud}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                        title="Kiểm tra trạng thái kết nối tới bảng trên Cloud"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isCheckingCloud ? 'animate-spin' : ''}`} aria-hidden="true" />
                        <span>{isCheckingCloud ? 'Đang kiểm tra...' : 'Kiểm tra Cloud'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => navigate('/quan-ly-tai-khoan')}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Quản lý danh sách tài khoản người dùng & Đặt lại mật khẩu"
                    >
                        <Users className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                        <span>Quản Lý Tài Khoản</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            setReorderModalTab('GROUPS');
                            setIsReorderModalOpen(true);
                        }}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Sắp xếp lại thứ tự hiển thị các nhóm chức năng và các trang trên Sidebar"
                    >
                        <MoveVertical className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Sắp Xếp Sidebar</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsThemeModalOpen(true)}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Đổi chủ đề Giáng Sinh, Tết Âm Lịch và quản trị giao diện toàn hệ thống"
                    >
                        <Palette className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                        <span>Chủ Đề &amp; Giao Diện</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsSqlModalOpen(true)}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer"
                        title="Xem mã SQL để tạo bảng lưu trữ trên Cloud"
                    >
                        <Code className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Mã SQL</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleReset}
                        disabled={isSaving}
                        className="px-2.5 py-1.5 bg-slate-100/80 hover:bg-rose-50 text-slate-600 hover:text-rose-700 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                        title="Khôi phục ma trận về mặc định ban đầu"
                    >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Khôi phục mặc định</span>
                    </button>
                </div>
            </header>

            {/* Dải Trạng Thái Hợp Nhất: Cloud Sync + Route Audit + Thống Kê Nhanh */}
            <section className="bg-white border border-slate-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs space-y-2.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                    {/* Cloud & Route Audit */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                        {isSyncedWithSupabase ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                                <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                <span>Cloud Realtime</span>
                            </span>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setIsSqlModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-semibold cursor-pointer transition"
                                title="Bảng system_page_permissions chưa tạo trên Cloud. Nhấn để lấy mã SQL."
                            >
                                <Database className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                                <span>Local Cache (Chưa có bảng Cloud · Lấy SQL)</span>
                            </button>
                        )}

                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold ${routeAudit.isFullyAudited
                            ? 'bg-slate-50 text-slate-700 border-slate-200'
                            : 'bg-amber-50 text-amber-900 border-amber-300'
                            }`}>
                            {routeAudit.isFullyAudited ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                            ) : (
                                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                            )}
                            <span className="tabular-nums">
                                Toàn vẹn URL: <b>{routeAudit.managedRoutesCount}/{routeAudit.totalAppRoutes}</b> ({routeAudit.coveragePercent}%)
                            </span>
                        </span>

                        {!routeAudit.isFullyAudited && (
                            <button
                                type="button"
                                onClick={handleSyncMissingRoutes}
                                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                            >
                                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Đồng bộ {routeAudit.unmanagedRoutes.length} trang thiếu</span>
                            </button>
                        )}
                    </div>

                    {/* Chỉ số tóm tắt dạng inline gọn */}
                    <div className="flex items-center gap-3 text-xs tabular-nums text-slate-600 shrink-0">
                        <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>Tổng: <b className="text-slate-900">{pageList.length}</b></span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Hiển thị: <b>{activeCount}</b></span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">•</span>
                        <span className="inline-flex items-center gap-1 text-amber-700">
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tạm ẩn: <b>{disabledCount}</b></span>
                        </span>
                    </div>
                </div>

                {/* Danh sách trang thiếu nếu chưa đồng bộ 100% */}
                {!routeAudit.isFullyAudited && (
                    <div className="pt-2 border-t border-amber-200 flex items-center gap-1.5 flex-wrap text-xs">
                        <span className="font-bold text-[11px] text-amber-900 shrink-0">Trang thiếu:</span>
                        {routeAudit.unmanagedRoutes.map(missing => (
                            <span
                                key={missing.path}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-[11px]"
                            >
                                <span>{missing.page_name}</span>
                                <code className="text-[10px] text-amber-700 font-mono font-normal">({missing.path})</code>
                            </span>
                        ))}
                    </div>
                )}

                {/* Cảnh báo thiếu cột Badge Sidebar trên Cloud */}
                {isSyncedWithSupabase && !hasBadgeColumnsOnCloud && (
                    <div className="pt-2 border-t border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
                        <div className="flex items-center gap-2">
                            <Tag className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                            <span>
                                <b>Cột Badge Sidebar chưa kích hoạt trên Cloud.</b> Chạy 4 dòng <code className="font-mono bg-amber-100 px-1 rounded">ALTER TABLE</code> trong SQL Editor để đồng bộ đa thiết bị.
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText(BADGE_MIGRATION_SQL);
                                    showToast('Đã sao chép 4 dòng SQL tạo cột Badge! Dán vào SQL Editor và nhấn RUN.');
                                }}
                                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer"
                            >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy SQL Badge</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setSqlTab('BADGE');
                                    setIsSqlModalOpen(true);
                                }}
                                className="px-2.5 py-1 bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 rounded-lg text-[11px] font-semibold transition inline-flex items-center gap-1 cursor-pointer"
                            >
                                <Code className="w-3 h-3" aria-hidden="true" />
                                <span>Hướng dẫn</span>
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {/* Thanh Tìm kiếm, Lọc phân quyền & Lọc nhóm */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
                {/* Dòng 1: Ô tìm kiếm + 4 bộ lọc phân quyền (Vai trò/Bộ phận, Hạng user, ST, Trạng thái) */}
                <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                    <div className="relative w-full lg:w-64 shrink-0">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" aria-hidden="true" />
                        <input
                            type="text"
                            placeholder="Tìm tên trang, nhóm hoặc URL..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-8 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                                aria-label="Xóa từ khóa tìm kiếm"
                            >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1 min-w-0">
                        {/* Lọc theo Vai trò / Bộ phận */}
                        <select
                            value={selectedRoleFilter}
                            onChange={(e) => setSelectedRoleFilter(e.target.value as typeof selectedRoleFilter)}
                            aria-label="Lọc theo vai trò hoặc bộ phận"
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition ${selectedRoleFilter !== 'ALL'
                                ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                                : 'bg-slate-50 border-slate-300 text-slate-700'
                                }`}
                        >
                            <option value="ALL">Vai trò / Bộ phận: Tất cả</option>
                            <option value="ADMIN_ONLY">Chỉ Admin ({filterCounts.adminOnly})</option>
                            <option value="QUAN_LY">Quản lý - QL ({filterCounts.quanLy})</option>
                            <option value="TRUONG_CA">Trưởng ca - TC ({filterCounts.truongCa})</option>
                            <option value="NHAN_VIEN">Nhân viên - NV ({filterCounts.nhanVien})</option>
                            <option value="GUEST">Guest trải nghiệm ({filterCounts.guest})</option>
                        </select>

                        {/* Lọc theo Hạng user */}
                        <select
                            value={selectedTierFilter}
                            onChange={(e) => setSelectedTierFilter(e.target.value as typeof selectedTierFilter)}
                            aria-label="Lọc theo hạng tài khoản"
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition ${selectedTierFilter !== 'ALL'
                                ? 'bg-purple-50 border-purple-300 text-purple-800'
                                : 'bg-slate-50 border-slate-300 text-slate-700'
                                }`}
                        >
                            <option value="ALL">Hạng user: Tất cả</option>
                            <option value="RESTRICTED">Đang giới hạn hạng ({filterCounts.tierRestricted})</option>
                            <option value="OPEN_ALL">Mở tất cả hạng ({filterCounts.tierOpenAll})</option>
                            <option value="BASIC">Cho phép Basic ({filterCounts.tierBasic})</option>
                            <option value="VIP">Cho phép VIP ({filterCounts.tierVip})</option>
                            <option value="PREMIUM">Cho phép Premium ({filterCounts.tierPremium})</option>
                        </select>

                        {/* Lọc theo ST */}
                        <select
                            value={selectedStoreFilter}
                            onChange={(e) => setSelectedStoreFilter(e.target.value)}
                            aria-label="Lọc theo siêu thị"
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition ${selectedStoreFilter !== 'ALL'
                                ? 'bg-violet-50 border-violet-300 text-violet-800'
                                : 'bg-slate-50 border-slate-300 text-slate-700'
                                }`}
                        >
                            <option value="ALL">ST: Tất cả</option>
                            <option value="RESTRICTED">Đang giới hạn ST ({filterCounts.storeRestricted})</option>
                            <option value="OPEN_ALL">Mở toàn bộ ST ({filterCounts.storeOpenAll})</option>
                            {storeFilterOptions.length > 0 && (
                                <optgroup label="Trang đang giới hạn riêng ST">
                                    {storeFilterOptions.map(opt => (
                                        <option key={opt.value} value={opt.value}>
                                            ST: {opt.label}
                                        </option>
                                    ))}
                                </optgroup>
                            )}
                        </select>

                        {/* Lọc theo Trạng thái hiển thị */}
                        <select
                            value={selectedStatusFilter}
                            onChange={(e) => setSelectedStatusFilter(e.target.value as typeof selectedStatusFilter)}
                            aria-label="Lọc theo trạng thái hiển thị"
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-semibold border outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer transition ${selectedStatusFilter !== 'ALL'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-slate-50 border-slate-300 text-slate-700'
                                }`}
                        >
                            <option value="ALL">Trạng thái: Tất cả</option>
                            <option value="ENABLED">Đang hiển thị ({filterCounts.enabled})</option>
                            <option value="DISABLED">Đang tạm ẩn ({filterCounts.disabled})</option>
                        </select>
                    </div>
                </div>

                {/* Dòng 2: Lọc nhóm chức năng */}
                <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
                    <button
                        type="button"
                        onClick={() => setSelectedGroup('ALL')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${selectedGroup === 'ALL'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                    >
                        Tất cả ({pageList.length})
                    </button>
                    {groups.map(grp => (
                        <button
                            key={grp}
                            type="button"
                            onClick={() => setSelectedGroup(grp)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${selectedGroup === grp
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                        >
                            {grp}
                        </button>
                    ))}

                    <button
                        type="button"
                        onClick={() => {
                            setReorderModalTab('GROUPS');
                            setIsReorderModalOpen(true);
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white hover:bg-indigo-50 border border-dashed border-indigo-300 text-indigo-700 transition cursor-pointer inline-flex items-center gap-1"
                        title="Sắp xếp lại thứ tự các nhóm chức năng"
                    >
                        <MoveVertical className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Sắp xếp nhóm</span>
                    </button>
                </div>

                {/* Dòng 3: Tóm tắt kết quả khi đang lọc */}
                {hasActiveFilters && (
                    <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-100 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-600">
                            <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
                            <span>
                                Đang hiển thị <b className="text-slate-900 tabular-nums">{filteredList.length}</b> / <span className="tabular-nums">{pageList.length}</span> trang
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleResetAllFilters}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold text-[11px] transition cursor-pointer"
                        >
                            <X className="w-3 h-3" aria-hidden="true" />
                            <span>Xóa bộ lọc</span>
                        </button>
                    </div>
                )}
            </div>

            {/* Trạng thái rỗng khi không có kết quả */}
            {filteredList.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
                    <Search className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
                    <div className="text-sm font-bold text-slate-700">
                        Không tìm thấy phân hệ / trang nào phù hợp
                    </div>
                    <p className="text-xs text-slate-500">
                        Thử thay đổi từ khóa tìm kiếm hoặc các tiêu chí lọc phân quyền (vai trò, hạng user, ST, nhóm).
                    </p>
                    <button
                        type="button"
                        onClick={handleResetAllFilters}
                        className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                        Xóa tất cả bộ lọc
                    </button>
                </div>
            ) : (
                <>
                    {/* BẢNG MA TRẬN PHÂN QUYỀN DESKTOP (XL+: Fit 100% chiều ngang, KHÔNG trượt ngang) */}
                    <div className="hidden xl:block bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                        <table className="w-full table-fixed text-xs text-left">
                            <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-black tracking-wider border-b border-slate-200">
                                <tr>
                                    <th className="py-2.5 px-2 w-[54px] text-center">#</th>
                                    <th className="py-2.5 px-3">PHÂN HỆ / TRANG &amp; NHÓM</th>
                                    <th className="py-2.5 px-1 w-[46px] text-center bg-indigo-50/70 text-indigo-900 border-l border-indigo-100" title="Quyền Quản lý">
                                        <span className="inline-flex flex-col items-center gap-0.5">
                                            <Crown className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                                            <span>QL</span>
                                        </span>
                                    </th>
                                    <th className="py-2.5 px-1 w-[46px] text-center bg-blue-50/70 text-blue-900 border-l border-blue-100" title="Quyền Trưởng ca">
                                        <span className="inline-flex flex-col items-center gap-0.5">
                                            <Star className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                            <span>TC</span>
                                        </span>
                                    </th>
                                    <th className="py-2.5 px-1 w-[46px] text-center bg-slate-50 text-slate-800 border-l border-slate-200" title="Quyền Nhân viên">
                                        <span className="inline-flex flex-col items-center gap-0.5">
                                            <User className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                                            <span>NV</span>
                                        </span>
                                    </th>
                                    <th className="py-2.5 px-1 w-[52px] text-center bg-amber-50/70 text-amber-900 border-l border-amber-100" title="Tài khoản trải nghiệm (Guest)">
                                        <span className="inline-flex flex-col items-center gap-0.5">
                                            <Gift className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                                            <span>Guest</span>
                                        </span>
                                    </th>
                                    <th className="py-2.5 px-2.5 w-[166px] text-center bg-violet-50/50 text-violet-900 border-l border-violet-100">
                                        PHẠM VI ST &amp; HẠNG
                                    </th>
                                    <th className="py-2.5 px-2.5 w-[156px] text-center bg-emerald-50/50 text-emerald-900 border-l border-emerald-100">
                                        BADGE &amp; EXCEL
                                    </th>
                                    <th className="py-2.5 px-2 w-[96px] text-center border-l border-slate-200">
                                        TÁC VỤ
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                                {filteredList.map((item, idx) => {
                                    const isAdminPage = item.path === '/quan-tri-he-thong';
                                    const hasQuanLy = item.allowed_roles.includes('QUAN_LY');
                                    const hasTruongCa = item.allowed_roles.includes('TRUONG_CA');
                                    const hasNhanVien = item.allowed_roles.includes('NHAN_VIEN');
                                    const isAllStores = !item.allowed_stores || item.allowed_stores.length === 0 || item.allowed_stores.includes('ALL');
                                    const storeCount = item.allowed_stores?.length || 0;
                                    const isBadgeEnabled = item.badge_enabled !== false;
                                    const badgeIcon = item.badge_icon?.trim() || '';
                                    const badgeText = item.badge_text?.trim() || '';
                                    const hasBadgeContent = Boolean(badgeIcon || badgeText);
                                    const fullBadgeStr = [badgeIcon, badgeText].filter(Boolean).join(' ');
                                    const isExcelAllowed = Boolean(item.allow_excel_export);
                                    const excelRoles = item.allowed_excel_roles || ['ADMIN'];

                                    return (
                                        <tr
                                            key={item.page_key || idx}
                                            className={`hover:bg-indigo-50/25 transition ${!item.is_enabled ? 'bg-amber-50/40 opacity-80' : ''}`}
                                        >
                                            {/* Số thứ tự & Di chuyển */}
                                            <td className="py-2.5 px-1.5 text-center align-middle">
                                                <div className="flex items-center justify-center gap-0.5">
                                                    <span className="font-mono font-bold text-xs text-slate-500 w-5 text-right tabular-nums">
                                                        {item.order_index ?? idx + 1}
                                                    </span>
                                                    <div className="flex flex-col">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMovePage(item.path, 'UP')}
                                                            disabled={idx === 0}
                                                            title="Di chuyển lên trên 1 bậc"
                                                            aria-label="Di chuyển lên trên"
                                                            className="p-0.5 rounded hover:bg-indigo-100 text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:pointer-events-none cursor-pointer transition"
                                                        >
                                                            <ChevronUp className="w-3 h-3" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleMovePage(item.path, 'DOWN')}
                                                            disabled={idx === filteredList.length - 1}
                                                            title="Di chuyển xuống dưới 1 bậc"
                                                            aria-label="Di chuyển xuống dưới"
                                                            className="p-0.5 rounded hover:bg-indigo-100 text-slate-400 hover:text-indigo-600 disabled:opacity-20 disabled:pointer-events-none cursor-pointer transition"
                                                        >
                                                            <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Tên trang, URL, Nhóm & Trạng thái */}
                                            <td className="py-2.5 px-3 align-middle min-w-0">
                                                <div className="flex items-start justify-between gap-2 min-w-0">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5 flex-wrap">
                                                            <span className="truncate">{item.page_name}</span>
                                                            {isAdminPage && (
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-black shrink-0">
                                                                    Admin
                                                                </span>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedPageForEdit(item);
                                                                    setIsEditModalOpen(true);
                                                                }}
                                                                className="p-0.5 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer shrink-0"
                                                                title="Đổi tên hoặc mô tả phân hệ / trang này"
                                                                aria-label={`Đổi tên ${item.page_name}`}
                                                            >
                                                                <Edit3 className="w-3 h-3" aria-hidden="true" />
                                                            </button>
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                            <code className="font-mono text-[10px] text-indigo-600 truncate max-w-[200px]">
                                                                {item.path}
                                                            </code>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedPageForGroup(item);
                                                                    setIsGroupModalOpen(true);
                                                                }}
                                                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-slate-200 transition cursor-pointer"
                                                                title="Nhấn để đổi nhóm chức năng"
                                                            >
                                                                <Layers className="w-2.5 h-2.5 text-slate-400 shrink-0" aria-hidden="true" />
                                                                <span className="truncate max-w-[120px]">{item.group_title}</span>
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {/* Trạng thái Bật / Tạm ẩn */}
                                                    <div className="shrink-0 pt-0.5">
                                                        {isAdminPage ? (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                                                <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                                                <span>Luôn bật</span>
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleStatus(item.path)}
                                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1 ${item.is_enabled
                                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100'
                                                                    : 'bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100'
                                                                    }`}
                                                            >
                                                                <span className={`w-1.5 h-1.5 rounded-full ${item.is_enabled ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                                                                <span>{item.is_enabled ? 'Hiển thị' : 'Tạm ẩn'}</span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Quyền Quản Lý */}
                                            <td className="py-2.5 px-1 text-center align-middle bg-indigo-50/25 border-l border-indigo-100">
                                                {isAdminPage ? (
                                                    <span className="text-slate-300 font-bold">—</span>
                                                ) : (
                                                    <input
                                                        type="checkbox"
                                                        checked={hasQuanLy}
                                                        onChange={() => handleToggleRole(item.path, 'QUAN_LY')}
                                                        aria-label={`Quyền Quản lý cho ${item.page_name}`}
                                                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                                                    />
                                                )}
                                            </td>

                                            {/* Quyền Trưởng Ca */}
                                            <td className="py-2.5 px-1 text-center align-middle bg-blue-50/25 border-l border-blue-100">
                                                {isAdminPage ? (
                                                    <span className="text-slate-300 font-bold">—</span>
                                                ) : (
                                                    <input
                                                        type="checkbox"
                                                        checked={hasTruongCa}
                                                        onChange={() => handleToggleRole(item.path, 'TRUONG_CA')}
                                                        aria-label={`Quyền Trưởng ca cho ${item.page_name}`}
                                                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                                                    />
                                                )}
                                            </td>

                                            {/* Quyền Nhân Viên */}
                                            <td className="py-2.5 px-1 text-center align-middle bg-slate-50/50 border-l border-slate-200">
                                                {isAdminPage ? (
                                                    <span className="text-slate-300 font-bold">—</span>
                                                ) : (
                                                    <input
                                                        type="checkbox"
                                                        checked={hasNhanVien}
                                                        onChange={() => handleToggleRole(item.path, 'NHAN_VIEN')}
                                                        aria-label={`Quyền Nhân viên cho ${item.page_name}`}
                                                        className="w-4 h-4 text-slate-700 rounded border-slate-300 focus:ring-slate-500 cursor-pointer"
                                                    />
                                                )}
                                            </td>

                                            {/* Quyền Guest */}
                                            <td className="py-2.5 px-1 text-center align-middle bg-amber-50/20 border-l border-amber-100">
                                                {isGuestPathRestricted(item.path) || isAdminPage ? (
                                                    <span className="text-slate-300 font-bold" title="Trang quản trị & cấu hình: Luôn khóa với tài khoản trải nghiệm">—</span>
                                                ) : (
                                                    <input
                                                        type="checkbox"
                                                        checked={Boolean(item.allow_guest)}
                                                        onChange={() => handleToggleGuest(item.path)}
                                                        aria-label={`Quyền Trải nghiệm cho ${item.page_name}`}
                                                        title={item.allow_guest ? 'Đang mở cho tài khoản trải nghiệm' : 'Đang khóa cho tài khoản trải nghiệm'}
                                                        className="w-4 h-4 text-amber-600 rounded border-slate-300 focus:ring-amber-500 cursor-pointer"
                                                    />
                                                )}
                                            </td>

                                            {/* Phạm vi ST & Hạng tài khoản */}
                                            <td className="py-2.5 px-2 text-center align-middle bg-violet-50/15 border-l border-violet-100">
                                                {isAdminPage ? (
                                                    <span className="text-slate-300 font-bold">—</span>
                                                ) : (
                                                    <div className="flex flex-col items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedPageForStores(item);
                                                                setIsStoreModalOpen(true);
                                                            }}
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1 ${isAllStores
                                                                ? 'bg-slate-100 hover:bg-violet-100 text-slate-700 hover:text-violet-800 border border-slate-200'
                                                                : 'bg-violet-600 hover:bg-violet-700 text-white'
                                                                }`}
                                                            title={isAllStores ? 'Đang mở cho tất cả ST (Nhấn để giới hạn)' : `Chỉ định ${storeCount} ST: ${item.allowed_stores?.join(', ')}`}
                                                        >
                                                            <Building2 className="w-2.5 h-2.5" aria-hidden="true" />
                                                            <span>{isAllStores ? 'Tất cả ST' : `${storeCount} ST`}</span>
                                                        </button>
                                                        <div className="inline-flex items-center gap-0.5">
                                                            {(['BASIC', 'VIP', 'PREMIUM'] as AccountTier[]).map(tier => {
                                                                const isAllTiers = !item.allowed_tiers || item.allowed_tiers.length === 0;
                                                                const active = isAllTiers || item.allowed_tiers!.includes(tier);
                                                                const label = tier === 'BASIC' ? 'Basic' : tier === 'VIP' ? 'VIP' : 'Pro';
                                                                const fullLabel = tier === 'BASIC' ? 'Basic' : tier === 'VIP' ? 'VIP' : 'Premium';
                                                                return (
                                                                    <button
                                                                        key={tier}
                                                                        type="button"
                                                                        onClick={() => handleToggleTier(item.path, tier)}
                                                                        className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border transition cursor-pointer ${active
                                                                            ? tier === 'PREMIUM'
                                                                                ? 'bg-purple-600 text-white border-purple-600'
                                                                                : tier === 'VIP'
                                                                                    ? 'bg-amber-500 text-white border-amber-500'
                                                                                    : 'bg-slate-700 text-white border-slate-700'
                                                                            : 'bg-white text-slate-400 border-slate-200 hover:border-slate-300'
                                                                            }`}
                                                                        title={active ? `Đang mở hạng ${fullLabel} (Nhấn để tắt)` : `Đang khóa hạng ${fullLabel} (Nhấn để bật)`}
                                                                    >
                                                                        {label}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </td>

                                            {/* Badge Sidebar & Xuất Excel */}
                                            <td className="py-2.5 px-2 text-center align-middle bg-emerald-50/15 border-l border-emerald-100">
                                                <div className="flex flex-col items-center gap-1.5">
                                                    {/* Badge Sidebar */}
                                                    {!hasBadgeContent ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedPageForBadge(item);
                                                                setIsBadgeModalOpen(true);
                                                            }}
                                                            className="px-2 py-0.5 rounded text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 border border-dashed border-indigo-300 transition cursor-pointer"
                                                        >
                                                            + Thêm badge
                                                        </button>
                                                    ) : (
                                                        <div className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSelectedPageForBadge(item);
                                                                    setIsBadgeModalOpen(true);
                                                                }}
                                                                className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer truncate max-w-[104px] ${!isBadgeEnabled
                                                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
                                                                    : getBadgeStyles(item.badge_color, false)
                                                                    }`}
                                                                title={isBadgeEnabled ? `Badge: ${fullBadgeStr} (Nhấn để sửa)` : 'Badge đang ẩn (Nhấn để sửa)'}
                                                            >
                                                                {fullBadgeStr}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleBadgeEnabled(item.path)}
                                                                className="p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                                                                title={isBadgeEnabled ? 'Tạm ẩn badge trên sidebar' : 'Bật lại badge'}
                                                                aria-label={isBadgeEnabled ? 'Tạm ẩn badge' : 'Bật lại badge'}
                                                            >
                                                                {isBadgeEnabled ? <Eye className="w-3 h-3 text-emerald-600" aria-hidden="true" /> : <EyeOff className="w-3 h-3" aria-hidden="true" />}
                                                            </button>
                                                        </div>
                                                    )}

                                                    {/* Xuất Excel */}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedPageForExcel(item);
                                                            setIsExcelModalOpen(true);
                                                        }}
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1 ${isExcelAllowed
                                                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                                            : 'bg-slate-100 hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 border border-slate-200'
                                                            }`}
                                                        title={isExcelAllowed ? `Xuất Excel: ${excelRoles.join(', ')}` : 'Xuất Excel đang khóa'}
                                                    >
                                                        {isExcelAllowed ? (
                                                            <>
                                                                <FileSpreadsheet className="w-2.5 h-2.5" aria-hidden="true" />
                                                                <span>{excelRoles.length > 1 ? `Excel (${excelRoles.length})` : 'Excel Admin'}</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                                                <span>Khóa Excel</span>
                                                            </>
                                                        )}
                                                    </button>
                                                </div>
                                            </td>

                                            {/* Tác vụ nhanh */}
                                            <td className="py-2.5 px-1.5 text-center align-middle border-l border-slate-200">
                                                {isAdminPage ? (
                                                    <span className="text-[10px] text-slate-400 font-semibold italic">
                                                        Mặc định
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-col gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => handleGrantAll(item.path)}
                                                            className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
                                                            title="Cấp quyền cho tất cả vai trò"
                                                        >
                                                            Cấp tất cả
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRestrictToManagers(item.path)}
                                                            className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 transition cursor-pointer"
                                                            title="Chỉ Quản lý & Admin"
                                                        >
                                                            Chỉ Quản lý
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* DANH SÁCH THẺ RESPONSIVE CHO MOBILE & TABLET (< XL, KHÔNG TRƯỢT NGANG) */}
                    <div className="xl:hidden grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredList.map((item, idx) => {
                            const isAdminPage = item.path === '/quan-tri-he-thong';
                            const hasQuanLy = item.allowed_roles.includes('QUAN_LY');
                            const hasTruongCa = item.allowed_roles.includes('TRUONG_CA');
                            const hasNhanVien = item.allowed_roles.includes('NHAN_VIEN');
                            const isAllStores = !item.allowed_stores || item.allowed_stores.length === 0 || item.allowed_stores.includes('ALL');
                            const storeCount = item.allowed_stores?.length || 0;
                            const isBadgeEnabled = item.badge_enabled !== false;
                            const badgeIcon = item.badge_icon?.trim() || '';
                            const badgeText = item.badge_text?.trim() || '';
                            const hasBadgeContent = Boolean(badgeIcon || badgeText);
                            const fullBadgeStr = [badgeIcon, badgeText].filter(Boolean).join(' ');
                            const isExcelAllowed = Boolean(item.allow_excel_export);
                            const excelRoles = item.allowed_excel_roles || ['ADMIN'];

                            return (
                                <article
                                    key={item.page_key || idx}
                                    className={`bg-white rounded-2xl border border-slate-200 p-3.5 shadow-2xs space-y-3 min-w-0 ${!item.is_enabled ? 'bg-amber-50/40 opacity-85' : ''}`}
                                >
                                    {/* Card Header: Thứ tự + Tên + Trạng thái */}
                                    <div className="flex items-start justify-between gap-2 min-w-0">
                                        <div className="flex items-start gap-2 min-w-0">
                                            <div className="flex flex-col items-center shrink-0 pt-0.5">
                                                <span className="font-mono font-bold text-xs text-slate-500 tabular-nums">
                                                    #{item.order_index ?? idx + 1}
                                                </span>
                                                <div className="flex items-center gap-0.5 mt-0.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMovePage(item.path, 'UP')}
                                                        disabled={idx === 0}
                                                        aria-label="Di chuyển lên"
                                                        className="p-0.5 rounded bg-slate-100 hover:bg-indigo-100 text-slate-500 disabled:opacity-25 cursor-pointer"
                                                    >
                                                        <ChevronUp className="w-3 h-3" aria-hidden="true" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMovePage(item.path, 'DOWN')}
                                                        disabled={idx === filteredList.length - 1}
                                                        aria-label="Di chuyển xuống"
                                                        className="p-0.5 rounded bg-slate-100 hover:bg-indigo-100 text-slate-500 disabled:opacity-25 cursor-pointer"
                                                    >
                                                        <ChevronDown className="w-3 h-3" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            </div>

                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <h3 className="font-extrabold text-slate-900 text-sm leading-snug">
                                                        {item.page_name}
                                                    </h3>
                                                    {isAdminPage && (
                                                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 font-black">
                                                            Admin
                                                        </span>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedPageForEdit(item);
                                                            setIsEditModalOpen(true);
                                                        }}
                                                        className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                                                        aria-label={`Đổi tên ${item.page_name}`}
                                                    >
                                                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                </div>
                                                <code className="font-mono text-[11px] text-indigo-600 break-all block mt-0.5">
                                                    {item.path}
                                                </code>
                                            </div>
                                        </div>

                                        <div className="shrink-0">
                                            {isAdminPage ? (
                                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1">
                                                    <Check className="w-3 h-3" aria-hidden="true" />
                                                    <span>Luôn bật</span>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleStatus(item.path)}
                                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer inline-flex items-center gap-1 ${item.is_enabled
                                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                                                        : 'bg-rose-50 text-rose-700 border border-rose-300'
                                                        }`}
                                                >
                                                    <span className={`w-1.5 h-1.5 rounded-full ${item.is_enabled ? 'bg-emerald-600' : 'bg-rose-600'}`} />
                                                    <span>{item.is_enabled ? 'Hiển thị' : 'Tạm ẩn'}</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Nhóm + Badge + Excel */}
                                    <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedPageForGroup(item);
                                                setIsGroupModalOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg font-semibold bg-slate-100 hover:bg-indigo-50 text-slate-700 border border-slate-200 cursor-pointer"
                                        >
                                            <Layers className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                            <span>{item.group_title}</span>
                                        </button>

                                        {!hasBadgeContent ? (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedPageForBadge(item);
                                                    setIsBadgeModalOpen(true);
                                                }}
                                                className="px-2 py-1 rounded-lg font-semibold text-indigo-600 border border-dashed border-indigo-300 cursor-pointer"
                                            >
                                                + Badge
                                            </button>
                                        ) : (
                                            <div className="inline-flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedPageForBadge(item);
                                                        setIsBadgeModalOpen(true);
                                                    }}
                                                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${!isBadgeEnabled
                                                        ? 'bg-slate-100 text-slate-400 border border-slate-200 line-through'
                                                        : getBadgeStyles(item.badge_color, false)
                                                        }`}
                                                >
                                                    {fullBadgeStr}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleBadgeEnabled(item.path)}
                                                    className="p-1 rounded-lg bg-slate-100 text-slate-500 cursor-pointer"
                                                    aria-label={isBadgeEnabled ? 'Tạm ẩn badge' : 'Bật lại badge'}
                                                >
                                                    {isBadgeEnabled ? <Eye className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                                                </button>
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedPageForExcel(item);
                                                setIsExcelModalOpen(true);
                                            }}
                                            className={`px-2 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${isExcelAllowed
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                                                }`}
                                        >
                                            {isExcelAllowed ? <FileSpreadsheet className="w-3 h-3" aria-hidden="true" /> : <Lock className="w-3 h-3" aria-hidden="true" />}
                                            <span>{isExcelAllowed ? (excelRoles.length > 1 ? `Excel (${excelRoles.length})` : 'Excel Admin') : 'Khóa Excel'}</span>
                                        </button>
                                    </div>

                                    {/* Quyền vai trò: 4 ô đều nhau */}
                                    {!isAdminPage && (
                                        <>
                                            <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100">
                                                <label className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${hasQuanLy ? 'bg-indigo-50 border-indigo-300 text-indigo-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={hasQuanLy}
                                                        onChange={() => handleToggleRole(item.path, 'QUAN_LY')}
                                                        className="sr-only"
                                                    />
                                                    <span>Quản lý</span>
                                                </label>
                                                <label className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${hasTruongCa ? 'bg-blue-50 border-blue-300 text-blue-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={hasTruongCa}
                                                        onChange={() => handleToggleRole(item.path, 'TRUONG_CA')}
                                                        className="sr-only"
                                                    />
                                                    <span>Trưởng ca</span>
                                                </label>
                                                <label className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${hasNhanVien ? 'bg-slate-200 border-slate-400 text-slate-900' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                                    <input
                                                        type="checkbox"
                                                        checked={hasNhanVien}
                                                        onChange={() => handleToggleRole(item.path, 'NHAN_VIEN')}
                                                        className="sr-only"
                                                    />
                                                    <span>Nhân viên</span>
                                                </label>
                                                {isGuestPathRestricted(item.path) ? (
                                                    <div className="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-400">
                                                        <span>Guest: Khóa</span>
                                                    </div>
                                                ) : (
                                                    <label className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border text-[10px] font-bold cursor-pointer transition ${item.allow_guest ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                                                        <input
                                                            type="checkbox"
                                                            checked={Boolean(item.allow_guest)}
                                                            onChange={() => handleToggleGuest(item.path)}
                                                            className="sr-only"
                                                        />
                                                        <span>Guest</span>
                                                    </label>
                                                )}
                                            </div>

                                            {/* Phạm vi ST, Hạng TK & Tác vụ nhanh */}
                                            <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-100">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedPageForStores(item);
                                                            setIsStoreModalOpen(true);
                                                        }}
                                                        className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${isAllStores
                                                            ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                                            : 'bg-violet-600 text-white'
                                                            }`}
                                                    >
                                                        <Building2 className="w-3 h-3" aria-hidden="true" />
                                                        <span>{isAllStores ? 'Tất cả ST' : `${storeCount} ST`}</span>
                                                    </button>

                                                    <div className="inline-flex items-center gap-0.5">
                                                        {(['BASIC', 'VIP', 'PREMIUM'] as AccountTier[]).map(tier => {
                                                            const isAllTiers = !item.allowed_tiers || item.allowed_tiers.length === 0;
                                                            const active = isAllTiers || item.allowed_tiers!.includes(tier);
                                                            const label = tier === 'BASIC' ? 'Basic' : tier === 'VIP' ? 'VIP' : 'Pro';
                                                            return (
                                                                <button
                                                                    key={tier}
                                                                    type="button"
                                                                    onClick={() => handleToggleTier(item.path, tier)}
                                                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${active
                                                                        ? tier === 'PREMIUM'
                                                                            ? 'bg-purple-600 text-white border-purple-600'
                                                                            : tier === 'VIP'
                                                                                ? 'bg-amber-500 text-white border-amber-500'
                                                                                : 'bg-slate-700 text-white border-slate-700'
                                                                        : 'bg-white text-slate-400 border-slate-200'
                                                                        }`}
                                                                >
                                                                    {label}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleGrantAll(item.path)}
                                                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                                                    >
                                                        Cấp tất cả
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRestrictToManagers(item.path)}
                                                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 cursor-pointer"
                                                    >
                                                        Chỉ QL
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                </>
            )}

            {/* Modal Lệnh SQL Supabase */}
            {isSqlModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-3xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <Code className="w-5 h-5 text-indigo-600" />
                                <h3 className="font-extrabold text-base text-slate-800">
                                    Mã Lệnh SQL Khởi Tạo Cloud
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsSqlModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Tabs chọn kịch bản SQL */}
                        <div className="flex gap-2 border-b border-slate-200 pb-2 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setSqlTab('PERMISSIONS')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'PERMISSIONS'
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                1. Phân Quyền Trang (system_page_permissions)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('BADGE')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'BADGE'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                🏷️ Cột Badge Sidebar (ALTER TABLE)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('AUTH')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'AUTH'
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                2. Tài Khoản &amp; Xét Duyệt (user_profiles)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('SESSIONS')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'SESSIONS'
                                    ? 'bg-indigo-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                3. Phiên Dữ Liệu Nhân Sự (employee_data_sessions)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('CLUSTER')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'CLUSTER'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                4. Target &amp; Nhận Xét Cụm (cluster_target_configs)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('THEME')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'THEME'
                                    ? 'bg-rose-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                5. Chủ Đề Giao Diện (system_theme_config)
                            </button>
                            <button
                                type="button"
                                onClick={() => setSqlTab('ALL')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${sqlTab === 'ALL'
                                    ? 'bg-blue-600 text-white shadow-xs'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                ⚡ Tất Cả Bảng (Trọn Bộ)
                            </button>
                        </div>

                        <div className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                            <p className="font-bold text-slate-800">
                                📌 3 Bước để kích hoạt lưu cấu hình lên Cloud:
                            </p>
                            <ol className="list-decimal list-inside space-y-1 text-slate-600">
                                <li>Nhấn nút <b>"Copy Mã SQL"</b> ở bên dưới.</li>
                                <li>Truy cập vào <b>Cloud Dashboard &gt; SQL Editor</b> của dự án.</li>
                                <li>Dán mã SQL vào ô soạn thảo và nhấn nút <b>RUN</b> (màu xanh lá) để tạo bảng.</li>
                            </ol>
                        </div>

                        <div className="relative">
                            <pre className="bg-slate-900 text-slate-100 p-4 rounded-2xl text-xs font-mono overflow-x-auto max-h-64 leading-relaxed border border-slate-800">
                                {getActiveSql()}
                            </pre>
                            <button
                                type="button"
                                onClick={handleCopySql}
                                className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
                            >
                                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{isCopied ? 'Đã sao chép!' : 'Copy Mã SQL'}</span>
                            </button>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                            <span className="text-[11px] text-slate-500">
                                Sau khi chạy SQL thành công, dữ liệu tài khoản, phân quyền và thông báo sẽ được lưu đồng bộ trực tiếp lên Cloud.
                            </span>
                            <button
                                type="button"
                                onClick={() => setIsSqlModalOpen(false)}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white transition cursor-pointer"
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Xét Duyệt Tài Khoản & ST */}
            <ApprovalModal
                isOpen={isApprovalModalOpen}
                onClose={() => setIsApprovalModalOpen(false)}
            />

            {/* Modal Cấu Hình Phân Quyền ST Sử Dụng Trang */}
            <StorePermissionConfigModal
                isOpen={isStoreModalOpen}
                onClose={() => {
                    setIsStoreModalOpen(false);
                    setSelectedPageForStores(null);
                }}
                page={selectedPageForStores}
                stores={stores}
                onSave={handleSavePageStores}
            />

            {/* Modal Cấu Hình Badge Sidebar */}
            <BadgeConfigModal
                isOpen={isBadgeModalOpen}
                onClose={() => {
                    setIsBadgeModalOpen(false);
                    setSelectedPageForBadge(null);
                }}
                page={selectedPageForBadge}
                onSave={handleSavePageBadge}
            />

            {/* Modal Thêm Trang Mới */}
            <AddNewPageModal
                isOpen={isAddPageModalOpen}
                onClose={() => setIsAddPageModalOpen(false)}
                existingPages={pageList}
                onAddPage={handleAddPage}
            />

            {/* Modal Sắp Xếp Vị Trí Sidebar */}
            <ReorderSidebarModal
                isOpen={isReorderModalOpen}
                onClose={() => setIsReorderModalOpen(false)}
                pageList={pageList}
                onSaveOrder={handleReorderPages}
                initialTab={reorderModalTab}
            />

            {/* Modal Thay Đổi Nhóm Chức Năng */}
            <ChangeGroupModal
                isOpen={isGroupModalOpen}
                onClose={() => {
                    setIsGroupModalOpen(false);
                    setSelectedPageForGroup(null);
                }}
                page={selectedPageForGroup}
                allPages={pageList}
                onSaveGroup={handleSavePageGroup}
            />

            {/* Modal Đổi Tên Phân Hệ / Trang */}
            <EditPageModal
                isOpen={isEditModalOpen}
                onClose={() => {
                    setIsEditModalOpen(false);
                    setSelectedPageForEdit(null);
                }}
                page={selectedPageForEdit}
                onSave={handleSavePageName}
            />

            {/* Modal Cấu Hình Quyền Xuất Excel Theo Vai Trò */}
            <ExcelExportPermissionModal
                isOpen={isExcelModalOpen}
                onClose={() => {
                    setIsExcelModalOpen(false);
                    setSelectedPageForExcel(null);
                }}
                page={selectedPageForExcel}
                onSave={handleSavePageExcel}
            />

            {/* Modal Quản Trị Chủ Đề & Giao Diện */}
            <ThemeConfigModal
                isOpen={isThemeModalOpen}
                onClose={() => setIsThemeModalOpen(false)}
            />
        </div>
    );
}
