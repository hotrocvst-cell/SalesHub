import React from 'react';
import {
    CalendarDays,
    UserCheck,
    Trophy,
    History,
    ShieldCheck,
    Target,
    TrendingUp,
    Zap,
    Award,
    Store,
    Users,
    Building2,
    Database,
    Ticket,
    Tag,
    BarChart3,
    HeartPulse,
    Music,
    Banknote,
    Coins,
    Camera,
    Images,
    Hash,
    Calculator,
    MessageSquareText,
    Boxes,
    Sparkles,
    Radio,
    Printer,
    LayoutGrid,
    FileText,
    Briefcase,
    Flower2,
    FileCheck,
    Gamepad2,
    QrCode,
    Settings,
    BookOpenCheck,
    Shuffle,
    Crosshair,
    Medal,
    Bot,
    Layers
} from 'lucide-react';

export interface QuickCard {
    title: string;
    path: string;
    groupTitle: string;
    badge?: string;
    badgeColor?: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    gradient: string;
    iconBg: string;
    iconColor: string;
    borderColor?: string;
}

export const QUICK_NAV_CARDS: QuickCard[] = [
    // ==========================================
    // 1. BÁO CÁO KINH DOANH (BLUE THEME)
    // ==========================================
    {
        title: 'Báo Cáo Ngày (Realtime)',
        path: '/bc-ngay/tong-quan',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '⚡ Realtime',
        badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
        description: 'Doanh thu & sản lượng thời gian thực trong ngày, tiến độ theo khung giờ và target ngày',
        icon: Zap,
        gradient: 'from-blue-500/10 via-cyan-500/5 to-transparent hover:border-blue-300',
        iconBg: 'bg-blue-100 text-blue-700',
        iconColor: 'text-blue-600',
        borderColor: 'border-blue-200 hover:border-blue-400'
    },
    {
        title: 'Doanh Thu Nhân Viên Ngày',
        path: '/bc-ngay-nhan-vien',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '⚡ Mới',
        badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
        description: 'Bảng xếp hạng doanh số nhân viên trong ngày, Top 30% và cảnh báo tăng tốc bán hàng',
        icon: UserCheck,
        gradient: 'from-blue-500/10 via-indigo-500/5 to-transparent hover:border-blue-300',
        iconBg: 'bg-blue-100 text-blue-700',
        iconColor: 'text-blue-600',
        borderColor: 'border-blue-200 hover:border-blue-400'
    },
    {
        title: 'Báo Cáo Tháng (Lũy Kế)',
        path: '/bc-thang/tong-quan',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '🔥 3-in-1',
        badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        description: 'Tiến độ doanh thu lũy kế, dự kiến hoàn thành mục tiêu tháng, ngành hàng & sức khỏe cụm ST',
        icon: CalendarDays,
        gradient: 'from-indigo-500/10 via-blue-500/5 to-transparent hover:border-indigo-300',
        iconBg: 'bg-indigo-100 text-indigo-700',
        iconColor: 'text-indigo-600',
        borderColor: 'border-indigo-200 hover:border-indigo-400'
    },
    {
        title: 'Báo Cáo Cụm ST',
        path: '/bc-thang/tong-quan?tab=suc-khoe',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '💎 9 Cột',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        description: 'Sức khỏe cụm ST: Lũy kế DTQĐ, target chuẩn, target vượt trội và tỷ trọng trả góp',
        icon: Store,
        gradient: 'from-teal-500/10 via-emerald-500/5 to-transparent hover:border-teal-300',
        iconBg: 'bg-teal-100 text-teal-700',
        iconColor: 'text-teal-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },
    {
        title: 'Nhịp Doanh Thu',
        path: '/bc-thang/tong-quan?tab=nhip',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '📈 Biểu Đồ',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'Biểu đồ nhịp tăng trưởng doanh thu theo ngày và so sánh tiến độ các mốc thời gian',
        icon: TrendingUp,
        gradient: 'from-sky-500/10 via-blue-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'Xuất Báo Cáo ST (Hub)',
        path: '/trung-tam-xuat-anh-bao-cao',
        groupTitle: 'BÁO CÁO KINH DOANH',
        badge: '⚡ Hub 4K',
        badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
        description: 'Trung tâm tổng hợp và xuất toàn bộ ảnh báo cáo kinh doanh 4K/8K không watermark',
        icon: Layers,
        gradient: 'from-blue-600/10 via-indigo-500/5 to-transparent hover:border-blue-300',
        iconBg: 'bg-blue-100 text-blue-700',
        iconColor: 'text-blue-600',
        borderColor: 'border-blue-200 hover:border-blue-400'
    },

    // ==========================================
    // 2. SỨC KHỎE NHÂN VIÊN (ROSE THEME)
    // ==========================================
    {
        title: 'Tổng Hợp Xếp Hạng',
        path: '/tong-hop-xep-hang-nhan-vien',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '🏆 Mới',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        description: 'Bảng xếp hạng tổng hợp nhân sự toàn diện: doanh thu, thi đua, hiệu quả và tỷ trọng',
        icon: Medal,
        gradient: 'from-rose-500/10 via-pink-500/5 to-transparent hover:border-rose-300',
        iconBg: 'bg-rose-100 text-rose-700',
        iconColor: 'text-rose-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Xếp Hạng DT Lũy Kế',
        path: '/xep-hang-doanh-thu-luy-ke',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '⭐ Mới',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Xếp hạng doanh thu nhân viên lũy kế từ ngày A đến ngày B, số tổng lũy kế ST',
        icon: Trophy,
        gradient: 'from-amber-500/10 via-rose-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Xếp Hạng Quý NV',
        path: '/xep-hang-quy-nhan-vien',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '🏅 Mới',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Theo dõi thành tích và xếp hạng nhân viên theo từng quý trong năm',
        icon: Award,
        gradient: 'from-purple-500/10 via-rose-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Hiệu Quả Nhân Viên Lũy Kế',
        path: '/bao-cao-hieu-qua-nhan-vien',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '⭐ Thi Đua',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        description: 'Đánh giá năng suất, thi đua nhân viên, tỷ lệ trả chậm và xuất báo cáo ảnh dọc',
        icon: Trophy,
        gradient: 'from-rose-500/10 via-pink-500/5 to-transparent hover:border-rose-300',
        iconBg: 'bg-rose-100 text-rose-700',
        iconColor: 'text-rose-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Thi Đua Trọng Tâm',
        path: '/thi-dua-trong-tam',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '🎯 Mới',
        badgeColor: 'bg-red-100 text-red-800 border-red-200',
        description: 'Theo dõi chi tiết các chương trình thi đua trọng điểm và chiến dịch nước rút',
        icon: Crosshair,
        gradient: 'from-red-500/10 via-rose-500/5 to-transparent hover:border-red-300',
        iconBg: 'bg-red-100 text-red-700',
        iconColor: 'text-red-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Cấn Trừ Thi Đua',
        path: '/can-tru-thi-dua',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '✨ Mới',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        description: 'Công cụ tính toán và điều phối cấn trừ chỉ tiêu thi đua linh hoạt cho nhân sự',
        icon: Shuffle,
        gradient: 'from-rose-500/10 via-orange-500/5 to-transparent hover:border-rose-300',
        iconBg: 'bg-rose-100 text-rose-700',
        iconColor: 'text-rose-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Tiến Độ Thi Đua',
        path: '/tien-do-thi-dua',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '⚡ Mới',
        badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
        description: 'Tiến độ các chương trình thi đua, lọc theo nhân viên & cảnh báo nguy cơ hụt target',
        icon: Target,
        gradient: 'from-orange-500/10 via-rose-500/5 to-transparent hover:border-orange-300',
        iconBg: 'bg-orange-100 text-orange-700',
        iconColor: 'text-orange-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Tổng Hợp Thi Đua',
        path: '/tong-hop-thi-dua',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '🔥 Hot',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        description: 'Tổng hợp tiến độ hoàn thành các chương trình thi đua toàn hệ thống',
        icon: Award,
        gradient: 'from-rose-500/10 via-pink-500/5 to-transparent hover:border-rose-300',
        iconBg: 'bg-rose-100 text-rose-700',
        iconColor: 'text-rose-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Tra Cứu Thi Đua',
        path: '/tra-cuu-thi-dua',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '✨ Mới',
        badgeColor: 'bg-pink-100 text-pink-800 border-pink-200',
        description: 'Tra cứu thể lệ, định mức và công thức tính thưởng các gói thi đua hiện hành',
        icon: BookOpenCheck,
        gradient: 'from-pink-500/10 via-rose-500/5 to-transparent hover:border-pink-300',
        iconBg: 'bg-pink-100 text-pink-700',
        iconColor: 'text-pink-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },
    {
        title: 'Chi Tiết Nhân Viên',
        path: '/chi-tiet-nhan-vien',
        groupTitle: 'SỨC KHỎE NHÂN VIÊN',
        badge: '✨ Chi Tiết',
        badgeColor: 'bg-rose-100 text-rose-800 border-rose-200',
        description: 'Báo cáo chi tiết luỹ kế doanh thu, tiến độ thi đua & ngành hàng từng cá nhân',
        icon: UserCheck,
        gradient: 'from-rose-500/10 via-teal-500/5 to-transparent hover:border-rose-300',
        iconBg: 'bg-rose-100 text-rose-700',
        iconColor: 'text-rose-600',
        borderColor: 'border-rose-200 hover:border-rose-400'
    },

    // ==========================================
    // 3. DỮ LIỆU & PHIÊN LÀM VIỆC (EMERALD THEME)
    // ==========================================
    {
        title: 'Trạng Thái Dữ Liệu',
        path: '/trang-thai-du-lieu',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '🟢 Live',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        description: 'Tổng hợp tình trạng chốt phiên n-1 của dữ liệu doanh thu & thi đua toàn ST',
        icon: ShieldCheck,
        gradient: 'from-emerald-500/10 via-teal-500/5 to-transparent hover:border-emerald-300',
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconColor: 'text-emerald-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },
    {
        title: 'Cập Nhật Qua OCR (ST)',
        path: '/cap-nhat-ocr',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '✨ AI OCR',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        description: 'Trích xuất số liệu doanh thu & thi đua lũy kế ST từ ảnh chụp BI thông minh',
        icon: Camera,
        gradient: 'from-teal-500/10 via-emerald-500/5 to-transparent hover:border-teal-300',
        iconBg: 'bg-teal-100 text-teal-700',
        iconColor: 'text-teal-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },
    {
        title: 'Cập Nhật NV Qua OCR',
        path: '/cap-nhat-nhan-vien-ocr',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '✨ AI OCR',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        description: 'Trích xuất số liệu nhân viên từ ảnh chụp BI (DTQĐ, Trả góp, Thi đua, Giờ công)',
        icon: Camera,
        gradient: 'from-emerald-500/10 via-teal-500/5 to-transparent hover:border-emerald-300',
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconColor: 'text-emerald-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },
    {
        title: 'Phiên Dữ Liệu NV',
        path: '/quan-ly-phien-nhan-vien',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '📑 Phiên NV',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        description: 'Lịch sử và danh sách các phiên cập nhật dữ liệu nhân sự kinh doanh theo ngày',
        icon: History,
        gradient: 'from-emerald-500/10 via-cyan-500/5 to-transparent hover:border-emerald-300',
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconColor: 'text-emerald-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },
    {
        title: 'Quản Lý Bản Ghi ST',
        path: '/quan-ly-du-lieu',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '💾 Dữ Liệu',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        description: 'Tra cứu, lọc và dọn dẹp các bản ghi số liệu ST trên hệ thống',
        icon: Database,
        gradient: 'from-teal-500/10 via-blue-500/5 to-transparent hover:border-teal-300',
        iconBg: 'bg-teal-100 text-teal-700',
        iconColor: 'text-teal-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },
    {
        title: 'Hình Ảnh Mẫu OCR',
        path: '/du-lieu-mau',
        groupTitle: 'DỮ LIỆU & PHIÊN LÀM VIỆC',
        badge: '⚡ Mẫu BI',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        description: 'Kho mẫu ảnh báo cáo chuẩn BI phục vụ huấn luyện và kiểm thử OCR',
        icon: Images,
        gradient: 'from-emerald-500/10 via-slate-500/5 to-transparent hover:border-emerald-300',
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconColor: 'text-emerald-600',
        borderColor: 'border-emerald-200 hover:border-emerald-400'
    },

    // ==========================================
    // 4. TIỆN ÍCH BÁN HÀNG (AMBER THEME)
    // ==========================================
    {
        title: 'Trả Chậm & Bảo Hiểm',
        path: '/tra-cham-bao-hiem',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '⚡ Mới',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Công cụ tính toán giá bán trả góp/tiền mặt, tư vấn bảo hiểm rơi vỡ và mở rộng',
        icon: Calculator,
        gradient: 'from-amber-500/10 via-yellow-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Cấp Mã Voucher',
        path: '/cap-ma-voucher',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '🎁 Phát Mã',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Cấp phát mã giảm giá và voucher khuyến mãi tức thì cho khách hàng tại quầy',
        icon: Ticket,
        gradient: 'from-amber-500/10 via-orange-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Quản Lý Kho Voucher',
        path: '/quan-ly-voucher',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '🔑 Kho Mã',
        badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
        description: 'Kho quản lý danh mục mã coupon, số lượng tồn và lịch sử sử dụng voucher',
        icon: Tag,
        gradient: 'from-orange-500/10 via-amber-500/5 to-transparent hover:border-orange-300',
        iconBg: 'bg-orange-100 text-orange-700',
        iconColor: 'text-orange-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Sinh Mã Đơn Hàng',
        path: '/tao-ma-don-hang',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '⚡ Mới',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Tạo mã đơn hàng nhanh chuẩn hóa theo cú pháp tác nghiệp nội bộ',
        icon: Hash,
        gradient: 'from-amber-500/10 via-yellow-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Cân Tồn Kho',
        path: '/can-ton-kho',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '📦 Mới',
        badgeColor: 'bg-yellow-100 text-yellow-800 border-yellow-200',
        description: 'Công cụ cân đối hàng tồn kho giữa các ST, kiểm soát hàng thiếu thừa thông minh',
        icon: Boxes,
        gradient: 'from-yellow-500/10 via-amber-500/5 to-transparent hover:border-yellow-300',
        iconBg: 'bg-yellow-100 text-yellow-700',
        iconColor: 'text-yellow-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Quay Số & Bốc Thăm',
        path: '/tien-ich-quay-so',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '🎲 Mới',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Tiện ích quay số may mắn, minigame bốc thăm trúng thưởng cho khách hàng tại ST',
        icon: Sparkles,
        gradient: 'from-amber-500/10 via-rose-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Phát Loa & Ghi Hình KM',
        path: '/phat-loa-ghi-hinh-km',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '📹 Mới',
        badgeColor: 'bg-orange-100 text-orange-800 border-orange-200',
        description: 'Phát thanh thông điệp khuyến mãi tự động và hỗ trợ ghi hình truyền thông tại ST',
        icon: Radio,
        gradient: 'from-orange-500/10 via-red-500/5 to-transparent hover:border-orange-300',
        iconBg: 'bg-orange-100 text-orange-700',
        iconColor: 'text-orange-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Xmusic Playlist',
        path: '/xmusic-playlist',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '🎵 Nhạc ST',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Tự động hóa phát nhạc XMusicStation, tích hợp playlist sôi động tạo không khí mua sắm',
        icon: Music,
        gradient: 'from-amber-500/10 via-purple-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Hỗ Trợ & Góp Ý',
        path: '/ho-tro-gop-y',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '💬 Góp Ý',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Kênh tiếp nhận ý kiến đóng góp, báo lỗi và đề xuất cải tiến từ đội ngũ',
        icon: MessageSquareText,
        gradient: 'from-amber-500/10 via-teal-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },
    {
        title: 'Chương Trình PMH',
        path: '/chuong-trinh-pmh',
        groupTitle: 'TIỆN ÍCH BÁN HÀNG',
        badge: '📄 Mới',
        badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
        description: 'Chuyển đổi nội dung khuyến mãi/PMH từ file PDF hoặc Excel chiều ngang sang bản dọc chuẩn smartphone',
        icon: FileText,
        gradient: 'from-amber-500/10 via-yellow-500/5 to-transparent hover:border-amber-300',
        iconBg: 'bg-amber-100 text-amber-700',
        iconColor: 'text-amber-600',
        borderColor: 'border-amber-200 hover:border-amber-400'
    },

    // ==========================================
    // 5. IN ẤN (SKY THEME)
    // ==========================================
    {
        title: 'In Sticker',
        path: '/in-an/sticker',
        groupTitle: 'IN ẤN',
        badge: '🏷️ 9 Mẫu',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'Thiết kế & in nhãn dán sticker sản phẩm, bảng giá và tem phụ trưng bày',
        icon: Tag,
        gradient: 'from-sky-500/10 via-blue-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'In Pop-up',
        path: '/in-an/popup',
        groupTitle: 'IN ẤN',
        badge: '📐 4 Cụm',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'In ấn các tấm pop-up quảng cáo, chương trình khuyến mãi nổi bật tại kệ hàng',
        icon: LayoutGrid,
        gradient: 'from-sky-500/10 via-cyan-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'Phiếu Bán Hàng',
        path: '/in-an/phieu-ban-hang',
        groupTitle: 'IN ẤN',
        badge: '📝 5 Mẫu',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'In phiếu thông tin đơn hàng, phiếu giao nhận và chứng từ bán lẻ nhanh',
        icon: FileText,
        gradient: 'from-sky-500/10 via-indigo-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'Công Việc ST',
        path: '/in-an/cong-viec',
        groupTitle: 'IN ẤN',
        badge: '💼 3 Mẫu',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'In bảng phân công ca trực, lịch vệ sinh và checklist công việc ST',
        icon: Briefcase,
        gradient: 'from-sky-500/10 via-teal-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'In Trang Trí',
        path: '/in-an/trang-tri',
        groupTitle: 'IN ẤN',
        badge: '🎨 28 Mẫu',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'Bộ ấn phẩm trang trí theo mùa lễ hội, sự kiện và chiến dịch bán hàng lớn',
        icon: Flower2,
        gradient: 'from-sky-500/10 via-purple-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },
    {
        title: 'Biên Bản Các Loại',
        path: '/in-an/bien-ban',
        groupTitle: 'IN ẤN',
        badge: '📑 2 Mẫu',
        badgeColor: 'bg-sky-100 text-sky-800 border-sky-200',
        description: 'In biên bản bàn giao, kiểm kê, bàn giao ca theo chuẩn font Times New Roman',
        icon: FileCheck,
        gradient: 'from-sky-500/10 via-emerald-500/5 to-transparent hover:border-sky-300',
        iconBg: 'bg-sky-100 text-sky-700',
        iconColor: 'text-sky-600',
        borderColor: 'border-sky-200 hover:border-sky-400'
    },

    // ==========================================
    // 6. HỖ TRỢ CVST & KHÁC (TEAL/INDIGO THEME)
    // ==========================================
    {
        title: 'Kiểm Quỹ - Kiểm Tiền',
        path: '/kiem-quy',
        groupTitle: 'HỖ TRỢ CVST & KHÁC',
        badge: '💵 Mới',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        description: 'Đếm tiền ca trực, kiểm soát chênh lệch thừa thiếu, in bill nhiệt 80mm và lưu lịch sử quỹ',
        icon: Banknote,
        gradient: 'from-teal-500/10 via-emerald-500/5 to-transparent hover:border-teal-300',
        iconBg: 'bg-teal-100 text-teal-700',
        iconColor: 'text-teal-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },
    {
        title: 'Tạo QRcode Tự Động',
        path: '/tao-qrcode',
        groupTitle: 'HỖ TRỢ CVST & KHÁC',
        badge: '⚡ Tự Động',
        badgeColor: 'bg-teal-100 text-teal-800 border-teal-200',
        description: 'Tạo mã QR thanh toán ngân hàng, wifi ST hoặc liên kết nhanh với độ phân giải cao',
        icon: QrCode,
        gradient: 'from-teal-500/10 via-cyan-500/5 to-transparent hover:border-teal-300',
        iconBg: 'bg-teal-100 text-teal-700',
        iconColor: 'text-teal-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },
    {
        title: 'Lịch Làm Việc ST',
        path: '/lich-lam-viec',
        groupTitle: 'HỖ TRỢ CVST & KHÁC',
        badge: '📅 Mới',
        badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        description: 'Xem lịch làm việc 6 ca/ngày, theo dõi nhân sự ca hiện tại và cấu hình hành chính Kho/Thu ngân',
        icon: CalendarDays,
        gradient: 'from-emerald-500/10 via-teal-500/5 to-transparent hover:border-emerald-300',
        iconBg: 'bg-emerald-100 text-emerald-700',
        iconColor: 'text-emerald-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },
    {
        title: 'Trợ Lý AI',
        path: '/tro-ly-ai',
        groupTitle: 'HỖ TRỢ CVST & KHÁC',
        badge: '🤖 AI',
        badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-200',
        description: 'Trợ lý ảo thông minh giải đáp quy trình, chính sách bán hàng và gợi ý xử lý tình huống',
        icon: Bot,
        gradient: 'from-indigo-500/10 via-purple-500/5 to-transparent hover:border-indigo-300',
        iconBg: 'bg-indigo-100 text-indigo-700',
        iconColor: 'text-indigo-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },
    {
        title: 'Đấu Trường Giải Trí',
        path: '/dau-truong-giai-tri',
        groupTitle: 'HỖ TRỢ CVST & KHÁC',
        badge: '🎮 Hot',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Mini game giải trí, thư giãn sau giờ làm việc căng thẳng và gắn kết tinh thần đồng đội',
        icon: Gamepad2,
        gradient: 'from-purple-500/10 via-pink-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-teal-200 hover:border-teal-400'
    },

    // ==========================================
    // 7. HỆ THỐNG & CẤU HÌNH (PURPLE THEME)
    // ==========================================
    {
        title: 'Cấu Hình ST & NV',
        path: '/cau-hinh-sieu-thi-nhan-vien',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '👑 Boss',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Khai báo danh mục ST, nhân sự và phân ca làm việc của đội ngũ bán hàng',
        icon: Store,
        gradient: 'from-purple-500/10 via-indigo-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Cấu Hình Thi Đua',
        path: '/cau-hinh-thi-dua',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '⚙️ Thi Đua',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Thiết lập danh mục chương trình thi đua, hệ số tính điểm và công thức thưởng',
        icon: BookOpenCheck,
        gradient: 'from-purple-500/10 via-pink-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Mục Tiêu & Sức Khỏe NV',
        path: '/muc-tieu-nhan-vien',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '🎯 KPI',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Quản lý chỉ tiêu khoán, theo dõi ma trận thi đua và độ phủ ngành hàng nhân sự',
        icon: Target,
        gradient: 'from-purple-500/10 via-blue-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Quản Lý Tài Khoản',
        path: '/quan-ly-tai-khoan',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '🛡️ Admin',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Quản trị danh sách người dùng, đặt lại mật khẩu và duyệt đăng ký tài khoản',
        icon: Users,
        gradient: 'from-purple-500/10 via-slate-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Phân Quyền ST',
        path: '/phan-quyen-sieu-thi',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '🏢 Mới',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Cấu hình danh sách ST được phép xem của Quản lý / Trưởng ca phụ trách đa shop',
        icon: Building2,
        gradient: 'from-purple-500/10 via-red-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Tài Khoản Trải Nghiệm',
        path: '/quan-tri-he-thong/tai-khoan-trai-nghiem',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '✨ Demo',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Quản lý các tài khoản trải nghiệm quảng bá cho khách & cấu hình hạn dùng theo ngày',
        icon: UserCheck,
        gradient: 'from-purple-500/10 via-amber-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    },
    {
        title: 'Quản Trị Hệ Thống',
        path: '/quan-tri-he-thong',
        groupTitle: 'HỆ THỐNG & CẤU HÌNH',
        badge: '⚙️ Cấu Hình',
        badgeColor: 'bg-purple-100 text-purple-800 border-purple-200',
        description: 'Kiểm soát tính toàn vẹn 4 điểm chốt chặn, phân quyền truy cập và nhật ký hệ thống',
        icon: ShieldCheck,
        gradient: 'from-purple-500/10 via-rose-500/5 to-transparent hover:border-purple-300',
        iconBg: 'bg-purple-100 text-purple-700',
        iconColor: 'text-purple-600',
        borderColor: 'border-purple-200 hover:border-purple-400'
    }
];

export const GROUP_CONFIGS: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; colorClass: string; bgClass: string; activeTabClass: string; borderClass: string }> = {
    'BÁO CÁO KINH DOANH': {
        label: 'Báo Cáo Kinh Doanh',
        icon: BarChart3,
        colorClass: 'text-blue-700',
        bgClass: 'bg-blue-50 text-blue-700 border-blue-200',
        activeTabClass: 'bg-blue-600 text-white shadow-blue-200',
        borderClass: 'border-blue-200 hover:border-blue-400'
    },
    'SỨC KHỎE NHÂN VIÊN': {
        label: 'Sức Khỏe Nhân Sự & Thi Đua',
        icon: HeartPulse,
        colorClass: 'text-rose-700',
        bgClass: 'bg-rose-50 text-rose-700 border-rose-200',
        activeTabClass: 'bg-rose-600 text-white shadow-rose-200',
        borderClass: 'border-rose-200 hover:border-rose-400'
    },
    'DỮ LIỆU & PHIÊN LÀM VIỆC': {
        label: 'Dữ Liệu & Phiên Làm Việc',
        icon: Database,
        colorClass: 'text-emerald-700',
        bgClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        activeTabClass: 'bg-emerald-600 text-white shadow-emerald-200',
        borderClass: 'border-emerald-200 hover:border-emerald-400'
    },
    'TIỆN ÍCH BÁN HÀNG': {
        label: 'Tiện Ích Bán Hàng',
        icon: Ticket,
        colorClass: 'text-amber-700',
        bgClass: 'bg-amber-50 text-amber-700 border-amber-200',
        activeTabClass: 'bg-amber-600 text-white shadow-amber-200',
        borderClass: 'border-amber-200 hover:border-amber-400'
    },
    'IN ẤN': {
        label: 'In Ấn Chuyên Dụng',
        icon: Printer,
        colorClass: 'text-sky-700',
        bgClass: 'bg-sky-50 text-sky-700 border-sky-200',
        activeTabClass: 'bg-sky-600 text-white shadow-sky-200',
        borderClass: 'border-sky-200 hover:border-sky-400'
    },
    'HỖ TRỢ CVST & KHÁC': {
        label: 'Hỗ Trợ CVST & Khác',
        icon: Coins,
        colorClass: 'text-teal-700',
        bgClass: 'bg-teal-50 text-teal-700 border-teal-200',
        activeTabClass: 'bg-teal-600 text-white shadow-teal-200',
        borderClass: 'border-teal-200 hover:border-teal-400'
    },
    'HỆ THỐNG & CẤU HÌNH': {
        label: 'Hệ Thống & Cấu Hình',
        icon: Settings,
        colorClass: 'text-purple-700',
        bgClass: 'bg-purple-50 text-purple-700 border-purple-200',
        activeTabClass: 'bg-purple-600 text-white shadow-purple-200',
        borderClass: 'border-purple-200 hover:border-purple-400'
    }
};
