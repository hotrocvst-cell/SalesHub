export type ContractDocType =
    | 'contract'
    | 'handover'
    | 'acceptance'
    | 'liquidation'
    | 'payment_request'
    | 'quotation';

export const CONTRACT_DOC_OPTIONS: { id: ContractDocType; label: string; shortLabel: string; description: string }[] = [
    {
        id: 'contract',
        label: 'Hợp đồng mua bán',
        shortLabel: 'HĐMB',
        description: 'Mẫu Pháp Chế_111124_DMX_VN (Điều 1 - Điều 8)'
    },
    {
        id: 'handover',
        label: 'Biên bản bàn giao và nghiệm thu',
        shortLabel: 'BB Bàn giao',
        description: 'Biên bản bàn giao & nghiệm thu hàng hóa'
    },
    {
        id: 'acceptance',
        label: 'Biên bản nghiệm thu, giao nhận hàng hóa',
        shortLabel: 'BBNT Giao nhận',
        description: 'Mẫu BBNT kèm căn cứ hợp đồng'
    },
    {
        id: 'liquidation',
        label: 'Biên bản thanh lý hợp đồng',
        shortLabel: 'BB Thanh lý',
        description: 'Mẫu BBTL kèm tổng giá trị thanh lý'
    },
    {
        id: 'payment_request',
        label: 'Giấy đề nghị thanh toán',
        shortLabel: 'ĐNTT',
        description: 'Giấy đề nghị thanh toán & thông tin chuyển khoản'
    },
    {
        id: 'quotation',
        label: 'Bảng báo giá',
        shortLabel: 'Báo giá',
        description: 'Bảng báo giá kèm ưu đãi & điều khoản'
    }
];

export interface PartyInfo {
    companyName: string;
    registeredAddress: string;
    operatingAddress: string;
    storeName: string;
    storeAddress?: string;
    taxCode: string;
    phoneFax: string;
    bankAccount: string;
    bankName: string;
    bankBranch: string;
    swiftCode: string;
    representative: string;
    representativeTitle: string;
    contactPerson: string;
    contactPhone: string;
}

export interface SellerPreset {
    id: string;
    regionName: string;
    contractPrefix: string;
    info: PartyInfo;
    isDefault?: boolean;
    updatedBy?: string;
    updatedAt?: string;
}

export interface SavedParty {
    id: string;
    role: 'buyer' | 'seller';
    label: string;
    info: PartyInfo;
    ownerEmployeeId: string;
    updatedAt: string;
}

export type PriceInputMode = 'before_and_after' | 'before_and_vat';

export interface ContractProductItem {
    id: string;
    name: string;
    quantity: number;
    inputMode: PriceInputMode;
    unitPriceBeforeVat: number;
    vatPercent: number;
    unitPriceAfterVat: number;
    retailPrice: number;
}

export interface CalculatedProductItem extends ContractProductItem {
    amountBeforeVat: number;
    vatAmount: number;
    amountAfterVat: number;
    effectiveVatPercent: number;
}

export interface ContractMeta {
    contractNumber: string;
    contractYear: string;
    contractPrefix: string;
    acceptanceNumber: string;
    liquidationNumber: string;
    signDate: string;
    handoverDate: string;
    liquidationDate: string;
    quoteDate: string;
    quoteValidUntil: string;
    deliveryAddress: string;
    paymentPlace: string;
    enableComboDiscount: boolean;
    comboDiscountPercent: number;
    enableGeneralPromo: boolean;
    generalPromoTitle: string;
    generalPromoContent: string;
    quotationNotes: string[];
}

export interface SavedContractRecord {
    id: string;
    title: string;
    ownerEmployeeId: string;
    ownerName: string;
    selectedDocs: ContractDocType[];
    meta: ContractMeta;
    seller: PartyInfo;
    buyer: PartyInfo;
    items: ContractProductItem[];
    createdAt: string;
    updatedAt: string;
}

export const MAX_SAVED_CONTRACTS_PER_USER = 15;
export const MAX_SAVED_CONTRACTS_PER_VIP_OR_ADMIN = 50;
