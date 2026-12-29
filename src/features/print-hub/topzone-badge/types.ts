export type MemojiGender = 'all' | 'man' | 'woman';

export type PrintLayoutMode = 'single' | 'double_same' | 'double_diff';

export interface MemojiAsset {
    id: string;
    label: string;
    gender: 'man' | 'woman';
    src: string;
}

export interface BadgeDraft {
    fullName: string;
    userCode: string;
    memojiSrc: string;
    /** Tỷ lệ kích thước memoji (0.45 -> 1.65) */
    memojiScale: number;
    /** Độ dịch ngang (% chiều rộng thẻ) */
    memojiX: number;
    /** Độ dịch dọc (% chiều cao thẻ, dương = xuống dưới) */
    memojiY: number;
    /** Hệ số cỡ chữ họ tên (0.7 -> 1.35) */
    nameScale: number;
    /** Hệ số cỡ chữ user (0.7 -> 1.35) */
    userScale: number;
    /** Hiển thị quầng sáng nhẹ phía sau memoji */
    showGlow: boolean;
}

export const BADGE_WIDTH_MM = 54;
export const BADGE_HEIGHT_MM = 86;
export const TOPZONE_BADGE_BG_SRC = '/print-assets/topzone-badge/topzone-bg.png';

export const MEMOJI_LIBRARY: MemojiAsset[] = [
    // Mẫu Nam (10 mẫu)
    { id: 'man-3', label: 'Nam 01', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/3.png' },
    { id: 'man-6', label: 'Nam 02', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/6.png' },
    { id: 'man-7', label: 'Nam 03', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/7.png' },
    { id: 'man-9', label: 'Nam 04', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/9.png' },
    { id: 'man-10', label: 'Nam 05', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/10.png' },
    { id: 'man-13', label: 'Nam 06', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/13.png' },
    { id: 'man-15', label: 'Nam 07', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/15.png' },
    { id: 'man-18', label: 'Nam 08', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/18.png' },
    { id: 'man-19', label: 'Nam 09', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/19.png' },
    { id: 'man-24', label: 'Nam 10', gender: 'man', src: '/print-assets/topzone-badge/memoji/man/24.png' },
    // Mẫu Nữ (8 mẫu)
    { id: 'woman-1', label: 'Nữ 01', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/1_1.png' },
    { id: 'woman-2', label: 'Nữ 02', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/2_1.png' },
    { id: 'woman-4', label: 'Nữ 03', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/4_1.png' },
    { id: 'woman-6', label: 'Nữ 04', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/6_1.png' },
    { id: 'woman-8', label: 'Nữ 05', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/8_1.png' },
    { id: 'woman-12', label: 'Nữ 06', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/12_1.png' },
    { id: 'woman-16', label: 'Nữ 07', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/16_1.png' },
    { id: 'woman-18', label: 'Nữ 08', gender: 'woman', src: '/print-assets/topzone-badge/memoji/woman/18_1.png' },
];

export const DEFAULT_MEMOJI_TRANSFORM = {
    memojiScale: 1,
    memojiX: 0,
    memojiY: 0,
} as const;

export function createDefaultBadge(overrides: Partial<BadgeDraft> = {}): BadgeDraft {
    return {
        fullName: 'PHÁT TÀI',
        userCode: '123456',
        memojiSrc: MEMOJI_LIBRARY[0].src,
        memojiScale: DEFAULT_MEMOJI_TRANSFORM.memojiScale,
        memojiX: DEFAULT_MEMOJI_TRANSFORM.memojiX,
        memojiY: DEFAULT_MEMOJI_TRANSFORM.memojiY,
        nameScale: 1,
        userScale: 1,
        showGlow: false,
        ...overrides,
    };
}
