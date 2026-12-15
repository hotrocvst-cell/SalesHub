import { supabase } from '../../../core/lib/supabase';
import type {
    TransferFilterConfigResult,
    TransferFilterKeyword,
    TransferFilterPreset,
    TransferFilterTrashItem
} from '../types';

export const TRANSFER_FILTER_TABLE_NAME = 'transfer_export_filter_configs';
const LOCAL_CACHE_KEY = 'saleshub_transfer_export_filter_v1';
const LOCAL_PRESETS_CACHE_KEY = 'saleshub_transfer_export_presets_v1';
const LOCAL_TRASH_CACHE_KEY = 'saleshub_transfer_export_trash_v1';
const DEFAULT_CONFIG_KEY = 'default';
const PRESETS_CONFIG_KEY = 'presets';
const TRASH_CONFIG_KEY = 'trash';
export const MAX_TRASH_ITEMS = 25;

export const TRANSFER_FILTER_SQL_DDL = `-- Khởi tạo bảng cấu hình bộ lọc ST cho trang CV Xuất chuyển kho
CREATE TABLE IF NOT EXISTS public.transfer_export_filter_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    config_key TEXT UNIQUE NOT NULL DEFAULT 'default',
    store_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transfer_export_filter_config_key
    ON public.transfer_export_filter_configs (config_key);

ALTER TABLE public.transfer_export_filter_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read transfer_export_filter_configs" ON public.transfer_export_filter_configs;
CREATE POLICY "Allow read transfer_export_filter_configs"
    ON public.transfer_export_filter_configs
    FOR SELECT
    TO anon, authenticated
    USING (true);

DROP POLICY IF EXISTS "Allow insert transfer_export_filter_configs" ON public.transfer_export_filter_configs;
CREATE POLICY "Allow insert transfer_export_filter_configs"
    ON public.transfer_export_filter_configs
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update transfer_export_filter_configs" ON public.transfer_export_filter_configs;
CREATE POLICY "Allow update transfer_export_filter_configs"
    ON public.transfer_export_filter_configs
    FOR UPDATE
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete transfer_export_filter_configs" ON public.transfer_export_filter_configs;
CREATE POLICY "Allow delete transfer_export_filter_configs"
    ON public.transfer_export_filter_configs
    FOR DELETE
    TO anon, authenticated
    USING (true);`;

function readLocalArray<T>(key: string): T[] {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as T[];
        if (Array.isArray(parsed?.items)) return parsed.items as T[];
        return [];
    } catch {
        return [];
    }
}

function writeLocalArray<T>(key: string, items: T[]) {
    try {
        localStorage.setItem(key, JSON.stringify(items));
    } catch {
        // Bỏ qua nếu bộ nhớ cục bộ bị đầy
    }
}

function readLocalCache(): {
    keywords: TransferFilterKeyword[];
    presets: TransferFilterPreset[];
    trash: TransferFilterTrashItem[];
    updatedAt: string | null;
    updatedBy: string | null;
} {
    let keywords: TransferFilterKeyword[] = [];
    let updatedAt: string | null = null;
    let updatedBy: string | null = null;

    try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            keywords = Array.isArray(parsed?.keywords) ? parsed.keywords : [];
            updatedAt = typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null;
            updatedBy = typeof parsed?.updatedBy === 'string' ? parsed.updatedBy : null;
        }
    } catch {
        // Bỏ qua nếu JSON lỗi
    }

    return {
        keywords,
        presets: readLocalArray<TransferFilterPreset>(LOCAL_PRESETS_CACHE_KEY),
        trash: readLocalArray<TransferFilterTrashItem>(LOCAL_TRASH_CACHE_KEY),
        updatedAt,
        updatedBy
    };
}

function writeLocalCache(
    keywords: TransferFilterKeyword[],
    updatedAt: string | null,
    updatedBy: string | null
) {
    try {
        localStorage.setItem(
            LOCAL_CACHE_KEY,
            JSON.stringify({ keywords, updatedAt, updatedBy })
        );
    } catch {
        // Bỏ qua nếu bộ nhớ cục bộ bị đầy
    }
}

function isTableMissingError(error: { code?: string; message?: string } | null): boolean {
    if (!error) return false;
    const msg = String(error.message || '').toLowerCase();
    return (
        error.code === 'PGRST205' ||
        error.code === '42P01' ||
        msg.includes('could not find the table') ||
        msg.includes('does not exist')
    );
}

export async function fetchTransferFilterConfig(): Promise<TransferFilterConfigResult> {
    const cached = readLocalCache();

    try {
        const { data, error } = await supabase
            .from(TRANSFER_FILTER_TABLE_NAME)
            .select('config_key, store_keywords, updated_at, updated_by')
            .in('config_key', [DEFAULT_CONFIG_KEY, PRESETS_CONFIG_KEY, TRASH_CONFIG_KEY]);

        if (error) {
            if (isTableMissingError(error)) {
                return {
                    keywords: cached.keywords,
                    presets: cached.presets,
                    trash: cached.trash,
                    updatedAt: cached.updatedAt,
                    updatedBy: cached.updatedBy,
                    tableReady: false,
                    storageType: 'local',
                    error: 'Bảng cấu hình trên Supabase chưa được khởi tạo (PGRST205).'
                };
            }
            return {
                keywords: cached.keywords,
                presets: cached.presets,
                trash: cached.trash,
                updatedAt: cached.updatedAt,
                updatedBy: cached.updatedBy,
                tableReady: true,
                storageType: 'local',
                error: error.message
            };
        }

        const rows = Array.isArray(data) ? data : [];
        const defaultRow = rows.find((r) => r.config_key === DEFAULT_CONFIG_KEY);
        const presetsRow = rows.find((r) => r.config_key === PRESETS_CONFIG_KEY);
        const trashRow = rows.find((r) => r.config_key === TRASH_CONFIG_KEY);

        const cloudKeywords =
            defaultRow && Array.isArray(defaultRow.store_keywords)
                ? (defaultRow.store_keywords as TransferFilterKeyword[])
                : cached.keywords;
        const cloudPresets =
            presetsRow && Array.isArray(presetsRow.store_keywords)
                ? (presetsRow.store_keywords as TransferFilterPreset[])
                : cached.presets;
        const cloudTrash =
            trashRow && Array.isArray(trashRow.store_keywords)
                ? (trashRow.store_keywords as TransferFilterTrashItem[])
                : cached.trash;

        const updatedAt = defaultRow?.updated_at || presetsRow?.updated_at || cached.updatedAt || null;
        const updatedBy = defaultRow?.updated_by || presetsRow?.updated_by || cached.updatedBy || null;

        if (defaultRow) writeLocalCache(cloudKeywords, updatedAt, updatedBy);
        if (presetsRow) writeLocalArray(LOCAL_PRESETS_CACHE_KEY, cloudPresets);
        if (trashRow) writeLocalArray(LOCAL_TRASH_CACHE_KEY, cloudTrash);

        return {
            keywords: cloudKeywords,
            presets: cloudPresets,
            trash: cloudTrash,
            updatedAt,
            updatedBy,
            tableReady: true,
            storageType: 'cloud'
        };
    } catch (err) {
        return {
            keywords: cached.keywords,
            presets: cached.presets,
            trash: cached.trash,
            updatedAt: cached.updatedAt,
            updatedBy: cached.updatedBy,
            tableReady: true,
            storageType: 'local',
            error: err instanceof Error ? err.message : 'Lỗi kết nối Cloud'
        };
    }
}

async function upsertConfigRow(
    configKey: string,
    payload: unknown,
    updatedBy: string
): Promise<{
    ok: boolean;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    updatedAt: string;
    error?: string;
}> {
    const nowIso = new Date().toISOString();

    try {
        const { error } = await supabase.from(TRANSFER_FILTER_TABLE_NAME).upsert(
            {
                config_key: configKey,
                store_keywords: payload,
                updated_by: updatedBy,
                updated_at: nowIso
            },
            { onConflict: 'config_key' }
        );

        if (error) {
            return {
                ok: false,
                tableReady: !isTableMissingError(error),
                storageType: 'local',
                updatedAt: nowIso,
                error: error.message
            };
        }

        return {
            ok: true,
            tableReady: true,
            storageType: 'cloud',
            updatedAt: nowIso
        };
    } catch (err) {
        return {
            ok: false,
            tableReady: true,
            storageType: 'local',
            updatedAt: nowIso,
            error: err instanceof Error ? err.message : 'Không thể lưu lên Cloud'
        };
    }
}

export async function saveTransferFilterConfig(
    keywords: TransferFilterKeyword[],
    updatedBy: string
) {
    const nowIso = new Date().toISOString();
    writeLocalCache(keywords, nowIso, updatedBy);
    return upsertConfigRow(DEFAULT_CONFIG_KEY, keywords, updatedBy);
}

export async function saveTransferFilterPresets(
    presets: TransferFilterPreset[],
    updatedBy: string
) {
    writeLocalArray(LOCAL_PRESETS_CACHE_KEY, presets);
    return upsertConfigRow(PRESETS_CONFIG_KEY, presets, updatedBy);
}

export async function saveTransferFilterTrash(
    trash: TransferFilterTrashItem[],
    updatedBy: string
) {
    const trimmed = trash.slice(0, MAX_TRASH_ITEMS);
    writeLocalArray(LOCAL_TRASH_CACHE_KEY, trimmed);
    return upsertConfigRow(TRASH_CONFIG_KEY, trimmed, updatedBy);
}
