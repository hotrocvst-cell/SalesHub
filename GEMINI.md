# SALES HUB - PROJECT CONVENTIONS & RULES

## 1. NGUYÊN TẮC THIẾT KẾ GIAO DIỆN & TỐI ƯU SMARTPHONE (MOBILE-FIRST UI CONVENTIONS)
- **NGƯỜI DÙNG MỤC TIÊU LÀ SMARTPHONE (MOBILE-FIRST PERSPECTIVE)**:
  - Đối tượng sử dụng chính là Quản lý ST, Quản lý khu vực và Nhân viên xem báo cáo và ảnh báo cáo trực tiếp trên điện thoại thông minh (smartphone / Messaging App).
  - Mọi thiết kế giao diện, thẻ KPI, bảng biểu và tính năng phải đặt trải nghiệm đọc và tương tác trên smartphone làm ưu tiên số 1.
- **BỐ CỤC TỊNH TIẾN THEO CHIỀU DỌC (VERTICAL PROGRESSION / PORTRAIT FLOW)**:
  - Báo cáo và giao diện phải được cấu trúc tịnh tiến tự nhiên theo trục dọc, tối ưu hóa cho thao tác cuộn (scroll) trên màn hình dọc smartphone.
  - Tiêu chí thiết kế: Người dùng chỉ cần lướt dọc từ trên xuống dưới là có thể dễ dàng nắm bắt trọn vẹn bức tranh tổng quan của ST/nhân sự/ngành hàng mà không bị rối mắt hay phải xoay ngang màn hình.
- **TỐI ƯU HÓA KHÔNG GIAN CHIỀU NGANG & CO GỌN CỘT DỮ LIỆU (HORIZONTAL COMPACTNESS)**:
  - Tuyệt đối không lãng phí không gian chiều ngang. Tối ưu padding, margin của các container để tận dụng tối đa bề ngang hiển thị.
  - **Độ rộng các cột dữ liệu (Column Width Optimization)**:
    - Khoảng cách giữa các cột trong bảng phải được co gọn tối đa, tinh tế và khít khao (compact), không để khoảng trống thừa vô nghĩa.
    - Padding ô bảng chuẩn: `px-1.5` đến `px-2.5`, `py-1.5` đến `py-2`.
    - Sử dụng các ký hiệu viết tắt chuẩn ngành (ví dụ: DTQĐ, DT Thực, TG, %HT, %DK, ĐL, Target) kết hợp chip badge và tooltip khi cần để giữ độ rộng cột gọn gàng nhất.
    - Cột số liệu (Doanh thu, số lượng, tỷ lệ) luôn căn phải (text-right), sử dụng font số rõ nét, dễ đọc (font-mono hoặc font-extrabold).
    - Hạn chế tối đa việc người dùng phải cuộn ngang quá nhiều trên mobile để xem các chỉ số kinh doanh then chốt.

## 2. NGUYÊN TẮC XUẤT ẢNH BÁO CÁO (IMAGE EXPORT RULES)
- **TƯƠNG THÍCH HOÀN HẢO MÀN HÌNH DỌC SMARTPHONE (PORTRAIT EXPORT ORIENTATION)**:
  - Khung hình ảnh báo cáo xuất ra (dùng `html2canvas` để gửi Messaging App) phải ưu tiên tỷ lệ theo chiều dọc (Portrait mode), vừa vặn với kích thước màn hình smartphone để người xem nhận ảnh mở ra đọc được ngay, không bị thu nhỏ chữ li ti như khi dàn trang quá rộng theo chiều ngang.
  - Chiều rộng vùng xuất ảnh (`export-container` / capture area) được cố định ở mức tối ưu cho hiển thị mobile/Messaging App (khoảng 800px - 1000px tùy bảng, không vượt quá giới hạn gây tràn ngang).
- **TUYỆT ĐỐI KHÔNG CHÈN FOOTER WATERMARK**:
  - Không chèn thêm bất kỳ Footer Watermark nào (thẻ chân trang ghi chú bản quyền, "SalesHub Analytics", "Hệ thống phân tích...", "Độ phân giải 4K/8K...", ngày giờ xuất...) vào ảnh báo cáo khi xuất ảnh (`html2canvas`) trên toàn bộ hệ thống.
  - Ảnh xuất ra phải tinh gọn, sạch sẽ, chỉ bao gồm nội dung báo cáo thực tế, không có khoảng trắng thừa hoặc watermark thừa ở cuối đáy ảnh.
  - Quy định này áp dụng bắt buộc cho tất cả các trang hiện tại và các tính năng xuất ảnh mới được triển khai sau này.
- **KHÔNG GIỚI HẠN CHIỀU DÀI ẢNH BÁO CÁO (UNLIMITED HEIGHT)**:
  - Khi cấu hình `html2canvas`, không truyền giá trị `height` hoặc `windowHeight` cố định làm giới hạn canvas.
  - Trong `onclone`, luôn đặt `height: auto`, `maxHeight: none`, `overflow: visible` cho toàn bộ tài liệu, container báo cáo và các container con để ảnh xuất ra tự động mở rộng theo 100% chiều dài tự nhiên của báo cáo, không bị cắt cụt.
- **QUY CHUẨN ĐỒNG BỘ ĐẶT TÊN FILE ẢNH BÁO CÁO (STANDARDIZED REPORT IMAGE FILE NAMING)**:
  - Tất cả các trang báo cáo khi tải ảnh về máy (`link.download`) bắt buộc áp dụng cấu trúc 3 thành phần thống nhất:
    `<Tên_Báo_Cáo>_<Tên_Mã_Cụm_ST>_[Kỳ_Báo_Cáo_]<Dấu_Thời_Gian>.png`
    1. **Tên báo cáo**: Viết hoa không dấu chuẩn hóa (`Bao_Cao_Ngay`, `Bao_Cao_Thang`, `Bao_Cao_Cum_ST`, `Xep_Hang_Nhan_Vien`, `Hieu_Qua_Nhan_Vien`, `Thi_Dua_Trong_Tam`, `Xep_Hang_Quy_NV`, `Chi_Tiet_NV`, `Nhip_Doanh_Thu`, v.v.).
    2. **Tên / Mã của Cụm hoặc ST**:
       - Xem theo ST cụ thể: `ST_[Mã_ST]` (ví dụ: `ST_10335`). Nếu ST không có mã số thì dùng `ST_[Tên_ST_Không_Dấu]`.
       - Xem theo Cụm hoặc Toàn Cụm: `Toan_Cum` hoặc `Cum_[Tên_Cụm]`.
    3. **Dấu thời gian (Timestamp)**:
       - Định dạng chuẩn timestamp: `YYYYMMDD_HHmmss` (ví dụ `20261115_131520`), có thể kèm theo kỳ ngày `YYYYMMDD` hoặc `Tháng_Năm` nếu có.
       - Đảm bảo tên file mang tính định danh duy nhất, không bị trùng đè khi xuất nhiều lần, thuận tiện cho việc lưu trữ, tìm kiếm và quản lý trên điện thoại/máy tính của Quản lý và Nhân viên.
  - Sử dụng hàm dùng chung `buildReportImageFileName(...)` trong `src/shared/utils/exportImage.ts` (hoặc `src/core/lib/formatters.ts`).

## 3. NGUYÊN TẮC BẤT BIẾN HỆ THỐNG
- **Chiến lược chi phí**: FREE-FIRST (100% Zero Paid Infra).
- **Kiến trúc mã nguồn - Nguyên tắc Gắn kết & Trách nhiệm (Single Responsibility & High Cohesion)**:
  - Áp dụng phân tách module dựa trên trách nhiệm nghiệp vụ (Feature-Driven Modularization) thay vì đếm số dòng cơ học cứng nhắc.
  - **Khi nào NÊN TÁCH**: Tách ra custom hook hoặc component độc lập khi một logic tính toán phức tạp có khả năng tái sử dụng (như hook dữ liệu, thuật toán nhịp độ), hoặc các thành phần có vòng đời độc lập (Modal, Drawer, Bảng xuất số liệu dùng chung).
  - **Khi nào NÊN GIỮ CHUNG**: Giữ chung trong file trang chính các thành phần phụ thuộc chặt chẽ vào local state (như 4 tầng Header, bộ lọc phụ trợ, điều phối tab). Độ dài trang chính dao động từ 350 - 500+ dòng là hoàn toàn hợp lý, đảm bảo luồng dữ liệu rõ ràng, tránh phân mảnh quá mức (over-fragmentation) và tránh lạm dụng prop-drilling.
- **Tầng bảo mật**: Frontend chỉ để hiển thị, Row Level Security (RLS) tại Supabase là chốt chặn bảo mật cuối cùng.

## 4. QUY TẮC BẮT BUỘC KHI TẠO TRANG/PHÂN HỆ MỚI (NEW PAGE & PERMISSION REGISTRATION RULE)
- **QUY TRÌNH TIẾP NHẬN & PHÊ DUYỆT KẾ HOẠCH TRƯỚC KHI CODE (PLANNING & APPROVAL FIRST)**:
  - Khi nhận yêu cầu tạo bất kỳ một trang hoặc module mới nào từ Boss, Agent **TUYỆT ĐỐI KHÔNG TỰ Ý BẮT ĐẦU CODE NGAY**.
  - **Bắt buộc thông tin lại kế hoạch triển khai tổng quan** theo các đầu mục lớn:
    1. *Mục tiêu & Nghiệp vụ cốt lõi của trang*.
    2. *Bố cục Giao diện (Mobile-First UI layout, KPI cards, Bảng biểu)*.
    3. *Mô hình Dữ liệu & Lưu trữ Supabase (Bảng DDL, RLS, trạng thái Cloud)*.
    4. *Kế hoạch đồng bộ 4 điểm chốt chặn và phân quyền*.
  - **Sau khi Boss xem xét và xác nhận thông qua kế hoạch, Agent mới được phép tiến hành code.**
- **MẶC ĐỊNH PHÂN QUYỀN TRANG / TÍNH NĂNG MỚI (PILOT / TESTING ACCESS - ADMIN & TRƯỞNG CA CỤM 290 TCD)**:
  - Các trang/tính năng mới phát triển trong giai đoạn thử nghiệm (beta/pilot): bên cạnh vai trò **ADMIN**, **ĐỒNG THỜI MỞ THÊM CHO USER TRƯỞNG CA (`TRUONG_CA`) CỦA CỤM 290 TRƯƠNG CÔNG ĐỊNH** (bao gồm TGD mã `111` và Topzone mã `10335`):
    ```ts
    allowed_roles: ['ADMIN', 'TRUONG_CA'],
    allowed_stores: CLUSTER_290_TCD_STORES
    ```
  - Cấu hình này sử dụng hằng số `CLUSTER_290_TCD_STORES` trong `src/core/config/constants.ts`.
  - Nhờ cơ chế kiểm soát của `PermissionContext`, tài khoản `ADMIN` luôn có toàn quyền truy cập từ bất kỳ ST nào; tài khoản `TRUONG_CA` chỉ được cấp quyền khi thuộc cụm 290 Trương Công Định (các ST khác hoặc vai trò khác sẽ bị khóa/ẩn menu).
  - Khi tính năng đã vận hành ổn định và có chỉ đạo từ Boss, mới tiến hành mở rộng toàn hệ thống cho các vai trò khác (`QUAN_LY`, `NHAN_VIEN`) và tất cả các ST.
- **BẮT BUỘC ĐỒNG BỘ 4 ĐIỂM CHỐT CHẶN (MANDATORY 4-POINT REGISTRATION)**:
  Mỗi khi tạo bất kỳ trang, phân hệ, hoặc tuyến đường (route) mới nào trên hệ thống SalesHub, nhà phát triển và Agent **BẮT BUỘC PHẢI KHAI BÁO ĐỒNG BỘ TẠI 4 VỊ TRÍ**, tuyệt đối không được bỏ sót:
  1. **Router thực thi chính (`src/App.tsx`)**:
     - Khai báo import trang dạng `lazy()` và đăng ký thẻ `<Route path="/duong-dan" element={<ProtectedRoute path="/duong-dan"><TrangMoi /></ProtectedRoute>} />`.
     - *Lưu ý*: `App.tsx` là Router chính điều hướng của ứng dụng và thực thi `ProtectedRoute`, bắt buộc phải có route tại đây.
  2. **Quản trị phân quyền (`src/core/lib/permissions.ts`)**:
     - Khai báo trang vào `APP_SYSTEM_PAGES_REGISTRY` và `DEFAULT_PAGE_PERMISSIONS` với đầy đủ: `page_key`, `page_name`, `path`, `group_title`, `description`, `is_enabled: true`, `allowed_roles: ['ADMIN', 'TRUONG_CA']`, `allowed_stores: CLUSTER_290_TCD_STORES` (mặc định Admin & Trưởng ca cụm 290 TCD) và `order_index`.
     - Tránh tuyệt đối việc trang bị chặn bởi `ProtectedRoute` do không tìm thấy định nghĩa phân quyền hoặc chưa có vai trò được phép.
  3. **Menu điều hướng Sidebar (`src/shared/components/layout/SidebarNav.tsx`)**:
     - Thêm mục điều hướng (name, path, icon, badge) vào đúng nhóm chức năng tương ứng trong `NAVIGATION_GROUPS`.
  4. **Kiểm soát tính toàn vẹn (Route Audit & Registry)**:
     - Mọi trang mới phải đảm bảo tỷ lệ kiểm soát tại công cụ **Route Audit** (`auditRouteCoverage`) trên trang Quản trị hệ thống (`/quan-tri-he-thong`) luôn đạt chuẩn **100% HOÀN TOÀN ĐỒNG BỘ**, không để sót bất kỳ trang nào ở trạng thái "Chưa đăng ký".

## 5. NGUYÊN TẮC BẮT BUỘC LIÊN KẾT & LƯU TRỮ SUPABASE CHO CÁC TÍNH NĂNG CÀI ĐẶT / CẤU HÌNH DỮ LIỆU (MANDATORY SUPABASE INTEGRATION RULE)
- **100% CLOUD-FIRST CHO TOÀN BỘ CÀI ĐẶT & THÔNG TIN DỮ LIỆU NGHIỆP VỤ (MANDATORY CLOUD STORAGE)**:
  - Tất cả các trang, phân hệ hoặc tính năng mới và cũ có liên quan đến:
    + Cài đặt hệ thống, cấu hình tham số, định lượng, chỉ tiêu thi đua / kinh doanh.
    + Quản lý mã voucher, coupon, khuyến mãi, danh mục nghiệp vụ.
    + Phân quyền, danh sách tài khoản, thông tin nhân sự và ST.
    + Nhật ký thao tác, lịch sử cấp phát dữ liệu.
    **BẮT BUỘC PHẢI LIÊN KẾT VÀ LƯU TRỮ TRỰC TIẾP TRÊN SUPABASE (PostgreSQL Cloud)**.
- **TUYỆT ĐỐI KHÔNG LƯU THUẦN LOCALSTORAGE CHO DỮ LIỆU DÙNG CHUNG**:
  - Tuyệt đối không được coi LocalStorage là nơi lưu trữ chính thức duy nhất cho các dữ liệu nghiệp vụ cần chia sẻ đa người dùng.
  - LocalStorage CHỈ ĐÓNG VAI TRÒ BỘ NHỚ ĐỆM (CACHE) tăng tốc hiển thị và dự phòng ngoại tuyến (offline fallback) khi mất kết nối mạng.
  - Khi có kết nối mạng, hệ thống phải tự động đồng bộ (upsert) dữ liệu lên Supabase Cloud để dữ liệu không bị thất thoát khi người dùng xóa bộ nhớ cache trình duyệt hoặc đổi thiết bị.
- **CHUẨN HÓA SCHEMA DDL, SẴN SÀNG KHỞI TẠO BẢNG & BẢO MẬT RLS**:
  - Mọi thực thể dữ liệu mới trên Supabase bắt buộc phải có câu lệnh SQL DDL chuẩn (`CREATE TABLE`, `ROW LEVEL SECURITY`, `INDEX`, `POLICIES` cho phép phân quyền truy cập).
  - Phải có hàm kiểm tra tính sẵn sàng của bảng (nhận diện lỗi mã `PGRST205: Could not find table in schema cache`) để cảnh báo minh bạch trên giao diện nếu bảng chưa được tạo.
  - Giao diện trang quản trị phải có thông báo trạng thái kết nối Cloud (🟢 Đã kết nối / 🟡 Cảnh báo chưa tạo bảng) và cung cấp modal/nút hỗ trợ sao chép SQL dành riêng cho Quản trị viên (Admin-only) để dễ dàng dán chạy 1 lần trong Supabase SQL Editor.
- **ĐỒNG BỘ ĐA THIẾT BỊ XUYÊN SUỐT (CROSS-DEVICE CONSISTENCY)**:
  - Dữ liệu cấu hình, cấp phát do Quản lý/Admin nạp từ máy tính để bàn (PC) phải phản ánh ngay lập tức và chính xác trên điện thoại di động (smartphone/Messaging App) của nhân viên và ngược lại thông qua Supabase Cloud.

## 6. QUY CHUẨN ĐƠN VỊ TIỀN TỆ & DOANH THU TOÀN HỆ THỐNG (MILLION-UNIT STANDARD)
- **ĐỒNG NHẤT ĐƠN VỊ TRIỆU ĐỒNG CHO TẤT CẢ DOANH THU VÀ TARGET**:
  - Mọi dữ liệu doanh thu (Doanh thu quy đổi, Doanh thu thực, Doanh thu trả góp), chỉ tiêu (Target ST, Target nhân sự) trên toàn bộ hệ thống SalesHub đều được lưu trữ, nhập liệu và tính toán theo đơn vị **TRIỆU ĐỒNG (rút gọn phần triệu)**.
  - Ví dụ chuẩn:
    + Doanh thu thực tế: `100,000,000 VNĐ` -> Lưu và hiển thị: `100` (hoặc `100 tr`).
    + Target giao: `100,000,000 VNĐ` -> Lưu và hiển thị: `100` (hoặc `100 tr`).
    + Tỷ lệ hoàn thành: `%HT` = `(100 / 100) * 100 = 100%`.
  - **Tuyệt đối không tự ý nhân `1,000,000`** khi lưu trữ hoặc tính toán làm lệch thứ bậc độ lớn (orders of magnitude) dẫn đến %HT bị chia nhỏ li ti (`0.0001%`).
  - Hàm chuẩn hóa `normalizeToMillion(val)`: Nếu giá trị nhập vào hoặc dán từ nguồn ngoài `>= 100,000`, hệ thống tự động chia `1,000,000` để đưa về đơn vị triệu đồng.

## 7. QUY CHUẨN LỊCH TUẦN & NGÀY ĐẦU TUẦN (MONDAY-FIRST WEEK CONVENTION)
- **NGÀY ĐẦU TUẦN LUÔN TÍNH TỪ THỨ HAI (MONDAY-FIRST)**:
  - Toàn bộ hệ thống SalesHub áp dụng quy chuẩn bắt đầu tuần làm việc từ **THỨ HAI (Monday)**.
  - Tất cả các bộ lọc preset "Tuần này", các hàm tính toán chu kỳ tuần (`getStartOfWeek()`), lịch kinh doanh đều phải lấy Thứ Hai làm ngày mốc đầu tiên của tuần (Monday = Day 1).

## 8. BẮT BUỘC BANNER BÁO CÁO TRẠNG THÁI LƯU TRỮ DỮ LIỆU (MANDATORY CLOUD STORAGE STATUS BANNER)
- **MINH BẠCH NGUỒN LƯU TRỮ TRÊN TẤT CẢ TRANG CÓ DỮ LIỆU**:
  - Tất cả các báo cáo, phân hệ quản lý hoặc trang chức năng có liên quan đến lưu trữ dữ liệu (phiên nhân viên, chỉ tiêu thi đua, target giai đoạn, chốt số kinh doanh, voucher,...) **BẮT BUỘC PHẢI CÓ THÀNH PHẦN BÁO CÁO Ở ĐẦU TRANG** (`CloudDataSyncStatusBanner`):
    1. **Nguồn dữ liệu hiện tại**: Supabase Cloud hay LocalStorage cache.
    2. **Trạng thái đồng bộ**: Đã đồng bộ thời gian thực hay còn bản ghi máy khách chưa đồng bộ.
    3. **Trạng thái sẵn sàng kết nối Cloud**: Bảng cơ sở dữ liệu Supabase đã tồn tại hay chưa (nếu chưa, hiển thị cảnh báo; nút xem/sao chép mã SQL DDL chỉ hiển thị cho tài khoản Quản trị viên ADMIN theo Quy chuẩn 12).
  - Thành phần này luôn gắn thuộc tính `data-html2canvas-ignore="true"` và `data-export-ignore="true"` để không bao giờ bị dính vào hình ảnh báo cáo khi người dùng xuất ảnh báo cáo.

## 9. QUY CHUẨN XUẤT FILE EXCEL TOÀN HỆ THỐNG (MANDATORY EXCEL EXPORT PERMISSION RULE)
- **MẶC ĐỊNH KHÓA VÀ ẨN NÚT XUẤT EXCEL (LOCKED & HIDDEN BY DEFAULT)**:
  - Trên toàn bộ hệ thống SalesHub, chức năng xuất file Excel (`onExportExcel`) KHÔNG được phép hiển thị tự do cho tất cả người dùng.
  - Mặc định trên mọi trang và mọi tài khoản: nút/công cụ Xuất Excel là **KHÓA VÀ ẨN HOÀN TOÀN** (`canExportExcel = false`).
  - Nút xuất file Excel CHỈ ĐƯỢC HIỂN THỊ khi thỏa mãn đồng thời:
    1. Trang đó được cấu hình kích hoạt tính năng xuất Excel (`allow_excel_export: true` trong cấu hình phân quyền trang).
    2. Tài khoản người dùng có vai trò (`role`) nằm trong danh sách được cấp phép xuất dữ liệu (`allowed_excel_roles`, hoặc mặc định vai trò Quản trị viên `ADMIN` khi trang được mở khóa).
  - Sử dụng hook chuẩn `useExcelExportPermission(pagePath)` để kiểm soát hiển thị nút Excel trên từng giao diện báo cáo/danh mục.

## 10. QUY CHUẨN BỐ CỤC BỘ LỌC BÁO CÁO & ĐẦU TRANG TINH GỌN 3 TẦNG (STANDARDIZED 3-TIER REPORT HEADER & FILTER CONVENTION)
- **CẤU TRÚC ĐẦU TRANG 3 TẦNG TINH GỌN ĐỒNG BỘ TOÀN BỘ BÁO CÁO**:
  - Mọi trang báo cáo kinh doanh (Báo Cáo Ngày Realtime, Báo Cáo Tháng Lũy Kế, Báo Cáo Doanh Thu Nhân Viên, Báo Cáo Cụm ST, Xếp Hạng Nhân Viên, Thi Đua, v.v.) bắt buộc tuân thủ thứ tự 3 tầng tinh gọn từ trên xuống dưới (chi tiết tại `.agents/rules/report_header_layout_rules.md`):
    1. **Tầng 1 - Dải trạng thái dữ liệu & Đồng bộ phiên tinh gọn (`UnifiedReportStatusBar`)**:
       - Hợp nhất trạng thái Cloud Sync và Chi tiết độ mới phiên vào 1 dải thanh siêu mỏng duy nhất (`py-1.5 px-3 rounded-xl`).
       - Màu sắc trung tính thanh lịch `bg-slate-100/80 border-slate-200/90 text-slate-700`, không dùng nền màu chói mắt.
       - Trạng thái phiên biểu thị bằng **Status Dot** (🟢 Mới nhất, 🟡 Chậm phiên, 🔴 Chưa có phiên) + Ngày chốt + Giờ và Người cập nhật.
       - Tích hợp trạng thái Cloud Sync (Cloud/Local), nút Đồng bộ, nút SQL modal cho Admin (dạng icon nhỏ) và nút Cập nhật số liệu LK/NV dạng pill.
       - Luôn gắn thuộc tính `data-html2canvas-ignore="true"` và `data-export-ignore="true"` bỏ qua khi xuất ảnh.
    2. **Tầng 2 - Tiêu đề báo cáo & Phân nhóm chế độ (`PageHeaderCard` / Sub-Tabs)**:
       - Tiêu đề H1 đanh thép, font UTM-Avo / Roboto font-black, kèm badge kỳ báo cáo tinh gọn.
       - Sub-tabs segmented switcher (nếu có các tab chế độ xem con) phẳng, gọn, tối ưu vùng bấm trên mobile.
       - Tuyệt đối loại bỏ các đoạn văn bản mô tả dài dòng làm tăng chiều cao vô ích.
    3. **Tầng 3 - Thanh bộ lọc chuẩn Smartphone (2 dòng)**:
       - **Dòng 1**: Bộ lọc xem theo **ST / Cụm** (Store / Cluster) **BẮT BUỘC ĐẶT Ở VỊ TRÍ LỰA CHỌN ĐẦU TIÊN VÀ NẰM RIÊNG LẺ TRÊN 1 DÒNG ĐỘC LẬP**, có thể kết hợp cùng các nút thao tác trực tiếp theo ST (Nạp số liệu, Sửa số liệu, Điểm danh ca, Cấu hình Target).
       - **Dòng 2**: Các tiêu chí bộ lọc khác (Kỳ tháng, Ngày chốt, Lịch tuần Thứ Hai, Chế độ xem, Phạm vi xuất) kết hợp cụm nút hành động xuất báo cáo (`ReportActionButtons`).
  - **Mục đích**: Giảm hơn 50% chiều cao đầu trang trên smartphone, triệt tiêu xung đột màu sắc, giúp Quản lý và Nhân viên mở trang là thấy ngay số liệu trọng tâm mà không cần cuộn trang.
  - **Mục đích**: Người dùng (Quản lý khu vực, Quản lý ST, Nhân viên) luôn chủ động xác định đúng phạm vi đơn vị (ST/cụm) mình đang phụ trách trước tiên, trực quan, không bị lẫn với các tiêu chí thời gian hay tùy chọn phức tạp.

## 11. QUY CHUẨN HIỂN THỊ CỘT NHÂN VIÊN TRONG BẢNG DỮ LIỆU (EMPLOYEE COLUMN STANDARD)
- **GỘP CHUNG MÃ NV VÀ TÊN NHÂN VIÊN TRÊN CÙNG MỘT CỘT (SINGLE COMBINED COLUMN)**:
  - Tất cả các bảng báo cáo và danh mục có thông tin nhân viên (Báo cáo hiệu quả nhân viên, Xếp hạng doanh thu lũy kế, Bảng chỉ tiêu thi đua, Phân bổ target,...) **BẮT BUỘC ÁP DỤNG ĐỒNG BỘ CẤU TRÚC 1 CỘT DUY NHẤT MANG TÊN "NHÂN VIÊN"**.
  - Tuyệt đối không tách rời thành 2 cột riêng biệt "Mã NV" và "Họ và Tên" gây lãng phí không gian chiều ngang trên thiết bị di động (smartphone).
- **QUY TẮC HIỂN THỊ TÊN RÚT GỌN (SHORTENED EMPLOYEE NAME)**:
  - Trên bảng dữ liệu, tên nhân viên hiển thị bằng **Tên rút gọn** chuẩn (`getShortenedEmployeeName(fullName)`):
    + Lấy 2 từ cuối cùng của tên nhân viên (ví dụ: *"Nguyễn Phương Nam"* -> **"Phương Nam"**, *"Lê Quang Vinh"* -> **"Quang Vinh"**).
    + Ngoại lệ chữ đệm: Nếu từ kế cuối là *"Thị"* (không phân biệt hoa thường), chỉ hiển thị từ cuối cùng (ví dụ: *"Nguyễn Thị Loan"* -> **"Loan"**; *"Trần Thị Kim Cúc"* -> **"Kim Cúc"**).
  - Thuộc tính `title` của phần tử tên luôn hiển thị đầy đủ mã và họ tên chuẩn hóa: `title={`Mã NV: ${employeeId} - ${cleanEmployeeName(fullName)}`}` để người dùng rê chuột xem trọn vẹn khi cần.
- **TỰ ĐỘNG ĐỒNG BỘ CHIỀU RỘNG BADGE MÃ NHÂN VIÊN (UNIFORM BADGE WIDTH)**:
  - Badge mã nhân viên sử dụng `font-mono font-bold text-xs px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0`.
  - Chiều rộng của badge mã NV phải được tính toán tự động dựa trên độ dài mã lớn nhất trong bảng dữ liệu:
    ```ts
    const maxIdLength = useMemo(() => {
        if (!rows || rows.length === 0) return 6;
        return Math.max(6, ...rows.map(r => String(r.employee_id || r.employeeId || '').trim().length));
    }, [rows]);
    ```
    và gắn thuộc tính `style={{ minWidth: `${maxIdLength + 2.2}ch`, width: `${maxIdLength + 2.2}ch` }}`.
  - **Mục đích**: Đảm bảo tất cả các badge mã nhân viên có kích thước hoàn toàn bằng nhau, giúp toàn bộ phần tên nhân viên phía sau được căn thẳng tắp một hàng dọc từ trên xuống dưới, tạo giao diện chuyên nghiệp, sắc nét và ngay ngắn.

## 12. QUY CHUẨN NÚT VÀ MODAL MÃ LỆNH SQL SUPABASE CHỈ KHẢ DỤNG VỚI ADMIN (ADMIN-ONLY SQL ACCESS RULE)
- **CHỈ HIỂN THỊ NÚT MÃ SQL CHO TÀI KHOẢN ADMIN (ADMIN ONLY)**:
  - Mọi nút bấm, biểu tượng (icon `<Code />`, `<Database />`), hoặc liên kết mở Modal xem/sao chép mã lệnh SQL Supabase (`showSqlModal`, mã DDL `CREATE TABLE`, lệnh kích hoạt Cloud...) trên toàn bộ hệ thống (trên thanh công cụ, trong banner cảnh báo trạng thái lưu trữ, hoặc trong các modal cấu hình) **BẮT BUỘC CHỈ KHẢ DỤNG VÀ CHỈ HIỂN THỊ VỚI TÀI KHOẢN ADMIN** (`isAdmin` hoặc vai trò `ADMIN`).
  - Các tài khoản người dùng khác (Quản lý khu vực, Quản lý ST, Trưởng ca, Nhân viên) tuyệt đối không nhìn thấy các nút mã SQL này, tránh làm lộ cấu trúc cơ sở dữ liệu và tránh gây nhầm lẫn/hoang mang trong vận hành hàng ngày.
  - Điều kiện hiển thị và điều kiện render Modal phải luôn kiểm tra kèm `isAdmin` (ví dụ: `{isAdmin && (<button onClick={() => setShowSqlModal(true)}>...</button>)}` và `{showSqlModal && isAdmin && (<Modal ... />)}`).

## 13. QUY CHUẨN FONT CHỮ TOÀN HỆ THỐNG (SYSTEM FONT CONVENTIONS)
- **FONT ROBOTO LÀ FONT TIÊU CHUẨN TOÀN HỆ THỐNG (SYSTEM-WIDE ROBOTO STANDARD)**:
  - Toàn bộ giao diện hệ thống SalesHub (thanh điều hướng Sidebar, Header, Modal, Form nhập liệu, Thẻ thông tin KPI, Bộ lọc, Nút bấm và các trang tính năng) **MẶC ĐỊNH SỬ DỤNG FONT ROBOTO** (`font-family: 'Roboto', sans-serif`).
  - Font Roboto được tải từ Google Fonts (các trọng số `300, 400, 500, 700, 900`) qua `index.html`, `src/index.css` và cấu hình Tailwind `fontFamily.sans`, `fontFamily.roboto`.
- **NGOẠI LỆ ĐẶC BIỆT DÀNH CHO BẢNG BÁO CÁO & XUẤT ẢNH: FONT UTM-AVO (UTM-AVO EXCEPTION FOR REPORTS)**:
  - Các module, bảng dữ liệu kết quả kinh doanh và vùng xuất ảnh đã được cấu hình font **UTM-Avo** (`.report-table`, `[data-report-table="true"]`, `.font-avo`) **TUYỆT ĐỐI GIỮ NGUYÊN FONT UTM-AVO**.
  - Font UTM-Avo mang tính nhận diện thương hiệu đặc thù cho các báo cáo xuất gửi Messaging App, đảm bảo số liệu kinh doanh hiển thị rõ nét, cân đối và tương thích tuyệt đối khi render canvas/hình ảnh.
- **NGOẠI LỆ ĐẶC BIỆT DÀNH CHO BIÊN BẢN IN ẤN: FONT TIMES NEW ROMAN (TIMES NEW ROMAN FOR PRINT RECORDS)**:
  - Toàn bộ nội dung của các biên bản in ấn hành chính / pháp lý ST (Biên bản sự cố nhận hàng, Biên bản hủy hàng,...) **ĐỒNG NHẤT 100% SỬ DỤNG FONT TIMES NEW ROMAN** (`font-family: 'Times New Roman', Times, serif !important`).
  - Áp dụng xuyên suốt từ tiêu đề, nội dung điều khoản, bảng kê hàng hóa, ô nhập liệu đến khung chữ ký các bên để đảm bảo tính chuẩn mực văn bản pháp lý.

## 14. QUY CHUẨN DANH XƯNG & TỪ NGỮ HỆ THỐNG (SYSTEM TERMINOLOGY & NAMING CONVENTIONS)
- **THAY THẾ TOÀN BỘ TỪ "SIÊU THỊ" BẰNG "ST" (STORE ABBREVIATION STANDARD)**:
  - Trên toàn bộ giao diện hệ thống SalesHub (tiêu đề trang, thẻ KPI, thanh bộ lọc, modal, bảng biểu, thông báo toast, placeholder, tooltip, nút bấm, tài liệu, báo cáo xuất ảnh):
    + Tuyệt đối **KHÔNG SỬ DỤNG** từ *"siêu thị"*, *"Siêu thị"*, *"Siêu Thị"*, *"SIÊU THỊ"*.
    + **BẮT BUỘC THAY THẾ TOÀN BỘ BẰNG "ST"** (ví dụ: *"Cụm ST"*, *"Mã ST"*, *"Tên ST"*, *"Chọn ST"*, *"Phân quyền ST"*, *"QLST"*, *"Toàn Cụm ST"*, *"Thi Đua Từng ST"*).
  - **Mục đích**: Tối ưu tối đa không gian hiển thị trên màn hình dọc Smartphone (Mobile-First UI), giúp các tiêu đề, thẻ badge và cột số liệu luôn khít khao, không bị tràn dòng hay chiếm diện tích chiều ngang vô nghĩa.
- **TUYỆT ĐỐI KHÔNG SỬ DỤNG TÊN CÁC THƯƠNG HIỆU / CHUỖI CỤ THỂ (BRAND-NEUTRAL RULE)**:
  - Tuyệt đối **KHÔNG SỬ DỤNG** các từ ngữ, tên gọi chỉ đích danh các thương hiệu / chuỗi cửa hàng thương mại:
    + *"Thế giới di động"*, *"Thế Giới Di Động"*, *"Điện máy xanh"*, *"Điện Máy Xanh"*, *"Topzone"*, *"TopZone"*, *"TGDD"*, *"DMX"*, *"BHX"*, *"An Khang"*, *"AVAKids"*, v.v. trong tất cả các văn bản giao diện, thông báo, nhãn danh mục, hướng dẫn hoặc ghi chú của hệ thống.
  - **Thay thế bằng các định danh trung lập mang tính quy chuẩn**: *"Hệ thống"*, *"Cụm"*, *"ST"*, *"Đơn vị"*, *"Dashboard BI"*, *"Báo cáo kinh doanh"*.
- **KHÔNG SÁNG CHẾ THUẬT NGỮ "QUẦY ST" & ĐỒNG NHẤT CÁCH GỌI TẠI ST**:
  - Dự án **không định nghĩa** khái niệm `"quầy ST"`. Tuyệt đối không tự ý sáng chế hoặc sử dụng `"quầy ST"`, cũng như tránh dùng *"tại quầy"*, *"đứng quầy"*, *"quầy kệ"* khi mô tả ngữ cảnh vận hành chung trong tài liệu hay văn bản giao diện; thay đồng nhất bằng **"tại ST"**, **"tác nghiệp tại ST"**, **"vận hành ST"**.



