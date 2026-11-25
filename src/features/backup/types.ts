export type BackupGroupId = 'SYSTEM_CORE' | 'REVENUE_CAMPAIGN' | 'VOUCHER_MEDIA' | 'SUPPORT_AI';

export interface BackupTableDef {
    name: string;
    label: string;
    group: BackupGroupId;
    conflictColumn: string;
    restoreOrder: number;
}

export const BACKUP_GROUPS: { id: BackupGroupId; label: string; description: string }[] = [
    {
        id: 'SYSTEM_CORE',
        label: 'Hệ thống, ST & Nhân sự',
        description: 'Danh mục ST, nhân viên, tài khoản, phân quyền, giao diện, thông báo'
    },
    {
        id: 'REVENUE_CAMPAIGN',
        label: 'Doanh thu, Target & Thi đua',
        description: 'Chốt số ngày/tháng, phiên nhân viên, target, cấn trừ, điểm cộng, từ điển'
    },
    {
        id: 'VOUCHER_MEDIA',
        label: 'Voucher, Loa KM & Tiện ích',
        description: 'Kho voucher, cấu hình loa KM, mẫu in bảng giá, vòng quay, game'
    },
    {
        id: 'SUPPORT_AI',
        label: 'Hỗ trợ & Tri thức AI',
        description: 'Phiếu hỗ trợ, bình luận, lịch sử chat AI, tài liệu & FAQ'
    }
];

export const SUPABASE_BACKUP_TABLES: BackupTableDef[] = [
    // 1. Hệ thống, ST & Nhân sự (khôi phục đầu tiên vì nhiều bảng phụ thuộc)
    { name: 'stores', label: 'Danh sách ST', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 1 },
    { name: 'employees', label: 'Danh sách Nhân viên', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 2 },
    { name: 'user_profiles', label: 'Hồ sơ Tài khoản', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 3 },
    { name: 'user_approval_requests', label: 'Yêu cầu duyệt tài khoản', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 4 },
    { name: 'account_expiration_configs', label: 'Cấu hình hạn dùng tài khoản', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 5 },
    { name: 'system_page_permissions', label: 'Phân quyền trang hệ thống', group: 'SYSTEM_CORE', conflictColumn: 'page_key', restoreOrder: 6 },
    { name: 'system_settings', label: 'Cài đặt hệ thống', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 7 },
    { name: 'system_theme_config', label: 'Chủ đề giao diện lễ hội', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 8 },
    { name: 'system_notifications', label: 'Thông báo hệ thống', group: 'SYSTEM_CORE', conflictColumn: 'id', restoreOrder: 9 },

    // 2. Doanh thu, Target & Thi đua
    { name: 'campaign_dictionary', label: 'Từ điển ngành hàng thi đua', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 10 },
    { name: 'campaign_programs', label: 'Chương trình thi đua', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 11 },
    { name: 'campaign_watchlists', label: 'Danh sách theo dõi thi đua', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 12 },
    { name: 'daily_business_records', label: 'Dữ liệu kinh doanh ngày/tháng', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 13 },
    { name: 'realtime_store_sessions', label: 'Phiên chốt số Realtime ST', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 14 },
    { name: 'daily_employee_revenue_sessions', label: 'Phiên doanh thu ngày NV', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 15 },
    { name: 'daily_work_targets', label: 'Mục tiêu công việc ngày', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 16 },
    { name: 'employee_data_sessions', label: 'Phiên dữ liệu lũy kế NV', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 17 },
    { name: 'employee_targets', label: 'Target doanh thu NV', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 18 },
    { name: 'employee_campaign_targets', label: 'Target thi đua NV', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 19 },
    { name: 'employee_period_targets', label: 'Target giai đoạn NV', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 20 },
    { name: 'employee_campaign_offsets', label: 'Phiếu cấn trừ thi đua 1-1', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 21 },
    { name: 'employee_emulation_bonuses', label: 'Điểm cộng thưởng thi đua', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 22 },
    { name: 'store_campaign_scores', label: 'Cấu hình điểm thi đua ST', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 23 },
    { name: 'store_operating_configs', label: 'Cấu hình vận hành ST', group: 'REVENUE_CAMPAIGN', conflictColumn: 'id', restoreOrder: 24 },
    { name: 'system_performance_configs', label: 'Cấu hình Top/Bot hệ thống', group: 'REVENUE_CAMPAIGN', conflictColumn: 'config_key', restoreOrder: 25 },

    // 3. Voucher, Loa KM & Tiện ích
    { name: 'store_voucher_configs', label: 'Cấu hình Voucher ST', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 26 },
    { name: 'store_voucher_campaign_statuses', label: 'Trạng thái chiến dịch Voucher', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 27 },
    { name: 'store_vouchers', label: 'Kho mã Voucher', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 28 },
    { name: 'promo_audio_library', label: 'Thư viện Audio Loa KM', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 29 },
    { name: 'sales_print_presets', label: 'Mẫu in bảng giá KM', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 30 },
    { name: 'sales_lucky_tool_configs', label: 'Cấu hình vòng quay may mắn', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 31 },
    { name: 'sales_lucky_tool_logs', label: 'Lịch sử vòng quay may mắn', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 32 },
    { name: 'game_scores', label: 'Bảng điểm Mini Game', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 33 },
    { name: 'sample_data_groups', label: 'Nhóm dữ liệu mẫu', group: 'VOUCHER_MEDIA', conflictColumn: 'id', restoreOrder: 34 },

    // 4. Hỗ trợ & Tri thức AI
    { name: 'support_tickets', label: 'Phiếu hỗ trợ kỹ thuật', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 35 },
    { name: 'support_ticket_comments', label: 'Bình luận phiếu hỗ trợ', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 36 },
    { name: 'ai_chat_sessions', label: 'Phiên hội thoại Trợ lý AI', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 37 },
    { name: 'knowledge_documents', label: 'Tài liệu Tri thức AI', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 38 },
    { name: 'knowledge_chunks', label: 'Phân đoạn Tri thức AI', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 39 },
    { name: 'knowledge_daily_stats', label: 'Thống kê Tri thức ngày', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 40 },
    { name: 'knowledge_faq_cache', label: 'Cache hỏi đáp FAQ AI', group: 'SUPPORT_AI', conflictColumn: 'id', restoreOrder: 41 }
];

export interface BackupSnapshotPayload {
    schema_version: string;
    app_name: 'SalesHub';
    created_at: string;
    created_by: string;
    source_supabase_url: string;
    total_tables: number;
    total_records: number;
    tables: Record<string, any[]>;
    skipped_tables?: { name: string; reason: string }[];
}

export interface BackupLogItem {
    id: string;
    backup_type: 'MANUAL_DOWNLOAD' | 'GOOGLE_DRIVE' | 'AUTO_SCHEDULE' | 'RESTORE';
    storage_target: string;
    tables_count: number;
    total_records: number;
    file_size_kb: number;
    drive_file_url?: string;
    status: 'SUCCESS' | 'FAILED';
    note?: string;
    created_by: string;
    created_at: string;
}

export interface BackupAutomationConfig {
    id: string;
    drive_webhook_url: string;
    drive_folder_name: string;
    auto_backup_enabled: boolean;
    auto_backup_interval_hours: number;
    last_auto_backup_at?: string;
    updated_by?: string;
    updated_at?: string;
}
