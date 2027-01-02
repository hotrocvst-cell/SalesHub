import React from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, Gift, PackageCheck } from 'lucide-react';
import {
    type DynamicValuesMap,
    type SalesClosingTemplateConfig,
    calculateAchievedCount,
    formatShortDateVN,
    isAddonAchieved
} from '../types';
import { getShortenedEmployeeName } from '../../../core/lib/formatters';

interface SalesClosingImageCardProps {
    reportDate: string;
    storeName: string;
    employeeId: string;
    employeeName: string;
    template: SalesClosingTemplateConfig;
    paymentValues: DynamicValuesMap;
    addons: DynamicValuesMap;
    hasPmh: boolean;
    pmhUsages: string[];
    consultNote?: string;
}

export const SalesClosingImageCard = React.forwardRef<HTMLDivElement, SalesClosingImageCardProps>(
    (
        {
            reportDate,
            storeName,
            employeeId,
            employeeName,
            template,
            paymentValues,
            addons,
            hasPmh,
            pmhUsages,
            consultNote
        },
        ref
    ) => {
        const activePaymentFields = template.paymentFields.filter((f) => f.enabled);
        const activeAddonFields = template.addonFields.filter((f) => f.enabled);
        const achievedCount = calculateAchievedCount(addons, activeAddonFields);
        const needsConsultEvidence = achievedCount < template.minAchievedThreshold;
        const cleanedUsages = pmhUsages.map((u) => u.trim()).filter(Boolean);
        const shortEmp = getShortenedEmployeeName(employeeName) || employeeName || 'Chưa chọn NV';

        return (
            <div
                ref={ref}
                data-report-table="true"
                className="font-avo bg-white text-slate-900 rounded-2xl border border-slate-200 overflow-hidden shadow-sm"
            >
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white px-4 py-3.5">
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                                {storeName || 'Báo cáo đơn hàng ST'}
                            </div>
                            <h2 className="text-lg font-extrabold tracking-tight leading-snug mt-0.5">
                                BÁO CÁO CHỐT SALE
                            </h2>
                        </div>
                        <div
                            className={`shrink-0 rounded-xl px-3 py-1.5 text-center border ${
                                needsConsultEvidence
                                    ? 'bg-amber-500/20 border-amber-300/60 text-amber-100'
                                    : 'bg-emerald-500/20 border-emerald-300/60 text-emerald-100'
                            }`}
                        >
                            <div className="text-[10px] font-semibold uppercase tracking-wide opacity-90">
                                Đạt {template.achievedUnit}
                            </div>
                            <div className="text-xl font-black leading-tight tabular-nums">
                                {achievedCount}/{activeAddonFields.length}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-200">
                        <span className="font-semibold">
                            Ngày:{' '}
                            <span className="text-white tabular-nums">{formatShortDateVN(reportDate)}</span>
                        </span>
                        <span className="opacity-50">•</span>
                        <span className="font-semibold">
                            NV:{' '}
                            <span className="text-white">
                                {employeeId ? `${employeeId} - ${shortEmp}` : shortEmp}
                            </span>
                        </span>
                    </div>
                </div>

                <div className="p-3.5 space-y-3">
                    {/* Nhóm thanh toán & SPC */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2">
                            <CreditCard className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                            <span>Thông tin đơn & Thanh toán</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            {activePaymentFields.map((field) => (
                                <div
                                    key={field.key}
                                    className="bg-white rounded-lg border border-slate-200 px-2.5 py-2"
                                >
                                    <div className="text-[10px] font-semibold text-slate-500">
                                        {field.emoji} {field.label}
                                    </div>
                                    <div className="text-xs font-bold text-slate-900 mt-0.5 break-words tabular-nums">
                                        {(paymentValues[field.key] || '').trim() || '—'}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Bảng các ngành hàng bán kèm */}
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center justify-between px-3 py-2 bg-slate-100 border-b border-slate-200">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                <PackageCheck className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                <span>Bán kèm ({activeAddonFields.length} mục tính riêng)</span>
                            </div>
                            <span
                                className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full tabular-nums ${
                                    needsConsultEvidence
                                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                        : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                }`}
                            >
                                Đạt: {achievedCount} {template.achievedUnit}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-y divide-slate-200 bg-white">
                            {activeAddonFields.map((item) => {
                                const val = addons[item.key]?.trim() || '';
                                const achieved = isAddonAchieved(val);
                                return (
                                    <div
                                        key={item.key}
                                        className={`px-2.5 py-2 ${achieved ? 'bg-emerald-50/70' : 'bg-white'}`}
                                    >
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="text-[10px] font-bold text-slate-700 truncate">
                                                {item.emoji} {item.shortLabel || item.label}
                                            </span>
                                            {achieved ? (
                                                <CheckCircle2
                                                    className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                                                    aria-hidden="true"
                                                />
                                            ) : (
                                                <span className="w-2 h-2 rounded-full bg-slate-200 shrink-0" />
                                            )}
                                        </div>
                                        <div
                                            className={`text-xs font-extrabold mt-0.5 tabular-nums break-words ${
                                                achieved ? 'text-emerald-800' : 'text-slate-400'
                                            }`}
                                        >
                                            {val || '—'}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* PMH & Sử dụng khai thác */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                <Gift className="w-3.5 h-3.5 text-rose-500" aria-hidden="true" />
                                <span>PMH & Sử dụng khai thác</span>
                            </div>
                            <span
                                className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                                    hasPmh
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                            >
                                PMH: {hasPmh ? 'CÓ' : 'KHÔNG'}
                            </span>
                        </div>
                        {hasPmh && cleanedUsages.length > 0 ? (
                            <ol className="list-decimal list-inside space-y-1 text-xs font-semibold text-slate-800">
                                {cleanedUsages.map((usage, i) => (
                                    <li key={i} className="break-words">
                                        {usage}
                                    </li>
                                ))}
                            </ol>
                        ) : (
                            <div className="text-xs text-slate-500">
                                {hasPmh ? '1. Chưa nhập nội dung khai thác' : 'Không áp dụng PMH'}
                            </div>
                        )}
                    </div>

                    {/* Cảnh báo khi đạt dưới ngưỡng */}
                    {needsConsultEvidence && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 flex items-start gap-2">
                            <AlertTriangle
                                className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                                aria-hidden="true"
                            />
                            <div className="text-xs text-amber-900 leading-relaxed">
                                <span className="font-extrabold">Lưu ý:</span> {template.warningText}
                                {consultNote?.trim() && (
                                    <div className="mt-1 font-semibold text-amber-800">
                                        Ghi chú: {consultNote.trim()}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        );
    }
);

SalesClosingImageCard.displayName = 'SalesClosingImageCard';
