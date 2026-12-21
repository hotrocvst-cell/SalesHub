import { useEffect } from 'react';
import type { UserRole, UserAccountStatus, AccountTier } from '../../../shared/contexts/AuthContext';
import {
    AUTH_SYSTEM_SQL,
    getEffectiveAccountTier,
    type UserProfile
} from '../../../core/lib/authService';
import type { StoreItem } from '../../../core/lib/storage';
import { formatCapitalizeWords } from '../../../core/lib/formatters';
import {
    Check,
    CheckCircle2,
    Copy,
    Database,
    Edit2,
    KeyRound,
    LogOut,
    Mail,
    RefreshCw,
    Send,
    Trash2,
    UserPlus,
    X
} from 'lucide-react';

interface ModalShellProps {
    title: string;
    subtitle?: string;
    icon: React.ReactNode;
    iconClassName?: string;
    maxWidthClass?: string;
    onClose: () => void;
    children: React.ReactNode;
}

function ModalShell({
    title,
    subtitle,
    icon,
    iconClassName = 'bg-slate-100 text-slate-700',
    maxWidthClass = 'max-w-lg',
    onClose,
    children
}: ModalShellProps) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-50 bg-slate-950/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
        >
            <div className={`bg-white w-full ${maxWidthClass} rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 max-h-[92vh] overflow-y-auto modal-pop`}>
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconClassName}`}>
                            {icon}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900 truncate">{title}</h3>
                            {subtitle && (
                                <p className="text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
                            )}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Đóng hộp thoại"
                        className="w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

const inputClass =
    'w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors';
const labelClass = 'block text-xs font-semibold text-slate-700 mb-1.5';

interface ResetPasswordModalProps {
    user: UserProfile;
    resetMode: 'EMAIL' | 'DIRECT';
    setResetMode: (mode: 'EMAIL' | 'DIRECT') => void;
    newPassword: string;
    setNewPassword: (val: string) => void;
    generateRandomPassword: () => void;
    emailSentSuccess: boolean;
    setEmailSentSuccess: (val: boolean) => void;
    resetSuccessData: { user: UserProfile; pass: string } | null;
    setResetSuccessData: (val: { user: UserProfile; pass: string } | null) => void;
    isProcessing: boolean;
    isCopied: boolean;
    onSendResetEmail: () => void;
    onConfirmResetPassword: (e: React.FormEvent) => void;
    onCopyAccountInfo: () => void;
    onClose: () => void;
}

export function ResetPasswordModal({
    user,
    resetMode,
    setResetMode,
    newPassword,
    setNewPassword,
    generateRandomPassword,
    emailSentSuccess,
    setEmailSentSuccess,
    resetSuccessData,
    setResetSuccessData,
    isProcessing,
    isCopied,
    onSendResetEmail,
    onConfirmResetPassword,
    onCopyAccountInfo,
    onClose
}: ResetPasswordModalProps) {
    return (
        <ModalShell
            title="Đặt lại mật khẩu"
            subtitle="Gửi liên kết khôi phục hoặc cấp mật khẩu mới"
            icon={<KeyRound className="w-4 h-4" />}
            iconClassName="bg-amber-50 text-amber-700 border border-amber-200/80"
            maxWidthClass="max-w-md"
            onClose={onClose}
        >
            <div className="space-y-4">
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Nhân sự</span>
                        <span className="font-semibold text-slate-900 text-right">{user.full_name}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Email</span>
                        <span className="text-slate-700 truncate">{user.email}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Đơn vị</span>
                        <span className="font-medium text-blue-700 text-right">{user.store_name || 'Hệ thống'}</span>
                    </div>
                </div>

                <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 border border-slate-200/70 gap-1">
                    <button
                        type="button"
                        onClick={() => {
                            setResetMode('EMAIL');
                            setResetSuccessData(null);
                        }}
                        className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                            resetMode === 'EMAIL'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Gửi email</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setResetMode('DIRECT');
                            setEmailSentSuccess(false);
                        }}
                        className={`py-1.5 px-2.5 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                            resetMode === 'DIRECT'
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Cấp trực tiếp</span>
                    </button>
                </div>

                {resetMode === 'EMAIL' ? (
                    !emailSentSuccess ? (
                        <div className="space-y-4">
                            <p className="text-xs text-slate-600 leading-relaxed bg-blue-50/70 border border-blue-200/70 rounded-xl p-3">
                                Hệ thống sẽ gửi email chứa liên kết bảo mật đến <strong className="text-slate-900">{user.email}</strong> để nhân sự tự thiết lập mật khẩu mới.
                            </p>
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                                >
                                    Hủy
                                </button>
                                <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={onSendResetEmail}
                                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isProcessing ? 'Đang gửi...' : 'Gửi email khôi phục'}</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4 text-center py-2">
                            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <div className="space-y-1">
                                <h4 className="font-bold text-sm text-slate-900">Đã gửi email khôi phục</h4>
                                <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                                    Nhắc nhân sự kiểm tra hộp thư đến hoặc thư rác của <strong className="text-slate-900">{user.email}</strong>.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                            >
                                Đóng
                            </button>
                        </div>
                    )
                ) : !resetSuccessData ? (
                    <form onSubmit={onConfirmResetPassword} className="space-y-4">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="reset-new-password" className="text-xs font-semibold text-slate-700">
                                    Mật khẩu mới <span className="text-rose-600">*</span>
                                </label>
                                <button
                                    type="button"
                                    onClick={generateRandomPassword}
                                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                                >
                                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                                    <span>Tạo ngẫu nhiên</span>
                                </button>
                            </div>
                            <input
                                id="reset-new-password"
                                type="text"
                                required
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Nhập mật khẩu mới..."
                                className={`${inputClass} font-mono font-semibold`}
                            />
                            <p className="text-xs text-slate-500 mt-1.5">
                                Hiệu lực ngay sau khi xác nhận.
                            </p>
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                disabled={isProcessing || !newPassword.trim()}
                                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                                {isProcessing ? 'Đang cập nhật...' : 'Xác nhận đổi MK'}
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="space-y-4">
                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            <div className="text-xs">
                                <div className="font-bold text-emerald-900">Đã đặt lại mật khẩu thành công</div>
                                <div className="text-emerald-800 mt-0.5">
                                    Mật khẩu mới: <code className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-emerald-200">{resetSuccessData.pass}</code>
                                </div>
                            </div>
                        </div>
                        <div className="p-3 bg-slate-900 text-slate-200 rounded-xl text-xs font-mono leading-relaxed space-y-1">
                            <div className="text-slate-400 text-[11px] pb-1 border-b border-slate-800">
                                Nội dung gửi nhân sự
                            </div>
                            <div>Tài khoản: <span className="text-white font-semibold">{resetSuccessData.user.email}</span></div>
                            <div>Mật khẩu: <span className="text-amber-300 font-semibold">{resetSuccessData.pass}</span></div>
                            <div>Đơn vị: {resetSuccessData.user.store_name || 'Hệ thống'}</div>
                        </div>
                        <button
                            type="button"
                            onClick={onCopyAccountInfo}
                            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2"
                        >
                            {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            <span>{isCopied ? 'Đã sao chép nội dung' : 'Sao chép thông tin đăng nhập'}</span>
                        </button>
                    </div>
                )}
            </div>
        </ModalShell>
    );
}

interface EditUserModalProps {
    editUser: UserProfile;
    setEditUser: (user: UserProfile) => void;
    stores: StoreItem[];
    isProcessing: boolean;
    onSubmit: (e: React.FormEvent) => void;
    onClose: () => void;
}

export function EditUserModal({
    editUser,
    setEditUser,
    stores,
    isProcessing,
    onSubmit,
    onClose
}: EditUserModalProps) {
    const effectiveTier = getEffectiveAccountTier(editUser);

    return (
        <ModalShell
            title="Chỉnh sửa hồ sơ tài khoản"
            subtitle={editUser.email}
            icon={<Edit2 className="w-4 h-4" />}
            iconClassName="bg-blue-50 text-blue-700 border border-blue-200/80"
            onClose={onClose}
        >
            <form onSubmit={onSubmit} className="space-y-4">
                <div>
                    <label htmlFor="edit-full-name" className={labelClass}>
                        Họ và tên <span className="text-rose-600">*</span>
                    </label>
                    <input
                        id="edit-full-name"
                        type="text"
                        required
                        value={editUser.full_name}
                        onChange={(e) => setEditUser({ ...editUser, full_name: e.target.value })}
                        onBlur={() => setEditUser({ ...editUser, full_name: formatCapitalizeWords(editUser.full_name) })}
                        className={inputClass}
                    />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="edit-emp-id" className={labelClass}>Mã nhân viên</label>
                        <input
                            id="edit-emp-id"
                            type="text"
                            value={editUser.employee_id || ''}
                            onChange={(e) => setEditUser({ ...editUser, employee_id: e.target.value })}
                            className={`${inputClass} font-mono`}
                        />
                    </div>
                    <div>
                        <label htmlFor="edit-phone" className={labelClass}>Số điện thoại</label>
                        <input
                            id="edit-phone"
                            type="tel"
                            value={editUser.phone || ''}
                            onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })}
                            className={inputClass}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="edit-role" className={labelClass}>Vai trò</label>
                        <select
                            id="edit-role"
                            value={editUser.role}
                            onChange={(e) => setEditUser({ ...editUser, role: e.target.value as UserRole })}
                            className={inputClass}
                        >
                            <option value="ADMIN">Admin</option>
                            <option value="QUAN_LY">Quản lý ST</option>
                            <option value="TRUONG_CA">Trưởng ca</option>
                            <option value="NHAN_VIEN">Nhân viên kinh doanh</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="edit-status" className={labelClass}>Trạng thái</label>
                        <select
                            id="edit-status"
                            value={editUser.status}
                            onChange={(e) => setEditUser({ ...editUser, status: e.target.value as UserAccountStatus })}
                            className={inputClass}
                        >
                            <option value="ACTIVE">Hoạt động</option>
                            <option value="PENDING_APPROVAL">Chờ duyệt</option>
                            <option value="REJECTED">Tạm khóa / Từ chối</option>
                        </select>
                    </div>
                </div>

                <div>
                    <label htmlFor="edit-store" className={labelClass}>ST công tác</label>
                    <select
                        id="edit-store"
                        value={editUser.store_name || ''}
                        onChange={(e) => setEditUser({ ...editUser, store_name: e.target.value })}
                        className={inputClass}
                    >
                        <option value="">-- Chưa gán ST --</option>
                        {stores.map(st => (
                            <option key={st.id || st.code} value={st.name}>
                                {st.name} {st.code ? `(${st.code})` : ''}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="edit-tier" className={labelClass}>Hạng tài khoản</label>
                            <select
                                id="edit-tier"
                                value={effectiveTier}
                                onChange={(e) => {
                                    const nextTier = e.target.value as AccountTier;
                                    setEditUser({
                                        ...editUser,
                                        account_tier: nextTier,
                                        tier_expires_at: nextTier === 'BASIC' ? null : (editUser.tier_expires_at || null)
                                    });
                                }}
                                className={inputClass}
                            >
                                <option value="BASIC">Basic (Mặc định)</option>
                                <option value="VIP">VIP</option>
                                <option value="PREMIUM">Premium</option>
                            </select>
                        </div>

                        {effectiveTier !== 'BASIC' && (
                            <div>
                                <label htmlFor="edit-tier-exp" className={labelClass}>
                                    Ngày hết hạn (trống = vĩnh viễn)
                                </label>
                                <input
                                    id="edit-tier-exp"
                                    type="date"
                                    value={editUser.tier_expires_at ? editUser.tier_expires_at.slice(0, 10) : ''}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setEditUser({
                                            ...editUser,
                                            tier_expires_at: val ? `${val}T23:59:59.999Z` : null
                                        });
                                    }}
                                    className={`${inputClass} tabular-nums`}
                                />
                            </div>
                        )}
                    </div>

                    {effectiveTier !== 'BASIC' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-slate-500 mr-1">Chọn nhanh:</span>
                            {[
                                { label: 'Vĩnh viễn', days: 0 },
                                { label: '7 ngày', days: 7 },
                                { label: '30 ngày', days: 30 },
                                { label: '90 ngày', days: 90 },
                                { label: '365 ngày', days: 365 }
                            ].map(preset => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                        if (preset.days === 0) {
                                            setEditUser({ ...editUser, tier_expires_at: null });
                                        } else {
                                            const dt = new Date(Date.now() + preset.days * 86400000);
                                            const yyyy = dt.getFullYear();
                                            const mm = String(dt.getMonth() + 1).padStart(2, '0');
                                            const dd = String(dt.getDate()).padStart(2, '0');
                                            setEditUser({ ...editUser, tier_expires_at: `${yyyy}-${mm}-${dd}T23:59:59.999Z` });
                                        }
                                    }}
                                    className="px-2.5 py-1 rounded-md bg-white border border-slate-200 hover:border-blue-500 hover:text-blue-700 text-xs font-medium text-slate-700 transition-colors"
                                >
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                        Hủy
                    </button>
                    <button
                        type="submit"
                        disabled={isProcessing}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                        {isProcessing ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </button>
                </div>
            </form>
        </ModalShell>
    );
}

interface CreateUserFormState {
    full_name: string;
    email: string;
    password: string;
    role: UserRole;
    store_name: string;
    employee_id: string;
    phone: string;
}

interface CreateUserModalProps {
    form: CreateUserFormState;
    setForm: (next: CreateUserFormState) => void;
    onEmployeeIdChange: (empId: string) => void;
    matchedEmpInfo: string | null;
    stores: StoreItem[];
    isProcessing: boolean;
    onSubmit: (e: React.FormEvent) => void;
    onClose: () => void;
}

export function CreateUserModal({
    form,
    setForm,
    onEmployeeIdChange,
    matchedEmpInfo,
    stores,
    isProcessing,
    onSubmit,
    onClose
}: CreateUserModalProps) {
    return (
        <ModalShell
            title="Thêm tài khoản mới"
            subtitle="Kích hoạt ngay không cần chờ xét duyệt"
            icon={<UserPlus className="w-4 h-4" />}
            iconClassName="bg-emerald-50 text-emerald-700 border border-emerald-200/80"
            onClose={onClose}
        >
            <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="create-emp-id" className={labelClass}>Mã nhân viên</label>
                        <input
                            id="create-emp-id"
                            type="text"
                            value={form.employee_id}
                            onChange={(e) => onEmployeeIdChange(e.target.value)}
                            placeholder="VD: 260732"
                            className={`${inputClass} font-mono font-semibold text-blue-700`}
                        />
                    </div>
                    <div>
                        <label htmlFor="create-phone" className={labelClass}>Số điện thoại</label>
                        <input
                            id="create-phone"
                            type="tel"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value })}
                            placeholder="0901234567"
                            className={inputClass}
                        />
                    </div>
                </div>

                {matchedEmpInfo && (
                    <div className="px-3 py-2 bg-emerald-50 border border-emerald-200/80 rounded-lg text-xs font-medium text-emerald-800 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                        <span>{matchedEmpInfo}</span>
                    </div>
                )}

                <div>
                    <label htmlFor="create-full-name" className={labelClass}>
                        Họ và tên <span className="text-rose-600">*</span>
                    </label>
                    <input
                        id="create-full-name"
                        type="text"
                        required
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        onBlur={() => setForm({ ...form, full_name: formatCapitalizeWords(form.full_name) })}
                        placeholder="VD: Nguyễn Văn A"
                        className={inputClass}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="create-email" className={labelClass}>
                            Email đăng nhập <span className="text-rose-600">*</span>
                        </label>
                        <input
                            id="create-email"
                            type="email"
                            required
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value })}
                            placeholder="nva@company.com"
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor="create-password" className={labelClass}>
                            Mật khẩu khởi tạo <span className="text-rose-600">*</span>
                        </label>
                        <input
                            id="create-password"
                            type="text"
                            required
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            className={`${inputClass} font-mono font-semibold`}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                        <label htmlFor="create-role" className={labelClass}>Vai trò</label>
                        <select
                            id="create-role"
                            value={form.role}
                            onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                            className={inputClass}
                        >
                            <option value="ADMIN">Admin</option>
                            <option value="QUAN_LY">Quản lý ST</option>
                            <option value="TRUONG_CA">Trưởng ca</option>
                            <option value="NHAN_VIEN">Nhân viên kinh doanh</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="create-store" className={labelClass}>ST công tác</label>
                        <select
                            id="create-store"
                            value={form.store_name}
                            onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                            className={inputClass}
                        >
                            {stores.map(st => (
                                <option key={st.id || st.code} value={st.name}>
                                    {st.name} {st.code ? `(${st.code})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                        Hủy
                    </button>
                    <button
                        type="submit"
                        disabled={isProcessing}
                        className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                        {isProcessing ? 'Đang tạo...' : 'Tạo tài khoản'}
                    </button>
                </div>
            </form>
        </ModalShell>
    );
}

interface ConfirmActionModalProps {
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    processingLabel: string;
    variant: 'danger' | 'warning';
    isProcessing: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

export function ConfirmActionModal({
    title,
    description,
    confirmLabel,
    processingLabel,
    variant,
    isProcessing,
    onConfirm,
    onClose
}: ConfirmActionModalProps) {
    const isDanger = variant === 'danger';
    return (
        <ModalShell
            title={title}
            icon={isDanger ? <Trash2 className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
            iconClassName={isDanger ? 'bg-rose-50 text-rose-600 border border-rose-200/80' : 'bg-amber-50 text-amber-700 border border-amber-200/80'}
            maxWidthClass="max-w-sm"
            onClose={onClose}
        >
            <div className="space-y-5">
                <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
                <div className="flex items-center justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                        Hủy
                    </button>
                    <button
                        type="button"
                        disabled={isProcessing}
                        onClick={onConfirm}
                        className={`px-4 py-2 rounded-lg text-white text-xs font-semibold transition-colors disabled:opacity-50 ${
                            isDanger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-amber-600 hover:bg-amber-700'
                        }`}
                    >
                        {isProcessing ? processingLabel : confirmLabel}
                    </button>
                </div>
            </div>
        </ModalShell>
    );
}

interface SqlSetupModalProps {
    isSqlCopied: boolean;
    onCopySql: () => void;
    onCloseAndReload: () => void;
}

export function SqlSetupModal({ isSqlCopied, onCopySql, onCloseAndReload }: SqlSetupModalProps) {
    return (
        <ModalShell
            title="Cấu trúc SQL Supabase"
            subtitle="Đồng bộ bảng user_profiles đa thiết bị (Chỉ Admin)"
            icon={<Database className="w-4 h-4" />}
            iconClassName="bg-slate-100 text-slate-700 border border-slate-200"
            maxWidthClass="max-w-2xl"
            onClose={onCloseAndReload}
        >
            <div className="space-y-4">
                <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                    <li>Nhấn <strong className="text-slate-900">Sao chép mã SQL</strong> bên dưới.</li>
                    <li>Mở Supabase Dashboard và vào <strong className="text-slate-900">SQL Editor</strong>.</li>
                    <li>Dán đoạn mã và nhấn <strong className="text-slate-900">Run</strong> để khởi tạo hoặc cập nhật bảng.</li>
                </ol>

                <div className="relative">
                    <pre className="p-4 bg-slate-950 text-emerald-300 font-mono text-[11px] rounded-xl max-h-64 overflow-y-auto leading-relaxed border border-slate-800 select-all">
                        {AUTH_SYSTEM_SQL}
                    </pre>
                    <button
                        type="button"
                        onClick={onCopySql}
                        className="absolute top-2.5 right-2.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors inline-flex items-center gap-1.5 border border-slate-700"
                    >
                        {isSqlCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{isSqlCopied ? 'Đã sao chép' : 'Sao chép SQL'}</span>
                    </button>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-100">
                    <button
                        type="button"
                        onClick={onCloseAndReload}
                        className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                    >
                        Đóng &amp; tải lại
                    </button>
                </div>
            </div>
        </ModalShell>
    );
}
