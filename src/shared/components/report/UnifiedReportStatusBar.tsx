import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Cloud,
    HardDrive,
    RefreshCw,
    CheckCircle2,
    AlertTriangle,
    Clock,
    User,
    ArrowUpRight,
    Sparkles,
    Code,
    Copy,
    Check,
    X,
    Database
} from 'lucide-react';
import { formatDate, getYesterdayDateString, normalizeToDateString } from '../../../core/lib/formatters';
import { useAuth } from '../../contexts/AuthContext';

export interface UnifiedReportStatusBarProps {
    /** Ngày của dữ liệu báo cáo (YYYY-MM-DD hoặc DD-MM-YYYY) */
    latestDataDate?: string | null;
    /** Ngày dự kiến chốt ca (YYYY-MM-DD hoặc DD-MM-YYYY), mặc định ngày hôm qua */
    expectedDate?: string;
    /** Tiêu đề phiên dữ liệu (nếu có, ví dụ: 'Phiên chốt ngày 23/11/2026') */
    sessionTitle?: string | null;
    /** Thời điểm cập nhật dữ liệu gần nhất */
    lastUpdatedAt?: string | Date | null;
    /** Người thực hiện cập nhật */
    lastUpdatedBy?: string | null;
    /** Tên ST hoặc Cụm ST áp dụng */
    storeName?: string;
    /** Đường dẫn điều hướng để cập nhật số liệu */
    actionUrl?: string;
    /** Nhãn nút điều hướng cập nhật */
    actionLabel?: string;
    /** Xử lý click nút hành động (nếu không dùng điều hướng url) */
    onActionClick?: () => void;
    /** Cho phép người dùng thấy nút cập nhật (chỉ hiện cho QL/Admin/Trưởng ca) */
    canUpdate?: boolean;
    /** Luôn hiển thị nút action kể cả khi phiên mới nhất */
    alwaysShowAction?: boolean;
    /** Nhãn hiển thị trạng thái tùy biến (ví dụ Phiên Realtime) */
    customStatusLabel?: React.ReactNode;
    /** Cụm nút tác vụ bổ sung bên phải */
    extraActions?: React.ReactNode;

    /** Nguồn dữ liệu: 'cloud' | 'local' | 'hybrid' */
    storageType?: 'cloud' | 'local' | 'hybrid';
    /** Trạng thái đồng bộ: 'synced' | 'unsynced' | 'syncing' | 'error' */
    syncStatus?: 'synced' | 'unsynced' | 'syncing' | 'error';
    /** Trạng thái sẵn sàng của bảng trên Supabase Cloud */
    tableReady?: boolean;
    /** Tên bảng Supabase liên quan (nếu có) */
    tableName?: string;
    /** Số lượng bản ghi local đang chờ đồng bộ */
    unsyncedCount?: number;
    /** Hàm xử lý đồng bộ lên Cloud */
    onSyncNow?: () => Promise<void> | void;
    /** Câu lệnh SQL DDL để tạo bảng dành riêng cho Admin */
    sqlDdl?: string;
    /** Tùy biến class */
    className?: string;
}

export default function UnifiedReportStatusBar({
    latestDataDate,
    expectedDate = getYesterdayDateString(),
    sessionTitle,
    lastUpdatedAt,
    lastUpdatedBy,
    storeName,
    actionUrl,
    actionLabel = 'Cập nhật số liệu',
    onActionClick,
    canUpdate = false,
    alwaysShowAction = false,
    customStatusLabel,
    extraActions,
    storageType = 'cloud',
    syncStatus = 'synced',
    tableReady = true,
    tableName,
    unsyncedCount = 0,
    onSyncNow,
    sqlDdl,
    className = ''
}: UnifiedReportStatusBarProps) {
    const navigate = useNavigate();
    const { isAdmin } = useAuth();
    const [isSyncing, setIsSyncing] = useState<boolean>(false);
    const [showSqlModal, setShowSqlModal] = useState<boolean>(false);
    const [sqlCopied, setSqlCopied] = useState<boolean>(false);

    // Chuẩn hóa định dạng ngày
    const normLatest = useMemo(() => normalizeToDateString(latestDataDate), [latestDataDate]);
    const normExpected = useMemo(() => normalizeToDateString(expectedDate) || getYesterdayDateString(), [expectedDate]);

    // Phân tích trạng thái phiên
    const hasData = Boolean(normLatest || latestDataDate);
    const isUpToDate = Boolean(hasData && normLatest && normExpected && normLatest >= normExpected);

    // Định dạng thời gian cập nhật
    const formattedUpdatedAt = useMemo(() => {
        if (!lastUpdatedAt) return null;
        try {
            const d = new Date(lastUpdatedAt);
            if (isNaN(d.getTime())) return null;
            const timeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            return `${timeStr} - ${formatDate(d)}`;
        } catch {
            return null;
        }
    }, [lastUpdatedAt]);

    const handleSyncClick = async () => {
        if (!onSyncNow || isSyncing) return;
        setIsSyncing(true);
        try {
            await onSyncNow();
        } finally {
            setIsSyncing(false);
        }
    };

    const handleCopySql = () => {
        if (!sqlDdl) return;
        navigator.clipboard.writeText(sqlDdl);
        setSqlCopied(true);
        setTimeout(() => setSqlCopied(false), 2000);
    };

    const isCloud = storageType === 'cloud';
    const hasUnsynced = unsyncedCount > 0 || syncStatus === 'unsynced';

    return (
        <aside
            aria-label="Trạng thái dữ liệu và phiên làm việc"
            data-unified-status-bar="true"
            data-html2canvas-ignore="true"
            data-export-ignore="true"
            className={`rounded-xl border border-slate-200/90 bg-slate-100/80 text-slate-700 shadow-2xs px-2.5 sm:px-3 py-1.5 transition-all text-[11px] leading-tight select-none ${className}`}
        >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
                {/* VÙNG THÔNG TIN PHIÊN & ĐỘ MỚI (BÊN TRÁI) */}
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    {/* Status Dot */}
                    <span
                        className={`inline-block w-2 h-2 rounded-full shrink-0 ${isUpToDate
                            ? 'bg-emerald-500 shadow-xs shadow-emerald-200'
                            : hasData
                                ? 'bg-amber-500 shadow-xs shadow-amber-200'
                                : 'bg-rose-500 shadow-xs shadow-rose-200'
                            }`}
                        aria-hidden="true"
                    />

                    {/* Tiêu đề trạng thái phiên & Ngày chốt */}
                    <span className="font-bold text-slate-900">
                        {customStatusLabel ? (
                            customStatusLabel
                        ) : isUpToDate ? (
                            <>Chốt ngày <strong className="font-mono text-emerald-950 font-black">{formatDate(normLatest || latestDataDate!)}</strong></>
                        ) : hasData ? (
                            <>Chốt ngày <strong className="font-mono text-amber-950 font-black">{formatDate(normLatest || latestDataDate!)}</strong> <span className="text-amber-800 font-semibold">(Cần chốt ca {formatDate(normExpected || expectedDate)})</span></>
                        ) : (
                            <span className="text-rose-700 font-bold">Chưa có dữ liệu phiên (Cần chốt ngày {formatDate(normExpected || expectedDate)})</span>
                        )}
                    </span>

                    {/* Mốc thời gian cập nhật */}
                    {formattedUpdatedAt && (
                        <span className="hidden md:inline-flex items-center gap-1 text-slate-600 font-medium">
                            • <Clock className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                            <span>{formattedUpdatedAt}</span>
                        </span>
                    )}

                    {/* Người cập nhật */}
                    {lastUpdatedBy && (
                        <span className="hidden lg:inline-flex items-center gap-1 text-slate-600 font-medium">
                            • <User className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
                            <span className="max-w-[140px] truncate font-bold text-slate-800">{lastUpdatedBy}</span>
                        </span>
                    )}

                    {/* Tên ST đang lọc */}
                    {storeName && storeName !== 'all' && (
                        <span className="text-slate-600 font-normal">
                            • ST: <strong className="text-slate-800 font-bold">{storeName}</strong>
                        </span>
                    )}
                </div>

                {/* VÙNG TRẠNG THÁI CLOUD & NÚT TÁC VỤ (BÊN PHẢI) */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0 flex-wrap">
                    {/* Badge Trạng Thái Cloud */}
                    {hasUnsynced ? (
                        <button
                            type="button"
                            onClick={handleSyncClick}
                            disabled={isSyncing}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 font-bold text-[10px] text-amber-900 transition cursor-pointer"
                            title="Bấm để đồng bộ dữ liệu lên Cloud"
                        >
                            <RefreshCw className={`w-2.5 h-2.5 text-amber-700 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                            <span>Chưa sync {unsyncedCount > 0 ? `(${unsyncedCount})` : ''}</span>
                        </button>
                    ) : (
                        <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/90 border border-slate-200/90 font-mono text-[10px] text-slate-600 font-medium shadow-2xs"
                            title={isCloud ? `Dữ liệu Supabase Cloud (${tableName || 'Đã đồng bộ'})` : 'Bộ nhớ đệm Local'}
                        >
                            {isCloud ? (
                                <Cloud className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
                            ) : (
                                <HardDrive className="w-3 h-3 text-amber-600 shrink-0" aria-hidden="true" />
                            )}
                            <span>{isCloud ? 'Cloud' : 'Local'}</span>
                        </span>
                    )}

                    {/* Cảnh báo chưa tạo bảng Cloud */}
                    {!tableReady && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-100 border border-rose-300 text-rose-800 font-bold text-[10px]">
                            <AlertTriangle className="w-2.5 h-2.5 text-rose-600" aria-hidden="true" />
                            <span>Chưa tạo bảng</span>
                        </span>
                    )}

                    {/* Nút xem SQL DDL - CHỈ HIỂN THỊ VỚI ADMIN THEO QUY CHUẨN 12 */}
                    {isAdmin && sqlDdl && (
                        <button
                            type="button"
                            onClick={() => setShowSqlModal(true)}
                            className="p-1 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-200/70 transition cursor-pointer"
                            title="Quản trị viên: Xem/Sao chép mã lệnh SQL Supabase DDL"
                            aria-label="Xem mã SQL Supabase"
                        >
                            <Code className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                    )}

                    {/* Nút Cập Nhật Số Liệu Nhanh */}
                    {canUpdate && (actionUrl || onActionClick) && (alwaysShowAction || !isUpToDate) && (
                        <button
                            type="button"
                            onClick={() => {
                                if (onActionClick) onActionClick();
                                else if (actionUrl) navigate(actionUrl);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white font-bold text-[10.5px] transition shadow-2xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                            title={actionLabel}
                        >
                            <Sparkles className="w-2.5 h-2.5 text-amber-300" aria-hidden="true" />
                            <span>{actionLabel}</span>
                            {actionUrl && <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />}
                        </button>
                    )}

                    {/* Các nút tác vụ bổ sung */}
                    {extraActions}
                </div>
            </div>

            {/* MODAL MÃ SQL SUPABASE DÀNH RIÊNG CHO ADMIN (RULE 12) */}
            {showSqlModal && isAdmin && sqlDdl && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs animate-in fade-in"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="sql-modal-title"
                >
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-4 sm:p-5 space-y-3 font-sans">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <Database className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                <h3 id="sql-modal-title" className="text-sm font-black text-slate-900">
                                    Mã Lệnh SQL Supabase DDL {tableName ? `(${tableName})` : ''}
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSqlModal(false)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                                aria-label="Đóng modal SQL"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-600">
                            Sao chép câu lệnh dưới đây và dán chạy 1 lần trong <strong>Supabase SQL Editor</strong> để khởi tạo cấu trúc bảng và chính sách bảo mật RLS:
                        </p>
                        <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] max-h-56 overflow-y-auto leading-relaxed whitespace-pre-wrap select-all">
                            {sqlDdl}
                        </pre>
                        <div className="flex items-center justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowSqlModal(false)}
                                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                            >
                                Đóng
                            </button>
                            <button
                                type="button"
                                onClick={handleCopySql}
                                className="px-3.5 py-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                            >
                                {sqlCopied ? (
                                    <>
                                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                                        <span>Đã sao chép!</span>
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Sao chép mã SQL</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </aside>
    );
}
