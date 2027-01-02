export interface TemplateFieldConfig {
    key: string;
    emoji: string;
    label: string;
    shortLabel?: string;
    messageLabel: string;
    placeholder: string;
    enabled: boolean;
}

export interface SalesClosingTemplateConfig {
    paymentFields: TemplateFieldConfig[];
    addonFields: TemplateFieldConfig[];
    addonSectionTitle: string;
    achievedLabel: string;
    achievedUnit: string;
    minAchievedThreshold: number;
    warningText: string;
    pmhLabel: string;
    pmhUsageTitle: string;
}

export const DEFAULT_PAYMENT_FIELDS: TemplateFieldConfig[] = [
    {
        key: 'spc',
        emoji: '✅',
        label: 'SPC',
        shortLabel: 'SPC',
        messageLabel: '✅ SPC: ',
        placeholder: 'VD: iPhone 16 / Galaxy S25...',
        enabled: true
    },
    {
        key: 'cash_info',
        emoji: '💵',
        label: 'Tiền mặt',
        shortLabel: 'Tiền mặt',
        messageLabel: '💵 Tiền mặt: ',
        placeholder: 'VD: 15.9tr / Không...',
        enabled: true
    },
    {
        key: 'installment_hc',
        emoji: '💰',
        label: 'Trả góp HC',
        shortLabel: 'Trả góp HC',
        messageLabel: '💰Trả góp HC: ',
        placeholder: 'VD: Trả trước 30% / Không...',
        enabled: true
    },
    {
        key: 'paylater_wallet',
        emoji: '👜',
        label: 'Ví Trả sau',
        shortLabel: 'Ví Trả sau',
        messageLabel: '👜 Ví Trả sau:',
        placeholder: 'VD: Có / 5tr / Không...',
        enabled: true
    }
];

export const DEFAULT_ADDON_FIELDS: TemplateFieldConfig[] = [
    {
        key: 'bh_all',
        emoji: '⛑️',
        label: 'BẢO HIỂM ALL',
        shortLabel: 'BH ALL',
        messageLabel: '⛑️BẢO HIỂM ALL:',
        placeholder: 'VD: 1 / Có / 290k',
        enabled: true
    },
    {
        key: 'bh_fe',
        emoji: '🪖',
        label: 'BẢO HIỂM FE',
        shortLabel: 'BH FE',
        messageLabel: '🪖 BẢO HIỂM FE:',
        placeholder: 'VD: 1 / Có / 190k',
        enabled: true
    },
    {
        key: 'smw',
        emoji: '⌚️',
        label: 'SMW',
        shortLabel: 'SMW',
        messageLabel: '⌚️ SMW:',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'loa',
        emoji: '🔊',
        label: 'LOA',
        shortLabel: 'LOA',
        messageLabel: '🔊 LOA:',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'sdp',
        emoji: '🔋',
        label: 'SDP',
        shortLabel: 'SDP',
        messageLabel: '🔋 SDP:',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'tai_nghe',
        emoji: '🎧',
        label: 'TAI NGHE',
        shortLabel: 'Tai nghe',
        messageLabel: '🎧 TAI NGHE: ',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'sim',
        emoji: '💳',
        label: 'SIM',
        shortLabel: 'SIM',
        messageLabel: '💳 SIM :',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'vas',
        emoji: '🔖',
        label: 'VAS',
        shortLabel: 'VAS',
        messageLabel: '🔖 VAS:',
        placeholder: 'VD: 1 / Có',
        enabled: true
    },
    {
        key: 'cam',
        emoji: '🍊',
        label: 'CAM',
        shortLabel: 'CAM',
        messageLabel: '🍊 CAM:',
        placeholder: 'VD: 1 / Có',
        enabled: true
    }
];

export const DEFAULT_TEMPLATE_CONFIG: SalesClosingTemplateConfig = {
    paymentFields: DEFAULT_PAYMENT_FIELDS,
    addonFields: DEFAULT_ADDON_FIELDS,
    addonSectionTitle: '👉🏻 Bán kèm:',
    achievedLabel: '🎯 Đạt: ',
    achievedUnit: 'ngành hàng',
    minAchievedThreshold: 3,
    warningText: 'Đạt dưới 3 ngành hàng — gửi thêm báo cáo hình ảnh hành động tư vấn TRẢ GÓP, SIM, BH.',
    pmhLabel: '🎁 PMH: ',
    pmhUsageTitle: '👉🏻 Sử dụng khai thác : '
};

export type DynamicValuesMap = Record<string, string>;

export interface SalesClosingEntry {
    id: string;
    reportDate: string; // YYYY-MM-DD
    storeName: string;
    employeeId: string;
    employeeName: string;
    // Giữ lại các trường cũ để tương thích ngược dữ liệu local đã lưu trước đó
    spc?: string;
    cashInfo?: string;
    installmentHc?: string;
    paylaterWallet?: string;
    paymentValues: DynamicValuesMap;
    addons: DynamicValuesMap;
    achievedCount: number;
    hasPmh: boolean;
    pmhUsages: string[];
    consultNote: string;
    createdAt: string; // ISO
    updatedAt: string; // ISO
}

export const LOCAL_STORAGE_KEY = 'saleshub_sales_closing_reports_v1';

/**
 * Chuẩn hóa dữ liệu thanh toán cho các bản ghi cũ (nếu có)
 */
export function getEntryPaymentValues(entry: Partial<SalesClosingEntry>): DynamicValuesMap {
    const base: DynamicValuesMap = { ...(entry.paymentValues || {}) };
    if (entry.spc !== undefined && base.spc === undefined) base.spc = entry.spc;
    if (entry.cashInfo !== undefined && base.cash_info === undefined) base.cash_info = entry.cashInfo;
    if (entry.installmentHc !== undefined && base.installment_hc === undefined) {
        base.installment_hc = entry.installmentHc;
    }
    if (entry.paylaterWallet !== undefined && base.paylater_wallet === undefined) {
        base.paylater_wallet = entry.paylaterWallet;
    }
    return base;
}

/**
 * Kiểm tra một mục bán kèm có phát sinh đạt ngành hàng hay không.
 * - Bỏ qua chuỗi rỗng, dấu "-", "không", "khong", "k", "ko", "0", "no", "none", "chưa"
 */
export function isAddonAchieved(value?: string | null): boolean {
    if (!value) return false;
    const normalized = value.trim().toLowerCase();
    if (!normalized) return false;
    const negativeTokens = new Set([
        '-',
        '--',
        '0',
        'k',
        'ko',
        'kh',
        'không',
        'khong',
        'no',
        'none',
        'chưa',
        'chua',
        'n/a',
        'na',
        'x'
    ]);
    if (negativeTokens.has(normalized)) return false;
    if (/^0+(?:[.,]0+)?\s*(?:cái|cai|sp|món|mon|đ|d|k|tr)?$/i.test(normalized)) return false;
    return true;
}

/**
 * Tính số ngành hàng đạt: mỗi mục bán kèm đang bật có dữ liệu / chọn Có / SL > 0 tính riêng 1 ngành hàng.
 */
export function calculateAchievedCount(
    addons: DynamicValuesMap,
    addonFields: TemplateFieldConfig[] = DEFAULT_ADDON_FIELDS
): number {
    return addonFields
        .filter((f) => f.enabled)
        .reduce((sum, item) => sum + (isAddonAchieved(addons[item.key]) ? 1 : 0), 0);
}

export function formatDisplayValue(value?: string | null): string {
    return (value || '').trim();
}

/**
 * Định dạng tin nhắn chuẩn theo cấu hình mẫu hiện hành (Cloud / Default).
 */
export function formatSalesClosingMessage(draft: {
    template: SalesClosingTemplateConfig;
    paymentValues: DynamicValuesMap;
    addons: DynamicValuesMap;
    hasPmh: boolean;
    pmhUsages: string[];
    consultNote?: string;
}): string {
    const { template } = draft;
    const activePaymentFields = template.paymentFields.filter((f) => f.enabled);
    const activeAddonFields = template.addonFields.filter((f) => f.enabled);
    const achievedCount = calculateAchievedCount(draft.addons, activeAddonFields);

    const paymentLines = activePaymentFields.map((field) => {
        const val = formatDisplayValue(draft.paymentValues[field.key]);
        return `${field.messageLabel} ${val}`.trimEnd();
    });

    const addonLines = activeAddonFields.map((item) => {
        const val = formatDisplayValue(draft.addons[item.key]);
        return `${item.messageLabel} ${val}`.trimEnd();
    });

    const lines: string[] = [
        ...paymentLines,
        '',
        template.addonSectionTitle || '👉🏻 Bán kèm:',
        ...addonLines,
        '',
        `${template.achievedLabel || '🎯 Đạt: '} ${achievedCount} ${template.achievedUnit || 'ngành hàng'}`.trimEnd(),
        '',
        `${template.pmhLabel || '🎁 PMH: '} ${draft.hasPmh ? 'có' : 'không'}`.trimEnd(),
        template.pmhUsageTitle || '👉🏻 Sử dụng khai thác : '
    ];

    if (draft.hasPmh) {
        const cleanedUsages = draft.pmhUsages.map((u) => u.trim()).filter(Boolean);
        if (cleanedUsages.length > 0) {
            cleanedUsages.forEach((usage, idx) => {
                lines.push(`${idx + 1}. ${usage}`);
            });
        } else {
            lines.push('1. ');
        }
    } else {
        lines.push('1. ');
    }

    if (achievedCount < template.minAchievedThreshold) {
        lines.push('');
        const warn =
            template.warningText.trim() ||
            `Đạt dưới ${template.minAchievedThreshold} ngành hàng — gửi thêm báo cáo hình ảnh hành động tư vấn TRẢ GÓP, SIM, BH.`;
        lines.push(`⚠️ Lưu ý: ${warn}`);
        if (draft.consultNote && draft.consultNote.trim()) {
            lines.push(`📝 Ghi chú tư vấn: ${draft.consultNote.trim()}`);
        }
    }

    return lines.join('\n');
}

export function getTodayLocalDate(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatShortDateVN(isoDate: string): string {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function loadLocalEntries(): SalesClosingEntry[] {
    try {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter((item): item is SalesClosingEntry => Boolean(item && item.id && item.reportDate))
            .map((item) => ({
                ...item,
                paymentValues: getEntryPaymentValues(item),
                addons: item.addons || {}
            }));
    } catch {
        return [];
    }
}

export function saveLocalEntries(entries: SalesClosingEntry[]): void {
    try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(entries));
    } catch {
        // Bỏ qua nếu bộ nhớ trình duyệt đầy
    }
}

export function normalizeTemplateConfig(raw: Partial<SalesClosingTemplateConfig> | null | undefined): SalesClosingTemplateConfig {
    if (!raw) return cloneTemplate(DEFAULT_TEMPLATE_CONFIG);
    return {
        paymentFields:
            Array.isArray(raw.paymentFields) && raw.paymentFields.length > 0
                ? raw.paymentFields.map((f, idx) => ({
                      key: String(f.key || `pay_${idx + 1}`),
                      emoji: String(f.emoji ?? ''),
                      label: String(f.label || `Mục ${idx + 1}`),
                      shortLabel: String(f.shortLabel || f.label || `Mục ${idx + 1}`),
                      messageLabel: String(f.messageLabel ?? `${f.emoji || ''} ${f.label || ''}:`),
                      placeholder: String(f.placeholder || ''),
                      enabled: f.enabled !== false
                  }))
                : cloneTemplate(DEFAULT_TEMPLATE_CONFIG).paymentFields,
        addonFields:
            Array.isArray(raw.addonFields) && raw.addonFields.length > 0
                ? raw.addonFields.map((f, idx) => ({
                      key: String(f.key || `addon_${idx + 1}`),
                      emoji: String(f.emoji ?? ''),
                      label: String(f.label || `Ngành ${idx + 1}`),
                      shortLabel: String(f.shortLabel || f.label || `Ngành ${idx + 1}`),
                      messageLabel: String(f.messageLabel ?? `${f.emoji || ''} ${f.label || ''}:`),
                      placeholder: String(f.placeholder || 'VD: 1 / Có'),
                      enabled: f.enabled !== false
                  }))
                : cloneTemplate(DEFAULT_TEMPLATE_CONFIG).addonFields,
        addonSectionTitle: String(raw.addonSectionTitle ?? DEFAULT_TEMPLATE_CONFIG.addonSectionTitle),
        achievedLabel: String(raw.achievedLabel ?? DEFAULT_TEMPLATE_CONFIG.achievedLabel),
        achievedUnit: String(raw.achievedUnit ?? DEFAULT_TEMPLATE_CONFIG.achievedUnit),
        minAchievedThreshold: Math.max(
            0,
            Math.min(20, Number.isFinite(Number(raw.minAchievedThreshold)) ? Number(raw.minAchievedThreshold) : 3)
        ),
        warningText: String(raw.warningText ?? DEFAULT_TEMPLATE_CONFIG.warningText),
        pmhLabel: String(raw.pmhLabel ?? DEFAULT_TEMPLATE_CONFIG.pmhLabel),
        pmhUsageTitle: String(raw.pmhUsageTitle ?? DEFAULT_TEMPLATE_CONFIG.pmhUsageTitle)
    };
}

export function cloneTemplate(tpl: SalesClosingTemplateConfig): SalesClosingTemplateConfig {
    return {
        ...tpl,
        paymentFields: tpl.paymentFields.map((f) => ({ ...f })),
        addonFields: tpl.addonFields.map((f) => ({ ...f }))
    };
}
