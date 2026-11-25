import { useEffect } from 'react';
import HeroGreetingStrip from './components/HeroGreetingStrip';
import HomeKpiHealthSection from './components/HomeKpiHealthSection';
import CalendarWidget from './components/CalendarWidget';
import QuickNavigationGrid from './components/QuickNavigationGrid';

export default function HomePage() {
    useEffect(() => {
        document.title = 'Trang Chủ | SalesHub';
    }, []);

    return (
        <div className="space-y-4 sm:space-y-5 pb-12 max-w-7xl mx-auto">
            {/* 1. Dải Chào Ca Trực & Đồng Hồ Thông Minh Tinh Gọn (Hero Strip) */}
            <HeroGreetingStrip />

            {/* 2. Thẻ KPI Sức Khỏe Cụm/ST (QL/TC) hoặc Phong Độ Cá Nhân (NV) */}
            <HomeKpiHealthSection />

            {/* 3. Bàn Việc Cần Làm & Lịch Ca Trực ST (2 cột trên PC, ưu tiên To-Do trên Mobile) */}
            <CalendarWidget />

            {/* 3. Trung Tâm Phân Hệ & Tiện Ích Toàn Hệ Thống (Phím Tác Nghiệp + Top 6 + 7 Nhóm Chuyên Mục) */}
            <QuickNavigationGrid />
        </div>
    );
}
