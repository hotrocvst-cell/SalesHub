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

export interface TransferFilterPreset {
    id: string;
    name: string;
    keywords: TransferFilterKeyword[];
    updatedAt: string;
    updatedBy?: string | null;
}

export type TransferFilterTrashItem =
    | {
          id: string;
          type: 'keyword' | 'batch';
          label: string;
          keywords: TransferFilterKeyword[];
          deletedAt: string;
          deletedBy?: string | null;
      }
    | {
          id: string;
          type: 'preset';
          label: string;
          preset: TransferFilterPreset;
          deletedAt: string;
          deletedBy?: string | null;
      };

export interface TransferFilterConfigResult {
    keywords: TransferFilterKeyword[];
    presets: TransferFilterPreset[];
    trash: TransferFilterTrashItem[];
    updatedAt: string | null;
    updatedBy: string | null;
    tableReady: boolean;
    storageType: 'cloud' | 'local';
    error?: string;
}
