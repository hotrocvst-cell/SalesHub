import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CampaignSummaryData } from './types';
import { buildCampaignSummaryFromSession, isEmployeeInStore, generateSmartRemarks } from './utils/campaignSummaryStorage';
import {
    fetchStores,
    fetchCampaignDictionary,
    fetchEmployeeCampaignTargets,
    fetchEmployees,
    type StoreItem,
    type CampaignDictItem,
    type EmployeeItem
} from '../../core/lib/storage';
import { formatDate, getShortStoreName, isStoreMatch, getYesterdayDateString, getCampaignLabel } from '../../core/lib/formatters';
import {
    syncAndFetchEmployeeDataSessions,
    type EmployeeDataSession
} from '../employee-cumulative/utils/sessionStorage';
import { getStoreOperatingConfig } from '../employee-performance/utils/performanceConfig';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useUserStoreFilter } from '../../shared/hooks/useUserStoreFilter';
import CampaignSummaryTable from './components/CampaignSummaryTable';
import CampaignRemarksModal from './components/CampaignRemarksModal';
import UnifiedReportStatusBar from '../../shared/components/report/UnifiedReportStatusBar';
import ReportActionButtons, { type AssessmentTemplate } from '../../shared/components/report/ReportActionButtons';
import {
    Sparkles,
    RefreshCw,
    Search,
    Store,
    Calendar,
    ArrowUpRight,
    FileSpreadsheet,
    AlertTriangle,
    Layers,
    CheckCircle2,
    Lock,
    X,
    ChevronDown
} from 'lucide-react';
import html2canvas from 'html2canvas';
import ExcelJS from 'exceljs';
import { calculate8KScale, buildReportImageFileName } from '../../shared/utils/exportImage';
import { GUEST_DEMO_STORE } from '../../core/lib/guestDemoStoreService';
import { fetchCampaignOffsets, type CampaignOffsetItem } from '../campaign-offset/services/campaignOffsetService';
import { fetchEmployeeBonuses, type EmployeeBonusItem } from '../../core/lib/employeeBonusService';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';

export default function CampaignSummaryPage() {
    const navigate = useNavigate();
    const reportRef = useRef<HTMLDivElement>(null);

    const { currentUser, canConfigure } = useAuth();
    const canManage = !currentUser?.is_guest && (canConfigure || ['ADMIN', 'QUAN_LY', 'TRUONG_CA'].includes(currentUser?.role || ''));
    const [selectedMonth, setSelectedMonth] = useState<number>(() => {
        if (currentUser?.is_guest) return 10;
        return new Date().getMonth() + 1;
    });
    const [selectedYear, setSelectedYear] = useState<number>(() => {
        if (currentUser?.is_guest) return 2026;
        return new Date().getFullYear();
    });
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [employees, setEmployees] = useState<EmployeeItem[]>([]);

    const [selectedStore, setSelectedStore] = useState<string>(() => {
        if (currentUser?.is_guest) {
            return GUEST_DEMO_STORE;
        }
        if (currentUser?.role === 'NHAN_VIEN' && currentUser.store_name) {
            return currentUser.store_name;
        }
        return 'all';
    });

    useEffect(() => {
        if (currentUser?.is_guest) {
            setSelectedMonth(10);
            setSelectedYear(2026);
            setSelectedStore(GUEST_DEMO_STORE);
        }
    }, [currentUser?.is_guest]);

    // Phân quyền ST theo tài khoản người dùng
    const { allowedStores, isLockedToSingleStore, canViewAllStores } = useUserStoreFilter(
        stores,
        selectedStore,
        setSelectedStore
    );

    const { canExportExcel } = useExcelExportPermission('/tong-hop-thi-dua');

    const [sessions, setSessions] = useState<EmployeeDataSession[]>([]);
    const [selectedSessionId, setSelectedSessionId] = useState<string>('');
    const [targetsMap, setTargetsMap] = useState<Record<string, Record<string, number>>>({});
    const [campaignDict, setCampaignDict] = useState<CampaignDictItem[]>([]);
    const [offsets, setOffsets] = useState<CampaignOffsetItem[]>([]);
    const [applyOffsets, setApplyOffsets] = useState<boolean>(true);
    const [bonuses, setBonuses] = useState<EmployeeBonusItem[]>([]);

    const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const [loading, setLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string>('');
    const [isRemarksModalOpen, setIsRemarksModalOpen] = useState<boolean>(false);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const toastTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        };
    }, []);

    const showToast = (message: string, type: 'success' | 'error' = 'success') => {
        setToast({ message, type });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
    };

    // 1. TẢI DỮ LIỆU TỪ HỆ THỐNG
    const loadSystemData = async () => {
        setLoading(true);
        setLoadError('');
        try {
            const [storesRes, dictRes, targetsRes, empsRes, offsetsRes, bonusesList] = await Promise.all([
                fetchStores(),
                fetchCampaignDictionary(),
                fetchEmployeeCampaignTargets(selectedMonth, selectedYear),
                fetchEmployees(),
                fetchCampaignOffsets(selectedStore, selectedMonth, selectedYear),
                fetchEmployeeBonuses({ month: selectedMonth, year: selectedYear })
            ]);

            if (storesRes.success) setStores(storesRes.data);
            if (dictRes.success && dictRes.data) setCampaignDict(dictRes.data);
            if (empsRes.success) setEmployees(empsRes.data);
            if (offsetsRes.success && offsetsRes.data) setOffsets(offsetsRes.data);
            else setOffsets([]);
            setBonuses(bonusesList || []);

            // Chuyển đổi chỉ tiêu thi đua sang bản đồ [empId][rawKey] = target
            const tMap: Record<string, Record<string, number>> = {};
            if (targetsRes.success && targetsRes.data) {
                targetsRes.data.forEach((row: any) => {
                    const empId = String(row.employee_id || '').trim();
                    const rawKey = String(row.raw_key || '').trim();
                    if (empId && rawKey) {
                        if (!tMap[empId]) tMap[empId] = {};
                        tMap[empId][rawKey] = Number(row.target_value) || 0;
                    }
                });
            }
            setTargetsMap(tMap);

            // 2. Lấy danh sách các phiên dữ liệu nhân viên đã cập nhật (tự động đồng bộ với Supabase Cloud)
            const allSessions = await syncAndFetchEmployeeDataSessions({
                month: selectedMonth,
                year: selectedYear
            });

            // Chỉ lấy các phiên có dữ liệu thi đua hoặc phiên REVENUE_CAMPAIGN / FULL_SYNC
            const validSessions = allSessions.filter(s =>
                (s.session_type === 'REVENUE_CAMPAIGN' || s.session_type === 'FULL_SYNC') &&
                s.records.length > 0 &&
                s.records.some(r => r.campaigns && Object.keys(r.campaigns).length > 0)
            );

            setSessions(validSessions);
        } catch (err: any) {
            console.error('Lỗi tải dữ liệu Tổng hợp thi đua:', err);
            setLoadError(err?.message || 'Không thể tải dữ liệu từ hệ thống. Vui lòng thử lại.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSystemData();
    }, [selectedMonth, selectedYear]);

    // Tự động làm mới dữ liệu khi người dùng cập nhật số liệu ở trang khác hoặc quay lại tab này
    useEffect(() => {
        const handleRefresh = () => {
            loadSystemData();
        };
        window.addEventListener('saleshub:records-updated', handleRefresh);
        window.addEventListener('saleshub:employee-sessions-updated', handleRefresh);
        window.addEventListener('focus', handleRefresh);
        return () => {
            window.removeEventListener('saleshub:records-updated', handleRefresh);
            window.removeEventListener('saleshub:employee-sessions-updated', handleRefresh);
            window.removeEventListener('focus', handleRefresh);
        };
    }, [selectedMonth, selectedYear]);

    // Tự động tải lại danh sách cấn trừ và điểm cộng khi đổi ST
    useEffect(() => {
        let isMounted = true;
        Promise.all([
            fetchCampaignOffsets(selectedStore, selectedMonth, selectedYear),
            fetchEmployeeBonuses({ month: selectedMonth, year: selectedYear, storesList: stores })
        ]).then(([offRes, bonusList]) => {
            if (isMounted) {
                if (offRes.success && offRes.data) {
                    setOffsets(offRes.data);
                } else {
                    setOffsets([]);
                }
                setBonuses(bonusList || []);
            }
        });
        return () => { isMounted = false; };
    }, [selectedStore, selectedMonth, selectedYear, stores]);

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

    // Danh sách phiên thi đua phù hợp theo ST đang chọn:
    // - Khi chọn ST A: hiển thị các phiên của ST A hoặc phiên cụm có chứa nhân viên của ST A
    // - Khi chọn Toàn cụm: tổng hợp phiên mới nhất của từng ST lên đầu
    const availableSessions = useMemo<EmployeeDataSession[]>(() => {
        if (selectedStore === 'all') {
            const storeMap = new Map<string, EmployeeDataSession>();
            sessions.forEach(s => {
                const st = s.store_name || '';
                if (st && st !== 'Toàn Cụm ST' && !storeMap.has(st)) {
                    storeMap.set(st, s);
                }
            });

            if (storeMap.size > 1) {
                const combinedRecords: any[] = [];
                let latestReportDate = '';
                let latestCreatedAt = '';
                let latestCreatedBy = '';

                storeMap.forEach((sess) => {
                    if (sess.report_date && (!latestReportDate || sess.report_date > latestReportDate)) {
                        latestReportDate = sess.report_date;
                    }
                    if (sess.created_at && (!latestCreatedAt || new Date(sess.created_at).getTime() > new Date(latestCreatedAt).getTime())) {
                        latestCreatedAt = sess.created_at;
                        latestCreatedBy = sess.created_by || '';
                    }
                    combinedRecords.push(...(sess.records || []));
                });

                const clusterSession: EmployeeDataSession = {
                    id: 'all_cluster_latest',
                    session_type: 'REVENUE_CAMPAIGN',
                    session_title: '✨ Toàn cụm: Tổng hợp các phiên mới nhất',
                    store_name: 'Toàn Cụm ST',
                    month: selectedMonth,
                    year: selectedYear,
                    report_date: latestReportDate || getYesterdayDateString(),
                    created_at: latestCreatedAt || (storeMap.values().next().value?.created_at) || new Date().toISOString(),
                    created_by: latestCreatedBy || (storeMap.values().next().value?.created_by) || '',
                    employee_count: combinedRecords.length,
                    total_revenue_actual: combinedRecords.reduce((sum, r) => sum + (r.revenue_actual || 0), 0),
                    total_revenue_qd: combinedRecords.reduce((sum, r) => sum + (r.revenue_qd || 0), 0),
                    total_work_hours: 0,
                    source_type: 'PASTE_TEXT',
                    records: combinedRecords
                };

                return [clusterSession, ...sessions];
            }

            return sessions;
        }

        // Lọc: Lấy các phiên của đúng ST được chọn, HOẶC phiên toàn cụm nếu có chứa nhân sự của ST này
        return sessions.filter(s => {
            if (isStoreMatch(s.store_name, selectedStore, stores)) return true;
            if (s.store_name === 'Toàn Cụm ST' || !s.store_name) {
                return (s.records || []).some(r => isEmployeeInStore(r.employee_id, selectedStore, empStoreMap, s.store_name, stores));
            }
            return false;
        });
    }, [sessions, selectedStore, stores, selectedMonth, selectedYear, empStoreMap]);

    // Khi danh sách phiên khả dụng thay đổi: Tự động chọn phiên mới nhất
    useEffect(() => {
        if (availableSessions.length > 0) {
            setSelectedSessionId(prev => {
                if (prev && availableSessions.some(s => s.id === prev)) {
                    return prev;
                }
                return availableSessions[0].id;
            });
        } else {
            setSelectedSessionId('');
        }
    }, [availableSessions]);

    // Xử lý khi người dùng chọn ST khác trên dropdown:
    // Lập tức chuyển sang phiên mới nhất của ST đó
    const handleStoreChange = (newStore: string) => {
        if (isLockedToSingleStore) return;
        setSelectedStore(newStore);
        const filtered = newStore === 'all'
            ? sessions
            : sessions.filter(s => {
                if (isStoreMatch(s.store_name, newStore, stores)) return true;
                if (s.store_name === 'Toàn Cụm ST' || !s.store_name) {
                    return (s.records || []).some(r => isEmployeeInStore(r.employee_id, newStore, empStoreMap, s.store_name, stores));
                }
                return false;
            });
        setSelectedSessionId(filtered[0]?.id || '');
    };

    // Phiên đang chọn để hiển thị báo cáo: Luôn tìm trong danh sách availableSessions
    const activeSession = useMemo(() => {
        if (availableSessions.length === 0) return null;
        if (!selectedSessionId) return availableSessions[0];
        return availableSessions.find(s => s.id === selectedSessionId) || availableSessions[0];
    }, [availableSessions, selectedSessionId]);

    // Cấu hình hoạt động shop (ngày trôi qua, tổng ngày)
    const operatingConfig = useMemo(() => {
        return getStoreOperatingConfig(
            selectedStore === 'all' ? 'ALL' : selectedStore,
            selectedMonth,
            selectedYear
        );
    }, [selectedStore, selectedMonth, selectedYear]);

    // 2. TÍNH TOÁN DỮ LIỆU BÁO CÁO THI ĐUA TỪ PHIÊN ĐÃ CẬP NHẬT
    // - Lọc kết quả nhân viên theo ST và chỉ chọn nhân viên có khai báo target
    // - Tổng số thi đua chỉ tính theo thi đua có target và theo ST
    const campaignData = useMemo<CampaignSummaryData | null>(() => {
        if (!activeSession) return null;

        // Xác định số ngày đã trôi qua dựa theo ngày của phiên dữ liệu hoặc cấu hình shop
        let passedDays = operatingConfig.passedDays;
        if (activeSession.report_date) {
            const parts = activeSession.report_date.split('-');
            if (parts.length === 3) {
                const dayFromSession = parseInt(parts[2], 10);
                if (!isNaN(dayFromSession) && dayFromSession > 0) {
                    passedDays = Math.min(dayFromSession, operatingConfig.operatingDays);
                }
            }
        }

        return buildCampaignSummaryFromSession(
            activeSession,
            targetsMap,
            campaignDict,
            passedDays,
            operatingConfig.operatingDays,
            {
                selectedStore,
                empStoreMap,
                storesList: stores,
                offsets,
                applyOffsets,
                bonuses,
                employees
            }
        );
    }, [activeSession, targetsMap, campaignDict, operatingConfig, selectedStore, empStoreMap, stores, offsets, applyOffsets, bonuses, employees]);

    // Lọc theo tìm kiếm nhân viên
    const filteredRows = useMemo(() => {
        if (!campaignData || !campaignData.rows || !Array.isArray(campaignData.rows)) return [];
        return campaignData.rows.filter(r => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchName = (r.full_name || '').toLowerCase().includes(q) || (r.display_name || '').toLowerCase().includes(q);
                const matchId = (r.employee_id || '').toLowerCase().includes(q);
                if (!matchName && !matchId) return false;
            }
            return true;
        });
    }, [campaignData, searchQuery]);

    // 3. XUẤT ẢNH BÁO CÁO SIÊU NÉT (4K - 8K ULTRA HD) TOÀN BỘ BẢNG
    const generateCanvas4K = async (): Promise<HTMLCanvasElement | null> => {
        if (!reportRef.current) return null;

        const originalEl = reportRef.current;
        const originalTable = originalEl.querySelector('table');
        if (!originalTable) return null;

        // Đảm bảo font chữ đã được tải xong 100% để đo đạc và vẽ chữ chuẩn
        if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
        }

        // 1. Tính toán chiều rộng thực tế cần thiết để hiển thị 100% tất cả các cột
        const ths = originalTable.querySelectorAll('thead th');
        let totalHeaderWidth = 0;
        ths.forEach(th => {
            const el = th as HTMLElement;
            totalHeaderWidth += Math.max(el.offsetWidth, el.scrollWidth, 90);
        });

        const tableContentWidth = Math.max(originalTable.scrollWidth, totalHeaderWidth);
        const targetWidth = Math.max(tableContentWidth + 48, 1400);

        // 2. Tạo container ảo ngoài màn hình (off-screen)
        const exportContainer = document.createElement('div');
        exportContainer.style.position = 'fixed';
        exportContainer.style.left = '-99999px';
        exportContainer.style.top = '0';
        exportContainer.style.zIndex = '-9999';
        exportContainer.style.width = `${targetWidth}px`;
        exportContainer.style.minWidth = `${targetWidth}px`;
        exportContainer.style.maxWidth = `${targetWidth}px`;
        exportContainer.style.backgroundColor = '#ffffff';
        exportContainer.style.overflow = 'visible';
        exportContainer.style.opacity = '1';

        // 3. Clone toàn bộ DOM của reportRef
        const clonedReport = originalEl.cloneNode(true) as HTMLElement;
        clonedReport.style.width = `${targetWidth}px`;
        clonedReport.style.minWidth = `${targetWidth}px`;
        clonedReport.style.maxWidth = `${targetWidth}px`;
        clonedReport.style.overflow = 'visible';
        clonedReport.style.height = 'auto';
        clonedReport.style.maxHeight = 'none';
        clonedReport.style.boxSizing = 'border-box';

        // Gỡ bỏ drop-shadow trên banner để tránh html2canvas làm đứt hoặc lệch chữ
        clonedReport.querySelectorAll<HTMLElement>('h1, h2, h3, [class*="drop-shadow"]').forEach(h => {
            h.style.filter = 'none';
            h.style.textShadow = '0 2px 4px rgba(0, 0, 0, 0.45)';
            h.style.lineHeight = '1.3';
            h.style.overflow = 'visible';
        });

        // 4. Xử lý các container cuộn: gỡ bỏ max-height và overflow để bung toàn bộ hàng và cột
        clonedReport.querySelectorAll<HTMLElement>('.overflow-hidden').forEach(el => {
            el.style.overflow = 'visible';
        });

        clonedReport.querySelectorAll<HTMLElement>('.overflow-x-auto, .overflow-y-auto, [class*="max-h-"]').forEach(el => {
            el.style.overflow = 'visible';
            el.style.overflowX = 'visible';
            el.style.overflowY = 'visible';
            el.style.maxHeight = 'none';
            el.style.height = 'auto';
            el.style.width = '100%';
            el.style.minWidth = '100%';
        });

        // 5. Đảm bảo bảng trong clone bung 100% độ rộng tự nhiên
        const clonedTable = clonedReport.querySelector('table');
        if (clonedTable) {
            clonedTable.style.width = '100%';
            clonedTable.style.minWidth = `${tableContentWidth}px`;
            clonedTable.style.tableLayout = 'auto';
        }

        // 6. Chuẩn hóa thead và toàn bộ th trong bảng:
        // Đảm bảo chữ cân giữa 100%, không bị cắt nửa trên/dưới do line-clamp hay flex lệch
        const clonedThead = clonedReport.querySelector('thead');
        if (clonedThead) {
            clonedThead.style.position = 'static';
            clonedThead.style.height = 'auto';
            clonedThead.style.overflow = 'visible';
        }

        clonedReport.querySelectorAll<HTMLElement>('th').forEach(th => {
            th.style.position = 'static';
            th.style.verticalAlign = 'middle';
            th.style.textAlign = 'center';
            th.style.height = '62px';
            th.style.minHeight = '62px';
            th.style.padding = '8px 4px';
            th.style.overflow = 'visible';
            th.style.boxSizing = 'border-box';
            th.style.lineHeight = '1.35';
        });

        // Ẩn toàn bộ icon mũi tên sắp xếp SVG trong tiêu đề cột để chữ cân giữa đối xứng tuyệt đối
        clonedReport.querySelectorAll<HTMLElement>('th svg').forEach(svg => {
            svg.style.display = 'none';
        });

        // Xử lý tất cả thẻ con bên trong th (div, span, p): gỡ bỏ line-clamp-2 và overflow: hidden
        clonedReport.querySelectorAll<HTMLElement>('th div, th span, th p').forEach(el => {
            el.style.overflow = 'visible';
            el.style.maxHeight = 'none';
            el.style.height = 'auto';
            el.style.webkitLineClamp = 'unset';
            el.style.webkitBoxOrient = 'unset';
            el.style.display = 'block';
            el.style.textAlign = 'center';
            el.style.lineHeight = '1.35';
            el.style.wordBreak = 'break-word';
            el.style.boxSizing = 'border-box';
        });

        // Gỡ bỏ position: sticky trên các cột bên trái trong tbody
        clonedReport.querySelectorAll<HTMLElement>('td.sticky, td[class*="sticky"]').forEach(td => {
            td.style.position = 'static';
            td.style.left = 'auto';
            td.style.top = 'auto';
            td.style.zIndex = 'auto';
            td.style.boxShadow = 'none';
        });

        // 7. Thay thế dropdown select bằng thẻ badge đẹp
        const clonedSelect = clonedReport.querySelector('select');
        if (clonedSelect) {
            const selectedText = clonedSelect.options[clonedSelect.selectedIndex]?.text || selectedCategoryFilter;
            const badge = document.createElement('div');
            badge.className = 'px-3.5 py-2 bg-[#0d9488] text-white text-xs font-black rounded-xl shadow-sm flex items-center gap-1.5';
            badge.textContent = `Ngành hàng: ${selectedText}`;
            clonedSelect.parentElement?.replaceWith(badge);
        }

        // 8. Ẩn/xóa các nút hành động & khối trạng thái dữ liệu trên ảnh báo cáo
        clonedReport.querySelectorAll<HTMLElement>('[data-export-ignore="true"], [data-html2canvas-ignore="true"], [data-freshness-bar="true"]').forEach(el => {
            el.remove();
        });

        // Đưa vào body để trình duyệt hoàn tất layout computation
        exportContainer.appendChild(clonedReport);
        document.body.appendChild(exportContainer);

        try {
            if (document.fonts?.ready) {
                await document.fonts.ready;
            }
            // Chờ browser layout engine hoàn tất tính toán font và vị trí
            await new Promise(resolve => {
                requestAnimationFrame(() => {
                    setTimeout(resolve, 100);
                });
            });

            // Tính toán scale chuẩn 8K với Auto-Safety Clamp bảo vệ bộ nhớ Canvas
            const exportScale = calculate8KScale(clonedReport, targetWidth);

            const canvas = await html2canvas(clonedReport, {
                scale: exportScale,
                width: targetWidth,
                windowWidth: targetWidth,
                scrollX: 0,
                scrollY: 0,
                backgroundColor: '#ffffff',
                useCORS: true,
                logging: false,
                allowTaint: true,
                ignoreElements: (el) =>
                    el.getAttribute('data-html2canvas-ignore') === 'true' ||
                    el.getAttribute('data-export-ignore') === 'true' ||
                    el.getAttribute('data-freshness-bar') === 'true'
            });

            return canvas;
        } finally {
            if (document.body.contains(exportContainer)) {
                document.body.removeChild(exportContainer);
            }
        }
    };

    const handleCopyImageToClipboard = async () => {
        setIsExporting(true);
        try {
            const canvas = await generateCanvas4K();
            if (!canvas) {
                showToast('Không thể tạo ảnh báo cáo!', 'error');
                setIsExporting(false);
                return;
            }

            canvas.toBlob(async blob => {
                try {
                    if (blob && navigator.clipboard && window.ClipboardItem) {
                        try {
                            await navigator.clipboard.write([
                                new ClipboardItem({ 'image/png': blob })
                            ]);
                            showToast('Đã sao chép toàn bộ bảng thi đua chuẩn 8K vào Clipboard! Nhấn Ctrl + V để dán ngay.');
                        } catch (err: any) {
                            console.error('Lỗi clipboard, tự động chuyển sang tải file:', err);
                            handleDownloadImage();
                        }
                    } else {
                        handleDownloadImage();
                    }
                } finally {
                    setIsExporting(false);
                }
            }, 'image/png', 1.0);
        } catch (e: any) {
            console.error('Lỗi sao chép ảnh:', e);
            setIsExporting(false);
            showToast('Không thể copy ảnh: ' + (e.message || e), 'error');
        }
    };

    const handleDownloadImage = async () => {
        if (!campaignData) return;
        setIsExporting(true);
        try {
            const canvas = await generateCanvas4K();
            if (!canvas) {
                showToast('Không thể tạo ảnh báo cáo!', 'error');
                return;
            }
            const imgData = canvas.toDataURL('image/png', 1.0);
            const a = document.createElement('a');
            a.href = imgData;
            a.download = buildReportImageFileName(
                'Tong_Hop_Thi_Dua',
                selectedStore,
                campaignData.date_display || `T${selectedMonth}_${selectedYear}`
            );
            a.click();
            showToast('Đã tải file ảnh toàn bộ bảng thi đua chuẩn 8K thành công!');
        } catch (e: any) {
            console.error('Lỗi tải ảnh:', e);
            showToast('Không thể tải ảnh: ' + (e.message || e), 'error');
        } finally {
            setIsExporting(false);
        }
    };

    // 4. XUẤT EXCEL MA TRẬN %DKHT CÁC THI ĐUA
    const handleExportExcel = async () => {
        if (!campaignData) return;
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Tong_Hop_Thi_Dua');

        const isPointsMode = campaignData.scoring_mode === 'POINTS';
        const headers = [
            'STT',
            'MSNV - Tên NV',
            isPointsMode ? 'Điểm Dự Kiến' : 'Dự Kiến Đạt',
            '%DKHT',
            ...campaignData.categories.map(c => getCampaignLabel(c, campaignDict))
        ];

        ws.addRow(headers);
        filteredRows.forEach(r => {
            const rowValues = [
                r.stt,
                r.display_name,
                isPointsMode ? `${r.achieved_points ?? 0}/${r.total_points ?? 0}` : `${r.achieved_count}/${r.total_count}`,
                `${r.achievement_rate}%`,
                ...campaignData.categories.map(c => `${r.campaign_rates[c] ?? 0}%`)
            ];
            ws.addRow(rowValues);
        });

        const buf = await wb.xlsx.writeBuffer();
        const blob = new Blob([buf], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `TongHop_ThiDua_NganhHang_${campaignData.date_display}.xlsx`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // 3 MẪU NHẬN XÉT THI ĐUA CHUẨN DÙNG CHUNG
    const assessmentTemplates = useMemo<AssessmentTemplate[]>(() => {
        if (!campaignData || !campaignData.rows || campaignData.rows.length === 0) {
            return [];
        }
        const analysis = generateSmartRemarks(campaignData, campaignDict);
        const storeLabel = selectedStore === 'all' ? 'Toàn Cụm ST' : selectedStore;

        // Mẫu 1: Tổng quan tiến độ & Ngành hàng mũi nhọn
        const m1Lines = [
            `📢 [TỔNG HỢP THI ĐUA: ${storeLabel.toUpperCase()}]`,
            `📅 Luỹ kế dự kiến đến: ${formatDate(campaignData.date_display)} (${campaignData.mode_label || 'DỰ KIẾN'})`,
            `🎯 Quy mô: ${campaignData.total_categories} ngành hàng • ${campaignData.rows.length} nhân sự`,
            `----------------------------------------`,
            `🌟 CÁC THI ĐUA MŨI NHỌN DẪN ĐẦU:`,
            ...(analysis.bestCategories.length > 0
                ? analysis.bestCategories.map(c => `• ${c.name}: ${c.passedCount}/${campaignData.rows.length} bạn đạt (${c.passRate}%)`)
                : ['• Đang cập nhật dữ liệu...']),
            `----------------------------------------`,
            `⚡ TRỌNG TÂM CẦN KÉO SỐ:`,
            ...(analysis.weakCategories.length > 0
                ? analysis.weakCategories.map(c => `• ${c.name}: ${c.under50Count} bạn chưa đạt`)
                : ['• Các ngành hàng đều đang bám sát tiến độ!']),
            `----------------------------------------`,
            `💪 Toàn đội tập trung tư vấn chéo để giữ vững nhịp độ hoàn thành!`
        ];

        // Mẫu 2: Top dẫn đầu & Cần tăng tốc
        const m2Lines = [
            `🏆 [VINH DANH TOP XUẤT SẮC & CẢNH BÁO TIẾN ĐỘ THI ĐUA]`,
            `🏢 ${storeLabel} • 📅 ${formatDate(campaignData.date_display)}`,
            `----------------------------------------`,
            `🥇 TOP NHÂN SỰ XUẤT SẮC DẪN ĐẦU:`,
            ...(analysis.topEmployees.length > 0
                ? analysis.topEmployees.map((t, idx) => `  ${idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} ${t.name}: dự kiến đạt ${t.achieved} (${t.rate}%)`)
                : ['• Chưa có dữ liệu']),
            `👏 Chúc mừng các bạn đã duy trì phong độ vượt trội!`,
            `----------------------------------------`,
            `🚨 NHÂN SỰ CẦN TĂNG TỐC VỀ ĐÍCH:`,
            ...(analysis.bottomEmployees.length > 0
                ? analysis.bottomEmployees.map(b => `  ⚠️ ${b.name}: dự kiến đạt ${b.achieved} (${b.rate}%)`)
                : ['• Toàn bộ nhân sự đều đạt chỉ tiêu!']),
            `👉 Các bạn cần tăng tốc chủ động gặp quản lý để được hỗ trợ kèm cặp!`
        ];

        // Mẫu 3: Chi tiết & Kế hoạch hành động
        const m3Lines = [
            `⚡ [KẾ HOẠCH HÀNH ĐỘNG HỐI SỐ & ĐỘT PHÁ THI ĐUA NGÀNH HÀNG]`,
            `🏢 ${storeLabel} • 📅 ${formatDate(campaignData.date_display)}`,
            `----------------------------------------`,
            `🎯 3 HÀNH ĐỘNG TRỌNG TÂM TOÀN ST:`,
            `1. Tập trung vào ngành hàng yếu: ${analysis.weakCategories.map(c => c.name).join(', ') || 'các nhóm hàng còn thiếu'}.`,
            `2. Nhân viên xuất sắc chia sẻ kinh nghiệm và hỗ trợ các bạn còn thiếu số.`,
            `3. Đôn đốc tư vấn trả góp và combo phụ kiện kèm theo mỗi đơn hàng.`,
            `----------------------------------------`,
            `🚀 Quyết tâm 100% nhân viên về đích tất cả các chương trình thi đua!`
        ];

        return [
            {
                id: 'template_overview',
                label: 'Mẫu 1: Tổng quan & Ngành hàng',
                description: 'Tóm tắt tiến độ, ngành hàng mũi nhọn và ngành hàng yếu',
                content: m1Lines.join('\n')
            },
            {
                id: 'template_ranking',
                label: 'Mẫu 2: Top & Tăng tốc',
                description: 'Vinh danh Top dẫn đầu và nhắc nhở nhân sự cần hỗ trợ',
                content: m2Lines.join('\n')
            },
            {
                id: 'template_action',
                label: 'Mẫu 3: Kế hoạch hành động',
                description: 'Kế hoạch hành động đột phá kéo số ngành hàng',
                content: m3Lines.join('\n')
            }
        ];
    }, [campaignData, campaignDict, selectedStore]);

    return (
        <div className="max-w-[1720px] mx-auto space-y-3 pb-12 font-sans">
            {/* Toast Thông Báo */}
            {toast && (
                <div role="status" aria-live="polite" className="fixed top-5 right-5 z-50 max-w-sm p-4 bg-slate-900 text-white rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs border border-slate-700">
                    {toast.type === 'error' ? (
                        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" aria-hidden="true" />
                    ) : (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                    <span className="font-semibold">{toast.message}</span>
                </div>
            )}

            {/* TẦNG 1: THANH TRẠNG THÁI THỐNG NHẤT TINH GỌN (QUY CHUẨN 10) */}
            <UnifiedReportStatusBar
                latestDataDate={campaignData?.report_date || activeSession?.report_date || availableSessions[0]?.report_date || campaignData?.date_display}
                expectedDate={getYesterdayDateString()}
                sessionTitle={activeSession?.session_title || availableSessions[0]?.session_title}
                lastUpdatedAt={activeSession?.created_at || availableSessions[0]?.created_at}
                lastUpdatedBy={activeSession?.created_by || availableSessions[0]?.created_by}
                storeName={selectedStore}
                actionUrl="/cap-nhat-nhan-vien-ocr"
                actionLabel="Cập nhật số liệu NV"
                canUpdate={canManage}
            />

            {/* Thanh công cụ lọc: Tháng/Năm, ST, Chọn Phiên, Tìm kiếm, Xuất Excel */}
            <div className="bg-white rounded-2xl p-3 sm:p-4 border border-slate-200 shadow-sm space-y-3 text-xs">
                {/* HÀNG 1: BỘ LỌC ST RIÊNG LẺ ĐẦU TIÊN (RULE 10 CONVENTION) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 min-w-0">
                    <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
                        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all w-full sm:w-auto min-w-0 max-w-full shadow-sm ${isLockedToSingleStore
                            ? 'bg-amber-50/90 border-amber-200 text-amber-900'
                            : 'bg-slate-50 border-slate-200 hover:border-emerald-400 text-slate-800'
                            }`}>
                            {isLockedToSingleStore ? (
                                <Lock className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                            ) : (
                                <Store className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                            )}
                            <label htmlFor="summary-store-select" className="text-slate-600 font-bold whitespace-nowrap shrink-0">ST:</label>
                            <select
                                id="summary-store-select"
                                name="summary_store_select"
                                value={selectedStore}
                                onChange={e => handleStoreChange(e.target.value)}
                                disabled={isLockedToSingleStore}
                                title={isLockedToSingleStore ? 'Tài khoản nhân viên được cố định theo ST đang làm việc' : undefined}
                                className={`bg-transparent text-xs font-black outline-none min-w-0 w-full flex-1 sm:min-w-[240px] truncate ${isLockedToSingleStore
                                    ? 'cursor-not-allowed text-amber-900'
                                    : 'cursor-pointer text-slate-900'
                                    }`}
                            >
                                {canViewAllStores && (
                                    <option value="all">Toàn Cụm ST</option>
                                )}
                                {allowedStores.map(s => (
                                    <option key={s.id || s.code} value={s.name}>{s.name} ({s.code})</option>
                                ))}
                            </select>
                            {isLockedToSingleStore && (
                                <span className="text-[10px] bg-amber-200/80 text-amber-800 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider shrink-0">
                                    Đã khóa
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* HÀNG 2: THỜI GIAN, PHIÊN & CÁC BỘ LỌC BỔ TRỢ */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {/* Chọn Tháng / Năm */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                            <Calendar className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                            <select
                                aria-label="Chọn tháng báo cáo"
                                value={selectedMonth}
                                onChange={e => setSelectedMonth(Number(e.target.value))}
                                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                            >
                                {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                    <option key={m} value={m}>Tháng {m}</option>
                                ))}
                            </select>
                            <span className="text-slate-400" aria-hidden="true">/</span>
                            <select
                                aria-label="Chọn năm báo cáo"
                                value={selectedYear}
                                onChange={e => setSelectedYear(Number(e.target.value))}
                                className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer"
                            >
                                {[2025, 2026, 2027].map(y => (
                                    <option key={y} value={y}>{y}</option>
                                ))}
                            </select>
                        </div>

                        {/* Chọn Phiên Đã Cập Nhật */}
                        {availableSessions.length > 0 && (
                            <div className="flex items-center gap-1.5 bg-blue-50/80 border border-blue-200 px-3 py-1.5 rounded-xl w-full sm:w-auto min-w-0 max-w-full">
                                <Layers className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                                <label htmlFor="summary-session-select" className="font-bold text-blue-900 shrink-0">Phiên:</label>
                                <select
                                    id="summary-session-select"
                                    name="summary_session_select"
                                    value={selectedSessionId}
                                    onChange={e => setSelectedSessionId(e.target.value)}
                                    className="bg-transparent text-xs font-bold text-blue-950 outline-none cursor-pointer min-w-0 w-full flex-1 sm:max-w-[260px] truncate"
                                >
                                    {availableSessions.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {selectedStore === 'all' && s.id !== 'all_cluster_latest' ? `[${getShortStoreName(s.store_name)}] ` : ''}
                                            {s.session_title} {s.report_date ? `(${formatDate(s.report_date)})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Nút Điều Hướng Sang Trang Cập Nhật Số Liệu NV */}
                        <button
                            type="button"
                            onClick={() => navigate('/cap-nhat-nhan-vien-ocr')}
                            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-sm"
                            title="Đi đến phân hệ Cập nhật số liệu NV để lưu phiên mới"
                        >
                            <span>Cập Nhật Số Liệu NV</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        {/* BẬT / TẮT ÁP DỤNG CẤN TRỪ THI ĐUA */}
                        {offsets.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setApplyOffsets(prev => !prev)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer border shadow-sm ${applyOffsets
                                    ? 'bg-purple-600 text-white border-purple-700 hover:bg-purple-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                                    }`}
                                title={applyOffsets ? 'Đang áp dụng cấn trừ. Nhấp để xem số liệu gốc chưa cấn trừ' : 'Đang xem số liệu gốc. Nhấp để áp dụng cấn trừ thi đua'}
                            >
                                <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${applyOffsets ? 'bg-white' : 'bg-slate-400'}`}
                                    aria-hidden="true"
                                />
                                <span>{applyOffsets ? `Sau cấn trừ (${offsets.length})` : `Số liệu gốc (${offsets.length} cấn)`}</span>
                            </button>
                        )}

                        {/* Nút Điều Hướng Sang Trang Quản Lý Cấn Trừ */}
                        <button
                            type="button"
                            onClick={() => navigate('/can-tru-thi-dua')}
                            className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-sm"
                            title="Đi đến trang Quản lý Cấn trừ thi đua"
                        >
                            <span>Cấn Trừ ({offsets.length})</span>
                            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>

                        {/* Nút Xuất Excel (Tuân thủ Quy chuẩn 9: Phân quyền xuất Excel) */}
                        {campaignData && canExportExcel && (
                            <button
                                type="button"
                                onClick={handleExportExcel}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border border-slate-200"
                            >
                                <FileSpreadsheet className="w-4 h-4 text-slate-600" aria-hidden="true" />
                                <span>Xuất Excel</span>
                            </button>
                        )}
                    </div>

                    <div className="flex items-center gap-2 w-full lg:w-auto min-w-0">
                        {/* Tìm kiếm nhân viên */}
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl flex-1 sm:flex-initial sm:w-60 min-w-0 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-500 transition">
                            <Search className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                            <input
                                type="text"
                                aria-label="Tìm nhân viên hoặc MSNV"
                                placeholder="Tìm nhân viên / MSNV..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="bg-transparent text-xs outline-none w-full min-w-0 text-slate-800 placeholder-slate-500 font-medium"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Xóa từ khóa tìm kiếm"
                                    className="text-slate-500 hover:text-slate-800 p-0.5 rounded shrink-0 cursor-pointer"
                                >
                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={loadSystemData}
                            disabled={loading}
                            className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 text-slate-700 transition cursor-pointer shrink-0 disabled:opacity-50"
                            title="Tải lại số liệu từ hệ thống"
                            aria-label="Tải lại số liệu từ hệ thống"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-600' : ''}`} aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>

            {loadError && (
                <div role="alert" className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-800">
                    <div className="flex items-center gap-2 font-semibold">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                        <span>{loadError}</span>
                    </div>
                    <button
                        type="button"
                        onClick={loadSystemData}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold self-start sm:self-auto cursor-pointer"
                    >
                        Thử lại
                    </button>
                </div>
            )}

            {/* TRẠNG THÁI ĐANG TẢI LẦN ĐẦU */}
            {loading && !campaignData ? (
                <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4 animate-pulse" aria-busy="true" aria-label="Đang tải tổng hợp thi đua">
                    <div className="h-24 rounded-2xl bg-emerald-900/15" />
                    <div className="space-y-2">
                        <div className="h-12 rounded-xl bg-slate-100" />
                        {Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="h-11 rounded-lg bg-slate-50 border border-slate-100" />
                        ))}
                    </div>
                </div>
            ) : !campaignData || availableSessions.length === 0 || campaignData.rows.length === 0 ? (
                /* TRƯỜNG HỢP 1: CHƯA CÓ PHIÊN DỮ LIỆU HOẶC KHÔNG CÓ NHÂN VIÊN NÀO CÓ TARGET TẠI ST NÀY */
                <div className="bg-white rounded-3xl border border-amber-200 p-8 sm:p-12 text-center shadow-sm space-y-4 max-w-3xl mx-auto my-8">
                    <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-sm">
                        <AlertTriangle className="w-8 h-8" aria-hidden="true" />
                    </div>

                    <div className="space-y-1.5">
                        <h3 className="text-base sm:text-lg font-black text-slate-900">
                            {availableSessions.length === 0
                                ? `Chưa Có Dữ Liệu Phiên Thi Đua Cho ST Này (Tháng ${selectedMonth}/${selectedYear})`
                                : 'Không Tìm Thấy Nhân Viên Có Khai Báo Target Tại ST Này'}
                        </h3>
                        <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                            {availableSessions.length === 0
                                ? `Tại ST "${selectedStore === 'all' ? 'Toàn Cụm' : selectedStore}", chưa có phiên dữ liệu Doanh thu & Thi đua nào được cập nhật cho Tháng ${selectedMonth}/${selectedYear}. Vui lòng vào phân hệ Cập nhật số liệu NV để lưu phiên Doanh thu & Thi đua trước khi xem bảng báo cáo.`
                                : `Tại ST "${selectedStore === 'all' ? 'Toàn Cụm' : selectedStore}", chưa có nhân sự nào được khai báo chỉ tiêu thi đua (target) cho Tháng ${selectedMonth}/${selectedYear}. Theo quy định, báo cáo chỉ hiển thị nhân sự có khai báo target và tổng thi đua có target.`}
                        </p>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate('/cap-nhat-nhan-vien-ocr')}
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black transition cursor-pointer inline-flex items-center gap-2 shadow-sm"
                        >
                            <span>Cập Nhật Số Liệu NV</span>
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => navigate('/muc-tieu-nhan-vien')}
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition cursor-pointer inline-flex items-center gap-2 shadow-sm"
                        >
                            <span>Khai Báo Mục Tiêu NV</span>
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            ) : (
                /* TRƯỜNG HỢP 2: CÓ DỮ LIỆU TỪ PHIÊN HỆ THỐNG -> HIỂN THỊ BẢNG CHUẨN XÁC THEO ẢNH */
                <div ref={reportRef} data-report-table="true" className="space-y-3 bg-white p-2.5 sm:p-4 rounded-3xl border border-slate-200 shadow-sm font-avo">
                    {/* 1. HEADER BANNER XANH LỤC ĐẬM ĐỈNH CAO VỚI CHỮ VÀNG GOLD */}
                    <div className="rounded-2xl p-4 sm:p-6 bg-gradient-to-b from-[#005a43] to-[#004735] text-white shadow-md relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-4">
                        {/* Hiệu ứng nền */}
                        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fde047_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

                        {/* Vùng Tiêu Đề Trung Tâm */}
                        <div className="text-center md:text-left z-10 space-y-1 mx-auto md:mx-0">
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#fde047] tracking-wider uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                                TỔNG HỢP THI ĐUA
                            </h1>
                            <div className="text-xs sm:text-sm font-bold text-amber-200/95 tracking-wide flex flex-wrap items-center justify-center md:justify-start gap-1.5">
                                <span>Lũy kế dự kiến đến ngày:</span>
                                <span className="font-mono tabular-nums text-white font-extrabold">{formatDate(campaignData.date_display)}</span>
                                <span className="text-amber-300" aria-hidden="true">||</span>
                                <span className="text-[#fde047] font-black">{campaignData.mode_label || 'DỰ KIẾN'}</span>
                                {campaignData.offsets_applied && (campaignData.offset_count ?? 0) > 0 && (
                                    <span className="ml-1 px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-black tracking-wide border border-purple-300 shadow-sm inline-flex items-center gap-1">
                                        <Layers className="w-3 h-3" aria-hidden="true" />
                                        <span>ĐÃ CẤN TRỪ ({campaignData.offset_count} LƯỢT)</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Các Nút Tác Vụ Góc Phải */}
                        <div className="flex items-center gap-2.5 z-10 flex-wrap justify-center">
                            {/* 1. Dropdown "TẤT CẢ NH" */}
                            <div className="relative">
                                <select
                                    aria-label="Lọc theo nhóm ngành hàng"
                                    value={selectedCategoryFilter}
                                    onChange={e => setSelectedCategoryFilter(e.target.value)}
                                    className="px-3.5 py-2 bg-[#0d9488] hover:bg-[#0f766e] text-white text-xs font-black rounded-xl appearance-none cursor-pointer pr-8 transition shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                                >
                                    <option value="ALL">TẤT CẢ NH</option>
                                    {campaignData.categories.map(c => (
                                        <option key={c} value={c}>{getCampaignLabel(c, campaignDict)}</option>
                                    ))}
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-white absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                            </div>

                            {/* Cụm button hành động chuẩn dùng chung: Nhận xét 3 mẫu, Xuất ảnh, Copy ảnh */}
                            <ReportActionButtons
                                onExportImage={handleDownloadImage}
                                onCopyImage={handleCopyImageToClipboard}
                                isExporting={isExporting}
                                isCopyingImage={isExporting}
                                assessmentTemplates={assessmentTemplates}
                                reportTitle="Tổng Hợp Thi Đua Ngành Hàng"
                                periodLabel={campaignData.date_display}
                                storeName={selectedStore === 'all' ? 'Toàn Cụm' : selectedStore}
                                exportLabel="Tải Ảnh"
                                copyLabel="Copy Ảnh"
                            />
                        </div>
                    </div>

                    {/* 2. MẪU BẢNG: STT, MSNV - TÊN NV VIẾT TẮT, DỰ KIẾN ĐẠT/TỔNG, %DKHT, TÊN CÁC THI ĐUA VIẾT TẮT */}
                    <CampaignSummaryTable
                        rows={filteredRows}
                        categories={campaignData.categories}
                        selectedCategoryFilter={selectedCategoryFilter}
                        campaignDict={campaignDict}
                        searchQuery={searchQuery}
                        onClearSearch={() => setSearchQuery('')}
                    />
                </div>
            )}

            {/* Modal Nhận Xét & Phân Tích Thông Minh */}
            {campaignData && (
                <CampaignRemarksModal
                    isOpen={isRemarksModalOpen}
                    onClose={() => setIsRemarksModalOpen(false)}
                    data={campaignData}
                    campaignDict={campaignDict}
                />
            )}
        </div>
    );
}
