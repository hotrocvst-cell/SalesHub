export const MATERIAL_PRICE_SCOPED_CSS = `
#sal-print-paper .mv-grid-a5 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 1px minmax(0, 1fr);
  gap: 14px;
  align-items: stretch;
}
#sal-print-paper .mv-cut-line {
  width: 0;
  border-left: 1px dashed #94a3b8;
  align-self: stretch;
}
#sal-print-paper .mv-thermal-wrap {
  width: 300px;
  margin: 0 auto;
}
#sal-print-paper .mv-card {
  border: none;
  background: #ffffff;
  color: #000000;
  font-family: 'Times New Roman', Times, serif;
  padding: 4px;
}
#sal-print-paper .mv-header-store {
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 11px;
  font-weight: 800;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding-bottom: 2px;
}
#sal-print-paper .mv-title {
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 15px;
  font-weight: 900;
  text-align: center;
  border-bottom: 1.5px solid #000000;
  padding-bottom: 4px;
  margin-bottom: 0;
}
#sal-print-paper .mv-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 11px;
  line-height: 1.25;
}
#sal-print-paper .mv-table th,
#sal-print-paper .mv-table td {
  border: 1px solid #000000;
  padding: 3px 4px;
  vertical-align: middle;
  word-break: break-word;
}
#sal-print-paper .mv-sec-head {
  font-family: 'Roboto', Arial, sans-serif;
  font-size: 12px;
  font-weight: 900;
  text-align: center;
  background: #f1f5f9;
}
#sal-print-paper .mv-price {
  text-align: right;
  white-space: nowrap;
}
#sal-print-paper .mv-bold {
  font-weight: 700;
}
#sal-print-paper .mv-combo-note {
  font-weight: 700;
  font-style: italic;
  font-size: 10.5px;
}
#sal-print-paper .mv-notes {
  padding: 6px 2px 2px;
  font-size: 10.5px;
  line-height: 1.35;
}
#sal-print-paper .mv-notes p {
  margin: 2px 0;
}
@media print {
  #sal-print-paper .mv-sec-head {
    background: #f1f5f9 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}
`;

function buildSingleMaterialCardHtml(storeShort: string): string {
  const storeLine = storeShort && storeShort !== 'CỬA HÀNG ST' ? `SIÊU THỊ ${storeShort}` : 'BẢNG GIÁ VẬT TƯ MÁY LẠNH';
  return `
    <div class="mv-card">
      <div class="mv-header-store" contenteditable="true">${storeLine}</div>
      <div class="mv-title" contenteditable="true">BẢNG GIÁ THAM KHẢO</div>
      <table class="mv-table">
        <colgroup>
          <col style="width: 72%;" />
          <col style="width: 28%;" />
        </colgroup>
        <thead>
          <tr>
            <th class="mv-sec-head">VẬT TƯ LẮP ĐẶT</th>
            <th class="mv-sec-head">ĐƠN GIÁ</th>
          </tr>
        </thead>
        <tbody contenteditable="true">
          <tr class="mv-bold"><td>Combo Ống đồng Ø 6/10</td><td class="mv-price">170.000đ<br/>/ mét</td></tr>
          <tr><td>Combo Ống đồng Ø 6/12</td><td class="mv-price">190.000đ<br/>/ mét</td></tr>
          <tr><td>Combo Ống đồng Ø 6/16</td><td class="mv-price">220.000đ<br/>/ mét</td></tr>
          <tr><td>Combo Ống đồng Ø 10/16</td><td class="mv-price">350.000đ<br/>/ mét</td></tr>
          <tr><td>Combo Ống đồng Ø 10/19</td><td class="mv-price">420.000đ<br/>/ mét</td></tr>
          <tr><td colspan="2" class="mv-combo-note">Combo bao gồm: Ống đồng + Simili + Dây điện + Ống nước mềm + Móc ống đồng + Móc ống nước + Băng keo + Ốc vít</td></tr>
          <tr class="mv-bold"><td>Dây điện đôi Daphaco / LiOA Ovan 2x1.5 mm</td><td class="mv-price">15.000đ<br/>/ mét</td></tr>
          <tr class="mv-bold"><td>Dây điện đơn Ø 2.0 mm (Daphaco)</td><td class="mv-price">8.000đ<br/>/ mét</td></tr>
          <tr><td>Dây điện Vcmo 2x2.5 mm - 300/500V</td><td class="mv-price">30.000đ<br/>/ mét</td></tr>
          <tr class="mv-bold"><td>Cầu dao/CB Panasonic BS1113TV 30A</td><td class="mv-price">90.000đ<br/>/ cái</td></tr>
          <tr><td>Cầu dao/CB/APTOMAT Motec 20A</td><td class="mv-price">50.000đ<br/>/ cái</td></tr>
          <tr class="mv-bold"><td>Giá đỡ dàn nóng (EKE) Sơn tĩnh điện 40-45cm</td><td class="mv-price">100.000đ<br/>/ cặp</td></tr>
          <tr><td>EKE inox 304 45cm</td><td class="mv-price">500.000đ<br/>/ cặp</td></tr>
          <tr class="mv-bold"><td>Ống thoát nước mềm (dành cho máy lạnh)</td><td class="mv-price">6.000đ<br/>/ mét</td></tr>
          <tr><td>Ống nước nhựa PVC Ø 21-27 mm (nhựa)</td><td class="mv-price">11.000đ<br/>/ mét</td></tr>
          <tr class="mv-bold"><td>Chân đế cao su máy lạnh</td><td class="mv-price">40.000đ<br/>/ bộ</td></tr>
          <tr><th class="mv-sec-head">DỊCH VỤ PHÁT SINH</th><th class="mv-sec-head">ĐƠN GIÁ</th></tr>
          <tr class="mv-bold"><td>Âm Ống đồng trong tường / trên la-phông cố định</td><td class="mv-price">65.000đ<br/>/ mét</td></tr>
          <tr><td>Âm ống nước PVC / âm dây điện nguồn</td><td class="mv-price">50.000đ<br/>/ mét</td></tr>
          <tr><td>Công thay Ống đồng (Không bao gồm chi phí vật tư)</td><td class="mv-price">200.000đ<br/>/ bộ</td></tr>
          <tr><td>Khảo sát lắp đặt (tất cả sản phẩm)</td><td class="mv-price">120.000đ<br/>/ lần</td></tr>
          <tr><td>Vệ sinh ống đồng (bao gồm vật tư Khí Nitơ)</td><td class="mv-price">340.000đ<br/>/ bộ</td></tr>
        </tbody>
      </table>
      <div class="mv-notes" contenteditable="true">
        <p><b>Ghi chú:</b></p>
        <p>1. Đơn giá trên đã bao gồm VAT.</p>
        <p>2. Các phát sinh ngoài danh mục trên sẽ được thực hiện theo khảo sát thực tế và đơn giá thỏa thuận.</p>
        <p><b>3. Các trường hợp cục nóng lắp cao trên 4 mét, KHÁCH HÀNG hỗ trợ thuê giàn giáo nếu phát sinh.</b></p>
        <p style="margin-top: 5px;"><b>DỊCH VỤ PHÁT SINH:</b><br/>- Áp dụng cho KH mua và lắp máy lạnh tại ST<br/>- Và địa điểm giao hàng trùng với địa điểm khách hàng muốn sử dụng thêm dịch vụ</p>
      </div>
    </div>
  `;
}

export function renderMaterialPriceSheetHtml(variantRel: string, storeShort: string): string {
  const card = buildSingleMaterialCardHtml(storeShort);
  if (variantRel.includes('nhiet')) {
    return `<div class="mv-thermal-wrap">${card}</div>`;
  }
  return `<div class="mv-grid-a5">${card}<div class="mv-cut-line" aria-hidden="true"></div>${card}</div>`;
}
