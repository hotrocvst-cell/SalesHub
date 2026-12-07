import { supabase } from '../../../core/lib/supabase';
import { cleanEmployeeName } from '../../../core/lib/formatters';

export const EMPLOYEE_UNIT_PRICE_SQL = `-- Chạy 1 lần trong Supabase SQL Editor (Quản trị viên ADMIN)
CREATE TABLE IF NOT EXISTS public.employee_unit_price_sessions (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    report_date TEXT DEFAULT '',
    records_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT DEFAULT '',
    CONSTRAINT employee_unit_price_sessions_store_month_year_key UNIQUE (store_name, month, year)
);

CREATE INDEX IF NOT EXISTS idx_employee_unit_price_month_year
    ON public.employee_unit_price_sessions (month, year);

ALTER TABLE public.employee_unit_price_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read employee unit price" ON public.employee_unit_price_sessions;
CREATE POLICY "Allow read employee unit price"
    ON public.employee_unit_price_sessions FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow upsert employee unit price" ON public.employee_unit_price_sessions;
CREATE POLICY "Allow upsert employee unit price"
    ON public.employee_unit_price_sessions FOR ALL
    USING (true)
    WITH CHECK (true);`;

const CACHE_KEY = 'saleshub_employee_unit_price_sessions_v1';

export interface EmployeeUnitPriceRecord {
    employee_id: string;
    employee_name: string;
    phone_qty: number;
    phone_dtqd: number;
    tablet_qty: number;
    tablet_dtqd: number;
}

export interface EmployeeUnitPriceSession {
    id: string;
    store_name: string;
    month: number;
    year: number;
    report_date?: string;
    records_json: EmployeeUnitPriceRecord[];
    updated_at?: string;
    updated_by?: string;
}

export interface ComputedUnitPriceMetrics {
    phonePrice: number;
    tabletPrice: number;
    totalQty: number;
    totalDtqd: number;
    combinedPrice: number;
}

export function computeUnitPriceStats(
    rec: Pick<EmployeeUnitPriceRecord, 'phone_qty' | 'phone_dtqd' | 'tablet_qty' | 'tablet_dtqd'>
): ComputedUnitPriceMetrics {
    const phoneQty = Math.max(0, Number(rec.phone_qty) || 0);
    const phoneDtqd = Number(rec.phone_dtqd) || 0;
    const tabletQty = Math.max(0, Number(rec.tablet_qty) || 0);
    const tabletDtqd = Number(rec.tablet_dtqd) || 0;

    const phonePrice = phoneQty > 0 ? Number((phoneDtqd / phoneQty).toFixed(2)) : 0;
    const tabletPrice = tabletQty > 0 ? Number((tabletDtqd / tabletQty).toFixed(2)) : 0;
    const totalQty = phoneQty + tabletQty;
    const totalDtqd = Number((phoneDtqd + tabletDtqd).toFixed(2));
    const combinedPrice = totalQty > 0 ? Number((totalDtqd / totalQty).toFixed(2)) : 0;

    return { phonePrice, tabletPrice, totalQty, totalDtqd, combinedPrice };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    return (
        error.code === 'PGRST205' ||
        error.code === '42P01' ||
        Boolean(
            error.message &&
                (error.message.toLowerCase().includes('could not find the table') ||
                    error.message.toLowerCase().includes('does not exist'))
        )
    );
}

function readCache(): EmployeeUnitPriceSession[] {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeCache(rows: EmployeeUnitPriceSession[]): void {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
    } catch {
        // Ignore quota errors
    }
}

export function buildUnitPriceSessionId(storeName: string, month: number, year: number): string {
    return `${storeName.trim()}__${year}_${String(month).padStart(2, '0')}`;
}

export async function fetchEmployeeUnitPriceSessions(month: number, year: number): Promise<{
    success: boolean;
    data: EmployeeUnitPriceSession[];
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}> {
    const cached = readCache().filter(s => s.month === month && s.year === year);
    try {
        const { data, error } = await supabase
            .from('employee_unit_price_sessions')
            .select('*')
            .eq('month', month)
            .eq('year', year)
            .order('store_name', { ascending: true });

        if (isMissingTableError(error)) {
            return { success: false, data: cached, tableReady: false, storageType: 'local', error: error?.message };
        }
        if (error) {
            return { success: false, data: cached, tableReady: true, storageType: 'local', error: error.message };
        }

        const cloudRows: EmployeeUnitPriceSession[] = (data || []).map((row: any) => ({
            id: row.id || buildUnitPriceSessionId(row.store_name, row.month, row.year),
            store_name: String(row.store_name || ''),
            month: Number(row.month) || month,
            year: Number(row.year) || year,
            report_date: row.report_date || '',
            records_json: Array.isArray(row.records_json)
                ? row.records_json.map((r: any) => ({
                      employee_id: String(r.employee_id || '').trim(),
                      employee_name: cleanEmployeeName(String(r.employee_name || '')),
                      phone_qty: Number(r.phone_qty) || 0,
                      phone_dtqd: Number(r.phone_dtqd) || 0,
                      tablet_qty: Number(r.tablet_qty) || 0,
                      tablet_dtqd: Number(r.tablet_dtqd) || 0
                  }))
                : [],
            updated_at: row.updated_at,
            updated_by: row.updated_by
        }));

        const nextCache = [...readCache().filter(s => !(s.month === month && s.year === year)), ...cloudRows];
        writeCache(nextCache);

        return { success: true, data: cloudRows, tableReady: true, storageType: 'cloud' };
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

export async function saveEmployeeUnitPriceSession(params: {
    storeName: string;
    month: number;
    year: number;
    reportDate?: string;
    records: EmployeeUnitPriceRecord[];
    updatedBy?: string;
}): Promise<{
    success: boolean;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    record: EmployeeUnitPriceSession;
    error?: string;
}> {
    const id = buildUnitPriceSessionId(params.storeName, params.month, params.year);
    const nowIso = new Date().toISOString();
    const record: EmployeeUnitPriceSession = {
        id,
        store_name: params.storeName.trim(),
        month: params.month,
        year: params.year,
        report_date: params.reportDate || '',
        records_json: params.records.map(r => ({
            employee_id: String(r.employee_id || '').trim(),
            employee_name: cleanEmployeeName(String(r.employee_name || '')),
            phone_qty: Math.max(0, Number(r.phone_qty) || 0),
            phone_dtqd: Number(r.phone_dtqd) || 0,
            tablet_qty: Math.max(0, Number(r.tablet_qty) || 0),
            tablet_dtqd: Number(r.tablet_dtqd) || 0
        })),
        updated_at: nowIso,
        updated_by: params.updatedBy || ''
    };

    const nextCache = [...readCache().filter(s => s.id !== id), record];
    writeCache(nextCache);

    try {
        const { error } = await supabase
            .from('employee_unit_price_sessions')
            .upsert(record, { onConflict: 'store_name,month,year' });

        if (isMissingTableError(error)) {
            return {
                success: false,
                tableReady: false,
                storageType: 'local',
                record,
                error: 'Bảng employee_unit_price_sessions chưa được tạo trên Supabase.'
            };
        }
        if (error) {
            return { success: false, tableReady: true, storageType: 'local', record, error: error.message };
        }
        return { success: true, tableReady: true, storageType: 'cloud', record };
    } catch (err: any) {
        return {
            success: false,
            tableReady: true,
            storageType: 'local',
            record,
            error: err?.message || 'Lỗi kết nối Cloud'
        };
    }
}
