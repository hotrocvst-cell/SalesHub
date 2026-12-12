import { supabase } from '../../../core/lib/supabase';
import { getTodayDateString, isStoreMatch } from '../../../core/lib/formatters';
import type { StoreItem } from '../../../core/lib/storage';

export const DAILY_STORE_TARGETS_SQL = `-- Chạy 1 lần trong Supabase SQL Editor (Quản trị viên ADMIN)
CREATE TABLE IF NOT EXISTS public.daily_store_targets (
    id TEXT PRIMARY KEY,
    target_date DATE NOT NULL,
    store_name TEXT NOT NULL,
    target_dtqd NUMERIC NOT NULL DEFAULT 0,
    stretch_pct NUMERIC NOT NULL DEFAULT 40,
    target_tg_pct NUMERIC NOT NULL DEFAULT 0,
    target_qd_pct NUMERIC NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by TEXT DEFAULT '',
    CONSTRAINT daily_store_targets_date_store_key UNIQUE (target_date, store_name)
);

ALTER TABLE public.daily_store_targets
    ADD COLUMN IF NOT EXISTS stretch_pct NUMERIC NOT NULL DEFAULT 40;

ALTER TABLE public.daily_store_targets
    ADD COLUMN IF NOT EXISTS stretch_mode TEXT NOT NULL DEFAULT 'pct';

ALTER TABLE public.daily_store_targets
    ADD COLUMN IF NOT EXISTS stretch_target_dtqd NUMERIC NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_daily_store_targets_date
    ON public.daily_store_targets (target_date);

ALTER TABLE public.daily_store_targets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read daily store targets" ON public.daily_store_targets;
CREATE POLICY "Allow read daily store targets"
    ON public.daily_store_targets FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow upsert daily store targets" ON public.daily_store_targets;
CREATE POLICY "Allow upsert daily store targets"
    ON public.daily_store_targets FOR ALL
    USING (true)
    WITH CHECK (true);`;

const CACHE_KEY = 'saleshub_daily_store_targets_v1';

export type StretchTargetMode = 'pct' | 'fixed';

export interface DailyStoreTargetRecord {
    id: string;
    target_date: string; // YYYY-MM-DD
    store_name: string;
    target_dtqd: number;
    stretch_pct: number; // % vượt trội cần chạy so với mục tiêu DTQĐ
    stretch_mode?: StretchTargetMode; // 'pct' = tính theo % vượt trội, 'fixed' = nhập con số cụ thể (triệu)
    stretch_target_dtqd?: number; // Giá trị DTQĐ cần chạy cụ thể khi stretch_mode === 'fixed'
    target_tg_pct: number;
    target_qd_pct: number;
    updated_at?: string;
    updated_by?: string;
}

export function resolveStretchTargetInfo(
    record: DailyStoreTargetRecord | undefined,
    effectiveBaseDtqd: number
): {
    mode: StretchTargetMode;
    stretchPct: number;
    stretchTargetDtqd: number;
    hasStretchTarget: boolean;
} {
    if (!record) {
        const stretchPct = 40;
        const stretchTargetDtqd = effectiveBaseDtqd > 0 ? effectiveBaseDtqd * (1 + stretchPct / 100) : 0;
        return {
            mode: 'pct',
            stretchPct,
            stretchTargetDtqd,
            hasStretchTarget: stretchTargetDtqd > 0
        };
    }

    const mode: StretchTargetMode = record.stretch_mode === 'fixed' ? 'fixed' : 'pct';
    if (mode === 'fixed') {
        const stretchTargetDtqd = Math.max(0, Number(record.stretch_target_dtqd) || 0);
        const stretchPct = effectiveBaseDtqd > 0 && stretchTargetDtqd > 0
            ? Number((((stretchTargetDtqd - effectiveBaseDtqd) / effectiveBaseDtqd) * 100).toFixed(1))
            : 0;
        return {
            mode: 'fixed',
            stretchPct,
            stretchTargetDtqd,
            hasStretchTarget: stretchTargetDtqd > 0
        };
    }

    const stretchPct = record.stretch_pct !== undefined && record.stretch_pct !== null
        ? Number(record.stretch_pct)
        : 40;
    const stretchTargetDtqd = effectiveBaseDtqd > 0 && stretchPct > 0
        ? effectiveBaseDtqd * (1 + stretchPct / 100)
        : 0;
    return {
        mode: 'pct',
        stretchPct,
        stretchTargetDtqd,
        hasStretchTarget: stretchTargetDtqd > 0
    };
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    return (
        error.code === 'PGRST204' ||
        error.code === '42703' ||
        Boolean(error.message && error.message.toLowerCase().includes('could not find the'))
    );
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    return (
        error.code === 'PGRST205' ||
        error.code === '42P01' ||
        Boolean(error.message && (error.message.toLowerCase().includes('could not find the table') || error.message.toLowerCase().includes('does not exist')))
    );
}

function readCache(): DailyStoreTargetRecord[] {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeCache(rows: DailyStoreTargetRecord[]): void {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(rows));
    } catch {
        // Ignore storage quota errors
    }
}

export function buildDailyTargetId(targetDate: string, storeName: string): string {
    return `${targetDate}__${storeName.trim()}`;
}

export function getPreviousIsoDate(isoDate: string): string {
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return getTodayDateString();
    const d = new Date(parts[0], parts[1] - 1, parts[2] - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export async function fetchDailyStoreTargets(targetDate: string): Promise<{
    success: boolean;
    data: DailyStoreTargetRecord[];
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}> {
    const cachedForDate = readCache().filter(r => r.target_date === targetDate);
    try {
        const { data, error } = await supabase
            .from('daily_store_targets')
            .select('*')
            .eq('target_date', targetDate)
            .order('store_name', { ascending: true });

        if (isMissingTableError(error)) {
            return {
                success: false,
                data: cachedForDate,
                tableReady: false,
                storageType: 'local',
                error: error?.message
            };
        }
        if (error) {
            return {
                success: false,
                data: cachedForDate,
                tableReady: true,
                storageType: 'local',
                error: error.message
            };
        }

        const cloudRows = (data || []).map((r: any) => ({
            id: r.id || buildDailyTargetId(r.target_date, r.store_name),
            target_date: String(r.target_date),
            store_name: String(r.store_name),
            target_dtqd: Number(r.target_dtqd) || 0,
            stretch_pct: r.stretch_pct !== undefined && r.stretch_pct !== null ? Number(r.stretch_pct) : 40,
            stretch_mode: r.stretch_mode === 'fixed' ? 'fixed' : 'pct',
            stretch_target_dtqd: Number(r.stretch_target_dtqd) || 0,
            target_tg_pct: Number(r.target_tg_pct) || 0,
            target_qd_pct: Number(r.target_qd_pct) || 0,
            updated_at: r.updated_at,
            updated_by: r.updated_by
        })) as DailyStoreTargetRecord[];

        const mergedCache = [
            ...readCache().filter(r => r.target_date !== targetDate),
            ...cloudRows
        ];
        writeCache(mergedCache);

        return {
            success: true,
            data: cloudRows,
            tableReady: true,
            storageType: 'cloud'
        };
    } catch (err: any) {
        return {
            success: false,
            data: cachedForDate,
            tableReady: true,
            storageType: 'local',
            error: err?.message || 'Lỗi kết nối Cloud'
        };
    }
}

export async function saveDailyStoreTargets(
    records: DailyStoreTargetRecord[],
    updatedBy: string = ''
): Promise<{
    success: boolean;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}> {
    if (!records || records.length === 0) {
        return { success: true, tableReady: true, storageType: 'cloud' };
    }

    const nowIso = new Date().toISOString();
    const payload: DailyStoreTargetRecord[] = records.map(r => ({
        id: buildDailyTargetId(r.target_date, r.store_name),
        target_date: r.target_date,
        store_name: r.store_name.trim(),
        target_dtqd: Number(r.target_dtqd) || 0,
        stretch_pct: Number(r.stretch_pct) || 0,
        stretch_mode: (r.stretch_mode === 'fixed' ? 'fixed' : 'pct') as StretchTargetMode,
        stretch_target_dtqd: Number(r.stretch_target_dtqd) || 0,
        target_tg_pct: Number(r.target_tg_pct) || 0,
        target_qd_pct: Number(r.target_qd_pct) || 0,
        updated_at: nowIso,
        updated_by: updatedBy
    }));

    const targetDates = new Set(payload.map(p => p.target_date));
    const payloadIds = new Set(payload.map(p => p.id));
    const nextCache = [
        ...readCache().filter(r => !(targetDates.has(r.target_date) && payloadIds.has(r.id))),
        ...payload
    ];
    writeCache(nextCache);

    try {
        const { error } = await supabase
            .from('daily_store_targets')
            .upsert(payload, { onConflict: 'target_date,store_name' });

        if (isMissingTableError(error)) {
            return {
                success: false,
                tableReady: false,
                storageType: 'local',
                error: 'Bảng daily_store_targets chưa được tạo trên Supabase.'
            };
        }
        if (isMissingColumnError(error)) {
            return {
                success: false,
                tableReady: false,
                storageType: 'local',
                error: 'Bảng daily_store_targets trên Supabase thiếu cột mới (stretch_mode, stretch_target_dtqd). Vui lòng chạy lại SQL cập nhật.'
            };
        }
        if (error) {
            return {
                success: false,
                tableReady: true,
                storageType: 'local',
                error: error.message
            };
        }

        return {
            success: true,
            tableReady: true,
            storageType: 'cloud'
        };
    } catch (err: any) {
        return {
            success: false,
            tableReady: true,
            storageType: 'local',
            error: err?.message || 'Lỗi kết nối Cloud'
        };
    }
}

export function findDailyTargetForStore(
    targets: DailyStoreTargetRecord[],
    storeName: string,
    availableStores?: StoreItem[]
): DailyStoreTargetRecord | undefined {
    if (!targets || targets.length === 0 || !storeName) return undefined;
    return targets.find(
        t =>
            t.store_name === storeName ||
            isStoreMatch(t.store_name, storeName, availableStores)
    );
}
