import React, { useState, useEffect, useRef, useCallback } from 'react';
import QRCode from 'qrcode';
import {
    QrCode,
    Play,
    Pause,
    SkipBack,
    SkipForward,
    RotateCcw,
    Copy,
    Check,
    Download,
    Sparkles,
    Trash2,
    Clock,
    FileText,
    ShieldCheck,
    HelpCircle,
    SlidersHorizontal,
    ExternalLink
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';

const LOCAL_STORAGE_DRAFT_KEY = 'SALESHUB_QR_GENERATOR_DRAFT_V1';

interface StoredDraft {
    text: string;
    interval: number;
}

export default function QrGeneratorPage() {
    const { currentUser } = useAuth();
    const effectiveRole = currentUser.role || 'NHAN_VIEN';

    // State dữ liệu nhập
    const [rawInput, setRawInput] = useState<string>('');
    const [intervalSeconds, setIntervalSeconds] = useState<number>(3);
    const [dataLines, setDataLines] = useState<string[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(0);

    // State trình chiếu tự động
    const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
    const [timeLeft, setTimeLeft] = useState<number>(3);
    const [isCompleted, setIsCompleted] = useState<boolean>(false);

    // State QR & Tiện ích
    const [qrDataUrl, setQrDataUrl] = useState<string>('');
    const [isGenerating, setIsGenerating] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const completedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const qrContainerRef = useRef<HTMLDivElement>(null);

    const showToast = (msg: string) => {
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        setToastMessage(msg);
        toastTimerRef.current = setTimeout(() => setToastMessage(null), 2500);
    };

    // Khôi phục bản nháp từ LocalStorage nếu có
    useEffect(() => {
        try {
            const rawDraft = localStorage.getItem(LOCAL_STORAGE_DRAFT_KEY);
            if (rawDraft) {
                const parsed: StoredDraft = JSON.parse(rawDraft);
                if (parsed.text) setRawInput(parsed.text);
                if (parsed.interval && parsed.interval >= 1) setIntervalSeconds(parsed.interval);

                const lines = parsed.text.split('\n').map((l) => l.trim()).filter(Boolean);
                if (lines.length > 0) {
                    setDataLines(lines);
                    setCurrentIndex(0);
                }
            }
        } catch {
            // Không chặn ứng dụng nếu LocalStorage bị khóa
        }
    }, []);

    // Tự động lưu bản nháp khi dữ liệu đổi
    useEffect(() => {
        try {
            const draft: StoredDraft = { text: rawInput, interval: intervalSeconds };
            localStorage.setItem(LOCAL_STORAGE_DRAFT_KEY, JSON.stringify(draft));
        } catch {
            // bỏ qua
        }
    }, [rawInput, intervalSeconds]);

    // Tạo QR code khi currentIndex hoặc dataLines đổi
    useEffect(() => {
        if (dataLines.length === 0 || currentIndex >= dataLines.length) {
            setQrDataUrl('');
            return;
        }

        const text = dataLines[currentIndex];
        setIsGenerating(true);

        QRCode.toDataURL(text, {
            width: 260,
            margin: 2,
            errorCorrectionLevel: 'M',
            color: {
                dark: '#0f172a',
                light: '#ffffff'
            }
        })
            .then((url) => {
                setQrDataUrl(url);
                setIsGenerating(false);
            })
            .catch(() => {
                setQrDataUrl('');
                setIsGenerating(false);
            });
    }, [dataLines, currentIndex]);

    // Xử lý đếm ngược và tự động chuyển mã (Auto-Slideshow)
    useEffect(() => {
        if (!isAutoPlaying || dataLines.length === 0) return;

        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    // Chuyển mã tiếp theo
                    setCurrentIndex((curr) => {
                        if (curr < dataLines.length - 1) {
                            return curr + 1;
                        } else {
                            // Đã chạm mã cuối cùng -> Dừng autoplay & hiện thông báo
                            setIsAutoPlaying(false);
                            setIsCompleted(true);
                            if (completedTimerRef.current) clearTimeout(completedTimerRef.current);
                            completedTimerRef.current = setTimeout(() => setIsCompleted(false), 4000);
                            return curr;
                        }
                    });
                    return intervalSeconds;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [isAutoPlaying, dataLines.length, intervalSeconds]);

    // Xử lý dữ liệu từ textarea
    const handleProcessData = () => {
        const lines = rawInput
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);

        if (lines.length === 0) {
            showToast('⚠️ Vui lòng nhập dữ liệu trước khi xử lý!');
            return;
        }

        setIsAutoPlaying(false);
        setIsCompleted(false);
        setDataLines(lines);
        setCurrentIndex(0);
        setTimeLeft(intervalSeconds);
        showToast(`Đã nạp thành công ${lines.length} mã QR!`);
    };

    // Điều hướng thủ công (Trước / Sau)
    const handleNavigate = useCallback((step: number) => {
        if (dataLines.length === 0) return;
        setCurrentIndex((prev) => {
            const nextIdx = prev + step;
            if (nextIdx >= 0 && nextIdx < dataLines.length) {
                setTimeLeft(intervalSeconds);
                return nextIdx;
            }
            return prev;
        });
    }, [dataLines.length, intervalSeconds]);

    // Bật/tắt chế độ tự động
    const handleToggleAutoPlay = useCallback(() => {
        if (dataLines.length === 0) {
            showToast('⚠️ Vui lòng nhấn "Xử lý dữ liệu" trước!');
            return;
        }

        if (isAutoPlaying) {
            setIsAutoPlaying(false);
        } else {
            setIsCompleted(false);
            // Nếu đang ở cuối danh sách, quay lại đầu
            if (currentIndex >= dataLines.length - 1) {
                setCurrentIndex(0);
            }
            setTimeLeft(intervalSeconds);
            setIsAutoPlaying(true);
        }
    }, [dataLines.length, isAutoPlaying, currentIndex, intervalSeconds]);

    // Sao chép văn bản hiện tại
    const handleCopyText = async () => {
        const currentText = dataLines[currentIndex];
        if (!currentText) return;
        try {
            await navigator.clipboard.writeText(currentText);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
            showToast('Đã sao chép nội dung mã vào bộ nhớ tạm!');
        } catch {
            showToast('⚠️ Không thể sao chép tự động.');
        }
    };

    // Tải ảnh QR Code về máy
    const handleDownloadQr = () => {
        if (!qrDataUrl) return;
        const link = document.createElement('a');
        link.href = qrDataUrl;
        const safeSnippet = (dataLines[currentIndex] || 'code')
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 20);
        link.download = `QR_${currentIndex + 1}_${safeSnippet}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Đã tải ảnh mã #${currentIndex + 1}!`);
    };

    // Xóa trắng dữ liệu
    const handleClearData = () => {
        if (!window.confirm('Xác nhận xóa trắng toàn bộ dữ liệu đang nhập?')) return;
        setRawInput('');
        setDataLines([]);
        setCurrentIndex(0);
        setIsAutoPlaying(false);
        setIsCompleted(false);
        setQrDataUrl('');
        showToast('Đã xóa dữ liệu.');
    };

    // Lắng nghe phím tắt bàn phím
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            // Bỏ qua khi đang gõ trong textarea hoặc input
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
                return;
            }

            if (e.code === 'Space') {
                e.preventDefault();
                handleToggleAutoPlay();
            } else if (e.code === 'ArrowLeft') {
                e.preventDefault();
                handleNavigate(-1);
            } else if (e.code === 'ArrowRight') {
                e.preventDefault();
                handleNavigate(1);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleToggleAutoPlay, handleNavigate]);

    const totalLines = dataLines.length;
    const currentLineNumber = totalLines > 0 ? currentIndex + 1 : 0;
    const progressPercent = totalLines > 0 ? Math.round((currentLineNumber / totalLines) * 100) : 0;
    const currentText = dataLines[currentIndex] || '';

    return (
        <div className="max-w-5xl mx-auto space-y-3 font-sans text-slate-800 pb-6">
            {/* Header đầu trang */}
            <div className="bg-white rounded-3xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                        <QrCode className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                Tạo QRcode - Tự Động
                            </h1>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                ⚡ Hỗ trợ CVST
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                                <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                                Quyền: {effectiveRole}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-600">
                            Tạo mã QR Code theo danh sách, trình chiếu tự động &amp; tải ảnh quét mã tốc độ cao
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap text-xs">
                    <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-xl">
                        Tổng: <strong className="text-blue-700 tabular-nums">{totalLines}</strong> mã
                    </span>
                </div>
            </div>

            {/* Bố cục 2 cột trên Desktop, 1 cột trên Mobile */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                {/* CỘT TRÁI: KHUNG NHẬP LIỆU & CẤU HÌNH (lg:col-span-5) */}
                <div className="lg:col-span-5 space-y-3">
                    <div className="bg-white rounded-3xl border border-slate-200 p-3.5 sm:p-4 shadow-sm space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="qr-input-data" className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                <FileText className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <span>Dữ liệu đầu vào:</span>
                            </label>
                            {rawInput && (
                                <button
                                    type="button"
                                    onClick={handleClearData}
                                    className="text-[11px] font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 transition cursor-pointer"
                                    title="Xóa trắng toàn bộ dữ liệu"
                                >
                                    <Trash2 className="w-3 h-3" />
                                    <span>Xóa trắng</span>
                                </button>
                            )}
                        </div>

                        <textarea
                            id="qr-input-data"
                            rows={8}
                            value={rawInput}
                            onChange={(e) => setRawInput(e.target.value)}
                            placeholder="Nhập hoặc dán dữ liệu vào đây (mỗi dòng là 1 mã QR)..."
                            className="w-full p-3 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white resize-y leading-relaxed"
                        />

                        {/* Nút Xử Lý Dữ Liệu */}
                        <button
                            type="button"
                            onClick={handleProcessData}
                            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 shadow-sm transition active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Xử lý &amp; Nạp danh sách QR</span>
                        </button>

                        {/* Cài đặt thời gian tự động */}
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <label htmlFor="auto-interval-input" className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                                    <span>Thời gian tự động mỗi mã:</span>
                                </label>
                                <div className="flex items-center gap-1.5">
                                    <input
                                        id="auto-interval-input"
                                        type="number"
                                        min={1}
                                        max={60}
                                        value={intervalSeconds}
                                        onChange={(e) => {
                                            const v = parseInt(e.target.value, 10);
                                            if (!isNaN(v) && v >= 1) {
                                                setIntervalSeconds(Math.min(60, v));
                                                setTimeLeft(Math.min(60, v));
                                            }
                                        }}
                                        className="w-14 h-8 px-2 bg-white border border-slate-300 rounded-xl text-center text-xs font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                    <span className="text-xs font-bold text-slate-600">giây</span>
                                </div>
                            </div>

                            <p className="text-[10.5px] text-slate-500 leading-normal">
                                Hệ thống tự động chuyển sang mã QR kế tiếp sau mỗi khoảng thời gian cài đặt.
                            </p>
                        </div>
                    </div>

                    {/* Mẹo sử dụng & Phím tắt */}
                    <div className="bg-blue-50/70 border border-blue-200/80 rounded-3xl p-3.5 text-xs text-blue-900 space-y-1.5">
                        <div className="font-bold flex items-center gap-1.5">
                            <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                            <span>Phím tắt tiện lợi (Desktop):</span>
                        </div>
                        <ul className="text-[11px] text-blue-800 space-y-1 list-disc list-inside">
                            <li><kbd className="px-1.5 py-0.5 bg-white border border-blue-200 rounded font-mono text-[10px] font-bold">Space</kbd>: Bắt đầu / Tạm dừng trình chiếu</li>
                            <li><kbd className="px-1.5 py-0.5 bg-white border border-blue-200 rounded font-mono text-[10px] font-bold">◀</kbd> / <kbd className="px-1.5 py-0.5 bg-white border border-blue-200 rounded font-mono text-[10px] font-bold">▶</kbd>: Chuyển mã trước / sau</li>
                        </ul>
                    </div>
                </div>

                {/* CỘT PHẢI: KHUNG TRÌNH CHIẾU QR CODE TRỌNG TÂM (lg:col-span-7) */}
                <div className="lg:col-span-7 space-y-3">
                    <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-6 shadow-sm flex flex-col items-center text-center space-y-4">
                        {/* Thanh trạng thái: Đếm ngược & Hoàn tất */}
                        <div className="h-10 flex items-center justify-center">
                            {isCompleted ? (
                                <div className="px-4 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-1.5 animate-bounce">
                                    <span>🎉 Đã hoàn tất danh sách mã QR!</span>
                                </div>
                            ) : isAutoPlaying ? (
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-500">Tự động sau:</span>
                                    <span className="text-3xl font-black text-amber-500 tabular-nums animate-pulse">
                                        {timeLeft}s
                                    </span>
                                </div>
                            ) : (
                                <span className="text-xs font-bold text-slate-500">
                                    {totalLines > 0 ? 'Đang tạm dừng • Bấm "Bắt đầu" để tự động chạy' : 'Chưa có dữ liệu QR'}
                                </span>
                            )}
                        </div>

                        {/* Khung hiển thị QR Code */}
                        <div
                            ref={qrContainerRef}
                            className="w-56 h-56 sm:w-64 sm:h-64 bg-white p-3 rounded-3xl border-2 border-slate-200 shadow-md flex items-center justify-center relative transition"
                        >
                            {isGenerating ? (
                                <div className="flex flex-col items-center gap-2 text-xs font-bold text-slate-500">
                                    <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                    <span>Đang tạo mã...</span>
                                </div>
                            ) : qrDataUrl ? (
                                <img
                                    src={qrDataUrl}
                                    alt={`QR Code ${currentLineNumber}`}
                                    className="w-full h-full object-contain rounded-xl select-none"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-2 text-slate-400 p-4">
                                    <QrCode className="w-16 h-16 stroke-1" aria-hidden="true" />
                                    <span className="text-xs font-bold">Chưa có mã QR</span>
                                    <span className="text-[10.5px] text-slate-400">Nhập dữ liệu và nhấn Xử lý</span>
                                </div>
                            )}
                        </div>

                        {/* Văn bản của mã hiện tại (qrData) */}
                        <div className="w-full max-w-md space-y-1">
                            <div className="flex items-center justify-between px-1">
                                <span className="text-[10.5px] font-bold text-slate-500">Nội dung mã hiện tại:</span>
                                <span className="text-[10px] font-bold text-blue-600">
                                    {currentText.length} ký tự
                                </span>
                            </div>
                            <div className="relative">
                                <div className="w-full p-2.5 pr-20 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-mono font-bold text-slate-800 break-all text-left max-h-24 overflow-y-auto">
                                    {currentText || '(Chưa có nội dung)'}
                                </div>
                                {currentText && (
                                    <button
                                        type="button"
                                        onClick={handleCopyText}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                                        title="Sao chép nội dung"
                                    >
                                        {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                                        <span>{copied ? 'Đã chép' : 'Copy'}</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Tiến độ và chỉ số dòng */}
                        <div className="w-full max-w-md space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-600 px-1">
                                <span>Tiến độ trình chiếu:</span>
                                <span className="tabular-nums">
                                    Dòng <strong className="text-blue-700 text-sm">{currentLineNumber}</strong> / {totalLines} ({progressPercent}%)
                                </span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                <div
                                    className="h-full bg-blue-600 transition-all duration-300 rounded-full"
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                        </div>

                        {/* Cụm nút điều khiển chính (Cực kỳ thân thiện Mobile-First) */}
                        <div className="w-full max-w-md grid grid-cols-3 gap-2 pt-2">
                            <button
                                type="button"
                                disabled={totalLines <= 1 || currentIndex === 0}
                                onClick={() => handleNavigate(-1)}
                                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer active:scale-95"
                            >
                                <SkipBack className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Trước</span>
                            </button>

                            <button
                                type="button"
                                disabled={totalLines === 0}
                                onClick={handleToggleAutoPlay}
                                className={`py-2.5 px-4 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                                    isAutoPlaying
                                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                            >
                                {isAutoPlaying ? (
                                    <>
                                        <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span>Dừng</span>
                                    </>
                                ) : (
                                    <>
                                        <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                                        <span>Bắt đầu</span>
                                    </>
                                )}
                            </button>

                            <button
                                type="button"
                                disabled={totalLines <= 1 || currentIndex >= totalLines - 1}
                                onClick={() => handleNavigate(1)}
                                className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-40 disabled:cursor-not-allowed rounded-2xl text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer active:scale-95"
                            >
                                <span>Sau</span>
                                <SkipForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            </button>
                        </div>

                        {/* Tiện ích Tải ảnh PNG & Làm lại */}
                        <div className="w-full max-w-md flex items-center justify-center gap-2 pt-1 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={!qrDataUrl}
                                onClick={handleDownloadQr}
                                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Tải ảnh QR (PNG)</span>
                            </button>

                            <button
                                type="button"
                                disabled={totalLines === 0}
                                onClick={() => {
                                    setCurrentIndex(0);
                                    setTimeLeft(intervalSeconds);
                                    setIsCompleted(false);
                                    showToast('Đã quay về mã đầu tiên!');
                                }}
                                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-40"
                                title="Quay về mã đầu tiên"
                            >
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Về đầu (Mã #1)</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Thông báo Toast */}
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed top-16 right-3 sm:right-5 z-50 px-3.5 py-2.5 rounded-2xl text-xs font-bold shadow-xl border bg-slate-900 text-white border-slate-800 flex items-center gap-2"
                >
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{toastMessage}</span>
                </div>
            )}
        </div>
    );
}
