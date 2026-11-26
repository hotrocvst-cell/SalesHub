import { escapeHtml } from './printDocumentHelper';

export const RECORD_EXTRA_SCOPED_CSS = `
#sal-print-paper .bb-doc {
  font-family: 'Times New Roman', Times, serif;
  color: #000000;
  font-size: 16px;
  line-height: 1.5;
  padding: 12px 18px;
  background: #ffffff;
}
#sal-print-paper .bb-title {
  font-size: 20px;
  font-weight: 900;
  text-align: center;
  text-transform: uppercase;
  margin-bottom: 14px;
  letter-spacing: 0.3px;
}
#sal-print-paper .bb-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 6px;
  margin-bottom: 4px;
}
#sal-print-paper .bb-input {
  border: none;
  border-bottom: 1px dotted #000000;
  font-family: 'Times New Roman', Times, serif;
  font-size: 16px;
  color: #000000;
  background: transparent;
  padding: 0 3px;
  outline: none;
}
#sal-print-paper .bb-input-short {
  width: 42px;
  text-align: center;
}
#sal-print-paper .bb-input-flex {
  flex: 1 1 160px;
  min-width: 120px;
}
#sal-print-paper .bb-section-title {
  font-weight: 700;
  margin-top: 10px;
  margin-bottom: 4px;
}
#sal-print-paper .bb-para {
  margin: 5px 0;
  text-align: justify;
}
#sal-print-paper .bb-sign-table {
  width: 100%;
  margin-top: 18px;
  border-collapse: collapse;
  text-align: center;
}
#sal-print-paper .bb-sign-table th {
  font-size: 16px;
  font-weight: 700;
  padding: 4px;
}
#sal-print-paper .bb-sign-sub {
  font-style: italic;
  font-size: 14px;
}
#sal-print-paper .bb-sign-space {
  height: 75px;
}
`;

function getNowParts() {
  const d = new Date();
  return {
    hour: String(d.getHours()).padStart(2, '0'),
    minute: String(d.getMinutes()).padStart(2, '0'),
    day: String(d.getDate()).padStart(2, '0'),
    month: String(d.getMonth() + 1).padStart(2, '0'),
    year: String(d.getFullYear()),
  };
}

export function renderExtraRecordTemplateHtml(
  toolId: string,
  storeShort: string,
  storeFull: string
): string {
  const now = getNowParts();
  const safeStore = escapeHtml(storeShort && storeShort !== 'CỬA HÀNG ST' ? storeShort : '');
  const safeAddress = escapeHtml(storeFull && storeFull !== 'CỬA HÀNG ST' ? storeFull : '');

  if (toolId === 'rec_bb_khong_khui_seal') {
    return `
      <div class="bb-doc">
        <h2 class="bb-title">BIÊN BẢN XÁC NHẬN KHÔNG KHUI SEAL SẢN PHẨM</h2>

        <div class="bb-row" style="font-weight: 700;">
          <span>Hôm nay, vào lúc</span>
          <input class="bb-input bb-input-short" type="text" value="${now.hour}" />
          <span>giờ</span>
          <input class="bb-input bb-input-short" type="text" value="${now.minute}" />
          <span>Ngày</span>
          <input class="bb-input bb-input-short" type="text" value="${now.day}" />
          <span>tháng</span>
          <input class="bb-input bb-input-short" type="text" value="${now.month}" />
          <span>năm</span>
          <input class="bb-input bb-input-short" style="width: 56px;" type="text" value="${now.year}" />
        </div>

        <div class="bb-row">
          <span>Tại Siêu thị (ST):</span>
          <input class="bb-input bb-input-flex" type="text" value="${safeStore}" />
          <span>/ Hệ thống Siêu thị</span>
        </div>
        <div class="bb-row">
          <b>Địa chỉ:</b>
          <input class="bb-input bb-input-flex" type="text" value="${safeAddress}" />
        </div>

        <p class="bb-section-title">Chúng tôi gồm:</p>
        <p><b>Bên A:</b> Đại diện Siêu thị (ST)</p>
        <div class="bb-row">
          <span>Người đại diện:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Mã số nhân viên:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Chức vụ:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>

        <p class="bb-section-title">Bên B: Khách hàng</p>
        <div class="bb-row">
          <span>Tên khách hàng:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Số CCCD/CMND:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Địa chỉ:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Số điện thoại:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>

        <p class="bb-section-title">Chúng tôi (Bên A và Bên B) cùng xác nhận sự việc như sau:</p>
        <p class="bb-para">Hôm nay, <b>Bên B</b> có mua sản phẩm tại ST của <b>Bên A</b>, chi tiết sản phẩm như sau:</p>

        <div class="bb-row">
          <span>Tên hàng hóa:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>IMEI / Serial:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
        </div>
        <div class="bb-row">
          <span>Số hóa đơn:</span>
          <input class="bb-input bb-input-flex" type="text" value="" />
          <span>Ngày hóa đơn:</span>
          <input class="bb-input" style="width: 140px;" type="text" value="${now.day}/${now.month}/${now.year}" />
        </div>

        <p class="bb-para" style="margin-top: 10px;"><b>Tình trạng hàng hóa: CÒN NGUYÊN SEAL, CHƯA KHUI</b></p>
        <p class="bb-para"><b>Bên B</b> có yêu cầu <b>Bên A <u>không khui hộp/thùng để kiểm tra sản phẩm bên trong.</u></b></p>
        <p class="bb-para">
          Nếu khi rời ST, sản phẩm có phát sinh cấn, trầy, bể, vỡ, không đủ phụ kiện,... <b>Bên B</b> đồng ý chấp nhận và <b>Bên A</b> sẽ không chịu trách nhiệm về những vấn đề phát sinh như trên sau khi <b>Bên B</b> rời khỏi ST.
        </p>
        <p class="bb-para">Biên bản này lập ra 02 bản, mỗi bên giữ 01 bản.</p>
        <p class="bb-para">Chúng tôi cam kết sự việc mô tả trên biên bản hoàn toàn có thật, trường hợp có sai sót, chúng tôi xin chịu trách nhiệm trước pháp luật.</p>

        <table class="bb-sign-table">
          <tr>
            <th>Đại diện BÊN A</th>
            <th>Đại diện BÊN B</th>
          </tr>
          <tr class="bb-sign-sub">
            <td>(Ký và ghi rõ họ tên)</td>
            <td>(Ký và ghi rõ họ tên)</td>
          </tr>
          <tr>
            <td class="bb-sign-space"></td>
            <td class="bb-sign-space"></td>
          </tr>
        </table>
      </div>
    `;
  }

  // rec_bb_tinh_trang_hang
  return `
    <div class="bb-doc">
      <h2 class="bb-title">BIÊN BẢN XÁC NHẬN TÌNH TRẠNG HÀNG HÓA</h2>

      <div class="bb-row" style="font-weight: 700;">
        <span>Hôm nay, vào lúc</span>
        <input class="bb-input bb-input-short" type="text" value="${now.hour}" />
        <span>giờ</span>
        <input class="bb-input bb-input-short" type="text" value="${now.minute}" />
        <span>Ngày</span>
        <input class="bb-input bb-input-short" type="text" value="${now.day}" />
        <span>tháng</span>
        <input class="bb-input bb-input-short" type="text" value="${now.month}" />
        <span>năm</span>
        <input class="bb-input bb-input-short" style="width: 56px;" type="text" value="${now.year}" />
      </div>

      <div class="bb-row">
        <span>Tại Siêu thị (ST):</span>
        <input class="bb-input bb-input-flex" type="text" value="${safeStore}" />
        <span>/ Hệ thống Siêu thị</span>
      </div>
      <div class="bb-row">
        <b>Địa chỉ:</b>
        <input class="bb-input bb-input-flex" type="text" value="${safeAddress}" />
      </div>

      <p class="bb-section-title">Chúng tôi gồm:</p>
      <p><b>Bên A:</b> Đại diện Siêu thị (ST)</p>
      <div class="bb-row">
        <span>Người đại diện - MSNV:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>
      <div class="bb-row">
        <span>Chức vụ:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>

      <p class="bb-section-title">Bên B: Khách hàng</p>
      <div class="bb-row">
        <span>Tên khách hàng:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>
      <div class="bb-row">
        <span>Số CCCD/CMND:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>
      <div class="bb-row">
        <span>Số điện thoại:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>

      <p class="bb-section-title">Chúng tôi (Bên A và Bên B) cùng xác nhận sự việc như sau:</p>
      <p class="bb-para">1. Sau khi Bên B ký xác nhận lên “Thỏa thuận đồng ý mua hàng”, Bên A tiến hành xuất hóa đơn, thu tiền của Bên B và giao hàng cho Bên B.</p>
      <p class="bb-para">2. Tại thời điểm giao hàng, tình trạng vỏ bên ngoài hàng hóa còn mới 100%, còn nguyên niêm phong (lớp nhựa bóng bao bọc bên ngoài vỏ hộp), Bên A và Bên B tiến hành khui hộp thì phát hiện hàng hóa không đúng chuẩn của nhà sản xuất cụ thể như sau:</p>

      <div class="bb-row" style="padding-left: 16px;">
        <span>Tên hàng hóa:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>
      <div class="bb-row" style="padding-left: 16px;">
        <span>IMEI / Serial:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
      </div>
      <div class="bb-row" style="padding-left: 16px;">
        <span>Số hóa đơn:</span>
        <input class="bb-input bb-input-flex" type="text" value="" />
        <span>Ngày hóa đơn:</span>
        <input class="bb-input" style="width: 140px;" type="text" value="${now.day}/${now.month}/${now.year}" />
      </div>

      <div class="bb-row" style="padding-left: 16px; margin-top: 6px;">
        <span>- Tình trạng hàng hóa:</span>
        <input class="bb-input bb-input-flex" type="text" value="CÒN NGUYÊN NIÊM PHONG" />
      </div>
      <div class="bb-row" style="padding-left: 16px;">
        <span>- Tình trạng phụ kiện:</span>
        <input class="bb-input bb-input-flex" type="text" value="ĐẦY ĐỦ" />
      </div>
      <div class="bb-row" style="padding-left: 16px;">
        <span>- Phát sinh khác:</span>
        <input class="bb-input bb-input-flex" type="text" value="Khui seal kiểm tra ngoại quan, sản phẩm lỗi thẩm mỹ cấn trầy tại vị trí..." />
      </div>

      <div class="bb-row" style="margin-top: 8px;">
        <span>3. Nhân viên Bên A đã thông báo cho Quản lý chuyên trách và nhận quyết định xử lý đối với hàng hóa bị lỗi bên trên như sau:</span>
        <input class="bb-input bb-input-flex" type="text" value="1 đổi 1 cùng model, cùng màu sắc và dung lượng" />
      </div>

      <p class="bb-para" style="margin-top: 8px;">Chúng tôi cam kết sự việc mô tả trên biên bản hoàn toàn có thật, trường hợp có sai sót, chúng tôi xin chịu trách nhiệm trước pháp luật.</p>

      <table class="bb-sign-table">
        <tr>
          <th>Đại diện BÊN A</th>
          <th>Đại diện BÊN B</th>
        </tr>
        <tr class="bb-sign-sub">
          <td>(Ký và ghi rõ họ tên)</td>
          <td>(Ký và ghi rõ họ tên)</td>
        </tr>
        <tr>
          <td class="bb-sign-space"></td>
          <td class="bb-sign-space"></td>
        </tr>
      </table>
    </div>
  `;
}
