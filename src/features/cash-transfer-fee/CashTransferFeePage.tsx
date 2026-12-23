import React, { useEffect, useMemo, useState } from 'react';
import {
    ArrowDownCircle,
    ArrowUpCircle,
    Banknote,
    CheckCircle2,
    AlertTriangle,
    FileText,
    Printer,
    RotateCcw,
    Settings2,
    Save,
    X,
    ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import type { CashTransferFeeConfig, CashTransferType } from './types';
import {
    CASH_TRANSFER_FEE_SQL_DDL,
    DEFAULT_CASH_TRANSFER_FEE_CONFIG,
    calculateCashTransferFee,
    fetchCashTransferFeeConfig,
    saveCashTransferFeeConfig
} from './services/cashTransferFeeService';

const QUICK_AMOUNTS = [500000, 1000000, 2000000, 5000000, 10000000, 15000000, 20000000];

function formatVnd(val: number): string {
    return Math.round(val).toLocaleString('vi-VN');
}

function parseDigits(raw: string): number {
    const digits = raw.replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
}

export default function CashTransferFeePage() {
    const { isAdmin } = useAuth();
    const [config, setConfig] = useState<CashTransferFeeConfig>(DEFAULT_CASH_TRANSFER_FEE_CONFIG);
    const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
    const [tableReady, setTableReady] = useState<boolean>(true);

    const [txType, setTxType] = useState<CashTransferType>('deposit');
    const [isVpbank, setIsVpbank] = useState<boolean>(false);
    const [amountInput, setAmountInput] = useState<string>('');
    const [actualInput, setActualInput] = useState<string>('');
    const [showFeeSheet, setShowFeeSheet] = useState<boolean>(false);

    // Modal chỉnh sửa biểu phí (chỉ ADMIN)
    const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
    const [draftConfig, setDraftConfig] = useState<CashTransferFeeConfig>(DEFAULT_CASH_TRANSFER_FEE_CONFIG);
    const [isSavingCfg, setIsSavingCfg] = useState<boolean>(false);
    const [toastMsg, setToastMsg] = useState<string>('');

    useEffect(() => {
        document.title = 'Tính Phí Nạp Rút Tiền | SalesHub';
        fetchCashTransferFeeConfig().then(res => {
            setConfig(res.config);
            setDraftConfig(res.config);
            setStorageType(res.storageType);
            setTableReady(res.tableReady);
        });
    }, []);

    const amount = useMemo(() => parseDigits(amountInput), [amountInput]);
    const actualAmount = useMemo(() => (actualInput.trim() ? parseDigits(actualInput) : null), [actualInput]);

    const calc = useMemo(
        () => calculateCashTransferFee(amount, txType, isVpbank, config),
        [amount, txType, isVpbank, config]
    );

    const difference = useMemo(() => {
        if (!calc.isValid || actualAmount === null) return null;
        return calc.totalTransaction - actualAmount;
    }, [calc, actualAmount]);

    const handleSaveConfig = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isAdmin) return;
        setIsSavingCfg(true);
        const res = await saveCashTransferFeeConfig(draftConfig);
        setIsSavingCfg(false);
        setConfig(draftConfig);
        setShowConfigModal(false);
        setToastMsg(
            res.success
                ? '✅ Đã lưu biểu phí mới lên Supabase Cloud.'
                : `⚠️ Lưu Cloud lỗi (${res.error}), đã lưu tạm trên máy.`
        );
        setTimeout(() => setToastMsg(''), 3500);
    };

    return (
        <div className="mx-auto max-w-4xl space-y-3.5 px-2 pb-12 sm:px-4 print:max-w-none print:space-y-0 print:px-0 print:pb-0">
            <div className="print:hidden space-y-3.5">
                <CloudDataSyncStatusBanner
                    storageType={storageType}
                    syncStatus={tableReady ? 'synced' : 'unsynced'}
                    tableReady={tableReady}
                    tableName="cash_transfer_fee_configs"
                    sqlDdl={isAdmin ? CASH_TRANSFER_FEE_SQL_DDL : undefined}
                    customMessage={`Biểu phí Nạp/Rút áp dụng từ ${config.effective_date}`}
                    compact
                />

                {/* Tầng 2: Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-600 p-4 text-white shadow-md">
                    <div className="flex items-center gap-3">
                        <span className="rounded-2xl border border-white/25 bg-white/15 p-2.5 shrink-0" aria-hidden="true">
                            <Banknote className="h-5 w-5 text-yellow-100" />
                        </span>
                        <div>
                            <h1 className="text-base font-black tracking-tight sm:text-xl">
                                Tính Phí Nạp Rút Tiền
                            </h1>
                            <p className="text-xs text-amber-50">
                                Hạn mức {formatVnd(config.min_amount)}đ – {formatVnd(config.max_amount)}đ / giao dịch
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            onClick={() => setShowFeeSheet(prev => !prev)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-black text-orange-700 shadow-xs hover:bg-amber-50 cursor-pointer"
                        >
                            <FileText className="h-4 w-4" aria-hidden="true" />
                            <span>{showFeeSheet ? 'Ẩn Biểu Phí A5' : 'Xem Biểu Phí A5'}</span>
                        </button>

                        {isAdmin && (
                            <button
                                type="button"
                                onClick={() => {
                                    setDraftConfig(config);
                                    setShowConfigModal(true);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/15 px-3 py-2 text-xs font-black text-white hover:bg-white/25 cursor-pointer"
                            >
                                <Settings2 className="h-4 w-4" aria-hidden="true" />
                                <span>Sửa Biểu Phí</span>
                            </button>
                        )}
                    </div>
                </div>

                {toastMsg && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                        {toastMsg}
                    </div>
                )}

                {/* Tầng 3: Bộ chọn Loại giao dịch & Form nhập */}
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-3.5 sm:p-5">
                    {/* Chọn Nạp / Rút */}
                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => setTxType('deposit')}
                            className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-xs font-black transition cursor-pointer sm:text-sm ${
                                txType === 'deposit'
                                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            <ArrowDownCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Nạp tiền - Chuyển tiền</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setTxType('withdraw')}
                            className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-xs font-black transition cursor-pointer sm:text-sm ${
                                txType === 'withdraw'
                                    ? 'border-rose-600 bg-rose-50 text-rose-800 shadow-2xs'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            <ArrowUpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>Rút tiền</span>
                        </button>
                    </div>

                    {/* Chọn VPBank khi Nạp tiền */}
                    {txType === 'deposit' && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                                <ShieldCheck className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
                                <span>Tài khoản VPBank: &lt; 2tr phí 2.000đ · ≥ 2tr Miễn phí</span>
                            </div>
                            <div className="inline-flex rounded-lg border border-amber-300 bg-white p-0.5">
                                <button
                                    type="button"
                                    onClick={() => setIsVpbank(false)}
                                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                        !isVpbank ? 'bg-slate-800 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    Ngân hàng khác
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsVpbank(true)}
                                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                                        isVpbank ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                >
                                    VPBank
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Nhập số tiền cần giao dịch */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label htmlFor="tx-amount" className="text-xs font-black text-slate-700">
                                Số tiền cần giao dịch (VNĐ)
                            </label>
                            {(amountInput || actualInput) && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAmountInput('');
                                        setActualInput('');
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                                >
                                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                    <span>Xóa trắng</span>
                                </button>
                            )}
                        </div>
                        <input
                            id="tx-amount"
                            type="text"
                            inputMode="numeric"
                            value={amountInput}
                            onChange={e => {
                                const num = parseDigits(e.target.value);
                                setAmountInput(num > 0 ? formatVnd(num) : '');
                            }}
                            placeholder="Nhập số tiền (VD: 5.000.000)"
                            className="w-full rounded-xl border-2 border-slate-300 px-3.5 py-2.5 text-right font-mono text-lg font-black text-slate-900 tabular-nums outline-none focus:border-orange-500"
                        />

                        {/* Mệnh giá bấm nhanh trên mobile */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {QUICK_AMOUNTS.map(q => (
                                <button
                                    key={q}
                                    type="button"
                                    onClick={() => setAmountInput(formatVnd(q))}
                                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold tabular-nums cursor-pointer transition ${
                                        amount === q
                                            ? 'border-orange-500 bg-orange-100 text-orange-900'
                                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    {q >= 1000000 ? `${q / 1000000}tr` : `${q / 1000}k`}
                                </button>
                            ))}
                        </div>
                    </div>

                    {calc.errorMessage && (
                        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{calc.errorMessage}</span>
                        </div>
                    )}

                    {/* Kết quả Phí & Tổng thu/chi */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <span className="text-[11px] font-bold text-slate-500">
                                {txType === 'withdraw'
                                    ? 'Phí giao dịch (trừ trực tiếp TK khách)'
                                    : 'Phí giao dịch'}
                            </span>
                            <div className="mt-1 flex items-baseline justify-between gap-2">
                                <span className="font-mono text-xl font-black text-amber-700 tabular-nums">
                                    {calc.isValid ? `${formatVnd(calc.fee)} đ` : '--'}
                                </span>
                                {calc.isValid && calc.isFreeVpbank && (
                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                                        Miễn phí VPBank
                                    </span>
                                )}
                                {calc.isValid && txType === 'withdraw' && (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-900">
                                        NV chỉ báo phí
                                    </span>
                                )}
                            </div>
                        </div>

                        <div
                            className={`rounded-xl border p-3 ${
                                txType === 'deposit'
                                    ? 'border-emerald-200 bg-emerald-50/70'
                                    : 'border-blue-200 bg-blue-50/70'
                            }`}
                        >
                            <span className="text-[11px] font-bold text-slate-600">
                                {txType === 'deposit'
                                    ? 'Tổng tiền phải THU của khách'
                                    : 'Tổng tiền phải CHI cho khách (không trừ phí)'}
                            </span>
                            <p className="mt-1 font-mono text-xl font-black text-slate-900 tabular-nums">
                                {calc.isValid ? `${formatVnd(calc.totalTransaction)} đ` : '--'}
                            </p>
                        </div>
                    </div>

                    {/* Đối soát tiền thực tế */}
                    <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 sm:grid-cols-2">
                        <div>
                            <label htmlFor="actual-amount" className="mb-1 block text-xs font-bold text-slate-700">
                                {txType === 'deposit' ? 'Số tiền nhận thực tế từ khách' : 'Số tiền chi thực tế cho khách'}
                            </label>
                            <input
                                id="actual-amount"
                                type="text"
                                inputMode="numeric"
                                value={actualInput}
                                onChange={e => {
                                    const num = parseDigits(e.target.value);
                                    setActualInput(num > 0 ? formatVnd(num) : '');
                                }}
                                placeholder="Nhập để đối soát thừa / thiếu"
                                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-right font-mono text-sm font-black text-slate-900 tabular-nums outline-none focus:border-orange-500"
                            />
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 flex flex-col justify-center">
                            <span className="text-[11px] font-bold text-slate-500">Số tiền chênh lệch</span>
                            {difference === null ? (
                                <span className="font-mono text-base font-bold text-slate-400">--</span>
                            ) : difference === 0 ? (
                                <span className="inline-flex items-center gap-1 font-mono text-base font-black text-emerald-700 tabular-nums">
                                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                    <span>0 đ (Khớp)</span>
                                </span>
                            ) : (
                                <span className="font-mono text-base font-black text-rose-600 tabular-nums">
                                    {difference > 0 ? `+${formatVnd(difference)}` : formatVnd(difference)} đ
                                    {difference > 0 ? ' (Còn thiếu)' : ' (Đưa dư)'}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Lưu ý hạn mức */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-700">
                        <p className="font-black text-slate-900">Lưu ý hạn mức giao dịch:</p>
                        <ul className="mt-0.5 list-disc pl-4 space-y-0.5">
                            <li>Hạn mức 01 giao dịch Nạp – Rút: <strong>{formatVnd(config.min_amount)}đ – {formatVnd(config.max_amount)}đ</strong>.</li>
                            <li>Khách hàng giao dịch tại ST có hạn mức tối đa <strong>20 triệu / 1 ST</strong> và tổng Nạp – Rút tối đa <strong>20 triệu / ngày / 1 CCCD</strong>.</li>
                        </ul>
                    </div>
                </div>
            </div>

            {/* Bảng Biểu Phí A5 Tham Khảo & In A5 */}
            {showFeeSheet && (
                <div className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm print:border-none print:shadow-none print:p-0">
                    <div className="mb-3 flex items-center justify-between print:hidden">
                        <span className="text-xs font-black text-slate-800">
                            Bảng Biểu Phí Dịch Vụ Nạp / Rút Tiền (Khổ A5)
                        </span>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-black text-white hover:bg-slate-800 cursor-pointer"
                        >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>In Biểu Phí A5</span>
                        </button>
                    </div>

                    <div className="mx-auto max-w-[540px] border-2 border-slate-900 p-4 text-slate-900">
                        <h2 className="text-center text-base font-black uppercase tracking-wide">
                            BIỂU PHÍ DỊCH VỤ NẠP / RÚT TIỀN
                        </h2>
                        <p className="mt-0.5 text-center text-[11px] font-bold text-slate-600">
                            Cập nhật từ {config.effective_date} (Đơn giá đã bao gồm VAT)
                        </p>

                        <table className="mt-3 w-full border-collapse text-xs">
                            <thead>
                                <tr className="bg-amber-100">
                                    <th className="border border-slate-900 px-2 py-1.5 text-left font-black">Loại giao dịch</th>
                                    <th className="border border-slate-900 px-2 py-1.5 text-left font-black">Phí thu (Đã có VAT)</th>
                                    <th className="border border-slate-900 px-2 py-1.5 text-center font-black">Hạn mức / GD</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td className="border border-slate-900 px-2 py-2 font-black align-top">
                                        Nạp tiền – chuyển tiền
                                    </td>
                                    <td className="border border-slate-900 px-2 py-2 space-y-1">
                                        <p>
                                            • <strong>{(config.deposit_rate * 100).toFixed(2).replace('.', ',')}% × Giá trị GD</strong> (tối thiểu {formatVnd(config.deposit_min_fee)}đ – tối đa {formatVnd(config.deposit_max_fee)}đ).
                                        </p>
                                        <p className="font-bold text-rose-700">
                                            • Tài khoản VPBank:
                                        </p>
                                        <p className="pl-2">
                                            + GD &lt; {formatVnd(config.vpbank_threshold)}đ: <strong>{formatVnd(config.vpbank_under_threshold_fee)}đ / lần</strong>
                                        </p>
                                        <p className="pl-2">
                                            + GD ≥ {formatVnd(config.vpbank_threshold)}đ: <strong>Miễn phí</strong>
                                        </p>
                                    </td>
                                    <td className="border border-slate-900 px-2 py-2 text-center font-bold tabular-nums">
                                        {formatVnd(config.min_amount)}đ<br />–<br />{formatVnd(config.max_amount)}đ
                                    </td>
                                </tr>
                                <tr>
                                    <td className="border border-slate-900 px-2 py-2 font-black align-top">
                                        Rút tiền
                                    </td>
                                    <td className="border border-slate-900 px-2 py-2 space-y-1">
                                        {config.withdraw_tiers.map((t, idx) => (
                                            <p key={idx}>
                                                • {t.label}: <strong>{formatVnd(t.fee)}đ</strong>
                                            </p>
                                        ))}
                                    </td>
                                    <td className="border border-slate-900 px-2 py-2 text-center font-bold tabular-nums">
                                        {formatVnd(config.min_amount)}đ<br />–<br />{formatVnd(config.max_amount)}đ
                                    </td>
                                </tr>
                            </tbody>
                        </table>

                        <div className="mt-3 text-[11px] font-bold leading-snug space-y-0.5">
                            <p>*** LƯU Ý:</p>
                            <p>- Hạn mức giao dịch tại ST: ≤ 20 triệu / 1 ST.</p>
                            <p>- Tổng giao dịch (Nạp – Rút): tối đa 20 triệu / ngày / 1 CCCD.</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal cấu hình biểu phí (Admin Only) */}
            {isAdmin && showConfigModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs print:hidden">
                    <form
                        onSubmit={handleSaveConfig}
                        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
                    >
                        <div className="flex items-center justify-between bg-slate-900 px-4 py-3 text-white">
                            <span className="text-sm font-black">Cấu hình Biểu Phí Nạp Rút</span>
                            <button
                                type="button"
                                onClick={() => setShowConfigModal(false)}
                                aria-label="Đóng"
                                className="rounded-lg p-1 text-slate-300 hover:bg-white/10 cursor-pointer"
                            >
                                <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="max-h-[75vh] space-y-3 overflow-y-auto p-4 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Ngày hiệu lực</label>
                                    <input
                                        type="text"
                                        value={draftConfig.effective_date}
                                        onChange={e => setDraftConfig({ ...draftConfig, effective_date: e.target.value })}
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Tỷ lệ Nạp (VD: 0.0033)</label>
                                    <input
                                        type="number"
                                        step="0.0001"
                                        value={draftConfig.deposit_rate}
                                        onChange={e => setDraftConfig({ ...draftConfig, deposit_rate: Number(e.target.value) || 0 })}
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Phí Nạp Min (đ)</label>
                                    <input
                                        type="number"
                                        value={draftConfig.deposit_min_fee}
                                        onChange={e => setDraftConfig({ ...draftConfig, deposit_min_fee: Number(e.target.value) || 0 })}
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Phí Nạp Max (đ)</label>
                                    <input
                                        type="number"
                                        value={draftConfig.deposit_max_fee}
                                        onChange={e => setDraftConfig({ ...draftConfig, deposit_max_fee: Number(e.target.value) || 0 })}
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Mốc miễn phí VPBank (đ)</label>
                                    <input
                                        type="number"
                                        value={draftConfig.vpbank_threshold}
                                        onChange={e => setDraftConfig({ ...draftConfig, vpbank_threshold: Number(e.target.value) || 0 })}
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold tabular-nums"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block font-bold text-slate-700">Phí VPBank dưới mốc (đ)</label>
                                    <input
                                        type="number"
                                        value={draftConfig.vpbank_under_threshold_fee}
                                        onChange={e =>
                                            setDraftConfig({ ...draftConfig, vpbank_under_threshold_fee: Number(e.target.value) || 0 })
                                        }
                                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-bold tabular-nums"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
                            <button
                                type="button"
                                onClick={() => setShowConfigModal(false)}
                                className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                            >
                                Đóng
                            </button>
                            <button
                                type="submit"
                                disabled={isSavingCfg}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-1.5 text-xs font-black text-white hover:bg-orange-700 cursor-pointer"
                            >
                                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isSavingCfg ? 'Đang lưu...' : 'Lưu lên Cloud'}</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
