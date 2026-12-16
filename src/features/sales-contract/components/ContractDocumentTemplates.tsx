import React from 'react';
import type { CalculatedProductItem, ContractDocType, ContractMeta, PartyInfo } from '../types';
import {
    calculateContractTotals,
    formatContractCode,
    formatSlashedDate,
    formatVnd,
    numberToVietnameseWords,
    splitDateParts
} from '../utils/contractHelpers';

export interface DocumentRenderProps {
    meta: ContractMeta;
    seller: PartyInfo;
    buyer: PartyInfo;
    items: CalculatedProductItem[];
}

function displayOrBlank(value: string | undefined, fallback = ''): string {
    const trimmed = (value || '').trim();
    return trimmed || fallback;
}

/**
 * 1. HỢP ĐỒNG MUA BÁN (Mẫu Pháp Chế_111124_DMX_VN)
 */
export function PurchaseContractTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const totals = calculateContractTotals(items, meta);
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);
    const displayRows = items.length > 0 ? items : [];

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '13px', lineHeight: 1.45, maxWidth: '820px' }}
        >
            <div className="text-center mb-3">
                <div className="font-bold text-[15px] uppercase tracking-wide">HỢP ĐỒNG MUA BÁN</div>
                <div className="text-[13px] mt-0.5">Số./No.: {contractCode}</div>
            </div>

            <div className="mb-2">
                Hôm nay, ngày {formatSlashedDate(meta.signDate)} (“<b>Ngày Ký</b>”), chúng tôi gồm có:
            </div>

            <table className="w-full border-collapse border border-black mb-3 text-[12.5px]">
                <tbody>
                    <tr>
                        <td colSpan={3} className="border border-black px-2 py-1 font-bold">
                            BÊN MUA (BÊN A): {displayOrBlank(buyer.companyName)}
                        </td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 w-[26%] font-bold">Trụ sở đăng ký</td>
                        <td className="border border-black px-1.5 py-1 w-[3%] text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.registeredAddress)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Mã số thuế</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.taxCode)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Điện thoại – Fax</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.phoneFax)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Số tài khoản</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.bankAccount)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Tại ngân hàng</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.bankName)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Đại diện bởi</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(buyer.representative)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Chức vụ</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1 whitespace-pre-line">{displayOrBlank(buyer.representativeTitle)}</td>
                    </tr>

                    <tr>
                        <td colSpan={3} className="border border-black px-2 py-1 font-bold">
                            BÊN BÁN (BÊN B):{' '}
                            <span style={{ color: '#c00000' }}>{displayOrBlank(seller.companyName)}</span>
                        </td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Trụ sở đăng ký</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1 font-bold">{displayOrBlank(seller.registeredAddress)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Văn phòng điều hành</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1 font-bold">{displayOrBlank(seller.operatingAddress)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Mã số thuế</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1 font-bold">{displayOrBlank(seller.taxCode)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Điện thoại – Fax</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(seller.phoneFax)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Số tài khoản</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(seller.bankAccount)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Tại ngân hàng</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(seller.bankName)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Đại diện bởi</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1">{displayOrBlank(seller.representative)}</td>
                    </tr>
                    <tr>
                        <td className="border border-black px-2 py-1 font-bold">Chức vụ</td>
                        <td className="border border-black px-1.5 py-1 text-center">:</td>
                        <td className="border border-black px-2 py-1 whitespace-pre-line">{displayOrBlank(seller.representativeTitle)}</td>
                    </tr>
                </tbody>
            </table>

            <p className="mb-2.5">
                Sau khi bàn bạc, hai bên thống nhất ký kết Hợp Đồng Mua Bán này (“<b>Hợp Đồng</b>”) với các điều khoản sau:
            </p>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 1: ĐỐI TƯỢNG HỢP ĐỒNG</div>
            <p className="mb-2">
                1.1 Bên B đồng ý bán và Bên A đồng ý mua sản phẩm của Bên B với chủng loại, tính năng kỹ thuật và giá cả cụ thể như sau (Sau đây gọi tắt là “<b>Sản Phẩm</b>”):
            </p>

            <table className="w-full border-collapse border border-black mb-2 text-[12.5px]">
                <thead>
                    <tr>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[10%]">STT/NO.</th>
                        <th className="border border-black px-2 py-1.5 text-left font-bold">Mô tả hàng hóa</th>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[12%]">Số lượng</th>
                        <th className="border border-black px-2 py-1.5 text-right font-bold w-[18%]">Đơn giá (VND)</th>
                        <th className="border border-black px-2 py-1.5 text-right font-bold w-[20%]">Thành tiền (VND)</th>
                    </tr>
                </thead>
                <tbody>
                    {displayRows.length > 0 ? (
                        displayRows.map((item, idx) => (
                            <tr key={item.id}>
                                <td className="border border-black px-2 py-1 text-center">
                                    {String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="border border-black px-2 py-1">{item.name}</td>
                                <td className="border border-black px-2 py-1 text-center">
                                    {String(item.quantity).padStart(2, '0')}
                                </td>
                                <td className="border border-black px-2 py-1 text-right">
                                    {formatVnd(item.unitPriceBeforeVat)}
                                </td>
                                <td className="border border-black px-2 py-1 text-right">
                                    {formatVnd(item.amountBeforeVat)}
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td className="border border-black px-2 py-1 text-center">01</td>
                            <td className="border border-black px-2 py-1">&nbsp;</td>
                            <td className="border border-black px-2 py-1 text-center">&nbsp;</td>
                            <td className="border border-black px-2 py-1 text-right">&nbsp;</td>
                            <td className="border border-black px-2 py-1 text-right">&nbsp;</td>
                        </tr>
                    )}
                    <tr>
                        <td colSpan={3} className="border border-black px-2 py-1 font-bold">
                            Tổng tiền (chưa thuế)
                        </td>
                        <td className="border border-black px-2 py-1" />
                        <td className="border border-black px-2 py-1 text-right font-bold">
                            {formatVnd(totals.totalBeforeVat)}
                        </td>
                    </tr>
                    <tr>
                        <td colSpan={3} className="border border-black px-2 py-1 font-bold">
                            Thuế giá trị gia tăng
                        </td>
                        <td className="border border-black px-2 py-1" />
                        <td className="border border-black px-2 py-1 text-right font-bold">
                            {formatVnd(totals.totalVat)}
                        </td>
                    </tr>
                    <tr>
                        <td colSpan={3} className="border border-black px-2 py-1 font-bold">
                            Tổng tiền (đã bao gồm VAT)
                        </td>
                        <td className="border border-black px-2 py-1" />
                        <td className="border border-black px-2 py-1 text-right font-bold">
                            {formatVnd(totals.totalAfterVat)}
                        </td>
                    </tr>
                </tbody>
            </table>

            <p className="font-bold mb-2">
                Tổng giá bằng chữ: {numberToVietnameseWords(totals.totalAfterVat)}
            </p>

            <p className="mb-2 text-justify">
                1.2 Tổng tiền mà Bên A phải thanh toán cho Bên B theo quy định tại Điều 1.1 (“<b>Giá Sản Phẩm</b>”) là chi phí cố định không thay đổi trong suốt quá trình thực hiện Hợp Đồng và chưa bao gồm phần chi phí vật tư và/hoặc các chi phí khác phát sinh khi lắp đặt (nếu có). Các chi phí phát sinh này được quy định tại website:{' '}
                <b>https://www.dienmayxanh.com/kinh-nghiem-hay/chinh-sach-giao-hang-lap-dat-1261528</b> vào thời điểm lắp đặt.
            </p>
            <p className="mb-2 text-justify">
                1.3 Giá Sản Phẩm được Bên A thanh toán cho Bên B theo quy định tại Điều 3 Hợp Đồng này. Chi phí vật tư và/hoặc chi phí khác phát sinh khi lắp đặt sẽ được thanh toán bằng tiền mặt/chuyển khoản ngay khi Bên B lắp đặt cho Bên A hoàn tất.
            </p>
            <p className="mb-1 text-justify">
                1.4 Trường hợp Sản Phẩm cần lắp đặt thì Bên A chịu trách nhiệm chuẩn bị các thiết bị sau và điểm chờ đấu nối cụ thể:
            </p>
            <div className="pl-5 mb-2 space-y-1 text-justify">
                <div>
                    a. <b>Điểm lắp đặt cao trên 4m (tính từ sàn)</b> thì Bên A tự chuẩn bị thang phù hợp hoặc dàn giáo.
                </div>
                <div>
                    b. Liên quan đến thiết bị cần cấp và thoát nước, Bên A cần phải có <b>ống âm chờ cấp vào máy</b> và ra các <b>thiết bị sẵn tại vị trí lắp máy</b> (Đầu chờ nước cấp, đầu ra nóng, Bộ pha nước ra nóng lạnh, ống thoát nước, v.v.).
                </div>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 2: THỜI GIAN VÀ ĐỊA ĐIỂM GIAO HÀNG</div>
            <p className="mb-1.5 text-justify">
                2.1 Thời gian giao hàng: Bên B thực hiện giao Hàng hóa trong vòng ba (03) kể từ ngày Bên B được Ngân hàng báo có đúng, đầy đủ Giá Sản Phẩm vào tài khoản ngân hàng của Bên B. Trường hợp ngày Ngân hàng báo có rơi vào thứ bảy, chủ nhật hoặc ngày nghỉ Lễ, Tết theo quy định pháp luật thì thời hạn bắt đầu được tính từ ngày làm việc tiếp theo hoặc theo thông báo của Bên B (tùy trường hợp).
            </p>
            <p className="mb-2">
                2.2 <b>Địa điểm giao hàng:</b> Tại địa chỉ: {displayOrBlank(meta.deliveryAddress, '[]')}
            </p>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 3: THANH TOÁN</div>
            <p className="mb-1 text-justify">
                3.1 Bên A sẽ thanh toán 100% Giá Sản Phẩm cho Bên B bằng các chuyển khoản vào tài khoản ngân hàng của Bên B sau khi Hợp Đồng được ký kết. Thông tin tài khoản ngân hàng của Bên B:
            </p>
            <div className="pl-6 mb-2 space-y-0.5">
                <div>
                    - Chủ tài khoản: <b style={{ color: '#c00000' }}>{displayOrBlank(seller.companyName)}</b>
                </div>
                <div>- Số tài khoản: {displayOrBlank(seller.bankAccount, '...............................................')}</div>
                <div>- Tại ngân hàng: {displayOrBlank(seller.bankName, '..............................................')}</div>
            </div>
            <p className="mb-1">3.2 Xuất hóa đơn:</p>
            <div className="pl-5 mb-2 space-y-0.5">
                <div>a. Giao hàng khu vực Hồ Chí Minh: Bên B trực tiếp giao hàng và xuất hóa đơn cho Bên A</div>
                <div>b. Giao hàng ở tỉnh: Bên B ủy quyền cho Chi nhánh của Bên B tại các tỉnh giao hàng và xuất hóa đơn cho Bên A.</div>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 4: CHÍNH SÁCH BẢO HÀNH, ĐỔI, TRẢ SẢN PHẨM VÀ HOÀN TIỀN</div>
            <div className="space-y-1.5 mb-2 text-justify">
                <p>
                    4.1 Sản Phẩm do Bên B cung cấp sẽ được bảo hành theo tiêu chuẩn của nhà sản xuất hoặc nhà phân phối. Sản phẩm sẽ được kích hoạt bảo hành ngay tại thời điểm Bên B xuất hóa đơn VAT cho Bên A.
                </p>
                <p>
                    4.2 Chính sách bảo hành của nhà sản xuất hoặc nhà phân phối được đính kèm theo sản phẩm hoặc có thể tham khảo tại website của nhà sản xuất hoặc nhà phân phối;
                </p>
                <p>
                    4.3 Nếu sản phẩm có áp dụng chính sách đổi trả hoặc hoàn tiền của Bên B vui lòng xem chính sách tại website{' '}
                    <i>https://www.dienmayxanh.com/bao-hanh-doi-tra</i> (hoặc <i>https://www.thegioididong.com/chinh-sach-bao-hanh-san-pham</i> áp dụng tùy từng loại sản phẩm). Bên B bảo lưu quyền thay đổi các chính sách này tại từng thời điểm và không cần sự chấp thuận của Bên A.
                </p>
                <p>
                    4.4 Cho mục đích bảo hành hoặc khiếu nại về Sản Phẩm Bên A liên hệ số điện thoại như được công khai tại website https://www.dienmayxanh.com/ hoặc https://www.thegioididong.com/.
                </p>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 5: NGHĨA VỤ CÁC BÊN</div>
            <p className="font-bold mb-1">5.1 Nghĩa vụ của Bên A:</p>
            <div className="pl-5 mb-2 space-y-0.5 text-justify">
                <div>a. Cam kết không tiết lộ cho bên thứ ba bất kỳ thông tin nào có liên quan đến việc thực hiện Hợp đồng này.</div>
                <div>b. Thanh toán cho Bên A Giá Sản Phẩm và chi phí vật tư đúng và đầy đủ theo quy định Hợp Đồng này.</div>
                <div>
                    c. Bên A đồng ý với chính sách thu thập thông tin và xử lý dữ liệu của Bên B theo các điều khoản và điều kiện đã được quy định tại website https://www.dienmayxanh.com/ hoặc https://www.thegioididong.com/.
                </div>
                <div>d. Thực hiện đúng các cam kết được ghi trong Hợp Đồng này.</div>
            </div>

            <p className="font-bold mb-1">5.2 Nghĩa vụ của Bên B</p>
            <div className="pl-5 mb-2 space-y-0.5 text-justify">
                <div>a. Đảm bảo cung cấp Sản Phẩm mới 100%, đúng với quy cách, giá cả, thời gian giao hàng theo cam kết tại Điều 1 và Điều 2 Hợp Đồng này.</div>
                <div>b. Cam kết không tiết lộ cho bên thứ ba bất kỳ thông tin nào có liên quan đến việc thực hiện Hợp đồng này.</div>
                <div>c. Thực hiện đúng các cam kết được ghi trong Hợp Đồng này.</div>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 6: THỜI HẠN HỢP ĐỒNG</div>
            <p className="mb-1">Hợp Đồng này tự động chấm dứt trong trường hợp sau:</p>
            <div className="space-y-1 mb-2 text-justify">
                <p>
                    6.1 Bên A không thực hiện nghĩa vụ thanh toán trong vòng 10 (mười) ngày làm việc kể từ Ngày Ký thì xem như Bên A không có nhu cầu mua hàng và Bên B không có nghĩa vụ giữ giá, hàng hóa cho Bên A. Khi đó, Hợp Đồng tự động chấm dứt. Trường hợp Bên A tiếp tục mua hàng thì Hai Bên phải ký lại Hợp Đồng mới; hoặc
                </p>
                <p>
                    6.2 Bên A đã thực hiện nghĩa vụ thanh toán: Hợp đồng được tự động chấm dứt sau khi Hai Bên hoàn thành các nghĩa vụ quy định tại Hợp Đồng. Riêng các điều khoản về bảo hành vẫn có hiệu lực cho đến khi hết thời hạn bảo hành theo quy định của nhà sản xuất hoặc nhà phân phối.
                </p>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 7: CAM KẾT CHỐNG THAM NHŨNG</div>
            <div className="space-y-1 mb-2 text-justify">
                <p>
                    7.1 Các bên cam kết tuân thủ luật pháp chống tham nhũng, không tham gia bất kỳ hành vi hối lộ, gian lận, tặng quà hoặc gợi ý tặng quà dưới bất kỳ hình thức nào cho nhân viên của bên kia nhằm đạt được lợi ích quá trình thực hiện hợp đồng. Nếu phát hiện vi phạm, bên bị vi phạm có quyền chấm dứt hợp đồng ngay lập tức, và bên vi phạm phải bồi thường mọi thiệt hại phát sinh.
                </p>
                <p>
                    7.2 Bên Mua chỉ thanh toán số tiền đã được các bên thống nhất trong hợp đồng hoặc các văn bản thanh toán liên quan. Bên Mua chỉ thanh toán vào tài khoản của Bên Bán như trên và không được thanh toán vào bất kỳ tài khoản cá nhân/tổ chức nào khác.
                </p>
            </div>

            <div className="font-bold underline uppercase mb-1">ĐIỀU 8: CAM KẾT CHUNG</div>
            <div className="space-y-1 mb-5 text-justify">
                <p>
                    8.1 Hai Bên cam kết thực hiện đúng những điều ghi trên Hợp Đồng này. Mọi sự thay đổi trong Hợp Đồng này phải lập phụ lục hợp đồng và phải có chữ ký xác nhận của cả Hai Bên. Nếu một trong Hai Bên cố ý vi phạm các điều khoản của Hợp Đồng này sẽ phải chịu trách nhiệm về các hành vi vi phạm đó.
                </p>
                <p>
                    8.2 Trong trường hợp xảy ra tranh chấp, hai bên cố gắng cùng nhau bàn bạc các biện pháp giải quyết trên tinh thần hòa giải, có thiện chí và hợp tác. Nếu vẫn không thể thống nhất cách giải quyết thì hai bên sẽ đưa vụ việc ra Tòa án có thẩm quyền giải quyết, toàn bộ chi phí xét xử do bên thua chịu.
                </p>
                <p>8.3 Hợp đồng này được lập thành 02 (hai) bản, mỗi bên giữ 01 (một) bản có giá trị pháp lý như nhau.</p>
            </div>

            <div className="grid grid-cols-2 gap-6 avoid-break pt-2 mb-12">
                <div className="text-left">
                    <div className="font-bold text-center mb-28">Đại Diện Bên A</div>
                    <div className="space-y-1 text-[12.5px]">
                        <div>
                            <b>Bởi:</b> {displayOrBlank(buyer.companyName)}
                        </div>
                        <div>
                            <b>Tên:</b> {displayOrBlank(buyer.representative)}
                        </div>
                        <div className="whitespace-pre-line">
                            <b>Chức vụ:</b> {displayOrBlank(buyer.representativeTitle)}
                        </div>
                    </div>
                </div>
                <div className="text-left">
                    <div className="font-bold text-center mb-28">Đại Diện Bên B</div>
                    <div className="space-y-1 text-[12.5px]">
                        <div>
                            <b>Bởi:</b> {displayOrBlank(seller.companyName)}
                        </div>
                        <div>
                            <b>Tên:</b> {displayOrBlank(seller.representative)}
                        </div>
                        <div className="whitespace-pre-line">
                            <b>Chức vụ:</b> {displayOrBlank(seller.representativeTitle, 'GIÁM ĐỐC BÁN HÀNG')}
                        </div>
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-700 flex justify-between">
                <span>Pháp Chế_111124_DMX_VN</span>
            </div>
        </div>
    );
}

/**
 * 2. BIÊN BẢN BÀN GIAO VÀ NGHIỆM THU
 */
export function HandoverMinutesTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const parts = splitDateParts(meta.handoverDate);

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '13.5px', lineHeight: 1.5, maxWidth: '820px' }}
        >
            <div className="text-center mb-5">
                <div className="font-bold text-[14px]">Cộng Hòa Xã Hội Chủ Nghĩa Việt Nam</div>
                <div className="font-bold text-[14px]">Độc lập – Tự do – Hạnh phúc</div>
                <div className="text-[12px] tracking-widest mt-0.5">──────────</div>
            </div>

            <div className="text-center font-bold text-[17px] uppercase mb-3">
                BIÊN BẢN BÀN GIAO VÀ NGHIỆM THU
            </div>

            <div className="italic text-center mb-5">
                Hôm nay, ngày &nbsp; {parts.day} &nbsp; tháng {parts.month} năm {parts.year}, hai bên chúng tôi gồm có:
            </div>

            <div className="mb-4">
                <div className="font-bold uppercase mb-1">
                    BÊN NHẬN: {displayOrBlank(buyer.companyName)}
                </div>
                <div className="grid grid-cols-[160px_16px_1fr] gap-y-0.5">
                    <span className="font-bold">Trụ sở đăng ký</span>
                    <span>:</span>
                    <span>{displayOrBlank(buyer.registeredAddress)}</span>
                    <span className="font-bold">Mã số thuế</span>
                    <span>:</span>
                    <span>{displayOrBlank(buyer.taxCode)}</span>
                </div>
            </div>

            <div className="mb-5">
                <div className="font-bold uppercase mb-1">
                    BÊN GIAO: {displayOrBlank(seller.companyName)}
                </div>
                <div className="grid grid-cols-[160px_16px_1fr] gap-y-0.5">
                    <span className="font-bold">Trụ sở đăng ký</span>
                    <span>:</span>
                    <span>{displayOrBlank(seller.registeredAddress)}</span>
                    <span className="font-bold">Văn phòng điều hành</span>
                    <span>:</span>
                    <span>{displayOrBlank(seller.operatingAddress)}</span>
                    <span className="font-bold">Mã số thuế</span>
                    <span>:</span>
                    <span>{displayOrBlank(seller.taxCode)}</span>
                </div>
            </div>

            <div className="mb-2">Hai bên thống nhất bàn giao và nghiệm thu số hàng hóa sau:</div>

            <table className="w-full border-collapse border border-black mb-5 text-[13px]">
                <thead>
                    <tr>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[10%]">STT</th>
                        <th className="border border-black px-3 py-1.5 text-left font-bold">Mô tả hàng hóa</th>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[16%]">Số lượng</th>
                    </tr>
                </thead>
                <tbody>
                    {items.length > 0 ? (
                        items.map((item, idx) => (
                            <tr key={item.id}>
                                <td className="border border-black px-2 py-1.5 text-center">
                                    {String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="border border-black px-3 py-1.5">{item.name}</td>
                                <td className="border border-black px-2 py-1.5 text-center font-bold">
                                    {String(item.quantity).padStart(2, '0')}
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td className="border border-black px-2 py-1.5 text-center">01</td>
                            <td className="border border-black px-3 py-1.5">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-center">&nbsp;</td>
                        </tr>
                    )}
                </tbody>
            </table>

            <div className="pl-5 space-y-1.5 mb-8">
                <div>
                    - &nbsp; Toàn bộ hàng hóa mới 100%, đúng về ký hiệu, chủng loại, số lượng theo đúng thông tin đặt hàng.
                </div>
                <div>
                    - &nbsp; Biên bản này được lập thành 2 bản, mỗi bên giữ 1 bản, có giá trị như nhau.
                </div>
            </div>

            <div className="grid grid-cols-2 gap-8 avoid-break text-center pb-16">
                <div>
                    <div className="font-bold uppercase">ĐẠI DIỆN BÊN NHẬN</div>
                    <div className="italic text-[12.5px] leading-snug mt-0.5">
                        Tôi đã kiểm tra số lượng theo biên bản và nhận hàng đầy đủ.
                    </div>
                    <div className="italic text-[12.5px] mt-0.5">Kí tên và ghi rõ họ tên</div>
                </div>
                <div>
                    <div className="font-bold uppercase">ĐẠI DIỆN BÊN GIAO</div>
                    <div className="italic text-[12.5px] mt-0.5">Kí tên và ghi rõ họ tên</div>
                </div>
            </div>
        </div>
    );
}

/**
 * 3. BIÊN BẢN NGHIỆM THU, GIAO NHẬN HÀNG HÓA (Mẫu cập nhật mới)
 */
export function AcceptanceMinutesTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const bbntCode = formatContractCode(
        meta.acceptanceNumber || meta.contractNumber,
        meta.contractYear,
        meta.contractPrefix,
        'BBNT'
    );
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);
    const parts = splitDateParts(meta.handoverDate);

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto flex flex-col justify-between"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '13.5px', lineHeight: 1.5, maxWidth: '820px', minHeight: '960px' }}
        >
            <div>
                <div className="text-center mb-3">
                    <div className="font-bold text-[15.5px] uppercase">
                        BIÊN BẢN NGHIỆM THU, GIAO NHẬN HÀNG HÓA
                    </div>
                    <div className="mt-1">Số: &nbsp; {bbntCode}</div>
                    <div className="mt-0.5">Căn cứ Hợp đồng số &nbsp; {contractCode}</div>
                </div>

                <div className="mb-1.5">- &nbsp; Căn cứ việc giao nhận hàng hóa, sản phẩm hoàn thành.</div>
                <div className="italic mb-3">
                    Hôm nay, ngày {parts.day} &nbsp; Tháng {parts.month} &nbsp; năm {parts.year}
                </div>

                <div className="mb-3">
                    <div className="font-bold">Bên A: {displayOrBlank(buyer.companyName)}</div>
                    <div className="pl-2 space-y-0.5">
                        <div>- &nbsp; Địa chỉ: {displayOrBlank(buyer.registeredAddress)}</div>
                        <div>- &nbsp; Đại diện là: {displayOrBlank(buyer.representative)}</div>
                        <div className="whitespace-pre-line">- &nbsp; Chức vụ: {displayOrBlank(buyer.representativeTitle)}</div>
                    </div>
                </div>

                <div className="mb-4">
                    <div className="font-bold">Bên B: {displayOrBlank(seller.companyName)}</div>
                    <div className="pl-2 space-y-0.5">
                        <div>- &nbsp; Địa chỉ: {displayOrBlank(seller.registeredAddress)}</div>
                        <div>- &nbsp; Đại diện là: {displayOrBlank(seller.representative)}</div>
                        <div className="whitespace-pre-line">- &nbsp; Chức vụ: {displayOrBlank(seller.representativeTitle)}</div>
                    </div>
                </div>

                <div className="mb-3">
                    Tiến hành bàn giao hàng hóa, sản phẩm/Dịch vụ như sau: Bên B giao cho bên A:
                </div>

                <table className="w-full border-collapse border border-black mb-5 text-[13px]">
                    <thead>
                        <tr>
                            <th className="border border-black px-2 py-1.5 text-center font-bold w-[12%]">STT</th>
                            <th className="border border-black px-3 py-1.5 text-center font-bold">Mô tả hàng hóa</th>
                            <th className="border border-black px-2 py-1.5 text-center font-bold w-[20%]">Số lượng</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.length > 0 ? (
                            items.map((item, idx) => (
                                <tr key={item.id}>
                                    <td className="border border-black px-2 py-1.5 text-center">
                                        {String(idx + 1).padStart(2, '0')}
                                    </td>
                                    <td className="border border-black px-3 py-1.5">{item.name}</td>
                                    <td className="border border-black px-2 py-1.5 text-center">
                                        {String(item.quantity).padStart(2, '0')}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td className="border border-black px-2 py-1.5 text-center">01</td>
                                <td className="border border-black px-3 py-1.5">&nbsp;</td>
                                <td className="border border-black px-2 py-1.5 text-center">&nbsp;</td>
                            </tr>
                        )}
                    </tbody>
                </table>

                <p className="mb-2 text-justify">
                    Hai bên xác nhận số hàng hóa, sản phẩm trên đã được giao nhận đầy đủ và đúng theo yêu cầu và sẽ lập biên bản thanh lý hợp đồng này sau khi biên bản giao nhận được lập.
                </p>
                <p className="mb-8">Biên bản được làm thành 2 bản, có giá trị như nhau. Mỗi bên giữ 1 bản.</p>

                <div className="grid grid-cols-2 gap-8 avoid-break text-center font-bold">
                    <div>
                        <div className="uppercase">ĐẠI DIỆN BÊN A</div>
                        <div className="h-20" />
                        <div className="uppercase">{displayOrBlank(buyer.representative)}</div>
                    </div>
                    <div>
                        <div className="uppercase">ĐẠI DIỆN BÊN B</div>
                        <div className="h-20" />
                        <div className="uppercase">{displayOrBlank(seller.representative)}</div>
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-700 flex justify-between mt-8">
                <span>Thegioididong.com và dienmayxanh.com</span>
            </div>
        </div>
    );
}

/**
 * 4. BIÊN BẢN THANH LÝ HỢP ĐỒNG (Mẫu cập nhật mới)
 */
export function LiquidationMinutesTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const totals = calculateContractTotals(items, meta);
    const bbtlCode = formatContractCode(
        meta.liquidationNumber || meta.contractNumber,
        meta.contractYear,
        meta.contractPrefix,
        'BBTL'
    );
    const contractCode = formatContractCode(meta.contractNumber, meta.contractYear, meta.contractPrefix);
    const parts = splitDateParts(meta.liquidationDate);

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto flex flex-col justify-between"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '13.5px', lineHeight: 1.5, maxWidth: '820px', minHeight: '960px' }}
        >
            <div>
                <div className="text-center mb-4">
                    <div className="font-bold text-[15.5px] uppercase">BIÊN BẢN THANH LÝ HỢP ĐỒNG</div>
                    <div className="mt-1">Số: &nbsp; {bbtlCode}</div>
                </div>

                <div className="space-y-1 mb-4">
                    <div>- &nbsp; Căn cứ Hợp đồng số &nbsp; {contractCode}</div>
                    <div>
                        - &nbsp; Căn cứ Biên bản giao nhận hàng hóa, sản phẩm/dịch vụ ngày: {formatSlashedDate(meta.handoverDate)}
                    </div>
                    <div className="italic">
                        - &nbsp; Hôm nay ngày {parts.day} &nbsp; Tháng {parts.month} &nbsp; Năm {parts.year}
                    </div>
                </div>

                <div className="mb-4">
                    <div className="font-bold underline uppercase mb-1.5">
                        BÊN MUA (BÊN A): {displayOrBlank(buyer.companyName)}
                    </div>
                    <div className="grid grid-cols-[150px_16px_1fr] gap-y-1">
                        <span className="font-bold">Trụ sở đăng ký</span>
                        <span>:</span>
                        <span>{displayOrBlank(buyer.registeredAddress)}</span>
                        <span className="font-bold">Mã số thuế</span>
                        <span>:</span>
                        <span>{displayOrBlank(buyer.taxCode)}</span>
                        <span className="font-bold">Đại diện bởi</span>
                        <span>:</span>
                        <span>{displayOrBlank(buyer.representative)}</span>
                        <span className="font-bold">Chức vụ</span>
                        <span>:</span>
                        <span className="whitespace-pre-line">{displayOrBlank(buyer.representativeTitle)}</span>
                    </div>
                </div>

                <div className="mb-5">
                    <div className="font-bold mb-1.5">
                        <span className="underline uppercase">BÊN BÁN (BÊN B):</span> &nbsp;{' '}
                        <span className="uppercase">{displayOrBlank(seller.companyName)}</span>
                    </div>
                    <div className="grid grid-cols-[150px_16px_1fr] gap-y-1">
                        <span className="font-bold">Trụ sở đăng ký</span>
                        <span>:</span>
                        <span>{displayOrBlank(seller.registeredAddress)}</span>
                        <span className="font-bold">Siêu thị bán hàng</span>
                        <span>:</span>
                        <span>{displayOrBlank(seller.storeName)}</span>
                        <span className="font-bold">Mã số thuế</span>
                        <span>:</span>
                        <span>{displayOrBlank(seller.taxCode)}</span>
                        <span className="font-bold">Đại diện bởi</span>
                        <span>:</span>
                        <span>{displayOrBlank(seller.representative)}</span>
                        <span className="font-bold">Chức vụ</span>
                        <span>:</span>
                        <span className="whitespace-pre-line">{displayOrBlank(seller.representativeTitle)}</span>
                    </div>
                </div>

                <div className="mb-3">Hai bên thống nhất thỏa thuận nội dung thanh lý hợp đồng như sau:</div>

                <div className="mb-3">
                    <div>
                        <b className="underline">Điều 1:</b> <span className="underline">Nội dung giao dịch</span>
                    </div>
                    <div className="pl-6 space-y-1 mt-1">
                        <div>1.1 Bên A đã nhận đủ số lượng hàng hóa, sản phẩm/dịch vụ theo hợp đồng đã ký</div>
                        <div>1.2 Chất lượng và Quy cách hàng hóa, sản phẩm : đảm bảo đạt yêu cầu</div>
                        <div>1.3 Bên A đã nhận hóa đơn do bên B xuất theo quy định</div>
                    </div>
                </div>

                <div className="mb-4">
                    <div>
                        <b className="underline">Điều 2:</b> <span className="underline">Giá trị thanh lý :</span>
                    </div>
                    <div className="pl-6 space-y-1 mt-1">
                        <div>
                            2.1 Tổng giá trị thanh lý : <b>{formatVnd(totals.totalAfterVat)}</b> đồng
                        </div>
                        <div>2.2 Thời gian thanh toán : Trước khi bên B giao hàng</div>
                    </div>
                </div>

                <p className="mb-8">Thanh lý hợp đồng này được làm thành 2 bản, có giá trị như nhau. Mỗi bên giữ 1 bản.</p>

                <div className="grid grid-cols-2 gap-8 avoid-break text-center font-bold">
                    <div>
                        <div className="uppercase">ĐẠI DIỆN BÊN A</div>
                        <div className="h-20" />
                        <div className="uppercase">{displayOrBlank(buyer.representative)}</div>
                    </div>
                    <div>
                        <div className="uppercase">ĐẠI DIỆN BÊN B</div>
                        <div className="h-20" />
                        <div className="uppercase">{displayOrBlank(seller.representative)}</div>
                    </div>
                </div>
            </div>

            <div className="border-t border-slate-400 pt-1 text-[11px] text-slate-700 flex justify-between mt-8">
                <span>Thegioididong.com và dienmayxanh.com</span>
            </div>
        </div>
    );
}

/**
 * 5. GIẤY ĐỀ NGHỊ THANH TOÁN (Không logo)
 */
export function PaymentRequestTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const totals = calculateContractTotals(items, meta);
    const parts = splitDateParts(meta.signDate);

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-10 shadow-sm border border-slate-200 mx-auto"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '13.5px', lineHeight: 1.5, maxWidth: '820px' }}
        >
            <div className="text-center font-bold text-[18px] uppercase mb-4">
                GIẤY ĐỀ NGHỊ THANH TOÁN
            </div>

            <div className="mb-1.5">
                <b>Kính gửi : {displayOrBlank(buyer.companyName)}</b>
            </div>
            <div className="mb-2">
                <b>Địa chỉ :</b> {displayOrBlank(buyer.registeredAddress)}
            </div>

            <p className="mb-2">
                {displayOrBlank(seller.companyName, 'Công ty Cổ Phần ...........')} chân thành cảm ơn Quý Công Ty đã quan tâm và tin tưởng{' '}
                {displayOrBlank(seller.companyName, '........')} là nhà cung cấp.
            </p>
            <p className="mb-3">Kính đề nghị Quý Công Ty vui lòng thanh toán cho chúng tôi theo thông tin như sau :</p>

            <table className="w-full border-collapse border border-black mb-3 text-[13px]">
                <thead>
                    <tr>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[9%]">STT</th>
                        <th className="border border-black px-3 py-1.5 text-center font-bold">Tên hàng hóa</th>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[13%]">
                            SỐ LƯỢNG
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[17%]">ĐƠN GIÁ</th>
                        <th className="border border-black px-2 py-1.5 text-center font-bold w-[20%]">THÀNH TIỀN</th>
                    </tr>
                </thead>
                <tbody>
                    {items.length > 0 ? (
                        items.map((item, idx) => (
                            <tr key={item.id}>
                                <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                                <td className="border border-black px-3 py-1.5">{item.name}</td>
                                <td className="border border-black px-2 py-1.5 text-center">{item.quantity}</td>
                                <td className="border border-black px-2 py-1.5 text-right">
                                    {formatVnd(item.unitPriceAfterVat)}
                                </td>
                                <td className="border border-black px-2 py-1.5 text-right font-bold">
                                    {formatVnd(item.amountAfterVat)}
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td className="border border-black px-2 py-1.5 text-center">1</td>
                            <td className="border border-black px-3 py-1.5">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-center">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-right">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-right font-bold">&nbsp;</td>
                        </tr>
                    )}
                    <tr>
                        <td colSpan={4} className="border border-black px-3 py-1.5 text-center font-bold">
                            Thành Tiền có VAT
                        </td>
                        <td className="border border-black px-2 py-1.5 text-right font-bold">
                            {formatVnd(totals.totalAfterVat)}
                        </td>
                    </tr>
                </tbody>
            </table>

            <p className="mb-2">
                <b className="underline">Bằng chữ:</b>{' '}
                <span className="font-bold italic underline">{numberToVietnameseWords(totals.totalAfterVat)}</span>
            </p>
            <p className="mb-3">
                <b>Hình thức thanh toán :</b> Thanh toán bằng chuyển khoản trước khi nhận hàng hoặc tiền mặt tại thời điểm nhận hàng.
            </p>
            <p className="mb-1.5">Thông tin chuyển khoản cho Bên Bán là:</p>
            <div className="pl-12 mb-4 space-y-0.5">
                <div>✓ &nbsp; Chủ tài khoản : <b>{displayOrBlank(seller.companyName)}</b></div>
                <div>✓ &nbsp; Số tài khoản : {displayOrBlank(seller.bankAccount, '...')}</div>
                <div>✓ &nbsp; Ngân hàng : {displayOrBlank(seller.bankName, '..........')}</div>
                <div>✓ &nbsp; SwiftCode : {displayOrBlank(seller.swiftCode, '......')}</div>
            </div>

            <p className="mb-2">
                {displayOrBlank(seller.companyName, 'Công ty Cổ Phần ...........')} rất mong nhận được sự hợp tác và hân hạnh phục vụ Quý Công ty.
            </p>
            <p className="mb-4">Trân trọng kính chào ./.</p>

            <div className="flex justify-end avoid-break pb-16">
                <div className="text-center min-w-[260px]">
                    <div>
                        {displayOrBlank(meta.paymentPlace, 'TP. Hồ Chí Minh')}, ngày {parts.day} &nbsp; tháng {parts.month} &nbsp; Năm {parts.year}
                    </div>
                    <div className="font-bold mt-1">Đại diện Công ty</div>
                </div>
            </div>
        </div>
    );
}

/**
 * 6. BẢNG BÁO GIÁ (Theo mẫu Excel đính kèm, không logo)
 */
export function QuotationTemplate({ meta, seller, buyer, items }: DocumentRenderProps) {
    const totals = calculateContractTotals(items, meta);

    return (
        <div
            className="contract-print-sheet bg-white text-black p-6 sm:p-8 shadow-sm border border-slate-200 mx-auto"
            style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '12.5px', lineHeight: 1.45, maxWidth: '820px' }}
        >
            {/* Header Bên bán + Tiêu đề Báo giá */}
            <div className="grid grid-cols-12 gap-4 mb-4 items-start">
                <div className="col-span-7 space-y-0.5">
                    <div className="font-bold text-[13px] uppercase">{displayOrBlank(seller.companyName)}</div>
                    <div>
                        <span className="font-semibold">Địa chỉ:</span> {displayOrBlank(seller.registeredAddress)}
                    </div>
                    <div>
                        <span className="font-semibold">Mã số thuế:</span> {displayOrBlank(seller.taxCode)}
                    </div>
                    <div>
                        <span className="font-semibold">Điện thoại:</span> {displayOrBlank(seller.phoneFax)}
                    </div>
                </div>
                <div className="col-span-5 text-right">
                    <div className="font-bold text-[20px] tracking-wide uppercase mb-2">BẢNG BÁO GIÁ</div>
                    <div className="text-[12px] space-y-0.5">
                        <div>
                            Ngày báo giá: <b>{formatSlashedDate(meta.quoteDate)}</b>
                        </div>
                        <div>
                            Hiệu lực đến: <b>{formatSlashedDate(meta.quoteValidUntil)}</b>
                        </div>
                    </div>
                </div>
            </div>

            {/* Thông tin khách hàng */}
            <div className="mb-4 border border-slate-300">
                <div className="bg-black text-white font-bold px-2.5 py-1 text-[12px]">
                    Kính gởi Quý khách:
                </div>
                <div className="p-2.5 grid grid-cols-12 gap-y-1 text-[12px]">
                    <div className="col-span-3 font-semibold">Anh/Chị:</div>
                    <div className="col-span-9">{displayOrBlank(buyer.contactPerson || buyer.representative)}</div>

                    <div className="col-span-3 font-semibold">Điện thoại:</div>
                    <div className="col-span-9">{displayOrBlank(buyer.contactPhone || buyer.phoneFax)}</div>

                    <div className="col-span-3 font-semibold">Tên công ty:</div>
                    <div className="col-span-9 font-bold">{displayOrBlank(buyer.companyName)}</div>

                    <div className="col-span-3 font-semibold">MST:</div>
                    <div className="col-span-9">{displayOrBlank(buyer.taxCode)}</div>

                    <div className="col-span-3 font-semibold">Địa chỉ:</div>
                    <div className="col-span-9">{displayOrBlank(buyer.registeredAddress)}</div>
                </div>
            </div>

            {/* Bảng sản phẩm */}
            <table className="w-full border-collapse border border-black mb-4 text-[12px]">
                <thead>
                    <tr className="bg-black text-white">
                        <th className="border border-black px-2 py-1.5 text-center w-[7%]">STT</th>
                        <th className="border border-black px-2.5 py-1.5 text-left">Sản phẩm</th>
                        <th className="border border-black px-2 py-1.5 text-center w-[8%]">SL</th>
                        <th className="border border-black px-2 py-1.5 text-right w-[16%]">Giá bán lẻ</th>
                        <th className="border border-black px-2 py-1.5 text-right w-[18%]">Giá sau khuyến mãi</th>
                        <th className="border border-black px-2 py-1.5 text-right w-[18%]">Thành tiền</th>
                    </tr>
                </thead>
                <tbody>
                    {items.length > 0 ? (
                        items.map((item, idx) => {
                            const retail = item.retailPrice > 0 ? item.retailPrice : item.unitPriceAfterVat;
                            return (
                                <tr key={item.id}>
                                    <td className="border border-black px-2 py-1.5 text-center">{idx + 1}</td>
                                    <td className="border border-black px-2.5 py-1.5">{item.name}</td>
                                    <td className="border border-black px-2 py-1.5 text-center">{item.quantity}</td>
                                    <td className="border border-black px-2 py-1.5 text-right">{formatVnd(retail)}</td>
                                    <td className="border border-black px-2 py-1.5 text-right">
                                        {formatVnd(item.unitPriceAfterVat)}
                                    </td>
                                    <td className="border border-black px-2 py-1.5 text-right font-bold">
                                        {formatVnd(item.amountAfterVat)}
                                    </td>
                                </tr>
                            );
                        })
                    ) : (
                        <tr>
                            <td className="border border-black px-2 py-1.5 text-center">1</td>
                            <td className="border border-black px-2.5 py-1.5">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-center">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-right">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-right">&nbsp;</td>
                            <td className="border border-black px-2 py-1.5 text-right">&nbsp;</td>
                        </tr>
                    )}
                    <tr>
                        <td colSpan={5} className="border border-black px-2.5 py-1.5 text-right font-bold">
                            Tổng cộng (VNĐ):
                        </td>
                        <td className="border border-black px-2 py-1.5 text-right font-bold">
                            {formatVnd(totals.totalAfterVat)}
                        </td>
                    </tr>
                    {meta.enableComboDiscount && (
                        <>
                            <tr>
                                <td colSpan={5} className="border border-black px-2.5 py-1.5 text-right font-semibold">
                                    Ưu đãi combo giảm {meta.comboDiscountPercent}%:
                                </td>
                                <td className="border border-black px-2 py-1.5 text-right font-semibold">
                                    {formatVnd(totals.comboDiscountAmount)}
                                </td>
                            </tr>
                            <tr>
                                <td colSpan={5} className="border border-black px-2.5 py-1.5 text-right font-bold">
                                    Tổng cộng sau KM:
                                </td>
                                <td className="border border-black px-2 py-1.5 text-right font-bold text-[13px]">
                                    {formatVnd(totals.totalAfterCombo)}
                                </td>
                            </tr>
                        </>
                    )}
                </tbody>
            </table>

            {/* Khuyến mãi chung (tùy chọn) */}
            {meta.enableGeneralPromo && (
                <div className="mb-4 border border-slate-400 p-2.5 bg-slate-50">
                    <div className="font-bold mb-1">{meta.generalPromoTitle}</div>
                    <div className="whitespace-pre-line text-[11.5px] leading-relaxed">
                        {meta.generalPromoContent}
                    </div>
                </div>
            )}

            {/* Điều khoản lưu ý */}
            <div className="mb-3">
                <div className="inline-block bg-black text-white font-bold px-2.5 py-1 text-[12px] mb-1.5">
                    Các điều khoản lưu ý
                </div>
                <div className="space-y-0.5 text-[11.5px]">
                    {meta.quotationNotes.map((note, idx) => (
                        <div key={idx}>{note}</div>
                    ))}
                </div>
            </div>

            {/* Thông tin chuyển khoản & liên hệ */}
            <div className="text-[11.5px] space-y-0.5 border-t border-slate-300 pt-2">
                {(seller.bankName || seller.bankAccount) && (
                    <div>
                        <b>Thông tin chuyển khoản:</b> Ngân hàng {displayOrBlank(seller.bankName)} - STK:{' '}
                        <b>{displayOrBlank(seller.bankAccount)}</b> - Chủ TK: <b>{displayOrBlank(seller.companyName)}</b>
                    </div>
                )}
                {(seller.contactPerson || seller.contactPhone || seller.phoneFax) && (
                    <div>
                        Nếu quý khách cần hỗ trợ thêm thông tin, vui lòng liên hệ:{' '}
                        <b>
                            {[seller.contactPerson, seller.contactPhone || seller.phoneFax].filter(Boolean).join(' - ')}
                        </b>
                    </div>
                )}
                {seller.storeName && (
                    <div>
                        {seller.storeName}
                        {seller.operatingAddress ? `, địa chỉ: ${seller.operatingAddress}` : ''}
                    </div>
                )}
                <div className="italic pt-1 font-semibold">Cảm ơn Quý khách đã cộng tác với chúng tôi!</div>
            </div>
        </div>
    );
}

export function renderContractDocument(docType: ContractDocType, props: DocumentRenderProps): React.ReactNode {
    switch (docType) {
        case 'contract':
            return <PurchaseContractTemplate {...props} />;
        case 'handover':
            return <HandoverMinutesTemplate {...props} />;
        case 'acceptance':
            return <AcceptanceMinutesTemplate {...props} />;
        case 'liquidation':
            return <LiquidationMinutesTemplate {...props} />;
        case 'payment_request':
            return <PaymentRequestTemplate {...props} />;
        case 'quotation':
            return <QuotationTemplate {...props} />;
    }
}
