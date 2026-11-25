export type ProductGroupId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 13 | 14 | 15;

export interface ProductGroupOption {
    id: ProductGroupId;
    name: string;
    icon?: string;
    allowedInsurances: {
        bhrv: boolean;
        bhmr: boolean;
        bh11: boolean;
        bvmh: boolean;
    };
}

export interface InstallmentCalculatorInput {
    productName: string;
    groupId: ProductGroupId;
    isIphone: boolean;
    isMacbook: boolean;
    originalPrice: number; // Giá gốc
    salePrice: number;     // Giá bán / khuyến mãi
    surcharge: number;     // Phụ phí

    // Trả góp parameters
    downPaymentType: 'percent' | 'amount';
    downPaymentValue: number; // % hoặc số tiền cụ thể
    termMonths: number;        // Kỳ hạn (3, 4, 6, 8, 9, 10, 12, 15, 18, 24)
    interestRatePercent: number; // Lãi suất % tháng (mặc định 0)
    collectionFee: number;     // Phí thu hộ (mặc định 12,000)

    // Tùy chọn bảo hiểm
    enableBhkv: boolean;       // Bảo hiểm khoản vay
    enableBhrv: boolean;       // Bảo hiểm rơi vỡ (PVI)
    bhrvTerm: 6 | 12;          // 6T hoặc 12T
    bhrvDiscountPercent: number; // Giảm giá BHRV (%)

    enableBhmr: boolean;       // Bảo hiểm mở rộng (PTI)
    bhmrTerm: 12 | 24;         // 12T hoặc 24T
    bhmrDiscountPercent: number; // Giảm giá BHMR (%)

    enableBh11: boolean;       // Bảo hiểm 1 đổi 1 (PVI)
    bh11DiscountPercent: number; // Giảm giá BH11 (%)

    enableBvmh: boolean;       // Bảo vệ màn hình
    bvmhPackage: 5000000 | 6000000 | 12000000; // Gói 5tr, 6tr, 12tr
    bvmhTerm: 6 | 12;          // 6T hoặc 12T
}

export interface InsuranceItemResult {
    name: string;
    code: 'bhkv' | 'bhrv' | 'bhmr' | 'bh11' | 'bvmh';
    provider: string; // PVI, PTI, v.v.
    termText: string;
    rawFee: number;
    discountPercent: number;
    finalFee: number;
    isSelected: boolean;
    notes?: string;
}

export interface PlanCalculationResult {
    isWithInsurance: boolean;
    salePrice: number;
    downPaymentBase: number;
    downPaymentTotal: number; // Trả trước thực tế (gồm cả BH + phụ phí nếu có)
    loanAmount: number;       // Khoản vay nợ gốc
    interestRatePercent: number;
    monthlyPrincipal: number; // Gốc mỗi tháng
    monthlyInterest: number;  // Lãi mỗi tháng
    monthlyCollectionFee: number; // Phí thu hộ mỗi tháng
    monthlyPayment: number;   // Góp mỗi tháng
    totalPaid: number;        // Tổng số tiền phải trả (Trả trước + Góp)
    differenceVsSalePrice: number; // Chênh lệch so với giá bán
    insuranceTotalFee: number; // Tổng phí bảo hiểm
    insurances: InsuranceItemResult[];
}

export interface FullConsultationResult {
    withInsurancePlan: PlanCalculationResult;
    withoutInsurancePlan: PlanCalculationResult;
    cashPlan: {
        salePrice: number;
        surcharge: number;
        insuranceTotal: number;
        totalWithInsurance: number;
        totalWithoutInsurance: number;
        insurances: InsuranceItemResult[];
    };
    comparison: {
        monthlyDiff: number;    // Chênh lệch tiền góp mỗi tháng
        dailyDiff: number;      // Chênh lệch mỗi ngày (rất trực quan để tư vấn)
        upfrontDiff: number;    // Chênh lệch trả trước
        totalDiff: number;      // Chênh lệch tổng tiền
    };
    warnings: string[];
    adviceSnippet: string; // Tin nhắn kịch bản tư vấn mẫu gửi khách
}
