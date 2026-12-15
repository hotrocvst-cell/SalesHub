import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
    Truck,
    Link2,
    Upload,
    Check,
    Copy,
    Download,
    Camera,
    MessageSquareText,
    Table2,
    AlertTriangle,
    ExternalLink,
    RefreshCw,
    FileSpreadsheet,
    RotateCcw
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import {
    generateStandardReportCanvas,
    buildReportImageFileName,
    downloadReportCanvas,
    copyReportCanvasToClipboard
} from '../../shared/utils/exportImage';
import type {
    TransferExportRow,
    TransferFilterKeyword,
    TransferFilterPreset,
    TransferFilterTrashItem
} from './types';
import {
    parseNotificationMessage,
    parseTransferExcelBuffer,
    filterAndGroupTransferRows,
    buildTransferExportMessage
} from './utils/transferParser';
import {
    TRANSFER_FILTER_TABLE_NAME,
    TRANSFER_FILTER_SQL_DDL,
    MAX_TRASH_ITEMS,
    fetchTransferFilterConfig,
    saveTransferFilterConfig,
    saveTransferFilterPresets,
    saveTransferFilterTrash
} from './services/transferFilterService';
import TransferFilterPanel, { type UndoBannerState } from './components/TransferFilterPanel';

type ViewMode = 'table' | 'message';

export default function TransferExportPage() {
    const { currentUser } = useAuth();
    const { canExportExcel } = useExcelExportPermission('/cv-xuat-chuyen-kho');

    // Cloud sync state cho cấu hình lọc ST
    const [keywords, setKeywords] = useState<TransferFilterKeyword[]>([]);
    const [presets, setPresets] = useState<TransferFilterPreset[]>([]);
    const [trash, setTrash] = useState<TransferFilterTrashItem[]>([]);
    const [activePresetId, setActivePresetId] = useState<string | null>(null);
    const [undoBanner, setUndoBanner] = useState<UndoBannerState | null>(null);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [syncStatus, setSyncStatus] = useState<'synced' | 'unsynced' | 'syncing' | 'error'>('synced');
    const [tableReady, setTableReady] = useState<boolean>(true);
    const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);

    // Input tin nhắn mẫu & file Excel
    const [rawMessage, setRawMessage] = useState<string>('');
    const [lastClearedMessage, setLastClearedMessage] = useState<string | null>(null);
    const [sourceFileName, setSourceFileName] = useState<string>('');
    const [rawRows, setRawRows] = useState<TransferExportRow[]>([]);
    const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [corsBlockedUrl, setCorsBlockedUrl] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState<boolean>(false);

    // UI & Export states
    const [viewMode, setViewMode] = useState<ViewMode>('table');
    const [isExportingImage, setIsExportingImage] = useState<boolean>(false);
    const [copiedType, setCopiedType] = useState<'message' | 'image' | null>(null);
    const [actionFeedback, setActionFeedback] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const reportCaptureRef = useRef<HTMLDivElement | null>(null);
    const undoTimerRef = useRef<number | null>(null);

    const parsedMessage = useMemo(() => parseNotificationMessage(rawMessage), [rawMessage]);
    const actorName = currentUser?.full_name || currentUser?.employee_id || 'User';

    const showUndoBanner = useCallback((message: string, onUndo: () => void) => {
        if (undoTimerRef.current) {
            window.clearTimeout(undoTimerRef.current);
        }
        setUndoBanner({ message, onUndo });
        undoTimerRef.current = window.setTimeout(() => {
            setUndoBanner(null);
            undoTimerRef.current = null;
        }, 10000);
    }, []);

    const dismissUndoBanner = useCallback(() => {
        if (undoTimerRef.current) {
            window.clearTimeout(undoTimerRef.current);
            undoTimerRef.current = null;
        }
        setUndoBanner(null);
    }, []);

    useEffect(() => {
        return () => {
            if (undoTimerRef.current) {
                window.clearTimeout(undoTimerRef.current);
            }
        };
    }, []);

    const loadFilterConfig = useCallback(async () => {
        setSyncStatus('syncing');
        const res = await fetchTransferFilterConfig();
        setKeywords(res.keywords);
        setPresets(res.presets);
        setTrash(res.trash);
        setStorageType(res.storageType);
        setTableReady(res.tableReady);
        setLastSyncTime(res.updatedAt);
        setSyncStatus(res.storageType === 'cloud' && res.tableReady ? 'synced' : 'unsynced');
    }, []);

    useEffect(() => {
        loadFilterConfig();
    }, [loadFilterConfig]);

    const applySyncResult = useCallback(
        (res: { ok: boolean; tableReady: boolean; storageType: 'cloud' | 'local'; updatedAt: string }) => {
            setStorageType(res.storageType);
            setTableReady(res.tableReady);
            setLastSyncTime(res.updatedAt);
            setSyncStatus(res.ok ? 'synced' : 'unsynced');
        },
        []
    );

    const persistKeywords = useCallback(
        async (nextKeywords: TransferFilterKeyword[]) => {
            setKeywords(nextKeywords);
            setSyncStatus('syncing');
            const res = await saveTransferFilterConfig(nextKeywords, actorName);
            applySyncResult(res);
        },
        [actorName, applySyncResult]
    );

    const persistPresets = useCallback(
        async (nextPresets: TransferFilterPreset[]) => {
            setPresets(nextPresets);
            setSyncStatus('syncing');
            const res = await saveTransferFilterPresets(nextPresets, actorName);
            applySyncResult(res);
        },
        [actorName, applySyncResult]
    );

    const persistTrash = useCallback(
        async (nextTrash: TransferFilterTrashItem[]) => {
            const trimmed = nextTrash.slice(0, MAX_TRASH_ITEMS);
            setTrash(trimmed);
            const res = await saveTransferFilterTrash(trimmed, actorName);
            applySyncResult(res);
        },
        [actorName, applySyncResult]
    );

    const handleAddKeywords = async (rawInput: string) => {
        const parts = rawInput
            .split(/[\n,;\t]+/)
            .map((s) => s.trim())
            .filter(Boolean);
        if (parts.length === 0) return;

        const existingLower = new Set(keywords.map((k) => k.keyword.trim().toLowerCase()));
        const additions: TransferFilterKeyword[] = [];

        for (const part of parts) {
            const lower = part.toLowerCase();
            if (existingLower.has(lower)) continue;
            existingLower.add(lower);
            additions.push({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                keyword: part,
                enabled: true
            });
        }

        if (additions.length === 0) return;
        await persistKeywords([...keywords, ...additions]);
    };

    const handleToggleKeyword = async (id: string) => {
        const next = keywords.map((k) => (k.id === id ? { ...k, enabled: !k.enabled } : k));
        await persistKeywords(next);
    };

    const handleRemoveKeyword = async (id: string) => {
        const target = keywords.find((k) => k.id === id);
        if (!target) return;

        const previousKeywords = keywords;
        const nextKeywords = keywords.filter((k) => k.id !== id);
        const trashEntry: TransferFilterTrashItem = {
            id: `trash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'keyword',
            label: target.keyword,
            keywords: [target],
            deletedAt: new Date().toISOString(),
            deletedBy: actorName
        };
        const nextTrash = [trashEntry, ...trash].slice(0, MAX_TRASH_ITEMS);

        await Promise.all([persistKeywords(nextKeywords), persistTrash(nextTrash)]);

        showUndoBanner(`Đã xóa cụm từ "${target.keyword}"`, async () => {
            dismissUndoBanner();
            await Promise.all([
                persistKeywords(previousKeywords),
                persistTrash(nextTrash.filter((t) => t.id !== trashEntry.id))
            ]);
        });
    };

    const handleClearAllKeywords = async () => {
        if (keywords.length === 0) return;
        const previousKeywords = keywords;
        const trashEntry: TransferFilterTrashItem = {
            id: `trash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'batch',
            label: `Xóa tất cả (${keywords.length} cụm từ)`,
            keywords: previousKeywords,
            deletedAt: new Date().toISOString(),
            deletedBy: actorName
        };
        const nextTrash = [trashEntry, ...trash].slice(0, MAX_TRASH_ITEMS);

        await Promise.all([persistKeywords([]), persistTrash(nextTrash)]);

        showUndoBanner(`Đã xóa toàn bộ ${previousKeywords.length} cụm từ`, async () => {
            dismissUndoBanner();
            await Promise.all([
                persistKeywords(previousKeywords),
                persistTrash(nextTrash.filter((t) => t.id !== trashEntry.id))
            ]);
        });
    };

    const handleSavePreset = async (name: string) => {
        if (keywords.length === 0) return;
        const nowIso = new Date().toISOString();
        const existing = presets.find(
            (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase()
        );
        const clonedKeywords = keywords.map((k) => ({ ...k }));

        if (existing) {
            const nextPresets = presets.map((p) =>
                p.id === existing.id
                    ? { ...p, name, keywords: clonedKeywords, updatedAt: nowIso, updatedBy: actorName }
                    : p
            );
            setActivePresetId(existing.id);
            await persistPresets(nextPresets);
            showFeedback(`Đã cập nhật bộ lọc "${name}"`);
            return;
        }

        const newPreset: TransferFilterPreset = {
            id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name,
            keywords: clonedKeywords,
            updatedAt: nowIso,
            updatedBy: actorName
        };
        setActivePresetId(newPreset.id);
        await persistPresets([newPreset, ...presets]);
        showFeedback(`Đã lưu bộ lọc "${name}"`);
    };

    const handleUpdatePreset = async (presetId: string) => {
        const target = presets.find((p) => p.id === presetId);
        if (!target || keywords.length === 0) return;
        const nowIso = new Date().toISOString();
        const nextPresets = presets.map((p) =>
            p.id === presetId
                ? {
                      ...p,
                      keywords: keywords.map((k) => ({ ...k })),
                      updatedAt: nowIso,
                      updatedBy: actorName
                  }
                : p
        );
        await persistPresets(nextPresets);
        showFeedback(`Đã cập nhật bộ lọc "${target.name}"`);
    };

    const handleApplyPreset = async (preset: TransferFilterPreset) => {
        const previousKeywords = keywords;
        const previousPresetId = activePresetId;
        const nextKeywords = preset.keywords.map((k) => ({ ...k }));

        setActivePresetId(preset.id);
        await persistKeywords(nextKeywords);

        if (previousKeywords.length > 0 && previousPresetId !== preset.id) {
            showUndoBanner(`Đã áp dụng bộ lọc "${preset.name}"`, async () => {
                dismissUndoBanner();
                setActivePresetId(previousPresetId);
                await persistKeywords(previousKeywords);
            });
        }
    };

    const handleDeletePreset = async (presetId: string) => {
        const target = presets.find((p) => p.id === presetId);
        if (!target) return;

        const previousPresets = presets;
        const previousActiveId = activePresetId;
        const nextPresets = presets.filter((p) => p.id !== presetId);
        if (activePresetId === presetId) setActivePresetId(null);

        const trashEntry: TransferFilterTrashItem = {
            id: `trash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            type: 'preset',
            label: `Bộ lọc: ${target.name} (${target.keywords.length} cụm từ)`,
            preset: target,
            deletedAt: new Date().toISOString(),
            deletedBy: actorName
        };
        const nextTrash = [trashEntry, ...trash].slice(0, MAX_TRASH_ITEMS);

        await Promise.all([persistPresets(nextPresets), persistTrash(nextTrash)]);

        showUndoBanner(`Đã xóa bộ lọc "${target.name}"`, async () => {
            dismissUndoBanner();
            setActivePresetId(previousActiveId);
            await Promise.all([
                persistPresets(previousPresets),
                persistTrash(nextTrash.filter((t) => t.id !== trashEntry.id))
            ]);
        });
    };

    const handleRestoreTrashItem = async (trashId: string) => {
        const item = trash.find((t) => t.id === trashId);
        if (!item) return;

        const nextTrash = trash.filter((t) => t.id !== trashId);

        if (item.type === 'preset') {
            const exists = presets.some((p) => p.id === item.preset.id);
            const nextPresets = exists
                ? presets.map((p) => (p.id === item.preset.id ? item.preset : p))
                : [item.preset, ...presets];
            await Promise.all([persistPresets(nextPresets), persistTrash(nextTrash)]);
            showFeedback(`Đã khôi phục bộ lọc "${item.preset.name}"`);
            return;
        }

        const existingMap = new Map(
            keywords.map((k) => [k.keyword.trim().toLowerCase(), k])
        );
        const merged = [...keywords];
        for (const kw of item.keywords) {
            const key = kw.keyword.trim().toLowerCase();
            if (!existingMap.has(key)) {
                merged.push({ ...kw });
                existingMap.set(key, kw);
            }
        }
        await Promise.all([persistKeywords(merged), persistTrash(nextTrash)]);
        showFeedback(`Đã khôi phục ${item.keywords.length} cụm từ`);
    };

    const handleRemoveTrashItem = async (trashId: string) => {
        await persistTrash(trash.filter((t) => t.id !== trashId));
    };

    const handleClearTrash = async () => {
        await persistTrash([]);
    };

    const processExcelBuffer = useCallback(async (buffer: ArrayBuffer, labelName: string) => {
        const extracted = await parseTransferExcelBuffer(buffer);
        setRawRows(extracted);
        setSourceFileName(labelName);
        setFetchError(null);
        setCorsBlockedUrl(null);
    }, []);

    const handleFetchFromUrl = async () => {
        const url = parsedMessage.excelUrl;
        if (!url) {
            setFetchError('Không tìm thấy đường dẫn file Excel (.xlsx) trong tin nhắn.');
            return;
        }

        setIsLoadingFile(true);
        setFetchError(null);
        setCorsBlockedUrl(null);

        try {
            const response = await fetch(url, { mode: 'cors' });
            if (!response.ok) {
                throw new Error(`Máy chủ phản hồi lỗi HTTP ${response.status}`);
            }
            const buffer = await response.arrayBuffer();
            const fileName = url.split('/').pop()?.split('?')[0] || 'xuat-chuyen-kho.xlsx';
            await processExcelBuffer(buffer, fileName);
        } catch {
            setCorsBlockedUrl(url);
            setFetchError(
                'Trình duyệt bị chặn CORS khi tải trực tiếp từ link ngoài. Vui lòng bấm "Tải file về máy" rồi chọn/kéo thả file .xlsx vừa tải vào ô bên cạnh.'
            );
        } finally {
            setIsLoadingFile(false);
        }
    };

    const handleFileSelected = async (file: File | null) => {
        if (!file) return;
        setIsLoadingFile(true);
        setFetchError(null);
        setCorsBlockedUrl(null);

        try {
            const buffer = await file.arrayBuffer();
            await processExcelBuffer(buffer, file.name);
        } catch (err) {
            setFetchError(err instanceof Error ? err.message : 'Không thể đọc file Excel này.');
        } finally {
            setIsLoadingFile(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const groupedStores = useMemo(
        () => filterAndGroupTransferRows(rawRows, keywords),
        [rawRows, keywords]
    );

    const totalMatchedRequests = useMemo(
        () => groupedStores.reduce((sum, g) => sum + g.requestCodes.length, 0),
        [groupedStores]
    );

    const exportTextMessage = useMemo(
        () => buildTransferExportMessage(groupedStores),
        [groupedStores]
    );

    const showFeedback = (msg: string, type: 'message' | 'image' | null = null) => {
        setCopiedType(type);
        setActionFeedback(msg);
        window.setTimeout(() => {
            setCopiedType(null);
            setActionFeedback(null);
        }, 2400);
    };

    const handleCopyMessage = async () => {
        if (!exportTextMessage) return;
        try {
            await navigator.clipboard.writeText(exportTextMessage);
            showFeedback('Đã sao chép tin nhắn vào bộ nhớ tạm', 'message');
        } catch {
            setFetchError('Không thể truy cập Clipboard của trình duyệt.');
        }
    };

    const handleExportImage = async (mode: 'download' | 'copy') => {
        if (!reportCaptureRef.current || groupedStores.length === 0) return;
        setIsExportingImage(true);
        try {
            const canvas = await generateStandardReportCanvas(reportCaptureRef.current, {
                targetWidth: 880
            });
            if (!canvas) {
                throw new Error('Không thể tạo hình ảnh báo cáo.');
            }
            if (mode === 'download') {
                const fileName = buildReportImageFileName({
                    reportName: 'CV_Xuat_Chuyen_Kho',
                    storeOrCluster: 'Loc_ST'
                });
                await downloadReportCanvas(canvas, fileName);
                showFeedback('Đã tải ảnh báo cáo');
            } else {
                const copied = await copyReportCanvasToClipboard(canvas);
                if (copied) {
                    showFeedback('Đã sao chép ảnh báo cáo', 'image');
                } else {
                    const fileName = buildReportImageFileName({
                        reportName: 'CV_Xuat_Chuyen_Kho',
                        storeOrCluster: 'Loc_ST'
                    });
                    await downloadReportCanvas(canvas, fileName);
                    showFeedback('Thiết bị chưa hỗ trợ Copy ảnh, đã tải file PNG về máy');
                }
            }
        } catch (err) {
            setFetchError(err instanceof Error ? err.message : 'Lỗi xuất hình ảnh báo cáo.');
        } finally {
            setIsExportingImage(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 pb-10">
            <div className="max-w-4xl mx-auto px-2.5 sm:px-4 pt-3 space-y-3">
                {/* Tầng 1: Trạng thái đồng bộ cấu hình Cloud */}
                <div data-html2canvas-ignore="true" data-export-ignore="true">
                    <CloudDataSyncStatusBanner
                        compact
                        storageType={storageType}
                        syncStatus={syncStatus}
                        tableReady={tableReady}
                        tableName={TRANSFER_FILTER_TABLE_NAME}
                        lastSyncTime={lastSyncTime}
                        onSyncNow={loadFilterConfig}
                        sqlDdl={TRANSFER_FILTER_SQL_DDL}
                        customMessage="Cấu hình cụm từ lọc tên ST đồng bộ qua Supabase Cloud"
                    />
                </div>

                {/* Tầng 2: Tiêu đề & Điều hướng chế độ xem */}
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Truck className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                                    CV Xuất chuyển kho
                                </h1>
                                {parsedMessage.timeSlot && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                                        Khung {parsedMessage.timeSlot}
                                    </span>
                                )}
                                {parsedMessage.updatedAtText && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 tabular-nums">
                                        {parsedMessage.updatedAtText}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={() => setViewMode('table')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                viewMode === 'table'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bảng xuất ảnh</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('message')}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                viewMode === 'message'
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            <MessageSquareText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tin nhắn Copy</span>
                        </button>
                    </div>
                </div>

                {/* Tầng 3: Nhập dữ liệu & Cấu hình lọc ST */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-html2canvas-ignore="true">
                    {/* Khối 1: Dán tin nhắn / Tải file Excel */}
                    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                <Link2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                                <span>Nguồn dữ liệu (Tin nhắn / File Excel)</span>
                            </h2>
                            {rawMessage ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setLastClearedMessage(rawMessage);
                                        setRawMessage('');
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                                >
                                    Xóa tin nhắn
                                </button>
                            ) : (
                                lastClearedMessage && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setRawMessage(lastClearedMessage);
                                            setLastClearedMessage(null);
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800"
                                    >
                                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                        <span>Khôi phục tin nhắn</span>
                                    </button>
                                )
                            )}
                        </div>

                        <textarea
                            rows={3}
                            value={rawMessage}
                            onChange={(e) => setRawMessage(e.target.value)}
                            placeholder="Dán đoạn tin nhắn mẫu có chứa link .xlsx và thời gian cập nhật vào đây..."
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                disabled={!parsedMessage.excelUrl || isLoadingFile}
                                onClick={handleFetchFromUrl}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                            >
                                <RefreshCw
                                    className={`w-3.5 h-3.5 ${isLoadingFile ? 'animate-spin' : ''}`}
                                    aria-hidden="true"
                                />
                                <span>Tải dữ liệu từ Link</span>
                            </button>

                            <label
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    setIsDragging(true);
                                }}
                                onDragLeave={() => setIsDragging(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setIsDragging(false);
                                    const file = e.dataTransfer.files?.[0] || null;
                                    handleFileSelected(file);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                                    isDragging
                                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                            >
                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Chọn / Thả file .xlsx</span>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".xlsx,.xls"
                                    className="hidden"
                                    onChange={(e) => handleFileSelected(e.target.files?.[0] || null)}
                                />
                            </label>

                            {sourceFileName && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg max-w-full truncate">
                                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{sourceFileName}</span>
                                </span>
                            )}
                        </div>

                        {fetchError && (
                            <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900 space-y-1.5">
                                <div className="flex items-start gap-1.5">
                                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>{fetchError}</span>
                                </div>
                                {corsBlockedUrl && (
                                    <a
                                        href={corsBlockedUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 transition-colors"
                                    >
                                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Tải file về máy</span>
                                    </a>
                                )}
                            </div>
                        )}
                    </section>

                    {/* Khối 2: Cấu hình cụm từ lọc tên ST, bộ lọc đã lưu & khôi phục */}
                    <TransferFilterPanel
                        keywords={keywords}
                        presets={presets}
                        trash={trash}
                        activePresetId={activePresetId}
                        undoBanner={undoBanner}
                        onDismissUndo={dismissUndoBanner}
                        onAddKeywords={handleAddKeywords}
                        onToggleKeyword={handleToggleKeyword}
                        onRemoveKeyword={handleRemoveKeyword}
                        onClearAllKeywords={handleClearAllKeywords}
                        onSavePreset={handleSavePreset}
                        onUpdatePreset={handleUpdatePreset}
                        onApplyPreset={handleApplyPreset}
                        onDeletePreset={handleDeletePreset}
                        onRestoreTrashItem={handleRestoreTrashItem}
                        onRemoveTrashItem={handleRemoveTrashItem}
                        onClearTrash={handleClearTrash}
                    />
                </div>

                {/* Thanh tóm tắt & Nút hành động xuất */}
                <div
                    className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                    data-html2canvas-ignore="true"
                >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold tabular-nums">
                            ST khớp lọc: {groupedStores.length}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold tabular-nums">
                            Mã yêu cầu: {totalMatchedRequests}
                        </span>
                        {rawRows.length > 0 && (
                            <span className="text-slate-500 font-medium tabular-nums">
                                (Tổng file: {rawRows.length} dòng)
                            </span>
                        )}
                        {actionFeedback && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                {actionFeedback}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={!exportTextMessage}
                            onClick={handleCopyMessage}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                        >
                            {copiedType === 'message' ? (
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>Copy tin nhắn</span>
                        </button>

                        <button
                            type="button"
                            disabled={groupedStores.length === 0 || isExportingImage}
                            onClick={() => handleExportImage('copy')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                        >
                            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy ảnh</span>
                        </button>

                        <button
                            type="button"
                            disabled={groupedStores.length === 0 || isExportingImage}
                            onClick={() => handleExportImage('download')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tải ảnh</span>
                        </button>

                        {canExportExcel && (
                            <span className="sr-only">Excel export enabled</span>
                        )}
                    </div>
                </div>

                {/* Kết quả chính */}
                {rawRows.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                        <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
                        <p className="text-sm font-bold text-slate-700">
                            Chưa có dữ liệu xuất chuyển kho
                        </p>
                        <p className="text-xs text-slate-500 max-w-md mx-auto">
                            Dán tin nhắn có link tải file hoặc chọn trực tiếp file Excel chứa cột{' '}
                            <span className="font-semibold text-slate-700">SIÊU THỊ XUẤT CHUYỂN</span> và{' '}
                            <span className="font-semibold text-slate-700">MÃ YÊU CẦU</span>.
                        </p>
                    </div>
                ) : groupedStores.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-amber-200 p-6 text-center space-y-1.5">
                        <p className="text-sm font-bold text-amber-900">
                            Không có ST nào khớp với bộ lọc hiện tại
                        </p>
                        <p className="text-xs text-amber-700">
                            Đã đọc {rawRows.length} dòng từ file. Hãy kiểm tra lại các cụm từ khóa đang bật.
                        </p>
                    </div>
                ) : viewMode === 'table' ? (
                    /* Vùng xuất ảnh báo cáo (chuẩn dọc smartphone, không footer watermark) */
                    <div className="flex justify-center">
                        <div
                            ref={reportCaptureRef}
                            className="w-full max-w-[860px] bg-white rounded-2xl border-2 border-slate-300 overflow-hidden shadow-xs font-avo"
                        >
                            {/* Header ảnh báo cáo */}
                            <div className="bg-slate-900 text-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-sm sm:text-base font-black tracking-wide uppercase">
                                        DANH SÁCH LỆNH CHUYỂN CHƯA XUẤT
                                        {parsedMessage.timeSlot ? ` (${parsedMessage.timeSlot})` : ''}
                                    </h2>
                                    {parsedMessage.updatedAtText && (
                                        <p className="text-[11px] font-semibold text-slate-300 tabular-nums mt-0.5">
                                            Cập nhật lúc: {parsedMessage.updatedAtText}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5 text-xs font-bold tabular-nums">
                                    <span className="px-2 py-0.5 rounded bg-white/15 text-white">
                                        {groupedStores.length} ST
                                    </span>
                                    <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950">
                                        {totalMatchedRequests} mã YC
                                    </span>
                                </div>
                            </div>

                            {/* Bảng dữ liệu co gọn */}
                            <table className="w-full border-collapse text-left report-table" data-report-table="true">
                                <thead>
                                    <tr className="bg-slate-100 border-b-2 border-slate-400 text-[11px] sm:text-xs font-black text-slate-800 uppercase">
                                        <th className="px-2 py-2 text-center w-10 border-r border-slate-300">
                                            STT
                                        </th>
                                        <th className="px-2.5 py-2 border-r border-slate-300">
                                            Siêu thị xuất chuyển
                                        </th>
                                        <th className="px-2.5 py-2 text-right">
                                            Mã yêu cầu
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y-2 divide-slate-300 text-xs sm:text-sm">
                                    {groupedStores.map((group, idx) => (
                                        <tr
                                            key={group.storeName}
                                            className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}
                                        >
                                            <td className="px-2 py-2 text-center font-bold text-slate-500 tabular-nums align-top border-r border-slate-200">
                                                {idx + 1}
                                            </td>
                                            <td className="px-2.5 py-2 font-bold text-slate-900 align-top border-r border-slate-200 leading-snug">
                                                {group.storeName}
                                            </td>
                                            <td className="px-2.5 py-2 text-right align-top">
                                                <div className="flex flex-col items-end gap-1">
                                                    {group.requestCodes.map((code) => (
                                                        <span
                                                            key={code}
                                                            className="inline-block font-mono font-bold text-xs sm:text-[13px] px-2 py-0.5 rounded bg-slate-100 text-slate-900 border border-slate-300 tabular-nums"
                                                        >
                                                            {code}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : (
                    /* Chế độ xem & copy tin nhắn văn bản */
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <h2 className="text-sm font-bold text-slate-900">
                                Nội dung tin nhắn sẵn sàng gửi
                            </h2>
                            <button
                                type="button"
                                onClick={handleCopyMessage}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                            >
                                {copiedType === 'message' ? (
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>Copy toàn bộ</span>
                            </button>
                        </div>

                        <pre className="w-full rounded-xl bg-slate-900 text-slate-100 p-3.5 text-xs sm:text-sm font-mono whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                            {exportTextMessage}
                        </pre>
                    </div>
                )}
            </div>
        </div>
    );
}
