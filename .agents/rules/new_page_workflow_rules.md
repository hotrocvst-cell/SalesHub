# QUY CHUẨN TRIỂN KHAI TRANG MỚI & PHÂN QUYỀN (NEW PAGE WORKFLOW & PERMISSION RULES)

## 1. QUY TRÌNH TIẾP NHẬN YÊU CẦU & PHÊ DUYỆT KẾ HOẠCH (PLANNING FIRST)
- **TUYỆT ĐỐI KHÔNG TỰ Ý BẮT ĐẦU CODE NGAY**:
  - Khi nhận yêu cầu từ Boss về việc tạo bất kỳ một trang, module hoặc tính năng lớn mới nào, Agent **KHÔNG ĐƯỢC** bắt tay vào viết code ngay lập tức.
- **BẮT BUỘC TRÌNH BÀY KẾ HOẠCH TỔNG QUAN**:
  Agent phải phản hồi bằng một bản kế hoạch tổng quan tinh gọn gồm các đầu mục lớn:
  1. **Mục tiêu & Nghiệp vụ cốt lõi**: Xác định trang giải quyết bài toán gì, ai sử dụng, luồng thao tác chính.
  2. **Bố cục Giao diện (Mobile-First UI Layout)**:
     - Header & Bộ lọc (ưu tiên ST/Cụm ở dòng đầu theo Quy chuẩn 10).
     - Thẻ KPI tổng quan theo chiều dọc.
     - Bảng biểu chi tiết (gộp cột Nhân viên chuẩn hóa, font số sắc nét).
  3. **Mô hình Dữ liệu & Lưu trữ Supabase (100% Cloud-First)**:
     - Định nghĩa bảng PostgreSQL (DDL, RLS policies, index).
     - Banner trạng thái đồng bộ Cloud (`CloudDataSyncStatusBanner`).
     - Modal/nút SQL chỉ dành cho ADMIN (Quy chuẩn 12).
  4. **Kế hoạch đồng bộ 4 điểm chốt chặn**:
     - `src/App.tsx` (Route chính).
     - `src/core/lib/permissions.ts` (Registry & Default Permissions với quyền mặc định `ADMIN` & Trưởng ca cụm 290 TCD).
     - `src/shared/components/layout/SidebarNav.tsx` (Sidebar menu).
     - Route Audit (`auditRouteCoverage` đạt 100%).
- **CHỈ BẮT ĐẦU CODE KHI BOSS PHÊ DUYỆT**:
  Chỉ sau khi Boss phản hồi đồng ý hoặc điều chỉnh kế hoạch, Agent mới bắt đầu triển khai code.

---

## 2. NGUYÊN TẮC PHÂN QUYỀN MẶC ĐỊNH CHO TRANG MỚI (DEFAULT PILOT ACCESS: ADMIN & TRƯỞNG CA CỤM 290 TCD)
- **MẶC ĐỊNH MỞ CHO VAI TRÒ ADMIN VÀ TRƯỞNG CA CỤM 290 TRƯƠNG CÔNG ĐỊNH**:
  - Trong quá trình phát triển và thử nghiệm ban đầu (Internal Pilot/Sandbox), trang/tính năng mới **MẶC ĐỊNH MỞ CHO VAI TRÒ `ADMIN` VÀ ĐỒNG THỜI MỞ CHO USER TRƯỞNG CA (`TRUONG_CA`) CỦA CỤM 290 TRƯƠNG CÔNG ĐỊNH** (bao gồm TGD mã `111` và Topzone mã `10335`):
    ```ts
    allowed_roles: ['ADMIN', 'TRUONG_CA'],
    allowed_stores: CLUSTER_290_TCD_STORES
    ```
  - Cấu hình này sử dụng hằng số `CLUSTER_290_TCD_STORES` trong `src/core/config/constants.ts`.
  - Nhờ cơ chế kiểm soát của `PermissionContext`, tài khoản `ADMIN` luôn có toàn quyền truy cập từ bất kỳ ST nào; tài khoản `TRUONG_CA` chỉ được cấp quyền khi thuộc cụm 290 Trương Công Định (các ST khác hoặc vai trò khác sẽ bị khóa/ẩn menu).
- **MỤC ĐÍCH**:
  - Cho phép Admin và Trưởng ca tại ST đầu tàu (cụm 290 Trương Công Định) trực tiếp trải nghiệm, đánh giá và kiểm thử nghiệp vụ thực tế trước khi nhân rộng.
  - Tránh ảnh hưởng hoặc gây nhầm lẫn cho người dùng cuối ở các ST khác khi tính năng còn đang hoàn thiện hoặc chưa có dữ liệu chính thức.
- **CẤP QUYỀN MỞ RỘNG**:
  - Khi tính năng đã vận hành ổn định, dữ liệu Supabase được kiểm chứng và có chỉ đạo cụ thể từ Boss, Agent mới tiến hành mở rộng danh sách `allowed_roles` (thêm `QUAN_LY`, `NHAN_VIEN`) và xóa bỏ ràng buộc `allowed_stores` (để mở cho toàn hệ thống).
