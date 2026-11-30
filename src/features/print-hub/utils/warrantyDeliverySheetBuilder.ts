import type { WarrantyDeliveryConfig } from '../types';
import { escapeHtml } from './printDocumentHelper';
import { generateQrDataUrl } from './qrGenerator';

export const DEFAULT_WARRANTY_DELIVERY_CONFIG: WarrantyDeliveryConfig = {
  hotline: '1800.232465',
  supportHours: '09h00 – 21h00',
  zaloUrl: 'https://zalo.me/',
};

export function getWarrantyDeliveryScopedCss(variantRel: string): string {
  const isA4Landscape = variantRel.includes('a4');
  return `
#sal-print-paper .wd-a5-wrap {
  width: 100%;
  margin: 0 auto;
  background: #ffffff;
}
#sal-print-paper .wd-grid-a4 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr);
  gap: 10px;
  align-items: stretch;
  width: 100%;
}
#sal-print-paper .wd-cut-line {
  width: 0;
  border-left: 1px dashed #94a3b8;
  align-self: stretch;
}
#sal-print-paper .wd-page-frame {
  border: 2.5px solid #52525b;
  padding: 2px;
  background: #ffffff;
  height: 100%;
  box-sizing: border-box;
}
#sal-print-paper .wd-card {
  border: 1px solid #18181b;
  font-family: 'Times New Roman', Times, serif;
  color: #000000;
  background: #ffffff;
  font-size: ${isA4Landscape ? '10.8px' : '14px'};
  line-height: ${isA4Landscape ? '1.32' : '1.4'};
  padding: ${isA4Landscape ? '8px 10px' : '14px 18px'};
  height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
#sal-print-paper .wd-top-table {
  width: 100%;
  border-collapse: collapse;
}
#sal-print-paper .wd-top-table td {
  vertical-align: middle;
  padding: 0;
}
#sal-print-paper .wd-hotline-title {
  font-size: ${isA4Landscape ? '13.5px' : '18px'};
  font-weight: 900;
}
#sal-print-paper .wd-hotline-sub {
  font-size: ${isA4Landscape ? '11px' : '14.5px'};
  font-weight: 700;
  padding-left: 12px;
}
#sal-print-paper .wd-hotline-num {
  font-size: ${isA4Landscape ? '19px' : '26px'};
  font-weight: 900;
  letter-spacing: 0.4px;
  padding-left: ${isA4Landscape ? '16px' : '26px'};
  margin-top: 2px;
}
#sal-print-paper .wd-qr-cell {
  text-align: right;
}
#sal-print-paper .wd-qr-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
#sal-print-paper .wd-qr-text {
  font-size: ${isA4Landscape ? '9.5px' : '12.5px'};
  font-weight: 700;
  font-style: italic;
  line-height: 1.25;
  text-align: right;
}
#sal-print-paper .wd-qr-img {
  width: ${isA4Landscape ? '56px' : '82px'};
  height: ${isA4Landscape ? '56px' : '82px'};
  background: #ffffff;
  object-fit: contain;
  display: block;
}
#sal-print-paper .wd-dash-sep {
  text-align: center;
  font-weight: 700;
  letter-spacing: 0.5px;
  margin: 3px 0;
  overflow: hidden;
  white-space: nowrap;
}
#sal-print-paper .wd-title {
  font-size: ${isA4Landscape ? '12.5px' : '17.5px'};
  font-weight: 900;
  text-align: center;
  text-transform: uppercase;
  margin: 4px 0 6px;
}
#sal-print-paper .wd-line {
  margin: 3px 0;
}
#sal-print-paper .wd-mid-table {
  width: 100%;
  border-collapse: collapse;
  margin: 6px 0;
  table-layout: fixed;
}
#sal-print-paper .wd-mid-table th,
#sal-print-paper .wd-mid-table td {
  padding: ${isA4Landscape ? '2px 3px' : '3px 4px'};
  vertical-align: middle;
}
#sal-print-paper .wd-mid-head {
  font-weight: 900;
  text-align: center;
}
#sal-print-paper .wd-dot-cell {
  text-align: left;
  letter-spacing: 0.4px;
  overflow: hidden;
  white-space: nowrap;
}
#sal-print-paper .wd-dot-center {
  text-align: center;
  overflow: hidden;
  white-space: nowrap;
}
#sal-print-paper .wd-vat-cell {
  border: 3px double #000000;
  padding: ${isA4Landscape ? '4px 5px' : '6px 8px'} !important;
  vertical-align: top !important;
  font-size: ${isA4Landscape ? '9.5px' : '13px'};
}
#sal-print-paper .wd-vat-title {
  font-weight: 900;
  text-align: center;
}
#sal-print-paper .wd-vat-sub {
  font-weight: 700;
  text-align: center;
  margin-bottom: 3px;
}
#sal-print-paper .wd-sec {
  margin-top: ${isA4Landscape ? '5px' : '8px'};
}
#sal-print-paper .wd-sec-u {
  font-weight: 900;
  text-decoration: underline;
  margin-bottom: 2px;
}
#sal-print-paper .wd-fee-table {
  width: 68%;
  margin: 4px auto;
  border-collapse: collapse;
  text-align: center;
  font-size: ${isA4Landscape ? '9.5px' : '13px'};
}
#sal-print-paper .wd-fee-table th,
#sal-print-paper .wd-fee-table td {
  border: 1px solid #000000;
  padding: ${isA4Landscape ? '2px 3px' : '3px 5px'};
}
#sal-print-paper .wd-fee-table th {
  background: #d9d9d9;
  font-weight: 900;
}
#sal-print-paper .wd-checklist {
  margin-top: ${isA4Landscape ? '5px' : '8px'};
  padding-left: ${isA4Landscape ? '14px' : '22px'};
}
#sal-print-paper .wd-check-item {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0;
}
#sal-print-paper .wd-check-box {
  font-size: ${isA4Landscape ? '12px' : '16px'};
  line-height: 1;
}
#sal-print-paper .wd-bag-note {
  font-style: italic;
  margin-top: ${isA4Landscape ? '4px' : '6px'};
}
#sal-print-paper .wd-thanks {
  text-align: left;
  font-weight: 900;
  margin-top: ${isA4Landscape ? '4px' : '8px'};
  line-height: 1.35;
}
@media print {
  @page {
    size: ${isA4Landscape ? 'A4 landscape' : 'A5 portrait'};
    margin: 0;
  }
  body {
    padding: 0 !important;
  }
  ${
    isA4Landscape
      ? `
  #sal-print-paper {
    width: 100% !important;
    min-height: auto !important;
    height: 205mm !important;
    padding: 7mm 8mm !important;
    margin: 0 !important;
    box-sizing: border-box !important;
    transform: none !important;
  }
  #sal-print-paper .paper_content {
    width: 100% !important;
    height: 100% !important;
    padding-top: 0 !important;
    margin: 0 !important;
  }
  #sal-print-paper .wd-grid-a4 {
    height: 100% !important;
  }
  `
      : `
  #sal-print-paper {
    width: 100% !important;
    min-height: auto !important;
    height: 205mm !important;
    padding: 6mm 7mm !important;
    margin: 0 !important;
    box-sizing: border-box !important;
    transform: none !important;
  }
  #sal-print-paper .paper_content {
    width: 100% !important;
    height: 100% !important;
    padding-top: 0 !important;
    margin: 0 !important;
  }
  #sal-print-paper .wd-a5-wrap {
    height: 100% !important;
  }
  #sal-print-paper .wd-card {
    font-size: 10.2px !important;
    line-height: 1.28 !important;
    padding: 8px 10px !important;
  }
  #sal-print-paper .wd-hotline-title { font-size: 13px !important; }
  #sal-print-paper .wd-hotline-sub { font-size: 10.5px !important; }
  #sal-print-paper .wd-hotline-num { font-size: 19px !important; }
  #sal-print-paper .wd-qr-img { width: 54px !important; height: 54px !important; }
  #sal-print-paper .wd-title { font-size: 12.5px !important; }
  #sal-print-paper .wd-vat-cell,
  #sal-print-paper .wd-fee-table { font-size: 9.5px !important; }
  #sal-print-paper .wd-check-box { font-size: 12px !important; }
  `
  }
  #sal-print-paper .wd-fee-table th {
    background: #d9d9d9 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
`;
}

export async function renderWarrantyDeliverySheetHtml(
  config: WarrantyDeliveryConfig,
  variantRel: string
): Promise<string> {
  const year = new Date().getFullYear();
  const hotline = escapeHtml(config.hotline.trim() || DEFAULT_WARRANTY_DELIVERY_CONFIG.hotline);
  const supportHours = escapeHtml(
    config.supportHours.trim() || DEFAULT_WARRANTY_DELIVERY_CONFIG.supportHours
  );
  const zaloUrl = config.zaloUrl.trim() || DEFAULT_WARRANTY_DELIVERY_CONFIG.zaloUrl;
  const qrDataUrl = await generateQrDataUrl(zaloUrl, 140);

  const cardHtml = `
    <div class="wd-page-frame">
      <div class="wd-card" contenteditable="true">
        <table class="wd-top-table">
          <tr>
            <td style="width: 55%;">
              <div class="wd-hotline-title">&#9742; TỔNG ĐÀI BẢO HÀNH</div>
              <div class="wd-hotline-sub">Gọi miễn phí (${supportHours})</div>
              <div class="wd-hotline-num">${hotline}</div>
            </td>
            <td class="wd-qr-cell" style="width: 45%;">
              <div class="wd-qr-wrap">
                <div class="wd-qr-text">
                  Hỗ trợ trực tuyến<br/>
                  Xin mời Quý khách quét zalo
                </div>
                ${qrDataUrl ? `<img class="wd-qr-img" src="${qrDataUrl}" alt="QR Zalo" />` : ''}
              </div>
            </td>
          </tr>
        </table>

        <div class="wd-dash-sep">----------------------------------------------------------------------------------</div>
        <div class="wd-title">CHÍNH SÁCH BẢO HÀNH - PHIẾU HẸN GIAO HÀNG</div>
        <div class="wd-line">- <b>Anh/chị:</b>................................................. <b>SĐT:</b>......................................</div>
        <div class="wd-line">- <b>Thời gian giao hàng:</b> trước............ngày........Tháng........Năm ${year}</div>

        <table class="wd-mid-table">
          <colgroup>
            <col style="width: 38%;" />
            <col style="width: 16%;" />
            <col style="width: 46%;" />
          </colgroup>
          <tr>
            <th class="wd-mid-head">Sản phẩm</th>
            <th class="wd-mid-head">Bảo hành</th>
            <td class="wd-vat-cell" rowspan="4">
              <div class="wd-vat-title">HÓA ĐƠN CÔNG TY</div>
              <div class="wd-vat-sub">CHỈ XUẤT và SỬA THÔNG TIN<br/>TRONG NGÀY</div>
              <div>- Không áp dụng đơn hàng trả góp</div>
              <div>- khi đổi trả sẽ cần <b>MỘC CÔNG TY</b></div>
            </td>
          </tr>
          <tr>
            <td class="wd-dot-cell">................................................</td>
            <td class="wd-dot-center">..............</td>
          </tr>
          <tr>
            <td class="wd-dot-cell">................................................</td>
            <td class="wd-dot-center">..............</td>
          </tr>
          <tr>
            <td class="wd-dot-cell">................................................</td>
            <td class="wd-dot-center">..............</td>
          </tr>
        </table>

        <div class="wd-sec">
          <div class="wd-sec-u">SẢN PHẨM LỖI KỸ THUẬT DO NHÀ SẢN XUẤT:</div>
          <div>&#10146; <b>HƯ GÌ ĐỔI NẤY – MIỄN PHÍ THÁNG ĐẦU TIÊN</b></div>
          <div>- Đổi thân máy mới (cùng model, cùng dung lượng, cùng màu sắc)</div>
          <div>&#10146; <b>Từ tháng thứ 2 đến tháng 12, ST chuyển hãng bảo hành trong 15 ngày</b></div>
        </div>

        <div class="wd-sec">
          <div class="wd-sec-u">NẾU ĐỔI SẢN PHẨM KHÁC HOẶC HOÀN TIỀN, KH SẼ CHỊU PHÍ SỬ DỤNG:</div>
          <div>&#9829; <b>Tháng đầu tiên: PHÍ 20%</b> ~</div>
          <div>(Thời gian tính từ lúc xuất hóa đơn/giao hàng lắp đặt, <b>Quá 1 giờ vẫn tính là 1 tháng</b>)</div>
          <div>&#9829; <b>Mỗi tháng tiếp theo:</b> tính thêm <b>10%</b>, cụ thể:</div>
          <table class="wd-fee-table">
            <tr><th>T2</th><th>T3</th><th>T4</th><th>T5</th><th>T6</th><th>T7</th><th>T8</th></tr>
            <tr><td>30%</td><td>40%</td><td>50%</td><td>60%</td><td>70%</td><td>80%</td><td>90%</td></tr>
          </table>
          <div>*** Điều kiện: sản phẩm còn nguyên vẹn và <b>Đầy đủ phụ kiện, nếu thiếu sẽ phát sinh thêm phí</b></div>
          <div>&#10132; SẢN PHẨM <b>LỖI DO NGƯỜI DÙNG:</b> va đập rơi vỡ, rớt nước,...</div>
          <div>&#10132; <b>KHÔNG</b> ÁP DỤNG CHÍNH SÁCH BẢO HÀNH ĐỔI &amp; TRẢ</div>
        </div>

        <div class="wd-sec">
          <div class="wd-sec-u">NẾU LÀ SẢN PHẨM ĐÃ SỬ DỤNG – TRƯNG BÀY:</div>
          <div>&#10146; Bảo hành 1 tháng: nếu lỗi sẽ gửi bảo hành sửa chữa (tùy sản phẩm). Hoặc đổi trả, mất phí 10%</div>
          <div>&#10146; Sản phẩm Không lỗi hoặc đã qua tháng thứ 02 -&gt; Không áp dụng đổi trả</div>
        </div>

        <div class="wd-checklist">
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Tư vấn Chính Sách Bảo Hành - Đổi Trả.</span></div>
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Quét và tích điểm app Quà tặng VIP</span></div>
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Thông Tin Xuất HĐ công ty, chỉ xuất trong ngày</span></div>
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Thời Gian hẹn Giao Hàng sản phẩm</span></div>
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Kiểm Tra Đầy Đủ Phụ Kiện đi kèm</span></div>
          <div class="wd-check-item"><span class="wd-check-box">&#9744;</span><span>Đồng kiểm hóa đơn, gửi hóa đơn, phiếu thông tin Góp hàng tháng</span></div>
        </div>

        <div class="wd-bag-note">
          Trên biên nhận hiển thị sản phẩm túi xốp là hệ thống kiểm soát, tối ưu hệ thống.<br/>
          Mong anh chị thông cảm
        </div>

        <div class="wd-thanks">
          CẢM ƠN ANH CHỊ ĐÃ TIN YÊU ỦNG HỘ CHÚNG EM<br/>
          CHÚC ANH/CHỊ MỘT NGÀY VUI VẺ!
        </div>
      </div>
    </div>
  `;

  if (variantRel.includes('a4')) {
    return `<div class="wd-grid-a4">${cardHtml}<div class="wd-cut-line" aria-hidden="true"></div>${cardHtml}</div>`;
  }
  return `<div class="wd-a5-wrap">${cardHtml}</div>`;
}
