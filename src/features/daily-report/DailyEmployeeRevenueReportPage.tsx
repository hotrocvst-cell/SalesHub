import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import html2canvas from 'html2canvas';
import {
    formatValue,
    formatDate,
    getTodayDateString,
    getYesterdayDateString,
    isStoreMatch,
    getShortStoreName,
    formatStoreDisplayName,
    cleanEmployeeName,
    getShortenedEmployeeName,
    buildReportImageFileName
} from '../../core/lib/formatters';
import {
    fetchStores,
    fetchEmployees,
    type StoreItem,
    type EmployeeItem
} from '../../core/lib/storage';
import {
    parseEmployeeRevenueText,
    detectStoreFromRawText,
    type ParsedEmployeeRevenue
} from '../employee-cumulative/utils/employeeParsers';
import {
    processDailyEmployeeRevenueData,
    generateDailyZaloText
} from './utils/dailyEmployeeRevenueUtils';
import {
    Zap,
    Copy,
    Search,
    Store,
    Calendar,
    ArrowUpDown,
    CheckCircle2,
    AlertCircle,
    AlertTriangle,
    CreditCard,
    TrendingUp,
    Trophy,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    Trash2,
    Users,
    UserCheck,
    Table as TableIcon,
    LayoutGrid,
    Lock,
    Camera,
    Database,
    RefreshCw,
    X,
    Check
} from 'lucide-react';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useUserStoreFilter } from '../../shared/hooks/useUserStoreFilter';
import ReportActionButtons, { type AssessmentTemplate } from '../../shared/components/report/ReportActionButtons';
import { calculate8KScale } from '../../shared/utils/exportImage';
import UnifiedReportStatusBar from '../../shared/components/report/UnifiedReportStatusBar';
import DailyEmployeeRevenueOcrModal from './components/DailyEmployeeRevenueOcrModal';
import {
    DAILY_EMPLOYEE_REVENUE_SESSIONS_SQL,
    fetchDailyEmployeeSession,
    type DailyEmployeeRevenueSessionRecord
} from './services/dailyEmployeeRevenueSessionService';

const DRAFT_STORE_KEY = 'saleshub_daily_emp_revenue_store_v1';
const DRAFT_DATE_KEY = 'saleshub_daily_emp_revenue_date_v1';

export default function DailyEmployeeRevenueReportPage() {
    const reportRef = useRef<HTMLDivElement>(null);
    const { currentUser } = useAuth();
    const isAdmin = currentUser?.role === 'ADMIN';

    // 1. DỮ LIỆU DANH BẠ HỆ THỐNG
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [employees, setEmployees] = useState<EmployeeItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>(() => {
        try {
            return localStorage.getItem(DRAFT_STORE_KEY) || 'all';
        } catch {
            return 'all';
        }
    });

    // Trạng thái Cloud & OCR
    const [customRecords, setCustomRecords] = useState<ParsedEmployeeRevenue[] | null>(null);
    const [cloudSession, setCloudSession] = useState<DailyEmployeeRevenueSessionRecord | null>(null);
    const [isLoadingCloud, setIsLoadingCloud] = useState<boolean>(false);
    const [isTableMissing, setIsTableMissing] = useState<boolean>(false);
    const [isOcrModalOpen, setIsOcrModalOpen] = useState<boolean>(false);
    const [showSqlModal, setShowSqlModal] = useState<boolean>(false);
    const [isCopiedSql, setIsCopiedSql] = useState<boolean>(false);

    // Phân quyền phạm vi ST theo vai trò người dùng (Nhân viên bị khóa shop, Quản lý đa shop, Admin toàn quyền)
    const { allowedStores, isLockedToSingleStore, canViewAllStores } = useUserStoreFilter(
        stores,
        selectedStore,
        setSelectedStore
    );

    // 2. DỮ LIỆU BÁO CÁO DÁN (Mặc định để trống)
    const [rawText, setRawText] = useState<string>('');

    // Báo cáo Realtime trong ngày: luôn mặc định theo ngày hôm nay
    const [reportDate, setReportDate] = useState<string>(() => getTodayDateString());

    // Tên ST nhận diện được từ văn bản dán
    const [detectedStoreName, setDetectedStoreName] = useState<string>('');

    // Danh sách nhân sự đi làm trong ca được chọn bổ sung thủ công (chưa có DT trong báo cáo dán)
    const [manualShiftEmpIds, setManualShiftEmpIds] = useState<Set<string>>(new Set());

    // Trạng thái giao diện
    const [isInputExpanded, setIsInputExpanded] = useState<boolean>(false);
    const [isRosterModalOpen, setIsRosterModalOpen] = useState<boolean>(false);
    const [reminderViewMode, setReminderViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');

    const [searchQuery, setSearchQuery] = useState<string>('');
    const [sortField, setSortField] = useState<'rank' | 'qd' | 'installment' | 'qty' | 'name' | 'return_qd'>('qd');
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
    const [filterCategory, setFilterCategory] = useState<'ALL' | 'ACTIVE_ONLY' | 'TOP_30' | 'BELOW_AVG' | 'ZERO_OR_NEG' | 'ZERO_INSTALLMENT'>('ALL');

    // Tùy chọn xuất ảnh: 'ALL' (Bảng kèm tóm tắt) | 'TABLE_ONLY' (Chỉ bảng) | 'SUMMARY_ONLY' (Chỉ tóm tắt)
    const [exportScope, setExportScope] = useState<'ALL' | 'TABLE_ONLY' | 'SUMMARY_ONLY'>('ALL');
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string>('');
    const toastTimerRef = useRef<number | null>(null);
    const sqlCloseBtnRef = useRef<HTMLButtonElement | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        if (toastTimerRef.current) {
            window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3500);
    };

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) {
                window.clearTimeout(toastTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!showSqlModal) return;
        sqlCloseBtnRef.current?.focus();
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowSqlModal(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showSqlModal]);

    // Tải danh bạ ST và Nhân viên từ Supabase
    useEffect(() => {
        Promise.all([fetchStores(), fetchEmployees()]).then(([storesRes, empsRes]) => {
            if (storesRes.success && storesRes.data) setStores(storesRes.data);
            if (empsRes.success && empsRes.data) setEmployees(empsRes.data);
        });
    }, []);

    // Bản đồ nhân viên -> ST
    const empStoreMap = useMemo(() => {
        const map: Record<string, string> = {};
        employees.forEach(e => {
            if (e.employee_id) {
                map[e.employee_id.trim()] = e.store_name || '';
            }
        });
        return map;
    }, [employees]);

    // Phân tích cú pháp văn bản dán hoặc dùng dữ liệu từ OCR/Cloud (không còn DT Thực)
    const parsedRawList = useMemo<ParsedEmployeeRevenue[]>(() => {
        if (customRecords && customRecords.length > 0) {
            return customRecords.map(r => ({ ...r, revenue_actual: 0 }));
        }
        if (!rawText.trim()) return [];
        return parseEmployeeRevenueText(rawText).map(r => ({ ...r, revenue_actual: 0 }));
    }, [customRecords, rawText]);

    const prevStoreRef = useRef<string>('');

    // Tự động xóa dữ liệu nháp cũ khi chuyển sang ST khác
    useEffect(() => {
        if (!selectedStore) return;
        if (prevStoreRef.current && prevStoreRef.current !== selectedStore) {
            setRawText('');
            setCustomRecords(null);
            setCloudSession(null);
            setDetectedStoreName('');
            setManualShiftEmpIds(new Set());
            setSearchQuery('');
            setFilterCategory('ALL');
        }
        prevStoreRef.current = selectedStore;
    }, [selectedStore]);

    // Tự động tải phiên dữ liệu nhân viên từ Supabase Cloud khi thay đổi ST hoặc ngày
    const loadCloudSession = useCallback(async () => {
        if (!selectedStore) {
            setCloudSession(null);
            return;
        }
        setIsLoadingCloud(true);
        const res = await fetchDailyEmployeeSession(selectedStore, reportDate);
        setIsLoadingCloud(false);
        if (res.isTableMissing) {
            setIsTableMissing(true);
        } else {
            setIsTableMissing(false);
        }
        if (res.success && res.data) {
            setCloudSession(res.data);
            // Nếu chưa dán dữ liệu thủ công, nạp bản ghi từ Cloud
            if (!rawText.trim()) {
                setCustomRecords(res.data.records);
            }
        } else {
            setCloudSession(null);
            // Nếu không có trên cloud và cũng không dán thủ công
            if (!rawText.trim()) {
                setCustomRecords(null);
            }
        }
    }, [selectedStore, reportDate, rawText]);

    useEffect(() => {
        loadCloudSession();
    }, [loadCloudSession]);

    // Tự động nhận diện ST từ văn bản dán và khớp với dropdown
    useEffect(() => {
        if (rawText.trim()) {
            const detected = detectStoreFromRawText(rawText);
            if (detected) {
                setDetectedStoreName(detected);
                // Khớp thử với danh sách ST được phép truy cập
                const matched = allowedStores.find(s => isStoreMatch(s.name, detected, stores));
                if (matched && selectedStore === 'all' && canViewAllStores) {
                    setSelectedStore(matched.name);
                }
            }
        }
    }, [rawText, stores, allowedStores, selectedStore, canViewAllStores]);

    // Lưu nháp bộ lọc vào localStorage (không lưu dữ liệu dán để mặc định luôn sạch sẽ)
    useEffect(() => {
        try {
            localStorage.setItem(DRAFT_STORE_KEY, selectedStore);
            localStorage.setItem(DRAFT_DATE_KEY, reportDate);
        } catch (e) {
            console.warn('Lỗi lưu nháp:', e);
        }
    }, [selectedStore, reportDate]);

    // Kiểm tra nhân sự có đang làm việc (loại bỏ nhân sự đã cập nhật nghỉ việc)
    const isEmployeeActive = (e: EmployeeItem) => {
        if (e.is_active === false) return false;
        const status = (e.status || '').toLowerCase().trim();
        if (status === 'inactive' || status === 'nghi_viec' || status === 'nghỉ việc' || status === 'nghỉ' || status === 'đã nghỉ' || status.includes('nghỉ')) {
            return false;
        }
        return true;
    };

    // Danh sách nhân sự cấu hình của ST đang chọn (chỉ lấy nhân sự đang làm việc, loại bỏ nhân sự đã cập nhật nghỉ việc)
    const currentStoreEmployees = useMemo(() => {
        const activeEmployees = employees.filter(isEmployeeActive);
        if (selectedStore === 'all') return activeEmployees;
        return activeEmployees.filter(e => isStoreMatch(e.store_name, selectedStore, stores));
    }, [employees, selectedStore, stores]);

    // Số lượng nhân sự đang làm việc của ST được tích chọn đi làm trong ca
    const activeShiftSelectedCount = useMemo(() => {
        const currentIds = new Set(currentStoreEmployees.map(e => e.employee_id.trim()));
        let count = 0;
        manualShiftEmpIds.forEach(id => {
            if (currentIds.has(id)) count++;
        });
        return count;
    }, [currentStoreEmployees, manualShiftEmpIds]);

    // MẶC ĐỊNH: Lọc nhân viên theo ST đã chọn và CHỈ TỰ ĐỘNG CHỌN các bạn có DTQĐ khác 0
    useEffect(() => {
        if (parsedRawList.length === 0) {
            setManualShiftEmpIds(new Set());
            return;
        }

        const newChecked = new Set<string>();

        // Chỉ tự động chọn nhân viên có DTQĐ khác 0 thuộc ST đang chọn
        parsedRawList.forEach(p => {
            if (p.revenue_qd !== 0) {
                const id = p.employee_id.trim();
                if (selectedStore === 'all') {
                    newChecked.add(id);
                } else {
                    const empStore = empStoreMap[id];
                    if (empStore && isStoreMatch(empStore, selectedStore, stores)) {
                        newChecked.add(id);
                    } else if (detectedStoreName && isStoreMatch(detectedStoreName, selectedStore, stores)) {
                        newChecked.add(id);
                    }
                }
            }
        });

        setManualShiftEmpIds(newChecked);
    }, [selectedStore, parsedRawList, empStoreMap, stores, detectedStoreName]);

    // Danh sách nhân sự bổ sung thủ công (chưa có trong báo cáo dán nhưng được user tích chọn đi làm)
    const additionalZeroEmployees = useMemo(() => {
        const parsedIds = new Set(parsedRawList.map(p => p.employee_id.trim()));
        const list: Array<{ employee_id: string; full_name: string; store_name?: string }> = [];

        currentStoreEmployees.forEach(emp => {
            const id = emp.employee_id.trim();
            // Nếu được chọn đi làm mà chưa có trong báo cáo dán -> bổ sung với 0 DT
            if (manualShiftEmpIds.has(id) && !parsedIds.has(id)) {
                list.push({
                    employee_id: id,
                    full_name: emp.full_name,
                    store_name: emp.store_name
                });
            }
        });

        return list;
    }, [currentStoreEmployees, manualShiftEmpIds, parsedRawList]);

    // 2. Xử lý & Chuẩn hóa toàn bộ số liệu theo ST đang chọn
    const processedData = useMemo(() => {
        return processDailyEmployeeRevenueData(parsedRawList, {
            selectedStore,
            empStoreMap,
            storesList: stores,
            detectedStoreName,
            additionalZeroEmployees,
            manualShiftEmpIds
        });
    }, [parsedRawList, selectedStore, empStoreMap, stores, detectedStoreName, additionalZeroEmployees, manualShiftEmpIds]);

    const {
        analyzedEmployees,
        allShiftEmployees,
        top30Employees,
        belowAvgEmployees,
        zeroOrNegativeEmployees,
        zeroInstallmentEmployees,
        summary
    } = processedData;

    // Kiểm tra các cột dữ liệu có phát sinh số liệu thực tế hay không (Quy chuẩn: Ẩn cột thiếu tự động; loại bỏ DT Thực)
    const hasQdData = useMemo(() => {
        if (rawText.trim()) return true;
        return allShiftEmployees.some(e => (e.revenue_qd || 0) !== 0);
    }, [rawText, allShiftEmployees]);

    const hasQuantityData = useMemo(() => {
        return allShiftEmployees.some(e => (e.quantity || 0) > 0);
    }, [allShiftEmployees]);

    const hasInstallmentRevenue = useMemo(() => {
        return allShiftEmployees.some(e => (e.installment_revenue || 0) > 0);
    }, [allShiftEmployees]);

    const hasInstallmentRate = useMemo(() => {
        return allShiftEmployees.some(e => (e.installment_rate || 0) > 0);
    }, [allShiftEmployees]);

    const hasInstallmentData = useMemo(() => {
        return hasInstallmentRevenue || hasInstallmentRate;
    }, [hasInstallmentRevenue, hasInstallmentRate]);

    const hasReturnQdData = useMemo(() => {
        return allShiftEmployees.some(e => (e.revenue_return_qd || 0) !== 0);
    }, [allShiftEmployees]);

    // Tự động tính toán bề rộng tối thiểu cho bảng co gọn tối đa trên di động
    const tableMinWidth = useMemo(() => {
        let width = 218; // STT (34) + Đ.GIÁ (54) + NHÂN VIÊN (130)
        if (hasQuantityData) width += 36;
        if (hasQdData) width += 116; // DTQĐ (72) + % ST (44)
        if (hasInstallmentRevenue) width += 64; // T.Góp QĐ (64)
        if (hasInstallmentRate) width += 44; // % TG (44)
        if (hasReturnQdData) width += 68;
        return `${width}px`;
    }, [hasQuantityData, hasQdData, hasInstallmentRevenue, hasInstallmentRate, hasReturnQdData]);

    // Chiều rộng badge mã nhân viên tự động thích ứng theo mã dài nhất trong bảng để thẳng cột thẳng lề
    const maxIdLength = useMemo(() => {
        if (!allShiftEmployees || allShiftEmployees.length === 0) return 6;
        return Math.max(6, ...allShiftEmployees.map(r => String(r.employee_id || '').trim().length));
    }, [allShiftEmployees]);

    // Top vượt trội xuất sắc dẫn đầu (tối đa 3 nhân sự tương ứng 3 huy chương 🥇🥈🥉)
    const topLeadingEmployees = useMemo(() => {
        return top30Employees.slice(0, 3);
    }, [top30Employees]);

    // Tên ST hiển thị trên báo cáo
    const displayStoreTitle = useMemo(() => {
        if (selectedStore === 'all') {
            return detectedStoreName ? `Toàn Cụm (${detectedStoreName})` : 'Toàn Cụm ST';
        }
        return selectedStore;
    }, [selectedStore, detectedStoreName]);

    // 3. Lọc & Sắp xếp bảng chi tiết
    const displayTableRows = useMemo(() => {
        let list = [...allShiftEmployees];

        // Lọc theo danh mục
        if (filterCategory === 'ACTIVE_ONLY') {
            list = list.filter(e => !e.is_zero_or_negative);
        } else if (filterCategory === 'TOP_30') {
            list = list.filter(e => e.is_top_30);
        } else if (filterCategory === 'BELOW_AVG') {
            list = list.filter(e => e.is_below_avg);
        } else if (filterCategory === 'ZERO_OR_NEG') {
            list = list.filter(e => e.is_zero_or_negative);
        } else if (filterCategory === 'ZERO_INSTALLMENT') {
            list = list.filter(e => e.is_zero_installment);
        }

        // Lọc tìm kiếm
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list.filter(e =>
                e.employee_id.toLowerCase().includes(q) ||
                e.full_name.toLowerCase().includes(q) ||
                e.short_name.toLowerCase().includes(q)
            );
        }

        // Sắp xếp
        list.sort((a, b) => {
            let diff = 0;
            if (sortField === 'rank') diff = a.rank - b.rank;
            else if (sortField === 'qd') diff = a.revenue_qd - b.revenue_qd;
            else if (sortField === 'return_qd') diff = (a.revenue_return_qd || 0) - (b.revenue_return_qd || 0);
            else if (sortField === 'installment') diff = a.installment_revenue - b.installment_revenue;
            else if (sortField === 'qty') diff = a.quantity - b.quantity;
            else if (sortField === 'name') diff = a.short_name.localeCompare(b.short_name, 'vi');
            return sortDirection === 'asc' ? diff : -diff;
        });

        return list;
    }, [allShiftEmployees, filterCategory, searchQuery, sortField, sortDirection]);

    const handleSort = (field: typeof sortField) => {
        if (sortField === field) {
            setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortField(field);
            setSortDirection(field === 'name' ? 'asc' : 'desc');
        }
    };

    // Toggle chọn nhân sự đi làm trong ca
    const handleToggleShiftEmp = (empId: string) => {
        setManualShiftEmpIds(prev => {
            const next = new Set(prev);
            if (next.has(empId)) {
                next.delete(empId);
            } else {
                next.add(empId);
            }
            return next;
        });
    };

    // Chọn tất cả nhân sự đang làm việc của shop đi làm
    const handleSelectAllStoreShift = () => {
        const next = new Set(manualShiftEmpIds);
        currentStoreEmployees.forEach(e => next.add(e.employee_id.trim()));
        setManualShiftEmpIds(next);
        showToast(`✅ Đã chọn tất cả ${currentStoreEmployees.length} nhân sự đang làm việc đi làm trong ca!`);
    };

    // Đặt lại mặc định: chỉ chọn nhân sự thuộc ST có DTQĐ khác 0
    const handleResetToDefaultShift = () => {
        const newChecked = new Set<string>();
        parsedRawList.forEach(p => {
            if (p.revenue_qd !== 0) {
                const id = p.employee_id.trim();
                if (selectedStore === 'all') {
                    newChecked.add(id);
                } else {
                    const empStore = empStoreMap[id];
                    if (empStore && isStoreMatch(empStore, selectedStore, stores)) {
                        newChecked.add(id);
                    } else if (detectedStoreName && isStoreMatch(detectedStoreName, selectedStore, stores)) {
                        newChecked.add(id);
                    }
                }
            }
        });
        setManualShiftEmpIds(newChecked);
        showToast(`🎯 Đã đặt lại mặc định: ${newChecked.size} nhân sự có DTQĐ khác 0`);
    };

    // Xóa trắng dữ liệu báo cáo
    const handleClearData = () => {
        setRawText('');
        setCustomRecords(null);
        setCloudSession(null);
        setDetectedStoreName('');
        setManualShiftEmpIds(new Set());
        showToast('🗑️ Đã xóa trắng dữ liệu báo cáo!');
    };

    // =========================================================================
    // 4. BỘ XUẤT ẢNH ULTRA HD 8K & SAO CHÉP CLIPBOARD
    // =========================================================================
    const generateReportCanvas = async (): Promise<HTMLCanvasElement | null> => {
        if (!reportRef.current) return null;

        const originalEl = reportRef.current;
        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }

        // Chờ 2 frame render của browser để đảm bảo DOM layout, font và bounding box ổn định 100%
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

        // Tối ưu độ rộng xuất ảnh cho smartphone (720px là tỷ lệ chuẩn sắc nét cho xem ảnh dọc trên điện thoại)
        const targetWidth = 720;
        const exportScale = calculate8KScale(originalEl, targetWidth);

        try {
            return await html2canvas(originalEl, {
                scale: exportScale,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                logging: false,
                width: targetWidth,
                windowWidth: targetWidth + 40,
                scrollX: 0,
                scrollY: 0,
                // TUYỆT ĐỐI KHÔNG truyền height hoặc windowHeight cố định theo Rule Unlimited Height
                onclone: (clonedDoc) => {
                    // 1. Nhúng typography UTM Avo đồng bộ hệ thống
                    const fontStyle = clonedDoc.createElement('style');
                    fontStyle.innerHTML = `
                        @font-face {
                            font-family: 'UTM Avo';
                            src: url('/fonts/UTM-Avo.ttf') format('truetype');
                            font-weight: 400;
                            font-style: normal;
                        }
                        @font-face {
                            font-family: 'UTM Avo';
                            src: url('/fonts/UTM-AvoBold.ttf') format('truetype');
                            font-weight: 700;
                            font-style: normal;
                        }
                        * {
                            -webkit-font-smoothing: antialiased;
                            -moz-osx-font-smoothing: grayscale;
                            box-sizing: border-box;
                        }
                        img, svg { display: inline-block !important; vertical-align: middle !important; }
                        td, th { vertical-align: middle !important; }
                        [data-report-container="true"] * { overflow: visible !important; }
                    `;
                    clonedDoc.head.appendChild(fontStyle);

                    // 2. Gỡ bỏ hoàn toàn giới hạn chiều cao ở cấp tài liệu và body
                    clonedDoc.documentElement.style.height = 'auto';
                    clonedDoc.documentElement.style.maxHeight = 'none';
                    clonedDoc.documentElement.style.overflow = 'visible';
                    clonedDoc.body.style.height = 'auto';
                    clonedDoc.body.style.maxHeight = 'none';
                    clonedDoc.body.style.overflow = 'visible';

                    const clonedReport = clonedDoc.querySelector('[data-report-container="true"]') as HTMLElement;
                    if (clonedReport) {
                        clonedReport.style.width = `${targetWidth}px`;
                        clonedReport.style.maxWidth = `${targetWidth}px`;
                        clonedReport.style.minWidth = `${targetWidth}px`;
                        clonedReport.style.height = 'auto';
                        clonedReport.style.minHeight = 'auto';
                        clonedReport.style.maxHeight = 'none';
                        clonedReport.style.overflow = 'visible';
                        clonedReport.style.margin = '0 auto';
                        clonedReport.style.padding = '20px';
                        clonedReport.style.paddingBottom = '32px'; // Đệm thoáng đáy báo cáo
                        clonedReport.style.borderRadius = '0px';
                        clonedReport.style.boxShadow = 'none';
                        clonedReport.style.backgroundColor = '#ffffff';
                        clonedReport.style.fontFamily = "'UTM Avo', 'Avo', 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";

                        // 3. Áp dụng phạm vi xuất ảnh (exportScope)
                        if (exportScope === 'TABLE_ONLY') {
                            const topSec = clonedReport.querySelector('[data-section="top30"]');
                            const reminderSec = clonedReport.querySelector('[data-section="reminders"]');
                            if (topSec) (topSec as HTMLElement).style.display = 'none';
                            if (reminderSec) (reminderSec as HTMLElement).style.display = 'none';
                        } else if (exportScope === 'SUMMARY_ONLY') {
                            const tableSec = clonedReport.querySelector('[data-section="table"]');
                            if (tableSec) (tableSec as HTMLElement).style.display = 'none';
                        }

                        // 4. Ẩn tất cả các nút tương tác, bộ lọc, tìm kiếm
                        clonedReport.querySelectorAll<HTMLElement>('[data-export-ignore="true"]').forEach(el => {
                            el.style.display = 'none';
                        });

                        // 5. Gỡ bỏ vị trí sticky để html2canvas vẽ chuẩn không bị đè hoặc lệch
                        clonedReport.querySelectorAll<HTMLElement>('.sticky').forEach(el => {
                            el.style.position = 'static';
                        });

                        // 6. Mở rộng tất cả container cuộn bên trong để lấy 100% chiều dài tự nhiên
                        clonedReport.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-y-auto, [class*="max-h-"]').forEach(el => {
                            el.style.maxHeight = 'none';
                            el.style.overflow = 'visible';
                            el.style.overflowX = 'visible';
                            el.style.overflowY = 'visible';
                            el.style.height = 'auto';
                        });
                    }
                }
            });
        } catch (err) {
            console.error('Lỗi khi vẽ canvas báo cáo doanh thu ngày:', err);
            return null;
        }
    };

    // Tải File Ảnh
    const handleDownloadImage = async () => {
        if (allShiftEmployees.length === 0) {
            showToast('⚠️ Không có dữ liệu để xuất ảnh!');
            return;
        }
        setIsExporting(true);
        showToast('⏳ Đang tạo ảnh báo cáo 8K Ultra HD...');

        try {
            const canvas = await generateReportCanvas();
            if (!canvas) throw new Error('Không thể tạo canvas');

            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('Không thể tạo blob ảnh');

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            const scopeTag = exportScope === 'TABLE_ONLY' ? 'Bang' : exportScope === 'SUMMARY_ONLY' ? 'TomTat' : 'DayDu';
            link.download = buildReportImageFileName(`BaoCao_DoanhThu_Ngay_${scopeTag}`, selectedStore, reportDate);
            link.href = url;
            link.click();
            URL.revokeObjectURL(url);

            showToast('🎉 Đã tải file ảnh 8K thành công!');
        } catch (err: any) {
            console.error('Lỗi tải ảnh:', err);
            showToast(`⚠️ Không thể xuất ảnh: ${err.message || 'Lỗi không xác định'}`);
        } finally {
            setIsExporting(false);
        }
    };

    // Sao chép Ảnh vào Clipboard
    const handleCopyImageClipboard = async () => {
        if (allShiftEmployees.length === 0) {
            showToast('⚠️ Không có dữ liệu để sao chép ảnh!');
            return;
        }
        setIsExporting(true);
        showToast('⏳ Đang tạo ảnh 8K để copy vào Clipboard...');

        try {
            const canvas = await generateReportCanvas();
            if (!canvas) throw new Error('Không thể tạo canvas');

            const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            if (!blob) throw new Error('Không thể tạo blob ảnh');

            if (!navigator.clipboard?.write) {
                throw new Error('Trình duyệt không hỗ trợ sao chép ảnh trực tiếp vào Clipboard');
            }

            await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': blob })
            ]);

            showToast('📋 Đã sao chép ảnh 8K vào Clipboard! Bạn có thể dán (Ctrl+V) ngay vào Messaging App.');
        } catch (err: any) {
            console.error('Lỗi copy ảnh:', err);
            showToast(`⚠️ Lỗi copy ảnh: ${err.message || 'Hãy dùng nút Tải File Ảnh'}`);
        } finally {
            setIsExporting(false);
        }
    };

    // Sao chép văn bản Messaging App
    const handleCopyZaloText = async () => {
        if (allShiftEmployees.length === 0) {
            showToast('⚠️ Không có dữ liệu để tạo tin nhắn Messaging App!');
            return;
        }

        try {
            const text = generateDailyZaloText(
                displayStoreTitle,
                reportDate,
                summary,
                topLeadingEmployees,
                belowAvgEmployees,
                zeroOrNegativeEmployees,
                zeroInstallmentEmployees,
                hasInstallmentRevenue,
                hasInstallmentRate
            );

            await navigator.clipboard.writeText(text);
            showToast('📝 Đã sao chép tin nhắn Messaging App! Bạn có thể dán ngay vào nhóm chat.');
        } catch (err: any) {
            console.error('Lỗi copy text:', err);
            showToast(`⚠️ Không thể sao chép văn bản: ${err.message || 'Lỗi không xác định'}`);
        }
    };

    // 3 MẪU NHẬN XÉT DOANH THU CA NGÀY
    const assessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        if (allShiftEmployees.length === 0) return [];

        // Mẫu 1: Tổng quan ca
        const m1Lines = [
            `📢 [BÁO CÁO DOANH THU CA NGÀY - ${displayStoreTitle.toUpperCase()}]`,
            `📅 Ngày: ${formatDate(reportDate)}`,
            `👥 Nhân sự đi ca: ${summary.totalEmployees} bạn`,
            `----------------------------------------`,
            `💰 DOANH SỐ CA:`,
            `• DT Quy đổi: ${formatValue(summary.totalRevenueQd)} tr`,
            ...(hasInstallmentRevenue
                ? [`• DT Trả góp QĐ: ${formatValue(summary.totalInstallmentRevenue)} tr${hasInstallmentRate ? ` (Tỷ trọng TG: ${summary.avgInstallmentRate}%)` : ''}`]
                : []),
            `• Sản lượng: ${summary.totalQuantity} máy/món`,
            `• TB nhân sự: ${formatValue(summary.avgRevenueQd)} tr/bạn`,
            `----------------------------------------`,
            `💪 Toàn ca tiếp tục bám sát khách hàng để chốt deal bùng nổ!`
        ];

        // Mẫu 2: Top dẫn đầu & Nhắc nhở
        const m2Lines = [
            `🌟 [VINH DANH TOP DẪN ĐẦU & NHẮC NHỞ CA: ${displayStoreTitle.toUpperCase()}]`,
            `📅 Ngày: ${formatDate(reportDate)}`,
            `----------------------------------------`,
            `🥇 TOP NHÂN SỰ DẪN ĐẦU CA:`,
            ...(topLeadingEmployees.length > 0
                ? topLeadingEmployees.slice(0, 3).map((e, idx) => `  ${idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} ${getShortenedEmployeeName(e.full_name)}: ${formatValue(e.revenue_qd)} tr${hasInstallmentRevenue ? ` • TG: ${formatValue(e.installment_revenue)}tr` : ''}${hasInstallmentRate ? ` (${e.installment_rate}%)` : ''}`)
                : ['  • Đang cập nhật']),
            `----------------------------------------`,
            `⚠️ CÁC BẠN CHƯA CÓ SỐ / CẦN TĂNG TỐC:`,
            ...(zeroOrNegativeEmployees.length > 0
                ? zeroOrNegativeEmployees.map(e => `  👉 ${getShortenedEmployeeName(e.full_name)}: 0 đ (Cố lên bạn ơi!)`)
                : ['  • 100% nhân sự đi ca đều đã phát sinh doanh thu!']),
            `----------------------------------------`,
            `🔥 Mọi người chủ động tiếp cận, chào mời khách hàng tận tâm!`
        ];

        // Mẫu 3: Báo cáo đầy đủ format Zalo
        const fullZaloText = generateDailyZaloText(
            displayStoreTitle,
            reportDate,
            summary,
            topLeadingEmployees,
            belowAvgEmployees,
            zeroOrNegativeEmployees,
            zeroInstallmentEmployees,
            hasInstallmentRevenue,
            hasInstallmentRate
        );

        return [
            {
                id: 'template_shift_overview',
                label: 'Mẫu 1: Tổng quan ca',
                description: 'Tóm tắt doanh thu quy đổi, trả góp QĐ và tỷ trọng trả góp',
                content: m1Lines.join('\n')
            },
            {
                id: 'template_top_reminder',
                label: 'Mẫu 2: Top & Nhắc nhở',
                description: 'Vinh danh top doanh số và nhắc nhở các bạn chưa có số',
                content: m2Lines.join('\n')
            },
            {
                id: 'template_full_zalo',
                label: 'Mẫu 3: Chi tiết',
                description: 'Bản báo cáo chi tiết đầy đủ định dạng nhóm chat Zalo',
                content: fullZaloText
            }
        ];
    }, [allShiftEmployees, displayStoreTitle, reportDate, summary, topLeadingEmployees, belowAvgEmployees, zeroOrNegativeEmployees, zeroInstallmentEmployees, hasInstallmentRevenue, hasInstallmentRate]);

    return (
        <div className="max-w-[1720px] mx-auto space-y-4 pb-16 antialiased">
            {/* Toast Thông Báo */}
            {toastMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed top-5 right-5 z-50 p-4 bg-slate-900 text-white rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs border border-slate-700"
                >
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">{toastMessage}</span>
                </div>
            )}

            {/* TẦNG 1: DẢI TRẠNG THÁI DỮ LIỆU & ĐỒNG BỘ PHIÊN (RULE 10 TINH GỌN) */}
            <UnifiedReportStatusBar
                latestDataDate={cloudSession?.report_date || reportDate}
                expectedDate={getYesterdayDateString()}
                sessionTitle={cloudSession?.screenshot_time_str ? `Phiên ${cloudSession.screenshot_time_str}` : (cloudSession?.session_time ? `Phiên ${new Date(cloudSession.session_time).toLocaleTimeString('vi-VN')}` : undefined)}
                lastUpdatedAt={cloudSession?.updated_at || cloudSession?.session_time}
                lastUpdatedBy={cloudSession?.updated_by}
                storeName={selectedStore === 'all' ? 'Toàn Cụm ST' : selectedStore}
                actionUrl="/cap-nhat-nv"
                actionLabel="Cập nhật phiên NV"
                canUpdate={!currentUser?.is_guest && (isAdmin || ['ADMIN', 'QUAN_LY', 'TRUONG_CA'].includes(currentUser?.role || ''))}
                storageType={cloudSession ? 'cloud' : 'local'}
                syncStatus={cloudSession ? 'synced' : 'unsynced'}
                tableReady={!isTableMissing}
                tableName="daily_employee_revenue_sessions"
                sqlDdl={isAdmin ? DAILY_EMPLOYEE_REVENUE_SESSIONS_SQL : undefined}
                onSyncNow={loadCloudSession}
            />

            {/* TẦNG 2: KHỐI TIÊU ĐỀ BÁO CÁO */}
            <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-700 font-bold shrink-0">
                        <Users className="w-4.5 h-4.5" aria-hidden="true" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                                Báo Cáo Doanh Thu Nhân Viên
                            </h1>
                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border bg-blue-100 text-blue-900 border-blue-200">
                                Theo Ca / Ngày
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                    {/* Nút mở Danh sách nhân sự đi làm trong ca */}
                    <button
                        type="button"
                        aria-expanded={isRosterModalOpen}
                        onClick={() => setIsRosterModalOpen(!isRosterModalOpen)}
                        className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${isRosterModalOpen
                            ? 'bg-blue-700 text-white border-blue-700 shadow-sm'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                            }`}
                        title="Điểm danh và chọn thêm nhân viên đi làm nhưng chưa có biến động doanh thu"
                    >
                        <UserCheck className={`w-4 h-4 ${isRosterModalOpen ? 'text-white' : 'text-emerald-700'}`} aria-hidden="true" />
                        <span>Điểm danh ca ({activeShiftSelectedCount}/{currentStoreEmployees.length})</span>
                        {isRosterModalOpen ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
                    </button>
                </div>
            </div>

            {/* TẦNG 4: THANH ĐIỀU KHIỂN & BỘ LỌC CHUẨN RULE 10 (2 DÒNG ĐỘC LẬP) */}
            <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-3.5 sm:p-4 space-y-3">
                {/* DÒNG 1: BỘ LỌC ST / CỤM (BẮT BUỘC ĐẦU TIÊN & NẰM RIÊNG LẺ 1 DÒNG) */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                    <div className="flex-1">
                        <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1.5">
                            <label htmlFor="daily-emp-store-select" className="text-[11px] font-bold text-slate-700 uppercase flex items-center gap-1.5">
                                <Store className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                                <span>ST / Cụm</span>
                            </label>
                            {/* Nút hành động trực tiếp theo ST: Nhập liệu OCR & Dán dữ liệu */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                    type="button"
                                    onClick={() => setIsOcrModalOpen(true)}
                                    className="text-[11px] font-bold text-emerald-800 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                                    title="Quét ảnh chụp màn hình BI Mobile bằng AI Gemini Vision (Hỗ trợ phím Ctrl+V và chọn nhiều ảnh)"
                                >
                                    <Camera className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                                    <span>Nạp Ảnh OCR</span>
                                </button>
                                <button
                                    type="button"
                                    aria-expanded={isInputExpanded}
                                    onClick={() => setIsInputExpanded(!isInputExpanded)}
                                    className="text-[11px] font-bold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1.5 min-h-[32px] rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                                    title="Dán dữ liệu báo cáo dạng văn bản"
                                >
                                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                                    <span>{isInputExpanded ? 'Đóng Ô Dán' : 'Dán Dữ Liệu'}</span>
                                    {isInputExpanded ? <ChevronUp className="w-3 h-3" aria-hidden="true" /> : <ChevronDown className="w-3 h-3" aria-hidden="true" />}
                                </button>
                            </div>
                        </div>

                        <div className={`flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-xl border text-xs font-bold transition-all w-full ${isLockedToSingleStore
                            ? 'bg-amber-50/90 border-amber-300 text-amber-900 shadow-sm'
                            : 'bg-white border-slate-300 text-slate-800 hover:border-blue-400'
                            }`}>
                            {isLockedToSingleStore ? (
                                <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                            ) : (
                                <Store className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
                            )}
                            <select
                                id="daily-emp-store-select"
                                name="store"
                                value={selectedStore}
                                onChange={e => setSelectedStore(e.target.value)}
                                disabled={isLockedToSingleStore}
                                title={currentUser?.is_guest ? 'Tài khoản trải nghiệm sử dụng dữ liệu ST 10335 - AAR_HCM_TTN - 290 Trương Công Định' : (isLockedToSingleStore ? 'Tài khoản nhân viên được cố định theo ST đã đăng ký' : undefined)}
                                className={`bg-transparent font-bold outline-none w-full ${isLockedToSingleStore
                                    ? 'cursor-not-allowed text-amber-900'
                                    : 'cursor-pointer text-slate-800'
                                    }`}
                            >
                                {canViewAllStores && (
                                    <option value="all">Toàn Cụm ST</option>
                                )}
                                {allowedStores.map(s => (
                                    <option key={s.id || s.name} value={s.name}>
                                        {formatStoreDisplayName(s.name)}
                                    </option>
                                ))}
                            </select>
                            {isLockedToSingleStore && (
                                <span className="text-[10px] bg-amber-200/80 text-amber-900 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0">
                                    {currentUser?.is_guest ? 'Trải nghiệm' : 'Đã khóa'}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* DÒNG 2: TIÊU CHÍ PHẠM VI XUẤT, TẢI LẠI & CỤM ACTION BUTTONS */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-200/80">
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Chọn phạm vi xuất ảnh */}
                        <div
                            role="group"
                            aria-label="Phạm vi xuất ảnh"
                            className="flex items-center bg-white p-1 rounded-xl border border-slate-200 text-xs font-bold flex-wrap gap-0.5 shadow-2xs"
                        >
                            <span className="text-slate-600 px-1.5 text-[11px]">Phạm vi:</span>
                            <button
                                type="button"
                                aria-pressed={exportScope === 'ALL'}
                                onClick={() => setExportScope('ALL')}
                                className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer text-xs ${exportScope === 'ALL'
                                    ? 'bg-blue-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-700 hover:text-slate-900'
                                    }`}
                                title="Xuất toàn bộ Bảng kèm Tóm tắt"
                            >
                                Đầy Đủ
                            </button>
                            <button
                                type="button"
                                aria-pressed={exportScope === 'TABLE_ONLY'}
                                onClick={() => setExportScope('TABLE_ONLY')}
                                className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer text-xs ${exportScope === 'TABLE_ONLY'
                                    ? 'bg-blue-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-700 hover:text-slate-900'
                                    }`}
                                title="Chỉ xuất phần Bảng chi tiết"
                            >
                                Chỉ Bảng
                            </button>
                            <button
                                type="button"
                                aria-pressed={exportScope === 'SUMMARY_ONLY'}
                                onClick={() => setExportScope('SUMMARY_ONLY')}
                                className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer text-xs ${exportScope === 'SUMMARY_ONLY'
                                    ? 'bg-blue-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-700 hover:text-slate-900'
                                    }`}
                                title="Chỉ xuất phần Tóm tắt & Nhắc nhở"
                            >
                                Chỉ Tóm Tắt
                            </button>
                        </div>

                        {/* Nút Làm Mới */}
                        <button
                            type="button"
                            aria-label="Tải lại số liệu"
                            onClick={() => loadCloudSession()}
                            className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 shadow-2xs"
                            title="Tải lại số liệu phiên từ Cloud"
                        >
                            <RefreshCw className="w-4 h-4 text-blue-700" aria-hidden="true" />
                        </button>
                    </div>

                    {/* Cụm Action Buttons: Nhận xét 3 mẫu, Tải ảnh, Copy ảnh, Copy Text */}
                    <div className="flex items-center gap-2 self-end lg:self-auto">
                        <ReportActionButtons
                            onExportImage={handleDownloadImage}
                            onCopyImage={handleCopyImageClipboard}
                            onCopyText={handleCopyZaloText}
                            isExporting={isExporting}
                            isCopyingImage={isExporting}
                            assessmentTemplates={assessmentTemplates}
                            reportTitle={`Báo Cáo Doanh Thu Ngày: ${displayStoreTitle}`}
                            periodLabel={reportDate}
                            storeName={displayStoreTitle}
                            exportLabel="Tải Ảnh"
                            copyLabel="Copy Ảnh"
                            copyTextLabel="Copy Text"
                        />
                    </div>
                </div>

                {/* Ngăn kéo dán dữ liệu */}
                {isInputExpanded && (
                    <div className="pt-4 border-t border-slate-200 space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-700 font-medium">
                            <span className="font-bold text-slate-800">Dán bảng Doanh Thu Quy Đổi (DTQĐ) vào ô dưới đây:</span>
                            {rawText && (
                                <button
                                    type="button"
                                    onClick={handleClearData}
                                    className="text-rose-700 hover:underline font-bold flex items-center gap-1 cursor-pointer"
                                >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>Xóa trắng</span>
                                </button>
                            )}
                        </div>
                        <div className="space-y-1">
                            <label htmlFor="daily-emp-drawer-qd" className="text-[11px] font-bold text-emerald-800 uppercase flex items-center justify-between">
                                <span>Bảng Doanh Thu Quy Đổi (DTQĐ)</span>
                                <span className="text-[10px] text-emerald-800 font-semibold lowercase bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">bắt buộc</span>
                            </label>
                            <textarea
                                id="daily-emp-drawer-qd"
                                name="rawQdText"
                                rows={6}
                                value={rawText}
                                onChange={e => setRawText(e.target.value)}
                                placeholder="Dán bảng Doanh thu quy đổi nhân viên... (hoặc dùng nút Nhập liệu OCR để lấy cả % Tỷ trọng trả góp)"
                                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-2xl font-mono text-xs text-slate-800 placeholder-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 shadow-inner"
                            />
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            <span className="text-[11px] text-slate-600">
                                Hệ thống sẽ tự động lọc nhân viên theo ST, chuẩn hóa DTQĐ khác 0 và loại bỏ dòng Online.
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setIsInputExpanded(false);
                                    showToast(`Đã phân tích ${parsedRawList.length} dòng dữ liệu!`);
                                }}
                                className="px-4 py-2 min-h-[34px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                            >
                                Hoàn tất dán
                            </button>
                        </div>
                    </div>
                )}

                {/* ========================================================= */}
                {/* 2. BẢNG CHỌN THỦ CÔNG NHÂN SỰ ĐI LÀM TRONG CA (0 DT)       */}
                {/* ========================================================= */}
                {isRosterModalOpen && (
                    <div className="pt-4 border-t border-slate-200 space-y-3 bg-blue-50/40 p-4 rounded-2xl border border-blue-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <h4 className="text-xs font-black text-slate-900 uppercase flex items-center gap-1.5">
                                    <Users className="w-4 h-4 text-blue-700" aria-hidden="true" />
                                    <span>Danh sách nhân sự thuộc ST ({currentStoreEmployees.length} nhân sự đang làm việc)</span>
                                </h4>
                                <p className="text-[11px] text-slate-600 mt-0.5">
                                    Tích chọn các nhân viên <b>có đi làm trong ca</b> hôm nay nhưng <b>không có biến động doanh thu</b> để hiển thị đầy đủ trên báo cáo.
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <button
                                    type="button"
                                    onClick={handleSelectAllStoreShift}
                                    className="px-3 py-1.5 min-h-[32px] bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                                >
                                    Chọn tất cả
                                </button>
                                <button
                                    type="button"
                                    onClick={handleResetToDefaultShift}
                                    className="px-3 py-1.5 min-h-[32px] bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                                >
                                    Mặc định (DTQĐ ≠ 0)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setManualShiftEmpIds(new Set());
                                        showToast('Đã bỏ chọn toàn bộ');
                                    }}
                                    className="px-3 py-1.5 min-h-[32px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition cursor-pointer"
                                >
                                    Bỏ chọn hết
                                </button>
                            </div>
                        </div>

                        {/* Lưới danh sách nhân viên để tích chọn */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 pt-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-blue-200">
                            {currentStoreEmployees.map(emp => {
                                const id = emp.employee_id.trim();
                                const isChecked = manualShiftEmpIds.has(id);
                                const parsedMatch = parsedRawList.find(p => p.employee_id.trim() === id);
                                const hasRevenue = parsedMatch && parsedMatch.revenue_qd !== 0;

                                return (
                                    <label
                                        key={id}
                                        htmlFor={`roster-emp-${id}`}
                                        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer select-none transition ${isChecked
                                            ? 'bg-white border-blue-400 shadow-sm'
                                            : 'bg-white/95 border-slate-200 text-slate-700 hover:border-slate-300'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2 truncate">
                                            <input
                                                id={`roster-emp-${id}`}
                                                name={`rosterEmp_${id}`}
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => handleToggleShiftEmp(id)}
                                                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                                            />
                                            <div className="truncate">
                                                <div className="font-extrabold text-slate-900 truncate">
                                                    {emp.employee_id} - {emp.full_name}
                                                </div>
                                                <div className="text-[10px] text-slate-600 font-medium">
                                                    {getShortStoreName(emp.store_name || selectedStore)}
                                                </div>
                                            </div>
                                        </div>

                                        {hasRevenue ? (
                                            <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-900 text-[10px] font-black rounded shrink-0 tabular-nums">
                                                {formatValue(parsedMatch.revenue_qd)} tr
                                            </span>
                                        ) : parsedMatch ? (
                                            <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 text-[10px] font-bold rounded shrink-0 tabular-nums">
                                                0 tr
                                            </span>
                                        ) : isChecked ? (
                                            <span className="px-1.5 py-0.5 bg-blue-100 text-blue-900 text-[10px] font-bold rounded shrink-0">
                                                Đi làm (0)
                                            </span>
                                        ) : (
                                            <span className="px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold rounded shrink-0">
                                                Nghỉ
                                            </span>
                                        )}
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>

            {/* ========================================================= */}
            {/* 3. TRƯỜNG HỢP CHƯA CÓ DỮ LIỆU BÁO CÁO                     */}
            {/* ========================================================= */}
            {(!rawText.trim() && (!customRecords || customRecords.length === 0)) || allShiftEmployees.length === 0 ? (
                <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-10 text-center shadow-sm space-y-5 max-w-2xl mx-auto my-6">
                    <div className="w-16 h-16 rounded-3xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto shadow-inner">
                        <AlertCircle className="w-8 h-8" aria-hidden="true" />
                    </div>

                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-950 rounded-full text-[11px] font-black uppercase tracking-wider border border-amber-200">
                            <span>THÔNG BÁO</span>
                        </div>
                        <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                            {isLoadingCloud ? 'Đang Tải Phiên Dữ Liệu Cloud...' : 'Chưa Có Dữ Liệu Cần Xử Lý'}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                            Quét trực tiếp ảnh Doanh thu QĐ &amp; % Tỷ trọng trả góp từ BI Mobile bằng AI Vision hoặc dán bảng Doanh thu QĐ vào ô bên dưới.
                        </p>
                    </div>

                    {/* Nút Quét OCR Nổi Bật (Ưu tiên số 1) */}
                    <div className="max-w-xl mx-auto pt-1 space-y-2">
                        <button
                            type="button"
                            onClick={() => setIsOcrModalOpen(true)}
                            className="w-full px-4 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl text-sm font-black transition cursor-pointer flex items-center justify-center gap-2.5 shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                            <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
                            <span>Quét OCR Báo Cáo BI Mobile (Ctrl+V / Nhiều Ảnh)</span>
                        </button>
                        <p className="text-[11px] text-slate-600">
                            Tự động nhận diện ảnh Doanh thu QĐ (nhiều ảnh cuộn ngang/dọc) &amp; % Tỷ trọng trả góp (Báo cáo trả chậm), đối chiếu danh bạ nhân sự chuẩn mực.
                        </p>
                    </div>

                    <div className="relative flex py-1 items-center max-w-xl mx-auto">
                        <div className="flex-grow border-t border-slate-200"></div>
                        <span className="flex-shrink mx-4 text-xs font-bold text-slate-600 uppercase">Hoặc dán văn bản thủ công</span>
                        <div className="flex-grow border-t border-slate-200"></div>
                    </div>

                    {/* Vùng dán trực tiếp nhanh (Chỉ DTQĐ) */}
                    <div className="max-w-xl mx-auto space-y-3 pt-2 text-left">
                        <div className="space-y-1">
                            <label htmlFor="daily-emp-empty-qd" className="text-[11px] font-bold text-emerald-900 uppercase flex items-center justify-between">
                                <span>Bảng Doanh Thu Quy Đổi (DTQĐ)</span>
                                <span className="text-[10px] text-emerald-800 font-semibold lowercase bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">bắt buộc</span>
                            </label>
                            <textarea
                                id="daily-emp-empty-qd"
                                name="emptyRawQdText"
                                rows={5}
                                value={rawText}
                                onChange={e => setRawText(e.target.value)}
                                placeholder="Dán bảng Doanh thu quy đổi..."
                                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-2xl font-mono text-xs text-slate-800 placeholder-slate-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600 shadow-inner"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                if (!rawText.trim()) {
                                    showToast('Vui lòng dán văn bản báo cáo vào ô trước!');
                                    return;
                                }
                                showToast(`Đã phân tích ${parsedRawList.length} dòng dữ liệu!`);
                            }}
                            className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black transition cursor-pointer flex items-center justify-center gap-2 shadow-md active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                        >
                            <Zap className="w-4 h-4" aria-hidden="true" />
                            <span>Bắt Đầu Xử Lý Báo Cáo</span>
                        </button>
                    </div>
                </div>
            ) : (
                /* ========================================================= */
                /* 4. KHUNG NỘI DUNG BÁO CÁO XUẤT BẢN (reportRef)             */
                /* ========================================================= */
                <div className="flex justify-center w-full">
                    <div
                        ref={reportRef}
                        data-report-container="true"
                        className="w-full max-w-[720px] bg-white rounded-3xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4 font-avo"
                    >
                        {/* A. BANNER TIÊU ĐỀ BÁO CÁO */}
                        <div data-section="banner" className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-[#005a43] via-[#004735] to-[#00382b] text-white shadow-md relative overflow-hidden flex flex-col sm:flex-row items-center justify-between gap-3">
                            <div data-export-ignore="true" className="absolute inset-0 opacity-10 bg-[radial-gradient(#fde047_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

                            <div className="relative z-10 text-center sm:text-left space-y-1.5 mx-auto sm:mx-0">
                                <h2 className="text-xl sm:text-2xl font-black text-[#fde047] tracking-wide uppercase drop-shadow-sm">
                                    DOANH THU NHÂN VIÊN
                                </h2>
                                <p className="text-xs font-semibold text-amber-100 flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                                    <span className="inline-flex items-center gap-1">
                                        <Store className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                                        <span>ST: <b className="text-white">{displayStoreTitle}</b></span>
                                    </span>
                                    <span className="hidden sm:inline text-amber-200/70" aria-hidden="true">•</span>
                                    <span className="inline-flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                                        <span>Ngày: <b className="text-[#fde047] tabular-nums">{formatDate(reportDate)}</b></span>
                                    </span>
                                </p>
                            </div>

                            {/* Thống kê nhanh trên banner */}
                            <div className="relative z-10 flex items-center justify-center sm:justify-end gap-2 flex-wrap text-center w-full sm:w-auto shrink-0 tabular-nums">
                                <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-2 min-w-[70px]">
                                    <div className="text-[9.5px] text-amber-200 font-bold uppercase">Nhân sự</div>
                                    <div className="text-base sm:text-lg font-black text-white">{summary.totalEmployees} <span className="text-[9px] font-medium text-amber-200">NV</span></div>
                                </div>
                                {hasQdData && (
                                    <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-2 min-w-[80px]">
                                        <div className="text-[9.5px] text-amber-200 font-bold uppercase">Tổng DTQĐ</div>
                                        <div className="text-base sm:text-lg font-black text-[#fde047]">{formatValue(summary.totalRevenueQd)} <span className="text-[9px] font-medium text-amber-200">tr</span></div>
                                    </div>
                                )}
                                {hasInstallmentRate ? (
                                    <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-2 min-w-[65px]">
                                        <div className="text-[9.5px] text-amber-200 font-bold uppercase">% Trả góp</div>
                                        <div className="text-base sm:text-lg font-black text-white">{summary.avgInstallmentRate}%</div>
                                    </div>
                                ) : hasInstallmentRevenue ? (
                                    <div className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-2 min-w-[70px]">
                                        <div className="text-[9.5px] text-amber-200 font-bold uppercase">DT Trả góp</div>
                                        <div className="text-base sm:text-lg font-black text-white">{formatValue(summary.totalInstallmentRevenue)} <span className="text-[9px] font-medium text-amber-200">tr</span></div>
                                    </div>
                                ) : null}
                            </div>
                        </div>

                        {/* B. CHỈ SỐ KPI TỔNG THỂ (Không có DT Thực) */}
                        <div data-section="kpis" className={`grid grid-cols-1 ${hasQdData && hasInstallmentData ? 'sm:grid-cols-2' : 'sm:grid-cols-1'} gap-2.5 tabular-nums`}>
                            {hasQdData && (
                                <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3 flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                                        <TrendingUp className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-extrabold text-emerald-900 uppercase truncate">Doanh Thu Quy Đổi</div>
                                        <div className="text-sm sm:text-base font-black text-emerald-800 leading-tight">
                                            {formatValue(summary.totalRevenueQd)} <span className="text-[10px] font-semibold text-emerald-700">tr</span>
                                        </div>
                                        <div className="text-[10px] text-emerald-800 font-semibold truncate">
                                            ~{formatValue(summary.avgRevenueQd)} tr/NV
                                        </div>
                                    </div>
                                </div>
                            )}

                            {hasInstallmentData && (
                                <div className="bg-purple-50/70 border border-purple-200 rounded-2xl p-3 flex items-center gap-2.5">
                                    <div className="w-9 h-9 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-[10px] font-extrabold text-purple-900 uppercase truncate">
                                            {hasInstallmentRate ? 'Trả Góp QĐ & % Tỷ Trọng TG' : 'Doanh Thu Trả Góp QĐ'}
                                        </div>
                                        <div className="text-sm sm:text-base font-black text-purple-800 leading-tight">
                                            {formatValue(summary.totalInstallmentRevenue)} <span className="text-[10px] font-semibold text-purple-700">tr</span>
                                        </div>
                                        {hasInstallmentRate && (
                                            <div className="text-[10px] text-purple-800 font-semibold truncate">
                                                Tỷ trọng trả góp: {summary.avgInstallmentRate}%
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ========================================================= */}
                        {/* C. PHẦN 1: GHI NHẬN TOP XUẤT SẮC DẪN ĐẦU (TỐI ĐA 3 NV)    */}
                        {/* ========================================================= */}
                        {topLeadingEmployees.length > 0 && (
                            <div data-section="top30" className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="w-2.5 h-5 bg-amber-500 rounded-full inline-block" aria-hidden="true" />
                                        <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                                            <Trophy className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                                            <span>TOP XUẤT SẮC DẪN ĐẦU DOANH THU</span>
                                        </h3>
                                    </div>
                                </div>

                                {/* Danh sách thẻ hàng Top vượt trội (tối đa 3 nhân sự) */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                    {topLeadingEmployees.map((emp) => {
                                        const isTop1 = emp.rank === 1;
                                        const isTop2 = emp.rank === 2;
                                        const isTop3 = emp.rank === 3;

                                        const cardBorder = isTop1
                                            ? 'border-amber-300 bg-gradient-to-b from-amber-50/70 to-white shadow-sm ring-1 ring-amber-300'
                                            : isTop2
                                                ? 'border-slate-300 bg-gradient-to-b from-slate-50 to-white shadow-sm'
                                                : isTop3
                                                    ? 'border-amber-200 bg-gradient-to-b from-orange-50/50 to-white shadow-sm'
                                                    : 'border-slate-200 bg-white shadow-sm';

                                        const medalBadge = isTop1
                                            ? '🥇'
                                            : isTop2
                                                ? '🥈'
                                                : isTop3
                                                    ? '🥉'
                                                    : `🎖️ #${emp.rank}`;

                                        return (
                                            <div
                                                key={emp.employee_id}
                                                className={`rounded-2xl p-3 border transition hover:shadow-md relative overflow-hidden flex flex-col justify-between ${cardBorder}`}
                                            >
                                                {/* Header thẻ: Huy chương & Tên */}
                                                <div className="flex items-start justify-between gap-1.5 pb-2 border-b border-slate-100">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <span className="text-xl shrink-0 select-none" title={`Hạng ${emp.rank}`}>
                                                            {medalBadge}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="text-xs font-black text-slate-900 tracking-tight leading-tight truncate" title={emp.full_name}>
                                                                {emp.short_name}
                                                            </div>
                                                            <div className="text-[9.5px] font-semibold text-slate-600 font-mono tabular-nums">
                                                                #{emp.employee_id}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {hasQdData && (
                                                        <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-900 text-[9.5px] font-black rounded shrink-0 tabular-nums">
                                                            {emp.contribution_rate}% ST
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Thông số chính */}
                                                <div className="py-2 space-y-1.5 tabular-nums">
                                                    {/* Doanh thu QĐ - Nổi bật nhất */}
                                                    {hasQdData && (
                                                        <div className="flex items-baseline justify-between">
                                                            <span className="text-[10px] font-extrabold text-slate-700">DTQĐ:</span>
                                                            <span className="text-sm font-black text-emerald-800 tracking-tight">
                                                                {formatValue(emp.revenue_qd)} <span className="text-[10px] font-bold text-emerald-700">tr</span>
                                                            </span>
                                                        </div>
                                                    )}

                                                    {/* DT Trả góp QĐ & % Tỷ trọng */}
                                                    {hasInstallmentRevenue && (
                                                        <div className="flex items-baseline justify-between text-[11px]">
                                                            <span className="text-slate-600 font-semibold">Trả góp QĐ:</span>
                                                            <span className="font-extrabold text-emerald-700">
                                                                {formatValue(emp.installment_revenue)} tr{hasInstallmentRate ? ` (${emp.installment_rate}%)` : ''}
                                                            </span>
                                                        </div>
                                                    )}

                                                    {/* Số lượng sản phẩm */}
                                                    {hasQuantityData && (
                                                        <div className="flex items-baseline justify-between text-[11px]">
                                                            <span className="text-slate-600 font-semibold">Số lượng:</span>
                                                            <span className="font-bold text-slate-800">
                                                                {emp.quantity} SP
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* ========================================================= */}
                        {/* D. PHẦN 2: TRỌNG TÂM NHẮC NHỞ & TĂNG TỐC KÉO SỐ (TỐI ƯU CÂN ĐỐI) */}
                        {/* ========================================================= */}
                        <div data-section="reminders" className="space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-5 bg-orange-500 rounded-full inline-block" aria-hidden="true" />
                                    <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                                        <Zap className="w-4 h-4 text-orange-600 shrink-0 fill-orange-600" aria-hidden="true" />
                                        <span>CẦN QUAN TÂM:</span>
                                    </h3>
                                </div>

                                {/* Nút chuyển đổi giao diện xem */}
                                <div
                                    data-export-ignore="true"
                                    role="group"
                                    aria-label="Kiểu hiển thị mục cần quan tâm"
                                    className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs"
                                >
                                    <button
                                        type="button"
                                        aria-pressed={reminderViewMode === 'CARDS'}
                                        onClick={() => setReminderViewMode('CARDS')}
                                        className={`px-2.5 py-1 min-h-[30px] rounded transition flex items-center gap-1 cursor-pointer font-bold ${reminderViewMode === 'CARDS' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700 hover:text-slate-900'
                                            }`}
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Thẻ</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-pressed={reminderViewMode === 'TABLE'}
                                        onClick={() => setReminderViewMode('TABLE')}
                                        className={`px-2.5 py-1 min-h-[30px] rounded transition flex items-center gap-1 cursor-pointer font-bold ${reminderViewMode === 'TABLE' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-700 hover:text-slate-900'
                                            }`}
                                    >
                                        <TableIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Bảng</span>
                                    </button>
                                </div>
                            </div>

                            {/* HIỂN THỊ DẠNG THẺ CHIP CÂN ĐỐI (FLEX-WRAP CHIPS) */}
                            {reminderViewMode === 'CARDS' ? (
                                <div className={`grid grid-cols-1 ${(hasQdData ? 1 : 0) + (zeroOrNegativeEmployees.length > 0 ? 1 : 0) + (hasInstallmentRate ? 1 : 0) >= 3
                                    ? 'sm:grid-cols-3'
                                    : (hasQdData ? 1 : 0) + (zeroOrNegativeEmployees.length > 0 ? 1 : 0) + (hasInstallmentRate ? 1 : 0) === 2
                                        ? 'sm:grid-cols-2'
                                        : 'sm:grid-cols-1'
                                    } gap-2.5 items-stretch`}>
                                    {/* CỘT 1: DTQĐ DƯỚI TRUNG BÌNH */}
                                    {hasQdData && (
                                        <div className="bg-gradient-to-b from-amber-50/70 to-white border border-amber-200 rounded-2xl p-3 flex flex-col justify-between shadow-sm space-y-2.5 min-h-[150px]">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-1.5 text-xs font-black text-amber-950 uppercase">
                                                        <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
                                                        <span>Dưới Trung Bình</span>
                                                    </div>
                                                    <span className="px-1.5 py-0.5 bg-amber-200 text-amber-950 text-[9.5px] font-black rounded shrink-0">
                                                        {belowAvgEmployees.length} bạn
                                                    </span>
                                                </div>
                                                <div className="text-[10.5px] text-amber-900 leading-snug">
                                                    Mức TB: <b className="text-amber-950 font-black tabular-nums">{formatValue(summary.avgRevenueQd)} tr</b>
                                                </div>
                                            </div>

                                            {/* Danh sách dạng chip gọn gàng */}
                                            <div className="flex-1 py-1">
                                                {belowAvgEmployees.length === 0 ? (
                                                    <div className="h-full flex items-center justify-center py-3 px-2 text-center text-[11px] font-bold text-emerald-800 bg-white/90 rounded-xl border border-emerald-200">
                                                        {summary.totalEmployees === 0 || summary.activeCount === 0
                                                            ? 'Chưa có nhân sự phát sinh số'
                                                            : (summary.zeroOrNegCount > 0 || zeroOrNegativeEmployees.length > 0)
                                                                ? '✨ NV có số đều đạt mức TB!'
                                                                : '✨ 100% nhân sự đều vượt mức TB!'}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1 content-start tabular-nums">
                                                        {belowAvgEmployees.map(emp => {
                                                            const diff = summary.avgRevenueQd - emp.revenue_qd;
                                                            return (
                                                                <div
                                                                    key={emp.employee_id}
                                                                    className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-amber-200 rounded-lg shadow-sm text-[11px] hover:border-amber-300 transition"
                                                                    title={`${emp.full_name}: Hiện có ${formatValue(emp.revenue_qd)} tr, còn thiếu ${formatValue(diff)} tr`}
                                                                >
                                                                    <span className="font-bold text-slate-900">{emp.short_name}</span>
                                                                    <span className="px-1 py-0.5 bg-amber-100 text-amber-950 rounded font-black text-[10px]">
                                                                        {formatValue(emp.revenue_qd)}
                                                                    </span>
                                                                    <span className="text-[9.5px] text-amber-800 font-semibold">
                                                                        (-{formatValue(diff)})
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* CỘT 2: DTQĐ <= 0 (CHƯA CÓ SỐ / ÂM) - CHỈ HIỂN THỊ KHI CÓ NHÂN SỰ CHƯA CÓ DOANH THU HOẶC ÂM SỐ */}
                                    {zeroOrNegativeEmployees.length > 0 && (
                                        <div className="bg-gradient-to-b from-rose-50/70 to-white border border-rose-200 rounded-2xl p-3 flex flex-col justify-between shadow-sm space-y-2.5 min-h-[150px]">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-1.5 text-xs font-black text-rose-950 uppercase">
                                                        <AlertCircle className="w-3.5 h-3.5 text-rose-700 shrink-0" aria-hidden="true" />
                                                        <span>Doanh thu bất ổn</span>
                                                    </div>
                                                    <span className="px-1.5 py-0.5 bg-rose-200 text-rose-950 text-[9.5px] font-black rounded shrink-0">
                                                        {zeroOrNegativeEmployees.length} bạn
                                                    </span>
                                                </div>
                                                <div className="text-[10.5px] text-rose-900 leading-snug">
                                                    Tập trung hơn - Cố gắng hơn
                                                </div>
                                            </div>

                                            {/* Danh sách dạng chip gọn gàng */}
                                            <div className="flex-1 py-1">
                                                <div className="flex flex-wrap gap-1 content-start tabular-nums">
                                                    {zeroOrNegativeEmployees.map(emp => (
                                                        <div
                                                            key={emp.employee_id}
                                                            className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-rose-200 rounded-lg shadow-sm text-[11px] hover:border-rose-300 transition"
                                                            title={`${emp.full_name}: ${emp.revenue_qd < 0 ? 'Bị âm do trả hàng' : 'Chưa có doanh thu'}`}
                                                        >
                                                            <span className="font-bold text-slate-900">{emp.short_name}</span>
                                                            <span className="px-1 py-0.5 bg-rose-100 text-rose-800 rounded font-black text-[10px]">
                                                                {formatValue(emp.revenue_qd)}
                                                            </span>
                                                            <span className="text-[9.5px] text-rose-700 font-bold">
                                                                {emp.revenue_qd < 0 ? '⚠️ Âm' : '🚨 Chậm'}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* CỘT 3: CÓ DT NHƯNG 0% TRẢ GÓP - CHỈ HIỂN THỊ KHI CÓ DỮ LIỆU TỶ TRỌNG TRẢ GÓP */}
                                    {hasInstallmentRate && (
                                        <div className="bg-gradient-to-b from-blue-50/70 to-white border border-blue-200 rounded-2xl p-3 flex flex-col justify-between shadow-sm space-y-2.5 min-h-[150px]">
                                            <div className="space-y-0.5">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-1.5 text-xs font-black text-blue-950 uppercase">
                                                        <CreditCard className="w-3.5 h-3.5 text-blue-700 shrink-0" aria-hidden="true" />
                                                        <span>0% Trả Góp</span>
                                                    </div>
                                                    <span className="px-1.5 py-0.5 bg-blue-200 text-blue-950 text-[9.5px] font-black rounded shrink-0">
                                                        {zeroInstallmentEmployees.length} bạn
                                                    </span>
                                                </div>
                                                <div className="text-[10.5px] text-blue-900 leading-snug">
                                                    Duyệt nhanh - Lãi suất thấp từ 0%
                                                </div>
                                            </div>

                                            {/* Danh sách dạng chip gọn gàng */}
                                            <div className="flex-1 py-1">
                                                {zeroInstallmentEmployees.length === 0 ? (
                                                    <div className="h-full flex items-center justify-center py-3 px-2 text-center text-[11px] font-bold text-emerald-800 bg-white/90 rounded-xl border border-emerald-200">
                                                        {summary.totalEmployees === 0 || summary.activeCount === 0
                                                            ? 'Chưa có nhân sự nào phát sinh doanh thu'
                                                            : '🎯 100% nhân sự đều có đơn trả góp!'}
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1 content-start tabular-nums">
                                                        {zeroInstallmentEmployees.map(emp => (
                                                            <div
                                                                key={emp.employee_id}
                                                                className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-blue-200 rounded-lg shadow-sm text-[11px] hover:border-blue-300 transition"
                                                                title={`${emp.full_name}: DTQĐ ${formatValue(emp.revenue_qd)} tr, chưa có hợp đồng trả góp`}
                                                            >
                                                                <span className="font-bold text-slate-900">{emp.short_name}</span>
                                                                <span className="px-1 py-0.5 bg-blue-100 text-blue-900 rounded font-black text-[10px]">
                                                                    0% TG
                                                                </span>
                                                                <span className="text-[9.5px] text-slate-600 font-semibold">
                                                                    ({formatValue(emp.revenue_qd)}tr)
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                /* HIỂN THỊ DẠNG BẢNG CHI TIẾT NHẮC NHỞ */
                                <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                                    <div className="overflow-x-auto max-h-64 overflow-y-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead className="bg-slate-100 text-slate-800 font-black uppercase text-[10px] tracking-wider sticky top-0 z-10">
                                                <tr>
                                                    <th className="py-2 px-2.5">Nhân Viên</th>
                                                    <th className="py-2 px-2.5 text-right">DTQĐ</th>
                                                    <th className="py-2 px-2.5 text-center">Tiêu Chí Nhắc Nhở</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 font-medium">
                                                {allShiftEmployees
                                                    .filter(e => e.is_below_avg || e.is_zero_or_negative || (hasInstallmentRate && e.is_zero_installment))
                                                    .map(emp => (
                                                        <tr key={emp.employee_id} className="hover:bg-slate-50 transition">
                                                            <td className="py-2 px-2.5 font-extrabold text-slate-900 text-[11.5px] whitespace-nowrap">
                                                                <div className="flex items-center gap-2 whitespace-nowrap">
                                                                    <span
                                                                        style={{ minWidth: `${maxIdLength + 2.2}ch`, width: `${maxIdLength + 2.2}ch` }}
                                                                        className="font-mono font-bold text-xs px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                                    >
                                                                        {emp.employee_id}
                                                                    </span>
                                                                    <span
                                                                        className="font-bold text-xs text-slate-900"
                                                                        title={`Mã NV: ${emp.employee_id} - ${cleanEmployeeName(emp.full_name)}`}
                                                                    >
                                                                        {getShortenedEmployeeName(emp.full_name)}
                                                                    </span>
                                                                </div>
                                                            </td>
                                                            <td className="py-2 px-2.5 text-right font-black text-slate-800 text-[11.5px] tabular-nums">
                                                                {formatValue(emp.revenue_qd)} tr
                                                            </td>
                                                            <td className="py-2 px-2.5 text-center">
                                                                <div className="flex items-center justify-center gap-1 flex-wrap">
                                                                    {emp.is_zero_or_negative && (
                                                                        <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded text-[9.5px] font-bold">
                                                                            Chưa có số
                                                                        </span>
                                                                    )}
                                                                    {emp.is_below_avg && !emp.is_zero_or_negative && (
                                                                        <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded text-[9.5px] font-bold">
                                                                            Dưới TB (-{formatValue(summary.avgRevenueQd - emp.revenue_qd)})
                                                                        </span>
                                                                    )}
                                                                    {hasInstallmentRate && emp.is_zero_installment && (
                                                                        <span className="px-1.5 py-0.5 bg-blue-100 text-blue-900 rounded text-[9.5px] font-bold">
                                                                            0% Trả góp
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* ========================================================= */}
                        {/* E. PHẦN 3: BẢNG CHI TIẾT SỐ LIỆU DOANH THU NHÂN VIÊN       */}
                        {/* ========================================================= */}
                        <div data-section="table" className="space-y-2.5">
                            {/* Thanh công cụ bảng: Lọc & Tìm kiếm */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-5 bg-blue-600 rounded-full inline-block" aria-hidden="true" />
                                    <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wide">
                                        BẢNG CHI TIẾT
                                    </h3>
                                    <span className="text-[11px] text-slate-600 font-bold tabular-nums">({displayTableRows.length}/{allShiftEmployees.length} bạn)</span>
                                </div>

                                <div data-export-ignore="true" className="flex flex-wrap items-center gap-2">
                                    {/* Bộ lọc danh mục */}
                                    <div
                                        role="group"
                                        aria-label="Lọc danh sách nhân viên"
                                        className="flex items-center bg-slate-100 p-0.5 rounded-xl text-[11px] font-bold border border-slate-200 flex-wrap gap-0.5"
                                    >
                                        <button
                                            type="button"
                                            aria-pressed={filterCategory === 'ALL'}
                                            onClick={() => setFilterCategory('ALL')}
                                            className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'ALL'
                                                ? 'bg-white text-slate-900 shadow-sm font-extrabold'
                                                : 'text-slate-700 hover:text-slate-900'
                                                }`}
                                        >
                                            Tất cả ({allShiftEmployees.length})
                                        </button>
                                        <button
                                            type="button"
                                            aria-pressed={filterCategory === 'ACTIVE_ONLY'}
                                            onClick={() => setFilterCategory('ACTIVE_ONLY')}
                                            className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'ACTIVE_ONLY'
                                                ? 'bg-white text-emerald-800 shadow-sm font-extrabold'
                                                : 'text-slate-700 hover:text-slate-900'
                                                }`}
                                        >
                                            Có số ({analyzedEmployees.length})
                                        </button>
                                        {hasQdData && (
                                            <>
                                                <button
                                                    type="button"
                                                    aria-pressed={filterCategory === 'TOP_30'}
                                                    onClick={() => setFilterCategory('TOP_30')}
                                                    className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'TOP_30'
                                                        ? 'bg-white text-amber-800 shadow-sm font-extrabold'
                                                        : 'text-slate-700 hover:text-slate-900'
                                                        }`}
                                                >
                                                    Top 30%
                                                </button>
                                                <button
                                                    type="button"
                                                    aria-pressed={filterCategory === 'BELOW_AVG'}
                                                    onClick={() => setFilterCategory('BELOW_AVG')}
                                                    className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'BELOW_AVG'
                                                        ? 'bg-white text-orange-800 shadow-sm font-extrabold'
                                                        : 'text-slate-700 hover:text-slate-900'
                                                        }`}
                                                >
                                                    Dưới TB
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            aria-pressed={filterCategory === 'ZERO_OR_NEG'}
                                            onClick={() => setFilterCategory('ZERO_OR_NEG')}
                                            className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'ZERO_OR_NEG'
                                                ? 'bg-white text-rose-800 shadow-sm font-extrabold'
                                                : 'text-slate-700 hover:text-slate-900'
                                                }`}
                                        >
                                            &le; 0đ
                                        </button>
                                        {hasInstallmentRate && (
                                            <button
                                                type="button"
                                                aria-pressed={filterCategory === 'ZERO_INSTALLMENT'}
                                                onClick={() => setFilterCategory('ZERO_INSTALLMENT')}
                                                className={`px-2.5 py-1 min-h-[30px] rounded-lg transition cursor-pointer ${filterCategory === 'ZERO_INSTALLMENT'
                                                    ? 'bg-white text-blue-800 shadow-sm font-extrabold'
                                                    : 'text-slate-700 hover:text-slate-900'
                                                    }`}
                                            >
                                                0% TG
                                            </button>
                                        )}
                                    </div>

                                    {/* Ô tìm kiếm */}
                                    <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 px-2.5 py-1.5 min-h-[32px] rounded-xl w-40 sm:w-48">
                                        <Search className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
                                        <input
                                            id="daily-emp-search"
                                            name="searchQuery"
                                            aria-label="Tìm kiếm nhân viên theo tên hoặc mã nhân viên"
                                            type="text"
                                            placeholder="Tìm tên / MSNV..."
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            className="bg-transparent text-[11px] outline-none w-full text-slate-800 placeholder-slate-500 font-medium"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Bảng dữ liệu chính - Tinh gọn cho Smartphone */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                                <div className="overflow-x-auto max-h-[600px] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-300">
                                    <table className="w-full text-left text-xs border-collapse" style={{ tableLayout: 'fixed', minWidth: tableMinWidth }}>
                                        <colgroup>
                                            <col style={{ width: '34px' }} />
                                            <col style={{ width: '54px' }} />
                                            <col style={{ minWidth: '130px' }} />
                                            {hasQuantityData && <col style={{ width: '36px' }} />}
                                            {hasQdData && (
                                                <>
                                                    <col style={{ width: '72px' }} />
                                                    <col style={{ width: '44px' }} />
                                                </>
                                            )}
                                            {hasInstallmentRevenue && <col style={{ width: '64px' }} />}
                                            {hasInstallmentRate && <col style={{ width: '44px' }} />}
                                            {hasReturnQdData && <col style={{ width: '68px' }} />}
                                        </colgroup>
                                        <thead className="sticky top-0 z-20 shadow-sm select-none">
                                            <tr className="bg-slate-900 text-white text-[10.5px] font-black uppercase h-9 tracking-wider">
                                                {/* STT */}
                                                <th
                                                    onClick={() => handleSort('rank')}
                                                    className="py-1.5 px-0.5 text-center cursor-pointer hover:bg-slate-800 border-r border-slate-800 transition"
                                                    title="Sắp xếp theo thứ hạng"
                                                >
                                                    <div className="flex items-center justify-center gap-0.5">
                                                        <span>STT</span>
                                                        <ArrowUpDown className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
                                                    </div>
                                                </th>

                                                {/* Phân loại & Huy hiệu */}
                                                <th className="py-1.5 px-0.5 text-center border-r border-slate-800">
                                                    Đ.GIÁ
                                                </th>

                                                {/* MSNV - Tên NV Rút Gọn */}
                                                <th
                                                    onClick={() => handleSort('name')}
                                                    className="py-1.5 px-2 cursor-pointer hover:bg-slate-800 border-r border-slate-800 transition"
                                                    title="Mã nhân viên và tên rút gọn"
                                                >
                                                    <div className="flex items-center gap-1">
                                                        <span>NHÂN VIÊN</span>
                                                        <ArrowUpDown className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
                                                    </div>
                                                </th>

                                                {/* Số Lượng (Nếu có) */}
                                                {hasQuantityData && (
                                                    <th
                                                        onClick={() => handleSort('qty')}
                                                        className="py-1.5 px-1 text-right cursor-pointer hover:bg-slate-800 border-r border-slate-800 transition"
                                                        title="Số lượng sản phẩm"
                                                    >
                                                        <div className="flex items-center justify-end gap-0.5">
                                                            <span>SL</span>
                                                            <ArrowUpDown className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
                                                        </div>
                                                    </th>
                                                )}

                                                {/* DTQĐ & % ST (Nếu có) */}
                                                {hasQdData && (
                                                    <>
                                                        <th
                                                            onClick={() => handleSort('qd')}
                                                            className="py-1.5 px-1.5 text-right bg-[#005a43] text-[#fde047] cursor-pointer hover:bg-[#004735] border-r border-[#004735] transition"
                                                            title="Doanh thu quy đổi (triệu đồng)"
                                                        >
                                                            <div className="flex items-center justify-end gap-0.5">
                                                                <span>DTQĐ</span>
                                                                <ArrowUpDown className="w-2.5 h-2.5 opacity-80" aria-hidden="true" />
                                                            </div>
                                                        </th>

                                                        <th className="py-1.5 px-1 text-right border-r border-slate-800" title="Tỷ trọng đóng góp vào doanh thu ST">
                                                            % ST
                                                        </th>
                                                    </>
                                                )}

                                                {/* DT Trả Góp QĐ (Nếu có) */}
                                                {hasInstallmentRevenue && (
                                                    <th
                                                        onClick={() => handleSort('installment')}
                                                        className="py-1.5 px-1.5 text-right cursor-pointer hover:bg-slate-800 border-r border-slate-800 transition"
                                                        title="DT Trả góp quy đổi (triệu đồng)"
                                                    >
                                                        <div className="flex items-center justify-end gap-0.5">
                                                            <span>T.Góp</span>
                                                            <ArrowUpDown className="w-2.5 h-2.5 opacity-70" aria-hidden="true" />
                                                        </div>
                                                    </th>
                                                )}

                                                {/* % Tỷ Trọng TG (Nếu có số liệu tỷ trọng bóc tách được) */}
                                                {hasInstallmentRate && (
                                                    <th className="py-1.5 px-1 text-right border-r border-slate-800" title="% Tỷ trọng trả góp">
                                                        % TG
                                                    </th>
                                                )}

                                                {/* DTQĐ Nhập trả (Nếu có) */}
                                                {hasReturnQdData && (
                                                    <th
                                                        onClick={() => handleSort('return_qd')}
                                                        className="py-1.5 px-1 text-right cursor-pointer hover:bg-slate-800 transition"
                                                        title="Doanh thu quy đổi nhập trả (triệu đồng)"
                                                    >
                                                        <div className="flex items-center justify-end gap-0.5">
                                                            <span className="leading-tight text-right">
                                                                <span className="block sm:inline">DTQĐ </span>
                                                                <span>N.trả</span>
                                                            </span>
                                                            <ArrowUpDown className="w-2.5 h-2.5 opacity-70 shrink-0" aria-hidden="true" />
                                                        </div>
                                                    </th>
                                                )}
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-100 font-medium text-xs tabular-nums">
                                            {displayTableRows.map((row) => {
                                                const isTop1 = row.rank === 1 && !row.is_zero_or_negative;
                                                const isTop2 = row.rank === 2 && !row.is_zero_or_negative;
                                                const isTop3 = row.rank === 3 && !row.is_zero_or_negative;
                                                const isTop30 = row.is_top_30;

                                                const rowBg = isTop1
                                                    ? 'bg-amber-50/40 hover:bg-amber-50'
                                                    : isTop2
                                                        ? 'bg-slate-50/50 hover:bg-slate-100'
                                                        : isTop3
                                                            ? 'bg-orange-50/30 hover:bg-orange-50'
                                                            : row.is_zero_or_negative
                                                                ? 'bg-rose-50/20 hover:bg-rose-50/40'
                                                                : 'hover:bg-slate-50';

                                                return (
                                                    <tr key={row.employee_id} className={`transition ${rowBg}`}>
                                                        {/* 1. STT */}
                                                        <td className="py-1.5 px-0.5 text-center font-bold text-slate-700 text-[11px] border-r border-slate-100">
                                                            {row.rank}
                                                        </td>

                                                        {/* 2. Huy hiệu */}
                                                        <td className="py-1.5 px-0.5 text-center border-r border-slate-100">
                                                            {isTop1 ? (
                                                                <span className="text-base select-none" title="Hạng 1 xuất sắc">🥇</span>
                                                            ) : isTop2 ? (
                                                                <span className="text-base select-none" title="Hạng 2 xuất sắc">🥈</span>
                                                            ) : isTop3 ? (
                                                                <span className="text-base select-none" title="Hạng 3 xuất sắc">🥉</span>
                                                            ) : isTop30 ? (
                                                                <span className="px-1 py-0.5 bg-amber-100 text-amber-950 text-[9px] font-black rounded">
                                                                    Top 30%
                                                                </span>
                                                            ) : row.is_zero_or_negative ? (
                                                                <span className="px-1 py-0.5 bg-rose-100 text-rose-800 text-[9px] font-bold rounded">
                                                                    &le; 0đ
                                                                </span>
                                                            ) : row.is_below_avg ? (
                                                                <span className="px-1 py-0.5 bg-amber-50 text-amber-900 border border-amber-200 text-[9px] font-bold rounded">
                                                                    &lt; TB
                                                                </span>
                                                            ) : (
                                                                <span className="px-1 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-bold rounded">
                                                                    &gt; TB
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* 3. MSNV - Tên rút gọn */}
                                                        <td className="py-1.5 px-2 border-r border-slate-100 whitespace-nowrap">
                                                            <div className="flex items-center gap-2 whitespace-nowrap">
                                                                <span
                                                                    style={{ minWidth: `${maxIdLength + 2.2}ch`, width: `${maxIdLength + 2.2}ch` }}
                                                                    className="font-mono font-bold text-xs px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 inline-block text-center leading-normal shrink-0"
                                                                >
                                                                    {row.employee_id}
                                                                </span>
                                                                <span
                                                                    className="font-bold text-xs text-slate-900 group-hover:text-blue-700 transition"
                                                                    title={`Mã NV: ${row.employee_id} - ${cleanEmployeeName(row.full_name)}`}
                                                                >
                                                                    {getShortenedEmployeeName(row.full_name)}
                                                                </span>
                                                            </div>
                                                        </td>

                                                        {/* 4. Số lượng (Nếu có) */}
                                                        {hasQuantityData && (
                                                            <td className="py-1.5 px-1 text-right font-bold text-slate-800 text-[11px] border-r border-slate-100">
                                                                {row.quantity}
                                                            </td>
                                                        )}

                                                        {/* 5. DTQĐ & % ST (Nếu có) */}
                                                        {hasQdData && (
                                                            <>
                                                                <td className="py-1.5 px-1.5 text-right bg-emerald-50/70 font-black text-emerald-800 text-xs border-r border-emerald-100">
                                                                    {formatValue(row.revenue_qd)}
                                                                </td>
                                                                <td className="py-1.5 px-1 text-right font-bold text-slate-700 text-[11px] border-r border-slate-100">
                                                                    {row.contribution_rate}%
                                                                </td>
                                                            </>
                                                        )}

                                                        {/* 8. DT Trả Góp (Nếu có) */}
                                                        {hasInstallmentRevenue && (
                                                            <td className="py-1.5 px-1.5 text-right font-extrabold text-slate-800 text-[11.5px] border-r border-slate-100">
                                                                {row.installment_revenue > 0 ? (
                                                                    <span className="text-purple-800">{formatValue(row.installment_revenue)}</span>
                                                                ) : (
                                                                    <span className="text-slate-600 font-medium">0</span>
                                                                )}
                                                            </td>
                                                        )}

                                                        {/* 9. % TG (Nếu có số liệu tỷ trọng bóc tách được) */}
                                                        {hasInstallmentRate && (
                                                            <td className="py-1.5 px-1 text-right font-bold text-[11px] border-r border-slate-100">
                                                                {row.installment_rate > 0 ? (
                                                                    <span className={row.installment_rate >= 30 ? 'text-emerald-800 font-black' : 'text-slate-700'}>
                                                                        {row.installment_rate}%
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-rose-700 font-bold">0%</span>
                                                                )}
                                                            </td>
                                                        )}

                                                        {/* 6b. DTQĐ Nhập trả (tr) (Nếu có) */}
                                                        {hasReturnQdData && (
                                                            <td className="py-1.5 px-1.5 text-right font-bold text-slate-800 text-[11.5px]">
                                                                {row.revenue_return_qd && row.revenue_return_qd !== 0 ? (
                                                                    <span className={row.revenue_return_qd > 0 ? "text-rose-700" : "text-amber-800"}>
                                                                        {formatValue(row.revenue_return_qd)}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-600 font-medium">0</span>
                                                                )}
                                                            </td>
                                                        )}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>

                                        {/* HÀNG TỔNG CỘNG CHÂN BẢNG */}
                                        <tfoot className="sticky bottom-0 bg-slate-900 text-white font-black text-xs z-20 shadow-sm select-none tabular-nums">
                                            <tr className="h-9">
                                                <td colSpan={3} className="py-1.5 px-2 text-center uppercase tracking-wider border-r border-slate-800 text-[10.5px]">
                                                    TỔNG ({displayTableRows.length} NV)
                                                </td>
                                                {hasQuantityData && (
                                                    <td className="py-1.5 px-1 text-right border-r border-slate-800 text-[11px]">
                                                        {summary.totalQuantity}
                                                    </td>
                                                )}
                                                {hasQdData && (
                                                    <>
                                                        <td className="py-1.5 px-1.5 text-right bg-[#005a43] text-[#fde047] text-xs border-r border-[#004735]">
                                                            {formatValue(summary.totalRevenueQd)}
                                                        </td>
                                                        <td className="py-1.5 px-1 text-right border-r border-slate-800 text-[11px]">
                                                            100%
                                                        </td>
                                                    </>
                                                )}
                                                {hasInstallmentRevenue && (
                                                    <td className="py-1.5 px-1.5 text-right text-purple-300 border-r border-slate-800 text-[11.5px]">
                                                        {formatValue(summary.totalInstallmentRevenue)}
                                                    </td>
                                                )}
                                                {hasInstallmentRate && (
                                                    <td className="py-1.5 px-1 text-right text-amber-300 border-r border-slate-800 text-[11px]">
                                                        {summary.avgInstallmentRate}%
                                                    </td>
                                                )}
                                                {/* TỔNG DTQĐ NHẬP TRẢ */}
                                                {hasReturnQdData && (
                                                    <td className="py-1.5 px-1.5 text-right font-black text-[11.5px] text-rose-300">
                                                        {formatValue(summary.totalRevenueReturnQd)}
                                                    </td>
                                                )}
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Quét OCR Báo Cáo BI Mobile */}
            <DailyEmployeeRevenueOcrModal
                isOpen={isOcrModalOpen}
                onClose={() => setIsOcrModalOpen(false)}
                availableStores={allowedStores}
                employeesDirectory={employees}
                defaultSelectedStore={selectedStore}
                defaultReportDate={reportDate}
                currentUserName={currentUser?.full_name || currentUser?.employee_id || 'Admin'}
                isAdmin={isAdmin}
                onApplyToReport={(records, appliedStore) => {
                    setRawText('');
                    setCustomRecords(records);
                    if (appliedStore && appliedStore !== selectedStore) {
                        setSelectedStore(appliedStore);
                    }
                    showToast(`Đã áp dụng ${records.length} nhân sự từ kết quả OCR vào báo cáo!`);
                }}
                onSaveToCloudSuccess={(session) => {
                    setRawText('');
                    setCloudSession(session);
                    setCustomRecords(session.records);
                    if (session.store_name && session.store_name !== selectedStore) {
                        setSelectedStore(session.store_name);
                    }
                    showToast('Đã lưu dữ liệu báo cáo nhân sự lên Cloud thành công!');
                }}
            />

            {/* Modal xem / sao chép SQL DDL (Chỉ dành cho Admin - Rule 12) */}
            {showSqlModal && isAdmin && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="daily-emp-sql-modal-title"
                    className="!mt-0 fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
                    data-export-ignore="true"
                >
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <div className="p-2 bg-emerald-50 rounded-xl text-emerald-700">
                                    <Database className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div>
                                    <h3 id="daily-emp-sql-modal-title" className="text-base font-black text-slate-900">Mã Lệnh SQL Khởi Tạo Bảng Database</h3>
                                    <p className="text-xs text-slate-600">Chạy câu lệnh này trong SQL Editor để kích hoạt lưu trữ Cloud</p>
                                </div>
                            </div>
                            <button
                                ref={sqlCloseBtnRef}
                                type="button"
                                aria-label="Đóng hộp thoại mã SQL"
                                onClick={() => setShowSqlModal(false)}
                                className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                            >
                                <X className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </div>

                        <div className="relative">
                            <pre className="bg-slate-900 text-emerald-300 font-mono text-xs p-4 rounded-2xl overflow-x-auto max-h-80 scrollbar-thin">
                                {DAILY_EMPLOYEE_REVENUE_SESSIONS_SQL}
                            </pre>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                            <span className="text-xs text-slate-600">Dành riêng cho Quản trị viên (Admin)</span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        navigator.clipboard.writeText(DAILY_EMPLOYEE_REVENUE_SESSIONS_SQL);
                                        setIsCopiedSql(true);
                                        setTimeout(() => setIsCopiedSql(false), 2000);
                                    }}
                                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                                >
                                    {isCopiedSql ? <Check className="w-4 h-4 text-emerald-200" aria-hidden="true" /> : <Copy className="w-4 h-4" aria-hidden="true" />}
                                    <span>{isCopiedSql ? 'Đã sao chép!' : 'Sao chép mã SQL'}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowSqlModal(false)}
                                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                                >
                                    Đóng
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
