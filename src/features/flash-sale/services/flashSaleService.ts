import { supabase } from '../../../core/lib/supabase';
import type { FlashSaleCampaign, FlashSaleGroupConfig, FlashSaleItem } from '../types';
import { FLASH_SALE_GROUP_ORDER } from '../utils/gvgsParser';

const CAMPAIGNS_CACHE_KEY = 'saleshub_flash_sale_campaigns_v1';
const ITEMS_CACHE_PREFIX = 'saleshub_flash_sale_items_v1_';
const GROUP_CONFIG_CACHE_KEY = 'saleshub_flash_sale_group_config_v1';

export const FLASH_SALE_SQL_DDL = `-- BẢNG LƯU TRỮ CHƯƠNG TRÌNH GIỜ VÀNG GIÁ SỐC SALESHUB
CREATE TABLE IF NOT EXISTS public.flash_sale_campaigns (
    id VARCHAR(80) PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    date_range VARCHAR(100) DEFAULT '',
    source_files JSONB DEFAULT '[]'::jsonb,
    total_items INTEGER DEFAULT 0,
    created_by VARCHAR(100) DEFAULT 'Admin',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.flash_sale_items (
    id VARCHAR(120) PRIMARY KEY,
    campaign_id VARCHAR(80) NOT NULL REFERENCES public.flash_sale_campaigns(id) ON DELETE CASCADE,
    category_group VARCHAR(100) NOT NULL,
    product_code VARCHAR(80) DEFAULT '--',
    product_name TEXT NOT NULL,
    original_price NUMERIC DEFAULT 0,
    sale_price NUMERIC DEFAULT 0,
    discount_percent INTEGER DEFAULT 0,
    daily_quota VARCHAR(80),
    note TEXT,
    source_file VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flash_sale_items_campaign ON public.flash_sale_items(campaign_id);
CREATE INDEX IF NOT EXISTS idx_flash_sale_items_group ON public.flash_sale_items(category_group);

ALTER TABLE public.flash_sale_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flash_sale_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc/ghi flash_sale_campaigns" ON public.flash_sale_campaigns;
CREATE POLICY "Cho phep doc/ghi flash_sale_campaigns" ON public.flash_sale_campaigns FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phep doc/ghi flash_sale_items" ON public.flash_sale_items;
CREATE POLICY "Cho phep doc/ghi flash_sale_items" ON public.flash_sale_items FOR ALL USING (true) WITH CHECK (true);

CREATE TABLE IF NOT EXISTS public.flash_sale_configs (
    id VARCHAR(50) PRIMARY KEY,
    group_order JSONB DEFAULT '[]'::jsonb,
    group_renames JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.flash_sale_configs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Cho phep doc/ghi flash_sale_configs" ON public.flash_sale_configs;
CREATE POLICY "Cho phep doc/ghi flash_sale_configs" ON public.flash_sale_configs FOR ALL USING (true) WITH CHECK (true);
`;

export async function fetchFlashSaleCampaigns(): Promise<{
    data: FlashSaleCampaign[];
    isFromCloud: boolean;
    tableReady: boolean;
}> {
    let localList: FlashSaleCampaign[] = [];
    try {
        const raw = localStorage.getItem(CAMPAIGNS_CACHE_KEY);
        if (raw) localList = JSON.parse(raw);
    } catch { }

    try {
        const { data, error } = await supabase
            .from('flash_sale_campaigns')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(20);

        if (error) {
            const missing = error.code === 'PGRST205' || error.message?.includes('does not exist');
            return { data: localList, isFromCloud: false, tableReady: !missing };
        }

        const list = (data || []) as FlashSaleCampaign[];
        try {
            localStorage.setItem(CAMPAIGNS_CACHE_KEY, JSON.stringify(list));
        } catch { }
        return { data: list, isFromCloud: true, tableReady: true };
    } catch {
        return { data: localList, isFromCloud: false, tableReady: false };
    }
}

export async function fetchFlashSaleItems(campaignId: string): Promise<FlashSaleItem[]> {
    if (!campaignId) return [];
    let localItems: FlashSaleItem[] = [];
    try {
        const raw = localStorage.getItem(`${ITEMS_CACHE_PREFIX}${campaignId}`);
        if (raw) localItems = JSON.parse(raw);
    } catch { }

    try {
        const allRows: FlashSaleItem[] = [];
        let from = 0;
        const pageSize = 1000;
        while (true) {
            const { data, error } = await supabase
                .from('flash_sale_items')
                .select('*')
                .eq('campaign_id', campaignId)
                .range(from, from + pageSize - 1);
            if (error) return localItems;
            if (!data || data.length === 0) break;
            allRows.push(...(data as FlashSaleItem[]));
            if (data.length < pageSize) break;
            from += pageSize;
        }
        try {
            localStorage.setItem(`${ITEMS_CACHE_PREFIX}${campaignId}`, JSON.stringify(allRows));
        } catch { }
        return allRows;
    } catch {
        return localItems;
    }
}

export async function saveFlashSaleCampaignToCloud(
    title: string,
    dateRange: string,
    sourceFiles: string[],
    items: FlashSaleItem[],
    createdBy: string
): Promise<{ success: boolean; campaign: FlashSaleCampaign; error?: string }> {
    const campaignId = `gvgs_${Date.now()}`;
    const nowIso = new Date().toISOString();

    const campaign: FlashSaleCampaign = {
        id: campaignId,
        title: title.trim() || `Giờ Vàng Giá Sốc (${new Date().toLocaleDateString('vi-VN')})`,
        date_range: dateRange.trim() || '',
        source_files: sourceFiles,
        total_items: items.length,
        created_by: createdBy || 'Admin',
        created_at: nowIso,
        updated_at: nowIso
    };

    const preparedItems = items.map((it, idx) => ({
        id: `${campaignId}_${idx}_${it.product_code.replace(/[^a-zA-Z0-9]/g, '')}`,
        campaign_id: campaignId,
        category_group: it.category_group,
        product_code: it.product_code,
        product_name: it.product_name,
        original_price: it.original_price,
        sale_price: it.sale_price,
        discount_percent: it.discount_percent,
        daily_quota: it.daily_quota || null,
        note: it.note || null,
        source_file: it.source_file || null,
        created_at: nowIso
    }));

    // Cache local trước
    try {
        const raw = localStorage.getItem(CAMPAIGNS_CACHE_KEY);
        const existing: FlashSaleCampaign[] = raw ? JSON.parse(raw) : [];
        localStorage.setItem(CAMPAIGNS_CACHE_KEY, JSON.stringify([campaign, ...existing].slice(0, 20)));
        localStorage.setItem(`${ITEMS_CACHE_PREFIX}${campaignId}`, JSON.stringify(preparedItems));
    } catch { }

    try {
        const { error: campErr } = await supabase.from('flash_sale_campaigns').insert([campaign]);
        if (campErr) return { success: false, campaign, error: campErr.message };

        const batchSize = 300;
        for (let i = 0; i < preparedItems.length; i += batchSize) {
            const chunk = preparedItems.slice(i, i + batchSize);
            const { error: itemErr } = await supabase.from('flash_sale_items').insert(chunk);
            if (itemErr) return { success: false, campaign, error: itemErr.message };
        }

        return { success: true, campaign };
    } catch (e: any) {
        return { success: false, campaign, error: e?.message || 'Lỗi lưu Cloud' };
    }
}

export async function updateFlashSaleItemInCloud(
    campaignId: string,
    updated: FlashSaleItem
): Promise<{ success: boolean; error?: string }> {
    try {
        const raw = localStorage.getItem(`${ITEMS_CACHE_PREFIX}${campaignId}`);
        if (raw) {
            const list: FlashSaleItem[] = JSON.parse(raw);
            const next = list.map(it => (it.id === updated.id ? { ...it, ...updated } : it));
            localStorage.setItem(`${ITEMS_CACHE_PREFIX}${campaignId}`, JSON.stringify(next));
        }
    } catch { }

    try {
        const { error } = await supabase
            .from('flash_sale_items')
            .update({
                category_group: updated.category_group,
                product_code: updated.product_code,
                product_name: updated.product_name,
                original_price: updated.original_price,
                sale_price: updated.sale_price,
                discount_percent: updated.discount_percent,
                daily_quota: updated.daily_quota || null,
                note: updated.note || null
            })
            .eq('id', updated.id);
        if (error) return { success: false, error: error.message };
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi cập nhật Cloud' };
    }
}

export async function deleteFlashSaleItemInCloud(
    campaignId: string,
    itemId: string,
    remainingCount: number
): Promise<{ success: boolean; error?: string }> {
    try {
        const raw = localStorage.getItem(`${ITEMS_CACHE_PREFIX}${campaignId}`);
        if (raw) {
            const list: FlashSaleItem[] = JSON.parse(raw);
            localStorage.setItem(`${ITEMS_CACHE_PREFIX}${campaignId}`, JSON.stringify(list.filter(it => it.id !== itemId)));
        }
        const campRaw = localStorage.getItem(CAMPAIGNS_CACHE_KEY);
        if (campRaw) {
            const camps: FlashSaleCampaign[] = JSON.parse(campRaw);
            localStorage.setItem(
                CAMPAIGNS_CACHE_KEY,
                JSON.stringify(camps.map(c => (c.id === campaignId ? { ...c, total_items: remainingCount } : c)))
            );
        }
    } catch { }

    try {
        const { error } = await supabase.from('flash_sale_items').delete().eq('id', itemId);
        if (error) return { success: false, error: error.message };
        await supabase
            .from('flash_sale_campaigns')
            .update({ total_items: remainingCount, updated_at: new Date().toISOString() })
            .eq('id', campaignId);
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi xóa trên Cloud' };
    }
}

export async function deleteFlashSaleCampaignFromCloud(
    campaignId: string
): Promise<{ success: boolean; error?: string }> {
    try {
        localStorage.removeItem(`${ITEMS_CACHE_PREFIX}${campaignId}`);
        const campRaw = localStorage.getItem(CAMPAIGNS_CACHE_KEY);
        if (campRaw) {
            const camps: FlashSaleCampaign[] = JSON.parse(campRaw);
            localStorage.setItem(CAMPAIGNS_CACHE_KEY, JSON.stringify(camps.filter(c => c.id !== campaignId)));
        }
    } catch { }

    try {
        await supabase.from('flash_sale_items').delete().eq('campaign_id', campaignId);
        const { error } = await supabase.from('flash_sale_campaigns').delete().eq('id', campaignId);
        if (error) return { success: false, error: error.message };
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi xóa kỳ khuyến mãi trên Cloud' };
    }
}

export async function fetchFlashSaleGroupConfig(): Promise<FlashSaleGroupConfig> {
    const fallback: FlashSaleGroupConfig = {
        group_order: [...FLASH_SALE_GROUP_ORDER],
        group_renames: {}
    };
    let localCfg: FlashSaleGroupConfig | null = null;
    try {
        const raw = localStorage.getItem(GROUP_CONFIG_CACHE_KEY);
        if (raw) localCfg = JSON.parse(raw);
    } catch { }

    try {
        const { data, error } = await supabase
            .from('flash_sale_configs')
            .select('group_order, group_renames')
            .eq('id', 'default')
            .maybeSingle();
        if (error || !data) return localCfg || fallback;
        const merged: FlashSaleGroupConfig = {
            group_order: Array.isArray(data.group_order) && data.group_order.length > 0 ? data.group_order : fallback.group_order,
            group_renames: data.group_renames && typeof data.group_renames === 'object' ? data.group_renames : {}
        };
        try {
            localStorage.setItem(GROUP_CONFIG_CACHE_KEY, JSON.stringify(merged));
        } catch { }
        return merged;
    } catch {
        return localCfg || fallback;
    }
}

export async function saveFlashSaleGroupConfig(
    config: FlashSaleGroupConfig
): Promise<{ success: boolean; error?: string }> {
    try {
        localStorage.setItem(GROUP_CONFIG_CACHE_KEY, JSON.stringify(config));
    } catch { }

    try {
        const { error } = await supabase.from('flash_sale_configs').upsert({
            id: 'default',
            group_order: config.group_order,
            group_renames: config.group_renames,
            updated_at: new Date().toISOString()
        });
        if (error) return { success: false, error: error.message };
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi lưu cấu hình nhóm hàng' };
    }
}

export async function renameFlashSaleGroupInCloud(
    campaignId: string,
    oldName: string,
    newName: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const raw = localStorage.getItem(`${ITEMS_CACHE_PREFIX}${campaignId}`);
        if (raw) {
            const list: FlashSaleItem[] = JSON.parse(raw);
            localStorage.setItem(
                `${ITEMS_CACHE_PREFIX}${campaignId}`,
                JSON.stringify(list.map(it => (it.category_group === oldName ? { ...it, category_group: newName } : it)))
            );
        }
    } catch { }

    try {
        const { error } = await supabase
            .from('flash_sale_items')
            .update({ category_group: newName })
            .eq('campaign_id', campaignId)
            .eq('category_group', oldName);
        if (error) return { success: false, error: error.message };
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi đổi tên nhóm hàng trên Cloud' };
    }
}
