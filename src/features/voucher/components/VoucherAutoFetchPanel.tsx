import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Loader2, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';

const APPS_SCRIPT_URL =
    'https://script.google.com/macros/s/AKfycbx7K15y85oWcG0wCz7Sndp8io3oeQ-JrXiZ1CN51fILl1R5cyHxbysjaw-q5YFT9WHS/exec';
const LS_MAPPING_KEY = 'saleshub_pmh_autofetch_mapping_v1';
const LS_PREFS_KEY = 'saleshub_pmh_autofetch_prefs_v1';

interface CatalogOption {
    value: string;
    label: string;
}

interface CatalogData {
    categories: CatalogOption[];
    byCategory: Record<string, CatalogOption[]>;
    updatedAt?: number;
}

interface Props {
    mappingKey: string;
    onAutoSubmitRequested?: () => void;
    onCodesStatus?: (msg: string, isError?: boolean) => void;
}

export default function VoucherAutoFetchPanel({ mappingKey, onCodesStatus }: Props) {
    const [isUserscriptReady, setIsUserscriptReady] = useState<boolean>(() =>
        Boolean(
            typeof window !== 'undefined' &&
                ((window as any).__SALESHUB_PMH_USERSCRIPT__ ||
                    document.documentElement.getAttribute('data-saleshub-pmh-userscript'))
        )
    );
    const [catalog, setCatalog] = useState<CatalogData | null>(null);
    const [category, setCategory] = useState<string>('');
    const [pmhName, setPmhName] = useState<string>('');
    const [storeCode, setStoreCode] = useState<string>(() => {
        try {
            const raw = localStorage.getItem(LS_PREFS_KEY);
            return raw ? String(JSON.parse(raw).storeCode || '111') : '111';
        } catch {
            return '111';
        }
    });
    const [quantity, setQuantity] = useState<number>(() => {
        try {
            const raw = localStorage.getItem(LS_PREFS_KEY);
            return raw ? Math.max(1, Math.min(50, Number(JSON.parse(raw).quantity) || 5)) : 5;
        } catch {
            return 5;
        }
    });
    const [autoSubmit, setAutoSubmit] = useState<boolean>(() => {
        try {
            const raw = localStorage.getItem(LS_PREFS_KEY);
            return raw ? Boolean(JSON.parse(raw).autoSubmit) : false;
        } catch {
            return false;
        }
    });
    const [isWaiting, setIsWaiting] = useState<boolean>(false);
    const [statusMsg, setStatusMsg] = useState<string>('');
    const [statusType, setStatusType] = useState<'info' | 'success' | 'error'>('info');

    // Nạp ánh xạ đã nhớ theo loại PMH trên SalesHub
    useEffect(() => {
        if (!mappingKey) return;
        try {
            const raw = localStorage.getItem(LS_MAPPING_KEY);
            const map = raw ? JSON.parse(raw) : {};
            const saved = map[mappingKey];
            if (saved) {
                setCategory(saved.category || '');
                setPmhName(saved.pmhName || '');
            }
        } catch {
            // Bỏ qua lỗi đọc cache
        }
    }, [mappingKey]);

    // Lắng nghe Userscript sẵn sàng, cập nhật danh mục & kết quả trả về
    useEffect(() => {
        const handleReady = (e: Event) => {
            const detail = (e as CustomEvent<{ catalog?: CatalogData }>).detail;
            setIsUserscriptReady(true);
            if (detail?.catalog) {
                setCatalog(detail.catalog);
            }
        };

        const handleCatalog = (e: Event) => {
            const detail = (e as CustomEvent<{ catalog?: CatalogData }>).detail;
            if (detail?.catalog) {
                setCatalog(detail.catalog);
            }
        };

        const handleCodes = (e: Event) => {
            const detail = (e as CustomEvent<{ codes?: string[]; errors?: string[] }>).detail;
            setIsWaiting(false);
            const count = Array.isArray(detail?.codes) ? detail.codes.length : 0;
            if (count > 0) {
                setStatusType('success');
                setStatusMsg(`Đã tự động nhận ${count} mã từ Kho Tổng PMH!`);
                onCodesStatus?.(`Đã tự động nhận ${count} mã từ Kho Tổng PMH!`, false);
            } else if (detail?.errors?.length) {
                setStatusType('error');
                setStatusMsg(detail.errors.join('; '));
                onCodesStatus?.(detail.errors.join('; '), true);
            }
        };

        window.addEventListener('saleshub:pmh-userscript-ready', handleReady);
        window.addEventListener('saleshub:pmh-catalog-updated', handleCatalog);
        window.addEventListener('saleshub:pmh-codes-received', handleCodes);
        window.dispatchEvent(new CustomEvent('saleshub:pmh-ping-userscript'));

        return () => {
            window.removeEventListener('saleshub:pmh-userscript-ready', handleReady);
            window.removeEventListener('saleshub:pmh-catalog-updated', handleCatalog);
            window.removeEventListener('saleshub:pmh-codes-received', handleCodes);
        };
    }, [onCodesStatus]);

    const pmhOptions = useMemo(() => {
        if (!catalog || !category) return [];
        return catalog.byCategory?.[category] || [];
    }, [catalog, category]);

    const savePrefsAndMapping = () => {
        try {
            localStorage.setItem(
                LS_PREFS_KEY,
                JSON.stringify({ storeCode: storeCode.trim(), quantity, autoSubmit })
            );
            if (mappingKey && (category.trim() || pmhName.trim())) {
                const raw = localStorage.getItem(LS_MAPPING_KEY);
                const map = raw ? JSON.parse(raw) : {};
                map[mappingKey] = { category: category.trim(), pmhName: pmhName.trim() };
                localStorage.setItem(LS_MAPPING_KEY, JSON.stringify(map));
            }
        } catch {
            // Bỏ qua lỗi quota
        }
    };

    const handleStartAutoFetch = () => {
        const cleanCat = category.trim();
        const cleanPmh = pmhName.trim();
        const cleanStore = storeCode.trim();
        const qty = Math.max(1, Math.min(50, Number(quantity) || 1));

        if (!cleanCat || !cleanPmh) {
            setStatusType('error');
            setStatusMsg('Vui lòng chọn hoặc nhập đủ Nhóm Ngành Hàng và Tên PMH ở Kho Tổng.');
            return;
        }
        if (!cleanStore) {
            setStatusType('error');
            setStatusMsg('Vui lòng nhập Mã ST Đã Dùng (VD: 111).');
            return;
        }

        savePrefsAndMapping();
        const requestId = `pmh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        setIsWaiting(true);
        setStatusType('info');
        setStatusMsg(`Đang chuyển sang Kho Tổng để tự lấy ${qty} mã "${cleanPmh}"... (giữ tab SalesHub này mở)`);

        window.dispatchEvent(
            new CustomEvent('saleshub:pmh-start-job', {
                detail: {
                    requestId,
                    category: cleanCat,
                    pmhName: cleanPmh,
                    storeCode: cleanStore,
                    quantity: qty,
                    autoSubmit
                }
            })
        );

        // Mở đồng bộ trong onClick để tránh trình duyệt mobile chặn popup
        window.open(APPS_SCRIPT_URL, 'saleshub_pmh_kho_tong');
    };

    return (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase text-indigo-950">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                    <span>Lấy Tự Động Từ Kho Tổng</span>
                </div>
                {isUserscriptReady ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Đã kết nối Userscript
                    </span>
                ) : (
                    <a
                        href="/downloads/saleshub-pmh-sync.user.js"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-700 hover:bg-indigo-800 text-white inline-flex items-center gap-1"
                    >
                        <span>Cài Userscript (.user.js)</span>
                        <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                    </a>
                )}
            </div>

            {!isUserscriptReady ? (
                <p className="text-[11px] text-indigo-900 leading-snug">
                    Dùng được trên cả <strong>Smartphone</strong> (iPhone Safari + app <em>Userscripts</em>, Android Firefox/Mises/Kiwi + <em>Tampermonkey</em>) và <strong>Laptop</strong>. Cài xong tải lại trang để bật nút tự động lấy mã.
                </p>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label className="block text-[10px] font-bold text-indigo-900 mb-1">
                                Nhóm ngành hàng (Kho Tổng)
                            </label>
                            {catalog && catalog.categories.length > 0 ? (
                                <select
                                    value={category}
                                    onChange={(e) => {
                                        setCategory(e.target.value);
                                        setPmhName('');
                                    }}
                                    className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-indigo-600"
                                >
                                    <option value="">-- Chọn nhóm --</option>
                                    {catalog.categories.map((c) => (
                                        <option key={c.value} value={c.value}>
                                            {c.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type="text"
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    placeholder="VD: ICT, Hãng Oppo..."
                                    className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-indigo-600"
                                />
                            )}
                        </div>

                        <div>
                            <label className="block text-[10px] font-bold text-indigo-900 mb-1">
                                Tên PMH (Kho Tổng)
                            </label>
                            {pmhOptions.length > 0 ? (
                                <select
                                    value={pmhName}
                                    onChange={(e) => setPmhName(e.target.value)}
                                    className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-indigo-600"
                                >
                                    <option value="">-- Chọn tên PMH --</option>
                                    {pmhOptions.map((p) => (
                                        <option key={p.value} value={p.value}>
                                            {p.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type="text"
                                    value={pmhName}
                                    onChange={(e) => setPmhName(e.target.value)}
                                    placeholder="Nhập đúng tên PMH ở Kho Tổng..."
                                    className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:outline-indigo-600"
                                />
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
                        <div>
                            <label className="block text-[10px] font-bold text-indigo-900 mb-1">
                                Mã ST đã dùng
                            </label>
                            <input
                                type="text"
                                value={storeCode}
                                onChange={(e) => setStoreCode(e.target.value)}
                                placeholder="VD: 111"
                                className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-indigo-600"
                            />
                        </div>
                        <div>
                            <label className="block text-[10px] font-bold text-indigo-900 mb-1">
                                Số lượng lấy
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={50}
                                value={quantity}
                                onChange={(e) => setQuantity(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                                className="w-full bg-white border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 focus:outline-indigo-600"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleStartAutoFetch}
                            disabled={isWaiting}
                            className="col-span-2 sm:col-span-1 py-1.5 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-xs font-black transition shadow-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
                        >
                            {isWaiting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>{isWaiting ? 'Đang lấy...' : 'Bắt Đầu Lấy'}</span>
                        </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-950 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={autoSubmit}
                            onChange={(e) => setAutoSubmit(e.target.checked)}
                            className="rounded border-indigo-300 text-indigo-700 focus:ring-indigo-500"
                        />
                        <span>Tự bấm Xác Nhận Nạp sau khi nhận mã về (nếu không bị trùng)</span>
                    </label>
                </>
            )}

            {statusMsg && (
                <div
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold flex items-center gap-1.5 border ${
                        statusType === 'success'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : statusType === 'error'
                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                : 'bg-white text-indigo-900 border-indigo-200'
                    }`}
                >
                    {statusType === 'success' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : statusType === 'error' ? (
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                        <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" aria-hidden="true" />
                    )}
                    <span>{statusMsg}</span>
                </div>
            )}
        </div>
    );
}
