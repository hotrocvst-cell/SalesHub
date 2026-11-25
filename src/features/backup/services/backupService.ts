import { createClient } from '@supabase/supabase-js';
import { supabase } from '../../../core/lib/supabase';
import {
    SUPABASE_BACKUP_TABLES,
    type BackupGroupId,
    type BackupSnapshotPayload,
    type BackupLogItem,
    type BackupAutomationConfig
} from '../types';

const BACKUP_CONFIG_CACHE_KEY = 'saleshub_backup_config_v1';
const BACKUP_LOGS_CACHE_KEY = 'saleshub_backup_logs_v1';

export const SYSTEM_BACKUP_SQL_DDL = `-- BẢNG QUẢN LÝ LỊCH SỬ & CẤU HÌNH SAO LƯU HỆ THỐNG SALESHUB
CREATE TABLE IF NOT EXISTS public.system_backup_config (
    id VARCHAR(50) PRIMARY KEY DEFAULT 'default_backup_config',
    drive_webhook_url TEXT DEFAULT '',
    drive_folder_name VARCHAR(120) DEFAULT 'SalesHub_Backups',
    auto_backup_enabled BOOLEAN DEFAULT false,
    auto_backup_interval_hours INTEGER DEFAULT 24,
    last_auto_backup_at TIMESTAMPTZ,
    updated_by VARCHAR(100) DEFAULT 'Admin',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.system_backup_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_type VARCHAR(40) NOT NULL,
    storage_target VARCHAR(150) NOT NULL,
    tables_count INTEGER DEFAULT 0,
    total_records INTEGER DEFAULT 0,
    file_size_kb NUMERIC DEFAULT 0,
    drive_file_url TEXT,
    status VARCHAR(20) DEFAULT 'SUCCESS',
    note TEXT,
    created_by VARCHAR(100) DEFAULT 'Admin',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.system_backup_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_backup_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc/ghi system_backup_config" ON public.system_backup_config;
CREATE POLICY "Cho phep doc/ghi system_backup_config" ON public.system_backup_config FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Cho phep doc/ghi system_backup_logs" ON public.system_backup_logs;
CREATE POLICY "Cho phep doc/ghi system_backup_logs" ON public.system_backup_logs FOR ALL USING (true) WITH CHECK (true);

INSERT INTO public.system_backup_config (id, drive_folder_name, auto_backup_enabled, auto_backup_interval_hours)
VALUES ('default_backup_config', 'SalesHub_Backups', false, 24)
ON CONFLICT (id) DO NOTHING;
`;

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Dán đoạn mã này vào script.google.com -> Deploy -> Web App (Execute as: Me, Access: Anyone)
function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    if (payload.action === 'PING') {
      return ContentService.createTextOutput(JSON.stringify({ success: true, message: 'Kết nối Google Drive thành công!' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var folderName = payload.folderName || 'SalesHub_Backups';
    var fileName = payload.fileName || ('SalesHub_Backup_' + Utilities.formatDate(new Date(), 'GMT+7', 'yyyyMMdd_HHmmss') + '.json');
    var folders = DriveApp.getFoldersByName(folderName);
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    var contentStr = typeof payload.content === 'string' ? payload.content : JSON.stringify(payload.content, null, 2);
    var file = folder.createFile(fileName, contentStr, MimeType.PLAIN_TEXT);

    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      fileId: file.getId(),
      fileUrl: file.getUrl(),
      fileName: fileName
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export const DEFAULT_BACKUP_CONFIG: BackupAutomationConfig = {
    id: 'default_backup_config',
    drive_webhook_url: '',
    drive_folder_name: 'SalesHub_Backups',
    auto_backup_enabled: false,
    auto_backup_interval_hours: 24,
    updated_by: 'Hệ thống'
};

export async function checkBackupTablesReady(): Promise<boolean> {
    try {
        const { error } = await supabase
            .from('system_backup_config')
            .select('id', { count: 'exact', head: true });
        if (error && (error.code === 'PGRST205' || error.message?.includes('does not exist'))) {
            return false;
        }
        return !error;
    } catch {
        return false;
    }
}

export async function fetchBackupConfig(): Promise<{
    data: BackupAutomationConfig;
    isFromCloud: boolean;
    tableReady: boolean;
}> {
    let localCfg = DEFAULT_BACKUP_CONFIG;
    try {
        const raw = localStorage.getItem(BACKUP_CONFIG_CACHE_KEY);
        if (raw) localCfg = { ...DEFAULT_BACKUP_CONFIG, ...JSON.parse(raw) };
    } catch { }

    try {
        const { data, error } = await supabase
            .from('system_backup_config')
            .select('*')
            .eq('id', 'default_backup_config')
            .maybeSingle();

        if (error) {
            const missing = error.code === 'PGRST205' || error.message?.includes('does not exist');
            return { data: localCfg, isFromCloud: false, tableReady: !missing };
        }

        if (data) {
            const cfg: BackupAutomationConfig = { ...DEFAULT_BACKUP_CONFIG, ...data };
            try {
                localStorage.setItem(BACKUP_CONFIG_CACHE_KEY, JSON.stringify(cfg));
            } catch { }
            return { data: cfg, isFromCloud: true, tableReady: true };
        }
        return { data: localCfg, isFromCloud: false, tableReady: true };
    } catch {
        return { data: localCfg, isFromCloud: false, tableReady: false };
    }
}

export async function saveBackupConfig(
    cfg: Partial<BackupAutomationConfig>,
    adminName: string
): Promise<{ success: boolean; data: BackupAutomationConfig; error?: string }> {
    const current = await fetchBackupConfig();
    const updated: BackupAutomationConfig = {
        ...current.data,
        ...cfg,
        id: 'default_backup_config',
        updated_by: adminName || 'Admin',
        updated_at: new Date().toISOString()
    };

    try {
        localStorage.setItem(BACKUP_CONFIG_CACHE_KEY, JSON.stringify(updated));
    } catch { }

    try {
        const { error } = await supabase
            .from('system_backup_config')
            .upsert([updated], { onConflict: 'id' });
        if (error) return { success: false, data: updated, error: error.message };
        return { success: true, data: updated };
    } catch (e: any) {
        return { success: false, data: updated, error: e?.message || 'Lỗi lưu cấu hình' };
    }
}

export async function fetchBackupLogs(): Promise<BackupLogItem[]> {
    let localLogs: BackupLogItem[] = [];
    try {
        const raw = localStorage.getItem(BACKUP_LOGS_CACHE_KEY);
        if (raw) localLogs = JSON.parse(raw);
    } catch { }

    try {
        const { data, error } = await supabase
            .from('system_backup_logs')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(30);

        if (!error && Array.isArray(data)) {
            try {
                localStorage.setItem(BACKUP_LOGS_CACHE_KEY, JSON.stringify(data));
            } catch { }
            return data as BackupLogItem[];
        }
    } catch { }

    return localLogs;
}

export async function recordBackupLog(entry: Omit<BackupLogItem, 'id' | 'created_at'>): Promise<void> {
    const logItem: BackupLogItem = {
        ...entry,
        id: crypto.randomUUID ? crypto.randomUUID() : `bk_${Date.now()}`,
        created_at: new Date().toISOString()
    };

    try {
        const raw = localStorage.getItem(BACKUP_LOGS_CACHE_KEY);
        const existing: BackupLogItem[] = raw ? JSON.parse(raw) : [];
        localStorage.setItem(BACKUP_LOGS_CACHE_KEY, JSON.stringify([logItem, ...existing].slice(0, 30)));
    } catch { }

    try {
        await supabase.from('system_backup_logs').insert([logItem]);
    } catch { }
}

/**
 * Đọc toàn bộ bản ghi của 1 bảng Supabase (phân trang từng 1000 dòng để không bị cắt dữ liệu)
 */
async function fetchAllRowsFromTable(tableName: string): Promise<{ rows: any[]; error?: string }> {
    const allRows: any[] = [];
    const pageSize = 1000;
    let from = 0;

    while (true) {
        const { data, error } = await supabase
            .from(tableName)
            .select('*')
            .range(from, from + pageSize - 1);

        if (error) {
            return { rows: allRows, error: error.message };
        }
        if (!data || data.length === 0) break;

        allRows.push(...data);
        if (data.length < pageSize) break;
        from += pageSize;
    }

    return { rows: allRows };
}

/**
 * Tạo gói Backup đầy đủ cho các nhóm bảng đã chọn
 */
export async function createFullDatabaseBackup(
    selectedGroups: BackupGroupId[],
    adminName: string,
    onProgress?: (current: number, total: number, tableName: string) => void
): Promise<BackupSnapshotPayload> {
    const targetTables = SUPABASE_BACKUP_TABLES.filter(t => selectedGroups.includes(t.group));
    const tablesData: Record<string, any[]> = {};
    const skippedTables: { name: string; reason: string }[] = [];
    let totalRecords = 0;

    for (let i = 0; i < targetTables.length; i++) {
        const tbl = targetTables[i];
        onProgress?.(i + 1, targetTables.length, tbl.name);

        const res = await fetchAllRowsFromTable(tbl.name);
        if (res.error) {
            skippedTables.push({ name: tbl.name, reason: res.error });
        } else {
            tablesData[tbl.name] = res.rows;
            totalRecords += res.rows.length;
        }
    }

    return {
        schema_version: '1.0.0',
        app_name: 'SalesHub',
        created_at: new Date().toISOString(),
        created_by: adminName || 'Admin',
        source_supabase_url: import.meta.env.VITE_SUPABASE_URL || 'https://dpisuoimijyjfookxkrm.supabase.co',
        total_tables: Object.keys(tablesData).length,
        total_records: totalRecords,
        tables: tablesData,
        skipped_tables: skippedTables.length > 0 ? skippedTables : undefined
    };
}

/**
 * Gửi file Backup JSON lên Google Drive thông qua Google Apps Script Webhook
 */
export async function pushBackupToGoogleDrive(
    webhookUrl: string,
    folderName: string,
    payload: BackupSnapshotPayload
): Promise<{ success: boolean; fileUrl?: string; fileName?: string; error?: string }> {
    const cleanUrl = webhookUrl.trim();
    if (!cleanUrl) {
        return { success: false, error: 'Chưa cấu hình Google Apps Script Webhook URL.' };
    }

    const now = new Date();
    const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const fileName = `SalesHub_Backup_${stamp}.json`;

    try {
        // Dùng text/plain để tránh CORS preflight phức tạp với Google Apps Script
        const res = await fetch(cleanUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'BACKUP',
                folderName: folderName || 'SalesHub_Backups',
                fileName,
                content: payload
            })
        });

        const text = await res.text();
        try {
            const parsed = JSON.parse(text);
            if (parsed.success) {
                return { success: true, fileUrl: parsed.fileUrl, fileName: parsed.fileName || fileName };
            }
            return { success: false, error: parsed.error || 'Apps Script trả về lỗi.' };
        } catch {
            // Một số trường hợp redirect opaque vẫn ghi thành công
            if (res.ok) return { success: true, fileName };
            return { success: false, error: `HTTP ${res.status}: Không thể đọc phản hồi từ Google Drive.` };
        }
    } catch (err: any) {
        return { success: false, error: err?.message || 'Lỗi kết nối tới Google Apps Script Webhook.' };
    }
}

export async function pingGoogleDriveWebhook(webhookUrl: string): Promise<{ success: boolean; message: string }> {
    const cleanUrl = webhookUrl.trim();
    if (!cleanUrl) return { success: false, message: 'Vui lòng nhập Webhook URL.' };
    try {
        const res = await fetch(cleanUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'PING' })
        });
        const data = await res.json();
        return {
            success: Boolean(data?.success),
            message: data?.message || data?.error || 'Đã kết nối Google Drive!'
        };
    } catch (e: any) {
        return { success: false, message: e?.message || 'Không kết nối được Webhook URL.' };
    }
}

/**
 * Khôi phục dữ liệu từ file JSON vào Supabase hiện tại hoặc Supabase tài khoản mới
 */
export async function restoreBackupToSupabase(
    payload: BackupSnapshotPayload,
    targetOverride?: { supabaseUrl: string; supabaseKey: string },
    onProgress?: (current: number, total: number, tableName: string) => void
): Promise<{
    restoredTables: number;
    restoredRecords: number;
    errors: { table: string; error: string }[];
}> {
    const client =
        targetOverride && targetOverride.supabaseUrl.trim() && targetOverride.supabaseKey.trim()
            ? createClient(targetOverride.supabaseUrl.trim(), targetOverride.supabaseKey.trim())
            : supabase;

    const orderedTables = [...SUPABASE_BACKUP_TABLES]
        .filter(t => Array.isArray(payload.tables[t.name]) && payload.tables[t.name].length > 0)
        .sort((a, b) => a.restoreOrder - b.restoreOrder);

    let restoredTables = 0;
    let restoredRecords = 0;
    const errors: { table: string; error: string }[] = [];

    for (let i = 0; i < orderedTables.length; i++) {
        const tbl = orderedTables[i];
        const rows = payload.tables[tbl.name] || [];
        onProgress?.(i + 1, orderedTables.length, tbl.name);

        const batchSize = 250;
        let tableHasError = false;

        for (let offset = 0; offset < rows.length; offset += batchSize) {
            const chunk = rows.slice(offset, offset + batchSize);
            const { error } = await client
                .from(tbl.name)
                .upsert(chunk, { onConflict: tbl.conflictColumn });

            if (error) {
                errors.push({ table: tbl.name, error: error.message });
                tableHasError = true;
                break;
            }
            restoredRecords += chunk.length;
        }

        if (!tableHasError) {
            restoredTables++;
        }
    }

    return { restoredTables, restoredRecords, errors };
}
