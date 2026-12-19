import type {
  PaperPresetId,
  StickerBrandConfig,
  StickerCategoryId,
  StickerFontId,
  StickerLayoutMetrics,
  StickerPrintConfig,
  StickerStyleConfig,
  StickerTemplate,
} from './types';

export interface StickerCategoryMeta {
  id: StickerCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export const STICKER_CATEGORIES: StickerCategoryMeta[] = [
  {
    id: 'gia-soc',
    label: 'STICKER SẢN PHẨM GIÁ SỐC',
    shortLabel: 'Giá Sốc',
    description: 'Tem lục giác giảm giá, giá K, giá triệu, % giảm và tem màu ST',
  },
  {
    id: 'gio-vang',
    label: 'STICKER GIỜ VÀNG GIÁ SỐC',
    shortLabel: 'Giờ Vàng',
    description: 'Tem khung giờ vàng, poster đứng, tem ngang kệ hàng & tem tia Flash',
  },
  {
    id: 'trien-khai',
    label: 'STICKER TRIỂN KHAI',
    shortLabel: 'Triển Khai',
    description: 'Trả chậm 0%, đặc quyền quà tặng, thu cũ đổi mới & bảng triển khai ST',
  },
  {
    id: 'event',
    label: 'STICKER EVENT',
    shortLabel: 'Event',
    description: 'Khai trương, sinh nhật ST, đại tiệc giảm giá, ngày hội coupon & sự kiện',
  },
  {
    id: 'ban-chay',
    label: 'STICKER SẢN PHẨM BÁN CHẠY',
    shortLabel: 'Bán Chạy',
    description: 'Tem tròn sản phẩm bán chạy chuẩn & tem tròn kèm giá/nhãn',
  },
];

export interface QuickPaletteItem {
  id: string;
  label: string;
  frameColor: string;
  accentColor: string;
  bgColor: string;
  laserBlackWhite?: boolean;
}

export const QUICK_PALETTES: QuickPaletteItem[] = [
  {
    id: 'laser-bw',
    label: 'Đen Trắng (In Laser)',
    frameColor: '#000000',
    accentColor: '#e5e7eb',
    bgColor: '#ffffff',
    laserBlackWhite: true,
  },
  {
    id: 'blue-yellow',
    label: 'Xanh Dương • Vàng',
    frameColor: '#003DA5',
    accentColor: '#FFD400',
    bgColor: '#ffffff',
  },
  {
    id: 'black-yellow',
    label: 'Đen • Vàng ST',
    frameColor: '#111827',
    accentColor: '#FFD400',
    bgColor: '#ffffff',
  },
  {
    id: 'red-shock',
    label: 'Đỏ Giá Sốc',
    frameColor: '#D91C24',
    accentColor: '#FFD400',
    bgColor: '#ffffff',
  },
  {
    id: 'gold-black',
    label: 'Vàng Đen Nổi Bật',
    frameColor: '#B45309',
    accentColor: '#FDE047',
    bgColor: '#111827',
  },
  {
    id: 'purple-event',
    label: 'Tím Đỏ Event',
    frameColor: '#7C3AED',
    accentColor: '#F43F5E',
    bgColor: '#FDF2F8',
  },
];

export const STICKER_FONTS: { id: StickerFontId; label: string; cssStack: string }[] = [
  { id: 'UTM-Avo', label: 'UTM Avo (Chuẩn ST)', cssStack: "'UTM-Avo', 'Roboto', sans-serif" },
  { id: 'Montserrat', label: 'Montserrat (Hiện đại đậm)', cssStack: "'Montserrat', 'Roboto', sans-serif" },
  { id: 'Oswald', label: 'Oswald (Chữ cao mạnh mẽ)', cssStack: "'Oswald', 'Roboto', sans-serif" },
  { id: 'UTM-Colossalis', label: 'UTM Colossalis (Tiêu đề lớn)', cssStack: "'UTM-Colossalis', 'Montserrat', sans-serif" },
  { id: 'Lexend', label: 'Lexend (Dễ đọc sắc nét)', cssStack: "'Lexend', 'Roboto', sans-serif" },
  { id: 'Inter', label: 'Inter (Gọn sạch chuẩn UI)', cssStack: "'Inter', 'Roboto', sans-serif" },
];

export const PAPER_PRESETS: {
  id: PaperPresetId;
  label: string;
  widthMm: number;
  heightMm: number;
}[] = [
  { id: 'A4_PORTRAIT', label: 'A4 Dọc (210×297mm)', widthMm: 210, heightMm: 297 },
  { id: 'A4_LANDSCAPE', label: 'A4 Ngang (297×210mm)', widthMm: 297, heightMm: 210 },
  { id: 'A5_PORTRAIT', label: 'A5 Dọc (148×210mm)', widthMm: 148, heightMm: 210 },
  { id: 'A5_LANDSCAPE', label: 'A5 Ngang (210×148mm)', widthMm: 210, heightMm: 148 },
  { id: 'CUSTOM', label: 'Kích thước tùy chỉnh (mm)', widthMm: 210, heightMm: 297 },
];

export const GRID_PRESETS: { label: string; cols: number; rows: number; total: number }[] = [
  { label: '1 tem', cols: 1, rows: 1, total: 1 },
  { label: '2 tem (1×2)', cols: 1, rows: 2, total: 2 },
  { label: '4 tem (2×2)', cols: 2, rows: 2, total: 4 },
  { label: '6 tem (2×3)', cols: 2, rows: 3, total: 6 },
  { label: '8 tem (2×4)', cols: 2, rows: 4, total: 8 },
  { label: '9 tem (3×3)', cols: 3, rows: 3, total: 9 },
  { label: '12 tem (3×4)', cols: 3, rows: 4, total: 12 },
  { label: '16 tem (4×4)', cols: 4, rows: 4, total: 16 },
];

export const CIRCLE_DIAMETER_PRESETS = [60, 75, 91, 120, 150];

export const DEFAULT_STYLE: StickerStyleConfig = {
  laserBlackWhite: true,
  frameColor: '#000000',
  accentColor: '#e5e7eb',
  bgColor: '#ffffff',
  fontFamily: 'UTM-Avo',
  fontSizeScale: 1,
  strokeWidthScale: 1,
  showLogo: true,
  showStoreName: false,
};

export const DEFAULT_PRINT_CONFIG: StickerPrintConfig = {
  paperPreset: 'A4_PORTRAIT',
  customPaperWidthMm: 210,
  customPaperHeightMm: 297,
  layoutMode: 'grid',
  cols: 2,
  rows: 2,
  totalCount: 4,
  sizeMode: 'auto',
  customWidthMm: 90,
  customHeightMm: 100,
  customDiameterMm: 91,
  gapMm: 6,
  marginMm: 8,
  showCutLines: true,
};

const SIX_PER_PAGE_PRINT: StickerPrintConfig = {
  ...DEFAULT_PRINT_CONFIG,
  cols: 2,
  rows: 3,
  totalCount: 6,
};

export const DEFAULT_BRAND_CONFIG: StickerBrandConfig = {
  presetId: 'blue-yellow',
  brandName: 'SIÊU THỊ ST',
  storeDisplayName: 'ST — Điểm bán chuẩn',
  primaryColor: '#003DA5',
  accentColor: '#FFD400',
  logoDataUrl: '',
};

const baseContent = {
  mainTitle: 'GIẢM SỐC',
  subTitle: 'ƯU ĐÃI ĐẶC BIỆT',
  productName: 'NỒI CHIÊN KHÔNG DẦU SUNHOUSE 6L',
  oldPrice: '2.490.000đ',
  newPrice: '1.490.000đ',
  discountPercent: '-40%',
  applyTime: 'ÁP DỤNG: 01/12 - 15/12',
  startTime: '08:00',
  endTime: '10:00',
  highlightText: '0Đ TRẢ TRƯỚC • DUYỆT NHANH 5 PHÚT',
  detailText: 'Áp dụng toàn bộ Tivi, Tủ lạnh, Máy giặt, Gia dụng từ 3 triệu • Chỉ cần CCCD gắn chip',
  circleDiameterMm: 91,
};

export const BUILTIN_STICKER_TEMPLATES: StickerTemplate[] = [
  // 1. GIÁ SỐC (5)
  {
    id: 'hex-2price',
    category: 'gia-soc',
    shape: 'hex-2price',
    name: 'Lục Giác Giá Cũ & Giá Mới',
    tag: 'Lục giác • 2 giá',
    aspectRatio: 94 / 103.4,
    content: { ...baseContent },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'hex-k',
    category: 'gia-soc',
    shape: 'hex-k',
    name: 'Lục Giác Giá Dạng K (99K – 490K)',
    tag: 'Lục giác • Giá K',
    aspectRatio: 82.7 / 91,
    content: {
      ...baseContent,
      mainTitle: 'GIẢM SỐC',
      productName: 'BÌNH ĐUN SIÊU TỐC INOX 1.8L',
      oldPrice: '350K',
      newPrice: '199K',
      discountPercent: '-43%',
      applyTime: 'CHỈ ÁP DỤNG T7 & CN',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },
  {
    id: 'hex-million',
    category: 'gia-soc',
    shape: 'hex-million',
    name: 'Lục Giác Giá Hàng Triệu (5,99 TR)',
    tag: 'Lục giác • Triệu',
    aspectRatio: 94 / 103.4,
    content: {
      ...baseContent,
      mainTitle: 'GIẢM SỐC',
      productName: 'SMART TIVI SAMSUNG 4K 55 INCH',
      oldPrice: '11.490.000đ',
      newPrice: '8,49',
      discountPercent: '-26%',
      applyTime: 'ÁP DỤNG: 01/12 - 31/12',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'hex-percent',
    category: 'gia-soc',
    shape: 'hex-percent',
    name: 'Lục Giác Giảm Theo Phần Trăm (%)',
    tag: 'Lục giác • % Giảm',
    aspectRatio: 82.7 / 91,
    content: {
      ...baseContent,
      mainTitle: 'GIẢM SỐC',
      subTitle: 'SIÊU ƯU ĐÃI GIẢM ĐẾN',
      productName: 'TẤT CẢ GIA DỤNG & PHỤ KIỆN',
      oldPrice: '',
      newPrice: '50%',
      discountPercent: '-50%',
      applyTime: 'ÁP DỤNG ĐẾN HẾT THÁNG 12',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },
  {
    id: 'hex-brand',
    category: 'gia-soc',
    shape: 'hex-brand',
    name: 'Lục Giác Giá Sốc Màu ST',
    tag: 'Lục giác • Màu ST',
    aspectRatio: 94 / 103.4,
    content: {
      ...baseContent,
      mainTitle: 'GIẢM SỐC',
      productName: 'MÁY GIẶT LG INVERTER 9 KG',
      oldPrice: '9.990.000đ',
      newPrice: '6.990.000đ',
      discountPercent: '-30%',
      applyTime: 'ƯU ĐÃI: 05/12 - 20/12',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },

  // 2. GIỜ VÀNG GIÁ SỐC (4)
  {
    id: 'hex-golden',
    category: 'gio-vang',
    shape: 'hex-golden',
    name: 'Lục Giác Giờ Vàng Giá Sốc',
    tag: 'Lục giác • Khung giờ',
    aspectRatio: 94 / 103.4,
    content: {
      ...baseContent,
      mainTitle: 'GIỜ VÀNG GIÁ SỐC',
      productName: 'MÁY LỌC NƯỚC RO KANGAROO 9 LÕI',
      oldPrice: '5.490.000đ',
      newPrice: '3.290.000đ',
      discountPercent: '-40%',
      startTime: '08:00',
      endTime: '10:00',
      applyTime: 'THỨ 7 & CN • 06-07/12',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'poster-golden',
    category: 'gio-vang',
    shape: 'poster-golden',
    name: 'Poster Đứng Giờ Vàng (A5 / A4)',
    tag: 'Khung đứng • Flash',
    aspectRatio: 96 / 134.4,
    content: {
      ...baseContent,
      mainTitle: 'GIỜ VÀNG GIÁ SỐC',
      subTitle: 'FLASH SALE • KHUNG GIỜ VÀNG',
      productName: 'QUẠT ĐIỀU HÒA HÒA PHÁT 45L',
      oldPrice: '3.990.000đ',
      newPrice: '2.190.000đ',
      discountPercent: '-45%',
      startTime: '17:00',
      endTime: '19:00',
      applyTime: 'NGÀY ÁP DỤNG: DUY NHẤT 07/12/2026',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#D91C24',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'shelf-golden',
    category: 'gio-vang',
    shape: 'shelf-golden',
    name: 'Tem Ngang Kệ Giờ Vàng',
    tag: 'Tem ngang • Kệ hàng',
    aspectRatio: 136.5 / 96.5,
    content: {
      ...baseContent,
      mainTitle: 'GIỜ VÀNG GIÁ SỐC',
      productName: 'NỒI CƠM ĐIỆN TỬ SHARP 1.8L',
      oldPrice: '1.890.000đ',
      newPrice: '990.000đ',
      discountPercent: '-48%',
      startTime: '09:00',
      endTime: '11:00',
      applyTime: '06/12 - 07/12',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'burst-golden',
    category: 'gio-vang',
    shape: 'burst-golden',
    name: 'Tem Răng Cưa Giờ Vàng Flash',
    tag: 'Hình tròn tia • Flash',
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: 'GIỜ VÀNG GIÁ SỐC',
      productName: 'MÁY XAY SINH TỐ PHILIPS',
      oldPrice: '890.000đ',
      newPrice: '490.000đ',
      discountPercent: '-45%',
      startTime: '18:00',
      endTime: '20:00',
      applyTime: 'CHỦ NHẬT 07/12',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },

  // 3. TRIỂN KHAI (4)
  {
    id: 'deploy-installment',
    category: 'trien-khai',
    shape: 'deploy-installment',
    name: 'Triển Khai Trả Chậm 0% Lãi Suất',
    tag: 'Triển khai • Trả chậm',
    aspectRatio: 136.5 / 96.5,
    content: {
      ...baseContent,
      mainTitle: 'TRẢ CHẬM 0% LÃI SUẤT',
      subTitle: 'CHƯƠNG TRÌNH HỖ TRỢ',
      highlightText: '0Đ TRẢ TRƯỚC • DUYỆT NHANH 5 PHÚT',
      detailText: 'Áp dụng toàn bộ Tivi, Tủ lạnh, Máy giặt, Gia dụng từ 3 triệu • Chỉ cần CCCD gắn chip',
      applyTime: '01/12 - 31/12/2026',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'deploy-perk',
    category: 'trien-khai',
    shape: 'deploy-perk',
    name: 'Triển Khai Đặc Quyền / Quà Tặng',
    tag: 'Triển khai • Đặc quyền',
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: '★ ĐẶC QUYỀN MUA SẮM ★',
      subTitle: 'TẶNG NGAY PHIẾU MUA HÀNG',
      highlightText: '500.000Đ',
      detailText: 'Miễn phí giao lắp tận nhà • Bảo hành chính hãng 1 đổi 1 trong 30 ngày đầu',
      applyTime: 'ÁP DỤNG TẠI SIÊU THỊ • THÁNG 12',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },
  {
    id: 'deploy-tradein',
    category: 'trien-khai',
    shape: 'deploy-tradein',
    name: 'Triển Khai Thu Cũ Đổi Mới / Hoàn Tiền',
    tag: 'Triển khai • Trợ giá',
    aspectRatio: 136.5 / 96.5,
    content: {
      ...baseContent,
      mainTitle: 'THU CŨ ĐỔI MỚI',
      subTitle: 'TRỢ GIÁ LÊN ĐẾN',
      highlightText: '2 TRIỆU',
      detailText: 'Thu máy cũ mọi tình trạng • Lên đời Tivi, Máy lạnh, Tủ lạnh mới siêu tiết kiệm',
      applyTime: 'ÁP DỤNG: 01/12 - 31/12',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'deploy-board',
    category: 'trien-khai',
    shape: 'deploy-board',
    name: 'Bảng Triển Khai Chương Trình Siêu Thị',
    tag: 'Triển khai • Đa năng',
    aspectRatio: 96 / 134.4,
    content: {
      ...baseContent,
      mainTitle: 'GIAO LẮP NHANH TRONG NGÀY',
      subTitle: 'CHƯƠNG TRÌNH TRIỂN KHAI',
      highlightText: 'MIỄN PHÍ 100%',
      detailText: 'Áp dụng bán kính 20km • Đội ngũ kỹ thuật chuyên nghiệp • Kiểm tra an toàn điện miễn phí',
      applyTime: 'HIỆU LỰC: TỪ 01/12/2026',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },

  // 4. EVENT (5)
  {
    id: 'event-grand',
    category: 'event',
    shape: 'event-grand',
    name: 'Event Khai Trương Siêu Giảm Giá',
    tag: 'Event • Khai trương',
    aspectRatio: 96 / 134.4,
    content: {
      ...baseContent,
      mainTitle: 'KHAI TRƯƠNG',
      subTitle: 'SIÊU GIẢM GIÁ TƯNG BỪNG ĐẾN',
      highlightText: '50%',
      detailText: 'Quà tặng hấp dẫn cho 100 khách đầu tiên • Bốc thăm trúng Tivi & Gia dụng',
      applyTime: 'NGÀY 12/12 - 14/12/2026',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#D91C24',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'event-birthday',
    category: 'event',
    shape: 'event-birthday',
    name: 'Event Mừng Sinh Nhật Siêu Thị',
    tag: 'Event • Sinh nhật',
    isCircle: true,
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: 'MỪNG SINH NHẬT',
      subTitle: 'TRI ÂN KHÁCH HÀNG THÂN YÊU',
      highlightText: 'GIẢM ĐẾN 45%',
      detailText: 'Mua sắm có quà • Tặng thêm phiếu giảm giá 300K cho hóa đơn từ 2 triệu',
      applyTime: '15/12 - 20/12/2026',
      circleDiameterMm: 91,
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },
  {
    id: 'event-mega',
    category: 'event',
    shape: 'event-mega',
    name: 'Event Đại Tiệc Giảm Giá (Mega Sale)',
    tag: 'Event • Đại tiệc',
    aspectRatio: 136.5 / 96.5,
    content: {
      ...baseContent,
      mainTitle: 'ĐẠI TIỆC GIẢM GIÁ',
      subTitle: 'SĂN DEAL CỰC ĐỈNH • GIÁ RẺ CHẤN ĐỘNG',
      highlightText: 'SALE SỐC 50%',
      detailText: 'Hàng trăm sản phẩm Điện máy • Gia dụng giảm sâu chưa từng có',
      applyTime: 'T7 & CN • 13-14/12',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#D91C24',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'event-coupon',
    category: 'event',
    shape: 'event-coupon',
    name: 'Event Ngày Hội Mua Sắm (Coupon)',
    tag: 'Event • Ngày hội',
    aspectRatio: 136.5 / 96.5,
    content: {
      ...baseContent,
      mainTitle: '★ NGÀY HỘI MUA SẮM ★',
      subTitle: 'CUỐI TUẦN RỰC RỠ • ƯU ĐÃI NHÂN ĐÔI',
      highlightText: 'GIẢM THÊM 10%',
      detailText: 'Tặng kèm quà gia dụng cho mọi đơn hàng tham quan & mua sắm trực tiếp',
      applyTime: 'THỨ 7 - CHỦ NHẬT',
    },
    style: {
      ...DEFAULT_STYLE,
      laserBlackWhite: false,
      frameColor: '#003DA5',
      accentColor: '#FFD400',
      bgColor: '#ffffff',
    },
    printConfig: { ...DEFAULT_PRINT_CONFIG },
  },
  {
    id: 'event-special',
    category: 'event',
    shape: 'event-special',
    name: 'Event Chương Trình Đặc Biệt',
    tag: 'Event • Đặc biệt',
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: 'CHƯƠNG TRÌNH ĐẶC BIỆT',
      subTitle: 'ƯU ĐÃI ĐỘC QUYỀN TẠI SIÊU THỊ',
      highlightText: 'ĐỒNG GIÁ 99K',
      detailText: 'Số lượng có hạn • Áp dụng trực tiếp khi mua sắm trong khung chương trình',
      applyTime: 'DUY NHẤT TUẦN NÀY',
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT },
  },

  // 5. SẢN PHẨM BÁN CHẠY (2)
  {
    id: 'circle-bestseller',
    category: 'ban-chay',
    shape: 'circle-bestseller',
    name: 'Tem Tròn Sản Phẩm Bán Chạy (Chuẩn)',
    tag: 'Tem tròn • Chuẩn hiện tại',
    isCircle: true,
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: 'SẢN PHẨM',
      subTitle: 'BÁN CHẠY',
      circleDiameterMm: 91,
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT, customDiameterMm: 91 },
  },
  {
    id: 'circle-bestseller-price',
    category: 'ban-chay',
    shape: 'circle-bestseller-price',
    name: 'Tem Tròn Bán Chạy Kèm Giá / Nhãn',
    tag: 'Tem tròn • Có giá',
    isCircle: true,
    aspectRatio: 1,
    content: {
      ...baseContent,
      mainTitle: 'SẢN PHẨM',
      subTitle: 'BÁN CHẠY',
      newPrice: 'TOP #1',
      circleDiameterMm: 91,
    },
    style: { ...DEFAULT_STYLE },
    printConfig: { ...SIX_PER_PAGE_PRINT, customDiameterMm: 91 },
  },
];

export function computeStickerLayoutMetrics(
  template: StickerTemplate,
  printConfig: StickerPrintConfig,
  circleDiameterMm?: number
): StickerLayoutMetrics {
  const preset = PAPER_PRESETS.find((p) => p.id === printConfig.paperPreset);
  const paperWidthMm =
    printConfig.paperPreset === 'CUSTOM'
      ? Math.max(40, Math.min(594, printConfig.customPaperWidthMm || 210))
      : preset?.widthMm ?? 210;
  const paperHeightMm =
    printConfig.paperPreset === 'CUSTOM'
      ? Math.max(40, Math.min(841, printConfig.customPaperHeightMm || 297))
      : preset?.heightMm ?? 297;

  const paperLabel =
    printConfig.paperPreset === 'CUSTOM'
      ? `Tùy chỉnh (${paperWidthMm}×${paperHeightMm}mm)`
      : preset?.label ?? 'A4 Dọc';

  const cols = printConfig.layoutMode === 'single' ? 1 : Math.max(1, Math.min(10, printConfig.cols || 1));
  const rows = printConfig.layoutMode === 'single' ? 1 : Math.max(1, Math.min(12, printConfig.rows || 1));
  const margin = Math.max(0, Math.min(25, printConfig.marginMm ?? 8));
  const gap = Math.max(0, Math.min(25, printConfig.gapMm ?? 6));

  const availW = Math.max(20, paperWidthMm - margin * 2 - gap * (cols - 1));
  const availH = Math.max(20, paperHeightMm - margin * 2 - gap * (rows - 1));
  const cellW = availW / cols;
  const cellH = availH / rows;

  let stickerWidthMm: number;
  let stickerHeightMm: number;

  if (template.isCircle) {
    const maxDiam = Math.floor(Math.min(cellW, cellH));
    const desired =
      printConfig.sizeMode === 'custom'
        ? printConfig.customDiameterMm || circleDiameterMm || 91
        : circleDiameterMm && circleDiameterMm > 0
          ? Math.min(maxDiam, circleDiameterMm)
          : maxDiam;
    const diam = Math.max(25, Math.min(180, desired));
    stickerWidthMm = diam;
    stickerHeightMm = diam;
  } else if (printConfig.sizeMode === 'custom') {
    stickerWidthMm = Math.max(20, Math.min(paperWidthMm, printConfig.customWidthMm || 90));
    stickerHeightMm = Math.max(20, Math.min(paperHeightMm, printConfig.customHeightMm || 100));
  } else {
    const ratio = template.aspectRatio || 1;
    let w = cellW;
    let h = w / ratio;
    if (h > cellH) {
      h = cellH;
      w = h * ratio;
    }
    stickerWidthMm = Math.round(w * 10) / 10;
    stickerHeightMm = Math.round(h * 10) / 10;
  }

  const perPage = cols * rows;
  const totalCount =
    printConfig.layoutMode === 'single'
      ? 1
      : Math.max(1, Math.min(300, printConfig.totalCount || perPage));
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

  return {
    paperWidthMm,
    paperHeightMm,
    paperLabel,
    stickerWidthMm,
    stickerHeightMm,
    cols,
    rows,
    perPage,
    totalCount,
    totalPages,
  };
}
