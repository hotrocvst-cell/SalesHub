# HƯỚNG DẪN SAO LƯU & KHÔI PHỤC TOÀN BỘ HỆ THỐNG SALESHUB

Tài liệu này dùng cho Quản trị viên (Admin) hoặc nhân sự kỹ thuật tiếp nhận bàn giao để sao lưu toàn diện **Mã nguồn + Cấu hình + Dữ liệu Supabase** và khôi phục nhanh sang tài khoản/nền tảng mới khi có sự cố (lỗi server, khóa tài khoản, chuyển hosting).

---

## 1. Kiến trúc Sao lưu 3 Lớp Độc lập (Free-First)

1. **Lớp 1 — Cơ sở dữ liệu Supabase (Database + Cấu hình hệ thống)**:
   - Thực hiện trực tiếp trên trang **`/sao-luu-he-thong`** của SalesHub.
   - Đóng gói toàn bộ **40 bảng dữ liệu** thành file `.json` (kèm ngày giờ, số lượng bản ghi) để tải về máy hoặc đẩy lên **Google Drive** (thủ công hoặc tự động qua Google Apps Script Webhook miễn phí 100%).
2. **Lớp 2 — Mã nguồn Giao diện & Nghiệp vụ (`src/`, `public/`, `package.json`, ...)**:
   - Đóng gói bằng script local có sẵn trong dự án: `scripts/backup-project.ps1` (hoặc chạy `npm run backup:source` nếu đã khai báo).
   - Tự động loại trừ `node_modules/`, `dist/`, `.git/` để file nén `.zip` chỉ nặng khoảng **1–3 MB**, sẵn sàng tải lên cùng thư mục Google Drive với bản backup Database.
   - Khuyến nghị tạo thêm 1 kho Git dự phòng (GitLab / Bitbucket Private) làm mirror thứ hai ngoài GitHub chính.
3. **Lớp 3 — Biến môi trường & Khóa bí mật (`.env` / Secrets)**:
   - Lưu riêng trong trình quản lý mật khẩu (Bitwarden/1Password) hoặc file mã hóa có mật khẩu (tuyệt đối **không** đưa lên GitHub công khai):
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_ANON_KEY`
     - `VITE_GEMINI_API_KEY` (hoặc key OCR đang cấu hình)
     - Thông tin tài khoản Admin gốc, tên miền, tài khoản Cloudflare Pages / Vercel.

---

## 2. Danh sách 40 Bảng Dữ liệu Supabase được Sao lưu

| Nhóm dữ liệu | Các bảng trong gói Backup |
|---|---|
| **Cốt lõi Hệ thống & Nhân sự** | `stores`, `employees`, `user_profiles`, `user_approval_requests`, `account_expiration_configs`, `system_page_permissions`, `system_settings`, `system_theme_config`, `system_notifications` |
| **Doanh thu, Target & Thi đua** | `daily_business_records`, `realtime_store_sessions`, `daily_employee_revenue_sessions`, `daily_work_targets`, `employee_data_sessions`, `employee_targets`, `employee_campaign_targets`, `employee_period_targets`, `employee_campaign_offsets`, `employee_emulation_bonuses`, `campaign_dictionary`, `campaign_programs`, `campaign_watchlists`, `store_campaign_scores`, `store_operating_configs`, `system_performance_configs` |
| **Voucher, Loa KM & Tiện ích** | `store_vouchers`, `store_voucher_configs`, `store_voucher_campaign_statuses`, `promo_audio_library`, `sales_print_presets`, `sales_lucky_tool_configs`, `sales_lucky_tool_logs`, `game_scores`, `sample_data_groups` |
| **Hỗ trợ & Tri thức AI** | `support_tickets`, `support_ticket_comments`, `ai_chat_sessions`, `knowledge_documents`, `knowledge_chunks`, `knowledge_daily_stats`, `knowledge_faq_cache` |

---

## 3. Hướng dẫn Đóng gói Mã nguồn Local (Windows PowerShell)

Tại thư mục gốc dự án (`d:\HTML\SalesHub`), mở PowerShell và chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\backup-project.ps1
```

- Script sẽ tự động tạo file `SalesHub_Source_YYYYMMDD_HHmmss.zip` bên trong thư mục `backups/` (đã loại trừ `node_modules`, `dist`, `.git`, `.env`).
- Chép file `.zip` này lên thư mục **Google Drive Backup** cùng với file `.json` xuất từ `/sao-luu-he-thong`.

---

## 4. Hướng dẫn Tự động Sao lưu Database về Google Drive (Miễn phí 100%)

Không cần thẻ tín dụng Google Cloud, bạn có thể dùng **Google Apps Script Web App**:

1. Truy cập [script.google.com](https://script.google.com) bằng tài khoản Google lưu trữ backup → Bấm **New Project**.
2. Dán đoạn mã nhận file backup (có sẵn nút **Sao chép mã Apps Script** ngay trong Tab *Tự động hóa Google Drive* trên trang `/sao-luu-he-thong`).
3. Bấm **Deploy → New deployment → Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
4. Sao chép **Web App URL** dán vào ô cấu hình trên `/sao-luu-he-thong` → Bấm **Lưu & Kiểm tra kết nối**.
5. Từ đây, Admin có thể bấm **Đẩy lên Google Drive ngay** bất cứ lúc nào; file sẽ tự động lưu vào thư mục `SalesHub_Backups` trên Google Drive.

---

## 5. Quy trình Khôi phục sang Tài khoản / Nền tảng Mới (Từ số 0)

Khi gặp sự cố mất tài khoản Supabase hoặc Hosting cũ, thực hiện đúng 4 bước sau (~10 phút):

1. **Khởi tạo Supabase mới**:
   - Tạo project mới trên [supabase.com](https://supabase.com) → Lấy `Project URL` và `anon public key` (và `service_role key` nếu muốn bypass RLS khi nạp dữ liệu hàng loạt).
   - Chạy bộ SQL DDL khởi tạo các bảng & RLS trong **Supabase SQL Editor**.
2. **Triển khai lại Mã nguồn (Frontend)**:
   - Giải nén file `SalesHub_Source_YYYYMMDD_HHmmss.zip`.
   - Chạy `npm install`.
   - Cập nhật `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` mới vào file `.env` (hoặc cấu hình Environment Variables trên Cloudflare Pages / Vercel).
   - Build & Deploy (`npm run build`).
3. **Khôi phục toàn bộ Dữ liệu**:
   - Truy cập `/sao-luu-he-thong` (hoặc dùng Tab **Khôi phục sang Supabase mới** ngay trên bản hiện có trước khi chuyển).
   - Chọn file `SalesHub_Backup_YYYYMMDD_HHmmss.json` mới nhất từ Google Drive.
   - Hệ thống tự động nạp lại theo thứ tự chuẩn (Bảng danh mục/ST/Nhân sự trước → Bảng số liệu/Phiếu sau).
4. **Kiểm tra sau khôi phục**:
   - Đăng nhập lại bằng tài khoản Admin gốc.
   - Kiểm tra nhanh Trang chủ (`/`), Báo cáo tháng (`/bc-thang`) và Phân quyền (`/quan-tri-he-thong`).
