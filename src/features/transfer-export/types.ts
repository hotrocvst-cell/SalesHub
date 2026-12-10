export interface TransferExportRow {
    storeName: string;
    requestCode: string;
}

export interface TransferExportStoreGroup {
    storeName: string;
    requestCodes: string[];
}

export interface ParsedTransferMessage {
    timeSlot: string | null;
    updatedAtText: string | null;
    excelUrl: string | null;
}

export interface TransferFilterKeyword {
    id: string;
    keyword: string;
    enabled: boolean;
}

export interface TransferFilterConfigResult {
    keywords: TransferFilterKeyword[];
    updatedAt: string | null;
    updatedBy: string | null;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}
