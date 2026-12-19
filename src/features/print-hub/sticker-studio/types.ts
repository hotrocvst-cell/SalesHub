export type StickerCategoryId =
  | 'gia-soc'
  | 'gio-vang'
  | 'trien-khai'
  | 'event'
  | 'ban-chay';

export type StickerShape =
  | 'hex-2price'
  | 'hex-k'
  | 'hex-million'
  | 'hex-percent'
  | 'hex-brand'
  | 'hex-golden'
  | 'poster-golden'
  | 'shelf-golden'
  | 'burst-golden'
  | 'deploy-installment'
  | 'deploy-perk'
  | 'deploy-tradein'
  | 'deploy-board'
  | 'event-grand'
  | 'event-birthday'
  | 'event-mega'
  | 'event-coupon'
  | 'event-special'
  | 'circle-bestseller'
  | 'circle-bestseller-price';

export type PaperPresetId =
  | 'A4_PORTRAIT'
  | 'A4_LANDSCAPE'
  | 'A5_PORTRAIT'
  | 'A5_LANDSCAPE'
  | 'CUSTOM';

export type StickerFontId =
  | 'UTM-Avo'
  | 'Montserrat'
  | 'Oswald'
  | 'UTM-Colossalis'
  | 'Lexend'
  | 'Inter';

export interface StickerContentData {
  mainTitle: string;
  subTitle: string;
  productName: string;
  oldPrice: string;
  newPrice: string;
  discountPercent: string;
  applyTime: string;
  startTime: string;
  endTime: string;
  highlightText: string;
  detailText: string;
  circleDiameterMm: number;
}

export interface StickerStyleConfig {
  laserBlackWhite: boolean;
  frameColor: string;
  accentColor: string;
  bgColor: string;
  fontFamily: StickerFontId;
  fontSizeScale: number;
  strokeWidthScale: number;
  showLogo: boolean;
  showStoreName: boolean;
}

export interface StickerPrintConfig {
  paperPreset: PaperPresetId;
  customPaperWidthMm: number;
  customPaperHeightMm: number;
  layoutMode: 'single' | 'grid';
  cols: number;
  rows: number;
  totalCount: number;
  sizeMode: 'auto' | 'custom';
  customWidthMm: number;
  customHeightMm: number;
  customDiameterMm: number;
  gapMm: number;
  marginMm: number;
  showCutLines: boolean;
}

export interface StickerTemplate {
  id: string;
  baseId?: string;
  category: StickerCategoryId;
  shape: StickerShape;
  name: string;
  tag: string;
  isCustom?: boolean;
  isCircle?: boolean;
  aspectRatio: number; // width / height
  content: StickerContentData;
  style: StickerStyleConfig;
  printConfig: StickerPrintConfig;
}

export interface StickerBrandConfig {
  presetId: 'blue-yellow' | 'black-yellow' | 'custom';
  brandName: string;
  storeDisplayName: string;
  primaryColor: string;
  accentColor: string;
  logoDataUrl: string;
}

export interface StickerLayoutMetrics {
  paperWidthMm: number;
  paperHeightMm: number;
  paperLabel: string;
  stickerWidthMm: number;
  stickerHeightMm: number;
  cols: number;
  rows: number;
  perPage: number;
  totalCount: number;
  totalPages: number;
}

