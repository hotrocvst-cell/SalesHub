import { supabase } from '../../../core/lib/supabase';
import type {
    FullConsultationResult,
    InstallmentCalculatorInput,
    InsuranceItemResult,
    PlanCalculationResult,
    ProductGroupOption
} from '../types/installmentTypes';

export const PRODUCT_GROUPS: ProductGroupOption[] = [
    {
        id: 1,
        name: 'Điện thoại',
        icon: '📱',
        allowedInsurances: { bhrv: true, bhmr: true, bh11: true, bvmh: true }
    },
    {
        id: 2,
        name: 'Máy tính bảng (Tablet)',
        icon: '📟',
        allowedInsurances: { bhrv: true, bhmr: true, bh11: true, bvmh: false }
    },
    {
        id: 3,
        name: 'Laptop',
        icon: '💻',
        allowedInsurances: { bhrv: true, bhmr: true, bh11: true, bvmh: false }
    },
    {
        id: 4,
        name: 'Đồng hồ thông minh',
        icon: '⌚',
        allowedInsurances: { bhrv: true, bhmr: false, bh11: false, bvmh: false }
    },
    {
        id: 5,
        name: 'Phụ kiện',
        icon: '🎧',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 6,
        name: 'Tivi',
        icon: '📺',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 7,
        name: 'Tủ lạnh',
        icon: '🧊',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 8,
        name: 'Máy giặt',
        icon: '🧺',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 9,
        name: 'Máy sấy',
        icon: '💨',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 10,
        name: 'Tủ đông',
        icon: '❄️',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 11,
        name: 'Máy lạnh (Điều hòa)',
        icon: '🌬️',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 13,
        name: 'Loa kéo & Âm thanh',
        icon: '🔊',
        allowedInsurances: { bhrv: false, bhmr: false, bh11: true, bvmh: false }
    },
    {
        id: 14,
        name: 'Máy lọc nước',
        icon: '💧',
        allowedInsurances: { bhrv: false, bhmr: true, bh11: true, bvmh: false }
    },
    {
        id: 15,
        name: 'Gia dụng nhà bếp',
        icon: '🍳',
        allowedInsurances: { bhrv: false, bhmr: true, bh11: true, bvmh: false }
    }
];

// Biểu phí BHM_R_ PTI (Phone & Tablet) tính theo giá bán
const bhmrPtiFees_PhoneTablet = [
    { maxPrice: 2000000, fee1Y: 90000, fee2Y: 170000 },
    { maxPrice: 5000000, fee1Y: 300000, fee2Y: 570000 },
    { maxPrice: 10000000, fee1Y: 550000, fee2Y: 1050000 },
    { maxPrice: 15000000, fee1Y: 750000, fee2Y: 1450000 },
    { maxPrice: 20000000, fee1Y: 1050000, fee2Y: 2000000 },
    { maxPrice: 25000000, fee1Y: 1250000, fee2Y: 2380000 },
    { maxPrice: 30000000, fee1Y: 1550000, fee2Y: 2950000 },
    { maxPrice: 40000000, fee1Y: 2000000, fee2Y: 3800000 },
    { maxPrice: 50000000, fee1Y: 2500000, fee2Y: 4750000 }
];

// Biểu phí BHM_R_ PTI (Laptop) tính theo giá bán
const bhmrPtiFees_Laptop = [
    { maxPrice: 5000000, fee1Y: 280000, fee2Y: 530000 },
    { maxPrice: 10000000, fee1Y: 500000, fee2Y: 950000 },
    { maxPrice: 15000000, fee1Y: 700000, fee2Y: 1350000 },
    { maxPrice: 20000000, fee1Y: 1050000, fee2Y: 2000000 },
    { maxPrice: 25000000, fee1Y: 1250000, fee2Y: 2380000 },
    { maxPrice: 30000000, fee1Y: 1550000, fee2Y: 2950000 },
    { maxPrice: 40000000, fee1Y: 1900000, fee2Y: 3600000 },
    { maxPrice: 50000000, fee1Y: 2400000, fee2Y: 4550000 },
    { maxPrice: 80000000, fee1Y: 3400000, fee2Y: 6450000 },
    { maxPrice: 100000000, fee1Y: 4600000, fee2Y: 8800000 }
];

// Biểu phí Bảo Vệ Màn Hình PVI mặc định
const bvManHinhFeesDefault: Record<string, Record<string, number>> = {
    '5000000': { '6': 150000, '12': 250000 },
    '6000000': { '6': 200000, '12': 300000 },
    '12000000': { '6': 300000, '12': 500000 }
};

export interface InsuranceFeeConfig {
    bhkv: {
        rateUnder6M: number;  // 2.6%
        rate7to9M: number;    // 2.9%
        rateOver10M: number;  // 3.5%
        minLoanBase: number;  // 5,000,000đ
    };
    bhrv: {
        phone6M: number;          // 5.96%
        phone12M: number;         // 9.93%
        watch6M: number;          // 5.16%
        watch12M: number;         // 8.6%
        laptopTablet6M: number;   // 5.92%
        laptopTablet12M: number;  // 9.87%
    };
    bhmr: {
        iphoneFixed12M: number;   // 650,000đ
    };
    bh11: {
        iphoneFixed12M: number;   // 700,000đ
        phoneRate: number;        // 4.62%
        tabletRate: number;       // 6.0%
        macbookRate: number;      // 6.0%
        laptopOtherFixed: number; // 299,000đ
        minFee: number;           // 200,000đ
    };
    bvmh: {
        pkg5m6M: number;   // 150,000đ
        pkg5m12M: number;  // 250,000đ
        pkg6m6M: number;   // 200,000đ
        pkg6m12M: number;  // 300,000đ
        pkg12m6M: number;  // 300,000đ
        pkg12m12M: number; // 500,000đ
    };
}

export const DEFAULT_INSURANCE_FEE_CONFIG: InsuranceFeeConfig = {
    bhkv: {
        rateUnder6M: 2.6,
        rate7to9M: 2.9,
        rateOver10M: 3.5,
        minLoanBase: 5000000
    },
    bhrv: {
        phone6M: 5.96,
        phone12M: 9.93,
        watch6M: 5.16,
        watch12M: 8.6,
        laptopTablet6M: 5.92,
        laptopTablet12M: 9.87
    },
    bhmr: {
        iphoneFixed12M: 650000
    },
    bh11: {
        iphoneFixed12M: 700000,
        phoneRate: 4.62,
        tabletRate: 6.0,
        macbookRate: 6.0,
        laptopOtherFixed: 299000,
        minFee: 200000
    },
    bvmh: {
        pkg5m6M: 150000,
        pkg5m12M: 250000,
        pkg6m6M: 200000,
        pkg6m12M: 300000,
        pkg12m6M: 300000,
        pkg12m12M: 500000
    }
};

const LOCAL_STORAGE_INSURANCE_CONFIG_KEY = 'saleshub_insurance_fee_config_v1';

export function getInsuranceFeeConfig(): InsuranceFeeConfig {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_INSURANCE_CONFIG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            return {
                ...DEFAULT_INSURANCE_FEE_CONFIG,
                ...parsed,
                bhkv: { ...DEFAULT_INSURANCE_FEE_CONFIG.bhkv, ...parsed.bhkv },
                bhrv: { ...DEFAULT_INSURANCE_FEE_CONFIG.bhrv, ...parsed.bhrv },
                bhmr: { ...DEFAULT_INSURANCE_FEE_CONFIG.bhmr, ...parsed.bhmr },
                bh11: { ...DEFAULT_INSURANCE_FEE_CONFIG.bh11, ...parsed.bh11 },
                bvmh: { ...DEFAULT_INSURANCE_FEE_CONFIG.bvmh, ...parsed.bvmh }
            };
        }
    } catch {
        // fallback
    }
    return DEFAULT_INSURANCE_FEE_CONFIG;
}

export function saveInsuranceFeeConfig(config: InsuranceFeeConfig): boolean {
    try {
        localStorage.setItem(LOCAL_STORAGE_INSURANCE_CONFIG_KEY, JSON.stringify(config));
        return true;
    } catch {
        return false;
    }
}

export function resetInsuranceFeeConfig(): InsuranceFeeConfig {
    try {
        localStorage.removeItem(LOCAL_STORAGE_INSURANCE_CONFIG_KEY);
    } catch {
        // ignore
    }
    return DEFAULT_INSURANCE_FEE_CONFIG;
}

export function roundToThousands(value: number): number {
    return Math.round(value / 1000) * 1000;
}

export function formatCurrencyVnd(value: number): string {
    if (!value || isNaN(value)) return '0';
    return Math.round(value).toLocaleString('vi-VN');
}

function getPtiTierFee(price: number, tiers: Array<{ maxPrice: number; fee1Y: number; fee2Y: number }>) {
    for (const tier of tiers) {
        if (price <= tier.maxPrice) {
            return { fee1Y: tier.fee1Y, fee2Y: tier.fee2Y };
        }
    }
    const last = tiers[tiers.length - 1];
    return { fee1Y: last.fee1Y, fee2Y: last.fee2Y };
}

/**
 * Tính toán toàn bộ gói bảo hiểm theo từng sản phẩm
 */
export function calculateInsuranceItems(
    input: InstallmentCalculatorInput,
    loanAmountForBhkv: number,
    feeConfig?: InsuranceFeeConfig
): InsuranceItemResult[] {
    const config = feeConfig || getInsuranceFeeConfig();
    const {
        groupId,
        isIphone,
        isMacbook,
        originalPrice,
        salePrice,
        termMonths,
        enableBhkv,
        enableBhrv,
        bhrvTerm,
        bhrvDiscountPercent,
        enableBhmr,
        bhmrTerm,
        bhmrDiscountPercent,
        enableBh11,
        bh11DiscountPercent,
        enableBvmh,
        bvmhPackage,
        bvmhTerm
    } = input;

    const results: InsuranceItemResult[] = [];

    // 1. BẢO HIỂM KHOẢN VAY (BHKV)
    let phiBhkvRaw = 0;
    if (loanAmountForBhkv > 0) {
        let rate = config.bhkv.rateUnder6M / 100;
        if (termMonths <= 6) rate = config.bhkv.rateUnder6M / 100;
        else if (termMonths <= 9) rate = config.bhkv.rate7to9M / 100;
        else rate = config.bhkv.rateOver10M / 100;

        const baseForFee = loanAmountForBhkv < config.bhkv.minLoanBase ? config.bhkv.minLoanBase : loanAmountForBhkv;
        phiBhkvRaw = roundToThousands(baseForFee * rate);
    }
    results.push({
        code: 'bhkv',
        name: 'Bảo hiểm Khoản Vay (BHKV)',
        provider: 'Đối tác tài chính',
        termText: `${termMonths} tháng`,
        rawFee: phiBhkvRaw,
        discountPercent: 0,
        finalFee: enableBhkv ? phiBhkvRaw : 0,
        isSelected: enableBhkv,
        notes: 'Bảo vệ khách hàng thanh toán dư nợ khi có rủi ro sự cố sức khỏe/tai nạn'
    });

    // 2. BẢO HIỂM RƠI VỠ (PVI) - TÍNH THEO GIÁ GỐC
    let rvFee6T = 0;
    let rvFee12T = 0;
    switch (groupId) {
        case 1: // Điện thoại
            rvFee6T = roundToThousands(originalPrice * (config.bhrv.phone6M / 100));
            rvFee12T = roundToThousands(originalPrice * (config.bhrv.phone12M / 100));
            break;
        case 4: // Đồng hồ
            rvFee6T = roundToThousands(originalPrice * (config.bhrv.watch6M / 100));
            rvFee12T = roundToThousands(originalPrice * (config.bhrv.watch12M / 100));
            break;
        case 2: // Tablet
        case 3: // Laptop
            rvFee6T = roundToThousands(originalPrice * (config.bhrv.laptopTablet6M / 100));
            rvFee12T = roundToThousands(originalPrice * (config.bhrv.laptopTablet12M / 100));
            break;
    }

    const bhrvRaw = bhrvTerm === 6 ? rvFee6T : rvFee12T;
    const bhrvDiscount = Math.max(0, Math.min(100, bhrvDiscountPercent || 0));
    const bhrvFinal = roundToThousands(bhrvRaw * (1 - bhrvDiscount / 100));

    results.push({
        code: 'bhrv',
        name: `Bảo hiểm Rơi Vỡ (PVI) ${bhrvTerm}T`,
        provider: 'PVI',
        termText: `${bhrvTerm} tháng`,
        rawFee: bhrvRaw,
        discountPercent: bhrvDiscount,
        finalFee: enableBhrv ? bhrvFinal : 0,
        isSelected: enableBhrv,
        notes: 'Bảo hiểm sửa chữa, thay thế miễn phí khi rơi vỡ, vào nước'
    });

    // 3. BẢO HIỂM MỞ RỘNG (PTI) - TÍNH THEO GIÁ BÁN
    let mrFee12T = 0;
    let mrFee24T = 0;
    if ([1, 2, 3, 14, 15].includes(groupId)) {
        if (groupId === 1 || groupId === 2) {
            const tier = getPtiTierFee(salePrice, bhmrPtiFees_PhoneTablet);
            mrFee12T = tier.fee1Y;
            mrFee24T = tier.fee2Y;
        } else if (groupId === 3) {
            const tier = getPtiTierFee(salePrice, bhmrPtiFees_Laptop);
            mrFee12T = tier.fee1Y;
            mrFee24T = tier.fee2Y;
        } else if (groupId === 14 || groupId === 15) {
            mrFee12T = Math.max(roundToThousands(salePrice * 0.05), 70000);
            mrFee24T = Math.max(roundToThousands(salePrice * 0.08), 95000);
        }
    }

    // Đặc thù iPhone
    if (isIphone) {
        mrFee12T = config.bhmr.iphoneFixed12M;
    }

    const bhmrRaw = bhmrTerm === 12 ? mrFee12T : mrFee24T;
    const bhmrDiscount = Math.max(0, Math.min(100, bhmrDiscountPercent || 0));
    const bhmrFinal = roundToThousands(bhmrRaw * (1 - bhmrDiscount / 100));

    results.push({
        code: 'bhmr',
        name: `Bảo hiểm Mở Rộng (PTI) ${bhmrTerm}T`,
        provider: 'PTI',
        termText: `${bhmrTerm} tháng`,
        rawFee: bhmrRaw,
        discountPercent: bhmrDiscount,
        finalFee: enableBhmr ? bhmrFinal : 0,
        isSelected: enableBhmr,
        notes: 'Gia hạn thời gian bảo hành chính hãng sau khi hết bảo hành tiêu chuẩn'
    });

    // 4. BẢO HIỂM 1 ĐỔI 1 (PVI)
    let bh11Raw = 0;
    switch (groupId) {
        case 1:
            bh11Raw = Math.max(roundToThousands(originalPrice * (config.bh11.phoneRate / 100)), config.bh11.minFee);
            break;
        case 2:
            bh11Raw = Math.max(roundToThousands(originalPrice * (config.bh11.tabletRate / 100)), config.bh11.minFee);
            break;
        case 3:
            if (isMacbook) {
                bh11Raw = Math.max(roundToThousands(originalPrice * (config.bh11.macbookRate / 100)), config.bh11.minFee);
            } else {
                bh11Raw = config.bh11.laptopOtherFixed;
            }
            break;
        case 5:
            bh11Raw = roundToThousands(originalPrice * 0.07);
            break;
        case 6:
        case 7:
        case 8:
        case 9:
        case 10:
        case 11:
        case 13:
            bh11Raw = roundToThousands(originalPrice * 0.06);
            break;
        case 14:
        case 15:
            bh11Raw = Math.max(roundToThousands(originalPrice * 0.06), 100000);
            break;
    }

    if (isIphone) {
        bh11Raw = config.bh11.iphoneFixed12M;
    }

    const bh11Discount = Math.max(0, Math.min(100, bh11DiscountPercent || 0));
    const bh11Final = roundToThousands(bh11Raw * (1 - bh11Discount / 100));

    results.push({
        code: 'bh11',
        name: 'Bảo hiểm 1 Đổi 1 (PVI) 12T',
        provider: 'PVI',
        termText: '12 tháng',
        rawFee: bh11Raw,
        discountPercent: bh11Discount,
        finalFee: enableBh11 ? bh11Final : 0,
        isSelected: enableBh11,
        notes: 'Máy lỗi kỹ thuật của nhà sản xuất được đổi ngay máy mới 100%'
    });

    // 5. BẢO VỆ MÀN HÌNH (PVI)
    let bvmhRaw = 0;
    if (bvmhPackage === 5000000) {
        bvmhRaw = bvmhTerm === 6 ? config.bvmh.pkg5m6M : config.bvmh.pkg5m12M;
    } else if (bvmhPackage === 6000000) {
        bvmhRaw = bvmhTerm === 6 ? config.bvmh.pkg6m6M : config.bvmh.pkg6m12M;
    } else if (bvmhPackage === 12000000) {
        bvmhRaw = bvmhTerm === 6 ? config.bvmh.pkg12m6M : config.bvmh.pkg12m12M;
    }

    results.push({
        code: 'bvmh',
        name: `Bảo vệ Màn Hình (Gói ${(bvmhPackage / 1000000)}Tr - ${bvmhTerm}T)`,
        provider: 'PVI',
        termText: `${bvmhTerm} tháng`,
        rawFee: bvmhRaw,
        discountPercent: 0,
        finalFee: enableBvmh ? bvmhRaw : 0,
        isSelected: enableBvmh,
        notes: `Hạn mức sửa chữa/thay thế màn hình lên đến ${formatCurrencyVnd(bvmhPackage)}đ`
    });

    return results;
}

/**
 * Tính toán kết quả toàn diện: Gói có bảo hiểm, gói không bảo hiểm và báo giá tiền mặt
 */
export function calculateInstallmentConsultation(
    input: InstallmentCalculatorInput,
    feeConfig?: InsuranceFeeConfig
): FullConsultationResult {
    const {
        salePrice,
        surcharge,
        downPaymentType,
        downPaymentValue,
        termMonths,
        interestRatePercent,
        collectionFee
    } = input;

    // 1. Tính số tiền trả trước gốc
    let downPaymentBase = 0;
    if (downPaymentType === 'percent') {
        downPaymentBase = roundToThousands(salePrice * (downPaymentValue / 100));
    } else {
        downPaymentBase = Math.min(salePrice, downPaymentValue);
    }

    const loanAmount = Math.max(0, salePrice - downPaymentBase);

    // 2. Tính danh mục bảo hiểm cho trường hợp CÓ BẢO HIỂM
    const insurancesWith = calculateInsuranceItems(input, loanAmount, feeConfig);
    const insuranceTotal = insurancesWith.reduce((sum, item) => sum + (item.isSelected ? item.finalFee : 0), 0);

    // 3. Tính danh mục bảo hiểm cho trường hợp KHÔNG BẢO HIỂM
    const insurancesWithout = calculateInsuranceItems({
        ...input,
        enableBhkv: false,
        enableBhrv: false,
        enableBhmr: false,
        enableBh11: false,
        enableBvmh: false
    }, loanAmount, feeConfig);

    const safeTerm = Math.max(1, termMonths);
    const lsThang = (interestRatePercent || 0) / 100;

    // --- Kịch bản 1: CÓ BẢO HIỂM ---
    const downPaymentTotalWith = downPaymentBase + insuranceTotal + surcharge;
    const monthlyPrincipal = loanAmount > 0 ? loanAmount / safeTerm : 0;
    const monthlyInterest = loanAmount > 0 ? loanAmount * lsThang : 0;
    const monthlyPaymentWith = roundToThousands(monthlyPrincipal + monthlyInterest + collectionFee);
    const totalPaidWith = roundToThousands((monthlyPaymentWith * safeTerm) + downPaymentTotalWith);
    const diffWith = totalPaidWith - salePrice;

    const withInsurancePlan: PlanCalculationResult = {
        isWithInsurance: true,
        salePrice,
        downPaymentBase,
        downPaymentTotal: downPaymentTotalWith,
        loanAmount,
        interestRatePercent,
        monthlyPrincipal: roundToThousands(monthlyPrincipal),
        monthlyInterest: roundToThousands(monthlyInterest),
        monthlyCollectionFee: collectionFee,
        monthlyPayment: monthlyPaymentWith,
        totalPaid: totalPaidWith,
        differenceVsSalePrice: diffWith,
        insuranceTotalFee: insuranceTotal,
        insurances: insurancesWith
    };

    // --- Kịch bản 2: KHÔNG BẢO HIỂM ---
    const downPaymentTotalWithout = downPaymentBase + surcharge;
    const monthlyPaymentWithout = roundToThousands(monthlyPrincipal + monthlyInterest + collectionFee);
    const totalPaidWithout = roundToThousands((monthlyPaymentWithout * safeTerm) + downPaymentTotalWithout);
    const diffWithout = totalPaidWithout - salePrice;

    const withoutInsurancePlan: PlanCalculationResult = {
        isWithInsurance: false,
        salePrice,
        downPaymentBase,
        downPaymentTotal: downPaymentTotalWithout,
        loanAmount,
        interestRatePercent,
        monthlyPrincipal: roundToThousands(monthlyPrincipal),
        monthlyInterest: roundToThousands(monthlyInterest),
        monthlyCollectionFee: collectionFee,
        monthlyPayment: monthlyPaymentWithout,
        totalPaid: totalPaidWithout,
        differenceVsSalePrice: diffWithout,
        insuranceTotalFee: 0,
        insurances: insurancesWithout
    };

    // --- Báo giá Tiền mặt ---
    const cashTotalWithout = salePrice + surcharge;
    const cashTotalWith = salePrice + surcharge + insuranceTotal;

    // --- So sánh ---
    const upfrontDiff = downPaymentTotalWith - downPaymentTotalWithout;
    const monthlyDiff = monthlyPaymentWith - monthlyPaymentWithout;
    const totalDiff = totalPaidWith - totalPaidWithout;
    const daysInTerm = safeTerm * 30;
    const dailyDiff = totalDiff > 0 ? Math.round(totalDiff / daysInTerm) : 0;

    // --- Cảnh báo nghiệp vụ tài chính ---
    const warnings: string[] = [];
    const minDownPaymentRequired = roundToThousands(salePrice * 0.2);
    if (downPaymentBase < minDownPaymentRequired && downPaymentValue > 0) {
        warnings.push(`Khuyến nghị: Mức trả trước chuẩn tối thiểu 20% (${formatCurrencyVnd(minDownPaymentRequired)}đ) để tăng tối đa tỷ lệ duyệt hồ sơ.`);
    }
    if (loanAmount > 0 && loanAmount < 2000000) {
        warnings.push('Khoản vay trả góp tối thiểu thông thường của các đối tác tài chính là 2.000.000đ.');
    } else if (loanAmount > 60000000) {
        warnings.push('Khoản vay vượt 60.000.000đ cần thẩm định hạn mức cao hoặc bổ sung chứng từ thu nhập.');
    }

    // --- Tin nhắn tư vấn gửi khách (Zalo / Messaging) ---
    const selectedInsNames = insurancesWith.filter(i => i.isSelected).map(i => i.name).join(' + ');
    const adviceSnippet = [
        `DỰ TOÁN TRẢ CHẬM - ${input.productName || 'SẢN PHẨM'}`,
        `Giá máy: ${formatCurrencyVnd(salePrice)}đ`,
        `Kỳ hạn góp: ${safeTerm} tháng | Lãi suất: ${interestRatePercent}%`,
        `---------------------------`,
        `PHƯƠNG ÁN TỐI ƯU (BẢO VỆ TOÀN DIỆN):`,
        `- Trả trước: ${formatCurrencyVnd(downPaymentTotalWith)}đ`,
        `- Góp mỗi tháng: ${formatCurrencyVnd(monthlyPaymentWith)}đ`,
        `- Tặng kèm gói bảo vệ: ${selectedInsNames || 'Gói bảo vệ máy'}`,
        `- Tính ra mỗi ngày chỉ thêm: ~${formatCurrencyVnd(dailyDiff)}đ/ngày để yên tâm sử dụng, rơi vỡ hỏng hóc có hãng lo!`,
        `---------------------------`,
        `Liên hệ em để làm hồ sơ online duyệt trong 5 phút nhé ạ!`
    ].join('\n');

    return {
        withInsurancePlan,
        withoutInsurancePlan,
        cashPlan: {
            salePrice,
            surcharge,
            insuranceTotal,
            totalWithInsurance: cashTotalWith,
            totalWithoutInsurance: cashTotalWithout,
            insurances: insurancesWith
        },
        comparison: {
            monthlyDiff,
            dailyDiff,
            upfrontDiff,
            totalDiff
        },
        warnings,
        adviceSnippet
    };
}

export const INSTALLMENT_CONFIG_SQL_DDL = `-- TẠO BẢNG CẤU HÌNH VÀ MẪU DỰ TOÁN TRẢ CHẬM SUPABASE
CREATE TABLE IF NOT EXISTS public.sales_installment_presets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    store_name TEXT NOT NULL,
    preset_title TEXT NOT NULL,
    input_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_by TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sales_installment_presets_store
ON public.sales_installment_presets (store_name, created_at DESC);

ALTER TABLE public.sales_installment_presets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow read sales_installment_presets" ON public.sales_installment_presets;
CREATE POLICY "Allow read sales_installment_presets"
ON public.sales_installment_presets FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow write sales_installment_presets" ON public.sales_installment_presets;
CREATE POLICY "Allow write sales_installment_presets"
ON public.sales_installment_presets FOR ALL USING (true) WITH CHECK (true);
`;

const LOCAL_STORAGE_PRESETS_KEY = 'saleshub_installment_calculator_presets_v1';

/**
 * Lấy danh sách mẫu dự toán trả chậm của người dùng (Lưu thuần LocalStorage, không dùng Cloud)
 */
export async function fetchInstallmentPresets(storeName?: string): Promise<{ data: any[]; fromSupabase: boolean; tableReady: boolean }> {
    return {
        data: getLocalPresets(storeName || 'all'),
        fromSupabase: false,
        tableReady: true
    };
}

function getLocalPresets(storeName: string): any[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_PRESETS_KEY);
        if (raw) {
            const list = JSON.parse(raw);
            if (Array.isArray(list)) {
                return list.filter((item: any) => !storeName || storeName === 'all' || item.store_name === storeName);
            }
        }
    } catch {
        // ignore
    }
    return [];
}

/**
 * Lưu mẫu dự toán của người dùng vào LocalStorage
 */
export async function saveInstallmentPreset(
    storeName: string,
    presetTitle: string,
    input: InstallmentCalculatorInput,
    createdBy?: string
): Promise<{ success: boolean; fromSupabase: boolean }> {
    const newPreset = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `preset_${Date.now()}`,
        store_name: storeName || 'Chung',
        preset_title: presetTitle,
        input_json: input,
        created_by: createdBy || 'Nhân viên ST',
        created_at: new Date().toISOString()
    };

    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_PRESETS_KEY);
        const list = raw ? JSON.parse(raw) : [];
        list.unshift(newPreset);
        localStorage.setItem(LOCAL_STORAGE_PRESETS_KEY, JSON.stringify(list.slice(0, 50)));
    } catch {
        // ignore
    }

    return { success: true, fromSupabase: false };
}

/**
 * Xóa mẫu dự toán khỏi LocalStorage
 */
export async function deleteInstallmentPreset(id: string): Promise<boolean> {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_PRESETS_KEY);
        if (raw) {
            const list = JSON.parse(raw);
            const filtered = list.filter((item: any) => item.id !== id);
            localStorage.setItem(LOCAL_STORAGE_PRESETS_KEY, JSON.stringify(filtered));
        }
    } catch {
        // ignore
    }
    return true;
}

