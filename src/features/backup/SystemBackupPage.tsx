import React, { useState, useEffect, useCallback } from 'react';
import {
    HardDrive,
    Download,
    Upload,
    CloudUpload,
    RefreshCw,
    CheckCircle2,
    AlertTriangle,
    Copy,
    Check,
    Database,
    Clock,
    ShieldAlert,
    FolderArchive,
    Play,
    Terminal
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import {
    BACKUP_GROUPS,
    SUPABASE_BACKUP_TABLES,
    type BackupGroupId,
    type BackupSnapshotPayload,
    type BackupLogItem,
    type BackupAutomationConfig
} from './types';
import {
    SYSTEM_BACKUP_SQL_DDL,
    GOOGLE_APPS_SCRIPT_TEMPLATE,
    DEFAULT_BACKUP_CONFIG,
    fetchBackupConfig,
    saveBackupConfig,
    fetchBackupLogs,
    recordBackupLog,
    createFullDatabaseBackup,
    pushBackupToGoogleDrive,
    pingGoogleDriveWebhook,
    restoreBackupToSupabase
} from './services/backupService';

type BackupTab = 'BACKUP' | 'DRIVE_AUTO' | 'RESTORE_LOGS';

export default function SystemBackupPage() {
    const { currentUser, isAdmin } = useAuth();
    const adminName = currentUser?.full_name || currentUser?.employee_id || 'Admin';

    const [activeTab, setActiveTab] = useState<BackupTab>('BACKUP');
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [isFromCloud, setIsFromCloud] = useState<boolean>(false);
    const [config, setConfig] = useState<BackupAutomationConfig>(DEFAULT_BACKUP_CONFIG);
    const [logs, setLogs] = useState<BackupLogItem[]>([]);
    const [loadingMeta, setLoadingMeta] = useState<boolean>(true);

    // Tab 1: Tạo Backup
    const [selectedGroups, setSelectedGroups] = useState<BackupGroupId[]>([
        'SYSTEM_CORE',
        'REVENUE_CAMPAIGN',
        'VOUCHER_MEDIA',
        'SUPPORT_AI'
    ]);
    const [isBackingUp, setIsBackingUp] = useState<boolean>(false);
    const [progressText, setProgressText] = useState<string>('');
    const [statusBanner, setStatusBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Tab 2: Google Drive Webhook
    const [webhookInput, setWebhookInput] = useState<string>('');
    const [folderInput, setFolderInput] = useState<string>('SalesHub_Backups');
    const [autoEnabled, setAutoEnabled] = useState<boolean>(false);
    const [intervalHours, setIntervalHours] = useState<number>(24);
    const [isTestingDrive, setIsTestingDrive] = useState<boolean>(false);
    const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
    const [copiedScript, setCopiedScript] = useState<boolean>(false);
    const [copiedCmd, setCopiedCmd] = useState<boolean>(false);

    // Tab 3: Khôi phục
    const [restoreTargetMode, setRestoreTargetMode] = useState<'CURRENT' | 'NEW_ACCOUNT'>('CURRENT');
    const [newSupabaseUrl, setNewSupabaseUrl] = useState<string>('');
    const [newSupabaseKey, setNewSupabaseKey] = useState<string>('');
    const [parsedSnapshot, setParsedSnapshot] = useState<BackupSnapshotPayload | null>(null);
    const [isRestoring, setIsRestoring] = useState<boolean>(false);

    useEffect(() => {
        document.title = 'Sao Lưu & Khôi Phục Hệ Thống | SalesHub';
    }, []);

    const loadMetadata = useCallback(async () => {
        setLoadingMeta(true);
        const [cfgRes, logList] = await Promise.all([fetchBackupConfig(), fetchBackupLogs()]);
        setConfig(cfgRes.data);
        setIsFromCloud(cfgRes.isFromCloud);
        setTableReady(cfgRes.tableReady);
        setWebhookInput(cfgRes.data.drive_webhook_url || '');
        setFolderInput(cfgRes.data.drive_folder_name || 'SalesHub_Backups');
        setAutoEnabled(Boolean(cfgRes.data.auto_backup_enabled));
        setIntervalHours(Number(cfgRes.data.auto_backup_interval_hours) || 24);
        setLogs(logList);
        setLoadingMeta(false);
    }, []);

    useEffect(() => {
        loadMetadata();
    }, [loadMetadata]);

    // Tự động sao lưu về Google Drive nếu Admin đã bật Auto Backup và quá hạn chu kỳ
    useEffect(() => {
        if (!isAdmin || !config.auto_backup_enabled || !config.drive_webhook_url) return;
        const lastRunMs = config.last_auto_backup_at ? new Date(config.last_auto_backup_at).getTime() : 0;
        const intervalMs = Math.max(1, config.auto_backup_interval_hours || 24) * 3600 * 1000;
        if (Date.now() - lastRunMs < intervalMs) return;

        let cancelled = false;
        (async () => {
            try {
                const payload = await createFullDatabaseBackup(
                    ['SYSTEM_CORE', 'REVENUE_CAMPAIGN', 'VOUCHER_MEDIA', 'SUPPORT_AI'],
                    'Hệ thống (Auto)'
                );
                if (cancelled) return;
                const pushRes = await pushBackupToGoogleDrive(
                    config.drive_webhook_url,
                    config.drive_folder_name,
                    payload
                );
                const sizeKb = Math.round((new Blob([JSON.stringify(payload)]).size / 1024) * 10) / 10;
                await recordBackupLog({
                    backup_type: 'AUTO_SCHEDULE',
                    storage_target: `Google Drive (${config.drive_folder_name})`,
                    tables_count: payload.total_tables,
                    total_records: payload.total_records,
                    file_size_kb: sizeKb,
                    drive_file_url: pushRes.fileUrl,
                    status: pushRes.success ? 'SUCCESS' : 'FAILED',
                    note: pushRes.success ? pushRes.fileName : pushRes.error,
                    created_by: 'Tự động theo lịch'
                });
                if (pushRes.success) {
                    await saveBackupConfig({ last_auto_backup_at: new Date().toISOString() }, 'Hệ thống');
                    loadMetadata();
                }
            } catch { }
        })();

        return () => {
            cancelled = true;
        };
    }, [isAdmin, config.auto_backup_enabled, config.drive_webhook_url, config.last_auto_backup_at, config.auto_backup_interval_hours, config.drive_folder_name, loadMetadata]);

    const toggleGroup = (id: BackupGroupId) => {
        setSelectedGroups(prev =>
            prev.includes(id) ? (prev.length > 1 ? prev.filter(g => g !== id) : prev) : [...prev, id]
        );
    };

    const handleDownloadJsonBackup = async () => {
        if (!isAdmin) return;
        setIsBackingUp(true);
        setStatusBanner(null);
        try {
            const payload = await createFullDatabaseBackup(selectedGroups, adminName, (curr, total, tbl) => {
                setProgressText(`Đang đọc bảng ${curr}/${total}: ${tbl}...`);
            });
            const jsonStr = JSON.stringify(payload, null, 2);
            const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
            const sizeKb = Math.round((blob.size / 1024) * 10) / 10;

            const now = new Date();
            const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
            const fileName = `SalesHub_Backup_${stamp}.json`;

            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            await recordBackupLog({
                backup_type: 'MANUAL_DOWNLOAD',
                storage_target: `Tải về máy (${fileName})`,
                tables_count: payload.total_tables,
                total_records: payload.total_records,
                file_size_kb: sizeKb,
                status: 'SUCCESS',
                created_by: adminName
            });

            setStatusBanner({
                type: 'success',
                text: `✅ Đã tạo & tải xuống ${fileName} (${payload.total_tables} bảng, ${payload.total_records.toLocaleString('vi-VN')} bản ghi, ${sizeKb} KB).`
            });
            loadMetadata();
        } catch (err: any) {
            setStatusBanner({ type: 'error', text: `❌ Lỗi tạo bản sao lưu: ${err?.message || 'Không xác định'}` });
        } finally {
            setIsBackingUp(false);
            setProgressText('');
        }
    };

    const handlePushToGoogleDrive = async () => {
        if (!isAdmin) return;
        if (!webhookInput.trim()) {
            setStatusBanner({
                type: 'error',
                text: '⚠️ Vui lòng cấu hình Google Apps Script Webhook URL ở Tab "Google Drive & Tự động" trước.'
            });
            setActiveTab('DRIVE_AUTO');
            return;
        }

        setIsBackingUp(true);
        setStatusBanner(null);
        try {
            const payload = await createFullDatabaseBackup(selectedGroups, adminName, (curr, total, tbl) => {
                setProgressText(`Đang gom dữ liệu ${curr}/${total}: ${tbl}...`);
            });
            setProgressText('Đang tải file sao lưu lên Google Drive...');
            const pushRes = await pushBackupToGoogleDrive(webhookInput.trim(), folderInput.trim(), payload);
            const sizeKb = Math.round((new Blob([JSON.stringify(payload)]).size / 1024) * 10) / 10;

            await recordBackupLog({
                backup_type: 'GOOGLE_DRIVE',
                storage_target: `Google Drive (${folderInput.trim() || 'SalesHub_Backups'})`,
                tables_count: payload.total_tables,
                total_records: payload.total_records,
                file_size_kb: sizeKb,
                drive_file_url: pushRes.fileUrl,
                status: pushRes.success ? 'SUCCESS' : 'FAILED',
                note: pushRes.success ? pushRes.fileName : pushRes.error,
                created_by: adminName
            });

            if (pushRes.success) {
                setStatusBanner({
                    type: 'success',
                    text: `✅ Đã đẩy ${pushRes.fileName} lên Google Drive thành công (${payload.total_records.toLocaleString('vi-VN')} bản ghi).`
                });
            } else {
                setStatusBanner({ type: 'error', text: `❌ Lỗi đẩy lên Google Drive: ${pushRes.error}` });
            }
            loadMetadata();
        } catch (err: any) {
            setStatusBanner({ type: 'error', text: `❌ Lỗi sao lưu Google Drive: ${err?.message || 'Không xác định'}` });
        } finally {
            setIsBackingUp(false);
            setProgressText('');
        }
    };

    const handleSaveDriveConfig = async () => {
        if (!isAdmin) return;
        setIsSavingConfig(true);
        const res = await saveBackupConfig(
            {
                drive_webhook_url: webhookInput.trim(),
                drive_folder_name: folderInput.trim() || 'SalesHub_Backups',
                auto_backup_enabled: autoEnabled,
                auto_backup_interval_hours: intervalHours
            },
            adminName
        );
        setIsSavingConfig(false);
        setStatusBanner({
            type: res.success ? 'success' : 'error',
            text: res.success
                ? '✅ Đã lưu cấu hình Google Drive & lịch sao lưu tự động.'
                : `⚠️ Lưu Cloud lỗi (${res.error}), đã lưu tạm trên máy.`
        });
        loadMetadata();
    };

    const handlePingDrive = async () => {
        setIsTestingDrive(true);
        const res = await pingGoogleDriveWebhook(webhookInput);
        setIsTestingDrive(false);
        setStatusBanner({
            type: res.success ? 'success' : 'error',
            text: res.success ? `✅ ${res.message}` : `❌ ${res.message}`
        });
    };

    const handleUploadRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            try {
                const json = JSON.parse(String(ev.target?.result || ''));
                if (!json || json.app_name !== 'SalesHub' || !json.tables) {
                    setStatusBanner({ type: 'error', text: '❌ Tệp không đúng định dạng bản sao lưu SalesHub (.json).' });
                    setParsedSnapshot(null);
                    return;
                }
                setParsedSnapshot(json as BackupSnapshotPayload);
                setStatusBanner({
                    type: 'success',
                    text: `📄 Đã đọc file backup: ${json.total_tables} bảng, ${Number(json.total_records || 0).toLocaleString('vi-VN')} bản ghi.`
                });
            } catch {
                setStatusBanner({ type: 'error', text: '❌ Không thể đọc tệp JSON. Vui lòng kiểm tra lại file backup.' });
                setParsedSnapshot(null);
            }
        };
        reader.readAsText(file);
    };

    const handleExecuteRestore = async () => {
        if (!isAdmin || !parsedSnapshot) return;
        if (restoreTargetMode === 'NEW_ACCOUNT' && (!newSupabaseUrl.trim() || !newSupabaseKey.trim())) {
            setStatusBanner({ type: 'error', text: '⚠️ Vui lòng nhập đủ Supabase URL và Key của tài khoản đích.' });
            return;
        }

        const confirmMsg =
            restoreTargetMode === 'NEW_ACCOUNT'
                ? `Xác nhận khôi phục ${parsedSnapshot.total_records} bản ghi sang Supabase mới (${newSupabaseUrl})?`
                : `Xác nhận khôi phục ${parsedSnapshot.total_records} bản ghi đè/bổ sung vào hệ thống hiện tại?`;
        if (!window.confirm(confirmMsg)) return;

        setIsRestoring(true);
        setStatusBanner(null);
        try {
            const target =
                restoreTargetMode === 'NEW_ACCOUNT'
                    ? { supabaseUrl: newSupabaseUrl, supabaseKey: newSupabaseKey }
                    : undefined;

            const result = await restoreBackupToSupabase(parsedSnapshot, target, (curr, total, tbl) => {
                setProgressText(`Đang khôi phục bảng ${curr}/${total}: ${tbl}...`);
            });

            await recordBackupLog({
                backup_type: 'RESTORE',
                storage_target:
                    restoreTargetMode === 'NEW_ACCOUNT' ? `Supabase mới (${newSupabaseUrl})` : 'Supabase hiện tại',
                tables_count: result.restoredTables,
                total_records: result.restoredRecords,
                file_size_kb: 0,
                status: result.errors.length === 0 ? 'SUCCESS' : 'FAILED',
                note:
                    result.errors.length > 0
                        ? `Lỗi tại ${result.errors[0].table}: ${result.errors[0].error}`
                        : 'Khôi phục hoàn tất',
                created_by: adminName
            });

            if (result.errors.length === 0) {
                setStatusBanner({
                    type: 'success',
                    text: `✅ Khôi phục thành công ${result.restoredTables} bảng (${result.restoredRecords.toLocaleString('vi-VN')} bản ghi)!`
                });
            } else {
                setStatusBanner({
                    type: 'error',
                    text: `⚠️ Đã khôi phục ${result.restoredTables} bảng, nhưng có ${result.errors.length} bảng lỗi (ví dụ ${result.errors[0].table}: ${result.errors[0].error}). Hãy đảm bảo bảng đã được tạo SQL DDL trước.`
                });
            }
            loadMetadata();
        } catch (err: any) {
            setStatusBanner({ type: 'error', text: `❌ Lỗi khôi phục: ${err?.message || 'Không xác định'}` });
        } finally {
            setIsRestoring(false);
            setProgressText('');
        }
    };

    const latestSuccessLog = logs.find(l => l.status === 'SUCCESS' && l.backup_type !== 'RESTORE');

    return (
        <div className="space-y-4 max-w-5xl mx-auto pb-12 px-2 sm:px-4">
            {/* Banner trạng thái Cloud & SQL DDL Admin-only */}
            <CloudDataSyncStatusBanner
                storageType={isFromCloud ? 'cloud' : 'local'}
                syncStatus={tableReady ? 'synced' : 'unsynced'}
                tableReady={tableReady}
                tableName="system_backup_config & system_backup_logs"
                sqlDdl={isAdmin ? SYSTEM_BACKUP_SQL_DDL : undefined}
                customMessage="Hệ thống Sao lưu & Khôi phục Toàn diện (Database + Hướng dẫn Mã nguồn)"
                compact={true}
            />

            {/* Header trang */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                    <span className="p-2.5 rounded-2xl bg-blue-600 text-white shadow-sm shrink-0" aria-hidden="true">
                        <HardDrive className="w-5 h-5" />
                    </span>
                    <div>
                        <h1 className="text-base sm:text-xl font-black text-slate-900 tracking-tight">
                            Sao Lưu &amp; Khôi Phục Hệ Thống
                        </h1>
                        <p className="text-xs text-slate-500">
                            Đóng gói toàn bộ {SUPABASE_BACKUP_TABLES.length} bảng Supabase, đẩy Google Drive và khôi phục sang tài khoản mới
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={loadMetadata}
                    disabled={loadingMeta}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingMeta ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Làm mới</span>
                </button>
            </div>

            {!isAdmin && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                    <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                        <strong>Chế độ chỉ xem:</strong> Các thao tác tải bản sao lưu toàn hệ thống, cấu hình Google Drive và khôi phục dữ liệu chỉ dành riêng cho tài khoản Quản trị viên (<strong>ADMIN</strong>).
                    </span>
                </div>
            )}

            {/* 4 Thẻ KPI tổng quan (2x2 Mobile / 4x1 PC) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                        <span>Sao lưu gần nhất</span>
                    </span>
                    <p className="text-sm font-black text-slate-900 tabular-nums truncate">
                        {latestSuccessLog
                            ? new Date(latestSuccessLog.created_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
                            : 'Chưa có'}
                    </p>
                    <p className="text-[10.5px] text-slate-500 truncate">
                        {latestSuccessLog ? `${latestSuccessLog.total_records.toLocaleString('vi-VN')} dòng` : 'Nên tạo ngay'}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Database className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                        <span>Phạm vi bảng DB</span>
                    </span>
                    <p className="text-sm font-black text-slate-900 tabular-nums">
                        {SUPABASE_BACKUP_TABLES.length} bảng Supabase
                    </p>
                    <p className="text-[10.5px] text-slate-500">Đủ 4 nhóm nghiệp vụ</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <CloudUpload className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Google Drive</span>
                    </span>
                    <p className={`text-sm font-black ${config.drive_webhook_url ? 'text-emerald-700' : 'text-amber-600'}`}>
                        {config.drive_webhook_url ? 'Đã cấu hình' : 'Chưa kết nối'}
                    </p>
                    <p className="text-[10.5px] text-slate-500 truncate">Thư mục: {config.drive_folder_name}</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-2xs space-y-1">
                    <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <RefreshCw className="w-3.5 h-3.5 text-purple-600" aria-hidden="true" />
                        <span>Tự động sao lưu</span>
                    </span>
                    <p className={`text-sm font-black ${config.auto_backup_enabled ? 'text-blue-700' : 'text-slate-500'}`}>
                        {config.auto_backup_enabled ? `Mỗi ${config.auto_backup_interval_hours} giờ` : 'Đang tắt'}
                    </p>
                    <p className="text-[10.5px] text-slate-500">Chạy khi Admin mở app</p>
                </div>
            </div>

            {/* Thông báo tiến trình / kết quả */}
            {(progressText || statusBanner) && (
                <div className="space-y-2">
                    {progressText && (
                        <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center gap-2">
                            <RefreshCw className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                            <span>{progressText}</span>
                        </div>
                    )}
                    {statusBanner && (
                        <div
                            className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
                                statusBanner.type === 'success'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}
                        >
                            {statusBanner.type === 'success' ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            ) : (
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                            )}
                            <span>{statusBanner.text}</span>
                        </div>
                    )}
                </div>
            )}

            {/* Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-200/70 p-1 rounded-2xl">
                {[
                    { id: 'BACKUP' as BackupTab, label: 'Tạo & Tải Backup' },
                    { id: 'DRIVE_AUTO' as BackupTab, label: 'Google Drive & Auto' },
                    { id: 'RESTORE_LOGS' as BackupTab, label: 'Khôi phục & Nhật ký' }
                ].map(t => (
                    <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTab(t.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                            activeTab === t.id
                                ? 'bg-white text-blue-700 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* TAB 1: TẠO & TẢI BACKUP */}
            {activeTab === 'BACKUP' && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
                        <h2 className="text-sm font-black text-slate-900">1. Chọn nhóm dữ liệu Database cần sao lưu</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {BACKUP_GROUPS.map(g => {
                                const checked = selectedGroups.includes(g.id);
                                const count = SUPABASE_BACKUP_TABLES.filter(t => t.group === g.id).length;
                                return (
                                    <button
                                        key={g.id}
                                        type="button"
                                        onClick={() => toggleGroup(g.id)}
                                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-start justify-between gap-2 ${
                                            checked
                                                ? 'bg-blue-50/70 border-blue-400 ring-1 ring-blue-400/30'
                                                : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                                        }`}
                                    >
                                        <div>
                                            <div className="text-xs font-black text-slate-900">{g.label}</div>
                                            <div className="text-[11px] text-slate-500 mt-0.5">{g.description}</div>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${checked ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                                            {count} bảng
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={!isAdmin || isBackingUp}
                                onClick={handleDownloadJsonBackup}
                                className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                            >
                                <Download className="w-4 h-4" aria-hidden="true" />
                                <span>Tải file Backup Database (.json)</span>
                            </button>

                            <button
                                type="button"
                                disabled={!isAdmin || isBackingUp}
                                onClick={handlePushToGoogleDrive}
                                className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
                            >
                                <CloudUpload className="w-4 h-4" aria-hidden="true" />
                                <span>Đẩy lên Google Drive ngay</span>
                            </button>
                        </div>
                    </div>

                    {/* Khối hướng dẫn đóng gói Mã nguồn local */}
                    <div className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-800 p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <FolderArchive className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                                <h3 className="text-xs sm:text-sm font-black">2. Đóng gói Mã nguồn Giao diện &amp; Logic (Local Script)</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    navigator.clipboard.writeText('powershell -ExecutionPolicy Bypass -File .\\scripts\\backup-project.ps1');
                                    setCopiedCmd(true);
                                    setTimeout(() => setCopiedCmd(false), 2000);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-sky-300 inline-flex items-center gap-1 cursor-pointer"
                            >
                                {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedCmd ? 'Đã chép' : 'Sao chép lệnh'}</span>
                            </button>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                            Chạy lệnh dưới đây trong thư mục dự án trên máy tính để nén toàn bộ mã nguồn (tự động loại trừ <code className="text-amber-300">node_modules</code>, <code className="text-amber-300">dist</code>, <code className="text-amber-300">.env</code>) thành file <code className="text-emerald-300">.zip</code> (~2 MB) để lưu cùng thư mục Google Drive:
                        </p>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-300 flex items-center gap-2 overflow-x-auto">
                            <Terminal className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>powershell -ExecutionPolicy Bypass -File .\scripts\backup-project.ps1</span>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: GOOGLE DRIVE & AUTO */}
            {activeTab === 'DRIVE_AUTO' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
                    <div className="space-y-3">
                        <h2 className="text-sm font-black text-slate-900">Cấu hình Google Drive Webhook (100% Miễn phí qua Apps Script)</h2>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2 space-y-1">
                                <label htmlFor="drive-webhook-url" className="text-xs font-bold text-slate-700 block">
                                    Google Apps Script Web App URL
                                </label>
                                <input
                                    id="drive-webhook-url"
                                    type="url"
                                    disabled={!isAdmin}
                                    value={webhookInput}
                                    onChange={e => setWebhookInput(e.target.value)}
                                    placeholder="https://script.google.com/macros/s/.../exec"
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                                />
                            </div>

                            <div className="space-y-1">
                                <label htmlFor="drive-folder-name" className="text-xs font-bold text-slate-700 block">
                                    Tên thư mục trên Drive
                                </label>
                                <input
                                    id="drive-folder-name"
                                    type="text"
                                    disabled={!isAdmin}
                                    value={folderInput}
                                    onChange={e => setFolderInput(e.target.value)}
                                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100"
                                />
                            </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 flex-wrap">
                            <label htmlFor="toggle-auto-backup" className="flex items-center gap-2 cursor-pointer">
                                <input
                                    id="toggle-auto-backup"
                                    type="checkbox"
                                    disabled={!isAdmin}
                                    checked={autoEnabled}
                                    onChange={e => setAutoEnabled(e.target.checked)}
                                    className="w-4 h-4 text-blue-600 rounded"
                                />
                                <span className="text-xs font-bold text-slate-800">
                                    Bật tự động đẩy bản sao lưu về Google Drive định kỳ khi Admin mở hệ thống
                                </span>
                            </label>

                            <select
                                aria-label="Chu kỳ sao lưu tự động"
                                disabled={!isAdmin || !autoEnabled}
                                value={intervalHours}
                                onChange={e => setIntervalHours(Number(e.target.value))}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800"
                            >
                                <option value={12}>Mỗi 12 giờ</option>
                                <option value={24}>Mỗi 24 giờ (1 ngày)</option>
                                <option value={72}>Mỗi 3 ngày</option>
                                <option value={168}>Mỗi 7 ngày</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                type="button"
                                disabled={!isAdmin || isSavingConfig}
                                onClick={handleSaveDriveConfig}
                                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-black text-xs cursor-pointer"
                            >
                                {isSavingConfig ? 'Đang lưu...' : 'Lưu cấu hình Drive'}
                            </button>
                            <button
                                type="button"
                                disabled={!isAdmin || isTestingDrive}
                                onClick={handlePingDrive}
                                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-bold text-xs cursor-pointer"
                            >
                                {isTestingDrive ? 'Đang kiểm tra...' : 'Kiểm tra kết nối'}
                            </button>
                        </div>
                    </div>

                    {isAdmin && (
                        <div className="pt-3 border-t border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-slate-800">
                                    Mã Google Apps Script mẫu (dán vào script.google.com → Deploy Web App)
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
                                        setCopiedScript(true);
                                        setTimeout(() => setCopiedScript(false), 2000);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                    {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    <span>{copiedScript ? 'Đã sao chép' : 'Sao chép mã'}</span>
                                </button>
                            </div>
                            <pre className="p-3 rounded-xl bg-slate-950 text-slate-200 text-[10.5px] font-mono overflow-x-auto max-h-52">
                                {GOOGLE_APPS_SCRIPT_TEMPLATE}
                            </pre>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: KHÔI PHỤC & NHẬT KÝ */}
            {activeTab === 'RESTORE_LOGS' && (
                <div className="space-y-4">
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
                        <h2 className="text-sm font-black text-slate-900">Khôi phục dữ liệu từ file Backup (.json)</h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setRestoreTargetMode('CURRENT')}
                                className={`p-3 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                                    restoreTargetMode === 'CURRENT'
                                        ? 'bg-blue-50 border-blue-500 text-blue-900'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                            >
                                1. Khôi phục về Supabase hiện tại
                            </button>
                            <button
                                type="button"
                                onClick={() => setRestoreTargetMode('NEW_ACCOUNT')}
                                className={`p-3 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                                    restoreTargetMode === 'NEW_ACCOUNT'
                                        ? 'bg-blue-50 border-blue-500 text-blue-900'
                                        : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}
                            >
                                2. Chuyển sang Tài khoản Supabase Mới
                            </button>
                        </div>

                        {restoreTargetMode === 'NEW_ACCOUNT' && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                                <input
                                    type="url"
                                    value={newSupabaseUrl}
                                    onChange={e => setNewSupabaseUrl(e.target.value)}
                                    placeholder="Supabase URL đích (https://xxxx.supabase.co)"
                                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                                />
                                <input
                                    type="password"
                                    value={newSupabaseKey}
                                    onChange={e => setNewSupabaseKey(e.target.value)}
                                    placeholder="Service Role Key (hoặc Anon Key) đích"
                                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono"
                                />
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer border border-slate-300">
                                <Upload className="w-4 h-4" aria-hidden="true" />
                                <span>Chọn tệp Backup (.json)</span>
                                <input type="file" accept=".json,application/json" onChange={handleUploadRestoreFile} className="hidden" disabled={!isAdmin} />
                            </label>

                            {parsedSnapshot && (
                                <button
                                    type="button"
                                    disabled={!isAdmin || isRestoring}
                                    onClick={handleExecuteRestore}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs cursor-pointer shadow-sm"
                                >
                                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isRestoring ? 'Đang khôi phục...' : 'Bắt đầu Khôi phục'}</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Bảng lịch sử */}
                    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                        <div className="px-4 py-3 border-b border-slate-100 font-black text-xs text-slate-800">
                            Nhật ký Sao lưu &amp; Khôi phục gần đây
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="py-2 px-3 text-left">Thời gian</th>
                                        <th className="py-2 px-3 text-left">Loại</th>
                                        <th className="py-2 px-3 text-left">Đích lưu trữ</th>
                                        <th className="py-2 px-3 text-right">Số bảng</th>
                                        <th className="py-2 px-3 text-right">Bản ghi</th>
                                        <th className="py-2 px-3 text-center">Trạng thái</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {logs.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="py-6 text-center text-slate-400">
                                                Chưa có lịch sử sao lưu nào.
                                            </td>
                                        </tr>
                                    ) : (
                                        logs.map(log => (
                                            <tr key={log.id} className="hover:bg-slate-50/70">
                                                <td className="py-2 px-3 text-slate-600 whitespace-nowrap tabular-nums">
                                                    {new Date(log.created_at).toLocaleString('vi-VN')}
                                                </td>
                                                <td className="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">
                                                    {log.backup_type}
                                                </td>
                                                <td className="py-2 px-3 text-slate-700 max-w-[240px] truncate" title={log.note || log.storage_target}>
                                                    {log.drive_file_url ? (
                                                        <a href={log.drive_file_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-bold">
                                                            {log.storage_target}
                                                        </a>
                                                    ) : (
                                                        log.storage_target
                                                    )}
                                                </td>
                                                <td className="py-2 px-3 text-right font-bold tabular-nums">{log.tables_count}</td>
                                                <td className="py-2 px-3 text-right font-bold tabular-nums">
                                                    {Number(log.total_records).toLocaleString('vi-VN')}
                                                </td>
                                                <td className="py-2 px-3 text-center">
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                                            log.status === 'SUCCESS'
                                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                                                        }`}
                                                    >
                                                        {log.status === 'SUCCESS' ? 'Thành công' : 'Lỗi'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
