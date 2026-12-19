import React from 'react';
import { Ticket, CheckCircle2, Clock, AlertTriangle, Flame, Trash2 } from 'lucide-react';
import type { VoucherItem, VoucherHoardingAlert, VoucherCampaignStatusConfig } from '../types';
import { isCampaignEndedOrHidden } from '../services/voucherService';

interface Props {
    vouchers: VoucherItem[];
    hoardingAlerts: VoucherHoardingAlert[];
    campaignStatuses?: Record<string, VoucherCampaignStatusConfig>;
    onFilterExpired?: () => void;
    onOpenCleanModal?: () => void;
}

export default function VoucherAdminStats({ vouchers, hoardingAlerts, campaignStatuses, onFilterExpired, onOpenCleanModal }: Props) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const total = vouchers.length;

    const isArchived = (cName: string, denom?: number, programCode?: string) => {
        return isCampaignEndedOrHidden(campaignStatuses, cName, denom, programCode);
    };

    // Mã khả dụng (chưa cấp và chưa quá hạn của các chương trình đang hoạt động)
    const available = vouchers.filter(v => v.status === 'AVAILABLE' && (!v.expires_at || v.expires_at >= todayStr) && !isArchived(v.campaign_name, v.denomination, v.program_code)).length;
    const claimed = vouchers.filter(v => v.status === 'CLAIMED').length;

    // Mã đã quá hạn trong các chương trình ĐANG HOẠT ĐỘNG (cần xử lý)
    const activeExpiredVouchers = vouchers.filter(v => Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED') && !isArchived(v.campaign_name, v.denomination, v.program_code));
    const expiredCount = activeExpiredVouchers.length;
    const expiredValue = activeExpiredVouchers.reduce((sum, v) => sum + (Number(v.denomination) || 0), 0);

    // Mã quá hạn đã được ẩn hoặc kết thúc an toàn trong các chương trình lưu trữ
    const hiddenExpiredCount = vouchers.filter(v => Boolean(v.expires_at && v.expires_at < todayStr && v.status !== 'USED') && isArchived(v.campaign_name, v.denomination, v.program_code)).length;

    const criticalAlerts = hoardingAlerts.filter(a => a.risk_level === 'CRITICAL').length;
    const warningAlerts = hoardingAlerts.filter(a => a.risk_level === 'WARNING').length;

    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
            {/* 1. Tổng kho */}
            <div className="bg-blue-50/80 rounded-2xl p-3 sm:p-3.5 border-2 border-blue-300 shadow-sm">
                <div className="flex items-center justify-between text-blue-900 mb-1">
                    <span className="text-[10.5px] font-black uppercase tracking-wider">Tổng Kho</span>
                    <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Ticket className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono text-blue-950">
                    {total.toLocaleString('vi-VN')}
                </div>
                <div className="text-[10px] text-blue-800 font-semibold mt-0.5">
                    Tất cả chương trình
                </div>
            </div>

            {/* 2. Khả dụng (chưa cấp và còn hạn) */}
            <div className="bg-emerald-50/80 rounded-2xl p-3 sm:p-3.5 border-2 border-emerald-300 shadow-sm">
                <div className="flex items-center justify-between text-emerald-900 mb-1">
                    <span className="text-[10.5px] font-black uppercase tracking-wider">Khả Dụng</span>
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono text-emerald-900">
                    {available.toLocaleString('vi-VN')}
                </div>
                <div className="text-[10px] text-emerald-800 font-bold mt-0.5">
                    {total > 0 ? Math.round((available / total) * 100) : 0}% khả dụng
                </div>
            </div>

            {/* 3. Đang giữ */}
            <div className="bg-amber-50/80 rounded-2xl p-3 sm:p-3.5 border-2 border-amber-400 shadow-sm">
                <div className="flex items-center justify-between text-amber-950 mb-1">
                    <span className="text-[10.5px] font-black uppercase tracking-wider">Đã Cấp (Đang Giữ)</span>
                    <div className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                </div>
                <div className="text-xl sm:text-2xl font-black font-mono text-amber-900">
                    {claimed.toLocaleString('vi-VN')}
                </div>
                <div className="text-[10px] text-amber-900 font-bold mt-0.5">
                    Chưa xác nhận dùng: {claimed}
                </div>
            </div>

            {/* 4. Mã Hết Hạn / Cần Dọn Kho */}
            <div className={`rounded-2xl p-3 sm:p-3.5 border-2 shadow-sm transition ${expiredCount > 0
                ? 'bg-rose-50/90 border-rose-400 text-rose-950'
                : 'bg-slate-50 border-slate-300 text-slate-700'
                }`}>
                <div className="flex items-center justify-between text-slate-700 mb-1">
                    <span className={`text-[10.5px] font-black uppercase tracking-wider ${expiredCount > 0 ? 'text-rose-800' : ''}`}>
                        Quá Hạn (Cần Dọn)
                    </span>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${expiredCount > 0 ? 'bg-rose-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                </div>
                <div className="flex items-baseline justify-between gap-1">
                    <div className={`text-xl sm:text-2xl font-black font-mono ${expiredCount > 0 ? 'text-rose-600' : 'text-slate-600'}`}>
                        {expiredCount.toLocaleString('vi-VN')}
                    </div>
                    {expiredCount > 0 && onOpenCleanModal && (
                        <button
                            type="button"
                            onClick={onOpenCleanModal}
                            className="text-[10px] font-black bg-rose-600 hover:bg-rose-700 text-white px-2 py-0.5 rounded-md cursor-pointer transition shadow-sm"
                            title="Mở bảng làm sạch kho mã hết hạn"
                        >
                            Làm sạch
                        </button>
                    )}
                </div>
                <div className="flex items-center justify-between text-[10px] mt-0.5">
                    <span className={expiredCount > 0 ? 'text-rose-700 font-bold' : 'text-slate-500'}>
                        {expiredCount > 0
                            ? `${(expiredValue / 1000).toLocaleString('vi-VN')}k tồn chết`
                            : hiddenExpiredCount > 0
                            ? `Đã lưu trữ ${hiddenExpiredCount} mã cũ`
                            : 'Kho sạch, 0 mã hết hạn'}
                    </span>
                    {expiredCount > 0 && onFilterExpired && (
                        <button
                            type="button"
                            onClick={onFilterExpired}
                            className="text-rose-700 underline font-black hover:text-rose-900 cursor-pointer"
                        >
                            Xem mã
                        </button>
                    )}
                </div>
            </div>

            {/* 5. Cảnh báo đầu cơ */}
            <div className={`rounded-2xl p-3 sm:p-3.5 border-2 shadow-sm col-span-2 sm:col-span-1 ${criticalAlerts > 0 ? 'border-rose-400 bg-rose-50/70 text-rose-950' : 'bg-violet-50/70 border-violet-300 text-violet-950'
                }`}>
                <div className="flex items-center justify-between text-slate-700 mb-1">
                    <span className="text-[10.5px] font-black uppercase tracking-wider">Cảnh Báo Đầu Cơ</span>
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${criticalAlerts > 0 ? 'bg-rose-600 text-white' : 'bg-violet-600 text-white'}`}>
                        {criticalAlerts > 0 ? (
                            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                    </div>
                </div>
                <div className="flex items-baseline gap-1.5">
                    <span className="text-xl sm:text-2xl font-black font-mono text-rose-600">
                        {criticalAlerts}
                    </span>
                    <span className="text-xs text-amber-800 font-bold">
                        (+{warningAlerts} chú ý)
                    </span>
                </div>
                <div className="text-[10px] text-slate-600 mt-0.5">
                    {criticalAlerts > 0 ? 'Phát hiện lấy mã liên tiếp' : 'Không có bất thường lớn'}
                </div>
            </div>
        </div>
    );
}
