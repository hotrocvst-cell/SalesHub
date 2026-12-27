import { supabase } from '../../../core/lib/supabase';
import { getStartOfWeek, getTodayDateString, cleanEmployeeName, isStoreMatch } from '../../../core/lib/formatters';

export type ShiftNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type AdminTaskRole = 'KHO' | 'THU_NGAN' | 'ROADSHOW' | 'KHAC';

export interface ShiftDefinition {
    shiftNumber: ShiftNumber;
    label: string;
    shortLabel: string;
    timeRange: string;
    startHour: number;
    startMinute: number;
    endHour: number;
    endMinute: number;
    defaultHours: number;
}

export const SHIFT_DEFINITIONS: ShiftDefinition[] = [
    {
        shiftNumber: 1,
        label: 'Ca 1',
        shortLabel: 'C1',
        timeRange: '08:00 - 09:00',
        startHour: 8,
        startMinute: 0,
        endHour: 9,
        endMinute: 0,
        defaultHours: 1
    },
    {
        shiftNumber: 2,
        label: 'Ca 2',
        shortLabel: 'C2',
        timeRange: '09:00 - 12:00',
        startHour: 9,
        startMinute: 0,
        endHour: 12,
        endMinute: 0,
        defaultHours: 3
    },
    {
        shiftNumber: 3,
        label: 'Ca 3',
        shortLabel: 'C3',
        timeRange: '12:00 - 15:00',
        startHour: 12,
        startMinute: 0,
        endHour: 15,
        endMinute: 0,
        defaultHours: 3
    },
    {
        shiftNumber: 4,
        label: 'Ca 4',
        shortLabel: 'C4',
        timeRange: '15:00 - 18:00',
        startHour: 15,
        startMinute: 0,
        endHour: 18,
        endMinute: 0,
        defaultHours: 3
    },
    {
        shiftNumber: 5,
        label: 'Ca 5',
        shortLabel: 'C5',
        timeRange: '18:00 - 21:00',
        startHour: 18,
        startMinute: 0,
        endHour: 21,
        endMinute: 0,
        defaultHours: 3
    },
    {
        shiftNumber: 6,
        label: 'Ca 6',
        shortLabel: 'C6',
        timeRange: '21:00 - 22:00',
        startHour: 21,
        startMinute: 0,
        endHour: 22,
        endMinute: 0,
        defaultHours: 1
    }
];

export const ADMIN_ROLE_META: Record<
    AdminTaskRole,
    {
        label: string;
        shortLabel: string;
        badgeClass: string;
        chipClass: string;
    }
> = {
    KHO: {
        label: 'Hành chính Kho',
        shortLabel: 'Kho',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
        chipClass: 'bg-amber-50 text-amber-800 border-amber-200'
    },
    THU_NGAN: {
        label: 'Hành chính Thu ngân',
        shortLabel: 'Thu ngân',
        badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
        chipClass: 'bg-emerald-50 text-emerald-800 border-emerald-200'
    },
    ROADSHOW: {
        label: 'Roadshow (RS)',
        shortLabel: 'RS',
        badgeClass: 'bg-sky-100 text-sky-900 border-sky-300',
        chipClass: 'bg-sky-50 text-sky-800 border-sky-200'
    },
    KHAC: {
        label: 'Hành chính Khác',
        shortLabel: 'Hành chính',
        badgeClass: 'bg-violet-100 text-violet-900 border-violet-300',
        chipClass: 'bg-violet-50 text-violet-800 border-violet-200'
    }
};

export function getAdminRoleDisplay(
    role: AdminTaskRole,
    customNote?: string,
    short: boolean = false
): string {
    const trimmed = customNote?.trim();
    if (role === 'KHAC' && trimmed) {
        return trimmed;
    }
    const meta = ADMIN_ROLE_META[role];
    if (!meta) return role;
    return short ? meta.shortLabel : meta.label;
}

export interface WorkScheduleEntry {
    id: string;
    store_name: string;
    week_start_date: string; // YYYY-MM-DD (Thứ Hai)
    work_date: string; // YYYY-MM-DD
    employee_id: string;
    employee_name: string;
    department: string;
    shift_number: ShiftNumber;
    hours: number;
    updated_by?: string;
    updated_at?: string;
}

export interface ShiftAdminAssignment {
    id: string;
    store_name: string;
    work_date: string;
    shift_number: ShiftNumber;
    employee_id: string;
    employee_name?: string;
    admin_role: AdminTaskRole;
    note?: string;
    updated_by?: string;
    updated_at?: string;
}

export interface CurrentShiftState {
    status: 'before_open' | 'active' | 'after_close';
    currentShift: ShiftDefinition | null;
    nextShift: ShiftDefinition | null;
    currentMinutes: number;
}

/**
 * Xác định ca làm việc hiện tại và ca kế tiếp theo giờ thực tế
 */
export function getCurrentShiftInfo(now: Date = new Date()): CurrentShiftState {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    for (let i = 0; i < SHIFT_DEFINITIONS.length; i++) {
        const shift = SHIFT_DEFINITIONS[i];
        const startMin = shift.startHour * 60 + shift.startMinute;
        const endMin = shift.endHour * 60 + shift.endMinute;

        if (currentMinutes >= startMin && currentMinutes < endMin) {
            return {
                status: 'active',
                currentShift: shift,
                nextShift: SHIFT_DEFINITIONS[i + 1] || null,
                currentMinutes
            };
        }
    }

    const firstStart = SHIFT_DEFINITIONS[0].startHour * 60 + SHIFT_DEFINITIONS[0].startMinute;
    if (currentMinutes < firstStart) {
        return {
            status: 'before_open',
            currentShift: null,
            nextShift: SHIFT_DEFINITIONS[0],
            currentMinutes
        };
    }

    return {
        status: 'after_close',
        currentShift: null,
        nextShift: null,
        currentMinutes
    };
}

/**
 * Cộng/trừ ngày theo chuỗi YYYY-MM-DD (tránh lệch múi giờ)
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    dt.setDate(dt.getDate() + days);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
}

/**
 * Lấy danh sách 7 ngày trong tuần từ Thứ Hai (Monday-first)
 */
export function getWeekDateRange(mondayDateStr: string): { date: string; dayLabel: string; shortDate: string }[] {
    const labels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    return labels.map((dayLabel, idx) => {
        const date = addDaysToDateStr(mondayDateStr, idx);
        const [, mm, dd] = date.split('-');
        return {
            date,
            dayLabel,
            shortDate: `${dd}/${mm}`
        };
    });
}

export function getMondayOfDate(dateStr?: string): string {
    if (!dateStr) return getStartOfWeek(new Date());
    const [y, m, d] = dateStr.split('-').map(Number);
    return getStartOfWeek(new Date(y, (m || 1) - 1, d || 1));
}

export function buildScheduleEntryId(storeName: string, workDate: string, employeeId: string, shiftNumber: ShiftNumber): string {
    const cleanStore = storeName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || 'ST';
    return `${cleanStore}_${workDate}_${employeeId.trim()}_C${shiftNumber}`;
}

export function buildAdminAssignmentId(
    storeName: string,
    workDate: string,
    employeeId: string,
    shiftNumber: ShiftNumber,
    adminRole?: AdminTaskRole
): string {
    const cleanStore = storeName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || 'ST';
    const roleSuffix = adminRole ? `_${adminRole}` : '';
    return `ADM_${cleanStore}_${workDate}_${employeeId.trim()}_C${shiftNumber}${roleSuffix}`;
}

// ==========================================
// PARSE CSV / EXCEL DÁN BẢNG LỊCH LÀM VIỆC
// ==========================================

function splitDelimitedLine(line: string, delimiter: ',' | '\t'): string[] {
    if (delimiter === '\t') {
        return line.split('\t').map(cell => cell.trim());
    }
    const result: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
}

function parseDayTokenToDate(token: string, refYear: number, refMonth: number): string | null {
    const matchFull = token.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
    if (matchFull) {
        const dd = matchFull[1].padStart(2, '0');
        const mm = matchFull[2].padStart(2, '0');
        const yyyy = matchFull[3];
        return `${yyyy}-${mm}-${dd}`;
    }

    const matchShort = token.match(/(\d{1,2})[/-](\d{1,2})/);
    if (matchShort) {
        const dd = Number(matchShort[1]);
        const mm = Number(matchShort[2]);
        let yyyy = refYear;
        // Xử lý chuyển giao năm (tháng 12 -> tháng 1 năm sau)
        if (refMonth === 12 && mm === 1) yyyy += 1;
        if (refMonth === 1 && mm === 12) yyyy -= 1;
        return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
    return null;
}

export interface ParsedWorkScheduleResult {
    entries: WorkScheduleEntry[];
    weekStartDate: string;
    weekEndDate: string;
    employeeCount: number;
    totalHours: number;
    datesDetected: string[];
    warnings: string[];
}

/**
 * Phân tích ma trận 2 chiều (dùng chung cho cả Excel .xlsx và CSV/TSV)
 */
export function parseWorkScheduleRows(
    rows: string[][],
    storeName: string,
    fallbackWeekStart?: string,
    updatedBy?: string
): ParsedWorkScheduleResult {
    const warnings: string[] = [];
    const cleanRows = rows.filter(r => r.some(cell => String(cell || '').trim().length > 0));

    if (cleanRows.length < 3) {
        throw new Error('Dữ liệu lịch làm việc cần ít nhất 2 dòng tiêu đề và 1 dòng nhân viên.');
    }

    const row1 = cleanRows[0].map(c => String(c || '').trim());
    const row2 = cleanRows[1].map(c => String(c || '').trim());

    // Tìm vị trí cột Bộ phận, User, Họ tên
    const deptIdx = row2.findIndex(c => /bộ phận|bo phan/i.test(c));
    const userIdx = row2.findIndex(c => /^user$|mã nv|ma nv/i.test(c));
    const nameIdx = row2.findIndex(c => /họ tên|ho ten|nhân viên/i.test(c));

    const resolvedDeptIdx = deptIdx >= 0 ? deptIdx : 0;
    const resolvedUserIdx = userIdx >= 0 ? userIdx : 1;
    const resolvedNameIdx = nameIdx >= 0 ? nameIdx : 2;

    const baseMonday = fallbackWeekStart || getStartOfWeek(new Date());
    const [refYear, refMonth] = baseMonday.split('-').map(Number);

    // Map từng cột Ca 1..Ca 6 với ngày tương ứng
    const columnMap: { colIdx: number; workDate: string; shiftNumber: ShiftNumber }[] = [];
    let lastDetectedDate: string | null = null;
    const detectedDatesSet = new Set<string>();

    for (let col = 0; col < Math.max(row1.length, row2.length); col++) {
        const headerDateToken = row1[col] || '';
        const parsedDate = parseDayTokenToDate(
            headerDateToken,
            refYear || new Date().getFullYear(),
            refMonth || new Date().getMonth() + 1
        );
        if (parsedDate) {
            lastDetectedDate = parsedDate;
        }

        const shiftHeader = row2[col] || '';
        const shiftMatch = shiftHeader.match(/ca\s*([1-6])/i);
        if (shiftMatch) {
            const shiftNum = Number(shiftMatch[1]) as ShiftNumber;
            const workDate = parsedDate || lastDetectedDate;
            if (workDate) {
                columnMap.push({ colIdx: col, workDate, shiftNumber: shiftNum });
                detectedDatesSet.add(workDate);
            }
        }
    }

    if (columnMap.length === 0) {
        throw new Error('Không nhận diện được các cột Ca 1..Ca 6 và ngày (T2..CN). Vui lòng kiểm tra lại đúng mẫu file.');
    }

    const sortedDates = Array.from(detectedDatesSet).sort();
    const weekStartDate = getMondayOfDate(sortedDates[0]);
    const weekEndDate = addDaysToDateStr(weekStartDate, 6);

    const entries: WorkScheduleEntry[] = [];
    const empSet = new Set<string>();
    let totalHours = 0;

    for (let r = 2; r < cleanRows.length; r++) {
        const cols = cleanRows[r];
        const rawDept = String(cols[resolvedDeptIdx] || '').trim();
        const rawEmpId = String(cols[resolvedUserIdx] || '').trim();
        const rawEmpName = cleanEmployeeName(String(cols[resolvedNameIdx] || '').trim());

        if (!rawEmpId || !rawEmpName) {
            continue;
        }

        empSet.add(rawEmpId);

        for (const mapping of columnMap) {
            const rawVal = String(cols[mapping.colIdx] || '').trim();
            if (!rawVal) continue;

            const normalizedVal = rawVal.replace(',', '.');
            let hours = Number(normalizedVal);
            if (Number.isNaN(hours)) {
                if (/^(x|✓|v|co|có)$/i.test(rawVal)) {
                    const def = SHIFT_DEFINITIONS.find(s => s.shiftNumber === mapping.shiftNumber);
                    hours = def?.defaultHours || 3;
                } else {
                    continue;
                }
            }
            if (hours <= 0) continue;

            totalHours += hours;
            entries.push({
                id: buildScheduleEntryId(storeName, mapping.workDate, rawEmpId, mapping.shiftNumber),
                store_name: storeName,
                week_start_date: weekStartDate,
                work_date: mapping.workDate,
                employee_id: rawEmpId,
                employee_name: rawEmpName,
                department: rawDept || 'Khác',
                shift_number: mapping.shiftNumber,
                hours,
                updated_by: updatedBy,
                updated_at: new Date().toISOString()
            });
        }
    }

    if (entries.length === 0) {
        warnings.push('Không tìm thấy ca làm việc nào có số giờ > 0 trong file.');
    }

    return {
        entries,
        weekStartDate,
        weekEndDate,
        employeeCount: empSet.size,
        totalHours,
        datesDetected: sortedDates,
        warnings
    };
}

/**
 * Phân tích dữ liệu CSV hoặc Excel dán trực tiếp theo định dạng chuẩn
 */
export function parseWorkScheduleText(
    rawText: string,
    storeName: string,
    fallbackWeekStart?: string,
    updatedBy?: string
): ParsedWorkScheduleResult {
    const lines = rawText
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .filter(l => l.trim().length > 0);

    if (lines.length < 3) {
        throw new Error('Dữ liệu lịch làm việc cần ít nhất 2 dòng tiêu đề và 1 dòng nhân viên.');
    }

    const delimiter: ',' | '\t' = lines[0].includes('\t') || lines[1].includes('\t') ? '\t' : ',';
    const rows = lines.map(line => splitDelimitedLine(line, delimiter));
    return parseWorkScheduleRows(rows, storeName, fallbackWeekStart, updatedBy);
}

function extractExcelCellText(val: unknown): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
        return String(val).trim();
    }
    if (val instanceof Date) {
        const dd = String(val.getDate()).padStart(2, '0');
        const mm = String(val.getMonth() + 1).padStart(2, '0');
        const yyyy = val.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
    }
    if (typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        if ('result' in obj && obj.result !== undefined) {
            return extractExcelCellText(obj.result);
        }
        if ('richText' in obj && Array.isArray(obj.richText)) {
            return obj.richText.map((part: any) => String(part?.text || '')).join('').trim();
        }
        if ('text' in obj && obj.text !== undefined) {
            return String(obj.text).trim();
        }
    }
    return '';
}

/**
 * Đọc và phân tích trực tiếp file Excel (.xlsx) bằng ExcelJS
 */
export async function parseWorkScheduleExcelFile(
    file: File,
    storeName: string,
    fallbackWeekStart?: string,
    updatedBy?: string
): Promise<ParsedWorkScheduleResult> {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const buffer = await file.arrayBuffer();
    await workbook.xlsx.load(buffer);

    const worksheet = workbook.worksheets[0];
    if (!worksheet) {
        throw new Error('File Excel không có sheet dữ liệu nào.');
    }

    const maxCols = Math.max(worksheet.columnCount || 0, 46);
    const rows: string[][] = [];

    worksheet.eachRow({ includeEmpty: false }, row => {
        const rowArr: string[] = [];
        for (let c = 1; c <= maxCols; c++) {
            const cell = row.getCell(c);
            rowArr.push(extractExcelCellText(cell.value));
        }
        rows.push(rowArr);
    });

    return parseWorkScheduleRows(rows, storeName, fallbackWeekStart, updatedBy);
}

// ==========================================
// SUPABASE CLOUD-FIRST + LOCALSTORAGE CACHE
// ==========================================

const LS_SCHEDULES_KEY = 'saleshub_work_schedules_cache_v1';
const LS_ADMIN_ROLES_KEY = 'saleshub_shift_admin_roles_cache_v1';
const LS_STORE_SETTINGS_KEY = 'saleshub_store_schedule_settings_v1';

export interface StoreScheduleSettings {
    store_name: string;
    require_hc_alert: boolean;
    updated_by?: string;
    updated_at?: string;
}

export const WORK_SCHEDULE_SQL_DDL = `-- 1. Bảng Lịch làm việc theo tuần / ST (6 ca/ngày)
CREATE TABLE IF NOT EXISTS public.work_schedules (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    week_start_date DATE NOT NULL,
    work_date DATE NOT NULL,
    employee_id TEXT NOT NULL,
    employee_name TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'Khác',
    shift_number INTEGER NOT NULL CHECK (shift_number BETWEEN 1 AND 6),
    hours NUMERIC(4,2) NOT NULL DEFAULT 3,
    updated_by TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (store_name, work_date, employee_id, shift_number)
);

CREATE INDEX IF NOT EXISTS idx_work_schedules_store_date ON public.work_schedules (store_name, work_date);
CREATE INDEX IF NOT EXISTS idx_work_schedules_week ON public.work_schedules (store_name, week_start_date);

ALTER TABLE public.work_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "work_schedules_all_policy" ON public.work_schedules;
CREATE POLICY "work_schedules_all_policy" ON public.work_schedules FOR ALL USING (true) WITH CHECK (true);

-- 2. Bảng Phân công Hành chính trong ca (Kho / Thu ngân / Roadshow / Khác)
CREATE TABLE IF NOT EXISTS public.shift_admin_assignments (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    work_date DATE NOT NULL,
    shift_number INTEGER NOT NULL CHECK (shift_number BETWEEN 1 AND 6),
    employee_id TEXT NOT NULL,
    employee_name TEXT,
    admin_role TEXT NOT NULL CHECK (admin_role IN ('KHO', 'THU_NGAN', 'ROADSHOW', 'KHAC')),
    note TEXT,
    updated_by TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (store_name, work_date, shift_number, employee_id, admin_role)
);

ALTER TABLE public.shift_admin_assignments
    DROP CONSTRAINT IF EXISTS shift_admin_assignments_admin_role_check;
ALTER TABLE public.shift_admin_assignments
    ADD CONSTRAINT shift_admin_assignments_admin_role_check
    CHECK (admin_role IN ('KHO', 'THU_NGAN', 'ROADSHOW', 'KHAC'));

-- Nâng cấp ràng buộc cho phép gán đồng thời nhiều nhiệm vụ (vd: Kho + Roadshow) trong cùng 1 ca
ALTER TABLE public.shift_admin_assignments
    DROP CONSTRAINT IF EXISTS shift_admin_assignments_store_name_work_date_shift_number_e_key;
ALTER TABLE public.shift_admin_assignments
    DROP CONSTRAINT IF EXISTS shift_admin_assignments_store_name_work_date_shift_number_em_key;
ALTER TABLE public.shift_admin_assignments
    DROP CONSTRAINT IF EXISTS shift_admin_assignments_store_name_work_date_shift_number_key;
ALTER TABLE public.shift_admin_assignments
    DROP CONSTRAINT IF EXISTS shift_admin_assignments_unique_role;
ALTER TABLE public.shift_admin_assignments
    ADD CONSTRAINT shift_admin_assignments_unique_role
    UNIQUE (store_name, work_date, shift_number, employee_id, admin_role);

CREATE INDEX IF NOT EXISTS idx_shift_admin_store_date ON public.shift_admin_assignments (store_name, work_date);

ALTER TABLE public.shift_admin_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "shift_admin_assignments_all_policy" ON public.shift_admin_assignments;
CREATE POLICY "shift_admin_assignments_all_policy" ON public.shift_admin_assignments FOR ALL USING (true) WITH CHECK (true);

-- 3. Bảng Cấu hình vận hành lịch làm việc theo ST
CREATE TABLE IF NOT EXISTS public.store_schedule_settings (
    store_name TEXT PRIMARY KEY,
    require_hc_alert BOOLEAN NOT NULL DEFAULT true,
    updated_by TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.store_schedule_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "store_schedule_settings_all_policy" ON public.store_schedule_settings;
CREATE POLICY "store_schedule_settings_all_policy" ON public.store_schedule_settings FOR ALL USING (true) WITH CHECK (true);`;

function readLocalArray<T>(key: string): T[] {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T[]) : [];
    } catch {
        return [];
    }
}

function writeLocalArray<T>(key: string, data: T[]) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch {
        // Bỏ qua nếu đầy quota LocalStorage
    }
}

function isTableMissingError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    return error.code === 'PGRST205' || /could not find the table/i.test(error.message || '');
}

function formatShiftAdminSaveError(error: { code?: string; message?: string } | null): string {
    const msg = error?.message || '';
    if (error?.code === '23514' || /shift_admin_assignments_admin_role_check/i.test(msg)) {
        return "Bảng shift_admin_assignments trên Supabase chưa cho phép giá trị 'ROADSHOW'. Admin vui lòng mở nút SQL và chạy lệnh cập nhật ràng buộc CHECK admin_role.";
    }
    if (error?.code === '42P10' || /no unique or exclusion constraint/i.test(msg)) {
        return 'Bảng shift_admin_assignments trên Supabase chưa cập nhật ràng buộc UNIQUE (..., admin_role) để hỗ trợ gán song song Hành chính + Roadshow. Admin vui lòng mở nút SQL và chạy lệnh migration.';
    }
    return msg || 'Lỗi lưu phân công hành chính lên Supabase.';
}

export interface FetchScheduleResult {
    schedules: WorkScheduleEntry[];
    adminAssignments: ShiftAdminAssignment[];
    tableReady: boolean;
    source: 'cloud' | 'local';
    error?: string;
}

/**
 * Tải lịch làm việc + phân công hành chính trong khoảng ngày [startDate..endDate]
 */
function matchesAnyStore(
    itemStore: string,
    targetStores: string[],
    knownStores?: Array<{ code?: string; name: string; id?: string }>
): boolean {
    if (targetStores.length === 0) return true;
    return targetStores.some(target => isStoreMatch(itemStore, target, knownStores));
}

function deduplicateScheduleItems<T extends { store_name: string; updated_at?: string }>(
    items: T[],
    keyFn: (item: T) => string,
    preferredStores: string[]
): T[] {
    const map = new Map<string, T>();
    items.forEach(item => {
        const key = keyFn(item);
        const existing = map.get(key);
        if (!existing) {
            map.set(key, item);
            return;
        }
        const itemExact = preferredStores.includes(item.store_name);
        const existingExact = preferredStores.includes(existing.store_name);
        if (itemExact && !existingExact) {
            map.set(key, item);
            return;
        }
        if (itemExact === existingExact) {
            const itemTime = item.updated_at ? Date.parse(item.updated_at) : 0;
            const existingTime = existing.updated_at ? Date.parse(existing.updated_at) : 0;
            if (itemTime > existingTime) {
                map.set(key, item);
            }
        }
    });
    return Array.from(map.values());
}

export async function fetchSchedulesInRange(
    storeNames: string[],
    startDate: string,
    endDate: string,
    knownStores?: Array<{ code?: string; name: string; id?: string }>
): Promise<FetchScheduleResult> {
    const localSchedules = deduplicateScheduleItems(
        readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(
            item =>
                item.work_date >= startDate &&
                item.work_date <= endDate &&
                matchesAnyStore(item.store_name, storeNames, knownStores)
        ),
        item => `${String(item.employee_id).trim()}__${item.work_date}__${item.shift_number}`,
        storeNames
    );
    const localAdmins = deduplicateScheduleItems(
        readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(
            item =>
                item.work_date >= startDate &&
                item.work_date <= endDate &&
                matchesAnyStore(item.store_name, storeNames, knownStores)
        ),
        item => `${item.work_date}__${item.shift_number}__${String(item.employee_id).trim()}__${item.admin_role}`,
        storeNames
    );

    try {
        const schedQuery = supabase
            .from('work_schedules')
            .select('*')
            .gte('work_date', startDate)
            .lte('work_date', endDate);

        const adminQuery = supabase
            .from('shift_admin_assignments')
            .select('*')
            .gte('work_date', startDate)
            .lte('work_date', endDate);

        const [schedRes, adminRes] = await Promise.all([schedQuery, adminQuery]);

        if (isTableMissingError(schedRes.error) || isTableMissingError(adminRes.error)) {
            return {
                schedules: localSchedules,
                adminAssignments: localAdmins,
                tableReady: false,
                source: 'local',
                error: 'Chưa khởi tạo bảng lịch làm việc trên Supabase.'
            };
        }

        if (schedRes.error) throw schedRes.error;
        if (adminRes.error) throw adminRes.error;

        const cloudSchedules = deduplicateScheduleItems(
            ((schedRes.data || []) as WorkScheduleEntry[]).filter(item =>
                matchesAnyStore(item.store_name, storeNames, knownStores)
            ),
            item => `${String(item.employee_id).trim()}__${item.work_date}__${item.shift_number}`,
            storeNames
        );
        const cloudAdmins = deduplicateScheduleItems(
            ((adminRes.data || []) as ShiftAdminAssignment[]).filter(item =>
                matchesAnyStore(item.store_name, storeNames, knownStores)
            ),
            item => `${item.work_date}__${item.shift_number}__${String(item.employee_id).trim()}__${item.admin_role}`,
            storeNames
        );

        // Cập nhật cache LocalStorage cho khoảng ngày này
        const allCachedSched = readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(
            item => !(item.work_date >= startDate && item.work_date <= endDate && matchesAnyStore(item.store_name, storeNames, knownStores))
        );
        writeLocalArray(LS_SCHEDULES_KEY, [...allCachedSched, ...cloudSchedules]);

        const allCachedAdmin = readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(
            item => !(item.work_date >= startDate && item.work_date <= endDate && matchesAnyStore(item.store_name, storeNames, knownStores))
        );
        writeLocalArray(LS_ADMIN_ROLES_KEY, [...allCachedAdmin, ...cloudAdmins]);

        return {
            schedules: cloudSchedules,
            adminAssignments: cloudAdmins,
            tableReady: true,
            source: 'cloud'
        };
    } catch (err: any) {
        return {
            schedules: localSchedules,
            adminAssignments: localAdmins,
            tableReady: true,
            source: 'local',
            error: err?.message || 'Lỗi kết nối Supabase, đang hiển thị dữ liệu cache.'
        };
    }
}

/**
 * Lưu / Import toàn bộ lịch tuần cho 1 ST
 */
export async function saveWeekSchedules(
    storeName: string,
    weekStartDate: string,
    weekEndDate: string,
    entries: WorkScheduleEntry[],
    replaceExistingWeek: boolean = true
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    // Luôn lưu cache local ngay
    const cached = readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(item => {
        if (replaceExistingWeek) {
            return !(item.store_name === storeName && item.work_date >= weekStartDate && item.work_date <= weekEndDate);
        }
        return !entries.some(e => e.id === item.id);
    });
    writeLocalArray(LS_SCHEDULES_KEY, [...cached, ...entries]);

    try {
        if (replaceExistingWeek) {
            const { error: delErr } = await supabase
                .from('work_schedules')
                .delete()
                .eq('store_name', storeName)
                .gte('work_date', weekStartDate)
                .lte('work_date', weekEndDate);

            if (isTableMissingError(delErr)) {
                return { success: false, tableReady: false, error: 'Chưa tạo bảng work_schedules trên Supabase.' };
            }
            if (delErr) throw delErr;
        }

        if (entries.length > 0) {
            // Upsert theo lô 200 dòng để an toàn
            for (let i = 0; i < entries.length; i += 200) {
                const chunk = entries.slice(i, i + 200);
                const { error: upErr } = await supabase
                    .from('work_schedules')
                    .upsert(chunk, { onConflict: 'store_name,work_date,employee_id,shift_number' });
                if (isTableMissingError(upErr)) {
                    return { success: false, tableReady: false, error: 'Chưa tạo bảng work_schedules trên Supabase.' };
                }
                if (upErr) throw upErr;
            }
        }

        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message || 'Lỗi lưu lịch làm việc lên Supabase.' };
    }
}

/**
 * Bật / tắt nhanh 1 ca làm việc của 1 nhân viên
 */
export async function toggleEmployeeShift(
    entry: WorkScheduleEntry,
    isWorking: boolean
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const cached = readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(
        item =>
            !(
                item.store_name === entry.store_name &&
                item.work_date === entry.work_date &&
                item.employee_id === entry.employee_id &&
                item.shift_number === entry.shift_number
            )
    );
    if (isWorking) {
        cached.push(entry);
    }
    writeLocalArray(LS_SCHEDULES_KEY, cached);

    try {
        if (isWorking) {
            const { error } = await supabase
                .from('work_schedules')
                .upsert(entry, { onConflict: 'store_name,work_date,employee_id,shift_number' });
            if (isTableMissingError(error)) return { success: false, tableReady: false };
            if (error) throw error;
        } else {
            const { error } = await supabase
                .from('work_schedules')
                .delete()
                .eq('store_name', entry.store_name)
                .eq('work_date', entry.work_date)
                .eq('employee_id', entry.employee_id)
                .eq('shift_number', entry.shift_number);
            if (isTableMissingError(error)) return { success: false, tableReady: false };
            if (error) throw error;
        }
        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message };
    }
}

/**
 * Gán hoặc gỡ nhiệm vụ Hành chính (Kho / Thu ngân / Khác) cho nhân viên trong ca
 */
export async function saveShiftAdminAssignment(
    assignment: ShiftAdminAssignment | null,
    targetKey: { store_name: string; work_date: string; shift_number: ShiftNumber; employee_id: string; admin_role?: AdminTaskRole }
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const cached = readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(item => {
        const sameShift =
            item.store_name === targetKey.store_name &&
            item.work_date === targetKey.work_date &&
            item.shift_number === targetKey.shift_number &&
            item.employee_id === targetKey.employee_id;
        if (!sameShift) return true;
        if (targetKey.admin_role) return item.admin_role !== targetKey.admin_role;
        return false;
    });
    if (assignment) {
        cached.push(assignment);
    }
    writeLocalArray(LS_ADMIN_ROLES_KEY, cached);

    try {
        if (assignment) {
            const { error } = await supabase
                .from('shift_admin_assignments')
                .upsert(assignment, { onConflict: 'store_name,work_date,shift_number,employee_id,admin_role' });
            if (isTableMissingError(error)) return { success: false, tableReady: false };
            if (error) throw error;
        } else {
            let delQuery = supabase
                .from('shift_admin_assignments')
                .delete()
                .eq('store_name', targetKey.store_name)
                .eq('work_date', targetKey.work_date)
                .eq('shift_number', targetKey.shift_number)
                .eq('employee_id', targetKey.employee_id);
            if (targetKey.admin_role) {
                delQuery = delQuery.eq('admin_role', targetKey.admin_role);
            }
            const { error } = await delQuery;
            if (isTableMissingError(error)) return { success: false, tableReady: false };
            if (error) throw error;
        }
        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: formatShiftAdminSaveError(err) };
    }
}

/**
 * Gán hoặc gỡ hàng loạt nhiệm vụ Hành chính theo nhiều ngày / nhiều ca / nhiều nhân viên
 */
export async function saveBatchShiftAdminAssignments(
    assignments: ShiftAdminAssignment[],
    deleteTargets: { store_name: string; work_date: string; shift_number: ShiftNumber; employee_id: string; admin_role?: AdminTaskRole }[]
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const deleteAllKeySet = new Set(
        deleteTargets
            .filter(t => !t.admin_role)
            .map(t => `${t.store_name}__${t.work_date}__${t.shift_number}__${t.employee_id}`)
    );
    const deleteRoleKeySet = new Set(
        deleteTargets
            .filter(t => Boolean(t.admin_role))
            .map(t => `${t.store_name}__${t.work_date}__${t.shift_number}__${t.employee_id}__${t.admin_role}`)
    );
    const upsertRoleKeySet = new Set(
        assignments.map(a => `${a.store_name}__${a.work_date}__${a.shift_number}__${a.employee_id}__${a.admin_role}`)
    );

    const cached = readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(item => {
        const shiftKey = `${item.store_name}__${item.work_date}__${item.shift_number}__${item.employee_id}`;
        const roleKey = `${shiftKey}__${item.admin_role}`;
        return !deleteAllKeySet.has(shiftKey) && !deleteRoleKeySet.has(roleKey) && !upsertRoleKeySet.has(roleKey);
    });
    cached.push(...assignments);
    writeLocalArray(LS_ADMIN_ROLES_KEY, cached);

    try {
        if (deleteTargets.length > 0) {
            for (const target of deleteTargets) {
                let delQuery = supabase
                    .from('shift_admin_assignments')
                    .delete()
                    .eq('store_name', target.store_name)
                    .eq('work_date', target.work_date)
                    .eq('shift_number', target.shift_number)
                    .eq('employee_id', target.employee_id);
                if (target.admin_role) {
                    delQuery = delQuery.eq('admin_role', target.admin_role);
                }
                const { error } = await delQuery;
                if (isTableMissingError(error)) return { success: false, tableReady: false };
                if (error) throw error;
            }
        }

        if (assignments.length > 0) {
            for (let i = 0; i < assignments.length; i += 200) {
                const chunk = assignments.slice(i, i + 200);
                const { error } = await supabase
                    .from('shift_admin_assignments')
                    .upsert(chunk, { onConflict: 'store_name,work_date,shift_number,employee_id,admin_role' });
                if (isTableMissingError(error)) return { success: false, tableReady: false };
                if (error) throw error;
            }
        }

        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: formatShiftAdminSaveError(err) };
    }
}

export interface DayShiftEditItem {
    shiftNumber: ShiftNumber;
    isWorking: boolean;
    hours: number;
    adminRoles: AdminTaskRole[];
    adminNote?: string;
}

/**
 * Lưu đồng bộ toàn bộ 6 ca (giờ công + Hành chính/Roadshow, hỗ trợ cả ca nghỉ & gán song song nhiều nhiệm vụ)
 */
export async function saveEmployeeDayShifts(params: {
    storeName: string;
    weekStartDate: string;
    workDate: string;
    employeeId: string;
    employeeName: string;
    department: string;
    shifts: DayShiftEditItem[];
    updatedBy?: string;
}): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const { storeName, weekStartDate, workDate, employeeId, employeeName, department, shifts, updatedBy } = params;
    const nowIso = new Date().toISOString();

    const upsertsSched: WorkScheduleEntry[] = [];
    const upsertsAdmin: ShiftAdminAssignment[] = [];

    shifts.forEach(item => {
        if (item.isWorking && item.hours > 0) {
            upsertsSched.push({
                id: buildScheduleEntryId(storeName, workDate, employeeId, item.shiftNumber),
                store_name: storeName,
                week_start_date: weekStartDate,
                work_date: workDate,
                employee_id: employeeId,
                employee_name: employeeName,
                department,
                shift_number: item.shiftNumber,
                hours: item.hours,
                updated_by: updatedBy,
                updated_at: nowIso
            });
        }

        // Luôn lưu nhiệm vụ Hành chính / Roadshow kể cả khi nhân viên KHÔNG có ca làm việc (vd: Ca 1 nghỉ nhưng tham gia RS)
        const uniqueRoles = Array.from(new Set(item.adminRoles || []));
        uniqueRoles.forEach(role => {
            upsertsAdmin.push({
                id: buildAdminAssignmentId(storeName, workDate, employeeId, item.shiftNumber, role),
                store_name: storeName,
                work_date: workDate,
                shift_number: item.shiftNumber,
                employee_id: employeeId,
                employee_name: employeeName,
                admin_role: role,
                note: role === 'KHAC' ? (item.adminNote?.trim() || undefined) : undefined,
                updated_by: updatedBy,
                updated_at: nowIso
            });
        });
    });

    // Cập nhật LocalStorage cache trước
    const cachedSched = readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(
        s => !(s.store_name === storeName && s.work_date === workDate && s.employee_id === employeeId)
    );
    cachedSched.push(...upsertsSched);
    writeLocalArray(LS_SCHEDULES_KEY, cachedSched);

    const cachedAdmin = readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(
        a => !(a.store_name === storeName && a.work_date === workDate && a.employee_id === employeeId)
    );
    cachedAdmin.push(...upsertsAdmin);
    writeLocalArray(LS_ADMIN_ROLES_KEY, cachedAdmin);

    try {
        // 1. Upsert lịch làm việc & phân công HC trước để tránh mất dữ liệu cũ nếu có lỗi ràng buộc/mạng
        if (upsertsSched.length > 0) {
            const { error: insSchedErr } = await supabase
                .from('work_schedules')
                .upsert(upsertsSched, { onConflict: 'store_name,work_date,employee_id,shift_number' });
            if (isTableMissingError(insSchedErr)) return { success: false, tableReady: false };
            if (insSchedErr) throw insSchedErr;
        }

        if (upsertsAdmin.length > 0) {
            const { error: insAdminErr } = await supabase
                .from('shift_admin_assignments')
                .upsert(upsertsAdmin, { onConflict: 'store_name,work_date,shift_number,employee_id,admin_role' });
            if (isTableMissingError(insAdminErr)) return { success: false, tableReady: false };
            if (insAdminErr) throw insAdminErr;
        }

        // 2. Sau khi upsert thành công mới xóa các ca không còn được chọn
        const keptSchedShifts = upsertsSched.map(s => s.shift_number);
        let delSchedQuery = supabase
            .from('work_schedules')
            .delete()
            .eq('store_name', storeName)
            .eq('work_date', workDate)
            .eq('employee_id', employeeId);
        if (keptSchedShifts.length > 0) {
            delSchedQuery = delSchedQuery.not('shift_number', 'in', `(${keptSchedShifts.join(',')})`);
        }
        const { error: delSchedErr } = await delSchedQuery;
        if (isTableMissingError(delSchedErr)) return { success: false, tableReady: false };
        if (delSchedErr) throw delSchedErr;

        // Xóa chính xác các (shift_number, admin_role) đã bị gỡ bỏ
        const { data: existingAdminRows, error: fetchAdminErr } = await supabase
            .from('shift_admin_assignments')
            .select('shift_number, admin_role')
            .eq('store_name', storeName)
            .eq('work_date', workDate)
            .eq('employee_id', employeeId);
        if (isTableMissingError(fetchAdminErr)) return { success: false, tableReady: false };
        if (fetchAdminErr) throw fetchAdminErr;

        const keptAdminKeySet = new Set(upsertsAdmin.map(a => `${a.shift_number}__${a.admin_role}`));
        const obsoleteAdmins = (existingAdminRows || []).filter(
            r => !keptAdminKeySet.has(`${r.shift_number}__${r.admin_role}`)
        );
        for (const obs of obsoleteAdmins) {
            const { error: delOneErr } = await supabase
                .from('shift_admin_assignments')
                .delete()
                .eq('store_name', storeName)
                .eq('work_date', workDate)
                .eq('employee_id', employeeId)
                .eq('shift_number', obs.shift_number)
                .eq('admin_role', obs.admin_role);
            if (isTableMissingError(delOneErr)) return { success: false, tableReady: false };
            if (delOneErr) throw delOneErr;
        }

        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: formatShiftAdminSaveError(err) };
    }
}

export function getTodayStr(): string {
    return getTodayDateString();
}

export interface DepartmentBadgeMeta {
    shortLabel: string;
    badgeClass: string;
    rank: number;
}

/**
 * Chuẩn hóa màu sắc nhận diện và thứ tự sắp xếp bộ phận:
 * 1. All In One -> 2. Quản lý -> 3. Trưởng ca -> 4. Tiếp đón -> 5. Khác
 */
export function getDepartmentMeta(department: string): DepartmentBadgeMeta {
    const dep = (department || '').trim();
    const lower = dep.toLowerCase();

    if (/all\s*in\s*one|\baio\b/i.test(lower)) {
        return {
            shortLabel: 'All In One',
            badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
            rank: 1
        };
    }
    if (/quản\s*lý|quan\s*ly/i.test(lower)) {
        return {
            shortLabel: 'Quản lý',
            badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
            rank: 2
        };
    }
    if (/trưởng\s*ca|truong\s*ca/i.test(lower)) {
        return {
            shortLabel: 'Trưởng ca',
            badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
            rank: 3
        };
    }
    if (/tiếp\s*đón|tiep\s*don/i.test(lower)) {
        return {
            shortLabel: 'Tiếp đón',
            badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
            rank: 4
        };
    }
    return {
        shortLabel: dep || 'Khác',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        rank: 5
    };
}

export function compareByDepartmentAndName(
    a: { department: string; employee_name: string },
    b: { department: string; employee_name: string }
): number {
    const rankDiff = getDepartmentMeta(a.department).rank - getDepartmentMeta(b.department).rank;
    if (rankDiff !== 0) return rankDiff;
    return a.employee_name.localeCompare(b.employee_name, 'vi');
}

export interface ContiguousShiftBlock {
    shifts: ShiftNumber[];
    startShift: ShiftNumber;
    endShift: ShiftNumber;
    label: string;
    timeRange: string;
    totalHours: number;
}

/**
 * Gom nhóm các ca liên tiếp thành từng block (VD: [1,2,3] -> Ca 1-3 (08:00-15:00), [1,2,5] -> 2 block ca gãy)
 */
export function groupContiguousShifts(
    entries: { shift_number: ShiftNumber; hours?: number }[]
): ContiguousShiftBlock[] {
    if (!entries || entries.length === 0) return [];
    const sorted = [...entries].sort((a, b) => a.shift_number - b.shift_number);

    // Loại bỏ trùng shift_number nếu có
    const unique: { shift_number: ShiftNumber; hours: number }[] = [];
    for (const item of sorted) {
        if (!unique.some(u => u.shift_number === item.shift_number)) {
            const def = SHIFT_DEFINITIONS.find(d => d.shiftNumber === item.shift_number);
            unique.push({
                shift_number: item.shift_number,
                hours: Number(item.hours ?? def?.defaultHours ?? 0)
            });
        }
    }

    const blocks: { shift_number: ShiftNumber; hours: number }[][] = [];
    for (const item of unique) {
        const lastBlock = blocks[blocks.length - 1];
        if (lastBlock && lastBlock[lastBlock.length - 1].shift_number + 1 === item.shift_number) {
            lastBlock.push(item);
        } else {
            blocks.push([item]);
        }
    }

    return blocks.map(block => {
        const startShift = block[0].shift_number;
        const endShift = block[block.length - 1].shift_number;
        const startDef = SHIFT_DEFINITIONS.find(d => d.shiftNumber === startShift)!;
        const endDef = SHIFT_DEFINITIONS.find(d => d.shiftNumber === endShift)!;
        const startTime = `${String(startDef.startHour).padStart(2, '0')}:${String(startDef.startMinute).padStart(2, '0')}`;
        const endTime = `${String(endDef.endHour).padStart(2, '0')}:${String(endDef.endMinute).padStart(2, '0')}`;
        const label = startShift === endShift ? `Ca ${startShift}` : `Ca ${startShift}–${endShift}`;
        const totalHours = block.reduce((sum, b) => sum + b.hours, 0);

        return {
            shifts: block.map(b => b.shift_number),
            startShift,
            endShift,
            label,
            timeRange: `${startTime}–${endTime}`,
            totalHours
        };
    });
}

export interface FetchStoreSettingsResult {
    settings: StoreScheduleSettings;
    tableReady: boolean;
}

/**
 * Lấy cấu hình cảnh báo thiếu Hành chính của 1 ST (Cloud-first + LocalStorage cache)
 */
export async function fetchStoreScheduleSettings(storeName: string): Promise<FetchStoreSettingsResult> {
    const cachedList = readLocalArray<StoreScheduleSettings>(LS_STORE_SETTINGS_KEY);
    const localFound = cachedList.find(s => s.store_name === storeName);
    const fallback: StoreScheduleSettings = localFound || {
        store_name: storeName,
        require_hc_alert: true
    };

    if (!storeName) return { settings: fallback, tableReady: true };

    try {
        const { data, error } = await supabase
            .from('store_schedule_settings')
            .select('*')
            .eq('store_name', storeName)
            .maybeSingle();

        if (isTableMissingError(error)) {
            return { settings: fallback, tableReady: false };
        }
        if (error) {
            return { settings: fallback, tableReady: true };
        }
        if (data) {
            const setting = data as StoreScheduleSettings;
            const nextCache = cachedList.filter(s => s.store_name !== storeName);
            nextCache.push(setting);
            writeLocalArray(LS_STORE_SETTINGS_KEY, nextCache);
            return { settings: setting, tableReady: true };
        }
        return { settings: fallback, tableReady: true };
    } catch {
        return { settings: fallback, tableReady: true };
    }
}

/**
 * Lưu cấu hình cảnh báo thiếu Hành chính của 1 ST lên Supabase Cloud + LocalStorage
 */
export async function saveStoreScheduleSettings(
    storeName: string,
    requireHcAlert: boolean,
    updatedBy?: string
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const payload: StoreScheduleSettings = {
        store_name: storeName,
        require_hc_alert: requireHcAlert,
        updated_by: updatedBy,
        updated_at: new Date().toISOString()
    };

    const cachedList = readLocalArray<StoreScheduleSettings>(LS_STORE_SETTINGS_KEY).filter(
        s => s.store_name !== storeName
    );
    cachedList.push(payload);
    writeLocalArray(LS_STORE_SETTINGS_KEY, cachedList);

    try {
        const { error } = await supabase
            .from('store_schedule_settings')
            .upsert(payload, { onConflict: 'store_name' });
        if (isTableMissingError(error)) {
            return { success: false, tableReady: false, error: 'Chưa tạo bảng store_schedule_settings trên Supabase.' };
        }
        if (error) throw error;
        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message };
    }
}

/**
 * Xóa toàn bộ lịch làm việc (và tùy chọn xóa luôn phân công Hành chính) của 1 tuần tại 1 ST
 */
export async function deleteWeekSchedules(
    storeName: string,
    weekStartDate: string,
    weekEndDate: string,
    includeAdminAssignments: boolean = true
): Promise<{ success: boolean; tableReady: boolean; error?: string }> {
    const cachedSched = readLocalArray<WorkScheduleEntry>(LS_SCHEDULES_KEY).filter(
        item => !(item.store_name === storeName && item.work_date >= weekStartDate && item.work_date <= weekEndDate)
    );
    writeLocalArray(LS_SCHEDULES_KEY, cachedSched);

    if (includeAdminAssignments) {
        const cachedAdmin = readLocalArray<ShiftAdminAssignment>(LS_ADMIN_ROLES_KEY).filter(
            item => !(item.store_name === storeName && item.work_date >= weekStartDate && item.work_date <= weekEndDate)
        );
        writeLocalArray(LS_ADMIN_ROLES_KEY, cachedAdmin);
    }

    try {
        const { error: schedErr } = await supabase
            .from('work_schedules')
            .delete()
            .eq('store_name', storeName)
            .gte('work_date', weekStartDate)
            .lte('work_date', weekEndDate);

        if (isTableMissingError(schedErr)) {
            return { success: false, tableReady: false, error: 'Chưa tạo bảng work_schedules trên Supabase.' };
        }
        if (schedErr) throw schedErr;

        if (includeAdminAssignments) {
            const { error: adminErr } = await supabase
                .from('shift_admin_assignments')
                .delete()
                .eq('store_name', storeName)
                .gte('work_date', weekStartDate)
                .lte('work_date', weekEndDate);
            if (isTableMissingError(adminErr)) {
                return { success: false, tableReady: false, error: 'Chưa tạo bảng shift_admin_assignments trên Supabase.' };
            }
            if (adminErr) throw adminErr;
        }

        return { success: true, tableReady: true };
    } catch (err: any) {
        return { success: false, tableReady: true, error: err?.message || 'Lỗi xóa lịch tuần trên Supabase.' };
    }
}

/**
 * Xuất file Excel (.xlsx) chuẩn đúng cấu trúc 2 dòng tiêu đề để có thể chỉnh sửa và nhập lại
 */
export async function exportWorkScheduleToXlsx(params: {
    storeName: string;
    weekStartDate: string;
    weekDays: { date: string; dayLabel: string; shortDate: string }[];
    employees: { employee_id: string; employee_name: string; department: string; totalHours: number }[];
    schedules: WorkScheduleEntry[];
    adminAssignments: ShiftAdminAssignment[];
}): Promise<void> {
    const { storeName, weekStartDate, weekDays, employees, schedules, adminAssignments } = params;
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();

    // Sheet 1: Lịch làm việc (đúng chuẩn 2 dòng tiêu đề để import lại được ngay)
    const ws = workbook.addWorksheet('Lich_Lam_Viec');

    const row1: string[] = ['', '', '', ''];
    const row2: string[] = ['Bộ phận', 'User', 'Họ tên', 'Tổng'];

    weekDays.forEach(d => {
        for (let i = 0; i < 6; i++) {
            row1.push(`${d.dayLabel} (${d.shortDate})`);
        }
        SHIFT_DEFINITIONS.forEach(s => row2.push(s.label));
    });

    ws.addRow(row1);
    ws.addRow(row2);

    // Merge ô ngày ở dòng 1 (mỗi ngày 6 cột ca)
    for (let dayIdx = 0; dayIdx < weekDays.length; dayIdx++) {
        const startCol = 5 + dayIdx * 6;
        const endCol = startCol + 5;
        ws.mergeCells(1, startCol, 1, endCol);
    }

    // Style 2 dòng header
    [1, 2].forEach(rIdx => {
        const r = ws.getRow(rIdx);
        r.font = { bold: true, size: 10 };
        r.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    employees.forEach(emp => {
        const rowValues: (string | number)[] = [
            emp.department,
            emp.employee_id,
            emp.employee_name,
            emp.totalHours
        ];
        weekDays.forEach(d => {
            SHIFT_DEFINITIONS.forEach(s => {
                const found = schedules.find(
                    item =>
                        item.employee_id === emp.employee_id &&
                        item.work_date === d.date &&
                        item.shift_number === s.shiftNumber
                );
                rowValues.push(found ? Number(found.hours) : '');
            });
        });
        ws.addRow(rowValues);
    });

    ws.getColumn(1).width = 26;
    ws.getColumn(2).width = 12;
    ws.getColumn(3).width = 24;
    ws.getColumn(4).width = 8;
    for (let c = 5; c <= 4 + weekDays.length * 6; c++) {
        ws.getColumn(c).width = 6;
    }

    // Sheet 2: Danh sách phân công Hành chính (Kho / Thu ngân / Khác)
    if (adminAssignments.length > 0) {
        const wsAdmin = workbook.addWorksheet('Hanh_Chinh');
        wsAdmin.addRow(['Ngày', 'Ca', 'Mã NV', 'Họ tên', 'Nhiệm vụ Hành chính']);
        wsAdmin.getRow(1).font = { bold: true };
        adminAssignments
            .slice()
            .sort((a, b) => a.work_date.localeCompare(b.work_date) || a.shift_number - b.shift_number)
            .forEach(adm => {
                wsAdmin.addRow([
                    adm.work_date.split('-').reverse().join('/'),
                    `Ca ${adm.shift_number}`,
                    adm.employee_id,
                    adm.employee_name || '',
                    getAdminRoleDisplay(adm.admin_role, adm.note)
                ]);
            });
        wsAdmin.getColumn(1).width = 14;
        wsAdmin.getColumn(2).width = 8;
        wsAdmin.getColumn(3).width = 12;
        wsAdmin.getColumn(4).width = 24;
        wsAdmin.getColumn(5).width = 24;
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    const cleanStore = storeName.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 20) || 'ST';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lich_Lam_Viec_${cleanStore}_${weekStartDate}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
}
