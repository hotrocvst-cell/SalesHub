import { supabase } from '../../core/lib/supabase';
import type { SsgCloudState, SsgHealthSnapshot } from './types';

export const SSG_TABLE_NAME = 'ssg_health_snapshots';
const LOCAL_CACHE_KEY = 'saleshub_ssg_health_snapshots_v1';

export const SSG_SQL_DDL = `-- Khởi tạo bảng lưu trữ Sức khỏe SSG hằng ngày trên Supabase
CREATE TABLE IF NOT EXISTS public.ssg_health_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    store_key text NOT NULL,
    store_name text NOT NULL,
    report_date date NOT NULL,

    month_label text NOT NULL DEFAULT 'T12',
    year_current integer NOT NULL DEFAULT 2026,
    year_prev integer NOT NULL DEFAULT 2025,
    rolling_3m_label text NOT NULL DEFAULT '3T 10-11-12',
    quarter_label text NOT NULL DEFAULT 'QUÝ 4',

    lk_dtqd_current numeric,
    lk_dtqd_prev numeric,
    diff_dtqd_month numeric,
    ssg_dtqd_month numeric,
    rank_ssg_month integer,
    tier_ssg_month text,

    diff_dtqd_3m numeric,
    ssg_dtqd_3m numeric,
    rank_ssg_3m integer,
    tier_ssg_3m text,
    bottom_3m_threshold numeric,
    warning_text text,

    diff_dtqd_quarter numeric,
    ssg_dtqd_quarter numeric,
    rank_ssg_quarter integer,
    tier_ssg_quarter text,

    ssg_dtqd_year numeric,
    rank_ssg_year integer,
    tier_ssg_year text,

    hqqd_month numeric,
    rank_hqqd_month integer,
    tier_hqqd_month text,
    hqqd_year numeric,
    rank_hqqd_year integer,
    tier_hqqd_year text,

    installment_ratio_month numeric,
    installment_ratio_year numeric,

    raw_message text,
    updated_by text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT ssg_health_snapshots_store_date_key UNIQUE (store_key, report_date)
);

CREATE INDEX IF NOT EXISTS idx_ssg_health_store_date
    ON public.ssg_health_snapshots (store_key, report_date DESC);

ALTER TABLE public.ssg_health_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ssg_health_select_all" ON public.ssg_health_snapshots;
CREATE POLICY "ssg_health_select_all"
    ON public.ssg_health_snapshots
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "ssg_health_insert_all" ON public.ssg_health_snapshots;
CREATE POLICY "ssg_health_insert_all"
    ON public.ssg_health_snapshots
    FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "ssg_health_update_all" ON public.ssg_health_snapshots;
CREATE POLICY "ssg_health_update_all"
    ON public.ssg_health_snapshots
    FOR UPDATE
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "ssg_health_delete_all" ON public.ssg_health_snapshots;
CREATE POLICY "ssg_health_delete_all"
    ON public.ssg_health_snapshots
    FOR DELETE
    USING (true);`;

function readLocalCache(): SsgHealthSnapshot[] {
    try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeLocalCache(items: SsgHealthSnapshot[]): void {
    try {
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(items));
    } catch {
        // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
}

function sortSnapshots(items: SsgHealthSnapshot[]): SsgHealthSnapshot[] {
    return [...items].sort((a, b) => b.report_date.localeCompare(a.report_date));
}

function isTableMissingError(error: any): boolean {
    if (!error) return false;
    const code = String(error.code || '').toUpperCase();
    const msg = String(error.message || '').toLowerCase();
    return code === 'PGRST205' || code === '42P01' || msg.includes('could not find the table') || msg.includes('does not exist');
}

function mergeSnapshots(cloud: SsgHealthSnapshot[], local: SsgHealthSnapshot[]): SsgHealthSnapshot[] {
    const map = new Map<string, SsgHealthSnapshot>();
    for (const item of cloud) {
        map.set(`${item.store_key}__${item.report_date}`, { ...item, _isLocalOnly: false });
    }
    for (const item of local) {
        const key = `${item.store_key}__${item.report_date}`;
        if (!map.has(key) && item._isLocalOnly) {
            map.set(key, item);
        }
    }
    return sortSnapshots(Array.from(map.values()));
}

function toDbPayload(snapshot: SsgHealthSnapshot) {
    return {
        store_key: snapshot.store_key,
        store_name: snapshot.store_name,
        report_date: snapshot.report_date,
        month_label: snapshot.month_label || 'T12',
        year_current: snapshot.year_current || new Date().getFullYear(),
        year_prev: snapshot.year_prev || new Date().getFullYear() - 1,
        rolling_3m_label: snapshot.rolling_3m_label || '3T',
        quarter_label: snapshot.quarter_label || 'QUÝ',
        lk_dtqd_current: snapshot.lk_dtqd_current,
        lk_dtqd_prev: snapshot.lk_dtqd_prev,
        diff_dtqd_month: snapshot.diff_dtqd_month,
        ssg_dtqd_month: snapshot.ssg_dtqd_month,
        rank_ssg_month: snapshot.rank_ssg_month,
        tier_ssg_month: snapshot.tier_ssg_month,
        diff_dtqd_3m: snapshot.diff_dtqd_3m,
        ssg_dtqd_3m: snapshot.ssg_dtqd_3m,
        rank_ssg_3m: snapshot.rank_ssg_3m,
        tier_ssg_3m: snapshot.tier_ssg_3m,
        bottom_3m_threshold: snapshot.bottom_3m_threshold,
        warning_text: snapshot.warning_text,
        diff_dtqd_quarter: snapshot.diff_dtqd_quarter,
        ssg_dtqd_quarter: snapshot.ssg_dtqd_quarter,
        rank_ssg_quarter: snapshot.rank_ssg_quarter,
        tier_ssg_quarter: snapshot.tier_ssg_quarter,
        ssg_dtqd_year: snapshot.ssg_dtqd_year,
        rank_ssg_year: snapshot.rank_ssg_year,
        tier_ssg_year: snapshot.tier_ssg_year,
        hqqd_month: snapshot.hqqd_month,
        rank_hqqd_month: snapshot.rank_hqqd_month,
        tier_hqqd_month: snapshot.tier_hqqd_month,
        hqqd_year: snapshot.hqqd_year,
        rank_hqqd_year: snapshot.rank_hqqd_year,
        tier_hqqd_year: snapshot.tier_hqqd_year,
        installment_ratio_month: snapshot.installment_ratio_month,
        installment_ratio_year: snapshot.installment_ratio_year,
        raw_message: snapshot.raw_message || null,
        updated_by: snapshot.updated_by || null,
        updated_at: new Date().toISOString()
    };
}

/** Tải danh sách bản ghi Sức khỏe SSG (Cloud-first, LocalStorage dự phòng) */
export async function fetchSsgSnapshots(): Promise<{
    items: SsgHealthSnapshot[];
    cloudState: SsgCloudState;
}> {
    const localItems = readLocalCache();

    try {
        const { data, error } = await supabase
            .from(SSG_TABLE_NAME)
            .select('*')
            .order('report_date', { ascending: false });

        if (error) {
            const tableMissing = isTableMissingError(error);
            const unsyncedCount = localItems.filter(i => i._isLocalOnly).length;
            return {
                items: sortSnapshots(localItems),
                cloudState: {
                    storageType: 'local',
                    syncStatus: tableMissing ? 'error' : 'unsynced',
                    tableReady: !tableMissing,
                    unsyncedCount,
                    errorMessage: tableMissing
                        ? `Bảng ${SSG_TABLE_NAME} chưa được khởi tạo trên Supabase Cloud.`
                        : error.message
                }
            };
        }

        const cloudItems = (data || []) as SsgHealthSnapshot[];
        const merged = mergeSnapshots(cloudItems, localItems);
        const unsyncedCount = merged.filter(i => i._isLocalOnly).length;
        writeLocalCache(merged);

        return {
            items: merged,
            cloudState: {
                storageType: unsyncedCount > 0 ? 'hybrid' : 'cloud',
                syncStatus: unsyncedCount > 0 ? 'unsynced' : 'synced',
                tableReady: true,
                unsyncedCount,
                errorMessage: null
            }
        };
    } catch (err: any) {
        return {
            items: sortSnapshots(localItems),
            cloudState: {
                storageType: 'local',
                syncStatus: 'error',
                tableReady: false,
                unsyncedCount: localItems.filter(i => i._isLocalOnly).length,
                errorMessage: err?.message || 'Không thể kết nối Supabase Cloud.'
            }
        };
    }
}

/** Lưu/cập nhật 1 bản ghi Sức khỏe SSG (Upsert Cloud, fallback cache nếu offline/chưa tạo bảng) */
export async function upsertSsgSnapshot(snapshot: SsgHealthSnapshot): Promise<{
    saved: SsgHealthSnapshot;
    syncedToCloud: boolean;
    tableReady: boolean;
    errorMessage?: string;
}> {
    const payload = toDbPayload(snapshot);
    const localItems = readLocalCache();

    try {
        const { data, error } = await supabase
            .from(SSG_TABLE_NAME)
            .upsert(payload, { onConflict: 'store_key,report_date' })
            .select()
            .single();

        if (error) {
            const tableMissing = isTableMissingError(error);
            const fallbackRecord: SsgHealthSnapshot = {
                ...snapshot,
                ...payload,
                id: snapshot.id || `local-${snapshot.store_key}-${snapshot.report_date}`,
                _isLocalOnly: true
            };
            const nextCache = sortSnapshots([
                fallbackRecord,
                ...localItems.filter(
                    i => !(i.store_key === snapshot.store_key && i.report_date === snapshot.report_date)
                )
            ]);
            writeLocalCache(nextCache);
            return {
                saved: fallbackRecord,
                syncedToCloud: false,
                tableReady: !tableMissing,
                errorMessage: tableMissing
                    ? `Bảng ${SSG_TABLE_NAME} chưa tồn tại trên Supabase — đã lưu tạm trên máy.`
                    : error.message
            };
        }

        const savedRecord: SsgHealthSnapshot = { ...(data as SsgHealthSnapshot), _isLocalOnly: false };
        const nextCache = sortSnapshots([
            savedRecord,
            ...localItems.filter(
                i => !(i.store_key === snapshot.store_key && i.report_date === snapshot.report_date)
            )
        ]);
        writeLocalCache(nextCache);

        return {
            saved: savedRecord,
            syncedToCloud: true,
            tableReady: true
        };
    } catch (err: any) {
        const fallbackRecord: SsgHealthSnapshot = {
            ...snapshot,
            ...payload,
            id: snapshot.id || `local-${snapshot.store_key}-${snapshot.report_date}`,
            _isLocalOnly: true
        };
        const nextCache = sortSnapshots([
            fallbackRecord,
            ...localItems.filter(
                i => !(i.store_key === snapshot.store_key && i.report_date === snapshot.report_date)
            )
        ]);
        writeLocalCache(nextCache);
        return {
            saved: fallbackRecord,
            syncedToCloud: false,
            tableReady: false,
            errorMessage: err?.message || 'Mất kết nối mạng — đã lưu tạm trên máy.'
        };
    }
}

/** Xóa 1 bản ghi theo store_key + report_date */
export async function deleteSsgSnapshot(snapshot: SsgHealthSnapshot): Promise<{
    ok: boolean;
    errorMessage?: string;
}> {
    const localItems = readLocalCache();
    const nextCache = localItems.filter(
        i => !(i.store_key === snapshot.store_key && i.report_date === snapshot.report_date)
    );

    if (snapshot._isLocalOnly) {
        writeLocalCache(nextCache);
        return { ok: true };
    }

    try {
        const { error } = await supabase
            .from(SSG_TABLE_NAME)
            .delete()
            .eq('store_key', snapshot.store_key)
            .eq('report_date', snapshot.report_date);

        if (error) {
            return { ok: false, errorMessage: error.message };
        }
        writeLocalCache(nextCache);
        return { ok: true };
    } catch (err: any) {
        return { ok: false, errorMessage: err?.message || 'Lỗi khi xóa bản ghi trên Cloud.' };
    }
}

/** Đồng bộ toàn bộ bản ghi local chưa đẩy lên Cloud */
export async function syncLocalSsgToCloud(): Promise<{
    syncedCount: number;
    tableReady: boolean;
    errorMessage?: string;
}> {
    const localItems = readLocalCache();
    const pending = localItems.filter(i => i._isLocalOnly);
    if (pending.length === 0) {
        return { syncedCount: 0, tableReady: true };
    }

    let syncedCount = 0;
    for (const item of pending) {
        const res = await upsertSsgSnapshot(item);
        if (!res.tableReady) {
            return { syncedCount, tableReady: false, errorMessage: res.errorMessage };
        }
        if (res.syncedToCloud) {
            syncedCount++;
        }
    }
    return { syncedCount, tableReady: true };
}
