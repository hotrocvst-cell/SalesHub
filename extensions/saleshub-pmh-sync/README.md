# SalesHub PMH Sync (Chrome Extension - Manifest V3)

Tiện ích mở rộng giúp tự động lấy **1 hoặc nhiều mã PMH** từ trang Google Apps Script **Lấy Code PMH** và đẩy thẳng vào ô nhập mã của hộp thoại **Nạp Thêm** trên **SalesHub** (không phải copy/paste tay từng mã).

> **Bảo mật:** Extension **không** lưu hay nhúng mật khẩu tài khoản Kho Tổng. Người dùng tự đăng nhập 1 lần trên tab `Lấy Code PMH`.

---

## 1. Cài đặt trên Laptop (Chrome / Edge)
1. Mở Chrome, truy cập `chrome://extensions/`
2. Bật công tắc **Developer mode (Chế độ nhà phát triển)** ở góc trên bên phải.
3. Bấm **Load unpacked (Tải tiện ích đã giải nén)**.
4. Chọn thư mục: `d:\HTML\SalesHub\extensions\saleshub-pmh-sync`.

## 2. Cài đặt trên Smartphone Android
Chrome mặc định trên điện thoại không cài được extension. Hãy dùng trình duyệt Android hỗ trợ Chrome Extension như **Mises Browser**, **Kiwi Browser**, hoặc **Lemur Browser**:
1. Nén thư mục `extensions/saleshub-pmh-sync` thành file `.zip` và gửi vào điện thoại.
2. Mở trình duyệt → vào mục **Extensions (Tiện ích mở rộng)** → bật **Developer mode**.
3. Chọn **Load from .zip** (hoặc giải nén rồi **Load unpacked**) chọn `saleshub-pmh-sync`.

*(Lưu ý: Trên iPhone/iOS, Apple khóa Chrome Extension nên giải pháp extension chỉ áp dụng cho Laptop và Android.)*

## 3. Cách sử dụng hằng ngày
1. Mở **tab 1**: Trang **Lấy Code PMH** và đăng nhập như bình thường (chỉ cần đăng nhập khi hết phiên).
2. Mở **tab 2**: **SalesHub** → bảng kho PMH → bấm **Nạp Thêm** ở đúng loại PMH cần nạp (để mở ô nhập mã).
3. Bấm biểu tượng extension **SalesHub PMH Sync**:
   - Chọn **Nhóm Ngành Hàng** và **Tên PMH** (tự động đồng bộ từ tab Kho Tổng).
   - Nhập **Mã ST Đã Dùng** (tự nhớ cho lần sau, VD: `111`).
   - Nhập **Số lượng mã cần lấy** (1–50).
   - Bấm **Lấy & Đẩy Thẳng Vào SalesHub**.
4. Extension sẽ tự động bấm lấy từng mã, gom lại, chuyển sang tab **SalesHub** và điền thẳng vào ô **Danh Sách Mã PMH** (kèm kiểm tra trùng mã sẵn có của SalesHub). Bạn chỉ cần kiểm tra và bấm **Xác Nhận Nạp**.
