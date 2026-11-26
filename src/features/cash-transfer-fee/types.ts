export type CashTransferType = 'deposit' | 'withdraw';

export interface WithdrawFeeTier {
    maxAmount: number;
    fee: number;
    label: string;
}

export interface CashTransferFeeConfig {
    id: string;
    min_amount: number;
    max_amount: number;
    deposit_rate: number;
    deposit_min_fee: number;
    deposit_max_fee: number;
    vpbank_threshold: number;
    vpbank_under_threshold_fee: number;
    withdraw_tiers: WithdrawFeeTier[];
    effective_date: string;
    updated_at?: string;
}

export interface FeeCalculationResult {
    isValid: boolean;
    errorMessage?: string;
    fee: number;
    totalTransaction: number;
    isFreeVpbank: boolean;
}
