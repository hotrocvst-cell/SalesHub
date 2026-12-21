import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, type UserRole, type UserAccountStatus } from '../../shared/contexts/AuthContext';
import {
    fetchAllUserProfiles,
    adminResetPassword,
    adminUpdateUserProfile,
    adminDeleteUserProfile,
    adminCreateUserProfile,
    adminQuickApproveUser,
    sendPasswordResetEmail,
    checkSupabaseUserProfilesTable,
    getUnsyncedUserProfiles,
    syncLocalProfilesToCloud,
    AUTH_SYSTEM_SQL,
    type UserProfile,
    ROLE_LABELS,
    ACCOUNT_TIER_LABELS,
    getEffectiveAccountTier
} from '../../core/lib/authService';
import {
    fetchStores,
    fetchEmployees,
    type StoreItem,
    type EmployeeItem,
    parseEmployeeRoleAndDept
} from '../../core/lib/storage';
import { formatCapitalizeWords } from '../../core/lib/formatters';
import { supabase } from '../../core/lib/supabase';
import ApprovalModal from '../auth/components/ApprovalModal';
import {
    getUserLoginTrackingInfo,
    getLoginTierStyles,
    type UserLoginTrackingInfo
} from './user-management/userTracking';
import {
    ResetPasswordModal,
    EditUserModal,
    CreateUserModal,
    ConfirmActionModal,
    SqlSetupModal
} from './user-management/UserManagementModals';
import { RowActionMenu } from './user-management/RowActionMenu';
import {
    AlertCircle,
    ArrowUpDown,
    Building2,
    Check,
    CheckCircle2,
    Clock,
    CloudUpload,
    Code,
    Crown,
    Database,
    Edit2,
    KeyRound,
    Monitor,
    RefreshCw,
    RotateCcw,
    Search,
    Shield,
    Smartphone,
    Sparkles,
    Star,
    Store,
    User,
    UserCheck,
    UserPlus,
    X
} from 'lucide-react';

function RoleIcon({ role, className = 'w-3 h-3' }: { role: UserRole; className?: string }) {
    switch (role) {
        case 'ADMIN':
            return <Shield className={className} aria-hidden="true" />;
        case 'QUAN_LY':
            return <Crown className={className} aria-hidden="true" />;
        case 'TRUONG_CA':
            return <Star className={className} aria-hidden="true" />;
        default:
            return <User className={className} aria-hidden="true" />;
    }
}

function getRoleBadgeStyle(role: UserRole): string {
    switch (role) {
        case 'ADMIN':
            return 'bg-slate-900 text-white border-slate-900';
        case 'QUAN_LY':
            return 'bg-amber-50 text-amber-800 border-amber-200/80';
        case 'TRUONG_CA':
            return 'bg-blue-50 text-blue-700 border-blue-200/80';
        default:
            return 'bg-slate-50 text-slate-700 border-slate-200/80';
    }
}

function getAvatarStyle(role: UserRole): string {
    switch (role) {
        case 'ADMIN':
            return 'bg-slate-900 text-white';
        case 'QUAN_LY':
            return 'bg-amber-100 text-amber-900';
        case 'TRUONG_CA':
            return 'bg-blue-100 text-blue-800';
        default:
            return 'bg-slate-100 text-slate-700';
    }
}

function getStatusMeta(status: UserAccountStatus): { label: string; dot: string; badge: string } {
    switch (status) {
        case 'ACTIVE':
            return {
                label: 'Hoạt động',
                dot: 'bg-emerald-500',
                badge: 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
            };
        case 'PENDING_APPROVAL':
            return {
                label: 'Chờ duyệt',
                dot: 'bg-amber-500',
                badge: 'bg-amber-50 text-amber-800 border-amber-200/80'
            };
        case 'PENDING_ONBOARDING':
            return {
                label: 'Chưa onboard',
                dot: 'bg-blue-500',
                badge: 'bg-blue-50 text-blue-700 border-blue-200/80'
            };
        default:
            return {
                label: 'Bị khóa',
                dot: 'bg-rose-500',
                badge: 'bg-rose-50 text-rose-700 border-rose-200/80'
            };
    }
}

const controlClass =
    'px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:border-slate-300 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors cursor-pointer';

export default function UserManagementPage() {
    const { currentUser, isActualAdmin } = useAuth();
    const isAdminUser = isActualAdmin || currentUser.role === 'ADMIN';

    const [users, setUsers] = useState<UserProfile[]>([]);
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [allEmployees, setAllEmployees] = useState<EmployeeItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState<string>('ALL');
    const [statusFilter, setStatusFilter] = useState<string>('ALL');
    const [storeFilter, setStoreFilter] = useState<string>('ALL');
    const [tierFilter, setTierFilter] = useState<string>('ALL');
    const [activityFilter, setActivityFilter] = useState<string>('ALL');
    const [sortBy, setSortBy] = useState<string>('DEFAULT');

    // Modals
    const [resetUser, setResetUser] = useState<UserProfile | null>(null);
    const [editUser, setEditUser] = useState<UserProfile | null>(null);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
    const [deleteUser, setDeleteUser] = useState<UserProfile | null>(null);
    const [revokeUser, setRevokeUser] = useState<UserProfile | null>(null);

    // Reset Password Form State
    const [resetMode, setResetMode] = useState<'EMAIL' | 'DIRECT'>('EMAIL');
    const [newPassword, setNewPassword] = useState('');
    const [resetSuccessData, setResetSuccessData] = useState<{ user: UserProfile; pass: string } | null>(null);
    const [emailSentSuccess, setEmailSentSuccess] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Cloud Database Status
    const [cloudStatus, setCloudStatus] = useState<{ exists: boolean; count: number; error?: string }>({ exists: true, count: 0 });
    const [unsyncedUsers, setUnsyncedUsers] = useState<UserProfile[]>([]);
    const [isSyncingCloud, setIsSyncingCloud] = useState(false);
    const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);
    const [isSqlCopied, setIsSqlCopied] = useState(false);

    // Create User Form State
    const [createForm, setCreateForm] = useState({
        full_name: '',
        email: '',
        password: 'SalesHub@' + new Date().getFullYear(),
        role: 'NHAN_VIEN' as UserRole,
        store_name: '',
        employee_id: '',
        phone: ''
    });
    const [matchedEmpInfo, setMatchedEmpInfo] = useState<string | null>(null);

    const loadData = async () => {
        setIsLoading(true);
        const [userList, storeRes, cStatus, unsyncedRes, empList] = await Promise.all([
            fetchAllUserProfiles(),
            fetchStores(),
            checkSupabaseUserProfilesTable(),
            getUnsyncedUserProfiles(),
            fetchEmployees()
        ]);
        setUsers(userList);
        setCloudStatus(cStatus);
        setUnsyncedUsers(unsyncedRes.unsynced || []);
        setAllEmployees(empList.data || []);
        if (storeRes.success) {
            setStores(storeRes.data);
            if (storeRes.data.length > 0 && !createForm.store_name) {
                setCreateForm(prev => ({ ...prev, store_name: storeRes.data[0].name }));
            }
        }
        setIsLoading(false);
    };

    const handleSyncAllToCloud = async () => {
        setIsSyncingCloud(true);
        const res = await syncLocalProfilesToCloud();
        setIsSyncingCloud(false);
        if (res.success) {
            showMsg('success', `Đã đồng bộ thành công ${res.count} tài khoản lên Cloud.`);
            await loadData();
        } else {
            showMsg('error', res.error || 'Lỗi đồng bộ tài khoản lên Cloud.');
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const showMsg = (type: 'success' | 'error', text: string) => {
        setActionMsg({ type, text });
        setTimeout(() => setActionMsg(null), 4000);
    };

    const trackingMap = useMemo(() => {
        const map = new Map<string, UserLoginTrackingInfo>();
        users.forEach(u => {
            map.set(u.id, getUserLoginTrackingInfo(u));
        });
        return map;
    }, [users]);

    const maxIdLength = useMemo(() => {
        if (users.length === 0) return 6;
        return Math.max(6, ...users.map(u => String(u.employee_id || '').trim().length));
    }, [users]);

    const hasActiveFilters =
        Boolean(searchQuery.trim()) ||
        roleFilter !== 'ALL' ||
        statusFilter !== 'ALL' ||
        storeFilter !== 'ALL' ||
        tierFilter !== 'ALL' ||
        activityFilter !== 'ALL' ||
        sortBy !== 'DEFAULT';

    const resetAllFilters = () => {
        setSearchQuery('');
        setRoleFilter('ALL');
        setStatusFilter('ALL');
        setStoreFilter('ALL');
        setTierFilter('ALL');
        setActivityFilter('ALL');
        setSortBy('DEFAULT');
    };

    const filteredUsers = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = users.filter(u => {
            const matchesSearch =
                !q ||
                u.full_name.toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                (u.employee_id && u.employee_id.toLowerCase().includes(q)) ||
                (u.phone && u.phone.includes(q)) ||
                (u.store_name && u.store_name.toLowerCase().includes(q));

            const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
            const matchesStatus =
                statusFilter === 'ALL' ||
                (statusFilter === 'PENDING_ALL'
                    ? u.status === 'PENDING_APPROVAL' || u.status === 'PENDING_ONBOARDING'
                    : u.status === statusFilter);
            const matchesStore = storeFilter === 'ALL' || u.store_name === storeFilter;
            const effectiveTier = getEffectiveAccountTier(u);
            const matchesTier =
                tierFilter === 'ALL' ||
                effectiveTier === tierFilter ||
                (tierFilter === 'EXPIRING_SOON' &&
                    effectiveTier !== 'BASIC' &&
                    Boolean(u.tier_expires_at) &&
                    new Date(u.tier_expires_at!).getTime() - Date.now() <= 7 * 86400000);

            const track = trackingMap.get(u.id);
            const days = track?.daysSince ?? null;
            const matchesActivity =
                activityFilter === 'ALL' ||
                (activityFilter === 'TODAY' && days === 0) ||
                (activityFilter === 'LAST_7_DAYS' && days !== null && days <= 7) ||
                (activityFilter === 'INACTIVE_7_DAYS' && days !== null && days > 7) ||
                (activityFilter === 'INACTIVE_30_DAYS' && days !== null && days > 30) ||
                (activityFilter === 'NEVER' && days === null);

            return matchesSearch && matchesRole && matchesStatus && matchesStore && matchesTier && matchesActivity;
        });

        if (sortBy === 'LAST_LOGIN_DESC') {
            return [...list].sort((a, b) => (trackingMap.get(b.id)?.lastLoginMs ?? -1) - (trackingMap.get(a.id)?.lastLoginMs ?? -1));
        }
        if (sortBy === 'LAST_LOGIN_ASC') {
            return [...list].sort((a, b) => (trackingMap.get(a.id)?.lastLoginMs ?? Number.MAX_SAFE_INTEGER) - (trackingMap.get(b.id)?.lastLoginMs ?? Number.MAX_SAFE_INTEGER));
        }
        if (sortBy === 'LOGIN_COUNT_DESC') {
            return [...list].sort((a, b) => (trackingMap.get(b.id)?.loginCount ?? 0) - (trackingMap.get(a.id)?.loginCount ?? 0));
        }
        return list;
    }, [users, trackingMap, searchQuery, roleFilter, statusFilter, storeFilter, tierFilter, activityFilter, sortBy]);

    const stats = useMemo(() => {
        const total = users.length;
        const active = users.filter(u => u.status === 'ACTIVE').length;
        const pending = users.filter(u => u.status === 'PENDING_APPROVAL' || u.status === 'PENDING_ONBOARDING').length;
        const managers = users.filter(u => u.role === 'QUAN_LY').length;
        const loggedInToday = users.filter(u => trackingMap.get(u.id)?.daysSince === 0).length;
        const inactiveOver7Days = users.filter(u => {
            const d = trackingMap.get(u.id)?.daysSince;
            return d !== null && d !== undefined && d > 7;
        }).length;
        return { total, active, pending, managers, loggedInToday, inactiveOver7Days };
    }, [users, trackingMap]);

    const generateRandomPassword = () => {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$';
        let pass = 'SH@';
        for (let i = 0; i < 6; i++) {
            pass += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setNewPassword(pass);
    };

    const handleOpenResetModal = (user: UserProfile) => {
        setResetUser(user);
        setResetSuccessData(null);
        setEmailSentSuccess(false);
        setResetMode('EMAIL');
        setNewPassword('SalesHub@' + Math.floor(1000 + Math.random() * 9000));
    };

    const handleSendResetEmail = async () => {
        if (!resetUser || !resetUser.email) return;
        setIsProcessing(true);
        const res = await sendPasswordResetEmail(resetUser.email);
        setIsProcessing(false);
        if (res.success) {
            setEmailSentSuccess(true);
            showMsg('success', `Đã gửi email khôi phục mật khẩu đến ${resetUser.email}.`);
        } else {
            showMsg('error', res.error || 'Có lỗi khi gửi email khôi phục.');
        }
    };

    const handleConfirmResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!resetUser || !newPassword.trim()) return;
        setIsProcessing(true);
        const res = await adminResetPassword(resetUser.id, newPassword);
        setIsProcessing(false);
        if (res.success) {
            setResetSuccessData({ user: resetUser, pass: newPassword.trim() });
            showMsg('success', `Đã đặt lại mật khẩu cho ${resetUser.full_name}.`);
            await loadData();
        } else {
            showMsg('error', res.error || 'Có lỗi khi đặt lại mật khẩu.');
        }
    };

    const handleCopyAccountInfo = () => {
        if (!resetSuccessData) return;
        const text = `THÔNG TIN ĐĂNG NHẬP SALES HUB:\n- Họ tên: ${resetSuccessData.user.full_name}\n- Tài khoản: ${resetSuccessData.user.email}${resetSuccessData.user.employee_id ? ` (hoặc Mã NV: ${resetSuccessData.user.employee_id})` : ''}\n- Mật khẩu mới: ${resetSuccessData.pass}\n- Đơn vị: ${resetSuccessData.user.store_name}\n- Link đăng nhập: ${window.location.origin}/dang-nhap`;
        navigator.clipboard.writeText(text);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleToggleLock = async (user: UserProfile) => {
        const newStatus: UserAccountStatus = user.status === 'ACTIVE' ? 'REJECTED' : 'ACTIVE';
        const res = await adminUpdateUserProfile(user.id, {
            status: newStatus,
            rejection_reason: newStatus === 'REJECTED' ? 'Tài khoản bị Quản trị viên tạm khóa' : undefined
        });
        if (res.success) {
            showMsg('success', newStatus === 'ACTIVE' ? `Đã mở khóa tài khoản ${user.full_name}.` : `Đã tạm khóa tài khoản ${user.full_name}.`);
            await loadData();
        } else {
            showMsg('error', res.error || 'Có lỗi khi cập nhật trạng thái.');
        }
    };

    const handleConfirmRevokeSessions = async () => {
        if (!revokeUser) return;
        setIsProcessing(true);
        try {
            const { error } = await supabase
                .from('user_profiles')
                .update({
                    active_sessions: {},
                    updated_at: new Date().toISOString()
                })
                .eq('id', revokeUser.id);

            if (error) throw error;
            showMsg('success', `Đã thu hồi toàn bộ phiên đăng nhập của ${revokeUser.full_name}.`);
            setRevokeUser(null);
            await loadData();
        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : String(e);
            showMsg('error', `Không thể thu hồi phiên: ${msg}`);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleQuickApprove = async (u: UserProfile) => {
        setIsProcessing(true);
        const res = await adminQuickApproveUser(u, `${currentUser.full_name} (Admin)`);
        setIsProcessing(false);
        if (res.success) {
            showMsg('success', `Đã phê duyệt tài khoản ${u.full_name}.`);
            await loadData();
        } else {
            showMsg('error', res.error || 'Lỗi khi phê duyệt tài khoản.');
        }
    };

    const handleSaveEditUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editUser) return;
        const userToSave = { ...editUser, full_name: formatCapitalizeWords(editUser.full_name) };
        setIsProcessing(true);
        const res = await adminUpdateUserProfile(userToSave.id, userToSave);
        setIsProcessing(false);
        if (res.success) {
            showMsg('success', `Đã cập nhật hồ sơ ${userToSave.full_name}.`);
            setEditUser(null);
            await loadData();
        } else {
            showMsg('error', res.error || 'Lỗi lưu thông tin tài khoản.');
        }
    };

    const handleConfirmDelete = async () => {
        if (!deleteUser) return;
        setIsProcessing(true);
        const res = await adminDeleteUserProfile(deleteUser.id);
        setIsProcessing(false);
        if (res.success) {
            showMsg('success', `Đã xóa tài khoản ${deleteUser.full_name}.`);
            setDeleteUser(null);
            await loadData();
        } else {
            showMsg('error', res.error || 'Lỗi xóa tài khoản.');
        }
    };

    const handleCreateEmployeeIdChange = (empId: string) => {
        const trimmed = empId.trim();
        setCreateForm(prev => {
            const next = { ...prev, employee_id: empId };
            if (trimmed && allEmployees.length > 0) {
                const found = allEmployees.find(e => e.employee_id.trim().toLowerCase() === trimmed.toLowerCase());
                if (found) {
                    const parsed = parseEmployeeRoleAndDept(found);
                    setMatchedEmpInfo(`Khớp nhân sự: ${found.full_name} · ${found.store_name} · ${found.role || 'Nhân viên'}`);
                    next.full_name = formatCapitalizeWords(found.full_name);
                    next.store_name = found.store_name;
                    if (next.role !== 'ADMIN') {
                        next.role = parsed.operationalRole as UserRole;
                    }
                    return next;
                }
            }
            setMatchedEmpInfo(null);
            return next;
        });
    };

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!createForm.full_name || !createForm.email) return;
        const formattedName = formatCapitalizeWords(createForm.full_name);
        setIsProcessing(true);
        const res = await adminCreateUserProfile({ ...createForm, full_name: formattedName });
        setIsProcessing(false);
        if (res.success && res.data) {
            showMsg('success', `Đã tạo mới tài khoản ${formattedName}.`);
            setResetSuccessData({ user: res.data, pass: createForm.password });
            setIsCreateModalOpen(false);
            setMatchedEmpInfo(null);
            setCreateForm({
                full_name: '',
                email: '',
                password: 'SalesHub@' + new Date().getFullYear(),
                role: 'NHAN_VIEN',
                store_name: stores[0]?.name || '',
                employee_id: '',
                phone: ''
            });
            await loadData();
        } else {
            showMsg('error', res.error || 'Lỗi tạo tài khoản.');
        }
    };

    const statSegments = [
        {
            key: 'TOTAL',
            label: 'Tổng TK',
            value: stats.total,
            isActive: !hasActiveFilters,
            onClick: resetAllFilters,
            valueClass: 'text-slate-900'
        },
        {
            key: 'ACTIVE',
            label: 'Hoạt động',
            value: stats.active,
            isActive: statusFilter === 'ACTIVE',
            onClick: () => setStatusFilter(statusFilter === 'ACTIVE' ? 'ALL' : 'ACTIVE'),
            valueClass: 'text-emerald-700'
        },
        {
            key: 'PENDING',
            label: 'Chờ duyệt',
            value: stats.pending,
            isActive: statusFilter === 'PENDING_ALL' || statusFilter === 'PENDING_APPROVAL',
            onClick: () => setStatusFilter(statusFilter === 'PENDING_ALL' ? 'ALL' : 'PENDING_ALL'),
            valueClass: stats.pending > 0 ? 'text-amber-700' : 'text-slate-700'
        },
        {
            key: 'MANAGERS',
            label: 'Quản lý ST',
            value: stats.managers,
            isActive: roleFilter === 'QUAN_LY',
            onClick: () => setRoleFilter(roleFilter === 'QUAN_LY' ? 'ALL' : 'QUAN_LY'),
            valueClass: 'text-slate-900'
        },
        {
            key: 'TODAY',
            label: 'Vào hôm nay',
            value: stats.loggedInToday,
            isActive: activityFilter === 'TODAY',
            onClick: () => setActivityFilter(activityFilter === 'TODAY' ? 'ALL' : 'TODAY'),
            valueClass: 'text-blue-700'
        },
        {
            key: 'INACTIVE7',
            label: 'Vắng >7 ngày',
            value: stats.inactiveOver7Days,
            isActive: activityFilter === 'INACTIVE_7_DAYS',
            onClick: () => setActivityFilter(activityFilter === 'INACTIVE_7_DAYS' ? 'ALL' : 'INACTIVE_7_DAYS'),
            valueClass: stats.inactiveOver7Days > 0 ? 'text-rose-700' : 'text-slate-700'
        }
    ];

    return (
        <div className="space-y-3.5 pb-12 max-w-[1440px] mx-auto">
            {/* TẦNG 1: Dải trạng thái Cloud siêu mỏng */}
            <div
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 border border-slate-200/90 text-xs text-slate-700"
                data-html2canvas-ignore="true"
                data-export-ignore="true"
            >
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                                !cloudStatus.exists
                                    ? 'bg-amber-500'
                                    : unsyncedUsers.length > 0
                                        ? 'bg-blue-500'
                                        : 'bg-emerald-500'
                            }`}
                            aria-hidden="true"
                        />
                        {cloudStatus.exists ? (
                            <span className="tabular-nums">
                                Supabase Cloud · <strong className="text-slate-900">{cloudStatus.count}</strong> tài khoản
                            </span>
                        ) : (
                            <span className="text-amber-800 font-semibold">Chưa tạo bảng user_profiles trên Cloud</span>
                        )}
                    </span>

                    {cloudStatus.exists && unsyncedUsers.length > 0 && (
                        <button
                            type="button"
                            disabled={isSyncingCloud}
                            onClick={handleSyncAllToCloud}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition-colors disabled:opacity-50"
                        >
                            <CloudUpload className="w-3 h-3" aria-hidden="true" />
                            <span>{isSyncingCloud ? 'Đang đồng bộ...' : `Đồng bộ ${unsyncedUsers.length} TK cục bộ`}</span>
                        </button>
                    )}

                    {!cloudStatus.exists && isAdminUser && (
                        <button
                            type="button"
                            onClick={() => setIsSqlModalOpen(true)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold transition-colors"
                        >
                            <Database className="w-3 h-3" aria-hidden="true" />
                            <span>Xem SQL tạo bảng</span>
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        onClick={loadData}
                        disabled={isLoading}
                        aria-label="Tải lại danh sách tài khoản"
                        title="Tải lại danh sách"
                        className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-blue-600' : ''}`} />
                    </button>
                    {isAdminUser && (
                        <button
                            type="button"
                            onClick={() => setIsSqlModalOpen(true)}
                            aria-label="Xem mã SQL cấu trúc bảng Supabase"
                            title="Mã SQL cấu trúc bảng (Chỉ Admin)"
                            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                        >
                            <Code className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {/* TẦNG 2: Tiêu đề & Hành động chính */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                        Quản lý tài khoản
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {filteredUsers.length === users.length
                            ? `${users.length} tài khoản trong hệ thống`
                            : `Hiển thị ${filteredUsers.length} / ${users.length} tài khoản`}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        to="/phan-quyen-sieu-thi"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                    >
                        <Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span>Phân quyền ST</span>
                    </Link>
                    <Link
                        to="/quan-tri-he-thong/tai-khoan-trai-nghiem"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                        <span className="hidden sm:inline">TK trải nghiệm</span>
                        <span className="sm:hidden">Trải nghiệm</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => setIsCreateModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                    >
                        <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Thêm tài khoản</span>
                    </button>
                </div>
            </div>

            {/* Thông báo thao tác inline */}
            {actionMsg && (
                <div
                    role="status"
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium ${
                        actionMsg.type === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        {actionMsg.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        ) : (
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                        )}
                        <span className="truncate">{actionMsg.text}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setActionMsg(null)}
                        aria-label="Đóng thông báo"
                        className="p-0.5 rounded hover:bg-black/5 shrink-0"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Banner gọn chỉ hiện khi có tài khoản chờ duyệt */}
            {stats.pending > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200/90 text-xs text-amber-950">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <UserCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                        <span className="font-medium leading-snug">
                            Có <strong className="tabular-nums">{stats.pending}</strong> tài khoản đang chờ xét duyệt phân quyền ST và vai trò.
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsApprovalModalOpen(true)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 transition-colors self-start sm:self-center"
                    >
                        Xét duyệt ngay
                    </button>
                </div>
            )}

            {/* Thanh chỉ số tương tác (bấm để lọc nhanh) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 bg-white border border-slate-200 rounded-xl overflow-hidden divide-x divide-y lg:divide-y-0 divide-slate-200/80">
                {statSegments.map(seg => (
                    <button
                        key={seg.key}
                        type="button"
                        onClick={seg.onClick}
                        className={`relative px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600/30 ${
                            seg.isActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                        }`}
                    >
                        {seg.isActive && (
                            <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-600" aria-hidden="true" />
                        )}
                        <div className="text-[11px] font-medium text-slate-600 truncate">{seg.label}</div>
                        <div className={`text-lg font-bold tabular-nums leading-tight mt-0.5 ${seg.valueClass}`}>
                            {isLoading ? '–' : seg.value}
                        </div>
                    </button>
                ))}
            </div>

            {/* TẦNG 3: Thanh bộ lọc 2 dòng chuẩn Smartphone (ST luôn ở dòng 1) */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                {/* Dòng 1: ST đầu tiên + Ô tìm kiếm */}
                <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative sm:w-56 shrink-0">
                        <Store className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <select
                            aria-label="Lọc theo ST"
                            value={storeFilter}
                            onChange={(e) => setStoreFilter(e.target.value)}
                            className={`${controlClass} w-full pl-8 pr-3 font-semibold text-slate-800`}
                        >
                            <option value="ALL">Tất cả ST ({stores.length})</option>
                            {stores.map(st => (
                                <option key={st.id || st.code} value={st.name}>{st.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="relative flex-1 min-w-0">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                        <input
                            type="search"
                            aria-label="Tìm kiếm tài khoản"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm họ tên, email, mã NV, SĐT..."
                            className="w-full pl-8 pr-3 py-2 bg-slate-50/70 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
                        />
                    </div>
                </div>

                {/* Dòng 2: Vai trò, Trạng thái, Hạng, Tần suất, Sắp xếp */}
                <div className="flex flex-wrap items-center gap-2">
                    <select
                        aria-label="Lọc theo vai trò"
                        value={roleFilter}
                        onChange={(e) => setRoleFilter(e.target.value)}
                        className={controlClass}
                    >
                        <option value="ALL">Vai trò: Tất cả</option>
                        <option value="ADMIN">Admin</option>
                        <option value="QUAN_LY">Quản lý ST</option>
                        <option value="TRUONG_CA">Trưởng ca</option>
                        <option value="NHAN_VIEN">Nhân viên</option>
                    </select>

                    <select
                        aria-label="Lọc theo trạng thái"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className={controlClass}
                    >
                        <option value="ALL">Trạng thái: Tất cả</option>
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="PENDING_ALL">Chờ duyệt / Onboard</option>
                        <option value="PENDING_APPROVAL">Chỉ chờ duyệt</option>
                        <option value="REJECTED">Bị khóa / Từ chối</option>
                    </select>

                    <select
                        aria-label="Lọc theo hạng tài khoản"
                        value={tierFilter}
                        onChange={(e) => setTierFilter(e.target.value)}
                        className={controlClass}
                    >
                        <option value="ALL">Hạng: Tất cả</option>
                        <option value="BASIC">Basic</option>
                        <option value="VIP">VIP</option>
                        <option value="PREMIUM">Premium</option>
                        <option value="EXPIRING_SOON">Sắp hết hạn (&le;7N)</option>
                    </select>

                    <select
                        aria-label="Lọc theo tần suất đăng nhập"
                        value={activityFilter}
                        onChange={(e) => setActivityFilter(e.target.value)}
                        className={controlClass}
                    >
                        <option value="ALL">Truy cập: Tất cả</option>
                        <option value="TODAY">Hôm nay</option>
                        <option value="LAST_7_DAYS">Trong 7 ngày</option>
                        <option value="INACTIVE_7_DAYS">Vắng &gt; 7 ngày</option>
                        <option value="INACTIVE_30_DAYS">Vắng &gt; 30 ngày</option>
                        <option value="NEVER">Chưa đăng nhập</option>
                    </select>

                    <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-2 hover:border-slate-300">
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                        <select
                            aria-label="Sắp xếp danh sách"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value)}
                            className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none cursor-pointer"
                        >
                            <option value="DEFAULT">Mặc định</option>
                            <option value="LAST_LOGIN_DESC">Gần nhất</option>
                            <option value="LAST_LOGIN_ASC">Lâu nhất</option>
                            <option value="LOGIN_COUNT_DESC">Nhiều lượt nhất</option>
                        </select>
                    </div>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={resetAllFilters}
                            className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
                        >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Xóa lọc</span>
                        </button>
                    )}
                </div>
            </div>

            {/* DANH SÁCH TÀI KHOẢN */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {isLoading ? (
                    <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Đang tải danh sách tài khoản">
                        {[0, 1, 2, 3, 4].map(i => (
                            <div key={i} className="px-4 py-3.5 flex items-center gap-3 animate-pulse">
                                <div className="w-8 h-8 rounded-lg bg-slate-200/80 shrink-0" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-3.5 bg-slate-200/80 rounded w-1/3" />
                                    <div className="h-3 bg-slate-100 rounded w-1/2" />
                                </div>
                                <div className="hidden sm:block h-6 w-20 bg-slate-100 rounded-full" />
                                <div className="hidden md:block h-6 w-28 bg-slate-100 rounded" />
                            </div>
                        ))}
                    </div>
                ) : filteredUsers.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-3">
                        <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                            <Search className="w-5 h-5" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-semibold text-slate-800">Không tìm thấy tài khoản phù hợp</p>
                            <p className="text-xs text-slate-500">
                                {hasActiveFilters
                                    ? 'Thử nới lỏng từ khóa tìm kiếm hoặc xóa bộ lọc hiện tại.'
                                    : 'Chưa có tài khoản nào trong hệ thống.'}
                            </p>
                        </div>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetAllFilters}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                            >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Xóa toàn bộ bộ lọc</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        {/* Chế độ Mobile & Tablet (< xl) — Không cuộn ngang, mọi nút luôn thấy rõ */}
                        <div className="xl:hidden divide-y divide-slate-100">
                            {filteredUsers.map(u => {
                                const track = trackingMap.get(u.id) || getUserLoginTrackingInfo(u);
                                const statusMeta = getStatusMeta(u.status);
                                const tier = getEffectiveAccountTier(u);
                                const expLabel =
                                    tier !== 'BASIC' && u.tier_expires_at
                                        ? new Date(u.tier_expires_at).toLocaleDateString('vi-VN')
                                        : null;
                                const hasSessions = Boolean(u.active_sessions?.mobile || u.active_sessions?.desktop);
                                const isPending = u.status === 'PENDING_APPROVAL' || u.status === 'PENDING_ONBOARDING';

                                return (
                                    <article key={u.id} className="p-3.5 sm:px-4 sm:py-3 space-y-2.5 hover:bg-slate-50/50 transition-colors">
                                        <div className="flex items-start justify-between gap-2.5">
                                            <div className="flex items-start gap-2.5 min-w-0">
                                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${getAvatarStyle(u.role)}`}>
                                                    {u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U'}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                        {u.employee_id && (
                                                            <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200/80 tabular-nums shrink-0">
                                                                {u.employee_id}
                                                            </span>
                                                        )}
                                                        <span className="text-sm font-bold text-slate-900 truncate">
                                                            {u.full_name}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-xs text-slate-500 mt-0.5">
                                                        <span className="truncate max-w-[240px]">{u.email}</span>
                                                        {u.phone && <span className="tabular-nums shrink-0">· {u.phone}</span>}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Trên Tablet (sm+) đặt cụm nút ngay góc phải dòng 1 */}
                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badge}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
                                                    <span className="whitespace-nowrap">{statusMeta.label}</span>
                                                </span>
                                                <div className="hidden md:inline-flex items-center gap-1 ml-1">
                                                    {isPending && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleQuickApprove(u)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                                                        >
                                                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                            <span>Duyệt</span>
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenResetModal(u)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                                                    >
                                                        <KeyRound className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                        <span>Đổi MK</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditUser(u)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                        <span>Sửa</span>
                                                    </button>
                                                    <RowActionMenu
                                                        user={u}
                                                        hasSessions={hasSessions}
                                                        canDelete={u.id !== currentUser.id}
                                                        onRevokeSessions={setRevokeUser}
                                                        onToggleLock={handleToggleLock}
                                                        onDelete={setDeleteUser}
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Dòng thông tin gộp gọn */}
                                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] pl-0 sm:pl-[46px]">
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold border ${getRoleBadgeStyle(u.role)}`}>
                                                <RoleIcon role={u.role} />
                                                {ROLE_LABELS[u.role] || u.role}
                                            </span>
                                            {tier !== 'BASIC' && (
                                                <span
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 tabular-nums"
                                                    title={expLabel ? `Hết hạn: ${expLabel}` : 'Không giới hạn'}
                                                >
                                                    {tier === 'PREMIUM' ? <Sparkles className="w-3 h-3" aria-hidden="true" /> : <Crown className="w-3 h-3" aria-hidden="true" />}
                                                    {ACCOUNT_TIER_LABELS[tier]}
                                                    {expLabel && <span className="opacity-75">· {expLabel}</span>}
                                                </span>
                                            )}
                                            <span className="inline-flex items-center gap-1 text-slate-700 font-medium min-w-0">
                                                <Store className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                                <span className="truncate max-w-[200px]">{u.store_name || 'Chưa gắn ST'}</span>
                                            </span>
                                            {u.accessible_stores && u.accessible_stores.length > 1 && (
                                                <Link
                                                    to="/phan-quyen-sieu-thi"
                                                    className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold border border-slate-200 hover:bg-slate-200 transition-colors"
                                                >
                                                    +{u.accessible_stores.length} ST
                                                </Link>
                                            )}
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium border tabular-nums ${getLoginTierStyles(track.tier)}`}>
                                                <Clock className="w-3 h-3" aria-hidden="true" />
                                                <span>{track.relativeLabel}</span>
                                                {track.loginCount > 0 && <span className="opacity-75">· {track.loginCount} lượt</span>}
                                            </span>
                                            {hasSessions && (
                                                <span className="inline-flex items-center gap-1.5 text-slate-500">
                                                    {u.active_sessions?.mobile && (
                                                        <span className="inline-flex items-center gap-0.5 text-blue-700" title={u.active_sessions.mobile.device_name || 'Di động'}>
                                                            <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </span>
                                                    )}
                                                    {u.active_sessions?.desktop && (
                                                        <span className="inline-flex items-center gap-0.5 text-indigo-700" title={u.active_sessions.desktop.device_name || 'Máy tính'}>
                                                            <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </span>
                                                    )}
                                                </span>
                                            )}
                                        </div>

                                        {/* Dòng thao tác cho Mobile (< md) */}
                                        <div className="flex md:hidden items-center gap-1.5 pt-2 border-t border-slate-100">
                                            {isPending && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickApprove(u)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                                                >
                                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                    <span>Duyệt</span>
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleOpenResetModal(u)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                                            >
                                                <KeyRound className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                <span>Đổi MK</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditUser(u)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                                            >
                                                <Edit2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                <span>Sửa</span>
                                            </button>
                                            <div className="ml-auto">
                                                <RowActionMenu
                                                    user={u}
                                                    hasSessions={hasSessions}
                                                    canDelete={u.id !== currentUser.id}
                                                    onRevokeSessions={setRevokeUser}
                                                    onToggleLock={handleToggleLock}
                                                    onDelete={setDeleteUser}
                                                />
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        {/* Chế độ Desktop (xl+) — 4 cột cố định vừa khít 100% khung hình, TUYỆT ĐỐI KHÔNG CUỘN NGANG */}
                        <div className="hidden xl:block" role="table" aria-label="Danh sách tài khoản người dùng">
                            <div
                                role="row"
                                className="grid grid-cols-[minmax(0,2.25fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_auto] gap-3 items-center px-4 py-2.5 bg-slate-50/90 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wide"
                            >
                                <div role="columnheader">Nhân viên &amp; ST</div>
                                <div role="columnheader">Vai trò &amp; Trạng thái</div>
                                <div role="columnheader">Truy cập &amp; Thiết bị</div>
                                <div role="columnheader" className="text-right pr-1 min-w-[176px]">Thao tác</div>
                            </div>

                            <div className="divide-y divide-slate-100">
                                {filteredUsers.map(u => {
                                    const track = trackingMap.get(u.id) || getUserLoginTrackingInfo(u);
                                    const statusMeta = getStatusMeta(u.status);
                                    const tier = getEffectiveAccountTier(u);
                                    const expLabel =
                                        tier !== 'BASIC' && u.tier_expires_at
                                            ? new Date(u.tier_expires_at).toLocaleDateString('vi-VN')
                                            : null;
                                    const hasSessions = Boolean(u.active_sessions?.mobile || u.active_sessions?.desktop);
                                    const isPending = u.status === 'PENDING_APPROVAL' || u.status === 'PENDING_ONBOARDING';

                                    return (
                                        <div
                                            key={u.id}
                                            role="row"
                                            className="grid grid-cols-[minmax(0,2.25fr)_minmax(0,1.15fr)_minmax(0,1.35fr)_auto] gap-3 items-center px-4 py-3 hover:bg-slate-50/70 transition-colors"
                                        >
                                            {/* Cột 1: Nhân viên (gộp Mã NV + Tên + Email/SĐT + ST) */}
                                            <div role="cell" className="flex items-start gap-2.5 min-w-0">
                                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${getAvatarStyle(u.role)}`}>
                                                    {u.full_name ? u.full_name.charAt(0).toUpperCase() : 'U'}
                                                </div>
                                                <div className="min-w-0 flex-1 space-y-0.5">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        {u.employee_id && (
                                                            <span
                                                                style={{
                                                                    minWidth: `${maxIdLength + 2.2}ch`,
                                                                    width: `${maxIdLength + 2.2}ch`
                                                                }}
                                                                className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200/80 inline-block text-center leading-tight shrink-0 tabular-nums"
                                                            >
                                                                {u.employee_id}
                                                            </span>
                                                        )}
                                                        <span className="text-[13px] font-semibold text-slate-900 truncate" title={`Mã NV: ${u.employee_id || '—'} - ${u.full_name}`}>
                                                            {u.full_name}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 text-xs text-slate-500 min-w-0">
                                                        <span className="truncate">{u.email}</span>
                                                        {u.phone && <span className="tabular-nums shrink-0">· {u.phone}</span>}
                                                    </div>

                                                    <div className="flex items-center gap-2 text-[11px] min-w-0 pt-0.5">
                                                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium min-w-0">
                                                            <Store className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                                            <span className="truncate" title={u.store_name || ''}>{u.store_name || 'Chưa gắn ST'}</span>
                                                        </span>
                                                        {u.accessible_stores && u.accessible_stores.length > 1 && (
                                                            <Link
                                                                to="/phan-quyen-sieu-thi"
                                                                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-blue-50 text-blue-700 border border-blue-200/70 font-semibold hover:bg-blue-100 shrink-0 transition-colors"
                                                                title={`Được xem ${u.accessible_stores.length} ST: ${u.accessible_stores.join(', ')}`}
                                                            >
                                                                +{u.accessible_stores.length} ST
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Cột 2: Vai trò, Hạng & Trạng thái */}
                                            <div role="cell" className="min-w-0 space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-1">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getRoleBadgeStyle(u.role)}`}>
                                                        <RoleIcon role={u.role} />
                                                        {ROLE_LABELS[u.role] || u.role}
                                                    </span>
                                                    {tier !== 'BASIC' && (
                                                        <span
                                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 tabular-nums"
                                                            title={expLabel ? `Hết hạn: ${expLabel}` : 'Không giới hạn'}
                                                        >
                                                            {tier === 'PREMIUM' ? <Sparkles className="w-2.5 h-2.5" aria-hidden="true" /> : <Crown className="w-2.5 h-2.5" aria-hidden="true" />}
                                                            {ACCOUNT_TIER_LABELS[tier]}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${statusMeta.badge}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
                                                    {statusMeta.label}
                                                </span>
                                            </div>

                                            {/* Cột 3: Truy cập gần nhất & Thiết bị */}
                                            <div role="cell" className="min-w-0 space-y-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border tabular-nums ${getLoginTierStyles(track.tier)}`}>
                                                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                                        <span>{track.relativeLabel}</span>
                                                    </span>
                                                    {track.loginCount > 0 && (
                                                        <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                                                            {track.loginCount} lượt
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 text-[11px] text-slate-500 min-w-0">
                                                    <span className="tabular-nums truncate">
                                                        {track.formattedDateTime || 'Chưa có dữ liệu'}
                                                    </span>
                                                    {hasSessions && (
                                                        <span className="inline-flex items-center gap-1 shrink-0">
                                                            {u.active_sessions?.mobile && (
                                                                <span title={`Di động: ${u.active_sessions.mobile.device_name || 'Mobile'}`}>
                                                                    <Smartphone className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                                                </span>
                                                            )}
                                                            {u.active_sessions?.desktop && (
                                                                <span title={`Máy tính: ${u.active_sessions.desktop.device_name || 'Desktop'}`}>
                                                                    <Monitor className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                                                                </span>
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Cột 4: Thao tác — luôn hiển thị đầy đủ trong màn hình */}
                                            <div role="cell" className="flex items-center justify-end gap-1.5 min-w-[176px]">
                                                {isPending && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleQuickApprove(u)}
                                                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                                                        title="Phê duyệt tài khoản"
                                                    >
                                                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                                        <span>Duyệt</span>
                                                    </button>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenResetModal(u)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                                                    title="Đặt lại mật khẩu"
                                                >
                                                    <KeyRound className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                    <span>Đổi MK</span>
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setEditUser(u)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                                                    title="Chỉnh sửa hồ sơ"
                                                >
                                                    <Edit2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                                                    <span>Sửa</span>
                                                </button>

                                                <RowActionMenu
                                                    user={u}
                                                    hasSessions={hasSessions}
                                                    canDelete={u.id !== currentUser.id}
                                                    onRevokeSessions={setRevokeUser}
                                                    onToggleLock={handleToggleLock}
                                                    onDelete={setDeleteUser}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* MODALS */}
            {resetUser && (
                <ResetPasswordModal
                    user={resetUser}
                    resetMode={resetMode}
                    setResetMode={setResetMode}
                    newPassword={newPassword}
                    setNewPassword={setNewPassword}
                    generateRandomPassword={generateRandomPassword}
                    emailSentSuccess={emailSentSuccess}
                    setEmailSentSuccess={setEmailSentSuccess}
                    resetSuccessData={resetSuccessData}
                    setResetSuccessData={setResetSuccessData}
                    isProcessing={isProcessing}
                    isCopied={isCopied}
                    onSendResetEmail={handleSendResetEmail}
                    onConfirmResetPassword={handleConfirmResetPassword}
                    onCopyAccountInfo={handleCopyAccountInfo}
                    onClose={() => setResetUser(null)}
                />
            )}

            {editUser && (
                <EditUserModal
                    editUser={editUser}
                    setEditUser={setEditUser}
                    stores={stores}
                    isProcessing={isProcessing}
                    onSubmit={handleSaveEditUser}
                    onClose={() => setEditUser(null)}
                />
            )}

            {isCreateModalOpen && (
                <CreateUserModal
                    form={createForm}
                    setForm={setCreateForm}
                    onEmployeeIdChange={handleCreateEmployeeIdChange}
                    matchedEmpInfo={matchedEmpInfo}
                    stores={stores}
                    isProcessing={isProcessing}
                    onSubmit={handleCreateUser}
                    onClose={() => setIsCreateModalOpen(false)}
                />
            )}

            {deleteUser && (
                <ConfirmActionModal
                    title="Xóa tài khoản"
                    description={
                        <>
                            Bạn có chắc muốn xóa vĩnh viễn tài khoản <strong className="text-slate-900">{deleteUser.full_name}</strong> ({deleteUser.email})? Thao tác này không thể hoàn tác.
                        </>
                    }
                    confirmLabel="Xác nhận xóa"
                    processingLabel="Đang xóa..."
                    variant="danger"
                    isProcessing={isProcessing}
                    onConfirm={handleConfirmDelete}
                    onClose={() => setDeleteUser(null)}
                />
            )}

            {revokeUser && (
                <ConfirmActionModal
                    title="Thu hồi phiên đăng nhập"
                    description={
                        <>
                            Đăng xuất <strong className="text-slate-900">{revokeUser.full_name}</strong> khỏi tất cả thiết bị đang hoạt động ngay lập tức?
                        </>
                    }
                    confirmLabel="Thu hồi phiên"
                    processingLabel="Đang thu hồi..."
                    variant="warning"
                    isProcessing={isProcessing}
                    onConfirm={handleConfirmRevokeSessions}
                    onClose={() => setRevokeUser(null)}
                />
            )}

            {isSqlModalOpen && isAdminUser && (
                <SqlSetupModal
                    isSqlCopied={isSqlCopied}
                    onCopySql={() => {
                        navigator.clipboard.writeText(AUTH_SYSTEM_SQL);
                        setIsSqlCopied(true);
                        setTimeout(() => setIsSqlCopied(false), 2500);
                    }}
                    onCloseAndReload={() => {
                        setIsSqlModalOpen(false);
                        loadData();
                    }}
                />
            )}

            <ApprovalModal
                isOpen={isApprovalModalOpen}
                onClose={() => setIsApprovalModalOpen(false)}
                onUpdated={loadData}
            />
        </div>
    );
}
