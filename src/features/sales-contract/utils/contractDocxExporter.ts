import {
    AlignmentType,
    BorderStyle,
    Document,
    Packer,
    Paragraph,
    ShadingType,
    Table,
    TableCell,
    TableRow,
    TextRun,
    UnderlineType,
    VerticalAlign,
    WidthType
} from 'docx';
import type {
    CalculatedProductItem,
    ContractDocType,
    ContractMeta,
    PartyInfo
} from '../types';
import { CONTRACT_DOCX_EXPORT_ACCESS } from '../../../core/config/constants';
import { getEffectiveAccountTier } from '../../../core/lib/authService';
import type { CurrentUser } from '../../../shared/contexts/AuthContext';
import {
    calculateContractTotals,
    formatContractCode,
    formatSlashedDate,
    formatVnd,
    numberToVietnameseWords,
    splitDateParts
} from './contractHelpers';

export interface DocxBuildContext {
    meta: ContractMeta;
    seller: PartyInfo;
    buyer: PartyInfo;
    items: CalculatedProductItem[];
}

export function canExportContractDocx(user?: Partial<CurrentUser> | null): boolean {
    if (!user) return false;
    if (user.role && CONTRACT_DOCX_EXPORT_ACCESS.allowed_roles.includes(user.role)) {
        return true;
    }
    const effectiveTier = getEffectiveAccountTier(user);
    return (CONTRACT_DOCX_EXPORT_ACCESS.allowed_tiers as readonly string[]).includes(effectiveTier);
}

const FONT_FAMILY = 'Times New Roman';
const COLOR_BLACK = '000000';
const COLOR_RED = 'C00000';
const COLOR_WHITE = 'FFFFFF';
const COLOR_SLATE = '334155';

// A4 = 210mm x 297mm -> margins 14mm top/bottom, 16mm left/right
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;
const MARGIN_TB = 794;
const MARGIN_LR = 907;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_LR * 2; // 10092 twips

const SOLID_BORDER = { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK };
const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: COLOR_WHITE };
const ALL_BORDERS = {
    top: SOLID_BORDER,
    bottom: SOLID_BORDER,
    left: SOLID_BORDER,
    right: SOLID_BORDER
};
const NO_TABLE_BORDERS = {
    top: NO_BORDER,
    bottom: NO_BORDER,
    left: NO_BORDER,
    right: NO_BORDER,
    insideHorizontal: NO_BORDER,
    insideVertical: NO_BORDER
};

function dOrBlank(value: string | undefined, fallback = ''): string {
    const trimmed = (value || '').trim();
    return trimmed || fallback;
}

interface RunOpts {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    color?: string;
    size?: number; // points (e.g. 10 = 20 half-points)
}

function r(text: string, opts: RunOpts = {}): TextRun {
    return new TextRun({
        text,
        font: FONT_FAMILY,
        bold: opts.bold,
        italics: opts.italics,
        color: opts.color || COLOR_BLACK,
        size: Math.round((opts.size ?? 10) * 2),
        underline: opts.underline ? { type: UnderlineType.SINGLE } : undefined
    });
}

function p(
    children: TextRun[] | string,
    opts: {
        align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        spaceBefore?: number;
        spaceAfter?: number;
        line?: number;
        indentLeft?: number;
        pageBreakBefore?: boolean;
        borderTop?: boolean;
        borderBottom?: boolean;
        shading?: string;
    } = {}
): Paragraph {
    const runs = typeof children === 'string' ? [r(children)] : children;
    return new Paragraph({
        children: runs,
        alignment: opts.align ?? AlignmentType.LEFT,
        pageBreakBefore: opts.pageBreakBefore,
        spacing: {
            before: opts.spaceBefore ?? 0,
            after: opts.spaceAfter ?? 60,
            line: opts.line ?? 280
        },
        indent: opts.indentLeft ? { left: opts.indentLeft } : undefined,
        shading: opts.shading ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.shading } : undefined,
        border:
            opts.borderTop || opts.borderBottom
                ? {
                      top: opts.borderTop ? { style: BorderStyle.SINGLE, size: 4, color: '94A3B8', space: 4 } : undefined,
                      bottom: opts.borderBottom ? { style: BorderStyle.SINGLE, size: 4, color: '94A3B8', space: 4 } : undefined
                  }
                : undefined
    });
}

function multilineParagraphs(text: string, prefixRuns: TextRun[] = [], size = 9.5, spaceAfter = 30): Paragraph[] {
    const lines = (text || '').split('\n');
    return lines.map((line, idx) =>
        p([...(idx === 0 ? prefixRuns : []), r(line, { size })], { spaceAfter })
    );
}

function cell(
    children: Paragraph[] | string,
    opts: {
        widthPct?: number;
        colSpan?: number;
        bold?: boolean;
        color?: string;
        size?: number;
        align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        bordered?: boolean;
        shading?: string;
        padX?: number;
        padY?: number;
    } = {}
): TableCell {
    const paragraphs =
        typeof children === 'string'
            ? [
                  p([r(children, { bold: opts.bold, color: opts.color, size: opts.size ?? 9.5 })], {
                      align: opts.align ?? AlignmentType.LEFT,
                      spaceAfter: 0,
                      line: 250
                  })
              ]
            : children;

    return new TableCell({
        children: paragraphs,
        columnSpan: opts.colSpan,
        width: opts.widthPct
            ? { size: opts.widthPct, type: WidthType.PERCENTAGE }
            : undefined,
        borders: opts.bordered === false ? { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER } : ALL_BORDERS,
        shading: opts.shading ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.shading } : undefined,
        verticalAlign: VerticalAlign.CENTER,
        margins: {
            top: opts.padY ?? 55,
            bottom: opts.padY ?? 55,
            left: opts.padX ?? 95,
            right: opts.padX ?? 95
        }
    });
}

function borderedTable(rows: TableRow[]): Table {
    return new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        rows,
        borders: {
            top: SOLID_BORDER,
            bottom: SOLID_BORDER,
            left: SOLID_BORDER,
            right: SOLID_BORDER,
            insideHorizontal: SOLID_BORDER,
            insideVertical: SOLID_BORDER
        }
    });
}

function borderlessTable(rows: TableRow[]): Table {
    return new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        rows,
        borders: NO_TABLE_BORDERS
    });
}

function kvBorderlessRows(entries: [string, string][], labelWidthPct = 28): TableRow[] {
    return entries.map(
        ([k, v]) =>
            new TableRow({
                cantSplit: true,
                children: [
                    cell(k, { widthPct: labelWidthPct, bold: true, bordered: false, padX: 0, padY: 25, size: 10 }),
                    cell(':', { widthPct: 4, align: AlignmentType.CENTER, bordered: false, padX: 0, padY: 25, size: 10 }),
                    cell(v, { widthPct: 100 - labelWidthPct - 4, bordered: false, padX: 0, padY: 25, size: 10 })
                ]
            })
    );
}

/**
 * 1. HỢP ĐỒNG MUA BÁN (Mẫu Pháp Chế_111124_DMX_VN)
 */
function buildPurchaseContract(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const totals = calculateContractTotals(items, meta);
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);

    const partyRows: TableRow[] = [
        new TableRow({
            cantSplit: true,
            children: [
                cell(
                    [
                        p([r(`BÊN MUA (BÊN A): ${dOrBlank(buyer.companyName)}`, { bold: true, size: 9.5 })], {
                            spaceAfter: 0,
                            line: 250
                        })
                    ],
                    { colSpan: 3, widthPct: 100 }
                )
            ]
        }),
        ...(
            [
                ['Trụ sở đăng ký', dOrBlank(buyer.registeredAddress), false],
                ['Mã số thuế', dOrBlank(buyer.taxCode), false],
                ['Điện thoại – Fax', dOrBlank(buyer.phoneFax), false],
                ['Số tài khoản', dOrBlank(buyer.bankAccount), false],
                ['Tại ngân hàng', dOrBlank(buyer.bankName), false],
                ['Đại diện bởi', dOrBlank(buyer.representative), false],
                ['Chức vụ', dOrBlank(buyer.representativeTitle), false]
            ] as [string, string, boolean][]
        ).map(
            ([label, val, boldVal]) =>
                new TableRow({
                    cantSplit: true,
                    children: [
                        cell(label, { widthPct: 26, bold: true, size: 9.5 }),
                        cell(':', { widthPct: 4, align: AlignmentType.CENTER, size: 9.5, padX: 20 }),
                        cell(multilineParagraphs(val, [], 9.5, 0), { widthPct: 70, bold: boldVal, size: 9.5 })
                    ]
                })
        ),
        new TableRow({
            cantSplit: true,
            children: [
                cell(
                    [
                        p(
                            [
                                r('BÊN BÁN (BÊN B): ', { bold: true, size: 9.5 }),
                                r(dOrBlank(seller.companyName), { bold: true, size: 9.5, color: COLOR_RED })
                            ],
                            { spaceAfter: 0, line: 250 }
                        )
                    ],
                    { colSpan: 3, widthPct: 100 }
                )
            ]
        }),
        ...(
            [
                ['Trụ sở đăng ký', dOrBlank(seller.registeredAddress), true],
                ['Văn phòng điều hành', dOrBlank(seller.operatingAddress), true],
                ['Mã số thuế', dOrBlank(seller.taxCode), true],
                ['Điện thoại – Fax', dOrBlank(seller.phoneFax), false],
                ['Số tài khoản', dOrBlank(seller.bankAccount), false],
                ['Tại ngân hàng', dOrBlank(seller.bankName), false],
                ['Đại diện bởi', dOrBlank(seller.representative), false],
                ['Chức vụ', dOrBlank(seller.representativeTitle), false]
            ] as [string, string, boolean][]
        ).map(
            ([label, val, boldVal]) =>
                new TableRow({
                    cantSplit: true,
                    children: [
                        cell(label, { widthPct: 26, bold: true, size: 9.5 }),
                        cell(':', { widthPct: 4, align: AlignmentType.CENTER, size: 9.5, padX: 20 }),
                        cell(
                            boldVal
                                ? [p([r(val, { bold: true, size: 9.5 })], { spaceAfter: 0, line: 250 })]
                                : multilineParagraphs(val, [], 9.5, 0),
                            { widthPct: 70 }
                        )
                    ]
                })
        )
    ];

    const productRows: TableRow[] = [
        new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
                cell('STT/NO.', { widthPct: 10, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('Mô tả hàng hóa', { widthPct: 40, bold: true, size: 9.5 }),
                cell('Số lượng', { widthPct: 12, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('Đơn giá (VND)', { widthPct: 18, bold: true, align: AlignmentType.RIGHT, size: 9.5 }),
                cell('Thành tiền (VND)', { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
            ]
        }),
        ...(items.length > 0
            ? items.map(
                  (it, idx) =>
                      new TableRow({
                          cantSplit: true,
                          children: [
                              cell(String(idx + 1).padStart(2, '0'), { widthPct: 10, align: AlignmentType.CENTER, size: 9.5 }),
                              cell(it.name, { widthPct: 40, size: 9.5 }),
                              cell(String(it.quantity).padStart(2, '0'), { widthPct: 12, align: AlignmentType.CENTER, size: 9.5 }),
                              cell(formatVnd(it.unitPriceBeforeVat), { widthPct: 18, align: AlignmentType.RIGHT, size: 9.5 }),
                              cell(formatVnd(it.amountBeforeVat), { widthPct: 20, align: AlignmentType.RIGHT, size: 9.5 })
                          ]
                      })
              )
            : [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('01', { widthPct: 10, align: AlignmentType.CENTER, size: 9.5 }),
                          cell('', { widthPct: 40, size: 9.5 }),
                          cell('', { widthPct: 12, align: AlignmentType.CENTER, size: 9.5 }),
                          cell('', { widthPct: 18, align: AlignmentType.RIGHT, size: 9.5 }),
                          cell('', { widthPct: 20, align: AlignmentType.RIGHT, size: 9.5 })
                      ]
                  })
              ]),
        new TableRow({
            cantSplit: true,
            children: [
                cell('Tổng tiền (chưa thuế)', { colSpan: 3, widthPct: 62, bold: true, size: 9.5 }),
                cell('', { widthPct: 18, size: 9.5 }),
                cell(formatVnd(totals.totalBeforeVat), { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
            ]
        }),
        new TableRow({
            cantSplit: true,
            children: [
                cell('Thuế giá trị gia tăng', { colSpan: 3, widthPct: 62, bold: true, size: 9.5 }),
                cell('', { widthPct: 18, size: 9.5 }),
                cell(formatVnd(totals.totalVat), { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
            ]
        }),
        new TableRow({
            cantSplit: true,
            children: [
                cell('Tổng tiền (đã bao gồm VAT)', { colSpan: 3, widthPct: 62, bold: true, size: 9.5 }),
                cell('', { widthPct: 18, size: 9.5 }),
                cell(formatVnd(totals.totalAfterVat), { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
            ]
        })
    ];

    const sigTable = borderlessTable([
        new TableRow({
            cantSplit: true,
            children: [
                cell(
                    [
                        p([r('Đại Diện Bên A', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 900 }),
                        p([r('Bởi: ', { bold: true, size: 9.5 }), r(dOrBlank(buyer.companyName), { size: 9.5 })], { spaceAfter: 30 }),
                        p([r('Tên: ', { bold: true, size: 9.5 }), r(dOrBlank(buyer.representative), { size: 9.5 })], { spaceAfter: 30 }),
                        ...multilineParagraphs(dOrBlank(buyer.representativeTitle), [r('Chức vụ: ', { bold: true, size: 9.5 })], 9.5, 20)
                    ],
                    { widthPct: 50, bordered: false, padX: 80 }
                ),
                cell(
                    [
                        p([r('Đại Diện Bên B', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 900 }),
                        p([r('Bởi: ', { bold: true, size: 9.5 }), r(dOrBlank(seller.companyName), { size: 9.5 })], { spaceAfter: 30 }),
                        p([r('Tên: ', { bold: true, size: 9.5 }), r(dOrBlank(seller.representative), { size: 9.5 })], { spaceAfter: 30 }),
                        ...multilineParagraphs(
                            dOrBlank(seller.representativeTitle, 'GIÁM ĐỐC BÁN HÀNG'),
                            [r('Chức vụ: ', { bold: true, size: 9.5 })],
                            9.5,
                            20
                        )
                    ],
                    { widthPct: 50, bordered: false, padX: 80 }
                )
            ]
        })
    ]);

    return [
        p([r('HỢP ĐỒNG MUA BÁN', { bold: true, size: 12 })], {
            align: AlignmentType.CENTER,
            spaceAfter: 30,
            pageBreakBefore
        }),
        p([r(`Số./No.: ${contractCode}`, { size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 100 }),
        p(
            [
                r(`Hôm nay, ngày ${formatSlashedDate(meta.signDate)} (“`, { size: 9.5 }),
                r('Ngày Ký', { bold: true, size: 9.5 }),
                r('”), chúng tôi gồm có:', { size: 9.5 })
            ],
            { spaceAfter: 80 }
        ),
        borderedTable(partyRows),
        p(
            [
                r('Sau khi bàn bạc, hai bên thống nhất ký kết Hợp Đồng Mua Bán này (“', { size: 9.5 }),
                r('Hợp Đồng', { bold: true, size: 9.5 }),
                r('”) với các điều khoản sau:', { size: 9.5 })
            ],
            { spaceBefore: 100, spaceAfter: 80 }
        ),
        p([r('ĐIỀU 1: ĐỐI TƯỢNG HỢP ĐỒNG', { bold: true, underline: true, size: 10 })], { spaceAfter: 50 }),
        p(
            [
                r('1.1 Bên B đồng ý bán và Bên A đồng ý mua sản phẩm của Bên B với chủng loại, tính năng kỹ thuật và giá cả cụ thể như sau (Sau đây gọi tắt là “', { size: 9.5 }),
                r('Sản Phẩm', { bold: true, size: 9.5 }),
                r('”):', { size: 9.5 })
            ],
            { spaceAfter: 70 }
        ),
        borderedTable(productRows),
        p([r(`Tổng giá bằng chữ: ${numberToVietnameseWords(totals.totalAfterVat)}`, { bold: true, size: 9.5 })], {
            spaceBefore: 70,
            spaceAfter: 60
        }),
        p(
            [
                r('1.2 Tổng tiền mà Bên A phải thanh toán cho Bên B theo quy định tại Điều 1.1 (“', { size: 9.5 }),
                r('Giá Sản Phẩm', { bold: true, size: 9.5 }),
                r('”) là chi phí cố định không thay đổi trong suốt quá trình thực hiện Hợp Đồng và chưa bao gồm phần chi phí vật tư và/hoặc các chi phí khác phát sinh khi lắp đặt (nếu có). Các chi phí phát sinh này được quy định tại website: ', { size: 9.5 }),
                r('https://www.dienmayxanh.com/kinh-nghiem-hay/chinh-sach-giao-hang-lap-dat-1261528', { bold: true, size: 9.5 }),
                r(' vào thời điểm lắp đặt.', { size: 9.5 })
            ],
            { align: AlignmentType.JUSTIFIED, spaceAfter: 55 }
        ),
        p(
            [
                r('1.3 Giá Sản Phẩm được Bên A thanh toán cho Bên B theo quy định tại Điều 3 Hợp Đồng này. Chi phí vật tư và/hoặc chi phí khác phát sinh khi lắp đặt sẽ được thanh toán bằng tiền mặt/chuyển khoản ngay khi Bên B lắp đặt cho Bên A hoàn tất.', { size: 9.5 })
            ],
            { align: AlignmentType.JUSTIFIED, spaceAfter: 50 }
        ),
        p([r('1.4 Trường hợp Sản Phẩm cần lắp đặt thì Bên A chịu trách nhiệm chuẩn bị các thiết bị sau và điểm chờ đấu nối cụ thể:', { size: 9.5 })], {
            align: AlignmentType.JUSTIFIED,
            spaceAfter: 35
        }),
        p(
            [
                r('a. ', { size: 9.5 }),
                r('Điểm lắp đặt cao trên 4m (tính từ sàn)', { bold: true, size: 9.5 }),
                r(' thì Bên A tự chuẩn bị thang phù hợp hoặc dàn giáo.', { size: 9.5 })
            ],
            { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 35 }
        ),
        p(
            [
                r('b. Liên quan đến thiết bị cần cấp và thoát nước, Bên A cần phải có ', { size: 9.5 }),
                r('ống âm chờ cấp vào máy', { bold: true, size: 9.5 }),
                r(' và ra các ', { size: 9.5 }),
                r('thiết bị sẵn tại vị trí lắp máy', { bold: true, size: 9.5 }),
                r(' (Đầu chờ nước cấp, đầu ra nóng, Bộ pha nước ra nóng lạnh, ống thoát nước, v.v.).', { size: 9.5 })
            ],
            { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 70 }
        ),
        p([r('ĐIỀU 2: THỜI GIAN VÀ ĐỊA ĐIỂM GIAO HÀNG', { bold: true, underline: true, size: 10 })], { spaceAfter: 45 }),
        p(
            [
                r('2.1 Thời gian giao hàng: Bên B thực hiện giao Hàng hóa trong vòng ba (03) kể từ ngày Bên B được Ngân hàng báo có đúng, đầy đủ Giá Sản Phẩm vào tài khoản ngân hàng của Bên B. Trường hợp ngày Ngân hàng báo có rơi vào thứ bảy, chủ nhật hoặc ngày nghỉ Lễ, Tết theo quy định pháp luật thì thời hạn bắt đầu được tính từ ngày làm việc tiếp theo hoặc theo thông báo của Bên B (tùy trường hợp).', { size: 9.5 })
            ],
            { align: AlignmentType.JUSTIFIED, spaceAfter: 45 }
        ),
        p(
            [
                r('2.2 ', { size: 9.5 }),
                r('Địa điểm giao hàng:', { bold: true, size: 9.5 }),
                r(` Tại địa chỉ: ${dOrBlank(meta.deliveryAddress, '[]')}`, { size: 9.5 })
            ],
            { spaceAfter: 70 }
        ),
        p([r('ĐIỀU 3: THANH TOÁN', { bold: true, underline: true, size: 10 })], { spaceAfter: 45 }),
        p(
            [
                r('3.1 Bên A sẽ thanh toán 100% Giá Sản Phẩm cho Bên B bằng các chuyển khoản vào tài khoản ngân hàng của Bên B sau khi Hợp Đồng được ký kết. Thông tin tài khoản ngân hàng của Bên B:', { size: 9.5 })
            ],
            { align: AlignmentType.JUSTIFIED, spaceAfter: 35 }
        ),
        p(
            [
                r('- Chủ tài khoản: ', { size: 9.5 }),
                r(dOrBlank(seller.companyName), { bold: true, color: COLOR_RED, size: 9.5 })
            ],
            { indentLeft: 360, spaceAfter: 25 }
        ),
        p([r(`- Số tài khoản: ${dOrBlank(seller.bankAccount, '...............................................')}`, { size: 9.5 })], {
            indentLeft: 360,
            spaceAfter: 25
        }),
        p([r(`- Tại ngân hàng: ${dOrBlank(seller.bankName, '..............................................')}`, { size: 9.5 })], {
            indentLeft: 360,
            spaceAfter: 45
        }),
        p([r('3.2 Xuất hóa đơn:', { size: 9.5 })], { spaceAfter: 25 }),
        p([r('a. Giao hàng khu vực Hồ Chí Minh: Bên B trực tiếp giao hàng và xuất hóa đơn cho Bên A', { size: 9.5 })], {
            indentLeft: 320,
            spaceAfter: 25
        }),
        p([r('b. Giao hàng ở tỉnh: Bên B ủy quyền cho Chi nhánh của Bên B tại các tỉnh giao hàng và xuất hóa đơn cho Bên A.', { size: 9.5 })], {
            indentLeft: 320,
            spaceAfter: 70
        }),
        p([r('ĐIỀU 4: CHÍNH SÁCH BẢO HÀNH, ĐỔI, TRẢ SẢN PHẨM VÀ HOÀN TIỀN', { bold: true, underline: true, size: 10 })], { spaceAfter: 45 }),
        p([r('4.1 Sản Phẩm do Bên B cung cấp sẽ được bảo hành theo tiêu chuẩn của nhà sản xuất hoặc nhà phân phối. Sản phẩm sẽ được kích hoạt bảo hành ngay tại thời điểm Bên B xuất hóa đơn VAT cho Bên A.', { size: 9.5 })], {
            align: AlignmentType.JUSTIFIED,
            spaceAfter: 40
        }),
        p([r('4.2 Chính sách bảo hành của nhà sản xuất hoặc nhà phân phối được đính kèm theo sản phẩm hoặc có thể tham khảo tại website của nhà sản xuất hoặc nhà phân phối;', { size: 9.5 })], {
            align: AlignmentType.JUSTIFIED,
            spaceAfter: 40
        }),
        p(
            [
                r('4.3 Nếu sản phẩm có áp dụng chính sách đổi trả hoặc hoàn tiền của Bên B vui lòng xem chính sách tại website ', { size: 9.5 }),
                r('https://www.dienmayxanh.com/bao-hanh-doi-tra', { italics: true, size: 9.5 }),
                r(' (hoặc ', { size: 9.5 }),
                r('https://www.thegioididong.com/chinh-sach-bao-hanh-san-pham', { italics: true, size: 9.5 }),
                r(' áp dụng tùy từng loại sản phẩm). Bên B bảo lưu quyền thay đổi các chính sách này tại từng thời điểm và không cần sự chấp thuận của Bên A.', { size: 9.5 })
            ],
            { align: AlignmentType.JUSTIFIED, spaceAfter: 40 }
        ),
        p([r('4.4 Cho mục đích bảo hành hoặc khiếu nại về Sản Phẩm Bên A liên hệ số điện thoại như được công khai tại website https://www.dienmayxanh.com/ hoặc https://www.thegioididong.com/.', { size: 9.5 })], {
            align: AlignmentType.JUSTIFIED,
            spaceAfter: 70
        }),
        p([r('ĐIỀU 5: NGHĨA VỤ CÁC BÊN', { bold: true, underline: true, size: 10 })], { spaceAfter: 40 }),
        p([r('5.1 Nghĩa vụ của Bên A:', { bold: true, size: 9.5 })], { spaceAfter: 30 }),
        p([r('a. Cam kết không tiết lộ cho bên thứ ba bất kỳ thông tin nào có liên quan đến việc thực hiện Hợp đồng này.', { size: 9.5 })], { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 25 }),
        p([r('b. Thanh toán cho Bên B Giá Sản Phẩm và chi phí vật tư đúng và đầy đủ theo quy định Hợp Đồng này.', { size: 9.5 })], { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 25 }),
        p([r('c. Bên A đồng ý với chính sách thu thập thông tin và xử lý dữ liệu của Bên B theo các điều khoản và điều kiện đã được quy định tại website https://www.dienmayxanh.com/ hoặc https://www.thegioididong.com/.', { size: 9.5 })], { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 25 }),
        p([r('d. Thực hiện đúng các cam kết được ghi trong Hợp Đồng này.', { size: 9.5 })], { indentLeft: 320, spaceAfter: 45 }),
        p([r('5.2 Nghĩa vụ của Bên B', { bold: true, size: 9.5 })], { spaceAfter: 30 }),
        p([r('a. Đảm bảo cung cấp Sản Phẩm mới 100%, đúng với quy cách, giá cả, thời gian giao hàng theo cam kết tại Điều 1 và Điều 2 Hợp Đồng này.', { size: 9.5 })], { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 25 }),
        p([r('b. Cam kết không tiết lộ cho bên thứ ba bất kỳ thông tin nào có liên quan đến việc thực hiện Hợp đồng này.', { size: 9.5 })], { indentLeft: 320, align: AlignmentType.JUSTIFIED, spaceAfter: 25 }),
        p([r('c. Thực hiện đúng các cam kết được ghi trong Hợp Đồng này.', { size: 9.5 })], { indentLeft: 320, spaceAfter: 70 }),
        p([r('ĐIỀU 6: THỜI HẠN HỢP ĐỒNG', { bold: true, underline: true, size: 10 })], { spaceAfter: 40 }),
        p([r('Hợp Đồng này tự động chấm dứt trong trường hợp sau:', { size: 9.5 })], { spaceAfter: 30 }),
        p([r('6.1 Bên A không thực hiện nghĩa vụ thanh toán trong vòng 10 (mười) ngày làm việc kể từ Ngày Ký thì xem như Bên A không có nhu cầu mua hàng và Bên B không có nghĩa vụ giữ giá, hàng hóa cho Bên A. Khi đó, Hợp Đồng tự động chấm dứt. Trường hợp Bên A tiếp tục mua hàng thì Hai Bên phải ký lại Hợp Đồng mới; hoặc', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 35 }),
        p([r('6.2 Bên A đã thực hiện nghĩa vụ thanh toán: Hợp đồng được tự động chấm dứt sau khi Hai Bên hoàn thành các nghĩa vụ quy định tại Hợp Đồng. Riêng các điều khoản về bảo hành vẫn có hiệu lực cho đến khi hết thời hạn bảo hành theo quy định của nhà sản xuất hoặc nhà phân phối.', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 70 }),
        p([r('ĐIỀU 7: CAM KẾT CHỐNG THAM NHŨNG', { bold: true, underline: true, size: 10 })], { spaceAfter: 40 }),
        p([r('7.1 Các bên cam kết tuân thủ luật pháp chống tham nhũng, không tham gia bất kỳ hành vi hối lộ, gian lận, tặng quà hoặc gợi ý tặng quà dưới bất kỳ hình thức nào cho nhân viên của bên kia nhằm đạt được lợi ích quá trình thực hiện hợp đồng. Nếu phát hiện vi phạm, bên bị vi phạm có quyền chấm dứt hợp đồng ngay lập tức, và bên vi phạm phải bồi thường mọi thiệt hại phát sinh.', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 35 }),
        p([r('7.2 Bên Mua chỉ thanh toán số tiền đã được các bên thống nhất trong hợp đồng hoặc các văn bản thanh toán liên quan. Bên Mua chỉ thanh toán vào tài khoản của Bên Bán như trên và không được thanh toán vào bất kỳ tài khoản cá nhân/tổ chức nào khác.', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 70 }),
        p([r('ĐIỀU 8: CAM KẾT CHUNG', { bold: true, underline: true, size: 10 })], { spaceAfter: 40 }),
        p([r('8.1 Hai Bên cam kết thực hiện đúng những điều ghi trên Hợp Đồng này. Mọi sự thay đổi trong Hợp Đồng này phải lập phụ lục hợp đồng và phải có chữ ký xác nhận của cả Hai Bên. Nếu một trong Hai Bên cố ý vi phạm các điều khoản của Hợp Đồng này sẽ phải chịu trách nhiệm về các hành vi vi phạm đó.', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 35 }),
        p([r('8.2 Trong trường hợp xảy ra tranh chấp, hai bên cố gắng cùng nhau bàn bạc các biện pháp giải quyết trên tinh thần hòa giải, có thiện chí và hợp tác. Nếu vẫn không thể thống nhất cách giải quyết thì hai bên sẽ đưa vụ việc ra Tòa án có thẩm quyền giải quyết, toàn bộ chi phí xét xử do bên thua chịu.', { size: 9.5 })], { align: AlignmentType.JUSTIFIED, spaceAfter: 35 }),
        p([r('8.3 Hợp đồng này được lập thành 02 (hai) bản, mỗi bên giữ 01 (một) bản có giá trị pháp lý như nhau.', { size: 9.5 })], { spaceAfter: 160 }),
        sigTable,
        p([r('Pháp Chế_111124_DMX_VN', { size: 8.5, color: COLOR_SLATE })], {
            spaceBefore: 360,
            spaceAfter: 0,
            borderTop: true
        })
    ];
}

/**
 * 2. BIÊN BẢN BÀN GIAO VÀ NGHIỆM THU
 */
function buildHandoverMinutes(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const parts = splitDateParts(meta.handoverDate);

    const rows: TableRow[] = [
        new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
                cell('STT', { widthPct: 12, bold: true, align: AlignmentType.CENTER, size: 10 }),
                cell('Mô tả hàng hóa', { widthPct: 70, bold: true, size: 10 }),
                cell('Số lượng', { widthPct: 18, bold: true, align: AlignmentType.CENTER, size: 10 })
            ]
        }),
        ...(items.length > 0
            ? items.map(
                  (it, idx) =>
                      new TableRow({
                          cantSplit: true,
                          children: [
                              cell(String(idx + 1).padStart(2, '0'), { widthPct: 12, align: AlignmentType.CENTER, size: 10 }),
                              cell(it.name, { widthPct: 70, size: 10 }),
                              cell(String(it.quantity).padStart(2, '0'), { widthPct: 18, bold: true, align: AlignmentType.CENTER, size: 10 })
                          ]
                      })
              )
            : [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('01', { widthPct: 12, align: AlignmentType.CENTER, size: 10 }),
                          cell('', { widthPct: 70, size: 10 }),
                          cell('', { widthPct: 18, align: AlignmentType.CENTER, size: 10 })
                      ]
                  })
              ])
    ];

    return [
        p([r('Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam', { bold: true, size: 11 })], { align: AlignmentType.CENTER, spaceAfter: 20, pageBreakBefore }),
        p([r('Độc lập – Tự do – Hạnh phúc', { bold: true, size: 11 })], { align: AlignmentType.CENTER, spaceAfter: 20 }),
        p([r('──────────', { size: 9 })], { align: AlignmentType.CENTER, spaceAfter: 200 }),
        p([r('BIÊN BẢN BÀN GIAO VÀ NGHIỆM THU', { bold: true, size: 13.5 })], { align: AlignmentType.CENTER, spaceAfter: 100 }),
        p([r(`Hôm nay, ngày   ${parts.day}   tháng ${parts.month} năm ${parts.year}, hai bên chúng tôi gồm có:`, { italics: true, size: 10 })], {
            align: AlignmentType.CENTER,
            spaceAfter: 200
        }),
        p([r(`BÊN NHẬN: ${dOrBlank(buyer.companyName)}`, { bold: true, size: 10 })], { spaceAfter: 40 }),
        borderlessTable(
            kvBorderlessRows([
                ['Trụ sở đăng ký', dOrBlank(buyer.registeredAddress)],
                ['Mã số thuế', dOrBlank(buyer.taxCode)]
            ])
        ),
        p([r(`BÊN GIAO: ${dOrBlank(seller.companyName)}`, { bold: true, size: 10 })], { spaceBefore: 160, spaceAfter: 40 }),
        borderlessTable(
            kvBorderlessRows([
                ['Trụ sở đăng ký', dOrBlank(seller.registeredAddress)],
                ['Văn phòng điều hành', dOrBlank(seller.operatingAddress)],
                ['Mã số thuế', dOrBlank(seller.taxCode)]
            ])
        ),
        p([r('Hai bên thống nhất bàn giao và nghiệm thu số hàng hóa sau:', { size: 10 })], { spaceBefore: 160, spaceAfter: 80 }),
        borderedTable(rows),
        p([r('-   Toàn bộ hàng hóa mới 100%, đúng về ký hiệu, chủng loại, số lượng theo đúng thông tin đặt hàng.', { size: 10 })], {
            spaceBefore: 140,
            indentLeft: 280,
            spaceAfter: 40
        }),
        p([r('-   Biên bản này được lập thành 2 bản, mỗi bên giữ 1 bản, có giá trị như nhau.', { size: 10 })], {
            indentLeft: 280,
            spaceAfter: 240
        }),
        borderlessTable([
            new TableRow({
                cantSplit: true,
                children: [
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN NHẬN', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 20 }),
                            p([r('Tôi đã kiểm tra số lượng theo biên bản và nhận hàng đầy đủ.', { italics: true, size: 9.5 })], {
                                align: AlignmentType.CENTER,
                                spaceAfter: 20
                            }),
                            p([r('Kí tên và ghi rõ họ tên', { italics: true, size: 9.5 })], { align: AlignmentType.CENTER, spaceAfter: 700 })
                        ],
                        { widthPct: 50, bordered: false }
                    ),
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN GIAO', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 20 }),
                            p([r('Kí tên và ghi rõ họ tên', { italics: true, size: 9.5 })], { align: AlignmentType.CENTER, spaceAfter: 700 })
                        ],
                        { widthPct: 50, bordered: false }
                    )
                ]
            })
        ])
    ];
}

/**
 * 3. BIÊN BẢN NGHIỆM THU, GIAO NHẬN HÀNG HÓA
 */
function buildAcceptanceMinutes(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const bbntCode = formatContractCode(meta.acceptanceNumber || meta.contractNumber, meta.contractYear, meta.contractPrefix, 'BBNT');
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);
    const parts = splitDateParts(meta.handoverDate);

    const rows: TableRow[] = [
        new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
                cell('STT', { widthPct: 12, bold: true, align: AlignmentType.CENTER, size: 10 }),
                cell('Mô tả hàng hóa', { widthPct: 68, bold: true, align: AlignmentType.CENTER, size: 10 }),
                cell('Số lượng', { widthPct: 20, bold: true, align: AlignmentType.CENTER, size: 10 })
            ]
        }),
        ...(items.length > 0
            ? items.map(
                  (it, idx) =>
                      new TableRow({
                          cantSplit: true,
                          children: [
                              cell(String(idx + 1).padStart(2, '0'), { widthPct: 12, align: AlignmentType.CENTER, size: 10 }),
                              cell(it.name, { widthPct: 68, size: 10 }),
                              cell(String(it.quantity).padStart(2, '0'), { widthPct: 20, align: AlignmentType.CENTER, size: 10 })
                          ]
                      })
              )
            : [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('01', { widthPct: 12, align: AlignmentType.CENTER, size: 10 }),
                          cell('', { widthPct: 68, size: 10 }),
                          cell('', { widthPct: 20, align: AlignmentType.CENTER, size: 10 })
                      ]
                  })
              ])
    ];

    return [
        p([r('BIÊN BẢN NGHIỆM THU, GIAO NHẬN HÀNG HÓA', { bold: true, size: 12.5 })], {
            align: AlignmentType.CENTER,
            spaceAfter: 40,
            pageBreakBefore
        }),
        p([r(`Số:   ${bbntCode}`, { size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 30 }),
        p([r(`Căn cứ Hợp đồng số   ${contractCode}`, { size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 140 }),
        p([r('-   Căn cứ việc giao nhận hàng hóa, sản phẩm hoàn thành.', { size: 10 })], { spaceAfter: 40 }),
        p([r(`Hôm nay, ngày ${parts.day}   Tháng ${parts.month}   năm ${parts.year}`, { italics: true, size: 10 })], { spaceAfter: 120 }),
        p([r(`Bên A: ${dOrBlank(buyer.companyName)}`, { bold: true, size: 10 })], { spaceAfter: 30 }),
        p([r(`-   Địa chỉ: ${dOrBlank(buyer.registeredAddress)}`, { size: 10 })], { indentLeft: 200, spaceAfter: 25 }),
        p([r(`-   Đại diện là: ${dOrBlank(buyer.representative)}`, { size: 10 })], { indentLeft: 200, spaceAfter: 25 }),
        ...multilineParagraphs(dOrBlank(buyer.representativeTitle), [r('-   Chức vụ: ', { size: 10 })], 10, 25).map(
            para => para
        ),
        p([r(`Bên B: ${dOrBlank(seller.companyName)}`, { bold: true, size: 10 })], { spaceBefore: 100, spaceAfter: 30 }),
        p([r(`-   Địa chỉ: ${dOrBlank(seller.registeredAddress)}`, { size: 10 })], { indentLeft: 200, spaceAfter: 25 }),
        p([r(`-   Đại diện là: ${dOrBlank(seller.representative)}`, { size: 10 })], { indentLeft: 200, spaceAfter: 25 }),
        ...multilineParagraphs(dOrBlank(seller.representativeTitle), [r('-   Chức vụ: ', { size: 10 })], 10, 25),
        p([r('Tiến hành bàn giao hàng hóa, sản phẩm/Dịch vụ như sau: Bên B giao cho bên A:', { size: 10 })], {
            spaceBefore: 120,
            spaceAfter: 90
        }),
        borderedTable(rows),
        p([r('Hai bên xác nhận số hàng hóa, sản phẩm trên đã được giao nhận đầy đủ và đúng theo yêu cầu và sẽ lập biên bản thanh lý hợp đồng này sau khi biên bản giao nhận được lập.', { size: 10 })], {
            spaceBefore: 140,
            align: AlignmentType.JUSTIFIED,
            spaceAfter: 60
        }),
        p([r('Biên bản được làm thành 2 bản, có giá trị như nhau. Mỗi bên giữ 1 bản.', { size: 10 })], { spaceAfter: 240 }),
        borderlessTable([
            new TableRow({
                cantSplit: true,
                children: [
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN A', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 800 }),
                            p([r(dOrBlank(buyer.representative), { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 0 })
                        ],
                        { widthPct: 50, bordered: false }
                    ),
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN B', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 800 }),
                            p([r(dOrBlank(seller.representative), { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 0 })
                        ],
                        { widthPct: 50, bordered: false }
                    )
                ]
            })
        ]),
        p([r('Thegioididong.com và dienmayxanh.com', { size: 8.5, color: COLOR_SLATE })], {
            spaceBefore: 500,
            spaceAfter: 0,
            borderTop: true
        })
    ];
}

/**
 * 4. BIÊN BẢN THANH LÝ HỢP ĐỒNG
 */
function buildLiquidationMinutes(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const totals = calculateContractTotals(items, meta);
    const bbtlCode = formatContractCode(meta.liquidationNumber || meta.contractNumber, meta.contractYear, meta.contractPrefix, 'BBTL');
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);
    const parts = splitDateParts(meta.liquidationDate);

    return [
        p([r('BIÊN BẢN THANH LÝ HỢP ĐỒNG', { bold: true, size: 12.5 })], {
            align: AlignmentType.CENTER,
            spaceAfter: 40,
            pageBreakBefore
        }),
        p([r(`Số:   ${bbtlCode}`, { size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 140 }),
        p([r(`-   Căn cứ Hợp đồng số   ${contractCode}`, { size: 10 })], { spaceAfter: 35 }),
        p([r(`-   Căn cứ Biên bản giao nhận hàng hóa, sản phẩm/dịch vụ ngày: ${formatSlashedDate(meta.handoverDate)}`, { size: 10 })], { spaceAfter: 35 }),
        p([r(`-   Hôm nay ngày ${parts.day}   Tháng ${parts.month}   Năm ${parts.year}`, { italics: true, size: 10 })], { spaceAfter: 140 }),
        p([r(`BÊN MUA (BÊN A): ${dOrBlank(buyer.companyName)}`, { bold: true, underline: true, size: 10 })], { spaceAfter: 50 }),
        borderlessTable(
            kvBorderlessRows([
                ['Trụ sở đăng ký', dOrBlank(buyer.registeredAddress)],
                ['Mã số thuế', dOrBlank(buyer.taxCode)],
                ['Đại diện bởi', dOrBlank(buyer.representative)],
                ['Chức vụ', dOrBlank(buyer.representativeTitle)]
            ])
        ),
        p(
            [
                r('BÊN BÁN (BÊN B):', { bold: true, underline: true, size: 10 }),
                r(`   ${dOrBlank(seller.companyName)}`, { bold: true, size: 10 })
            ],
            { spaceBefore: 140, spaceAfter: 50 }
        ),
        borderlessTable(
            kvBorderlessRows([
                ['Trụ sở đăng ký', dOrBlank(seller.registeredAddress)],
                ['Siêu thị bán hàng', dOrBlank(seller.storeName)],
                ['Mã số thuế', dOrBlank(seller.taxCode)],
                ['Đại diện bởi', dOrBlank(seller.representative)],
                ['Chức vụ', dOrBlank(seller.representativeTitle)]
            ])
        ),
        p([r('Hai bên thống nhất thỏa thuận nội dung thanh lý hợp đồng như sau:', { size: 10 })], { spaceBefore: 140, spaceAfter: 90 }),
        p([r('Điều 1:', { bold: true, underline: true, size: 10 }), r(' ', { size: 10 }), r('Nội dung giao dịch', { underline: true, size: 10 })], { spaceAfter: 35 }),
        p([r('1.1 Bên A đã nhận đủ số lượng hàng hóa, sản phẩm/dịch vụ theo hợp đồng đã ký', { size: 10 })], { indentLeft: 360, spaceAfter: 30 }),
        p([r('1.2 Chất lượng và Quy cách hàng hóa, sản phẩm : đảm bảo đạt yêu cầu', { size: 10 })], { indentLeft: 360, spaceAfter: 30 }),
        p([r('1.3 Bên A đã nhận hóa đơn do bên B xuất theo quy định', { size: 10 })], { indentLeft: 360, spaceAfter: 100 }),
        p([r('Điều 2:', { bold: true, underline: true, size: 10 }), r(' ', { size: 10 }), r('Giá trị thanh lý :', { underline: true, size: 10 })], { spaceAfter: 35 }),
        p(
            [
                r('2.1 Tổng giá trị thanh lý : ', { size: 10 }),
                r(formatVnd(totals.totalAfterVat), { bold: true, size: 10 }),
                r(' đồng', { size: 10 })
            ],
            { indentLeft: 360, spaceAfter: 30 }
        ),
        p([r('2.2 Thời gian thanh toán : Trước khi bên B giao hàng', { size: 10 })], { indentLeft: 360, spaceAfter: 140 }),
        p([r('Thanh lý hợp đồng này được làm thành 2 bản, có giá trị như nhau. Mỗi bên giữ 1 bản.', { size: 10 })], { spaceAfter: 240 }),
        borderlessTable([
            new TableRow({
                cantSplit: true,
                children: [
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN A', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 800 }),
                            p([r(dOrBlank(buyer.representative), { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 0 })
                        ],
                        { widthPct: 50, bordered: false }
                    ),
                    cell(
                        [
                            p([r('ĐẠI DIỆN BÊN B', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 800 }),
                            p([r(dOrBlank(seller.representative), { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 0 })
                        ],
                        { widthPct: 50, bordered: false }
                    )
                ]
            })
        ]),
        p([r('Thegioididong.com và dienmayxanh.com', { size: 8.5, color: COLOR_SLATE })], {
            spaceBefore: 420,
            spaceAfter: 0,
            borderTop: true
        })
    ];
}

/**
 * 5. GIẤY ĐỀ NGHỊ THANH TOÁN
 */
function buildPaymentRequest(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const totals = calculateContractTotals(items, meta);
    const parts = splitDateParts(meta.signDate);

    const rows: TableRow[] = [
        new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
                cell('STT', { widthPct: 9, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('Tên hàng hóa', { widthPct: 41, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('SỐ LƯỢNG', { widthPct: 13, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('ĐƠN GIÁ', { widthPct: 17, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell('THÀNH TIỀN', { widthPct: 20, bold: true, align: AlignmentType.CENTER, size: 9.5 })
            ]
        }),
        ...(items.length > 0
            ? items.map(
                  (it, idx) =>
                      new TableRow({
                          cantSplit: true,
                          children: [
                              cell(String(idx + 1), { widthPct: 9, align: AlignmentType.CENTER, size: 9.5 }),
                              cell(it.name, { widthPct: 41, size: 9.5 }),
                              cell(String(it.quantity), { widthPct: 13, align: AlignmentType.CENTER, size: 9.5 }),
                              cell(formatVnd(it.unitPriceAfterVat), { widthPct: 17, align: AlignmentType.RIGHT, size: 9.5 }),
                              cell(formatVnd(it.amountAfterVat), { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
                          ]
                      })
              )
            : [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('1', { widthPct: 9, align: AlignmentType.CENTER, size: 9.5 }),
                          cell('', { widthPct: 41, size: 9.5 }),
                          cell('', { widthPct: 13, align: AlignmentType.CENTER, size: 9.5 }),
                          cell('', { widthPct: 17, align: AlignmentType.RIGHT, size: 9.5 }),
                          cell('', { widthPct: 20, align: AlignmentType.RIGHT, size: 9.5 })
                      ]
                  })
              ]),
        new TableRow({
            cantSplit: true,
            children: [
                cell('Thành Tiền có VAT', { colSpan: 4, widthPct: 80, bold: true, align: AlignmentType.CENTER, size: 9.5 }),
                cell(formatVnd(totals.totalAfterVat), { widthPct: 20, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
            ]
        })
    ];

    return [
        p([r('GIẤY ĐỀ NGHỊ THANH TOÁN', { bold: true, size: 14 })], {
            align: AlignmentType.CENTER,
            spaceAfter: 160,
            pageBreakBefore
        }),
        p([r(`Kính gửi : ${dOrBlank(buyer.companyName)}`, { bold: true, size: 10 })], { spaceAfter: 45 }),
        p([r('Địa chỉ : ', { bold: true, size: 10 }), r(dOrBlank(buyer.registeredAddress), { size: 10 })], { spaceAfter: 70 }),
        p([r(`${dOrBlank(seller.companyName, 'Công ty Cổ Phần ...........')} chân thành cảm ơn Quý Công Ty đã quan tâm và tin tưởng ${dOrBlank(seller.companyName, '........')} là nhà cung cấp.`, { size: 10 })], { spaceAfter: 60 }),
        p([r('Kính đề nghị Quý Công Ty vui lòng thanh toán cho chúng tôi theo thông tin như sau :', { size: 10 })], { spaceAfter: 100 }),
        borderedTable(rows),
        p(
            [
                r('Bằng chữ:', { bold: true, underline: true, size: 10 }),
                r(' ', { size: 10 }),
                r(numberToVietnameseWords(totals.totalAfterVat), { bold: true, italics: true, underline: true, size: 10 })
            ],
            { spaceBefore: 100, spaceAfter: 80 }
        ),
        p(
            [
                r('Hình thức thanh toán : ', { bold: true, size: 10 }),
                r('Thanh toán bằng chuyển khoản trước khi nhận hàng hoặc tiền mặt tại thời điểm nhận hàng.', { size: 10 })
            ],
            { spaceAfter: 60 }
        ),
        p([r('Thông tin chuyển khoản cho Bên Bán là:', { size: 10 })], { spaceAfter: 40 }),
        p([r('✓   Chủ tài khoản : ', { size: 10 }), r(dOrBlank(seller.companyName), { bold: true, size: 10 })], { indentLeft: 560, spaceAfter: 25 }),
        p([r(`✓   Số tài khoản : ${dOrBlank(seller.bankAccount, '...')}`, { size: 10 })], { indentLeft: 560, spaceAfter: 25 }),
        p([r(`✓   Ngân hàng : ${dOrBlank(seller.bankName, '..........')}`, { size: 10 })], { indentLeft: 560, spaceAfter: 110 }),
        p([r(`${dOrBlank(seller.companyName, 'Công ty Cổ Phần ...........')} rất mong nhận được sự hợp tác và hân hạnh phục vụ Quý Công ty.`, { size: 10 })], { spaceAfter: 60 }),
        p([r('Trân trọng kính chào.', { size: 10 })], { spaceAfter: 180 }),
        borderlessTable([
            new TableRow({
                cantSplit: true,
                children: [
                    cell('', { widthPct: 45, bordered: false }),
                    cell(
                        [
                            p([r(`${dOrBlank(meta.paymentPlace, 'TP. Hồ Chí Minh')}, ngày ${parts.day}   tháng ${parts.month}   Năm ${parts.year}`, { size: 10 })], {
                                align: AlignmentType.CENTER,
                                spaceAfter: 40
                            }),
                            p([r('Đại diện Công ty', { bold: true, size: 10 })], { align: AlignmentType.CENTER, spaceAfter: 700 })
                        ],
                        { widthPct: 55, bordered: false }
                    )
                ]
            })
        ])
    ];
}

/**
 * 6. BẢNG BÁO GIÁ
 */
function buildQuotation(ctx: DocxBuildContext, pageBreakBefore: boolean): (Paragraph | Table)[] {
    const { meta, seller, buyer, items } = ctx;
    const totals = calculateContractTotals(items, meta);

    const headerTable = borderlessTable([
        new TableRow({
            cantSplit: true,
            children: [
                cell(
                    [
                        p([r(dOrBlank(seller.companyName), { bold: true, size: 10 })], { spaceAfter: 25 }),
                        p([r('Địa chỉ: ', { bold: true, size: 9 }), r(dOrBlank(seller.registeredAddress), { size: 9 })], { spaceAfter: 20 }),
                        p([r('Mã số thuế: ', { bold: true, size: 9 }), r(dOrBlank(seller.taxCode), { size: 9 })], { spaceAfter: 20 }),
                        p([r('Điện thoại: ', { bold: true, size: 9 }), r(dOrBlank(seller.phoneFax), { size: 9 })], { spaceAfter: 0 })
                    ],
                    { widthPct: 58, bordered: false, padX: 0 }
                ),
                cell(
                    [
                        p([r('BẢNG BÁO GIÁ', { bold: true, size: 15 })], { align: AlignmentType.RIGHT, spaceAfter: 60 }),
                        p([r('Ngày báo giá: ', { size: 9 }), r(formatSlashedDate(meta.quoteDate), { bold: true, size: 9 })], { align: AlignmentType.RIGHT, spaceAfter: 20 }),
                        p([r('Hiệu lực đến: ', { size: 9 }), r(formatSlashedDate(meta.quoteValidUntil), { bold: true, size: 9 })], { align: AlignmentType.RIGHT, spaceAfter: 0 })
                    ],
                    { widthPct: 42, bordered: false, padX: 0 }
                )
            ]
        })
    ]);

    const customerBox = borderedTable([
        new TableRow({
            cantSplit: true,
            children: [
                cell('Kính gởi Quý khách:', { colSpan: 2, widthPct: 100, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, size: 9, padY: 45 })
            ]
        }),
        ...(
            [
                ['Anh/Chị:', dOrBlank(buyer.contactPerson || buyer.representative), false],
                ['Điện thoại:', dOrBlank(buyer.contactPhone || buyer.phoneFax), false],
                ['Tên công ty:', dOrBlank(buyer.companyName), true],
                ['MST:', dOrBlank(buyer.taxCode), false],
                ['Địa chỉ:', dOrBlank(buyer.registeredAddress), false]
            ] as [string, string, boolean][]
        ).map(
            ([label, val, boldVal]) =>
                new TableRow({
                    cantSplit: true,
                    children: [
                        cell(label, { widthPct: 24, bold: true, size: 9, padY: 35, bordered: false }),
                        cell(val, { widthPct: 76, bold: boldVal, size: 9, padY: 35, bordered: false })
                    ]
                })
        )
    ]);

    const productRows: TableRow[] = [
        new TableRow({
            tableHeader: true,
            cantSplit: true,
            children: [
                cell('STT', { widthPct: 7, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, align: AlignmentType.CENTER, size: 9 }),
                cell('Sản phẩm', { widthPct: 33, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, size: 9 }),
                cell('SL', { widthPct: 8, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, align: AlignmentType.CENTER, size: 9 }),
                cell('Giá bán lẻ', { widthPct: 16, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, align: AlignmentType.RIGHT, size: 9 }),
                cell('Giá sau khuyến mãi', { widthPct: 18, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, align: AlignmentType.RIGHT, size: 9 }),
                cell('Thành tiền', { widthPct: 18, bold: true, color: COLOR_WHITE, shading: COLOR_BLACK, align: AlignmentType.RIGHT, size: 9 })
            ]
        }),
        ...(items.length > 0
            ? items.map((it, idx) => {
                  const retail = it.retailPrice > 0 ? it.retailPrice : it.unitPriceAfterVat;
                  return new TableRow({
                      cantSplit: true,
                      children: [
                          cell(String(idx + 1), { widthPct: 7, align: AlignmentType.CENTER, size: 9 }),
                          cell(it.name, { widthPct: 33, size: 9 }),
                          cell(String(it.quantity), { widthPct: 8, align: AlignmentType.CENTER, size: 9 }),
                          cell(formatVnd(retail), { widthPct: 16, align: AlignmentType.RIGHT, size: 9 }),
                          cell(formatVnd(it.unitPriceAfterVat), { widthPct: 18, align: AlignmentType.RIGHT, size: 9 }),
                          cell(formatVnd(it.amountAfterVat), { widthPct: 18, bold: true, align: AlignmentType.RIGHT, size: 9 })
                      ]
                  });
              })
            : [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('1', { widthPct: 7, align: AlignmentType.CENTER, size: 9 }),
                          cell('', { widthPct: 33, size: 9 }),
                          cell('', { widthPct: 8, align: AlignmentType.CENTER, size: 9 }),
                          cell('', { widthPct: 16, align: AlignmentType.RIGHT, size: 9 }),
                          cell('', { widthPct: 18, align: AlignmentType.RIGHT, size: 9 }),
                          cell('', { widthPct: 18, align: AlignmentType.RIGHT, size: 9 })
                      ]
                  })
              ]),
        new TableRow({
            cantSplit: true,
            children: [
                cell('Tổng cộng (VNĐ):', { colSpan: 5, widthPct: 82, bold: true, align: AlignmentType.RIGHT, size: 9 }),
                cell(formatVnd(totals.totalAfterVat), { widthPct: 18, bold: true, align: AlignmentType.RIGHT, size: 9 })
            ]
        }),
        ...(meta.enableComboDiscount
            ? [
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell(`Ưu đãi combo giảm ${meta.comboDiscountPercent}%:`, { colSpan: 5, widthPct: 82, bold: true, align: AlignmentType.RIGHT, size: 9 }),
                          cell(formatVnd(totals.comboDiscountAmount), { widthPct: 18, bold: true, align: AlignmentType.RIGHT, size: 9 })
                      ]
                  }),
                  new TableRow({
                      cantSplit: true,
                      children: [
                          cell('Tổng cộng sau KM:', { colSpan: 5, widthPct: 82, bold: true, align: AlignmentType.RIGHT, size: 9.5 }),
                          cell(formatVnd(totals.totalAfterCombo), { widthPct: 18, bold: true, align: AlignmentType.RIGHT, size: 9.5 })
                      ]
                  })
              ]
            : [])
    ];

    const blocks: (Paragraph | Table)[] = [
        ...(pageBreakBefore ? [p('', { spaceAfter: 0, pageBreakBefore: true })] : []),
        headerTable,
        p('', { spaceAfter: 80 }),
        customerBox,
        p('', { spaceAfter: 80 }),
        borderedTable(productRows),
        p('', { spaceAfter: 80 })
    ];

    if (meta.enableGeneralPromo) {
        blocks.push(
            borderedTable([
                new TableRow({
                    cantSplit: true,
                    children: [
                        cell(
                            [
                                p([r(meta.generalPromoTitle, { bold: true, size: 9 })], { spaceAfter: 30 }),
                                ...multilineParagraphs(meta.generalPromoContent, [], 8.5, 20)
                            ],
                            { widthPct: 100, shading: 'F8FAFC' }
                        )
                    ]
                })
            ]),
            p('', { spaceAfter: 80 })
        );
    }

    blocks.push(
        p([r('  Các điều khoản lưu ý  ', { bold: true, color: COLOR_WHITE, size: 9 })], {
            shading: COLOR_BLACK,
            spaceAfter: 50
        }),
        ...meta.quotationNotes.map(note => p([r(note, { size: 8.5 })], { spaceAfter: 25 })),
        p('', { spaceBefore: 60, spaceAfter: 30, borderTop: true })
    );

    if (seller.bankName || seller.bankAccount) {
        blocks.push(
            p([r('Thông tin chuyển khoản:', { bold: true, size: 9 })], { spaceAfter: 15 }),
            p([r(`- Ngân hàng ${dOrBlank(seller.bankName)}`, { size: 9 })], { spaceAfter: 15 }),
            p([r('- STK: ', { size: 9 }), r(dOrBlank(seller.bankAccount), { bold: true, size: 9 })], { spaceAfter: 15 }),
            p([r('- Chủ TK: ', { size: 9 }), r(dOrBlank(seller.companyName), { bold: true, size: 9 })], { spaceAfter: 60 })
        );
    }

    if (seller.contactPerson || seller.contactPhone || seller.phoneFax) {
        blocks.push(
            p(
                [
                    r('Nếu quý khách cần hỗ trợ thêm thông tin, vui lòng liên hệ: ', { size: 9 }),
                    r([seller.contactPerson, seller.contactPhone || seller.phoneFax].filter(Boolean).join(' - '), { bold: true, size: 9 })
                ],
                { spaceAfter: 25 }
            )
        );
    }

    if (seller.storeName) {
        blocks.push(
            p(
                [
                    r(
                        `${seller.storeName}${seller.storeAddress ? `, địa chỉ: ${seller.storeAddress}` : ''}`,
                        { size: 9 }
                    )
                ],
                { spaceAfter: 25 }
            )
        );
    }

    blocks.push(p([r('Cảm ơn Quý khách đã cộng tác với chúng tôi!', { italics: true, bold: true, size: 9 })], { spaceBefore: 40, spaceAfter: 0 }));

    return blocks;
}

function buildDocumentSectionChildren(
    docType: ContractDocType,
    ctx: DocxBuildContext,
    pageBreakBefore: boolean
): (Paragraph | Table)[] {
    switch (docType) {
        case 'contract':
            return buildPurchaseContract(ctx, pageBreakBefore);
        case 'handover':
            return buildHandoverMinutes(ctx, pageBreakBefore);
        case 'acceptance':
            return buildAcceptanceMinutes(ctx, pageBreakBefore);
        case 'liquidation':
            return buildLiquidationMinutes(ctx, pageBreakBefore);
        case 'payment_request':
            return buildPaymentRequest(ctx, pageBreakBefore);
        case 'quotation':
            return buildQuotation(ctx, pageBreakBefore);
    }
}

export async function exportContractDocumentsToDocx(
    docTypes: ContractDocType[],
    ctx: DocxBuildContext,
    fileNameWithoutExt: string
): Promise<void> {
    const safeDocs = docTypes.length > 0 ? docTypes : (['contract'] as ContractDocType[]);
    const allChildren: (Paragraph | Table)[] = [];

    safeDocs.forEach((docType, index) => {
        const blocks = buildDocumentSectionChildren(docType, ctx, index > 0);
        allChildren.push(...blocks);
    });

    const doc = new Document({
        styles: {
            default: {
                document: {
                    run: {
                        font: FONT_FAMILY,
                        size: 20,
                        color: COLOR_BLACK
                    }
                }
            }
        },
        sections: [
            {
                properties: {
                    page: {
                        size: {
                            width: A4_WIDTH,
                            height: A4_HEIGHT
                        },
                        margin: {
                            top: MARGIN_TB,
                            bottom: MARGIN_TB,
                            left: MARGIN_LR,
                            right: MARGIN_LR
                        }
                    }
                },
                children: allChildren
            }
        ]
    });

    const blob = await Packer.toBlob(doc);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileNameWithoutExt}.docx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
