# QUY CHUẨN ĐỒNG BỘ BỐ CỤC ĐẦU TRANG BÁO CÁO (REPORT HEADER & FILTER LAYOUT CONVENTION)

## 1. NGUYÊN TẮC BẤT BIẾN: BỐ CỤC ĐẦU TRANG 3 TẦNG TINH GỌN (STANDARDIZED 3-TIER HEADER)
Trên toàn bộ hệ thống SalesHub, các trang báo cáo kinh doanh (Báo Cáo Ngày Realtime, Báo Cáo Tháng Lũy Kế, Báo Cáo Doanh Thu Nhân Viên, Báo Cáo Cụm ST, Xếp Hạng Nhân Viên, Thi Đua, v.v.) **BẮT BUỘC ÁP DỤNG ĐỒNG BỘ CẤU TRÚC ĐẦU TRANG 3 TẦNG TINH GỌN** theo đúng thứ tự từ trên xuống dưới:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ TẦNG 1: DẢI TRẠNG THÁI DỮ LIỆU & ĐỒNG BỘ PHIÊN (UnifiedReportStatusBar)     │
│   • Thuộc tính: data-html2canvas-ignore="true", data-export-ignore="true"   │
│   • Hợp nhất: Nguồn dữ liệu (Cloud/Local), Trạng thái Sync, Độ mới phiên    │
│   • Thị giác: Nền trung tính slate-100/80, Status Dot (🟢/🟡/🔴), mỏng gọn  │
│   • Tiện ích: Nút SQL DDL (Admin-only icon Code), Nút Cập nhật LK/NV pill   │
├─────────────────────────────────────────────────────────────────────────────┤
│ TẦNG 2: TIÊU ĐỀ BÁO CÁO & PHÂN NHÓM CHẾ ĐỘ (Page Header & Sub-Tabs)        │
│   • Tiêu đề báo cáo (H1 font-black), nhãn phân loại, badge kỳ tinh gọn      │
│   • Tab Segmented Switcher (nếu có các chế độ xem con / tab chức năng)      │
│   • Bỏ văn bản mô tả dài dòng để tối ưu diện tích dọc trên Smartphone       │
├─────────────────────────────────────────────────────────────────────────────┤
│ TẦNG 3: THANH BỘ LỌC DỮ LIỆU SMARTPHONE-FIRST (Filter Bar) - [Rule 10]      │
│   • DÒNG 1 (ƯU TIÊN ĐỘC LẬP): [Chọn ST / Cụm] + [Nút thao tác theo ST]      │
│   • DÒNG 2 (TIÊU CHÍ BỔ TRỢ & CÔNG CỤ): [Kỳ Tháng / Ngày / Lịch]            │
│     + [Chế độ xem / Phạm vi] + [Cụm Action Buttons: Tải ảnh, Copy, Excel]   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. QUY ĐỊNH CHI TIẾT TỪNG TẦNG

### TẦNG 1: DẢI TRẠNG THÁI DỮ LIỆU & ĐỒNG BỘ PHIÊN (`UnifiedReportStatusBar`)
- Luôn đặt ở vị trí đầu tiên của trang, trước các khối nội dung và tiêu đề.
- Chiều cao mỏng gọn (`py-1.5 px-3 rounded-xl`), tiết kiệm tối đa chiều cao màn hình smartphone.
- Gắn đầy đủ thuộc tính `data-html2canvas-ignore="true"` và `data-export-ignore="true"` để không bao giờ bị xuất vào hình ảnh báo cáo gửi Messaging App.
- **Màu sắc trung tính, thanh lịch**: Dùng `bg-slate-100/80 border border-slate-200/90 text-slate-700`. Không dùng cả card nền xanh lá hoặc vàng rực chói mắt.
- **Biểu thị trạng thái qua Status Dot**:
  - 🟢 *Chấm xanh lá*: Đã chốt số liệu mới nhất (`latestDataDate >= expectedDate`).
  - 🟡 *Chấm vàng*: Chậm phiên, chưa nạp chốt ca ngày hôm qua.
  - 🔴 *Chấm đỏ*: Chưa có phiên dữ liệu kỳ này.
- **Tích hợp Cloud Sync**:
  - Bình thường: Chỉ là 1 badge nhỏ mờ nhạt `Cloud` (`bg-white border-slate-200 text-slate-600 font-mono text-[10px]`).
  - Khi có bản ghi chưa đồng bộ: Hiện cảnh báo hổ phách `Chưa sync (x)` kèm nút bấm.
  - Với Admin: Nút SQL DDL rút gọn thành icon code nhỏ `<Code className="w-3.5 h-3.5" />` theo Rule 12.
- **Nút hành động Cập nhật số liệu**: Nút pill gọn gàng `bg-blue-600 text-white font-bold text-[10.5px] px-2.5 py-0.5 rounded-md`.

### TẦNG 2: KHỐI TIÊU ĐỀ TRANG & PHÂN NHÓM CHẾ ĐỘ (Page Header & Sub-Tabs)
- Chứa thẻ Tiêu đề chính `<h1>` với kích thước chuẩn (`text-base sm:text-lg font-black text-slate-900 tracking-tight`).
- Icon nhận diện phân hệ được bọc trong container bo tròn `rounded-xl` (`w-9 h-9` hoặc `w-10 h-10`).
- Nếu trang có nhiều chế độ xem con (sub-tabs), đặt `role="tablist"` dạng segmented pill switcher tại đây.
- **Tuyệt đối không nhồi nhét các câu văn mô tả dài dòng** làm tăng chiều cao cuộn dọc trên điện thoại.

### TẦNG 3: THANH ĐIỀU KHIỂN & BỘ LỌC CHUẨN SMARTPHONE (Filter Bar - Rule 10)
- **Dòng 1: Bộ lọc ST / Cụm nằm riêng biệt ở vị trí đầu tiên**:
  - `w-full` hoặc chiếm trọn độ rộng khả dụng, hỗ trợ hiển thị badge "Đã khóa" nếu tài khoản nhân viên bị cố định ST.
  - Được phép đặt các nút hành động trực tiếp gắn liền với ST ở góc phải cùng dòng (ví dụ: Nạp Doanh Thu, Sửa Số Liệu Phiên, Điểm danh ca, Cấu hình Target).
- **Dòng 2: Tiêu chí thời gian, hiển thị và bộ công cụ xuất ảnh**:
  - Tiêu chí thời gian: Chọn Kỳ Tháng, Chọn Ngày chốt số liệu, Lịch tuần (Thứ Hai làm ngày đầu tuần theo Rule 7).
  - Bộ lọc hiển thị: Chế độ xem, Phạm vi xuất ảnh.
  - Nút Tải lại số liệu (`RefreshCw`).
  - Cụm nút hành động xuất báo cáo (`ReportActionButtons`): Nhận xét mẫu, Tải ảnh, Copy ảnh, Copy Text Zalo, và Xuất Excel (chỉ hiện khi có quyền theo Rule 9).
