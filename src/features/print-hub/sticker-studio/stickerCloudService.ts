import { supabase } from '../../../core/lib/supabase';
import { DEFAULT_BRAND_CONFIG } from './templates';
import type { StickerBrandConfig, StickerTemplate } from './types';

const TEMPLATE_CACHE_PREFIX = 'saleshub_sticker_studio_templates_v1';
const BRAND_CACHE_PREFIX = 'saleshub_sticker_studio_brand_v1';

export const STICKER_STUDIO_SQL_DDL = `-- Chạy 1 lần trong Supabase SQL Editor (Quản trị viên ADMIN)
CREATE TABLE IF NOT EXISTS public.sticker_studio_templates (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    category TEXT NOT NULL,
    base_template_id TEXT,
    name TEXT NOT NULL,
    tag TEXT DEFAULT 'Cá nhân',
    shape TEXT NOT NULL,
    is_circle BOOLEAN DEFAULT FALSE,
    aspect_ratio NUMERIC DEFAULT 1,
    content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    style_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    print_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by TEXT DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sticker_studio_templates_store
    ON public.sticker_studio_templates (store_name, category);

ALTER TABLE public.sticker_studio_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read sticker_studio_templates" ON public.sticker_studio_templates;
CREATE POLICY "Allow read sticker_studio_templates"
    ON public.sticker_studio_templates FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow upsert sticker_studio_templates" ON public.sticker_studio_templates;
CREATE POLICY "Allow upsert sticker_studio_templates"
    ON public.sticker_studio_templates FOR ALL
    USING (true)
    WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.sticker_studio_brand_configs (
    store_name TEXT PRIMARY KEY,
    preset_id TEXT NOT NULL DEFAULT 'blue-yellow',
    brand_name TEXT NOT NULL DEFAULT 'SIÊU THỊ BÁN LẺ',
    store_display_name TEXT NOT NULL DEFAULT '',
    primary_color TEXT NOT NULL DEFAULT '#003DA5',
    accent_color TEXT NOT NULL DEFAULT '#FFD400',
    logo_data_url TEXT DEFAULT '',
    updated_by TEXT DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.sticker_studio_brand_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read sticker_studio_brand_configs" ON public.sticker_studio_brand_configs;
CREATE POLICY "Allow read sticker_studio_brand_configs"
    ON public.sticker_studio_brand_configs FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow upsert sticker_studio_brand_configs" ON public.sticker_studio_brand_configs;
CREATE POLICY "Allow upsert sticker_studio_brand_configs"
    ON public.sticker_studio_brand_configs FOR ALL
    USING (true)
    WITH CHECK (true);`;

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === 'PGRST205' ||
    Boolean(error.message && error.message.toLowerCase().includes('could not find the table'))
  );
}

function normalizeStoreKey(storeName: string): string {
  return (storeName || 'ALL').trim() || 'ALL';
}

function readCachedTemplates(storeName: string): StickerTemplate[] {
  try {
    const raw = localStorage.getItem(`${TEMPLATE_CACHE_PREFIX}_${normalizeStoreKey(storeName).toUpperCase()}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedTemplates(storeName: string, rows: StickerTemplate[]): void {
  try {
    localStorage.setItem(
      `${TEMPLATE_CACHE_PREFIX}_${normalizeStoreKey(storeName).toUpperCase()}`,
      JSON.stringify(rows)
    );
  } catch {
    // Bỏ qua nếu đầy localStorage
  }
}

function readCachedBrand(storeName: string): StickerBrandConfig {
  try {
    const raw = localStorage.getItem(`${BRAND_CACHE_PREFIX}_${normalizeStoreKey(storeName).toUpperCase()}`);
    if (!raw) {
      return {
        ...DEFAULT_BRAND_CONFIG,
        storeDisplayName: storeName || DEFAULT_BRAND_CONFIG.storeDisplayName,
      };
    }
    return { ...DEFAULT_BRAND_CONFIG, ...JSON.parse(raw) };
  } catch {
    return {
      ...DEFAULT_BRAND_CONFIG,
      storeDisplayName: storeName || DEFAULT_BRAND_CONFIG.storeDisplayName,
    };
  }
}

function writeCachedBrand(storeName: string, brand: StickerBrandConfig): void {
  try {
    localStorage.setItem(
      `${BRAND_CACHE_PREFIX}_${normalizeStoreKey(storeName).toUpperCase()}`,
      JSON.stringify(brand)
    );
  } catch {
    // Bỏ qua
  }
}

export async function fetchStickerStudioCloudData(storeName: string): Promise<{
  customTemplates: StickerTemplate[];
  brandConfig: StickerBrandConfig;
  storageType: 'cloud' | 'local';
  tableReady: boolean;
}> {
  const store = normalizeStoreKey(storeName);
  const cachedTemplates = readCachedTemplates(store);
  const cachedBrand = readCachedBrand(store);

  try {
    const [tplRes, brandRes] = await Promise.all([
      supabase
        .from('sticker_studio_templates')
        .select('*')
        .eq('store_name', store)
        .order('updated_at', { ascending: false }),
      supabase
        .from('sticker_studio_brand_configs')
        .select('*')
        .eq('store_name', store)
        .maybeSingle(),
    ]);

    if (isMissingTableError(tplRes.error) || isMissingTableError(brandRes.error)) {
      return {
        customTemplates: cachedTemplates,
        brandConfig: cachedBrand,
        storageType: 'local',
        tableReady: false,
      };
    }

    if (tplRes.error) {
      return {
        customTemplates: cachedTemplates,
        brandConfig: cachedBrand,
        storageType: 'local',
        tableReady: true,
      };
    }

    const mappedTemplates: StickerTemplate[] = (tplRes.data || []).map((row) => ({
      id: String(row.id),
      baseId: row.base_template_id ? String(row.base_template_id) : undefined,
      category: row.category,
      shape: row.shape,
      name: String(row.name),
      tag: String(row.tag || 'Cá nhân'),
      isCustom: true,
      isCircle: Boolean(row.is_circle),
      aspectRatio: Number(row.aspect_ratio) || 1,
      content: row.content_json,
      style: row.style_json,
      printConfig: row.print_config_json,
    }));

    writeCachedTemplates(store, mappedTemplates);

    let resolvedBrand = cachedBrand;
    if (brandRes.data) {
      resolvedBrand = {
        presetId: brandRes.data.preset_id || 'blue-yellow',
        brandName: brandRes.data.brand_name || DEFAULT_BRAND_CONFIG.brandName,
        storeDisplayName: brandRes.data.store_display_name || store,
        primaryColor: brandRes.data.primary_color || DEFAULT_BRAND_CONFIG.primaryColor,
        accentColor: brandRes.data.accent_color || DEFAULT_BRAND_CONFIG.accentColor,
        logoDataUrl: brandRes.data.logo_data_url || '',
      };
      writeCachedBrand(store, resolvedBrand);
    }

    return {
      customTemplates: mappedTemplates,
      brandConfig: resolvedBrand,
      storageType: 'cloud',
      tableReady: true,
    };
  } catch {
    return {
      customTemplates: cachedTemplates,
      brandConfig: cachedBrand,
      storageType: 'local',
      tableReady: true,
    };
  }
}

export async function saveCustomStickerTemplate(params: {
  storeName: string;
  template: StickerTemplate;
  createdBy?: string;
}): Promise<{ storageType: 'cloud' | 'local'; tableReady: boolean }> {
  const store = normalizeStoreKey(params.storeName);
  const t = { ...params.template, isCustom: true };
  const current = readCachedTemplates(store).filter((item) => item.id !== t.id);
  writeCachedTemplates(store, [t, ...current]);

  try {
    const { error } = await supabase.from('sticker_studio_templates').upsert(
      {
        id: t.id,
        store_name: store,
        category: t.category,
        base_template_id: t.baseId || null,
        name: t.name,
        tag: t.tag || 'Cá nhân',
        shape: t.shape,
        is_circle: Boolean(t.isCircle),
        aspect_ratio: t.aspectRatio,
        content_json: t.content,
        style_json: t.style,
        print_config_json: t.printConfig,
        created_by: params.createdBy || '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (isMissingTableError(error)) {
      return { storageType: 'local', tableReady: false };
    }
    if (error) {
      return { storageType: 'local', tableReady: true };
    }
    return { storageType: 'cloud', tableReady: true };
  } catch {
    return { storageType: 'local', tableReady: true };
  }
}

export async function removeCustomStickerTemplate(
  storeName: string,
  templateId: string
): Promise<void> {
  const store = normalizeStoreKey(storeName);
  const current = readCachedTemplates(store).filter((item) => item.id !== templateId);
  writeCachedTemplates(store, current);

  try {
    await supabase.from('sticker_studio_templates').delete().eq('id', templateId);
  } catch {
    // Bỏ qua lỗi mạng
  }
}

export async function saveBrandConfigToCloud(params: {
  storeName: string;
  brand: StickerBrandConfig;
  updatedBy?: string;
}): Promise<{ storageType: 'cloud' | 'local'; tableReady: boolean }> {
  const store = normalizeStoreKey(params.storeName);
  writeCachedBrand(store, params.brand);

  try {
    const { error } = await supabase.from('sticker_studio_brand_configs').upsert(
      {
        store_name: store,
        preset_id: params.brand.presetId,
        brand_name: params.brand.brandName,
        store_display_name: params.brand.storeDisplayName,
        primary_color: params.brand.primaryColor,
        accent_color: params.brand.accentColor,
        logo_data_url: params.brand.logoDataUrl,
        updated_by: params.updatedBy || '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'store_name' }
    );

    if (isMissingTableError(error)) {
      return { storageType: 'local', tableReady: false };
    }
    if (error) {
      return { storageType: 'local', tableReady: true };
    }
    return { storageType: 'cloud', tableReady: true };
  } catch {
    return { storageType: 'local', tableReady: true };
  }
}

