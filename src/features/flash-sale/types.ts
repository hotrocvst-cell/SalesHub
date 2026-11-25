export interface FlashSaleItem {
    id: string;
    campaign_id?: string;
    category_group: string;
    product_code: string;
    product_name: string;
    original_price: number;
    sale_price: number;
    discount_percent: number;
    daily_quota?: string;
    note?: string;
    source_file?: string;
    created_at?: string;
}

export interface FlashSaleCampaign {
    id: string;
    title: string;
    date_range: string;
    source_files: string[];
    total_items: number;
    created_by: string;
    created_at: string;
    updated_at?: string;
}

export interface FlashSaleGroupConfig {
    group_order: string[];
    group_renames: Record<string, string>;
}
