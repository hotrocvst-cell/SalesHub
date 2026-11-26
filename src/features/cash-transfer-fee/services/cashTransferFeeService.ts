import { supabase } from '../../../core/lib/supabase';
import type { CashTransferFeeConfig, CashTransferType, FeeCalculationResult } from '../types';

const CACHE_KEY = 'saleshub_cash_transfer_fee_config_v1';

export const DEFAULT_CASH_TRANSFER_FEE_CONFIG: CashTransferFeeConfig = {
    id: 'default',
    min_amount: 50000,
    max_amount: 20000000,
    deposit_rate: 0.0033,
    deposit_min_fee: 11000,
    deposit_max_fee: 22000,
    vpbank_threshold: 2000000,
    vpbank_under_threshold_fee: 2000,
    withdraw_tiers: [
        { maxAmount: 5000000, fee: 3300, label: 'Dưới 5 triệu' },
        { maxAmount: 10000000, fee: 6600, label: 'Từ 5 triệu đến dưới 10 triệu' },
        { maxAmount: 15000000, fee: 9900, label: 'Từ 10 triệu đến dưới 15 triệu' },
        { maxAmount: 20000001, fee: 13200, label: 'Từ 15 triệu đến 20 triệu' }
    ],
    effective_date: '01/05/2025'
};

export const CASH_TRANSFER_FEE_SQL_DDL = `-- BẢNG CẤU HÌNH BIỂU PHÍ NẠP RÚT TIỀN SALESHUB
CREATE TABLE IF NOT EXISTS public.cash_transfer_fee_configs (
    id VARCHAR(50) PRIMARY KEY,
    min_amount NUMERIC DEFAULT 50000,
    max_amount NUMERIC DEFAULT 20000000,
    deposit_rate NUMERIC DEFAULT 0.0033,
    deposit_min_fee NUMERIC DEFAULT 11000,
    deposit_max_fee NUMERIC DEFAULT 22000,
    vpbank_threshold NUMERIC DEFAULT 2000000,
    vpbank_under_threshold_fee NUMERIC DEFAULT 2000,
    withdraw_tiers JSONB DEFAULT '[]'::jsonb,
    effective_date VARCHAR(30) DEFAULT '01/05/2025',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.cash_transfer_fee_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Cho phep doc/ghi cash_transfer_fee_configs" ON public.cash_transfer_fee_configs;
CREATE POLICY "Cho phep doc/ghi cash_transfer_fee_configs"
    ON public.cash_transfer_fee_configs FOR ALL USING (true) WITH CHECK (true);
`;

export function calculateCashTransferFee(
    amount: number,
    type: CashTransferType,
    isVpbank: boolean,
    config: CashTransferFeeConfig
): FeeCalculationResult {
    if (!amount || isNaN(amount)) {
        return { isValid: false, fee: 0, totalTransaction: 0, isFreeVpbank: false };
    }

    if (amount < config.min_amount || amount > config.max_amount) {
        return {
            isValid: false,
            errorMessage: `Số tiền giao dịch phải từ ${config.min_amount.toLocaleString('vi-VN')}đ đến ${config.max_amount.toLocaleString('vi-VN')}đ`,
            fee: 0,
            totalTransaction: 0,
            isFreeVpbank: false
        };
    }

    let fee = 0;
    let isFreeVpbank = false;

    if (type === 'deposit') {
        if (isVpbank) {
            if (amount >= config.vpbank_threshold) {
                fee = 0;
                isFreeVpbank = true;
            } else {
                fee = config.vpbank_under_threshold_fee;
            }
        } else {
            const rawFee = Math.round(amount * config.deposit_rate);
            fee = Math.min(config.deposit_max_fee, Math.max(config.deposit_min_fee, rawFee));
        }
        return {
            isValid: true,
            fee,
            totalTransaction: amount + fee,
            isFreeVpbank
        };
    }

    // Rút tiền: bậc thang theo khoảng
    const sortedTiers = [...(config.withdraw_tiers || DEFAULT_CASH_TRANSFER_FEE_CONFIG.withdraw_tiers)].sort(
        (a, b) => a.maxAmount - b.maxAmount
    );
    const matched = sortedTiers.find(t => amount < t.maxAmount) || sortedTiers[sortedTiers.length - 1];
    fee = matched ? matched.fee : 0;

    return {
        isValid: true,
        fee,
        // Rút tiền: phí trừ trực tiếp trên TK khách, tiền mặt chi cho khách vẫn bằng đúng số tiền cần rút
        totalTransaction: amount,
        isFreeVpbank: false
    };
}

export async function fetchCashTransferFeeConfig(): Promise<{
    config: CashTransferFeeConfig;
    storageType: 'cloud' | 'local';
    tableReady: boolean;
}> {
    let localCfg: CashTransferFeeConfig | null = null;
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (raw) localCfg = JSON.parse(raw);
    } catch { }

    try {
        const { data, error } = await supabase
            .from('cash_transfer_fee_configs')
            .select('*')
            .eq('id', 'default')
            .maybeSingle();

        if (error) {
            const isMissing = error.code === 'PGRST205' || error.message?.includes('schema cache');
            return {
                config: localCfg || DEFAULT_CASH_TRANSFER_FEE_CONFIG,
                storageType: 'local',
                tableReady: !isMissing
            };
        }

        if (!data) {
            return {
                config: localCfg || DEFAULT_CASH_TRANSFER_FEE_CONFIG,
                storageType: 'cloud',
                tableReady: true
            };
        }

        const merged: CashTransferFeeConfig = {
            ...DEFAULT_CASH_TRANSFER_FEE_CONFIG,
            ...data,
            withdraw_tiers:
                Array.isArray(data.withdraw_tiers) && data.withdraw_tiers.length > 0
                    ? data.withdraw_tiers
                    : DEFAULT_CASH_TRANSFER_FEE_CONFIG.withdraw_tiers
        };
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
        } catch { }
        return { config: merged, storageType: 'cloud', tableReady: true };
    } catch {
        return {
            config: localCfg || DEFAULT_CASH_TRANSFER_FEE_CONFIG,
            storageType: 'local',
            tableReady: true
        };
    }
}

export async function saveCashTransferFeeConfig(
    config: CashTransferFeeConfig
): Promise<{ success: boolean; error?: string }> {
    const payload = { ...config, id: 'default', updated_at: new Date().toISOString() };
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch { }

    try {
        const { error } = await supabase.from('cash_transfer_fee_configs').upsert(payload);
        if (error) return { success: false, error: error.message };
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e?.message || 'Lỗi lưu cấu hình lên Cloud' };
    }
}
