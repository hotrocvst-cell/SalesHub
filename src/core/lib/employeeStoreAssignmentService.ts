import { supabase } from './supabase';
import { cleanEmployeeName, isStoreMatch } from './formatters';
import type { EmployeeItem, StoreItem } from './storage';

export type EmployeeAssignmentType = 'PRIMARY' | 'TRANSFER' | 'SUPPORT';

export interface EmployeeStoreAssignment {
    id?: string;
    store_name: string;
    month: number;
    year: number;
    employee_id: string;
    assignment_type: EmployeeAssignmentType;
    is_visible: boolean;
    note?: string;
    updated_at?: string;
    updated_by?: string;
}

export interface StoreAssignmentCandidate {
    employee_id: string;
    full_name: string;
    current_store_name: string;
    job_title?: string;
    is_primary_store: boolean;
    has_session_data: boolean;
    session_revenue_qd: number;
    assignment_type: EmployeeAssignmentType;
    is_visible: boolean;
    note?: string;
    is_inactive?: boolean;
}

export const EMPLOYEE_STORE_ASSIGNMENTS_TABLE = 'employee_store_assignments';
const CACHE_KEY = 'saleshub_employee_store_assignments_v1';

export const EMPLOYEE_STORE_ASSIGNMENTS_SQL = `-- Chạy 1 lần trong Supabase SQL Editor (chỉ dành cho Quản trị viên ADMIN)
CREATE TABLE IF NOT EXISTS public.employee_store_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_name TEXT NOT NULL,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    employee_id TEXT NOT NULL,
    assignment_type TEXT NOT NULL DEFAULT 'TRANSFER', -- 'PRIMARY' | 'TRANSFER' | 'SUPPORT'
    is_visible BOOLEAN NOT NULL DEFAULT true,
    note TEXT DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT DEFAULT '',
    CONSTRAINT employee_store_assignments_unique UNIQUE (store_name, month, year, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_emp_store_assignments_lookup
    ON public.employee_store_assignments (store_name, month, year);

ALTER TABLE public.employee_store_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read employee_store_assignments" ON public.employee_store_assignments;
CREATE POLICY "Allow read employee_store_assignments"
    ON public.employee_store_assignments FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow upsert employee_store_assignments" ON public.employee_store_assignments;
CREATE POLICY "Allow upsert employee_store_assignments"
    ON public.employee_store_assignments FOR ALL
    USING (true)
    WITH CHECK (true);`;

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    const code = String(error.code || '').toUpperCase();
    const msg = String(error.message || '').toLowerCase();
    return (
        code === 'PGRST205' ||
        code === '42P01' ||
        msg.includes('could not find the table') ||
        msg.includes('does not exist')
    );
}

function readCache(): EmployeeStoreAssignment[] {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeCache(rows: EmployeeStoreAssignment[]): void {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
    } catch {
        // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
}

function normalizeStoreKey(storeName: string): string {
    return (storeName || '').trim().toLowerCase();
}

export interface AssignmentFetchResult {
    success: boolean;
    data: EmployeeStoreAssignment[];
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}

/**
 * Tải cấu hình checklist NV hiển thị theo ST + Tháng + Năm từ Supabase Cloud (fallback cache LocalStorage).
 */
export async function fetchEmployeeStoreAssignments(
    storeName: string,
    month: number,
    year: number
): Promise<AssignmentFetchResult> {
    const cleanStore = (storeName || '').trim();
    const cachedAll = readCache();
    const cached = cachedAll.filter(
        r =>
            r.month === month &&
            r.year === year &&
            (cleanStore === 'all' || !cleanStore || normalizeStoreKey(r.store_name) === normalizeStoreKey(cleanStore))
    );

    try {
        let query = supabase
            .from(EMPLOYEE_STORE_ASSIGNMENTS_TABLE)
            .select('*')
            .eq('month', month)
            .eq('year', year);

        if (cleanStore && cleanStore !== 'all') {
            query = query.eq('store_name', cleanStore);
        }

        const { data, error } = await query;

        if (isMissingTableError(error)) {
            return {
                success: false,
                data: cached,
                tableReady: false,
                storageType: 'local',
                error: `Bảng ${EMPLOYEE_STORE_ASSIGNMENTS_TABLE} chưa được tạo trên Supabase.`
            };
        }

        if (error) {
            return {
                success: false,
                data: cached,
                tableReady: true,
                storageType: 'local',
                error: error.message
            };
        }

        const cloudRows: EmployeeStoreAssignment[] = (data || []).map((row: any) => ({
            id: row.id,
            store_name: String(row.store_name || '').trim(),
            month: Number(row.month) || month,
            year: Number(row.year) || year,
            employee_id: String(row.employee_id || '').trim(),
            assignment_type:
                row.assignment_type === 'PRIMARY' || row.assignment_type === 'SUPPORT'
                    ? row.assignment_type
                    : 'TRANSFER',
            is_visible: row.is_visible !== false,
            note: row.note || '',
            updated_at: row.updated_at,
            updated_by: row.updated_by
        }));

        // Đồng bộ cache local
        const nextCache = [
            ...cachedAll.filter(
                r =>
                    !(
                        r.month === month &&
                        r.year === year &&
                        (cleanStore === 'all' || !cleanStore || normalizeStoreKey(r.store_name) === normalizeStoreKey(cleanStore))
                    )
            ),
            ...cloudRows
        ];
        writeCache(nextCache);

        return {
            success: true,
            data: cloudRows,
            tableReady: true,
            storageType: 'cloud'
        };
    } catch (err: any) {
        return {
            success: false,
            data: cached,
            tableReady: true,
            storageType: 'local',
            error: err?.message || 'Lỗi kết nối Supabase'
        };
    }
}

/**
 * Lưu hàng loạt cấu hình checklist NV hiển thị của 1 ST trong kỳ tháng/năm.
 */
export async function saveEmployeeStoreAssignmentsBatch(params: {
    storeName: string;
    month: number;
    year: number;
    items: Array<{
        employee_id: string;
        assignment_type: EmployeeAssignmentType;
        is_visible: boolean;
        note?: string;
    }>;
    updatedBy?: string;
}): Promise<{
    success: boolean;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    data: EmployeeStoreAssignment[];
    error?: string;
}> {
    const cleanStore = params.storeName.trim();
    const nowIso = new Date().toISOString();
    const records: EmployeeStoreAssignment[] = params.items.map(item => ({
        store_name: cleanStore,
        month: params.month,
        year: params.year,
        employee_id: String(item.employee_id || '').trim(),
        assignment_type: item.assignment_type,
        is_visible: Boolean(item.is_visible),
        note: item.note || '',
        updated_at: nowIso,
        updated_by: params.updatedBy || ''
    }));

    // Luôn lưu cache cục bộ trước để đảm bảo offline fallback
    const cachedAll = readCache();
    const nextCache = [
        ...cachedAll.filter(
            r =>
                !(
                    r.month === params.month &&
                    r.year === params.year &&
                    normalizeStoreKey(r.store_name) === normalizeStoreKey(cleanStore)
                )
        ),
        ...records
    ];
    writeCache(nextCache);

    if (records.length === 0) {
        return { success: true, tableReady: true, storageType: 'cloud', data: [] };
    }

    try {
        const { error } = await supabase
            .from(EMPLOYEE_STORE_ASSIGNMENTS_TABLE)
            .upsert(records, { onConflict: 'store_name,month,year,employee_id' });

        if (isMissingTableError(error)) {
            return {
                success: false,
                tableReady: false,
                storageType: 'local',
                data: records,
                error: `Bảng ${EMPLOYEE_STORE_ASSIGNMENTS_TABLE} chưa được tạo trên Supabase. Đã lưu tạm trên máy.`
            };
        }

        if (error) {
            return {
                success: false,
                tableReady: true,
                storageType: 'local',
                data: records,
                error: error.message
            };
        }

        return {
            success: true,
            tableReady: true,
            storageType: 'cloud',
            data: records
        };
    } catch (err: any) {
        return {
            success: false,
            tableReady: true,
            storageType: 'local',
            data: records,
            error: err?.message || 'Lỗi kết nối Supabase'
        };
    }
}

/**
 * Xây dựng danh sách ứng viên NV cho checklist của 1 ST trong kỳ tháng/năm:
 * - Nhóm 1 (PRIMARY): Nhân sự thuộc danh bạ chính của ST (`employees.store_name` khớp ST)
 * - Nhóm 2 (TRANSFER / SUPPORT): Nhân sự không thuộc danh bạ chính nhưng có phát sinh số liệu
 *   trong `employee_data_sessions` của ST đó hoặc đã có bản ghi cấu hình trong `assignments`.
 */
export function buildStoreAssignmentCandidates(params: {
    selectedStore: string;
    allEmployees: EmployeeItem[];
    stores: StoreItem[];
    sessionRecordsMap: Record<string, { full_name?: string; revenue_qd?: number; revenue_actual?: number; store_name?: string }>;
    assignments: EmployeeStoreAssignment[];
}): StoreAssignmentCandidate[] {
    const { selectedStore, allEmployees, stores, sessionRecordsMap, assignments } = params;
    if (!selectedStore || selectedStore === 'all') return [];

    const empMap = new Map<string, EmployeeItem>();
    allEmployees.forEach(e => {
        const id = (e.employee_id || '').trim();
        if (id) empMap.set(id, e);
    });

    const assignmentMap = new Map<string, EmployeeStoreAssignment>();
    assignments.forEach(a => {
        const id = (a.employee_id || '').trim();
        if (id && isStoreMatch(a.store_name, selectedStore, stores)) {
            assignmentMap.set(id, a);
        }
    });

    const candidateIds = new Set<string>();
    allEmployees.forEach(e => {
        const id = (e.employee_id || '').trim();
        if (!id) return;
        if (isStoreMatch(e.store_name, selectedStore, stores)) {
            candidateIds.add(id);
        }
    });

    Object.keys(sessionRecordsMap).forEach(id => {
        const cleanId = id.trim();
        if (cleanId) candidateIds.add(cleanId);
    });

    assignmentMap.forEach((_, id) => candidateIds.add(id));

    const result: StoreAssignmentCandidate[] = [];

    candidateIds.forEach(empId => {
        const emp = empMap.get(empId);
        const sess = sessionRecordsMap[empId];
        const saved = assignmentMap.get(empId);

        const currentStoreName = emp?.store_name || sess?.store_name || '';
        const isPrimaryStore = Boolean(emp && isStoreMatch(emp.store_name, selectedStore, stores));
        const hasSessionData = Boolean(sess);
        const rawQd = Number(sess?.revenue_qd) || 0;
        const sessionRevenueQd = rawQd >= 100_000 ? Math.round(rawQd / 1_000_000) : rawQd;

        const isInactive =
            emp?.is_active === false ||
            ['inactive', 'resigned'].includes((emp?.status || '').toLowerCase());

        // Bỏ qua NV đã nghỉ việc nếu không có số liệu trong phiên và chưa từng được cấu hình
        if (isInactive && !hasSessionData && !saved) return;

        const defaultType: EmployeeAssignmentType = isPrimaryStore ? 'PRIMARY' : 'TRANSFER';
        const assignmentType: EmployeeAssignmentType = saved
            ? isPrimaryStore
                ? 'PRIMARY'
                : saved.assignment_type === 'SUPPORT'
                    ? 'SUPPORT'
                    : 'TRANSFER'
            : defaultType;

        // Mặc định hiển thị:
        // - NV chính thức active: hiển thị
        // - NV chuyển ST / hỗ trợ có số liệu phiên của ST: hiển thị tham khảo
        const defaultVisible = isPrimaryStore ? !isInactive : hasSessionData;
        const isVisible = saved ? saved.is_visible : defaultVisible;

        result.push({
            employee_id: empId,
            full_name: cleanEmployeeName(emp?.full_name || sess?.full_name || empId),
            current_store_name: currentStoreName,
            job_title: emp?.job_title || emp?.role || '',
            is_primary_store: isPrimaryStore,
            has_session_data: hasSessionData,
            session_revenue_qd: sessionRevenueQd,
            assignment_type: assignmentType,
            is_visible: isVisible,
            note: saved?.note || '',
            is_inactive: isInactive
        });
    });

    // Sắp xếp: Nhóm chính thức trước -> Nhóm chuyển ST/Hỗ trợ sau; trong mỗi nhóm theo DTQĐ giảm dần rồi tên
    return result.sort((a, b) => {
        if (a.is_primary_store !== b.is_primary_store) {
            return a.is_primary_store ? -1 : 1;
        }
        if (b.session_revenue_qd !== a.session_revenue_qd) {
            return b.session_revenue_qd - a.session_revenue_qd;
        }
        return a.full_name.localeCompare(b.full_name, 'vi');
    });
}
