import { supabase } from './supabase';
import { formatCapitalizeWords } from './formatters';
import type { UserActiveSessions } from './deviceSessionService';
export { SQL_ADD_ACTIVE_SESSIONS_COLUMN } from './deviceSessionService';

export type UserRole = 'ADMIN' | 'QUAN_LY' | 'TRUONG_CA' | 'NHAN_VIEN';
export type UserAccountStatus = 'PENDING_ONBOARDING' | 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED';
export type AccountTier = 'BASIC' | 'VIP' | 'PREMIUM';

export const ACCOUNT_TIER_LABELS: Record<AccountTier, string> = {
    BASIC: 'Basic',
    VIP: 'VIP',
    PREMIUM: 'Premium'
};

export function normalizeAccountTier(tier?: string | null): AccountTier {
    const upper = String(tier || '').trim().toUpperCase();
    if (upper === 'VIP' || upper === 'PREMIUM') return upper;
    return 'BASIC';
}

export function isAccountTierExpired(tier?: AccountTier | string | null, expiresAt?: string | null): boolean {
    const normalized = normalizeAccountTier(tier);
    if (normalized === 'BASIC' || !expiresAt) return false;
    const expTime = new Date(expiresAt).getTime();
    if (Number.isNaN(expTime)) return false;
    return expTime <= Date.now();
}

export function getEffectiveAccountTier(user?: { account_tier?: AccountTier | string | null; tier_expires_at?: string | null } | null): AccountTier {
    if (!user) return 'BASIC';
    const normalized = normalizeAccountTier(user.account_tier);
    if (isAccountTierExpired(normalized, user.tier_expires_at)) {
        return 'BASIC';
    }
    return normalized;
}

export interface UserProfile {
    id: string;
    auth_user_id?: string;
    email: string;
    employee_id: string;
    full_name: string;
    phone?: string;
    store_name: string;
    accessible_stores?: string[];
    role: UserRole;
    role_title: string;
    department?: string;
    status: UserAccountStatus;
    password?: string;
    rejection_reason?: string;
    is_guest?: boolean;
    guest_expires_at?: string;
    account_tier?: AccountTier;
    tier_expires_at?: string | null;
    active_sessions?: UserActiveSessions;
    last_login_at?: string | null;
    login_count?: number;
    created_at: string;
    updated_at: string;
}

export interface UserApprovalRequest {
    id: string;
    user_id: string;
    full_name: string;
    email: string;
    phone?: string;
    employee_id?: string;
    requested_role: UserRole;
    department?: string;
    store_name: string;
    is_new_store: boolean;
    new_store_code?: string;
    new_store_address?: string;
    assigned_approver_role: 'ADMIN' | 'QUAN_LY';
    approver_store_name?: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    reviewed_by?: string;
    review_note?: string;
    reviewed_at?: string;
    created_at: string;
}

export interface SystemNotification {
    id: string;
    target_role: 'ADMIN' | 'QUAN_LY' | 'ALL' | 'USER';
    target_user_id?: string;
    target_store_name?: string;
    title: string;
    message: string;
    type: 'APPROVAL_REQUEST' | 'APPROVAL_RESULT' | 'SYSTEM_ALERT';
    link_path?: string;
    is_read: boolean;
    created_at: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
    ADMIN: 'Quản trị viên (Admin)',
    QUAN_LY: 'Quản Lý',
    TRUONG_CA: 'Trưởng Ca',
    NHAN_VIEN: 'Nhân Viên'
};

const LOCAL_STORAGE_PROFILES_KEY = 'saleshub_user_profiles_v1';
const LOCAL_STORAGE_REQUESTS_KEY = 'saleshub_approval_requests_v1';
const LOCAL_STORAGE_NOTIFS_KEY = 'saleshub_notifications_v1';

// SQL Script tạo bảng Supabase cho hệ thống tài khoản & xét duyệt
export const AUTH_SYSTEM_SQL = `-- Bảng 1: Hồ sơ người dùng SalesHub
CREATE TABLE IF NOT EXISTS public.user_profiles (
    id TEXT PRIMARY KEY,
    auth_user_id UUID,
    email TEXT UNIQUE NOT NULL,
    employee_id TEXT,
    full_name TEXT NOT NULL,
    phone TEXT,
    store_name TEXT NOT NULL DEFAULT '',
    accessible_stores JSONB DEFAULT '[]'::jsonb,
    role TEXT NOT NULL DEFAULT 'NHAN_VIEN',
    status TEXT NOT NULL DEFAULT 'PENDING_ONBOARDING',
    password TEXT,
    rejection_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tự động thêm cột accessible_stores nếu bảng đã tồn tại từ trước
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS accessible_stores JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS department TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS is_guest BOOLEAN DEFAULT false;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS guest_expires_at TIMESTAMPTZ;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS account_tier TEXT NOT NULL DEFAULT 'BASIC';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS tier_expires_at TIMESTAMPTZ DEFAULT NULL;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS active_sessions JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0;
ALTER TABLE public.user_approval_requests ADD COLUMN IF NOT EXISTS department TEXT;
ALTER TABLE public.employees ADD COLUMN IF NOT EXISTS department TEXT;

-- Bảng 2: Yêu cầu xét duyệt tài khoản & ST
CREATE TABLE IF NOT EXISTS public.user_approval_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    employee_id TEXT,
    requested_role TEXT NOT NULL DEFAULT 'NHAN_VIEN',
    store_name TEXT NOT NULL,
    is_new_store BOOLEAN NOT NULL DEFAULT false,
    new_store_code TEXT,
    new_store_address TEXT,
    assigned_approver_role TEXT NOT NULL DEFAULT 'ADMIN',
    approver_store_name TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING',
    reviewed_by TEXT,
    review_note TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Bảng 3: Thông báo hệ thống & xét duyệt
CREATE TABLE IF NOT EXISTS public.system_notifications (
    id TEXT PRIMARY KEY,
    target_role TEXT NOT NULL DEFAULT 'ADMIN',
    target_user_id TEXT,
    target_store_name TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'APPROVAL_REQUEST',
    link_path TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Bật RLS và phân quyền truy cập
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all user_profiles" ON public.user_profiles;
CREATE POLICY "Allow all user_profiles" ON public.user_profiles FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow all user_approval_requests" ON public.user_approval_requests;
CREATE POLICY "Allow all user_approval_requests" ON public.user_approval_requests FOR ALL USING (true);

DROP POLICY IF EXISTS "Allow all system_notifications" ON public.system_notifications;
CREATE POLICY "Allow all system_notifications" ON public.system_notifications FOR ALL USING (true);
`;

export const SQL_ADD_ACCESSIBLE_STORES_COLUMN = `ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS accessible_stores JSONB DEFAULT '[]'::jsonb;`;

export const SQL_ADD_ACCOUNT_TIER_COLUMNS = `-- Thêm cột phân hạng tài khoản (Basic / VIP / Premium) & thời hạn hết hạn
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS account_tier TEXT NOT NULL DEFAULT 'BASIC';
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS tier_expires_at TIMESTAMPTZ DEFAULT NULL;`;

/**
 * Kiểm tra xem bảng user_profiles trên Supabase đã có cột accessible_stores (JSONB) chưa
 */
export async function checkSupabaseStoreColumnStatus(): Promise<{
    hasNativeColumn: boolean;
    error?: string;
}> {
    try {
        const { error } = await supabase
            .from('user_profiles')
            .select('accessible_stores')
            .limit(1);

        if (error) {
            return { hasNativeColumn: false, error: error.message };
        }
        return { hasNativeColumn: true };
    } catch (err: any) {
        return { hasNativeColumn: false, error: err.message || String(err) };
    }
}

/**
 * Helper phân tích dữ liệu UserProfile thô từ Supabase hoặc LocalStorage,
 * giải mã danh sách accessible_stores cả dạng mảng JSONB gốc lẫn chuỗi fallback __STORES__:[...]
 */
export function parseRawUserProfile(item: any): UserProfile {
    let accessibleStores: string[] = [];

    // 1. Nếu có cột accessible_stores dạng mảng hoặc chuỗi JSON
    if (Array.isArray(item.accessible_stores) && item.accessible_stores.length > 0) {
        accessibleStores = item.accessible_stores;
    } else if (typeof item.accessible_stores === 'string' && item.accessible_stores.trim()) {
        try {
            const parsed = JSON.parse(item.accessible_stores);
            if (Array.isArray(parsed) && parsed.length > 0) {
                accessibleStores = parsed;
            }
        } catch {
            accessibleStores = [item.accessible_stores];
        }
    }

    // 2. Nếu chưa có, giải mã fallback từ rejection_reason (__STORES__:[...])
    if (accessibleStores.length === 0 && typeof item.rejection_reason === 'string' && item.rejection_reason.startsWith('__STORES__:')) {
        try {
            const parsed = JSON.parse(item.rejection_reason.slice(11));
            if (Array.isArray(parsed) && parsed.length > 0) {
                accessibleStores = parsed;
            }
        } catch (e) {
            console.warn('Lỗi phân tích fallback __STORES__:', e);
        }
    }

    // 3. Nếu vẫn rỗng, mặc định là ST đăng ký gốc
    if (accessibleStores.length === 0 && item.store_name) {
        accessibleStores = [item.store_name];
    }

    // Làm sạch rejection_reason (không để lộ chuỗi __STORES__: ra ngoài giao diện)
    let cleanRejection = item.rejection_reason;
    if (typeof cleanRejection === 'string' && cleanRejection.startsWith('__STORES__:')) {
        cleanRejection = undefined;
    }

    // 4. Giải mã active_sessions nếu có
    let activeSessions: UserActiveSessions | undefined = undefined;
    if (item.active_sessions) {
        if (typeof item.active_sessions === 'object') {
            activeSessions = item.active_sessions;
        } else if (typeof item.active_sessions === 'string' && item.active_sessions.trim()) {
            try {
                activeSessions = JSON.parse(item.active_sessions);
            } catch {
                activeSessions = undefined;
            }
        }
    }

    const rawTier = normalizeAccountTier(item.account_tier);
    const tierExpired = isAccountTierExpired(rawTier, item.tier_expires_at);
    const effectiveTier: AccountTier = tierExpired ? 'BASIC' : rawTier;

    return {
        id: item.id,
        auth_user_id: item.auth_user_id,
        email: item.email,
        employee_id: item.employee_id || '',
        full_name: item.full_name,
        phone: item.phone || '',
        store_name: item.store_name || '',
        accessible_stores: accessibleStores,
        role: item.role as UserRole,
        role_title: ROLE_LABELS[item.role as UserRole] || 'Người dùng',
        department: item.department || '',
        status: item.status as UserAccountStatus,
        password: item.password,
        rejection_reason: cleanRejection,
        is_guest: item.is_guest,
        guest_expires_at: item.guest_expires_at,
        account_tier: effectiveTier,
        tier_expires_at: tierExpired ? null : (item.tier_expires_at || null),
        active_sessions: activeSessions,
        last_login_at: item.last_login_at || null,
        login_count: typeof item.login_count === 'number' ? item.login_count : (Number(item.login_count) || 0),
        created_at: item.created_at || new Date().toISOString(),
        updated_at: item.updated_at || new Date().toISOString()
    };
}

// ==========================================
// TÀI KHOẢN MẪU ĐỂ TEST NHANH (DEMO ACCOUNTS)
// ==========================================
export const DEMO_USERS: UserProfile[] = [
    {
        id: 'usr_admin_01',
        email: 'admin@saleshub.vn',
        employee_id: 'ADMIN01',
        full_name: 'Quản Trị Viên Hệ Thống',
        phone: '0901234567',
        store_name: 'Hệ Thống SalesHub',
        role: 'ADMIN',
        role_title: 'Quản trị viên (Admin)',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 'usr_ql_01',
        email: 'quanly.vta@saleshub.vn',
        employee_id: 'QL9999',
        full_name: 'Trần Văn Quản Lý',
        phone: '0988776655',
        store_name: 'AAR_HCM_TTN - 290 Trương Công Định',
        role: 'QUAN_LY',
        role_title: 'Quản lý ST',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 'usr_tc_01',
        email: 'truongca.vta@saleshub.vn',
        employee_id: 'TC8888',
        full_name: 'Lê Hoàng Trưởng Ca',
        phone: '0977665544',
        store_name: 'AAR_HCM_TTN - 290 Trương Công Định',
        role: 'TRUONG_CA',
        role_title: 'Trưởng Ca',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    },
    {
        id: 'usr_nv_01',
        email: 'nhanvien.loan@saleshub.vn',
        employee_id: '260732',
        full_name: 'Nguyễn Thị Hồng Loan',
        phone: '0966554433',
        store_name: 'AAR_HCM_TTN - 290 Trương Công Định',
        role: 'NHAN_VIEN',
        role_title: 'Nhân viên kinh doanh',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    }
];

// Helper lưu/đọc LocalStorage
function getLocalProfiles(): UserProfile[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_PROFILES_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                // Lọc bỏ triệt để các tài khoản mẫu cũ nếu người dùng từng lưu vào local cache
                const demoIds = new Set(['usr_ql_01', 'usr_tc_01', 'usr_nv_01']);
                const demoEmails = new Set([
                    'quanly.vta@saleshub.vn',
                    'truongca.vta@saleshub.vn',
                    'nhanvien.loan@saleshub.vn'
                ]);
                return parsed.filter(u => !demoIds.has(u.id) && !demoEmails.has(u.email?.toLowerCase()));
            }
        }
    } catch (e) {
        console.warn('Lỗi đọc local profiles:', e);
    }
    return [];
}

function saveLocalProfiles(profiles: UserProfile[]) {
    try {
        localStorage.setItem(LOCAL_STORAGE_PROFILES_KEY, JSON.stringify(profiles));
    } catch (e) {
        console.warn('Lỗi lưu local profiles:', e);
    }
}

function getLocalRequests(): UserApprovalRequest[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_REQUESTS_KEY);
        if (raw) {
            return JSON.parse(raw);
        }
    } catch (e) {
        console.warn('Lỗi đọc local requests:', e);
    }
    return [];
}

function saveLocalRequests(requests: UserApprovalRequest[]) {
    try {
        localStorage.setItem(LOCAL_STORAGE_REQUESTS_KEY, JSON.stringify(requests));
    } catch (e) {
        console.warn('Lỗi lưu local requests:', e);
    }
}

function getLocalNotifications(): SystemNotification[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_NOTIFS_KEY);
        if (raw) {
            return JSON.parse(raw);
        }
    } catch (e) {
        console.warn('Lỗi đọc local notifs:', e);
    }
    return [];
}

function saveLocalNotifications(notifs: SystemNotification[]) {
    try {
        localStorage.setItem(LOCAL_STORAGE_NOTIFS_KEY, JSON.stringify(notifs));
    } catch (e) {
        console.warn('Lỗi lưu local notifs:', e);
    }
}

// ==========================================
// 1. TÌM VÀ ĐỒNG BỘ USER PROFILE
// ==========================================
export async function getUserProfile(userIdOrEmail: string): Promise<UserProfile | null> {
    const key = userIdOrEmail.trim().toLowerCase();
    const isKeywordAdmin = key === 'admin';

    // 1. Thử lấy từ Supabase
    try {
        const orClause = isKeywordAdmin
            ? `id.eq.${userIdOrEmail},email.ilike.${key},employee_id.ilike.${key},email.ilike.admin@saleshub.vn,employee_id.ilike.ADMIN01`
            : `id.eq.${userIdOrEmail},email.ilike.${key},employee_id.ilike.${key}`;

        const { data, error } = await supabase
            .from('user_profiles')
            .select('*')
            .or(orClause)
            .limit(1);

        if (!error && data && data.length > 0) {
            return parseRawUserProfile(data[0]);
        }
    } catch {
        // Fallback sang local cache
    }

    // 2. Fallback sang local cache
    const locals = getLocalProfiles();
    const found = locals.find(u =>
        u.id === userIdOrEmail ||
        u.email.toLowerCase() === key ||
        u.employee_id.toLowerCase() === key ||
        (isKeywordAdmin && (u.email.toLowerCase() === 'admin@saleshub.vn' || u.employee_id.toUpperCase() === 'ADMIN01'))
    );
    if (found) return found;

    // 3. Fallback sang DEMO_USERS nếu gõ "admin"
    if (isKeywordAdmin) {
        const demoAdmin = DEMO_USERS.find(d => d.role === 'ADMIN');
        if (demoAdmin) return demoAdmin;
    }

    return null;
}

/**
 * Kiểm tra xem Mã nhân viên đã được đăng ký tài khoản trong hệ thống (user_profiles) trước đó chưa.
 * Lưu ý: Chỉ kiểm tra trong user_profiles (tài khoản đã đăng ký), không chặn bảng employees (danh sách nhân sự ST để auto-fill).
 */
export async function checkEmployeeIdAlreadyRegistered(
    employeeId: string
): Promise<{ exists: boolean; existingProfile?: UserProfile }> {
    const cleanId = (employeeId || '').trim();
    if (!cleanId) return { exists: false };

    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('*')
            .ilike('employee_id', cleanId)
            .limit(1);

        if (!error && data && data.length > 0) {
            return { exists: true, existingProfile: parseRawUserProfile(data[0]) };
        }
    } catch {
        // Fallback sang local cache nếu offline
    }

    const locals = getLocalProfiles();
    const localMatch = locals.find(
        (u) => (u.employee_id || '').trim().toLowerCase() === cleanId.toLowerCase()
    );
    if (localMatch) {
        return { exists: true, existingProfile: localMatch };
    }

    return { exists: false };
}

// ==========================================
// ==========================================
// 2. TẠO HỒ SƠ SAU KHI ĐĂNG KÝ
// ==========================================
export async function createUserProfile(params: {
    email: string;
    full_name: string;
    employee_id?: string;
    phone?: string;
    auth_user_id?: string;
    password?: string;
    role?: UserRole;
    department?: string;
    store_name?: string;
    status?: UserAccountStatus;
}): Promise<UserProfile> {
    const role = params.role || 'NHAN_VIEN';
    let finalFullName = formatCapitalizeWords(params.full_name);
    let finalDept = params.department?.trim() || '';

    // TRƯỜNG HỢP USER ĐĂNG KÝ TRÙNG VỚI USER ĐÃ KHAI BÁO TRONG ST:
    // Mặc định sử dụng thông tin họ tên & bộ phận theo hệ thống đã lưu trước!
    if (params.employee_id?.trim()) {
        try {
            const { data: matchedEmp } = await supabase
                .from('employees')
                .select('*')
                .eq('employee_id', params.employee_id.trim())
                .maybeSingle();

            if (matchedEmp && matchedEmp.full_name?.trim()) {
                finalFullName = formatCapitalizeWords(matchedEmp.full_name);
                if (!finalDept) {
                    finalDept = (matchedEmp.role || matchedEmp.job_title || matchedEmp.department || '').trim();
                }
            }
        } catch (e) {
            console.warn('Lỗi kiểm tra nhân viên khi createUserProfile:', e);
        }
    }

    const newProfile: UserProfile = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        auth_user_id: params.auth_user_id,
        email: params.email.trim().toLowerCase(),
        employee_id: params.employee_id?.trim() || '',
        full_name: finalFullName,
        phone: params.phone?.trim() || '',
        store_name: params.store_name || '',
        role,
        role_title: ROLE_LABELS[role] || 'Nhân Viên',
        department: finalDept,
        status: params.status || 'PENDING_APPROVAL',
        password: params.password || '123456',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
    };

    // 1. Lưu local cache
    const profiles = getLocalProfiles();
    const existingIndex = profiles.findIndex(p => p.email === newProfile.email);
    if (existingIndex >= 0) {
        profiles[existingIndex] = { ...profiles[existingIndex], ...newProfile, id: profiles[existingIndex].id };
    } else {
        profiles.push(newProfile);
    }
    saveLocalProfiles(profiles);

    // 2. Cố gắng ghi lên Supabase
    try {
        const payload: any = {
            id: newProfile.id,
            email: newProfile.email,
            auth_user_id: newProfile.auth_user_id,
            employee_id: newProfile.employee_id,
            full_name: newProfile.full_name,
            phone: newProfile.phone,
            store_name: newProfile.store_name,
            role: newProfile.role,
            status: newProfile.status,
            password: newProfile.password,
            department: newProfile.department || null,
            updated_at: new Date().toISOString()
        };

        const { error: upsertErr } = await supabase
            .from('user_profiles')
            .upsert(payload, { onConflict: 'email' });

        if (upsertErr) {
            // Safe fallback nếu chưa có cột department trong bảng user_profiles
            delete payload.department;
            await supabase
                .from('user_profiles')
                .upsert(payload, { onConflict: 'email' });
        }
    } catch {
        // Safe fallback
    }

    return newProfile;
}

// ==========================================
// 3. GỬI YÊU CẦU XÉT DUYỆT ONBOARDING
// (Chọn ST + Chọn Role + Gợi ý ST mới)
// ==========================================
export async function submitOnboardingRequest(params: {
    user: UserProfile;
    requested_role: UserRole;
    store_name: string;
    is_new_store: boolean;
    new_store_code?: string;
    new_store_address?: string;
    phone?: string;
    employee_id?: string;
    department?: string;
}): Promise<{ success: boolean; request: UserApprovalRequest; error?: string }> {
    try {
        const { user, requested_role, store_name, is_new_store, new_store_code, new_store_address, phone, employee_id, department } = params;

        // Phân quyền xét duyệt:
        // - QL / TC / ST mới -> Giao ADMIN phê duyệt
        // - NV vào ST đã có -> Giao Quản lý ST (QL) và Admin cùng nắm
        const assigned_approver_role: 'ADMIN' | 'QUAN_LY' = (requested_role === 'NHAN_VIEN' && !is_new_store)
            ? 'QUAN_LY'
            : 'ADMIN';

        let finalFullName = formatCapitalizeWords(user.full_name);
        const cleanEmpId = (employee_id || user.employee_id || '').trim();
        if (cleanEmpId) {
            try {
                const { data: matchedEmp } = await supabase
                    .from('employees')
                    .select('*')
                    .eq('employee_id', cleanEmpId)
                    .maybeSingle();
                if (matchedEmp && matchedEmp.full_name?.trim()) {
                    finalFullName = formatCapitalizeWords(matchedEmp.full_name);
                }
            } catch (e) {
                console.warn('Lỗi kiểm tra matchedEmp trong submitOnboardingRequest:', e);
            }
        }

        const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const approvalRequest: UserApprovalRequest = {
            id: requestId,
            user_id: user.id,
            full_name: finalFullName,
            email: user.email,
            phone: phone || user.phone || '',
            employee_id: employee_id || user.employee_id || '',
            department: department || user.department || '',
            requested_role,
            store_name,
            is_new_store,
            new_store_code,
            new_store_address,
            assigned_approver_role,
            approver_store_name: assigned_approver_role === 'QUAN_LY' ? store_name : undefined,
            status: 'PENDING',
            created_at: new Date().toISOString()
        };

        // 1. Cập nhật trạng thái người dùng -> PENDING_APPROVAL
        const updatedUser: UserProfile = {
            ...user,
            full_name: finalFullName,
            phone: phone || user.phone,
            employee_id: employee_id || user.employee_id,
            department: department || user.department,
            store_name,
            role: requested_role,
            role_title: ROLE_LABELS[requested_role],
            status: 'PENDING_APPROVAL',
            updated_at: new Date().toISOString()
        };

        // Lưu local user profile
        const profiles = getLocalProfiles();
        const uIdx = profiles.findIndex(p => p.id === user.id || p.email === user.email);
        if (uIdx >= 0) profiles[uIdx] = updatedUser;
        else profiles.push(updatedUser);
        saveLocalProfiles(profiles);

        // Lưu local request
        const requests = getLocalRequests();
        const existingReqIdx = requests.findIndex(r => r.user_id === user.id || r.email === user.email);
        if (existingReqIdx >= 0) {
            requests[existingReqIdx] = approvalRequest;
        } else {
            requests.unshift(approvalRequest);
        }
        saveLocalRequests(requests);

        // 2. Tạo thông báo notify
        // Luôn luôn tạo 1 thông báo cho ADMIN để Admin nắm toàn quyền xét duyệt hệ thống
        const notifications: SystemNotification[] = [];

        const adminNotifId = `notif_adm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const adminTitle = is_new_store
            ? `Yêu cầu mở ST mới: ${store_name} (${ROLE_LABELS[requested_role]})`
            : `Yêu cầu tài khoản mới: ${user.full_name} (${ROLE_LABELS[requested_role]} - ${store_name})`;
        const adminMsg = `${user.full_name} (${user.email}) vừa đăng ký vai trò [${ROLE_LABELS[requested_role]}] tại ${store_name}.${is_new_store ? ' Kèm đề xuất thêm mới ST này.' : ''}`;

        notifications.push({
            id: adminNotifId,
            target_role: 'ADMIN',
            title: adminTitle,
            message: adminMsg,
            type: 'APPROVAL_REQUEST',
            link_path: '/quan-tri-he-thong',
            is_read: false,
            created_at: new Date().toISOString()
        });

        // Nếu là NV đăng ký vào ST cụ thể, gửi thêm 1 thông báo cho Quản lý ST
        if (assigned_approver_role === 'QUAN_LY') {
            const qlNotifId = `notif_ql_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
            notifications.push({
                id: qlNotifId,
                target_role: 'QUAN_LY',
                target_store_name: store_name,
                title: `Nhân viên mới đăng ký vào ST: ${user.full_name}`,
                message: `Nhân sự ${user.full_name} (${user.email}) đã đăng ký tài khoản Nhân viên kinh doanh tại ST ${store_name}. Vui lòng xác nhận xét duyệt.`,
                type: 'APPROVAL_REQUEST',
                link_path: '/cau-hinh-sieu-thi-nhan-vien',
                is_read: false,
                created_at: new Date().toISOString()
            });
        }

        const notifs = getLocalNotifications();
        for (const n of notifications) {
            notifs.unshift(n);
        }
        saveLocalNotifications(notifs);

        // 3. Ghi lên Supabase Cloud (Đảm bảo có ID để không bị lỗi Not-Null Constraint)
        try {
            const reqRes = await supabase.from('user_approval_requests').upsert({
                id: approvalRequest.id,
                user_id: user.id,
                full_name: approvalRequest.full_name,
                email: approvalRequest.email,
                phone: approvalRequest.phone || '',
                employee_id: approvalRequest.employee_id || '',
                requested_role: approvalRequest.requested_role,
                store_name: approvalRequest.store_name,
                is_new_store: approvalRequest.is_new_store,
                new_store_code: approvalRequest.new_store_code || '',
                new_store_address: approvalRequest.new_store_address || '',
                assigned_approver_role: approvalRequest.assigned_approver_role,
                approver_store_name: approvalRequest.approver_store_name || '',
                status: 'PENDING',
                created_at: approvalRequest.created_at
            }, { onConflict: 'id' });

            if (reqRes.error) {
                console.warn('Cảnh báo ghi user_approval_requests Supabase:', reqRes.error.message);
            }

            for (const notif of notifications) {
                const notifRes = await supabase.from('system_notifications').insert({
                    id: notif.id,
                    target_role: notif.target_role,
                    target_store_name: notif.target_store_name || null,
                    title: notif.title,
                    message: notif.message,
                    type: notif.type,
                    link_path: notif.link_path,
                    is_read: false,
                    created_at: notif.created_at
                });
                if (notifRes.error) {
                    console.warn('Cảnh báo ghi system_notifications Supabase:', notifRes.error.message);
                }
            }

            await supabase.from('user_profiles').update({
                phone: updatedUser.phone,
                employee_id: updatedUser.employee_id,
                store_name: updatedUser.store_name,
                role: updatedUser.role,
                status: 'PENDING_APPROVAL',
                updated_at: new Date().toISOString()
            }).or(`id.eq.${user.id},email.eq.${user.email}`);
        } catch (e) {
            console.warn('Lỗi ghi Supabase onboarding:', e);
        }

        return { success: true, request: approvalRequest };
    } catch (err: any) {
        console.error('Lỗi submitOnboardingRequest:', err);
        return { success: false, request: null as any, error: err.message || String(err) };
    }
}

// ==========================================
// 4. LẤY DANH SÁCH YÊU CẦU XÉT DUYỆT
// ==========================================
export async function fetchApprovalRequests(filter?: {
    approverRole?: 'ADMIN' | 'QUAN_LY';
    storeName?: string;
    status?: 'PENDING' | 'APPROVED' | 'REJECTED';
}): Promise<UserApprovalRequest[]> {
    let cloudRequests: UserApprovalRequest[] = [];
    try {
        let query = supabase.from('user_approval_requests').select('*').order('created_at', { ascending: false });

        if (filter?.status) {
            query = query.eq('status', filter.status);
        }
        // NẾU LÀ QUẢN LÝ (QUAN_LY): Chỉ lọc các yêu cầu giao cho Quản lý của ST đó
        if (filter?.approverRole === 'QUAN_LY') {
            query = query.eq('assigned_approver_role', 'QUAN_LY');
            if (filter.storeName) {
                query = query.eq('approver_store_name', filter.storeName);
            }
        }
        // NẾU LÀ ADMIN: Admin có quyền tối cao xem và phê duyệt TẤT CẢ các yêu cầu!

        const { data, error } = await query;
        if (!error && data) {
            cloudRequests = data as UserApprovalRequest[];
        }
    } catch (e) {
        console.warn('Lỗi fetchApprovalRequests Supabase:', e);
    }

    // Fallback & Merge cùng LocalStorage
    let localRequests = getLocalRequests();
    if (filter?.status) {
        localRequests = localRequests.filter(r => r.status === filter.status);
    }
    if (filter?.approverRole === 'QUAN_LY') {
        localRequests = localRequests.filter(r => r.assigned_approver_role === 'QUAN_LY' && (!filter.storeName || r.approver_store_name === filter.storeName));
    }

    const cloudIds = new Set(cloudRequests.map(r => r.id));
    const merged = [...cloudRequests, ...localRequests.filter(l => !cloudIds.has(l.id))];
    saveLocalRequests(merged);
    return merged;
}

// ==========================================
// 5. PHÊ DUYỆT HOẶC TỪ CHỐI YÊU CẦU
// (Kế thừa dữ liệu ST nếu đổi QL, thêm ST mới, thêm NV)
// ==========================================
export async function processApprovalRequest(params: {
    requestId: string;
    decision: 'APPROVED' | 'REJECTED';
    reviewerName: string;
    reviewNote?: string;
}): Promise<{ success: boolean; error?: string }> {
    try {
        const { requestId, decision, reviewerName, reviewNote } = params;

        // 1. Tìm request trong local và Supabase
        const requests = getLocalRequests();
        const reqIdx = requests.findIndex(r => r.id === requestId);
        let req = reqIdx >= 0 ? requests[reqIdx] : null;

        if (!req) {
            const { data } = await supabase.from('user_approval_requests').select('*').eq('id', requestId).single();
            if (data) req = data as UserApprovalRequest;
        }

        if (!req) throw new Error('Không tìm thấy yêu cầu xét duyệt #' + requestId);

        // Cập nhật request
        req.status = decision;
        req.reviewed_by = reviewerName;
        req.review_note = reviewNote || '';
        req.reviewed_at = new Date().toISOString();

        if (reqIdx >= 0) {
            requests[reqIdx] = req;
            saveLocalRequests(requests);
        }

        // 2. Cập nhật hồ sơ User Profile
        const profiles = getLocalProfiles();
        const userIdx = profiles.findIndex(p => p.id === req!.user_id || p.email === req!.email);
        if (userIdx >= 0) {
            profiles[userIdx].status = decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED';
            profiles[userIdx].role = req.requested_role;
            profiles[userIdx].role_title = ROLE_LABELS[req.requested_role];
            profiles[userIdx].store_name = req.store_name;
            if (req.phone) profiles[userIdx].phone = req.phone;
            if (req.employee_id) profiles[userIdx].employee_id = req.employee_id;
            if (decision === 'REJECTED') profiles[userIdx].rejection_reason = reviewNote || 'Không được phê duyệt';
            profiles[userIdx].updated_at = new Date().toISOString();
            saveLocalProfiles(profiles);
        }

        // 3. NẾU DUYỆT VÀ LÀ ST MỚI: Tự động tạo ST trong bảng stores
        if (decision === 'APPROVED' && req.is_new_store) {
            try {
                await supabase.from('stores').upsert({
                    code: req.new_store_code || `ST_${Date.now().toString().slice(-4)}`,
                    name: req.store_name,
                    address: req.new_store_address || '',
                    is_active: true,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'code' });
            } catch (e) {
                console.warn('Lỗi tự động thêm store mới:', e);
            }
        }

        // 4. CẬP NHẬT HOẶC BỔ SUNG NHÂN VIÊN VÀO DANH SÁCH EMPLOYEES
        // NGUYÊN TẮC: Mặc định giữ nguyên họ tên và bộ phận (AIO, Kho, v.v.) theo hệ thống đã lưu trước!
        try {
            const empId = req.employee_id?.trim();
            let existingEmp: any = null;
            if (empId) {
                const { data: foundEmp } = await supabase
                    .from('employees')
                    .select('*')
                    .eq('employee_id', empId)
                    .maybeSingle();
                existingEmp = foundEmp;
            }

            if (existingEmp) {
                // Đã tồn tại trong hệ thống ST:
                // MẶC ĐỊNH GIỮ NGUYÊN HỌ TÊN VÀ VAI TRÒ ĐÃ LƯU TRƯỚC (ĐẶC BIỆT LÀ AIO), KHÔNG ĐƯỢC ĐÈ THÀNH "Nhân viên"!
                const preserveName = existingEmp.full_name?.trim() || req.full_name;

                // VAI TRÒ CŨNG LÀ BỘ PHẬN:
                // Tuyệt đối không đè vai trò của nhân sự AIO hoặc chức danh đã khai báo thành "Nhân viên"
                let preserveRole = existingEmp.role?.trim();
                const rawRoleLower = (preserveRole || '').toLowerCase();
                const rawJobLower = (existingEmp.job_title || existingEmp.department || '').toLowerCase();

                if (rawRoleLower.includes('aio') || rawJobLower.includes('aio')) {
                    preserveRole = (preserveRole && preserveRole.toLowerCase().includes('aio'))
                        ? preserveRole
                        : (existingEmp.job_title || existingEmp.department || 'AIO');
                } else if (!preserveRole || preserveRole === 'Nhân viên' || preserveRole === 'NHAN_VIEN') {
                    preserveRole = req.requested_role === 'QUAN_LY' ? 'Quản Lý' : (req.requested_role === 'TRUONG_CA' ? 'Trưởng Ca' : 'Nhân Viên');
                }

                const updatePayload: any = {
                    full_name: preserveName,
                    store_name: req.store_name || existingEmp.store_name,
                    role: preserveRole,
                    department: preserveRole,
                    is_active: true,
                    updated_at: new Date().toISOString()
                };

                const { error: updateErr } = await supabase
                    .from('employees')
                    .update(updatePayload)
                    .eq('employee_id', empId);

                if (updateErr) {
                    delete updatePayload.department;
                    await supabase
                        .from('employees')
                        .update(updatePayload)
                        .eq('employee_id', empId);
                }
            } else if (req.requested_role === 'NHAN_VIEN') {
                // Chưa tồn tại và là nhân viên mới -> tạo mới trong employees
                const defaultRoleName = 'Nhân Viên';
                const newEmpPayload: any = {
                    employee_id: req.employee_id || `NV_${Date.now().toString().slice(-4)}`,
                    full_name: req.full_name,
                    store_name: req.store_name,
                    role: defaultRoleName,
                    department: defaultRoleName,
                    is_active: true,
                    updated_at: new Date().toISOString()
                };

                const { error: insertErr } = await supabase
                    .from('employees')
                    .upsert(newEmpPayload, { onConflict: 'employee_id' });

                if (insertErr) {
                    delete newEmpPayload.department;
                    await supabase
                        .from('employees')
                        .upsert(newEmpPayload, { onConflict: 'employee_id' });
                }
            }
        } catch (e) {
            console.warn('Lỗi tự động cập nhật bảng employees:', e);
        }

        // 5. Gửi thông báo kết quả cho người dùng
        const resultNotif: SystemNotification = {
            id: `notif_res_${Date.now()}`,
            target_role: 'USER',
            target_user_id: req.user_id,
            title: decision === 'APPROVED' ? '🎉 Yêu cầu đã được phê duyệt!' : '⚠️ Yêu cầu chưa được duyệt',
            message: decision === 'APPROVED'
                ? `Chào mừng bạn! Yêu cầu vai trò [${ROLE_LABELS[req.requested_role]}] tại [${req.store_name}] đã được ${reviewerName} phê duyệt.`
                : `Rất tiếc, yêu cầu vai trò [${ROLE_LABELS[req.requested_role]}] tại [${req.store_name}] không được phê duyệt. Lý do: ${reviewNote || 'Chưa đạt yêu cầu'}.`,
            type: 'APPROVAL_RESULT',
            link_path: decision === 'APPROVED' ? '/bc-thang/tong-quan' : '/onboarding',
            is_read: false,
            created_at: new Date().toISOString()
        };

        const notifs = getLocalNotifications();
        notifs.unshift(resultNotif);
        saveLocalNotifications(notifs);

        // 6. Đồng bộ Supabase (Đảm bảo có ID để không lỗi Not-Null)
        try {
            await supabase.from('user_approval_requests').update({
                status: decision,
                reviewed_by: reviewerName,
                review_note: reviewNote || '',
                reviewed_at: new Date().toISOString()
            }).eq('id', requestId);

            await supabase.from('user_profiles').update({
                status: decision === 'APPROVED' ? 'ACTIVE' : 'REJECTED',
                role: req.requested_role,
                store_name: req.store_name,
                rejection_reason: decision === 'REJECTED' ? (reviewNote || 'Không được phê duyệt') : null,
                updated_at: new Date().toISOString()
            }).or(`id.eq.${req.user_id},email.eq.${req.email}`);

            await supabase.from('system_notifications').insert({
                id: resultNotif.id,
                target_role: 'USER',
                target_user_id: req.user_id,
                title: resultNotif.title,
                message: resultNotif.message,
                type: resultNotif.type,
                link_path: resultNotif.link_path,
                is_read: false,
                created_at: resultNotif.created_at
            });
        } catch {
            // Safe fallback
        }

        return { success: true };
    } catch (err: any) {
        console.error('Lỗi processApprovalRequest:', err);
        return { success: false, error: err.message || String(err) };
    }
}

// ==========================================
// 6. LẤY VÀ ĐÁNH DẤU ĐÃ ĐỌC THÔNG BÁO
// ==========================================
export async function fetchSystemNotifications(params: {
    role: UserRole;
    storeName?: string;
    userId?: string;
}): Promise<SystemNotification[]> {
    let cloudNotifs: SystemNotification[] = [];
    try {
        let query = supabase.from('system_notifications').select('*').order('created_at', { ascending: false }).limit(40);

        if (params.role === 'ADMIN') {
            query = query.or('target_role.eq.ADMIN,target_role.eq.ALL');
        } else if (params.role === 'QUAN_LY') {
            query = query.or(`and(target_role.eq.QUAN_LY,target_store_name.eq.${params.storeName}),target_role.eq.ALL,target_user_id.eq.${params.userId}`);
        } else {
            query = query.or(`target_role.eq.ALL,target_user_id.eq.${params.userId}`);
        }

        const { data, error } = await query;
        if (!error && data) cloudNotifs = data as SystemNotification[];
    } catch {
        // Fallback
    }

    const localNotifs = getLocalNotifications().filter(n => {
        if (params.role === 'ADMIN') {
            return n.target_role === 'ADMIN' || n.target_role === 'ALL';
        }
        if (params.role === 'QUAN_LY') {
            return (n.target_role === 'QUAN_LY' && (!n.target_store_name || n.target_store_name === params.storeName)) ||
                n.target_role === 'ALL' ||
                n.target_user_id === params.userId;
        }
        return n.target_role === 'ALL' || n.target_user_id === params.userId;
    });

    const cloudIds = new Set(cloudNotifs.map(n => n.id));
    const merged = [...cloudNotifs, ...localNotifs.filter(l => !cloudIds.has(l.id))];
    saveLocalNotifications(merged);
    return merged;
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
    const notifs = getLocalNotifications();
    const item = notifs.find(n => n.id === notificationId);
    if (item) {
        item.is_read = true;
        saveLocalNotifications(notifs);
    }

    try {
        await supabase.from('system_notifications').update({ is_read: true }).eq('id', notificationId);
    } catch {
        // Safe fallback
    }
}

/**
 * Admin duyệt nhanh tài khoản người dùng từ trang Quản lý tài khoản
 */
export async function adminQuickApproveUser(
    user: UserProfile,
    reviewerName: string
): Promise<{ success: boolean; error?: string }> {
    try {
        // 1. Cập nhật user profile -> ACTIVE
        const profiles = getLocalProfiles();
        const uIdx = profiles.findIndex(p => p.id === user.id || p.email.toLowerCase() === user.email.toLowerCase());
        if (uIdx !== -1) {
            profiles[uIdx].status = 'ACTIVE';
            profiles[uIdx].rejection_reason = undefined;
            profiles[uIdx].updated_at = new Date().toISOString();
            saveLocalProfiles(profiles);
        }

        // 2. Cập nhật request nếu có
        const requests = getLocalRequests();
        const rIdx = requests.findIndex(r => r.user_id === user.id || r.email.toLowerCase() === user.email.toLowerCase());
        if (rIdx !== -1) {
            requests[rIdx].status = 'APPROVED';
            requests[rIdx].reviewed_by = reviewerName;
            requests[rIdx].reviewed_at = new Date().toISOString();
            requests[rIdx].review_note = 'Đã phê duyệt trực tiếp từ Quản trị tài khoản';
            saveLocalRequests(requests);
        }

        // 3. Tạo thông báo kết quả cho user
        const resultNotif: SystemNotification = {
            id: `notif_res_${Date.now()}`,
            target_role: 'USER',
            target_user_id: user.id,
            title: '🎉 Tài khoản đã được phê duyệt!',
            message: `Tài khoản ${user.email} của bạn đã được ${reviewerName} phê duyệt vào hệ thống SalesHub.`,
            type: 'APPROVAL_RESULT',
            link_path: '/bc-thang/tong-quan',
            is_read: false,
            created_at: new Date().toISOString()
        };
        const notifs = getLocalNotifications();
        notifs.unshift(resultNotif);
        saveLocalNotifications(notifs);

        // 4. Đồng bộ Supabase
        try {
            await supabase.from('user_profiles').update({
                status: 'ACTIVE',
                rejection_reason: null,
                updated_at: new Date().toISOString()
            }).or(`id.eq.${user.id},email.eq.${user.email}`);

            if (rIdx !== -1) {
                await supabase.from('user_approval_requests').update({
                    status: 'APPROVED',
                    reviewed_by: reviewerName,
                    reviewed_at: new Date().toISOString(),
                    review_note: 'Đã phê duyệt trực tiếp từ Quản trị tài khoản'
                }).or(`user_id.eq.${user.id},email.eq.${user.email}`);
            }

            await supabase.from('system_notifications').insert({
                id: resultNotif.id,
                target_role: 'USER',
                target_user_id: user.id,
                title: resultNotif.title,
                message: resultNotif.message,
                type: resultNotif.type,
                link_path: resultNotif.link_path,
                is_read: false,
                created_at: resultNotif.created_at
            });
        } catch {
            // Safe fallback
        }

        return { success: true };
    } catch (err: any) {
        console.error('Lỗi adminQuickApproveUser:', err);
        return { success: false, error: err.message || String(err) };
    }
}

// ==========================================
// 7. QUẢN TRỊ TÀI KHOẢN DÀNH CHO ADMIN
// (Danh sách, Reset mật khẩu, Sửa, Khóa, Xóa, Tạo mới)
// ==========================================

/**
 * Kiểm tra xem bảng user_profiles đã được tạo trên Supabase hay chưa
 */
export async function checkSupabaseUserProfilesTable(): Promise<{ exists: boolean; count: number; error?: string }> {
    try {
        const { count, error } = await supabase
            .from('user_profiles')
            .select('*', { count: 'exact', head: true });

        if (error) {
            return { exists: false, count: 0, error: error.message };
        }

        return { exists: true, count: count ?? 0 };
    } catch (err: any) {
        return { exists: false, count: 0, error: err?.message || String(err) };
    }
}

/**
 * Kiểm tra danh sách các tài khoản đang lưu cục bộ nhưng chưa có trên Supabase Cloud
 */
export async function getUnsyncedUserProfiles(): Promise<{
    unsynced: UserProfile[];
    cloudCount: number;
    error?: string;
}> {
    try {
        const locals = getLocalProfiles();
        const { data, error } = await supabase.from('user_profiles').select('email');
        if (error) {
            return { unsynced: locals, cloudCount: 0, error: error.message };
        }
        const cloudEmails = new Set((data || []).map((r: any) => r.email?.toLowerCase()));
        const unsynced = locals.filter(l => !cloudEmails.has(l.email.toLowerCase()));
        return { unsynced, cloudCount: data?.length || 0 };
    } catch (err: any) {
        return { unsynced: [], cloudCount: 0, error: err.message || String(err) };
    }
}

/**
 * Đồng bộ toàn bộ tài khoản cục bộ lên Supabase Cloud
 */
export async function syncLocalProfilesToCloud(): Promise<{ success: boolean; count: number; error?: string }> {
    try {
        const locals = getLocalProfiles();
        if (locals.length === 0) return { success: true, count: 0 };

        const payloads = locals.map(p => {
            const hasStores = p.accessible_stores && p.accessible_stores.length > 0;
            const storesJson = JSON.stringify(hasStores ? p.accessible_stores : (p.store_name ? [p.store_name] : []));
            const isFallback = p.status !== 'REJECTED' && hasStores;
            return {
                id: p.id,
                auth_user_id: p.auth_user_id || null,
                email: p.email.toLowerCase(),
                employee_id: p.employee_id || '',
                full_name: p.full_name,
                phone: p.phone || '',
                store_name: p.store_name || '',
                accessible_stores: hasStores ? p.accessible_stores : (p.store_name ? [p.store_name] : []),
                role: p.role,
                status: p.status,
                password: p.password || '123456',
                rejection_reason: isFallback ? `__STORES__:${storesJson}` : (p.rejection_reason || null),
                created_at: p.created_at || new Date().toISOString(),
                updated_at: new Date().toISOString()
            };
        });

        // 1. Thử upsert có cột accessible_stores
        const { error } = await supabase
            .from('user_profiles')
            .upsert(payloads, { onConflict: 'email' });

        // 2. Nếu lỗi cột accessible_stores chưa có trong Supabase, bỏ trường này và dùng fallback rejection_reason
        if (error) {
            const fallbackPayloads = payloads.map(({ accessible_stores, ...rest }) => rest);
            const { error: fallbackErr } = await supabase
                .from('user_profiles')
                .upsert(fallbackPayloads, { onConflict: 'email' });
            if (fallbackErr) throw fallbackErr;
        }

        return { success: true, count: payloads.length };
    } catch (err: any) {
        console.error('Lỗi syncLocalProfilesToCloud:', err);
        return { success: false, count: 0, error: err.message || String(err) };
    }
}

/**
 * Lấy toàn bộ danh sách tài khoản người dùng
 */
export async function fetchAllUserProfiles(): Promise<UserProfile[]> {
    // 1. Thử lấy từ Supabase
    try {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('*')
            .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
            const mapped: UserProfile[] = data.map((item: any) => parseRawUserProfile(item));

            // Hợp nhất với local cache (tránh ghi đè làm mất tài khoản tạo lúc offline)
            const locals = getLocalProfiles();
            const existingEmails = new Set(mapped.map(m => m.email.toLowerCase()));
            const notInCloud = locals.filter(l => !existingEmails.has(l.email.toLowerCase()));
            const merged = [...mapped, ...notInCloud];

            saveLocalProfiles(merged);
            return merged;
        }
    } catch {
        // Fallback local
    }

    // 2. Lấy từ Local Storage
    return getLocalProfiles();
}

/**
 * Gửi email đặt lại mật khẩu tự động qua Supabase Auth
 * (Chứa liên kết an toàn chuyển về /dat-lai-mat-khau)
 */
export async function sendPasswordResetEmail(
    email: string,
    redirectTo?: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const cleanEmail = email.trim().toLowerCase();
        const envPublicUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim().replace(/\/+$/, '');
        const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : '';
        const isLocalOrigin = !runtimeOrigin || runtimeOrigin.includes('localhost') || runtimeOrigin.includes('127.0.0.1');
        const resolvedBaseUrl = (isLocalOrigin && envPublicUrl) ? envPublicUrl : (runtimeOrigin || 'http://localhost:5173');
        const targetUrl = redirectTo || `${resolvedBaseUrl}/dat-lai-mat-khau`;

        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: targetUrl
        });

        if (error) {
            console.warn('Cảnh báo resetPasswordForEmail Supabase:', error.message);
            return { success: false, error: error.message };
        }

        // Tạo thông báo kiểm toán trong hệ thống
        const notif: SystemNotification = {
            id: `notif_email_reset_${Date.now()}`,
            target_role: 'USER',
            title: '📩 Email khôi phục mật khẩu đã được gửi',
            message: `Một liên kết đặt lại mật khẩu đã được gửi tự động tới hòm thư ${cleanEmail}. Vui lòng kiểm tra hộp thư đến (hoặc thư mục Spam).`,
            type: 'SYSTEM_ALERT',
            link_path: '/dang-nhap',
            is_read: false,
            created_at: new Date().toISOString()
        };
        const notifs = getLocalNotifications();
        notifs.unshift(notif);
        saveLocalNotifications(notifs);

        try {
            await supabase.from('system_notifications').insert({
                id: notif.id,
                target_role: notif.target_role,
                title: notif.title,
                message: notif.message,
                type: notif.type,
                link_path: notif.link_path,
                is_read: false,
                created_at: notif.created_at
            });
        } catch {
            // Safe fallback
        }

        return { success: true };
    } catch (err: any) {
        console.error('Lỗi sendPasswordResetEmail:', err);
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Cập nhật mật khẩu mới khi người dùng nhấp vào link trong email
 */
export async function updatePasswordWithSession(newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
        const { data, error } = await supabase.auth.updateUser({
            password: newPassword.trim()
        });
        if (error) throw error;

        // Cập nhật lại trong user_profiles nếu user có email
        if (data?.user?.email) {
            const profiles = getLocalProfiles();
            const idx = profiles.findIndex(p => p.email.toLowerCase() === data.user!.email!.toLowerCase());
            if (idx !== -1) {
                profiles[idx].password = newPassword.trim();
                saveLocalProfiles(profiles);
            }
            try {
                await supabase.from('user_profiles').update({
                    password: newPassword.trim(),
                    updated_at: new Date().toISOString()
                }).eq('email', data.user.email);
            } catch {
                // Safe fallback
            }
        }

        return { success: true };
    } catch (err: any) {
        console.error('Lỗi updatePasswordWithSession:', err);
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Reset mật khẩu cho người dùng (Admin cấp mật khẩu mới)
 */
export async function adminResetPassword(
    userIdOrEmail: string,
    newPassword: string
): Promise<{ success: boolean; newPassword: string; error?: string }> {
    try {
        const key = userIdOrEmail.trim().toLowerCase();
        const profiles = getLocalProfiles();
        const idx = profiles.findIndex(p => p.id === userIdOrEmail || p.email.toLowerCase() === key);

        if (idx === -1) {
            throw new Error(`Không tìm thấy tài khoản với định danh: ${userIdOrEmail}`);
        }

        const user = profiles[idx];
        user.password = newPassword.trim();
        user.updated_at = new Date().toISOString();
        profiles[idx] = user;
        saveLocalProfiles(profiles);

        // Tạo thông báo gửi cho người dùng
        const notif: SystemNotification = {
            id: `notif_pwd_${Date.now()}`,
            target_role: 'USER',
            target_user_id: user.id,
            title: '🔑 Mật khẩu đã được Quản trị viên cập nhật',
            message: `Quản trị viên đã đặt lại mật khẩu cho tài khoản ${user.email}. Vui lòng đăng nhập với mật khẩu mới.`,
            type: 'SYSTEM_ALERT',
            link_path: '/dang-nhap',
            is_read: false,
            created_at: new Date().toISOString()
        };
        const notifs = getLocalNotifications();
        notifs.unshift(notif);
        saveLocalNotifications(notifs);

        // Đồng bộ lên Supabase nếu có bảng
        try {
            await supabase
                .from('user_profiles')
                .update({
                    password: newPassword.trim(),
                    updated_at: new Date().toISOString()
                })
                .eq('email', user.email.toLowerCase());

            await supabase.from('system_notifications').insert({
                id: notif.id,
                target_role: 'USER',
                target_user_id: user.id,
                title: notif.title,
                message: notif.message,
                type: notif.type,
                link_path: notif.link_path,
                is_read: false,
                created_at: notif.created_at
            });
        } catch {
            // Safe fallback
        }

        return { success: true, newPassword: newPassword.trim() };
    } catch (err: any) {
        console.error('Lỗi adminResetPassword:', err);
        return { success: false, newPassword: '', error: err.message || String(err) };
    }
}

/**
 * Admin chỉnh sửa thông tin tài khoản (Họ tên, Vai trò, ST, SĐT, Trạng thái...)
 */
export async function adminUpdateUserProfile(
    userId: string,
    updates: Partial<UserProfile>
): Promise<{ success: boolean; data?: UserProfile; storageMode?: 'NATIVE' | 'FALLBACK'; error?: string }> {
    try {
        const profiles = getLocalProfiles();
        const idx = profiles.findIndex(p => p.id === userId);

        let current: UserProfile;
        if (idx === -1) {
            const cloudUser = await getUserProfile(userId);
            if (!cloudUser) {
                throw new Error(`Không tìm thấy tài khoản ID: ${userId}`);
            }
            current = cloudUser;
            profiles.push(current);
        } else {
            current = profiles[idx];
        }

        const newRole = updates.role || current.role;
        const newFullName = updates.full_name !== undefined ? formatCapitalizeWords(updates.full_name) : current.full_name;
        const updated: UserProfile = {
            ...current,
            ...updates,
            full_name: newFullName,
            role: newRole,
            role_title: ROLE_LABELS[newRole] || current.role_title,
            updated_at: new Date().toISOString()
        };

        const targetIdx = profiles.findIndex(p => p.id === userId);
        if (targetIdx >= 0) {
            profiles[targetIdx] = updated;
        } else {
            profiles.push(updated);
        }
        saveLocalProfiles(profiles);

        // Đồng bộ Supabase
        let storageMode: 'NATIVE' | 'FALLBACK' = 'NATIVE';
        try {
            const updatePayload: Record<string, any> = {
                full_name: updated.full_name,
                phone: updated.phone,
                employee_id: updated.employee_id,
                store_name: updated.store_name,
                role: updated.role,
                status: updated.status,
                updated_at: new Date().toISOString()
            };

            if (updated.accessible_stores !== undefined) {
                updatePayload.accessible_stores = updated.accessible_stores;
            }
            if (updated.rejection_reason !== undefined) {
                updatePayload.rejection_reason = updated.rejection_reason;
            }
            if (updated.is_guest !== undefined) {
                updatePayload.is_guest = updated.is_guest;
            }
            if (updated.guest_expires_at !== undefined) {
                updatePayload.guest_expires_at = updated.guest_expires_at;
            }
            if (updated.account_tier !== undefined) {
                updatePayload.account_tier = normalizeAccountTier(updated.account_tier);
            }
            if (updated.tier_expires_at !== undefined) {
                updatePayload.tier_expires_at = updated.tier_expires_at;
            }

            const { error: updateErr } = await supabase
                .from('user_profiles')
                .update(updatePayload)
                .eq('id', userId);

            // Nếu lỗi do cột mới chưa tồn tại trong Supabase (42703) -> lưu fallback
            if (updateErr) {
                console.warn('Supabase chưa có cột mới, tự động lưu fallback qua Cloud:', updateErr.message);
                delete updatePayload.accessible_stores;
                delete updatePayload.is_guest;
                delete updatePayload.guest_expires_at;
                delete updatePayload.account_tier;
                delete updatePayload.tier_expires_at;
                storageMode = 'FALLBACK';

                if (updated.status !== 'REJECTED' && updated.accessible_stores !== undefined) {
                    updatePayload.rejection_reason = '__STORES__:' + JSON.stringify(updated.accessible_stores);
                }

                const { error: fallbackErr } = await supabase
                    .from('user_profiles')
                    .update(updatePayload)
                    .eq('id', userId);

                if (fallbackErr) {
                    console.warn('Lỗi khi ghi fallback lên Supabase:', fallbackErr.message);
                }
            } else {
                // Đã lưu native thành công! Nếu trước đây từng lưu fallback trong rejection_reason thì dọn dẹp
                if (current.rejection_reason && current.rejection_reason.startsWith('__STORES__:')) {
                    await supabase
                        .from('user_profiles')
                        .update({ rejection_reason: null })
                        .eq('id', userId);
                }
            }

            // Đồng bộ 2 chiều sang bảng employees nếu có mã NV để các trang báo cáo doanh thu & thi đua hiển thị đúng tên mới
            if (updated.employee_id && updated.employee_id.trim()) {
                try {
                    const empSyncPayload: Record<string, any> = {
                        full_name: updated.full_name,
                        store_name: updated.store_name,
                        role: updated.role,
                        updated_at: new Date().toISOString()
                    };
                    if (updated.department) empSyncPayload.department = updated.department;

                    await supabase
                        .from('employees')
                        .update(empSyncPayload)
                        .eq('employee_id', updated.employee_id.trim());
                } catch (empSyncErr) {
                    console.warn('Lỗi đồng bộ sang bảng employees từ adminUpdateUserProfile:', empSyncErr);
                }
            }
        } catch (cloudErr: any) {
            console.error('Lỗi đồng bộ Cloud:', cloudErr);
            return {
                success: false,
                data: updated,
                error: `Không thể đồng bộ lên Supabase: ${cloudErr.message || String(cloudErr)}`
            };
        }

        return { success: true, data: updated, storageMode };
    } catch (err: any) {
        console.error('Lỗi adminUpdateUserProfile:', err);
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Admin xóa tài khoản
 */
export async function adminDeleteUserProfile(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const profiles = getLocalProfiles();
        const filtered = profiles.filter(p => p.id !== userId);
        saveLocalProfiles(filtered);

        try {
            await supabase.from('user_profiles').delete().eq('id', userId);
        } catch {
            // Safe fallback
        }

        return { success: true };
    } catch (err: any) {
        console.error('Lỗi adminDeleteUserProfile:', err);
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Admin tạo mới tài khoản trực tiếp (Kích hoạt ngay, không cần Onboarding chờ duyệt)
 */
export async function adminCreateUserProfile(data: {
    full_name: string;
    email: string;
    password?: string;
    role: UserRole;
    department?: string;
    store_name: string;
    phone?: string;
    employee_id?: string;
}): Promise<{ success: boolean; data?: UserProfile; error?: string }> {
    try {
        const email = data.email.trim().toLowerCase();
        const profiles = getLocalProfiles();
        if (profiles.some(p => p.email.toLowerCase() === email)) {
            throw new Error(`Email "${email}" đã tồn tại trên hệ thống.`);
        }

        let finalFullName = formatCapitalizeWords(data.full_name);
        let finalDept = data.department?.trim() || '';

        // Mặc định sử dụng thông tin theo nhân sự đã lưu trước nếu có
        if (data.employee_id?.trim()) {
            try {
                const { data: matchedEmp } = await supabase
                    .from('employees')
                    .select('*')
                    .eq('employee_id', data.employee_id.trim())
                    .maybeSingle();

                if (matchedEmp && matchedEmp.full_name?.trim()) {
                    finalFullName = formatCapitalizeWords(matchedEmp.full_name);
                    if (!finalDept) {
                        finalDept = (matchedEmp.role || matchedEmp.job_title || matchedEmp.department || '').trim();
                    }
                }
            } catch (e) {
                console.warn('Lỗi kiểm tra nhân viên khi adminCreateUserProfile:', e);
            }
        }

        const newProfile: UserProfile = {
            id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            email,
            employee_id: data.employee_id?.trim() || '',
            full_name: finalFullName,
            phone: data.phone?.trim() || '',
            store_name: data.store_name.trim(),
            role: data.role,
            role_title: ROLE_LABELS[data.role],
            department: finalDept,
            status: 'ACTIVE',
            password: data.password || '123456',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        profiles.unshift(newProfile);
        saveLocalProfiles(profiles);

        // Lưu vào Supabase
        try {
            const payload: any = {
                id: newProfile.id,
                email: newProfile.email,
                employee_id: newProfile.employee_id,
                full_name: newProfile.full_name,
                phone: newProfile.phone,
                store_name: newProfile.store_name,
                role: newProfile.role,
                department: newProfile.department || null,
                status: 'ACTIVE',
                password: newProfile.password,
                updated_at: new Date().toISOString()
            };

            const { error: insertErr } = await supabase.from('user_profiles').insert(payload);
            if (insertErr) {
                delete payload.department;
                await supabase.from('user_profiles').insert(payload);
            }

            // Đồng bộ sang bảng employees nếu có mã NV
            if (newProfile.employee_id) {
                try {
                    await supabase
                        .from('employees')
                        .update({
                            full_name: newProfile.full_name,
                            store_name: newProfile.store_name,
                            role: newProfile.role,
                            updated_at: new Date().toISOString()
                        })
                        .eq('employee_id', newProfile.employee_id.trim());
                } catch (empSyncErr) {
                    console.warn('Lỗi đồng bộ employees từ adminCreateUserProfile:', empSyncErr);
                }
            }
        } catch {
            // Safe fallback
        }

        return { success: true, data: newProfile };
    } catch (err: any) {
        console.error('Lỗi adminCreateUserProfile:', err);
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Tra cứu thông tin hồ sơ tài khoản và tiến trình xét duyệt công khai
 * Tìm kiếm theo: Email, Mã nhân viên (employee_id) hoặc Số điện thoại
 */
export async function lookupUserAccountStatus(searchKey: string): Promise<{
    success: boolean;
    data?: {
        user: UserProfile;
        approvalRequest?: UserApprovalRequest;
    };
    error?: string;
}> {
    try {
        const cleanKey = searchKey.trim().toLowerCase();
        if (!cleanKey) {
            return { success: false, error: 'Vui lòng nhập Email, Mã nhân viên hoặc Số điện thoại để tra cứu' };
        }

        let foundUser: UserProfile | null = null;

        // 1. Tìm trên Supabase user_profiles
        try {
            // Thử tìm theo email
            const { data: byEmail } = await supabase
                .from('user_profiles')
                .select('*')
                .ilike('email', cleanKey)
                .maybeSingle();

            if (byEmail) {
                foundUser = parseRawUserProfile(byEmail);
            }

            // Thử tìm theo employee_id nếu chưa tìm thấy
            if (!foundUser) {
                const { data: byEmpId } = await supabase
                    .from('user_profiles')
                    .select('*')
                    .ilike('employee_id', cleanKey)
                    .maybeSingle();

                if (byEmpId) {
                    foundUser = parseRawUserProfile(byEmpId);
                }
            }

            // Thử tìm theo phone nếu chưa tìm thấy
            if (!foundUser) {
                const { data: byPhone } = await supabase
                    .from('user_profiles')
                    .select('*')
                    .ilike('phone', cleanKey)
                    .maybeSingle();

                if (byPhone) {
                    foundUser = parseRawUserProfile(byPhone);
                }
            }
        } catch (cloudErr) {
            console.warn('Lỗi tra cứu Supabase user_profiles:', cloudErr);
        }

        // 2. Fallback sang local cache nếu không tìm thấy trên Cloud
        if (!foundUser) {
            const locals = getLocalProfiles();
            const matched = locals.find(u =>
                (u.email && u.email.toLowerCase() === cleanKey) ||
                (u.employee_id && u.employee_id.toLowerCase() === cleanKey) ||
                (u.phone && u.phone.toLowerCase() === cleanKey)
            );
            if (matched) {
                foundUser = matched;
            }
        }

        if (!foundUser) {
            return {
                success: false,
                error: `Không tìm thấy tài khoản với thông tin "${searchKey}". Vui lòng kiểm tra lại Email, Mã nhân viên hoặc Số điện thoại đã đăng ký.`
            };
        }

        // 3. Tìm yêu cầu xét duyệt mới nhất liên quan
        let approvalReq: UserApprovalRequest | undefined;
        try {
            const { data: reqData } = await supabase
                .from('user_approval_requests')
                .select('*')
                .or(`user_id.eq.${foundUser.id},email.eq.${foundUser.email}`)
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (reqData) {
                approvalReq = reqData as UserApprovalRequest;
            }
        } catch (e) {
            console.warn('Lỗi tìm approval request:', e);
        }

        if (!approvalReq) {
            const localReqs = getLocalRequests();
            const localMatch = localReqs.find(r => r.user_id === foundUser?.id || r.email === foundUser?.email);
            if (localMatch) {
                approvalReq = localMatch;
            }
        }

        return {
            success: true,
            data: {
                user: foundUser,
                approvalRequest: approvalReq
            }
        };
    } catch (err: any) {
        return { success: false, error: err.message || String(err) };
    }
}

/**
 * Người dùng cập nhật lại thông tin cá nhân và gửi lại yêu cầu xét duyệt
 * (Áp dụng khi tài khoản bị REJECTED hoặc PENDING_APPROVAL cần chỉnh sửa)
 */
export async function resubmitUserApproval(params: {
    userId: string;
    full_name: string;
    phone?: string;
    employee_id?: string;
    store_name: string;
    requested_role: UserRole;
    department?: string;
    is_new_store?: boolean;
    new_store_code?: string;
    new_store_address?: string;
}): Promise<{ success: boolean; data?: UserProfile; error?: string }> {
    try {
        const {
            userId,
            full_name,
            phone,
            employee_id,
            store_name,
            requested_role,
            department,
            is_new_store = false,
            new_store_code,
            new_store_address
        } = params;

        const formattedName = formatCapitalizeWords(full_name);
        const cleanEmpId = (employee_id || '').trim();
        const cleanPhone = (phone || '').trim();
        const cleanStore = store_name.trim();

        if (!formattedName) {
            return { success: false, error: 'Vui lòng nhập Họ và tên!' };
        }
        if (!cleanStore) {
            return { success: false, error: 'Vui lòng chọn Đơn vị ST làm việc!' };
        }

        // Lấy thông tin user hiện tại
        const profiles = getLocalProfiles();
        let current = profiles.find(p => p.id === userId);
        if (!current) {
            const cloudUser = await getUserProfile(userId);
            if (cloudUser) {
                current = cloudUser;
                profiles.push(current);
            }
        }

        if (!current) {
            return { success: false, error: `Không tìm thấy hồ sơ tài khoản ID: ${userId}` };
        }

        const updatedUser: UserProfile = {
            ...current,
            full_name: formattedName,
            phone: cleanPhone || current.phone,
            employee_id: cleanEmpId || current.employee_id,
            store_name: cleanStore,
            role: requested_role,
            role_title: ROLE_LABELS[requested_role] || current.role_title,
            department: department || current.department,
            status: 'PENDING_APPROVAL', // Đặt lại trạng thái chờ duyệt
            rejection_reason: undefined, // Xóa lý do từ chối trước đó
            updated_at: new Date().toISOString()
        };

        // Cập nhật local profiles
        const uIdx = profiles.findIndex(p => p.id === userId);
        if (uIdx >= 0) profiles[uIdx] = updatedUser;
        else profiles.push(updatedUser);
        saveLocalProfiles(profiles);

        // Cập nhật Supabase user_profiles
        try {
            await supabase
                .from('user_profiles')
                .update({
                    full_name: updatedUser.full_name,
                    phone: updatedUser.phone,
                    employee_id: updatedUser.employee_id,
                    store_name: updatedUser.store_name,
                    role: updatedUser.role,
                    status: 'PENDING_APPROVAL',
                    rejection_reason: null,
                    updated_at: new Date().toISOString()
                })
                .eq('id', userId);
        } catch (upErr) {
            console.warn('Lỗi update user_profiles Supabase:', upErr);
        }

        // Đồng bộ 2 chiều sang bảng employees nếu có mã NV
        if (updatedUser.employee_id) {
            try {
                await supabase
                    .from('employees')
                    .update({
                        full_name: updatedUser.full_name,
                        store_name: updatedUser.store_name,
                        role: updatedUser.role,
                        updated_at: new Date().toISOString()
                    })
                    .eq('employee_id', updatedUser.employee_id.trim());
            } catch (empErr) {
                console.warn('Lỗi đồng bộ employees từ resubmitUserApproval:', empErr);
            }
        }

        // Phân quyền người duyệt:
        // NV vào ST đã có -> Giao Quản lý ST và Admin
        // QL / TC / ST mới -> Giao Admin
        const assigned_approver_role: 'ADMIN' | 'QUAN_LY' = (requested_role === 'NHAN_VIEN' && !is_new_store)
            ? 'QUAN_LY'
            : 'ADMIN';

        const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const approvalRequest: UserApprovalRequest = {
            id: requestId,
            user_id: updatedUser.id,
            full_name: updatedUser.full_name,
            email: updatedUser.email,
            phone: updatedUser.phone,
            employee_id: updatedUser.employee_id,
            department: updatedUser.department,
            requested_role,
            store_name: cleanStore,
            is_new_store,
            new_store_code,
            new_store_address,
            assigned_approver_role,
            approver_store_name: assigned_approver_role === 'QUAN_LY' ? cleanStore : undefined,
            status: 'PENDING',
            created_at: new Date().toISOString()
        };

        const requests = getLocalRequests();
        const rIdx = requests.findIndex(r => r.user_id === userId || r.email === updatedUser.email);
        if (rIdx >= 0) requests[rIdx] = approvalRequest;
        else requests.unshift(approvalRequest);
        saveLocalRequests(requests);

        try {
            await supabase
                .from('user_approval_requests')
                .upsert(approvalRequest as any);
        } catch (reqErr) {
            console.warn('Lỗi upsert user_approval_requests Supabase:', reqErr);
        }

        // Tạo thông báo cho Admin
        try {
            const adminNotifId = `notif_adm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
            await supabase
                .from('system_notifications')
                .insert({
                    id: adminNotifId,
                    target_role: 'ADMIN',
                    title: `Cập nhật hồ sơ xét duyệt: ${updatedUser.full_name}`,
                    message: `${updatedUser.full_name} (${updatedUser.email}) đã cập nhật lại thông tin hồ sơ và gửi lại yêu cầu xét duyệt [${ROLE_LABELS[requested_role]} - ${cleanStore}].`,
                    type: 'APPROVAL_REQUEST',
                    link_path: '/quan-tri-tai-khoan',
                    is_read: false,
                    created_at: new Date().toISOString()
                });
        } catch (notifErr) {
            console.warn('Lỗi tạo notification:', notifErr);
        }

        return { success: true, data: updatedUser };
    } catch (err: any) {
        console.error('Lỗi resubmitUserApproval:', err);
        return { success: false, error: err.message || String(err) };
    }
}


