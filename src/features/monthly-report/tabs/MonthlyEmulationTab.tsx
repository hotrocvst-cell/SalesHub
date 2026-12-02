import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
    generateStandardReportCanvas,
    downloadReportCanvas,
    copyReportCanvasToClipboard,
    buildReportImageFileName
} from '../../../shared/utils/exportImage';
import {
    formatValue,
    getShortStoreName,
    getCampaignLabel,
    formatDate,
    calculateRemainingTarget,
    formatRemainingTarget
} from '../../../core/lib/formatters';
import type { BusinessDayRecord, CampaignDictItem } from '../../../core/lib/storage';
import { extractStoreRevenueDetailsWithReal } from '../../cluster-report/utils/revenueExtractor';
import type { AssessmentTemplate } from '../../../shared/components/report/ReportAssessmentModal';
import {
    Store,
    TrendingUp,
    AlertCircle,
    Trophy,
    ArrowUpDown,
    ArrowUpRight,
    ArrowDownRight,
    Filter,
    Copy,
    Coins,
    Award,
    CheckCircle2,
    Calendar,
    Target,
    Layers
} from 'lucide-react';

export interface EmulationRowItem {
    id: string;
    storeName: string;
    rawKey: string;
    label: string;
    target: number;
    actual: number;
    pctHT: number;
    pctDK: number;
    remaining: number;
}

interface MonthlyEmulationTabProps {
    records: BusinessDayRecord[];
    campaigns: CampaignDictItem[];
    currentRecord: BusinessDayRecord | null;
    selectedMonth: number;
    selectedYear: number;
    selectedStore: string;
    activeReportDate: string;
    isAllMode: boolean;
    isAdmin: boolean;
    isGuest: boolean;
    canAccessStore: (store: string) => boolean;
    showToast: (msg: string, tone?: 'success' | 'error') => void;
    onRegisterExportHandler?: (handler: (action: 'DOWNLOAD' | 'COPY') => Promise<void>) => void;
    onUpdateAssessmentTemplates?: (templates: AssessmentTemplate[]) => void;
}

export default function MonthlyEmulationTab({
    records,
    campaigns,
    currentRecord,
    selectedMonth,
    selectedYear,
    selectedStore,
    activeReportDate,
    isAllMode,
    isAdmin,
    isGuest,
    canAccessStore,
    showToast,
    onRegisterExportHandler,
    onUpdateAssessmentTemplates
}: MonthlyEmulationTabProps) {
    const reportRef = useRef<HTMLDivElement | null>(null);

    const [sortOrder, setSortOrder] = useState<string>('pct-desc');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [summaryMode, setSummaryMode] = useState<number>(1);
    const [isProcessingImg, setIsProcessingImg] = useState<boolean>(false);

    // 1. CÁC BẢN GHI TRONG MỐC NGÀY ĐƯỢC CHỌN
    const recordsInActiveDay = useMemo(() => {
        if (!activeReportDate) return [];
        return records.filter(r => r.reportDate === activeReportDate);
    }, [records, activeReportDate]);

    // 2. BÓC TÁCH DANH SÁCH THI ĐUA (24 NGÀNH HÀNG)
    const emulationRowList = useMemo<EmulationRowItem[]>(() => {
        if (!activeReportDate || recordsInActiveDay.length === 0) return [];

        const isAll = selectedStore === 'all' || selectedStore === 'Tổng';
        const rows: EmulationRowItem[] = [];

        if (isAll) {
            const memberStores = recordsInActiveDay.filter(r => {
                const sName = getShortStoreName(r.storeName);
                if (sName === 'Tổng' || /^(tổng|tong)/i.test(r.storeName)) return false;
                if (isAdmin) return true;
                return canAccessStore(r.storeName) || canAccessStore(sName);
            });
            const targetRecords = memberStores.length > 0 ? memberStores : recordsInActiveDay.filter(r => {
                const sName = getShortStoreName(r.storeName);
                if (sName === 'Tổng' || /^(tổng|tong)/i.test(r.storeName)) return false;
                return isAdmin || canAccessStore(r.storeName) || canAccessStore(sName);
            });

            targetRecords.forEach(r => {
                const sName = getShortStoreName(r.storeName);
                if (r.emulationSummary) {
                    Object.entries(r.emulationSummary).forEach(([rawKey, val]) => {
                        const target = Number(val.target) || 0;
                        if (target > 0) {
                            const actual = Number(val.actual) || 0;
                            const pctDK = typeof val.pctDK === 'number' ? val.pctDK : (target > 0 ? (actual / target * 100) : 0);
                            const pctHT = target > 0 ? (actual / target * 100) : (typeof val.pctHT === 'number' ? val.pctHT : 0);
                            const remaining = calculateRemainingTarget(target, actual, 1);
                            rows.push({
                                id: `${sName}-${rawKey}`,
                                storeName: sName,
                                rawKey,
                                label: getCampaignLabel(rawKey, campaigns),
                                target,
                                actual,
                                pctHT,
                                pctDK,
                                remaining
                            });
                        }
                    });
                }
            });
        } else {
            const shop = recordsInActiveDay.find(r =>
                getShortStoreName(r.storeName) === selectedStore ||
                r.storeName.includes(selectedStore)
            );
            if (shop?.emulationSummary) {
                const sName = getShortStoreName(shop.storeName);
                Object.entries(shop.emulationSummary).forEach(([rawKey, val]) => {
                    const target = Number(val.target) || 0;
                    if (target > 0) {
                        const actual = Number(val.actual) || 0;
                        const pctDK = typeof val.pctDK === 'number' ? val.pctDK : (target > 0 ? (actual / target * 100) : 0);
                        const pctHT = target > 0 ? (actual / target * 100) : (typeof val.pctHT === 'number' ? val.pctHT : 0);
                        const remaining = calculateRemainingTarget(target, actual, 1);
                        rows.push({
                            id: `${sName}-${rawKey}`,
                            storeName: sName,
                            rawKey,
                            label: getCampaignLabel(rawKey, campaigns),
                            target,
                            actual,
                            pctHT,
                            pctDK,
                            remaining
                        });
                    }
                });
            }
        }

        let filtered = rows;
        if (statusFilter === 'passed') {
            filtered = filtered.filter(item => item.pctDK >= 100);
        } else if (statusFilter === 'failed') {
            filtered = filtered.filter(item => item.pctDK < 100);
        }

        filtered.sort((a, b) => {
            if (sortOrder === 'pct-desc') return b.pctDK - a.pctDK;
            if (sortOrder === 'pct-asc') return a.pctDK - b.pctDK;
            if (sortOrder === 'pctHT-desc') return b.pctHT - a.pctHT;
            if (sortOrder === 'pctHT-asc') return a.pctHT - b.pctHT;
            if (sortOrder === 'remaining-desc') return b.remaining - a.remaining;
            if (sortOrder === 'remaining-asc') return a.remaining - b.remaining;
            if (sortOrder === 'store-asc') return a.storeName.localeCompare(b.storeName);
            if (sortOrder === 'name-asc') return a.label.localeCompare(b.label);
            return 0;
        });

        return filtered;
    }, [recordsInActiveDay, activeReportDate, selectedStore, campaigns, statusFilter, sortOrder, isAdmin, canAccessStore]);

    // 3. TÍNH TOÁN SỐ MỤC THI ĐUA ĐẠT / CHƯA ĐẠT
    const emulationStats = useMemo(() => {
        const total = emulationRowList.length;
        const passed = emulationRowList.filter(d => d.pctDK >= 100).length;
        const passRate = total > 0 ? (passed / total * 100).toFixed(1) : '0.0';
        return { total, passed, passRate };
    }, [emulationRowList]);

    // 4. MẪU NHẬN XÉT / TÓM TẮT ĐÁNH GIÁ (3 CHẾ ĐỘ)
    const monthlyAssessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        if (!currentRecord) return [];

        const getSummaryForMode = (mode: number): string => {
            const isAll = selectedStore === 'all' || selectedStore === 'Tổng';
            const storeLabel = isAll ? (isAdmin ? 'TOÀN CỤM ST' : 'CỤM PHỤ TRÁCH') : `ST ${selectedStore}`;
            const target = Number(currentRecord.revenueTarget) || 0;
            const actual = Number(currentRecord.revenueActual) || 0;
            const pctHT = target > 0 ? (actual / target * 100) : 0;
            const pctDK = typeof currentRecord.forecastCompletionRate === 'number'
                ? currentRecord.forecastCompletionRate
                : pctHT;

            let txt = `📊 SỨC KHỎE SIÊU THỊ THÁNG ${selectedMonth}/${selectedYear}\n${storeLabel}\n`;
            txt += `(Lũy kế đến ngày ${formatDate(currentRecord.reportDate)} - Tiến độ ${currentRecord.passedDays}/${currentRecord.totalDays} ngày)\n\n`;

            txt += `💰 DOANH THU:\n`;
            txt += `- DTQĐ: ${formatValue(actual)} / Target: ${formatValue(target)} (HT ${pctHT.toFixed(1)}%)\n`;
            txt += `- DKHT: ${pctDK.toFixed(1)}%\n`;

            const hasInstallmentRate = (currentRecord.installmentRate || 0) > 0;
            if (hasInstallmentRate) {
                txt += `- DT trả góp: ${formatValue(Number(currentRecord.revenueInstallment) || 0)} (${Number(currentRecord.installmentRate).toFixed(1)}%)\n`;
            }

            if (emulationRowList.length > 0) {
                const targeted = emulationRowList;
                const passed = targeted.filter(d => d.pctDK >= 100);
                const passRate = targeted.length > 0 ? (passed.length / targeted.length * 100).toFixed(1) : '0';
                txt += `\n🎯 THI ĐUA: DK Đạt ${passed.length}/${targeted.length} NH (${passRate}%)`;

                const fails = targeted.filter(d => d.pctDK < 100);
                if (fails.length === 0) {
                    txt += `\n\n🎉 Xuất sắc! Đã hoàn thành tất cả các chỉ tiêu!`;
                } else {
                    const groupNear = fails.filter(d => d.pctDK >= 80);
                    const groupSpeed = fails.filter(d => d.pctDK >= 50 && d.pctDK < 80);
                    const groupAlert = fails.filter(d => d.pctDK < 50);

                    if (mode === 1) {
                        txt += `\n\n📊 TỔNG HỢP DK CHƯA ĐẠT (${fails.length} NH):`;
                        if (groupNear.length > 0) txt += `\n- ⚡ CẬN ĐÍCH (>80%): ${groupNear.length} NH`;
                        if (groupSpeed.length > 0) txt += `\n- 🔥 CẦN TĂNG TỐC (50% - 80%): ${groupSpeed.length} NH`;
                        if (groupAlert.length > 0) txt += `\n- ⚠️ NGUY HIỂM (<50%): ${groupAlert.length} NH`;
                    } else if (mode === 2) {
                        txt += `\n\n📊 CHI TIẾT DK CHƯA ĐẠT (${fails.length} NH):`;
                        if (groupNear.length > 0) {
                            txt += `\n\n⚡ CẬN ĐÍCH (>80%): ${groupNear.length} NH`;
                            groupNear.forEach(d => {
                                const prefix = isAll ? `[${d.storeName}] ` : '';
                                txt += `\n- ${prefix}${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${d.pctDK.toFixed(1)}%)`;
                            });
                        }
                        if (groupSpeed.length > 0) {
                            txt += `\n\n🔥 CẦN TĂNG TỐC (50% - 80%): ${groupSpeed.length} NH`;
                            groupSpeed.forEach(d => {
                                const prefix = isAll ? `[${d.storeName}] ` : '';
                                txt += `\n- ${prefix}${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${d.pctDK.toFixed(1)}%)`;
                            });
                        }
                        if (groupAlert.length > 0) {
                            txt += `\n\n⚠️ NGUY HIỂM (<50%): ${groupAlert.length} NH`;
                            groupAlert.forEach(d => {
                                const prefix = isAll ? `[${d.storeName}] ` : '';
                                txt += `\n- ${prefix}${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${d.pctDK.toFixed(1)}%)`;
                            });
                        }
                    } else {
                        txt += `\n\n⚠️ CHI TIẾT DK CHƯA ĐẠT (${fails.length} NH):`;
                        fails.forEach(d => {
                            const prefix = isAll ? `[${d.storeName}] ` : '';
                            txt += `\n- ${prefix}${d.label}: thiếu ${formatValue(Math.max(0, d.target - d.actual))} (${d.pctDK.toFixed(1)}%)`;
                        });
                    }
                }
            }

            return txt;
        };

        return [
            { id: 1, title: 'Mẫu 1: Tổng quát', badge: 'Súc tích', content: getSummaryForMode(1), description: 'Tóm tắt chỉ số và phân loại số lượng ngành hàng chưa đạt' },
            { id: 2, title: 'Mẫu 2: Chi tiết 3 nhóm', badge: 'Phân loại', content: getSummaryForMode(2), description: 'Phân loại chi tiết ngành hàng cận đích, tăng tốc và nguy hiểm' },
            { id: 3, title: 'Mẫu 3: Chi tiết toàn bộ', badge: 'Hành động', content: getSummaryForMode(3), description: 'Chi tiết toàn bộ danh sách ngành hàng cần bổ sung' }
        ];
    }, [currentRecord, emulationRowList, selectedStore, selectedMonth, selectedYear, isAdmin]);

    // Đồng bộ templates lên parent
    useEffect(() => {
        if (onUpdateAssessmentTemplates) {
            onUpdateAssessmentTemplates(monthlyAssessmentTemplates);
        }
    }, [monthlyAssessmentTemplates, onUpdateAssessmentTemplates]);

    const summaryText = useMemo(() => {
        return monthlyAssessmentTemplates.find(t => t.id === summaryMode)?.content
            || monthlyAssessmentTemplates[0]?.content
            || '';
    }, [monthlyAssessmentTemplates, summaryMode]);

    const handleCopyText = () => {
        if (!summaryText) {
            showToast('Chưa có nội dung tóm tắt để sao chép!', 'error');
            return;
        }
        navigator.clipboard.writeText(summaryText);
        showToast('Đã copy nội dung nhận xét vào clipboard!');
    };

    // 5. CHỤP ẢNH BÁO CÁO 8K CHUẨN PORTRAIT MOBILE (960px, NO WATERMARK)
    const handleCaptureAction = async (action: 'DOWNLOAD' | 'COPY') => {
        if (!reportRef.current || isProcessingImg) return;
        setIsProcessingImg(true);

        try {
            const hasInstallmentRate = (currentRecord?.installmentRate || 0) > 0;
            const canvas = await generateStandardReportCanvas(reportRef.current, {
                targetWidth: 960,
                kpiColumns: hasInstallmentRate ? 6 : 5,
                containerSelector: '[data-report-table="true"]',
                onCustomClone: (_doc, clonedReport) => {
                    clonedReport.querySelectorAll<HTMLElement>('.flex-col').forEach(el => {
                        el.style.flexDirection = 'row';
                        el.style.alignItems = 'center';
                        el.style.justifyContent = 'space-between';
                    });
                }
            });

            if (!canvas) throw new Error('Không thể khởi tạo canvas');

            if (action === 'DOWNLOAD') {
                const fileName = buildReportImageFileName(
                    'Bao_Cao_Thang',
                    selectedStore,
                    `T${selectedMonth}_${selectedYear}`
                );
                const success = await downloadReportCanvas(canvas, fileName);
                if (success) showToast('Đã tải ảnh báo cáo tháng về thiết bị!');
                else throw new Error('Không thể lưu file ảnh');
            } else {
                const success = await copyReportCanvasToClipboard(canvas);
                if (success) {
                    showToast('Đã copy ảnh báo cáo vào clipboard! (Ctrl + V)');
                } else {
                    showToast('Trình duyệt chặn copy ảnh, vui lòng dùng TẢI ẢNH!', 'error');
                }
            }
        } catch (err: any) {
            console.error('Lỗi khi xuất ảnh Tab Thi Đua:', err);
            showToast('Có lỗi xảy ra khi tạo ảnh báo cáo!', 'error');
        } finally {
            setIsProcessingImg(false);
        }
    };

    // Đăng ký hàm xuất ảnh với parent page
    useEffect(() => {
        if (onRegisterExportHandler) {
            onRegisterExportHandler(handleCaptureAction);
        }
    }, [onRegisterExportHandler, handleCaptureAction]);

    // 6. TỔNG HỢP CHỈ SỐ KPI CHI TIẾT (HỖ TRỢ CẢ ĐƠN ST & TOÀN CỤM)
    const kpiSummary = useMemo(() => {
        if (!currentRecord) return null;

        const passedDays = Number(currentRecord.passedDays) || 0;
        const totalDays = Number(currentRecord.totalDays) || 30;
        const baseActual = Number(currentRecord.revenueActual) || 0;
        const baseTarget = Number(currentRecord.revenueTarget) || 0;
        const baseInstallment = Number(currentRecord.revenueInstallment) || 0;
        const baseInstallmentRate = Number(currentRecord.installmentRate) || 0;
        const basePctHt = baseTarget > 0 ? (baseActual / baseTarget) * 100 : 0;
        const basePctDk = typeof currentRecord.forecastCompletionRate === 'number'
            ? currentRecord.forecastCompletionRate
            : basePctHt;

        if (!isAllMode) {
            const ext = extractStoreRevenueDetailsWithReal(currentRecord.rawRevenue, currentRecord.storeName);
            const revQd = ext?.revenueQd || baseActual;
            const revTarget = ext?.targetQd || ext?.revenueTarget || baseTarget;
            const pctHt = ext?.pctTarget ?? (revTarget > 0 ? (revQd / revTarget) * 100 : basePctHt);
            const pctDk = ext?.pctDk ?? basePctDk;
            const forecastRev = ext?.forecastRevenue ?? (revTarget > 0 && pctDk > 0
                ? (pctDk / 100) * revTarget
                : (passedDays > 0 ? (revQd / passedDays) * totalDays : revQd));
            const instQd = ext?.installmentQd ?? (baseInstallment > 0 ? baseInstallment : undefined);
            const instRate = ext?.installmentRate ?? (baseInstallmentRate > 0 ? baseInstallmentRate : (revQd > 0 && instQd !== undefined ? (instQd / revQd) * 100 : 0));

            return {
                revenueQd: revQd,
                revenueTarget: revTarget,
                forecastRevenue: forecastRev,
                pctHt,
                pctDk,
                installmentQd: instQd,
                directQd: ext?.directQd,
                returnQd: ext?.returnQd,
                loanQd: ext?.loanQd,
                installmentRate: instRate,
                tlpvtc: ext?.tlpvtc,
                ssg: ext?.ssg,
                pctGrowth: ext?.pctGrowth,
                avg3Months: ext?.avg3Months ?? 0,
                storeBreakdowns: [] as Array<{
                    storeName: string;
                    shortName: string;
                    revenueQd: number;
                    sharePct: number;
                    forecastRevenue: number;
                    pctDk: number;
                    ssg?: number;
                    tlpvtc?: number;
                }>
            };
        }

        const memberStores = recordsInActiveDay.filter(r => {
            const sName = getShortStoreName(r.storeName);
            if (sName === 'Tổng' || /^(tổng|tong)/i.test(r.storeName)) return false;
            return isAdmin || canAccessStore(r.storeName) || canAccessStore(sName);
        });

        let sumInstQd = 0;
        let hasInstQd = false;
        let sumDirectQd = 0;
        let hasDirectQd = false;
        let sumReturnQd = 0;
        let hasReturnQd = false;
        let sumLoanQd = 0;
        let hasLoanQd = false;
        let sumForecast = 0;
        let sumAvg3M = 0;

        let tlpvtcWeighted = 0;
        let tlpvtcWeight = 0;
        let ssgWeighted = 0;
        let ssgWeight = 0;
        let growthWeighted = 0;
        let growthWeight = 0;

        const rawBreakdowns = memberStores.map(r => {
            const ext = extractStoreRevenueDetailsWithReal(r.rawRevenue, r.storeName);
            const sRevQd = ext?.revenueQd || Number(r.revenueActual) || 0;
            const sTarget = ext?.targetQd || ext?.revenueTarget || Number(r.revenueTarget) || 0;
            const sPctDk = ext?.pctDk ?? (typeof r.forecastCompletionRate === 'number'
                ? r.forecastCompletionRate
                : (sTarget > 0 ? (sRevQd / sTarget) * 100 : 0));
            const sForecast = ext?.forecastRevenue ?? (sTarget > 0 && sPctDk > 0
                ? (sPctDk / 100) * sTarget
                : (passedDays > 0 ? (sRevQd / passedDays) * totalDays : sRevQd));

            const sInst = ext?.installmentQd ?? (Number(r.revenueInstallment) > 0 ? Number(r.revenueInstallment) : undefined);
            if (sInst !== undefined) {
                sumInstQd += sInst;
                hasInstQd = true;
            }
            if (ext?.directQd !== undefined) {
                sumDirectQd += ext.directQd;
                hasDirectQd = true;
            }
            if (ext?.returnQd !== undefined) {
                sumReturnQd += ext.returnQd;
                hasReturnQd = true;
            }
            if (ext?.loanQd !== undefined) {
                sumLoanQd += ext.loanQd;
                hasLoanQd = true;
            }
            sumForecast += sForecast;
            if (ext?.avg3Months) sumAvg3M += ext.avg3Months;

            const weight = sRevQd > 0 ? sRevQd : 1;
            if (ext?.tlpvtc !== undefined) {
                tlpvtcWeighted += ext.tlpvtc * weight;
                tlpvtcWeight += weight;
            }
            if (ext?.ssg !== undefined) {
                ssgWeighted += ext.ssg * weight;
                ssgWeight += weight;
            }
            if (ext?.pctGrowth !== undefined) {
                growthWeighted += ext.pctGrowth * weight;
                growthWeight += weight;
            }

            return {
                storeName: r.storeName,
                shortName: getShortStoreName(r.storeName),
                revenueQd: sRevQd,
                forecastRevenue: sForecast,
                pctDk: sPctDk,
                ssg: ext?.ssg,
                tlpvtc: ext?.tlpvtc
            };
        });

        const totalRevQd = baseActual > 0 ? baseActual : rawBreakdowns.reduce((s, x) => s + x.revenueQd, 0);
        const storeBreakdowns = rawBreakdowns
            .map(s => ({
                ...s,
                sharePct: totalRevQd > 0 ? (s.revenueQd / totalRevQd) * 100 : 0
            }))
            .sort((a, b) => b.revenueQd - a.revenueQd);

        const finalForecast = sumForecast > 0
            ? sumForecast
            : (baseTarget > 0 && basePctDk > 0 ? (basePctDk / 100) * baseTarget : (passedDays > 0 ? (totalRevQd / passedDays) * totalDays : totalRevQd));

        return {
            revenueQd: totalRevQd,
            revenueTarget: baseTarget,
            forecastRevenue: finalForecast,
            pctHt: basePctHt,
            pctDk: basePctDk,
            installmentQd: hasInstQd ? sumInstQd : (baseInstallment > 0 ? baseInstallment : undefined),
            directQd: hasDirectQd ? sumDirectQd : undefined,
            returnQd: hasReturnQd ? sumReturnQd : undefined,
            loanQd: hasLoanQd ? sumLoanQd : undefined,
            installmentRate: baseInstallmentRate > 0 ? baseInstallmentRate : (totalRevQd > 0 && hasInstQd ? (sumInstQd / totalRevQd) * 100 : 0),
            tlpvtc: tlpvtcWeight > 0 ? tlpvtcWeighted / tlpvtcWeight : undefined,
            ssg: ssgWeight > 0 ? ssgWeighted / ssgWeight : undefined,
            pctGrowth: growthWeight > 0 ? growthWeighted / growthWeight : undefined,
            avg3Months: sumAvg3M,
            storeBreakdowns
        };
    }, [currentRecord, isAllMode, recordsInActiveDay, isAdmin, canAccessStore]);

    if (!currentRecord || !kpiSummary) {
        return (
            <div className="bg-white p-12 sm:p-16 rounded-3xl border border-slate-200 text-center space-y-4 shadow-sm">
                <div className="w-14 h-14 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
                    <AlertCircle className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="max-w-md mx-auto space-y-1.5">
                    <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">
                        Chưa có dữ liệu thi đua tháng {selectedMonth}/{selectedYear}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                        Phạm vi {selectedStore !== 'all' ? `ST ${selectedStore}` : 'toàn cụm'} chưa ghi nhận bản ghi thi đua thực tế nào trong kỳ này.
                    </p>
                </div>
            </div>
        );
    }

    const progressBarWidth = Math.min(100, Math.max(0, kpiSummary.pctHt));
    const dkToneClass = kpiSummary.pctDk >= 100
        ? 'text-emerald-700'
        : kpiSummary.pctDk >= 80
            ? 'text-amber-700'
            : 'text-rose-700';
    const dkBadgeClass = kpiSummary.pctDk >= 100
        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
        : kpiSummary.pctDk >= 80
            ? 'bg-amber-100 text-amber-800 border-amber-200'
            : 'bg-rose-100 text-rose-800 border-rose-200';
    const dkLabel = kpiSummary.pctDk >= 100 ? 'Vượt đích' : kpiSummary.pctDk >= 80 ? 'Cận đích' : 'Cần tăng tốc';

    return (
        <div className="space-y-4">
            {/* VÙNG CHỤP ẢNH BÁO CÁO (BANNER + KHỐI KPI 3 TẦNG + BẢNG 24 NGÀNH HÀNG) */}
            <div
                ref={reportRef}
                data-capture-target="true"
                data-report-table="true"
                className="space-y-4 bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-sm font-avo report-table"
            >
                {/* 1. BANNER TIÊU ĐỀ BÁO CÁO */}
                <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-4 sm:p-5 rounded-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <Store className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
                            <h2 className="font-black text-sm sm:text-base tracking-wide uppercase">
                                {currentRecord.storeName}
                            </h2>
                        </div>
                        <p className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                            <span>Số liệu ngày: <b className="text-amber-300 font-mono tabular-nums">{formatDate(currentRecord.reportDate)}</b></span>
                            <span className="hidden sm:inline text-slate-500" aria-hidden="true">•</span>
                            <span>Tiến độ ngày: <b className="text-white font-mono tabular-nums">{currentRecord.passedDays}/{currentRecord.totalDays} ngày</b></span>
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 px-3 py-1.5 rounded-lg text-xs font-black tracking-wider uppercase">
                            Kỳ Tháng {selectedMonth}/{selectedYear}
                        </span>
                    </div>
                </div>

                {/* 2. KHỐI KPI TỔNG HỢP 3 TẦNG */}
                <div className="space-y-2.5 sm:space-y-3">
                    {/* TẦNG 1: HERO DOANH THU QĐ (2/3) + TIẾN ĐỘ & DỰ KIẾN (1/3) */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        {/* Thẻ 1 (Hero): Doanh Thu QĐ & Cơ Cấu */}
                        <div className="sm:col-span-2 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                        <Coins className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                        <span>Doanh Thu QĐ</span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 tabular-nums tracking-tight">
                                        {formatValue(kpiSummary.revenueQd)}
                                    </div>
                                </div>
                                <div className="text-right space-y-0.5 shrink-0">
                                    <div className="text-[11px] text-slate-600 tabular-nums">
                                        Target: <b className="text-slate-900 font-bold">{formatValue(kpiSummary.revenueTarget)}</b>
                                    </div>
                                    <div className="text-[11px] text-slate-600 tabular-nums">
                                        DT Dự kiến: <b className="text-blue-800 font-bold">{formatValue(kpiSummary.forecastRevenue)}</b>
                                    </div>
                                </div>
                            </div>

                            {/* Thanh tiến độ HT Target */}
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden" aria-hidden="true">
                                <div
                                    className={`h-full rounded-full transition-all ${kpiSummary.pctDk >= 100 ? 'bg-emerald-600' : kpiSummary.pctDk >= 80 ? 'bg-amber-500' : 'bg-blue-600'}`}
                                    style={{ width: `${progressBarWidth}%` }}
                                />
                            </div>

                            {/* Dải 4 chip cơ cấu DTQĐ */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                                <div className="bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between gap-1.5">
                                    <span className="text-[10px] font-semibold text-slate-600 truncate">Trả góp QĐ</span>
                                    <span className="text-xs font-black text-slate-900 tabular-nums shrink-0">
                                        {kpiSummary.installmentQd !== undefined ? formatValue(kpiSummary.installmentQd) : '—'}
                                    </span>
                                </div>
                                <div className="bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between gap-1.5">
                                    <span className="text-[10px] font-semibold text-slate-600 truncate">Trả thẳng QĐ</span>
                                    <span className="text-xs font-black text-slate-900 tabular-nums shrink-0">
                                        {kpiSummary.directQd !== undefined ? formatValue(kpiSummary.directQd) : '—'}
                                    </span>
                                </div>
                                <div className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 ${(kpiSummary.returnQd || 0) > 0 ? 'bg-amber-50 border-amber-200' : 'bg-white border-slate-200'}`}>
                                    <span className={`text-[10px] font-semibold truncate ${(kpiSummary.returnQd || 0) > 0 ? 'text-amber-800' : 'text-slate-600'}`}>Nhập trả QĐ</span>
                                    <span className={`text-xs font-black tabular-nums shrink-0 ${(kpiSummary.returnQd || 0) > 0 ? 'text-amber-900' : 'text-slate-500'}`}>
                                        {kpiSummary.returnQd !== undefined ? formatValue(kpiSummary.returnQd) : '—'}
                                    </span>
                                </div>
                                <div className="bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 flex items-center justify-between gap-1.5">
                                    <span className="text-[10px] font-semibold text-slate-600 truncate">Khoản vay QĐ</span>
                                    <span className={`text-xs font-black tabular-nums shrink-0 ${(kpiSummary.loanQd || 0) > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
                                        {kpiSummary.loanQd !== undefined ? formatValue(kpiSummary.loanQd) : '—'}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Thẻ 2: Tiến Độ & Dự Kiến */}
                        <div className="bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3 sm:block sm:space-y-2.5">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                        <Target className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                        <span>% HT Dự Kiến</span>
                                    </span>
                                    <span className={`hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-md border ${dkBadgeClass}`}>
                                        {dkLabel}
                                    </span>
                                </div>
                                <div className={`text-2xl font-black mt-1 tabular-nums tracking-tight ${dkToneClass}`}>
                                    {kpiSummary.pctDk.toFixed(1)}%
                                </div>
                            </div>
                            <div className="text-right sm:text-left space-y-1 sm:pt-2 sm:border-t sm:border-slate-200">
                                <div className="text-[11px] text-slate-600 flex items-center justify-end sm:justify-between gap-2">
                                    <span>% HT Target:</span>
                                    <b className="text-slate-900 font-black tabular-nums">{kpiSummary.pctHt.toFixed(1)}%</b>
                                </div>
                                <div className="text-[11px] text-slate-600 flex items-center justify-end sm:justify-between gap-2">
                                    <span>Tiến độ ngày:</span>
                                    <b className="text-slate-800 font-bold tabular-nums">{currentRecord.passedDays}/{currentRecord.totalDays} ngày</b>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* TẦNG 2: HÀNG KPI VẬN HÀNH & TĂNG TRƯỞNG */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                        {/* Thẻ 3: Trả Chậm & TLPVTC */}
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-purple-800 uppercase tracking-wider truncate">
                                    <Award className="w-3.5 h-3.5 text-purple-700 shrink-0" aria-hidden="true" />
                                    <span>Trả Chậm & TLPVTC</span>
                                </div>
                                <div className="text-base sm:text-lg font-black text-slate-900 mt-0.5 tabular-nums">
                                    {kpiSummary.installmentRate > 0 ? `${kpiSummary.installmentRate.toFixed(1)}%` : '—'}
                                    <span className="text-[11px] font-bold text-slate-500 ml-1.5">
                                        ({kpiSummary.installmentQd !== undefined ? formatValue(kpiSummary.installmentQd) : '—'})
                                    </span>
                                </div>
                            </div>
                            <div className="text-right shrink-0">
                                <div className="text-[10px] font-bold text-slate-500 uppercase">TLPVTC</div>
                                <div className="text-sm font-black text-purple-800 tabular-nums mt-0.5">
                                    {kpiSummary.tlpvtc !== undefined ? `${kpiSummary.tlpvtc.toFixed(1)}%` : '—'}
                                </div>
                            </div>
                        </div>

                        {/* Thẻ 4: Tăng Trưởng (SSG & % TT) */}
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-slate-600 uppercase tracking-wider truncate">
                                    <TrendingUp className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                    <span>Tăng Trưởng SSG</span>
                                </div>
                                <div className="mt-0.5 flex items-center gap-1">
                                    {kpiSummary.ssg !== undefined ? (
                                        <span className={`inline-flex items-center gap-0.5 text-base sm:text-lg font-black tabular-nums ${kpiSummary.ssg >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                            {kpiSummary.ssg >= 0 ? (
                                                <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            ) : (
                                                <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            )}
                                            {kpiSummary.ssg >= 0 ? '+' : ''}{kpiSummary.ssg.toFixed(1)}%
                                        </span>
                                    ) : (
                                        <span className="text-base sm:text-lg font-black text-slate-400 tabular-nums">—</span>
                                    )}
                                </div>
                            </div>
                            <div className="text-right shrink-0 space-y-0.5">
                                <div className="text-[10px] text-slate-600 tabular-nums">
                                    % TT DT: <b className="text-slate-900">{kpiSummary.pctGrowth !== undefined ? `${kpiSummary.pctGrowth >= 0 ? '+' : ''}${kpiSummary.pctGrowth.toFixed(1)}%` : '—'}</b>
                                </div>
                                <div className="text-[10px] text-slate-600 tabular-nums">
                                    TB 3T: <b className="text-slate-900">{kpiSummary.avg3Months > 0 ? formatValue(kpiSummary.avg3Months) : '—'}</b>
                                </div>
                            </div>
                        </div>

                        {/* Thẻ 5: Thi Đua Đạt DK */}
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-slate-600 uppercase tracking-wider truncate">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                    <span>Thi Đua Đạt DK</span>
                                </div>
                                <div className="text-base sm:text-lg font-black text-emerald-700 mt-0.5 tabular-nums">
                                    {emulationStats.passed}/{emulationStats.total}
                                    <span className="text-[11px] font-semibold text-slate-500 ml-1.5">ngành hàng</span>
                                </div>
                            </div>
                            <div className="text-right shrink-0">
                                <div className="text-[10px] font-bold text-slate-500 uppercase">Tỷ lệ đạt</div>
                                <div className="text-sm font-black text-emerald-700 tabular-nums mt-0.5">
                                    {emulationStats.passRate}%
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* TẦNG 3: DẢI TỶ TRỌNG ĐÓNG GÓP ST (CHỈ HIỆN KHI XEM TOÀN CỤM >= 2 ST) */}
                    {isAllMode && kpiSummary.storeBreakdowns.length > 1 && (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                    <Layers className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                    <span>Tỷ Trọng Đóng Góp Theo ST</span>
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                                    {kpiSummary.storeBreakdowns.length} ST thành viên
                                </span>
                            </div>

                            {/* Thanh tỷ trọng cụm */}
                            <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200 flex" aria-hidden="true">
                                {kpiSummary.storeBreakdowns.map((st, idx) => {
                                    const barColors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-500', 'bg-purple-600'];
                                    return (
                                        <div
                                            key={st.storeName}
                                            className={`h-full ${barColors[idx % barColors.length]}`}
                                            style={{ width: `${Math.max(0, st.sharePct)}%` }}
                                        />
                                    );
                                })}
                            </div>

                            {/* Danh sách ST gọn */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {kpiSummary.storeBreakdowns.map((st, idx) => {
                                    const dotColors = ['bg-blue-600', 'bg-emerald-600', 'bg-amber-500', 'bg-purple-600'];
                                    return (
                                        <div
                                            key={st.storeName}
                                            className="bg-white px-2.5 py-2 rounded-lg border border-slate-200 flex items-center justify-between gap-2"
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={`w-2 h-2 rounded-full shrink-0 ${dotColors[idx % dotColors.length]}`} aria-hidden="true" />
                                                <span className="text-xs font-bold text-slate-800 truncate" title={st.storeName}>
                                                    {st.shortName}
                                                </span>
                                                <span className="text-[10px] font-black text-blue-800 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded tabular-nums shrink-0">
                                                    {st.sharePct.toFixed(1)}%
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2.5 text-[11px] tabular-nums shrink-0">
                                                <span className="font-black text-slate-900">{formatValue(st.revenueQd)}</span>
                                                <span className={`font-bold ${st.pctDk >= 100 ? 'text-emerald-700' : st.pctDk >= 80 ? 'text-amber-700' : 'text-rose-700'}`}>
                                                    {st.pctDk.toFixed(1)}% DK
                                                </span>
                                                {st.ssg !== undefined && (
                                                    <span className={`font-bold ${st.ssg >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                        {st.ssg >= 0 ? '+' : ''}{st.ssg.toFixed(1)}%
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {/* 3. BẢNG KẾT QUẢ THI ĐUA (NÂNG CẤP TIÊU ĐỀ NỔI BẬT & CÓ CỜ IGNORE BỘ LỌC KHI CHỤP ẢNH) */}
                <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                    {/* KHỐI TIÊU ĐỀ BẢNG NỔI BẬT */}
                    <div className="p-3.5 bg-gradient-to-r from-blue-700 to-blue-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 shadow-inner shrink-0">
                                <Trophy className="w-4 h-4 fill-amber-300" aria-hidden="true" />
                            </div>
                            <div>
                                <h3 className="font-extrabold text-sm sm:text-base tracking-wide uppercase flex items-center gap-1.5">
                                    <span>Bảng Thi Đua Chi Tiết {isAllMode ? '(Toàn Cụm)' : ''}</span>
                                </h3>
                                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                                    Lũy kế tính đến hết ngày {formatDate(currentRecord.reportDate)}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="text-xs font-black uppercase bg-amber-400 text-slate-950 px-3 py-1 rounded-lg shadow-sm border border-amber-300 tabular-nums">
                                {emulationRowList.length} NH THI ĐUA
                            </span>
                        </div>
                    </div>

                    {/* KHỐI BỘ LỌC TRẠNG THÁI & SẮP XẾP - TỰ ĐỘNG BỊ LOẠI BỎ TRONG ẢNH CHỤP */}
                    <div
                        data-html2canvas-ignore="true"
                        className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                    >
                        <div className="flex items-center gap-1.5 text-slate-600 font-bold uppercase text-[11px]">
                            <Filter className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                            <span>Bộ lọc bảng:</span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 min-h-[34px] shadow-sm">
                                <Filter className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                                <select
                                    id="monthly-status-filter"
                                    name="statusFilter"
                                    aria-label="Lọc theo trạng thái thi đua"
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs"
                                >
                                    <option value="all">Tất cả trạng thái</option>
                                    <option value="passed">Chỉ mục ĐẠT (≥100%)</option>
                                    <option value="failed">Chỉ mục CHƯA ĐẠT (&lt;100%)</option>
                                </select>
                            </div>

                            <div className="flex items-center gap-1.5 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 min-h-[34px] shadow-sm">
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                                <select
                                    id="monthly-sort-order"
                                    name="sortOrder"
                                    aria-label="Sắp xếp bảng thi đua"
                                    value={sortOrder}
                                    onChange={(e) => setSortOrder(e.target.value)}
                                    className="bg-transparent font-bold text-slate-800 outline-none cursor-pointer text-xs"
                                >
                                    <option value="pct-desc">% Tiến độ DK giảm dần</option>
                                    <option value="pct-asc">% Tiến độ DK tăng dần</option>
                                    <option value="pctHT-desc">% Hoàn thành (%HT) giảm dần</option>
                                    <option value="pctHT-asc">% Hoàn thành (%HT) tăng dần</option>
                                    <option value="remaining-desc">Mục tiêu còn lại giảm dần</option>
                                    <option value="remaining-asc">Mục tiêu còn lại tăng dần</option>
                                    {isAllMode && <option value="store-asc">Sắp xếp theo ST</option>}
                                    <option value="name-asc">Sắp xếp theo Tên Thi Đua</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Gợi ý cuộn ngang trên mobile */}
                    <div
                        data-html2canvas-ignore="true"
                        className="px-3 py-1.5 bg-slate-100/80 border-b border-slate-200 text-[10px] font-semibold text-slate-600 md:hidden"
                    >
                        Vuốt ngang trên bảng để xem đầy đủ cột %HT, %DKHT và Còn lại
                    </div>

                    {/* BẢNG SỐ LIỆU CHI TIẾT */}
                    <div className="overflow-x-auto">
                        <table
                            data-report-table="true"
                            className="w-full text-xs text-left border-collapse font-avo report-table"
                            style={{ fontFamily: "'UTM Avo', 'UTM-Avo', sans-serif" }}
                        >
                            <thead>
                                <tr className="bg-slate-800 text-white uppercase text-[10px] font-black border-b border-slate-700">
                                    <th className="py-2 px-1.5 text-center w-8 whitespace-nowrap">#</th>
                                    {isAllMode && (
                                        <th className="py-2 px-2 text-left whitespace-nowrap">ST</th>
                                    )}
                                    <th className="py-2 px-2 sm:px-2.5 text-left">Thi đua</th>
                                    <th className="py-2 px-1.5 sm:px-2 text-right whitespace-nowrap">Target</th>
                                    <th className="py-2 px-1.5 sm:px-2 text-right whitespace-nowrap">Lũy Kế</th>
                                    <th className="py-2 px-1.5 text-center whitespace-nowrap" title="% Hoàn thành hiện tại: (Lũy kế / Target) * 100">%HT</th>
                                    <th className="py-2 px-1.5 text-center whitespace-nowrap" title="% Dự kiến hoàn thành cuối tháng theo nhịp bán">%DKHT</th>
                                    <th className="py-2 px-1.5 sm:px-2 text-right whitespace-nowrap" title="Mục tiêu thi đua còn lại: Target - Lũy kế">Còn lại</th>
                                    <th className="py-2 px-1.5 text-center w-12 whitespace-nowrap">Đánh giá</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                                {emulationRowList.length === 0 ? (
                                    <tr>
                                        <td colSpan={isAllMode ? 9 : 8} className="py-8 text-center text-slate-600">
                                            Không tìm thấy mục thi đua nào khớp với điều kiện lọc trong ngày {formatDate(currentRecord.reportDate)}.
                                        </td>
                                    </tr>
                                ) : (
                                    emulationRowList.map((row, idx) => {
                                        const isPass = row.pctDK >= 100;
                                        return (
                                            <tr key={row.id} className={isPass ? 'bg-[#f0fdf4] text-emerald-950' : 'bg-[#fff1f2] text-rose-950'}>
                                                <td className="py-1.5 px-1.5 text-center text-slate-700 font-bold tabular-nums whitespace-nowrap">
                                                    {idx + 1}
                                                </td>
                                                {isAllMode && (
                                                    <td className="py-1.5 px-2 font-bold text-slate-800 whitespace-nowrap text-left">
                                                        {row.storeName}
                                                    </td>
                                                )}
                                                <td className="py-1.5 px-2 sm:px-2.5 font-bold text-slate-900 text-left">
                                                    {row.label}
                                                </td>
                                                <td className="py-1.5 px-1.5 sm:px-2 text-right font-mono tabular-nums font-bold whitespace-nowrap">
                                                    {formatValue(row.target)}
                                                </td>
                                                <td className="py-1.5 px-1.5 sm:px-2 text-right font-mono tabular-nums font-bold text-blue-700 whitespace-nowrap">
                                                    {formatValue(row.actual)}
                                                </td>
                                                <td className="py-1.5 px-1.5 text-center font-mono tabular-nums font-bold whitespace-nowrap">
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.pctHT >= 100
                                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                                        : 'bg-slate-100 text-slate-800 border border-slate-300'
                                                        }`}>
                                                        {row.pctHT.toFixed(0)}%
                                                    </span>
                                                </td>
                                                <td className="py-1.5 px-1.5 text-center font-mono tabular-nums font-bold whitespace-nowrap">
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isPass ? 'bg-emerald-100 text-emerald-900 border border-emerald-300' : 'bg-rose-100 text-rose-900 border border-rose-300'
                                                        }`}>
                                                        {row.pctDK.toFixed(0)}%
                                                    </span>
                                                </td>
                                                <td className={`py-1.5 px-1.5 sm:px-2 text-right font-mono tabular-nums font-bold whitespace-nowrap ${row.remaining === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                    {formatRemainingTarget(row.remaining, false)}
                                                </td>
                                                <td className="py-1.5 px-1.5 text-center whitespace-nowrap align-middle">
                                                    {isPass ? (
                                                        <span
                                                            aria-label="Đạt"
                                                            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-emerald-700 text-white text-[11px] font-bold"
                                                        >
                                                            ✓
                                                        </span>
                                                    ) : (
                                                        <span
                                                            aria-label="Chưa đạt"
                                                            className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-rose-700 text-white text-[11px] font-bold"
                                                        >
                                                            ✕
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* KHỐI ĐÁNH GIÁ & TÓM TẮT THI ĐUA (NGOÀI VÙNG XUẤT ẢNH) */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-600" aria-hidden="true" />
                        <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                            Tóm Tắt Nhận Xét Thi Đua (Soạn Sẵn Gửi Messaging App)
                        </h3>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-bold">
                            {monthlyAssessmentTemplates.map(tmpl => (
                                <button
                                    key={tmpl.id}
                                    type="button"
                                    onClick={() => setSummaryMode(Number(tmpl.id))}
                                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer text-[11px] ${summaryMode === Number(tmpl.id) ? 'bg-white text-amber-900 font-black shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                                >
                                    {tmpl.title.split(':')[0]}
                                </button>
                            ))}
                        </div>

                        <button
                            type="button"
                            onClick={handleCopyText}
                            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
                        >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy Nhận Xét</span>
                        </button>
                    </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700 font-mono whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                    {summaryText}
                </div>
            </div>
        </div>
    );
}
