import { supabase } from '../../../core/lib/supabase';
import type { TransferFilterConfigResult, TransferFilterKeyword } from '../types';

export const TRANSFER_FILTER_TABLE_NAME = 'transfer_export_filter_configs';
const LOCAL_CACHE_KEY = 'saleshub_transfer_export_filter_v1';
const DEFAULT_CONFIG_KEY = 'default';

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

function readLocalCache(): {
    keywords: TransferFilterKeyword[];
    updatedAt: string | null;
    updatedBy: string | null;
} {
    try {
        const raw = localStorage.getItem(LOCAL_CACHE_KEY);
        if (!raw) return { keywords: [], updatedAt: null, updatedBy: null };
        const parsed = JSON.parse(raw);
        const keywords = Array.isArray(parsed?.keywords) ? parsed.keywords : [];
        return {
            keywords,
            updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : null,
            updatedBy: typeof parsed?.updatedBy === 'string' ? parsed.updatedBy : null
        };
    } catch {
        return { keywords: [], updatedAt: null, updatedBy: null };
    }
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
            .select('store_keywords, updated_at, updated_by')
            .eq('config_key', DEFAULT_CONFIG_KEY)
            .maybeSingle();

        if (error) {
            if (isTableMissingError(error)) {
                return {
                    keywords: cached.keywords,
                    updatedAt: cached.updatedAt,
                    updatedBy: cached.updatedBy,
                    tableReady: false,
                    storageType: 'local',
                    error: 'Bảng cấu hình trên Supabase chưa được khởi tạo (PGRST205).'
                };
            }
            return {
                keywords: cached.keywords,
                updatedAt: cached.updatedAt,
                updatedBy: cached.updatedBy,
                tableReady: true,
                storageType: 'local',
                error: error.message
            };
        }

        if (!data) {
            return {
                keywords: cached.keywords,
                updatedAt: cached.updatedAt,
                updatedBy: cached.updatedBy,
                tableReady: true,
                storageType: 'cloud'
            };
        }

        const cloudKeywords = Array.isArray(data.store_keywords)
            ? (data.store_keywords as TransferFilterKeyword[])
            : [];
        const updatedAt = data.updated_at || null;
        const updatedBy = data.updated_by || null;

        writeLocalCache(cloudKeywords, updatedAt, updatedBy);

        return {
            keywords: cloudKeywords,
            updatedAt,
            updatedBy,
            tableReady: true,
            storageType: 'cloud'
        };
    } catch (err) {
        return {
            keywords: cached.keywords,
            updatedAt: cached.updatedAt,
            updatedBy: cached.updatedBy,
            tableReady: true,
            storageType: 'local',
            error: err instanceof Error ? err.message : 'Lỗi kết nối Cloud'
        };
    }
}

export async function saveTransferFilterConfig(
    keywords: TransferFilterKeyword[],
    updatedBy: string
): Promise<{
    ok: boolean;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    updatedAt: string;
    error?: string;
}> {
    const nowIso = new Date().toISOString();
    writeLocalCache(keywords, nowIso, updatedBy);

    try {
        const { error } = await supabase.from(TRANSFER_FILTER_TABLE_NAME).upsert(
            {
                config_key: DEFAULT_CONFIG_KEY,
                store_keywords: keywords,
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
