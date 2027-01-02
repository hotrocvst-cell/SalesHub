import { supabase } from '../../core/lib/supabase';
import {
    DEFAULT_TEMPLATE_CONFIG,
    type SalesClosingTemplateConfig,
    cloneTemplate,
    normalizeTemplateConfig
} from './types';

export const SALES_CLOSING_TEMPLATES_TABLE = 'sales_closing_templates';
const LOCAL_TEMPLATE_CACHE_PREFIX = 'saleshub_sales_closing_template_cache_v1_';

export const SALES_CLOSING_TEMPLATES_SQL_DDL = `-- Bảng lưu mẫu báo cáo chốt sale trên Supabase Cloud (đồng bộ theo ST)
-- Riêng dữ liệu từng đơn hàng bán vẫn lưu local trên thiết bị của nhân viên
CREATE TABLE IF NOT EXISTS public.sales_closing_templates (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    store_key text NOT NULL UNIQUE,
    store_name text NOT NULL,
    config jsonb NOT NULL,
    updated_by text,
    updated_by_name text,
    created_at timestamptz DEFAULT now() NOT NULL,
    updated_at timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_closing_templates_store_key
    ON public.sales_closing_templates (store_key);

ALTER TABLE public.sales_closing_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read sales closing templates" ON public.sales_closing_templates;
CREATE POLICY "Allow read sales closing templates"
    ON public.sales_closing_templates
    FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow write sales closing templates" ON public.sales_closing_templates;
CREATE POLICY "Allow write sales closing templates"
    ON public.sales_closing_templates
    FOR ALL
    USING (true)
    WITH CHECK (true);
`;

export function normalizeStoreKey(storeName?: string | null): string {
    const trimmed = (storeName || '').trim().toUpperCase();
    if (!trimmed) return 'DEFAULT';
    // Nếu có mã ST ở đầu (VD "111 - TGD_..." hoặc "10335 - AAR_...") thì dùng luôn mã ST
    const codeMatch = trimmed.match(/^\[?(\d{3,8})\]?\s*[-_]/);
    if (codeMatch) return `ST_${codeMatch[1]}`;
    return trimmed.replace(/\s+/g, ' ');
}

function getCacheKey(storeKey: string): string {
    return `${LOCAL_TEMPLATE_CACHE_PREFIX}${storeKey}`;
}

export function loadCachedTemplate(storeKey: string): {
    config: SalesClosingTemplateConfig;
    updatedAt: string | null;
    updatedByName: string | null;
} | null {
    try {
        const raw = localStorage.getItem(getCacheKey(storeKey));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed?.config) return null;
        return {
            config: normalizeTemplateConfig(parsed.config),
            updatedAt: parsed.updatedAt || null,
            updatedByName: parsed.updatedByName || null
        };
    } catch {
        return null;
    }
}

export function saveCachedTemplate(
    storeKey: string,
    config: SalesClosingTemplateConfig,
    updatedAt: string | null,
    updatedByName: string | null
): void {
    try {
        localStorage.setItem(
            getCacheKey(storeKey),
            JSON.stringify({ config, updatedAt, updatedByName })
        );
    } catch {
        // Bỏ qua lỗi quota
    }
}

export function isTableMissingError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const e = error as { code?: string; message?: string };
    return (
        e.code === 'PGRST205' ||
        e.code === '42P01' ||
        Boolean(e.message && e.message.toLowerCase().includes('could not find the table'))
    );
}

export interface FetchTemplateResult {
    config: SalesClosingTemplateConfig;
    tableReady: boolean;
    source: 'cloud' | 'cache' | 'default';
    updatedAt: string | null;
    updatedByName: string | null;
    errorMessage?: string;
}

export async function fetchStoreTemplate(storeName?: string | null): Promise<FetchTemplateResult> {
    const storeKey = normalizeStoreKey(storeName);

    try {
        const { data, error } = await supabase
            .from(SALES_CLOSING_TEMPLATES_TABLE)
            .select('store_key, config, updated_at, updated_by_name')
            .in('store_key', storeKey === 'DEFAULT' ? ['DEFAULT'] : [storeKey, 'DEFAULT']);

        if (error) {
            if (isTableMissingError(error)) {
                const cached = loadCachedTemplate(storeKey);
                return {
                    config: cached ? cached.config : cloneTemplate(DEFAULT_TEMPLATE_CONFIG),
                    tableReady: false,
                    source: cached ? 'cache' : 'default',
                    updatedAt: cached?.updatedAt || null,
                    updatedByName: cached?.updatedByName || null,
                    errorMessage: 'Chưa khởi tạo bảng sales_closing_templates trên Supabase.'
                };
            }
            const cached = loadCachedTemplate(storeKey);
            return {
                config: cached ? cached.config : cloneTemplate(DEFAULT_TEMPLATE_CONFIG),
                tableReady: true,
                source: cached ? 'cache' : 'default',
                updatedAt: cached?.updatedAt || null,
                updatedByName: cached?.updatedByName || null,
                errorMessage: error.message
            };
        }

        const rows = Array.isArray(data) ? data : [];
        const matched = rows.find((r) => r.store_key === storeKey) || rows.find((r) => r.store_key === 'DEFAULT');

        if (matched && matched.config) {
            const config = normalizeTemplateConfig(matched.config as Partial<SalesClosingTemplateConfig>);
            saveCachedTemplate(storeKey, config, matched.updated_at || null, matched.updated_by_name || null);
            return {
                config,
                tableReady: true,
                source: 'cloud',
                updatedAt: matched.updated_at || null,
                updatedByName: matched.updated_by_name || null
            };
        }

        const cached = loadCachedTemplate(storeKey);
        return {
            config: cached ? cached.config : cloneTemplate(DEFAULT_TEMPLATE_CONFIG),
            tableReady: true,
            source: cached ? 'cache' : 'default',
            updatedAt: cached?.updatedAt || null,
            updatedByName: cached?.updatedByName || null
        };
    } catch (err) {
        const cached = loadCachedTemplate(storeKey);
        return {
            config: cached ? cached.config : cloneTemplate(DEFAULT_TEMPLATE_CONFIG),
            tableReady: false,
            source: cached ? 'cache' : 'default',
            updatedAt: cached?.updatedAt || null,
            updatedByName: cached?.updatedByName || null,
            errorMessage: err instanceof Error ? err.message : 'Lỗi kết nối Cloud'
        };
    }
}

export interface SaveTemplateResult {
    ok: boolean;
    tableReady: boolean;
    updatedAt: string;
    errorMessage?: string;
}

export async function saveStoreTemplate(params: {
    storeName?: string | null;
    config: SalesClosingTemplateConfig;
    updatedBy?: string;
    updatedByName?: string;
}): Promise<SaveTemplateResult> {
    const storeKey = normalizeStoreKey(params.storeName);
    const nowIso = new Date().toISOString();
    const normalizedConfig = normalizeTemplateConfig(params.config);

    // Luôn lưu cache cục bộ để hoạt động mượt ngay cả khi mất mạng
    saveCachedTemplate(storeKey, normalizedConfig, nowIso, params.updatedByName || null);

    try {
        const { error } = await supabase.from(SALES_CLOSING_TEMPLATES_TABLE).upsert(
            {
                store_key: storeKey,
                store_name: (params.storeName || 'Mặc định toàn hệ thống').trim(),
                config: normalizedConfig,
                updated_by: params.updatedBy || null,
                updated_by_name: params.updatedByName || null,
                updated_at: nowIso
            },
            { onConflict: 'store_key' }
        );

        if (error) {
            return {
                ok: false,
                tableReady: !isTableMissingError(error),
                updatedAt: nowIso,
                errorMessage: isTableMissingError(error)
                    ? 'Bảng sales_closing_templates chưa được tạo trên Supabase (đã lưu tạm trên máy này).'
                    : error.message
            };
        }

        return { ok: true, tableReady: true, updatedAt: nowIso };
    } catch (err) {
        return {
            ok: false,
            tableReady: false,
            updatedAt: nowIso,
            errorMessage: err instanceof Error ? err.message : 'Lỗi lưu mẫu lên Cloud'
        };
    }
}
