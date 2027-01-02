import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    fetchStores,
    fetchEmployees,
    fetchEmployeeRevenueTargets,
    fetchCampaignDictionary,
    fetchEmployeeCampaignTargets,
    type StoreItem,
    type EmployeeItem,
    type CampaignDictItem
} from '../../core/lib/storage';
import {
    syncAndFetchEmployeeDataSessions,
    type EmployeeDataSession
} from '../employee-cumulative/utils/sessionStorage';
import {
    getStoreOperatingConfig,
    getTopBotConfig,
    getShortenedEmployeeName,
    syncPerformanceConfigsFromCloud,
    type TopBotConfig
} from '../employee-performance/utils/performanceConfig';
import {
    getStoreCampaignScoreConfig,
    getCampaignPoints,
    syncStoreCampaignScoresFromCloud,
    type StoreCampaignScoreConfig
} from '../../core/lib/storeCampaignScoreService';
import { resolveCanonicalCampaign, normalizeCampaignToken } from '../campaign-summary/utils/campaignSummaryStorage';
import { getYesterdayDateString, isStoreMatch, getShortStoreName } from '../../core/lib/formatters';
import { isGuestDemoStore, GUEST_DEMO_STORE } from '../../core/lib/guestDemoStoreService';
import { useAuth } from '../../shared/contexts/AuthContext';
import { useUserStoreFilter } from '../../shared/hooks/useUserStoreFilter';
import { useExcelExportPermission } from '../../shared/hooks/useExcelExportPermission';
import UnifiedReportStatusBar from '../../shared/components/report/UnifiedReportStatusBar';
import PerformanceConfigModal from '../employee-performance/components/PerformanceConfigModal';
import EmployeeRankingKpiCards from './components/EmployeeRankingKpiCards';
import EmployeeRankingTable, { type SortField } from './components/EmployeeRankingTable';
import EmployeeRankingAssessmentModal from './components/EmployeeRankingAssessmentModal';
import ReportActionButtons from '../../shared/components/report/ReportActionButtons';
import {
    fetchEmployeeRankingAssessment,
    type EmployeeRankingAssessmentData
} from './services/employeeRankingAssessmentService';
import {
    fetchEmployeeRescueConfig,
    evaluateEmployeeRescue,
    getDefaultRescueConfig,
    type EmployeeRescueConfig
} from './services/employeeRescueService';
import {
    fetchCampaignOffsets,
    type CampaignOffsetItem
} from '../campaign-offset/services/campaignOffsetService';
import {
    fetchEmployeeBonuses,
    type EmployeeBonusItem
} from '../../core/lib/employeeBonusService';
import {
    fetchEmployeeStoreAssignments,
    buildStoreAssignmentCandidates,
    type EmployeeStoreAssignment
} from '../../core/lib/employeeStoreAssignmentService';
import EmployeeVisibilityChecklistModal from '../../shared/components/report/EmployeeVisibilityChecklistModal';
import EmployeeRescueConfigModal from './components/EmployeeRescueConfigModal';
import type { EmployeeRankingRow, EmployeeRankingSummary } from './types';
import {
    Trophy,
    Calendar,
    Store,
    Search,
    Download,
    Camera,
    Copy,
    RefreshCw,
    Filter,
    Settings,
    ArrowUpDown,
    CheckCircle2,
    Users,
    Award,
    HelpCircle,
    ChevronDown,
    MessageSquare,
    Edit3,
    Eye,
    EyeOff,
    ShieldCheck,
    Shuffle
} from 'lucide-react';
import ExcelJS from 'exceljs';
import html2canvas from 'html2canvas';
import { calculate8KScale, buildReportImageFileName } from '../../shared/utils/exportImage';

export default function EmployeeRankingSummaryPage() {
    const navigate = useNavigate();
    const { currentUser, canConfigure } = useAuth();
    const isGuest = Boolean(currentUser?.is_guest);
    const isAdmin = currentUser?.role === 'ADMIN';
    const canManage = !isGuest && (canConfigure || ['ADMIN', 'QUAN_LY', 'TRUONG_CA'].includes(currentUser?.role || ''));
    const reportRef = useRef<HTMLDivElement>(null);

    // 1. STATE BỘ LỌC CƠ BẢN
    const [stores, setStores] = useState<StoreItem[]>([]);
    const [selectedStore, setSelectedStore] = useState<string>('all');

    // Phân quyền theo ST
    const { allowedStores, isLockedToSingleStore, canViewAllStores } = useUserStoreFilter(
        stores,
        selectedStore,
        setSelectedStore
    );

    // Kiểm tra quyền xuất file Excel (Rule 9)
    const { canExportExcel } = useExcelExportPermission('/tong-hop-xep-hang-nhan-vien');

    const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [filterCategory, setFilterCategory] = useState<'ALL' | 'TOP_REV' | 'BOT_REV' | 'TOP_EMU' | 'BOT_EMU' | 'RESCUED' | 'BOT_WARNING'>('ALL');
    const [displayUnit, setDisplayUnit] = useState<'MILLION' | 'BILLION'>('MILLION');

    // MẶC ĐỊNH SẮP XẾP THEO XẾP HẠNG DOANH THU (REVENUE_RANK)
    const [sortField, setSortField] = useState<SortField>('REVENUE_RANK');
    const [sortAsc, setSortAsc] = useState<boolean>(true); // rank 1 -> rank n

    // 2. STATE DỮ LIỆU CỐT LÕI
    const [employees, setEmployees] = useState<EmployeeItem[]>([]);
    const [revenueTargets, setRevenueTargets] = useState<Record<string, number>>({});
    const [campaignTargets, setCampaignTargets] = useState<Record<string, Record<string, number>>>({});
    const [campaignDict, setCampaignDict] = useState<CampaignDictItem[]>([]);
    const [latestSession, setLatestSession] = useState<EmployeeDataSession | null>(null);
    const [validSessions, setValidSessions] = useState<EmployeeDataSession[]>([]);

    // Cấu hình TOP/BOT & Shop
    const [topBotConfig, setTopBotConfig] = useState<TopBotConfig>(() =>
        getTopBotConfig(selectedStore === 'all' ? 'ALL' : selectedStore)
    );
    const [operatingConfig, setOperatingConfig] = useState(() =>
        getStoreOperatingConfig(selectedStore === 'all' ? 'ALL' : selectedStore, selectedMonth, selectedYear)
    );

    // Cấu hình tiêu chí cứu & Chế độ đặc thù
    const [rescueConfig, setRescueConfig] = useState<EmployeeRescueConfig>(() =>
        getDefaultRescueConfig(selectedStore, selectedMonth, selectedYear)
    );
    const [isRescueModalOpen, setIsRescueModalOpen] = useState<boolean>(false);

    // Cấn trừ thi đua cuối tháng
    const [campaignOffsets, setCampaignOffsets] = useState<CampaignOffsetItem[]>([]);
    const [bonuses, setBonuses] = useState<EmployeeBonusItem[]>([]);

    // Checklist NV hiển thị theo ST (Cloud-first)
    const [allEmployees, setAllEmployees] = useState<EmployeeItem[]>([]);
    const [storeAssignments, setStoreAssignments] = useState<EmployeeStoreAssignment[]>([]);
    const [assignmentsTableReady, setAssignmentsTableReady] = useState<boolean>(true);
    const [assignmentsStorageType, setAssignmentsStorageType] = useState<'cloud' | 'local'>('cloud');
    const [isVisibilityModalOpen, setIsVisibilityModalOpen] = useState<boolean>(false);

    const [scoreConfigsVersion, setScoreConfigsVersion] = useState<number>(0);

    // State Nhận xét tóm tắt kết quả
    const [assessmentData, setAssessmentData] = useState<EmployeeRankingAssessmentData | null>(null);
    const [showAssessment, setShowAssessment] = useState<boolean>(true);
    const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState<boolean>(false);

    const [loading, setLoading] = useState<boolean>(true);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);
    const [toastMessage, setToastMessage] = useState<string>('');

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 3500);
    };

    // Cập nhật cấu hình khi đổi store/tháng/năm
    const refreshConfigs = () => {
        const targetStore = selectedStore === 'all' ? 'ALL' : selectedStore;
        setOperatingConfig(getStoreOperatingConfig(targetStore, selectedMonth, selectedYear));
        setTopBotConfig(getTopBotConfig(targetStore));
        setScoreConfigsVersion(v => v + 1);
    };

    useEffect(() => {
        refreshConfigs();
    }, [selectedStore, selectedMonth, selectedYear]);

    // 3. TẢI TOÀN BỘ DỮ LIỆU
    const loadAllData = async () => {
        setLoading(true);

        // Đồng bộ cấu hình TOP/BOT và Cấu hình Điểm thi đua từ Cloud Supabase
        try {
            await Promise.allSettled([
                syncPerformanceConfigsFromCloud(),
                syncStoreCampaignScoresFromCloud()
            ]);
            refreshConfigs();
        } catch { }

        try {
            const targetStoreParam = isGuest
                ? GUEST_DEMO_STORE
                : (selectedStore === 'all' ? undefined : selectedStore);

            const [storesRes, empsRes, allEmpsRes, assignmentsRes, revTargetsRes, campTargetsRes, dictRes, allSessions, rescueCfg, , offsetsRes, bonusesList] = await Promise.all([
                fetchStores(),
                fetchEmployees(targetStoreParam),
                fetchEmployees(),
                fetchEmployeeStoreAssignments(selectedStore, selectedMonth, selectedYear),
                fetchEmployeeRevenueTargets(selectedMonth, selectedYear),
                fetchEmployeeCampaignTargets(selectedMonth, selectedYear),
                fetchCampaignDictionary(),
                syncAndFetchEmployeeDataSessions({
                    month: selectedMonth,
                    year: selectedYear,
                    storeName: targetStoreParam
                }),
                fetchEmployeeRescueConfig(selectedStore, selectedMonth, selectedYear),
                syncStoreCampaignScoresFromCloud(selectedMonth, selectedYear),
                fetchCampaignOffsets(selectedStore, selectedMonth, selectedYear),
                fetchEmployeeBonuses({ month: selectedMonth, year: selectedYear })
            ]);

            if (storesRes.success) setStores(storesRes.data);
            if (empsRes.success) setEmployees(empsRes.data);
            if (allEmpsRes.success) setAllEmployees(allEmpsRes.data);
            setStoreAssignments(assignmentsRes.data || []);
            setAssignmentsTableReady(assignmentsRes.tableReady);
            setAssignmentsStorageType(assignmentsRes.storageType);
            if (dictRes.success && dictRes.data) setCampaignDict(dictRes.data);
            setRescueConfig(rescueCfg);
            if (offsetsRes.success && offsetsRes.data) setCampaignOffsets(offsetsRes.data);
            setBonuses(bonusesList || []);

            // Chuyển đổi target doanh thu sang Map theo Mã NV (chuẩn hóa về triệu đồng)
            const rTargetMap: Record<string, number> = {};
            if (revTargetsRes.success && revTargetsRes.data) {
                if (Array.isArray(revTargetsRes.data)) {
                    revTargetsRes.data.forEach((r: any) => {
                        if (r && r.employee_id != null) {
                            const rawTarget = Number(r.target_revenue) || 0;
                            const key = String(r.employee_id).trim();
                            rTargetMap[key] = rawTarget >= 100_000 ? Math.round(rawTarget / 1_000_000) : rawTarget;
                        }
                    });
                } else if (typeof revTargetsRes.data === 'object') {
                    Object.entries(revTargetsRes.data).forEach(([k, v]) => {
                        const rawTarget = Number(v) || 0;
                        rTargetMap[k.trim()] = rawTarget >= 100_000 ? Math.round(rawTarget / 1_000_000) : rawTarget;
                    });
                }
            }
            setRevenueTargets(rTargetMap);

            // Chuyển đổi target thi đua sang Map [empId][rawKey] = target
            const cTargetMap: Record<string, Record<string, number>> = {};
            if (campTargetsRes.success && campTargetsRes.data) {
                campTargetsRes.data.forEach((row: any) => {
                    const empId = String(row.employee_id || '').trim();
                    const rawKey = String(row.raw_key || '').trim();
                    if (empId && rawKey) {
                        if (!cTargetMap[empId]) cTargetMap[empId] = {};
                        cTargetMap[empId][rawKey] = Number(row.target_value) || 0;
                    }
                });
            }
            setCampaignTargets(cTargetMap);

            // Lọc các phiên hợp lệ theo đúng phân quyền và chế độ xem
            const currentStoresList = storesRes.data || stores;
            const revSessions = allSessions.filter(sess => {
                if (sess.session_type !== 'REVENUE_CAMPAIGN' && sess.session_type !== 'FULL_SYNC') {
                    return false;
                }
                const isDemo = isGuestDemoStore(sess.store_name);
                if (isGuest) return isDemo;
                if (isDemo) return false;

                if (selectedStore === 'all') {
                    if (isAdmin) return true;
                    return allowedStores.some(s => isStoreMatch(s.name, sess.store_name, currentStoresList));
                }
                return isStoreMatch(sess.store_name, selectedStore, currentStoresList);
            });

            setValidSessions(revSessions);

            const newest = revSessions.slice().sort((a, b) =>
                (b.report_date || '').localeCompare(a.report_date || '') ||
                (b.created_at || '').localeCompare(a.created_at || '')
            )[0] || null;
            setLatestSession(newest);

            // Tải nhận xét tóm tắt xếp hạng nhân viên của kỳ này
            try {
                const assess = await fetchEmployeeRankingAssessment(selectedStore, selectedMonth, selectedYear);
                setAssessmentData(assess);
                if (assess && assess.show_on_report !== undefined) {
                    setShowAssessment(assess.show_on_report);
                }
            } catch { }

        } catch (error) {
            console.error('Lỗi khi tải dữ liệu xếp hạng nhân viên:', error);
            showToast('⚠️ Không thể tải dữ liệu mới nhất!');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAllData();
    }, [selectedStore, selectedMonth, selectedYear]);

    // Tự động làm mới dữ liệu khi người dùng cập nhật số liệu ở trang khác hoặc quay lại tab này
    useEffect(() => {
        const handleRefresh = () => {
            loadAllData();
        };
        window.addEventListener('saleshub:records-updated', handleRefresh);
        window.addEventListener('saleshub:employee-sessions-updated', handleRefresh);
        window.addEventListener('focus', handleRefresh);
        return () => {
            window.removeEventListener('saleshub:records-updated', handleRefresh);
            window.removeEventListener('saleshub:employee-sessions-updated', handleRefresh);
            window.removeEventListener('focus', handleRefresh);
        };
    }, [selectedStore, selectedMonth, selectedYear]);

    // 4. BẢN ĐỒ NHÂN VIÊN -> ST & MAP DỮ LIỆU TỪ PHIÊN
    const empStoreMap = useMemo(() => {
        const map: Record<string, string> = {};
        employees.forEach(e => {
            if (e.employee_id) map[e.employee_id.trim()] = e.store_name || '';
        });
        return map;
    }, [employees]);

    // Thu thập bản đồ số liệu doanh thu & thi đua của nhân viên từ các phiên hợp lệ mới nhất
    const sessionRecordsMap = useMemo(() => {
        const map: Record<string, any> = {};
        const sorted = validSessions.slice().sort((a, b) =>
            (b.report_date || '').localeCompare(a.report_date || '') ||
            (b.created_at || '').localeCompare(a.created_at || '')
        );
        sorted.forEach(sess => {
            if (Array.isArray(sess.records)) {
                sess.records.forEach(r => {
                    const k = (r.employee_id || '').trim();
                    if (k && !map[k]) {
                        map[k] = { ...r, report_date: sess.report_date, session_id: sess.id };
                    }
                });
            }
        });
        return map;
    }, [validSessions]);

    // Danh sách ứng viên cho Checklist NV hiển thị theo ST
    const assignmentCandidates = useMemo(() => {
        if (selectedStore === 'all' || isGuest) return [];
        return buildStoreAssignmentCandidates({
            selectedStore,
            allEmployees: allEmployees.length > 0 ? allEmployees : employees,
            stores,
            sessionRecordsMap,
            assignments: storeAssignments
        });
    }, [selectedStore, isGuest, allEmployees, employees, stores, sessionRecordsMap, storeAssignments]);

    const visibleAssignmentMap = useMemo(() => {
        const map = new Map<string, { is_visible: boolean; assignment_type: 'PRIMARY' | 'TRANSFER' | 'SUPPORT' }>();
        assignmentCandidates.forEach(c => {
            map.set(c.employee_id, {
                is_visible: c.is_visible,
                assignment_type: c.assignment_type
            });
        });
        return map;
    }, [assignmentCandidates]);

    const visibleCandidatesCount = useMemo(
        () => assignmentCandidates.filter(c => c.is_visible).length,
        [assignmentCandidates]
    );

    // 5. TÍNH TOÁN DỮ LIỆU XẾP HẠNG TẤT CẢ NHÂN VIÊN
    const rankingRows = useMemo<EmployeeRankingRow[]>(() => {
        const basePool = selectedStore !== 'all' && allEmployees.length > 0 ? allEmployees : employees;
        if (basePool.length === 0 && Object.keys(sessionRecordsMap).length === 0) return [];

        // Xác định số ngày đã trôi qua
        let passedDays = operatingConfig.passedDays;
        if (latestSession?.report_date) {
            const parts = latestSession.report_date.split('-');
            if (parts.length === 3) {
                const d = parseInt(parts[2], 10);
                if (!isNaN(d) && d > 0) {
                    passedDays = Math.min(d, operatingConfig.operatingDays);
                }
            }
        }
        const safePassed = Math.max(1, passedDays);
        const safeTotal = Math.max(1, operatingConfig.operatingDays);

        // Xây dựng danh sách nhân viên thuộc phạm vi hiển thị (chính thức + chuyển ST/hỗ trợ theo checklist)
        const targetEmployees: Array<{
            emp: EmployeeItem;
            assignmentType: 'PRIMARY' | 'TRANSFER' | 'SUPPORT';
            isReferenceOnly: boolean;
        }> = [];
        const addedIds = new Set<string>();

        if (selectedStore === 'all' || isGuest) {
            employees.forEach(emp => {
                if (emp.is_active === false) return;
                const empStatus = (emp.status || '').toLowerCase();
                if (empStatus === 'inactive' || empStatus === 'resigned') return;

                const empId = (emp.employee_id || '').trim();
                const hasRevTarget = (revenueTargets[empId] || 0) > 0;
                const empCampTargets = campaignTargets[empId] || {};
                const hasCampTarget = Object.values(empCampTargets).some(v => Number(v) > 0);
                if (!hasRevTarget && !hasCampTarget) return;

                const empStore = empStoreMap[empId] || emp.store_name || '';
                const isDemo = isGuestDemoStore(empStore) || empId.startsWith('NV838');
                if (isGuest ? !isDemo : isDemo) return;
                if (selectedStore === 'all' && !isAdmin && !allowedStores.some(s => isStoreMatch(s.name, empStore, stores))) {
                    return;
                }

                targetEmployees.push({ emp, assignmentType: 'PRIMARY', isReferenceOnly: false });
                addedIds.add(empId);
            });
        } else {
            assignmentCandidates.forEach(cand => {
                if (!cand.is_visible) return;
                const empId = cand.employee_id;
                const isDemo = isGuestDemoStore(cand.current_store_name) || empId.startsWith('NV838');
                if (isDemo) return;

                const matchedEmp = basePool.find(e => (e.employee_id || '').trim() === empId);
                const empObj: EmployeeItem = matchedEmp || {
                    employee_id: empId,
                    full_name: cand.full_name,
                    store_name: cand.current_store_name || selectedStore,
                    job_title: cand.job_title || 'Nhân viên',
                    is_active: true
                };

                const hasRevTarget = (revenueTargets[empId] || 0) > 0;
                const empCampTargets = campaignTargets[empId] || {};
                const hasCampTarget = Object.values(empCampTargets).some(v => Number(v) > 0);
                const hasSession = Boolean(sessionRecordsMap[empId]);

                // NV chính thức: cần có target; NV Chuyển ST / Hỗ trợ: giữ lại nếu có số liệu phiên hoặc có target
                if (cand.is_primary_store) {
                    if (!hasRevTarget && !hasCampTarget) return;
                } else {
                    if (!hasSession && !hasRevTarget && !hasCampTarget) return;
                }

                const meta = visibleAssignmentMap.get(empId);
                const assignmentType = cand.is_primary_store ? 'PRIMARY' : (meta?.assignment_type || cand.assignment_type || 'TRANSFER');

                targetEmployees.push({
                    emp: empObj,
                    assignmentType,
                    isReferenceOnly: !cand.is_primary_store
                });
                addedIds.add(empId);
            });
        }

        // 5.1. Thu thập dữ liệu thô từng nhân viên
        const rawList = targetEmployees.map(({ emp, assignmentType, isReferenceOnly }) => {
            const empId = emp.employee_id.trim();
            const fullName = emp.full_name || empId;
            const shortName = getShortenedEmployeeName(fullName);
            const jobTitle = emp.job_title || 'Nhân viên';
            const empStore = empStoreMap[empId] || emp.store_name || sessionRecordsMap[empId]?.store_name || (selectedStore === 'all' ? '' : selectedStore);

            // Dữ liệu doanh thu từ phiên
            const sessRecord = sessionRecordsMap[empId];
            let rawActual = Number(sessRecord?.revenue_actual) || 0;
            let rawQd = Number(sessRecord?.revenue_qd) || 0;

            // Xác định số ngày đã trôi qua gắn liền với phiên của nhân viên (chính xác kể cả khi xem toàn cụm)
            let empPassedDays = passedDays;
            if (sessRecord?.report_date) {
                const parts = sessRecord.report_date.split('-');
                if (parts.length === 3) {
                    const d = parseInt(parts[2], 10);
                    if (!isNaN(d) && d > 0) {
                        empPassedDays = Math.min(d, safeTotal);
                    }
                }
            }
            const safeEmpPassed = Math.max(1, empPassedDays);

            // Quy đổi sang triệu đồng nếu số liệu là VNĐ nguyên bản (> 100,000)
            const revenueActual = rawActual >= 100_000 ? Math.round(rawActual / 1_000_000) : rawActual;
            const revenueQd = rawQd >= 100_000 ? Math.round(rawQd / 1_000_000) : rawQd;
            const revenueTarget = revenueTargets[empId] || 0;

            const completionRate = revenueTarget > 0 ? (revenueQd / revenueTarget) * 100 : 0;
            const forecastRevenueQd = (revenueQd / safeEmpPassed) * safeTotal;
            const forecastRate = revenueTarget > 0 ? (forecastRevenueQd / revenueTarget) * 100 : 0;

            // Dữ liệu thi đua của nhân viên: Tự động tra cứu cấu hình theo đúng ST của NV & Tháng/Năm
            const scoreCfg = getStoreCampaignScoreConfig(empStore, stores, selectedMonth, selectedYear);
            const isPointsMode = scoreCfg.scoring_mode === 'POINTS';

            const empCampaignTargets = campaignTargets[empId] || {};
            const empCampaignActuals = sessRecord?.campaigns || {};
            const empOffsets = campaignOffsets.filter(o => o.employee_id.trim() === empId);

            let achievedCount = 0;
            let totalCampaigns = 0;
            let achievedPoints = 0;
            let totalPoints = 0;

            // Duyệt qua tất cả các thi đua có target của nhân viên
            Object.entries(empCampaignTargets).forEach(([rawKey, targetVal]) => {
                const tVal = Number(targetVal) || 0;
                if (tVal > 0) {
                    totalCampaigns++;
                    const resolved = resolveCanonicalCampaign(rawKey, campaignDict, selectedMonth);
                    const cKey = resolved.canonicalKey;

                    // Lấy actual thô với khả năng đối chiếu thông minh (exact -> canonical -> normalized token)
                    let actualVal = 0;
                    if (empCampaignActuals[rawKey] !== undefined) {
                        actualVal = Number(empCampaignActuals[rawKey]) || 0;
                    } else if (empCampaignActuals[cKey] !== undefined) {
                        actualVal = Number(empCampaignActuals[cKey]) || 0;
                    } else {
                        // 1. Đối chiếu qua resolveCanonicalCampaign
                        for (const [sessKey, sessVal] of Object.entries(empCampaignActuals)) {
                            const sessResolved = resolveCanonicalCampaign(sessKey, campaignDict, selectedMonth);
                            if (sessResolved.canonicalKey === cKey || sessResolved.canonicalKey === rawKey) {
                                actualVal = Number(sessVal) || 0;
                                break;
                            }
                        }

                        // 2. Đối chiếu qua normalized token (loại bỏ dấu tiếng Việt, dấu cách thừa, dấu phẩy, tiền tố tháng)
                        if (actualVal === 0) {
                            const normRaw = normalizeCampaignToken(rawKey);
                            const normCKey = normalizeCampaignToken(cKey);
                            for (const [sessKey, sessVal] of Object.entries(empCampaignActuals)) {
                                const normSess = normalizeCampaignToken(sessKey);
                                if (normSess === normRaw || normSess === normCKey) {
                                    actualVal = Number(sessVal) || 0;
                                    break;
                                }
                            }
                        }
                    }

                    // Áp dụng cấn trừ 1 đổi 1 (nếu có trong kỳ)
                    let offsetIn = 0;
                    let offsetOut = 0;
                    empOffsets.forEach(o => {
                        const toKey = (o.to_campaign_key || '').trim();
                        const fromKey = (o.from_campaign_key || '').trim();
                        const toCanonical = resolveCanonicalCampaign(toKey, campaignDict, selectedMonth).canonicalKey;
                        const fromCanonical = resolveCanonicalCampaign(fromKey, campaignDict, selectedMonth).canonicalKey;
                        if (toKey === cKey || toKey === rawKey || toCanonical === cKey) {
                            offsetIn += Number(o.offset_quantity) || 0;
                        }
                        if (fromKey === cKey || fromKey === rawKey || fromCanonical === cKey) {
                            offsetOut += Number(o.offset_quantity) || 0;
                        }
                    });
                    const effectiveActual = Math.max(0, actualVal + offsetIn - offsetOut);

                    // Điểm số quy định cho nhóm thi đua này (ưu tiên khóa chuẩn cKey của kỳ tháng đang xem)
                    const pts = scoreCfg.campaign_scores?.[cKey] !== undefined
                        ? getCampaignPoints(cKey, scoreCfg)
                        : getCampaignPoints(cKey || rawKey, scoreCfg);
                    totalPoints += pts;

                    // Tính %DKHT nhóm thi đua với số lượng thực tế sau cấn trừ (làm tròn số nguyên chuẩn như trang Chi Tiết NV)
                    const forecastCampVal = (effectiveActual / safeEmpPassed) * safeTotal;
                    const campForecastRate = Math.round((forecastCampVal / tVal) * 100);

                    if (campForecastRate >= 100 || effectiveActual >= tVal) {
                        achievedCount++;
                        achievedPoints += pts;
                    }
                }
            });

            // Cộng điểm thưởng do QL/TC chỉ định (cho phép vượt 100%)
            const empBonuses = (bonuses || []).filter(b => (b.employee_id || '').trim() === empId);
            const totalBonusPts = empBonuses.reduce((sum, b) => sum + (Number(b.bonus_points) || 0), 0);
            const finalAchievedPoints = Number((achievedPoints + totalBonusPts).toFixed(1));
            const finalAchievedCount = Number((achievedCount + totalBonusPts).toFixed(1));

            // Tỷ lệ hoàn thành thi đua (hỗ trợ cả 2 chế độ POINTS và COUNT)
            let emulationRate = 0;
            let emulationDisplay = '';
            if (isPointsMode) {
                emulationRate = totalPoints > 0 ? (finalAchievedPoints / totalPoints) * 100 : 0;
                emulationDisplay = `${finalAchievedPoints}/${totalPoints} đ`;
            } else {
                emulationRate = totalCampaigns > 0 ? (finalAchievedCount / totalCampaigns) * 100 : 0;
                emulationDisplay = `${finalAchievedCount}/${totalCampaigns} NH`;
            }

            return {
                employee_id: empId,
                full_name: fullName,
                short_name: shortName,
                store_name: empStore,
                job_title: jobTitle,
                revenue_actual: revenueActual,
                revenue_qd: revenueQd,
                revenue_target: revenueTarget,
                completion_rate: completionRate,
                forecast_completion_rate: forecastRate,
                scoring_mode: scoreCfg.scoring_mode,
                points_achieved: finalAchievedPoints,
                points_total: totalPoints,
                campaigns_achieved: finalAchievedCount,
                campaigns_total: totalCampaigns,
                bonus_points: totalBonusPts,
                emulation_rate: emulationRate,
                emulation_display: emulationDisplay,
                assignment_type: assignmentType,
                is_reference_only: isReferenceOnly
            };
        });

        const totalAll = rawList.length;
        if (totalAll === 0) return [];

        // Chỉ tính thứ hạng & TOP/BOT cho nhân sự chính thức (NV Chuyển ST / Hỗ trợ chỉ hiển thị tham khảo)
        const rankableList = rawList.filter(item => !item.is_reference_only);
        const totalN = rankableList.length;

        // 5.2. Tính thứ hạng Doanh thu & Nhãn TOP/BOT
        const sortedByRev = [...rankableList].sort((a, b) => {
            if (topBotConfig.rankBy === 'FORECAST_COMPLETION_RATE') {
                return b.forecast_completion_rate - a.forecast_completion_rate || b.revenue_qd - a.revenue_qd;
            }
            return b.revenue_qd - a.revenue_qd || b.forecast_completion_rate - a.forecast_completion_rate;
        });

        // Xác định số lượng TOP và BOT
        let topCount = 0;
        let botCount = 0;
        if (totalN > 0) {
            if (topBotConfig.mode === 'COUNT') {
                topCount = Math.min(topBotConfig.topValue, totalN);
                botCount = Math.min(topBotConfig.botValue, totalN);
            } else {
                topCount = Math.max(1, Math.round((totalN * topBotConfig.topValue) / 100));
                botCount = Math.max(1, Math.round((totalN * topBotConfig.botValue) / 100));
            }
        }

        const revMapWithRank = new Map<string, { rank: number; status: 'TOP' | 'BOT' | 'MID'; label: string }>();
        sortedByRev.forEach((item, idx) => {
            const rank = idx + 1;
            let status: 'TOP' | 'BOT' | 'MID' = 'MID';
            let label = `#${rank}`;

            if (idx < topCount) {
                status = 'TOP';
                label = `Top #${rank}`;
            } else if (idx >= totalN - botCount) {
                status = 'BOT';
                label = `Bot #${rank}`;
            }
            revMapWithRank.set(item.employee_id, { rank, status, label });
        });

        // 5.3. Tính thứ hạng Thi đua & Nhãn TOP/BOT Thi đua (đã tính trọn vẹn điểm cộng thưởng)
        const sortedByEmu = [...rankableList].sort((a, b) => {
            if (b.emulation_rate !== a.emulation_rate) {
                return b.emulation_rate - a.emulation_rate;
            }
            if (b.points_achieved !== a.points_achieved) {
                return b.points_achieved - a.points_achieved;
            }
            if (b.campaigns_achieved !== a.campaigns_achieved) {
                return b.campaigns_achieved - a.campaigns_achieved;
            }
            return b.revenue_qd - a.revenue_qd;
        });

        const emuMapWithRank = new Map<string, { rank: number; status: 'TOP' | 'BOT' | 'MID'; label: string }>();
        sortedByEmu.forEach((item, idx) => {
            const rank = idx + 1;
            let status: 'TOP' | 'BOT' | 'MID' = 'MID';
            let label = `#${rank}`;

            if (idx < topCount) {
                status = 'TOP';
                label = `Top #${rank}`;
            } else if (idx >= totalN - botCount) {
                status = 'BOT';
                label = `Bot #${rank}`;
            }
            emuMapWithRank.set(item.employee_id, { rank, status, label });
        });

        // 5.4. Ghép nối kết quả hoàn chỉnh & Đánh giá Tiêu chí Cứu BOT
        return rawList.map(item => {
            if (item.is_reference_only) {
                return {
                    ...item,
                    revenue_rank: 0,
                    revenue_top_bot_status: 'MID' as const,
                    revenue_top_bot_label: 'Tham khảo',
                    emulation_rank: 0,
                    emulation_top_bot_status: 'MID' as const,
                    emulation_top_bot_label: 'Tham khảo',
                    rescue_status: 'SAFE' as const,
                    rescue_label: 'Tham khảo',
                    rescue_detail: item.assignment_type === 'SUPPORT'
                        ? 'Nhân sự hỗ trợ ST — không tính vào xếp hạng TOP/BOT'
                        : 'Nhân sự đã chuyển ST — chỉ hiển thị tham khảo số liệu đã phát sinh'
                };
            }

            const revMeta = revMapWithRank.get(item.employee_id) || { rank: 999, status: 'MID' as const, label: '' };
            const emuMeta = emuMapWithRank.get(item.employee_id) || { rank: 999, status: 'MID' as const, label: '' };

            const rescueEval = evaluateEmployeeRescue(
                {
                    employee_id: item.employee_id,
                    revenue_top_bot_status: revMeta.status,
                    emulation_top_bot_status: emuMeta.status,
                    forecast_completion_rate: item.forecast_completion_rate,
                    points_achieved: item.points_achieved,
                    campaigns_achieved: item.campaigns_achieved,
                    scoring_mode: item.scoring_mode,
                    emulation_display: item.emulation_display
                },
                rescueConfig
            );

            return {
                ...item,
                revenue_rank: revMeta.rank,
                revenue_top_bot_status: revMeta.status,
                revenue_top_bot_label: revMeta.label,
                emulation_rank: emuMeta.rank,
                emulation_top_bot_status: emuMeta.status,
                emulation_top_bot_label: emuMeta.label,
                rescue_status: rescueEval.rescue_status,
                rescue_label: rescueEval.rescue_label,
                rescue_detail: rescueEval.rescue_detail,
                rescue_reason: rescueEval.rescue_reason,
                badge_variant: rescueEval.badge_variant
            };
        });
    }, [
        employees,
        allEmployees,
        assignmentCandidates,
        visibleAssignmentMap,
        selectedStore,
        stores,
        operatingConfig,
        latestSession,
        sessionRecordsMap,
        revenueTargets,
        campaignTargets,
        campaignDict,
        topBotConfig,
        empStoreMap,
        scoreConfigsVersion,
        rescueConfig,
        campaignOffsets,
        bonuses,
        isGuest,
        isAdmin,
        allowedStores
    ]);

    // 6. TÍNH CHỈ SỐ TỔNG QUAN (SUMMARY - Chỉ tính nhóm chính thức cho TOP/BOT và tỷ lệ TB)
    const summary = useMemo<EmployeeRankingSummary>(() => {
        const primaryRows = rankingRows.filter(r => !r.is_reference_only);
        const total = primaryRows.length;
        if (total === 0 && rankingRows.length === 0) {
            return {
                totalEmployees: 0,
                totalRevenueQd: 0,
                totalRevenueActual: 0,
                totalRevenueTarget: 0,
                avgForecastRate: 0,
                avgEmulationRate: 0,
                topRevenueCount: 0,
                botRevenueCount: 0,
                topEmulationCount: 0,
                botEmulationCount: 0,
                scoringModeLabel: 'Chưa có dữ liệu',
                safeCount: 0,
                rescuedCount: 0,
                botWarningCount: 0
            };
        }

        const safeTotal = Math.max(1, total);
        const totalRevQd = primaryRows.reduce((sum, r) => sum + r.revenue_qd, 0);
        const totalRevActual = primaryRows.reduce((sum, r) => sum + r.revenue_actual, 0);
        const totalRevTarget = primaryRows.reduce((sum, r) => sum + r.revenue_target, 0);
        const avgForecast = totalRevTarget > 0
            ? primaryRows.reduce((sum, r) => sum + r.forecast_completion_rate, 0) / safeTotal
            : 0;
        const avgEmulation = total > 0
            ? primaryRows.reduce((sum, r) => sum + r.emulation_rate, 0) / safeTotal
            : 0;

        const topRev = primaryRows.filter(r => r.revenue_top_bot_status === 'TOP').length;
        const botRev = primaryRows.filter(r => r.revenue_top_bot_status === 'BOT').length;
        const topEmu = primaryRows.filter(r => r.emulation_top_bot_status === 'TOP').length;
        const botEmu = primaryRows.filter(r => r.emulation_top_bot_status === 'BOT').length;

        const rescuedCount = primaryRows.filter(r => r.rescue_status === 'RESCUED').length;
        const botWarningCount = primaryRows.filter(r => r.rescue_status === 'BOT_WARNING').length;
        const safeCount = primaryRows.filter(r => r.rescue_status === 'SAFE').length;

        let modeLabel = 'Tùy biến từng ST';
        if (selectedStore !== 'all') {
            const curCfg = getStoreCampaignScoreConfig(selectedStore, stores, selectedMonth, selectedYear);
            modeLabel = curCfg.scoring_mode === 'POINTS' ? 'Tính Điểm' : 'Tính Số NH';
        } else {
            const allPoints = rankingRows.every(r => r.scoring_mode === 'POINTS');
            const allCount = rankingRows.every(r => r.scoring_mode === 'COUNT');
            modeLabel = allPoints ? 'Tính Điểm' : allCount ? 'Tính Số NH' : 'Tự động theo từng ST';
        }

        return {
            totalEmployees: total,
            totalRevenueQd: totalRevQd,
            totalRevenueActual: totalRevActual,
            totalRevenueTarget: totalRevTarget,
            avgForecastRate: avgForecast,
            avgEmulationRate: avgEmulation,
            topRevenueCount: topRev,
            botRevenueCount: botRev,
            topEmulationCount: topEmu,
            botEmulationCount: botEmu,
            scoringModeLabel: modeLabel,
            safeCount,
            rescuedCount,
            botWarningCount
        };
    }, [rankingRows]);

    // 7. LỌC VÀ SẮP XẾP HIỂN THỊ
    const displayRows = useMemo(() => {
        let result = [...rankingRows];

        // Lọc theo tìm kiếm tên hoặc mã NV
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter(r =>
                r.full_name.toLowerCase().includes(q) ||
                r.short_name.toLowerCase().includes(q) ||
                r.employee_id.toLowerCase().includes(q)
            );
        }

        // Lọc theo nhóm TOP/BOT / CỨU
        if (filterCategory === 'TOP_REV') {
            result = result.filter(r => r.revenue_top_bot_status === 'TOP');
        } else if (filterCategory === 'BOT_REV') {
            result = result.filter(r => r.revenue_top_bot_status === 'BOT');
        } else if (filterCategory === 'TOP_EMU') {
            result = result.filter(r => r.emulation_top_bot_status === 'TOP');
        } else if (filterCategory === 'BOT_EMU') {
            result = result.filter(r => r.emulation_top_bot_status === 'BOT');
        } else if (filterCategory === 'RESCUED') {
            result = result.filter(r => r.rescue_status === 'RESCUED');
        } else if (filterCategory === 'BOT_WARNING') {
            result = result.filter(r => r.rescue_status === 'BOT_WARNING');
        }

        // Sắp xếp: luôn đưa nhóm chính thức lên trên, nhóm tham khảo (Chuyển ST / Hỗ trợ) ở cuối bảng
        result.sort((a, b) => {
            if (Boolean(a.is_reference_only) !== Boolean(b.is_reference_only)) {
                return a.is_reference_only ? 1 : -1;
            }
            let comp = 0;
            switch (sortField) {
                case 'REVENUE_RANK':
                    comp = a.revenue_rank - b.revenue_rank;
                    break;
                case 'EMULATION_RANK':
                    comp = a.emulation_rank - b.emulation_rank;
                    break;
                case 'NAME':
                    comp = a.short_name.localeCompare(b.short_name);
                    break;
                case 'REVENUE_QD':
                    comp = b.revenue_qd - a.revenue_qd;
                    break;
                case 'TARGET':
                    comp = b.revenue_target - a.revenue_target;
                    break;
                case 'FORECAST_RATE':
                    comp = b.forecast_completion_rate - a.forecast_completion_rate;
                    break;
                case 'EMULATION_RATE':
                    comp = b.emulation_rate - a.emulation_rate;
                    break;
                default:
                    comp = a.revenue_rank - b.revenue_rank;
            }
            return sortAsc ? comp : -comp;
        });

        return result;
    }, [rankingRows, searchQuery, filterCategory, sortField, sortAsc]);

    // Xử lý đổi cột sắp xếp
    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortAsc(!sortAsc);
        } else {
            setSortField(field);
            // Với rank thì mặc định tăng dần (1, 2, 3), các số liệu khác thì giảm dần
            if (field === 'REVENUE_RANK' || field === 'EMULATION_RANK') {
                setSortAsc(true);
            } else {
                setSortAsc(false);
            }
        }
    };

    // 8. XUẤT ẢNH BÁO CÁO 8K (PORTRAIT SMARTPHONE OPTIMIZED, NO FOOTER WATERMARK)
    const exportImage = async (mode: 'DOWNLOAD' | 'COPY') => {
        if (!reportRef.current || isExporting) return;
        setIsExporting(true);
        showToast('📸 Đang tạo hình ảnh báo cáo 8K dọc smartphone...');

        try {
            if (document.fonts && document.fonts.ready) {
                await document.fonts.ready;
            }

            const scale = calculate8KScale(reportRef.current, 960);

            const canvas = await html2canvas(reportRef.current, {
                scale: scale,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                logging: false,
                onclone: (clonedDoc) => {
                    clonedDoc.documentElement.style.height = 'auto';
                    clonedDoc.body.style.height = 'auto';
                    const el = clonedDoc.getElementById('employee-ranking-export-area');
                    if (el) {
                        el.style.height = 'auto';
                        el.style.maxHeight = 'none';
                        el.style.overflow = 'visible';
                        el.style.width = '960px';
                        el.style.maxWidth = '960px';
                        el.style.margin = '0 auto';
                    }
                }
            });

            if (mode === 'DOWNLOAD') {
                const link = document.createElement('a');
                link.download = buildReportImageFileName(
                    'Xep_Hang_Nhan_Vien',
                    selectedStore,
                    `T${selectedMonth}_${selectedYear}`
                );
                link.href = canvas.toDataURL('image/png');
                link.click();
                showToast('✅ Đã tải xuống ảnh báo cáo 8K thành công!');
            } else {
                canvas.toBlob(async (blob) => {
                    if (blob && navigator.clipboard && navigator.clipboard.write) {
                        await navigator.clipboard.write([
                            new ClipboardItem({ 'image/png': blob })
                        ]);
                        showToast('📋 Đã sao chép ảnh 8K vào Clipboard! Dán trực tiếp vào Messaging App.');
                    } else {
                        showToast('⚠️ Trình duyệt chưa hỗ trợ sao chép ảnh tự động.');
                    }
                }, 'image/png');
            }
        } catch (error) {
            console.error('Lỗi khi xuất ảnh báo cáo:', error);
            showToast('⚠️ Lỗi khi xuất ảnh báo cáo!');
        } finally {
            setIsExporting(false);
        }
    };

    // 9. XUẤT EXCEL BÁO CÁO
    const exportExcel = async () => {
        try {
            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet('Xếp Hạng Nhân Viên');

            worksheet.columns = [
                { header: 'STT', key: 'stt', width: 6 },
                { header: 'Mã NV', key: 'id', width: 12 },
                { header: 'Họ và tên', key: 'name', width: 25 },
                { header: 'ST', key: 'store', width: 25 },
                { header: 'Chức danh', key: 'title', width: 15 },
                { header: 'DTQĐ (tr)', key: 'rev_qd', width: 14 },
                { header: 'Target DT (tr)', key: 'target', width: 14 },
                { header: '%DKHT DT', key: 'rev_rate', width: 12 },
                { header: 'Thứ hạng DT', key: 'rev_rank', width: 12 },
                { header: 'Phân loại DT', key: 'rev_label', width: 14 },
                { header: 'Dự kiến Thi đua', key: 'emu_val', width: 18 },
                { header: '% Đạt Thi đua', key: 'emu_rate', width: 14 },
                { header: 'Thứ hạng Thi đua', key: 'emu_rank', width: 14 },
                { header: 'Phân loại Thi đua', key: 'emu_label', width: 14 },
            ];

            // Header Style
            const headerRow = worksheet.getRow(1);
            headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
            headerRow.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF1E293B' }
            };

            displayRows.forEach((r, idx) => {
                worksheet.addRow({
                    stt: idx + 1,
                    id: r.employee_id,
                    name: r.full_name,
                    store: r.store_name,
                    title: r.job_title,
                    rev_qd: r.revenue_qd,
                    target: r.revenue_target,
                    rev_rate: `${r.forecast_completion_rate.toFixed(1)}%`,
                    rev_rank: `#${r.revenue_rank}`,
                    rev_label: r.revenue_top_bot_label,
                    emu_val: r.emulation_display,
                    emu_rate: `${r.emulation_rate.toFixed(0)}%`,
                    emu_rank: `#${r.emulation_rank}`,
                    emu_label: r.emulation_top_bot_label
                });
            });

            const buffer = await workbook.xlsx.writeBuffer();
            const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = `BangXepHangNhanVien_${selectedStore}_T${selectedMonth}_${selectedYear}.xlsx`;
            anchor.click();
            window.URL.revokeObjectURL(url);
            showToast('📊 Đã xuất file Excel thành công!');
        } catch (error) {
            console.error('Lỗi xuất Excel:', error);
            showToast('⚠️ Lỗi khi xuất Excel!');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/70 p-2 sm:p-4 md:p-6 space-y-3">
            {/* THÔNG BÁO TOAST */}
            {toastMessage && (
                <div role="status" aria-live="polite" className="fixed top-4 right-4 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 text-xs font-bold flex items-center gap-2 backdrop-blur-md">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>{toastMessage}</span>
                </div>
            )}

            {/* TẦNG 1: DẢI TRẠNG THÁI DỮ LIỆU & ĐỒNG BỘ PHIÊN (RULE 10 TINH GỌN) */}
            <div className="max-w-[960px] mx-auto">
                <UnifiedReportStatusBar
                    latestDataDate={latestSession?.report_date || getYesterdayDateString()}
                    expectedDate={getYesterdayDateString()}
                    sessionTitle={latestSession?.session_title}
                    lastUpdatedAt={latestSession?.created_at}
                    lastUpdatedBy={latestSession?.created_by}
                    storeName={selectedStore === 'all' ? 'Toàn Cụm ST' : selectedStore}
                    actionUrl="/cap-nhat-nhan-vien-ocr"
                    actionLabel="Cập nhật số liệu NV"
                    canUpdate={canManage}
                    storageType="cloud"
                    syncStatus={loading ? 'syncing' : latestSession ? 'synced' : 'unsynced'}
                    tableReady={true}
                    tableName="employee_data_sessions"
                    onSyncNow={loadAllData}
                />
            </div>

            {/* THANH ĐIỀU KHIỂN & BỘ LỌC (CONTROLS BAR) */}
            <div className="max-w-[960px] mx-auto mb-3.5 bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-3 sm:p-3.5">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                    {/* TIÊU ĐỀ & TRẠNG THÁI */}
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-700 flex items-center justify-center text-white shadow-xs shrink-0">
                            <Trophy className="w-4.5 h-4.5" aria-hidden="true" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                                    TỔNG HỢP XẾP HẠNG NHÂN VIÊN
                                </h1>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-50 text-blue-800 border border-blue-200">
                                    Sức Khỏe Nhân Sự
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* HÀNG CÔNG CỤ NÚT BẤM */}
                    <div className="flex items-center gap-2 flex-wrap justify-start lg:justify-end">
                        {canManage && (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setIsRescueModalOpen(true)}
                                    className="px-3 py-2 rounded-2xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold text-xs flex items-center gap-1.5 transition border border-teal-200 select-none shadow-sm cursor-pointer"
                                    title="Cấu hình tiêu chí cứu BOT & danh sách thai sản/chế độ"
                                >
                                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                                    <span>Tiêu Chí Cứu</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => navigate('/can-tru-thi-dua')}
                                    className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-blue-900 font-bold text-xs flex items-center gap-1.5 transition border border-slate-200 hover:border-blue-300 select-none shadow-sm cursor-pointer"
                                    title="Quản lý cấn trừ thi đua cuối tháng giữa các ngành hàng"
                                >
                                    <Shuffle className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                                    <span>Cấn Trừ ({campaignOffsets.length})</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setIsConfigModalOpen(true)}
                                    className="px-3 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center gap-1.5 transition border border-slate-200 select-none shadow-sm cursor-pointer"
                                    title="Cấu hình tỷ lệ TOP / BOT và ngày giờ hoạt động (dùng chung cho cả hệ thống)"
                                >
                                    <Settings className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                                    <span>Cấu hình TOP/BOT</span>
                                </button>
                            </>
                        )}

                        <ReportActionButtons
                            onExportImage={() => exportImage('DOWNLOAD')}
                            onCopyImage={() => exportImage('COPY')}
                            isExporting={isExporting}
                            onOpenAssessment={() => setIsAssessmentModalOpen(true)}
                            hasAssessment={true}
                            hasAssessmentToggle={true}
                            showAssessmentOnReport={showAssessment}
                            onToggleShowAssessment={setShowAssessment}
                            onExportExcel={exportExcel}
                            canExportExcel={canExportExcel}
                            reportTitle={`Bảng Xếp Hạng Thi Đua Nhân Viên - ${selectedStore}`}
                        />

                        <button
                            type="button"
                            onClick={loadAllData}
                            aria-label="Làm mới dữ liệu"
                            className="p-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition border border-slate-200 cursor-pointer shadow-sm"
                            title="Làm mới dữ liệu"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-700' : ''}`} aria-hidden="true" />
                        </button>
                    </div>
                </div>

                {/* BỘ LỌC ST / CỤM RIÊNG LẺ ĐẦU TIÊN (RULE 10 CONVENTION) */}
                <div className="mt-3 pt-3 border-t border-slate-100 pb-2.5 border-b">
                    <label htmlFor="ranking-store-select" className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 cursor-pointer">
                        ST / Đơn Vị Phụ Trách
                    </label>
                    <div className="flex items-center gap-2 flex-wrap">
                        <select
                            id="ranking-store-select"
                            name="ranking_store"
                            value={selectedStore}
                            disabled={isLockedToSingleStore}
                            onChange={(e) => setSelectedStore(e.target.value)}
                            className="w-full sm:max-w-md text-xs font-black bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-100 disabled:text-slate-600 cursor-pointer shadow-sm"
                        >
                            {canViewAllStores && <option value="all">🏢 Toàn Cụm ST</option>}
                            {allowedStores.map(st => (
                                <option key={st.id || st.name} value={st.name}>
                                    🏪 {getShortStoreName(st.name)}
                                </option>
                            ))}
                        </select>
                        {isLockedToSingleStore && (
                            <span className="text-[10px] bg-amber-100 text-amber-900 border border-amber-200 px-2 py-1 rounded-lg font-bold uppercase tracking-wider shrink-0">
                                {currentUser?.is_guest ? 'Trải nghiệm (10335)' : 'Đã khóa theo ST'}
                            </span>
                        )}
                        {selectedStore !== 'all' && !isGuest && (
                            <button
                                type="button"
                                data-html2canvas-ignore="true"
                                data-export-ignore="true"
                                onClick={() => setIsVisibilityModalOpen(true)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-extrabold transition cursor-pointer shrink-0"
                                title="Checklist chọn nhân viên hiển thị tại ST này (Chuyển ST / Hỗ trợ chỉ tham khảo, không xếp hạng)"
                            >
                                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>NV hiển thị ({visibleCandidatesCount}/{assignmentCandidates.length})</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* BỘ LỌC THỜI GIAN & TIÊU CHÍ BỔ TRỢ (DÒNG 2) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2.5">
                    {/* 1. Chọn Tháng */}
                    <div>
                        <label htmlFor="ranking-month-select" className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 cursor-pointer">
                            Tháng
                        </label>
                        <select
                            id="ranking-month-select"
                            name="ranking_month"
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(Number(e.target.value))}
                            className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                        >
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                                <option key={m} value={m}>Tháng {m}</option>
                            ))}
                        </select>
                    </div>

                    {/* 2. Chọn Năm */}
                    <div>
                        <label htmlFor="ranking-year-select" className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 cursor-pointer">
                            Năm
                        </label>
                        <select
                            id="ranking-year-select"
                            name="ranking_year"
                            value={selectedYear}
                            onChange={(e) => setSelectedYear(Number(e.target.value))}
                            className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                        >
                            {[selectedYear - 1, selectedYear, selectedYear + 1].map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    </div>

                    {/* 3. Đơn vị hiển thị tiền */}
                    <div>
                        <label htmlFor="ranking-unit-select" className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 cursor-pointer">
                            Đơn Vị Tiền
                        </label>
                        <select
                            id="ranking-unit-select"
                            name="ranking_unit"
                            value={displayUnit}
                            onChange={(e) => setDisplayUnit(e.target.value as any)}
                            className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                        >
                            <option value="MILLION">Triệu VNĐ</option>
                            <option value="BILLION">Tỷ VNĐ</option>
                        </select>
                    </div>

                    {/* 4. Lọc TOP / BOT nhanh */}
                    <div>
                        <label htmlFor="ranking-category-select" className="block text-[10px] font-black text-slate-600 uppercase tracking-wider mb-1 cursor-pointer">
                            Phân Loại
                        </label>
                        <select
                            id="ranking-category-select"
                            name="ranking_category"
                            value={filterCategory}
                            onChange={(e) => setFilterCategory(e.target.value as any)}
                            className="w-full text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer"
                        >
                            <option value="ALL">Tất cả ({rankingRows.length})</option>
                            <option value="TOP_REV">🏆 Top DT ({summary.topRevenueCount})</option>
                            <option value="BOT_REV">🚨 Bot DT ({summary.botRevenueCount})</option>
                            <option value="TOP_EMU">⭐ Top T.Đua ({summary.topEmulationCount})</option>
                            <option value="BOT_EMU">⚠️ Bot T.Đua ({summary.botEmulationCount})</option>
                            <option value="RESCUED">🛟 Đã cứu BOT ({summary.rescuedCount ?? 0})</option>
                            <option value="BOT_WARNING">🚨 BOT cảnh báo ({summary.botWarningCount ?? 0})</option>
                        </select>
                    </div>
                </div>

                {/* TÌM KIẾM NHÂN SỰ */}
                <div className="mt-2.5 relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                        id="ranking-search-input"
                        name="ranking_search"
                        type="text"
                        aria-label="Tìm theo tên nhân viên hoặc mã số NV"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm theo tên nhân viên hoặc mã số NV..."
                        className="w-full pl-9 pr-8 py-1.5 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Xóa từ khóa tìm kiếm nhân viên"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 text-xs font-black cursor-pointer"
                        >
                            ✕
                        </button>
                    )}
                </div>
            </div>

            {/* VÙNG XUẤT BÁO CÁO (EXPORT CONTAINER ĐƯỢC CĂN CHỈNH MOBILE-FIRST 960PX) */}
            <div
                id="employee-ranking-export-area"
                ref={reportRef}
                className="max-w-[960px] mx-auto bg-white rounded-3xl p-3 sm:p-5 border border-slate-200 shadow-sm space-y-4 font-avo"
                style={{ fontFamily: "'UTM Avo', 'UTM-Avo', sans-serif" }}
            >
                {/* 1. HEADER BÁO CÁO (TÊN ST, KỲ BÁO CÁO) */}
                <div className="border-b border-slate-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div className="text-[11px] font-black uppercase text-blue-700 tracking-wider flex items-center gap-1.5">
                            <Trophy className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
                            <span>BÁO CÁO XẾP HẠNG TỔNG HỢP</span>
                        </div>
                        <h2 className="text-base sm:text-xl font-black text-slate-900 tracking-tight mt-0.5">
                            {selectedStore === 'all' ? 'TOÀN CỤM ST' : getShortStoreName(selectedStore)}
                        </h2>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-right sm:text-right">
                        <div className="px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-black">
                            📅 Tháng {selectedMonth}/{selectedYear}
                        </div>
                        <div className="px-2.5 py-1 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-black">
                            👥 {summary.totalEmployees} Nhân sự
                        </div>
                        <div className="px-2.5 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-black" title="Chế độ tính điểm thi đua của ST">
                            🎯 {summary.scoringModeLabel}
                        </div>
                    </div>
                </div>

                {/* 2. KHỐI 4 THẺ CHỈ SỐ SỨC KHỎE CỐT LÕI (KEY KPI CARDS) */}
                <EmployeeRankingKpiCards summary={summary} displayUnit={displayUnit} />

                {/* 3. BẢNG DỮ LIỆU BÁO CÁO CHI TIẾT 8 CỘT CHUẨN */}
                <EmployeeRankingTable
                    rows={displayRows}
                    summary={summary}
                    sortField={sortField}
                    sortAsc={sortAsc}
                    onSort={handleSort}
                    displayUnit={displayUnit}
                />

                {/* 4. KHỐI NHẬN XÉT TÓM TẮT KẾT QUẢ (TRANG TRỌNG, THẨM MỸ, XUẤT HIỆN TRONG ẢNH CHỤP) */}
                {assessmentData && assessmentData.comment && showAssessment && (
                    <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 sm:p-4 text-xs shadow-sm">
                        <div className="flex items-center justify-between pb-2 mb-2 border-b border-blue-200/80">
                            <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                                    <MessageSquare className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                                </div>
                                <span className="font-black text-blue-950 uppercase tracking-wider text-[11px]">
                                    NHẬN XÉT &amp; HƯỚNG DẪN HÀNH ĐỘNG
                                </span>
                            </div>
                            <div className="flex items-center gap-2" data-html2canvas-ignore="true">
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (assessmentData?.comment) {
                                            try {
                                                await navigator.clipboard.writeText(assessmentData.comment);
                                                showToast('📋 Đã sao chép nhận xét vào bộ nhớ tạm!');
                                            } catch {
                                                showToast('⚠️ Không thể sao chép nhận xét!');
                                            }
                                        }
                                    }}
                                    className="text-[10.5px] font-bold text-blue-800 hover:text-blue-950 flex items-center gap-1 cursor-pointer transition"
                                    title="Sao chép nội dung nhận xét để dán vào Messaging App"
                                >
                                    <Copy className="w-3 h-3" aria-hidden="true" />
                                    <span>Chép</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsAssessmentModalOpen(true)}
                                    className="text-[10.5px] font-bold text-blue-800 hover:text-blue-950 flex items-center gap-1 cursor-pointer transition"
                                    title="Chỉnh sửa nội dung nhận xét"
                                >
                                    <Edit3 className="w-3 h-3" aria-hidden="true" />
                                    <span>Sửa</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowAssessment(false)}
                                    className="text-[10.5px] font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer transition"
                                    title="Tạm ẩn nhận xét này khỏi báo cáo"
                                >
                                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                                    <span>Ẩn</span>
                                </button>
                            </div>
                        </div>
                        <div className="text-slate-800 whitespace-pre-line leading-relaxed font-medium text-[11.5px] pl-1">
                            {assessmentData.comment}
                        </div>
                    </div>
                )}
            </div>

            {/* THÔNG BÁO KHI CÓ NHẬN XÉT ĐANG ẨN (NGOÀI VÙNG CHỤP BÁO CÁO) */}
            {assessmentData && assessmentData.comment && !showAssessment && (
                <div
                    data-html2canvas-ignore="true"
                    className="max-w-[960px] mx-auto mt-2.5 bg-blue-50/70 border border-blue-200 rounded-2xl p-2.5 px-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-950 shadow-sm"
                >
                    <div className="flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                        <span className="font-medium text-[11.5px]">
                            Đã có nhận xét tóm tắt kết quả xếp hạng (đang ẩn theo tùy chọn).
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowAssessment(true)}
                        className="px-3 py-1 bg-white hover:bg-blue-100 border border-blue-300 rounded-xl text-blue-900 font-bold text-[11px] flex items-center gap-1.5 cursor-pointer shadow-sm self-start sm:self-auto"
                    >
                        <Eye className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
                        <span>Hiển thị vào báo cáo</span>
                    </button>
                </div>
            )}

            {/* MODAL CẤU HÌNH TIÊU CHÍ CỨU & THAI SẢN / CHẾ ĐỘ */}
            {isRescueModalOpen && (
                <EmployeeRescueConfigModal
                    isOpen={isRescueModalOpen}
                    onClose={() => setIsRescueModalOpen(false)}
                    config={rescueConfig}
                    employees={employees.filter(e => {
                        if (e.is_active === false) return false;
                        const empStatus = (e.status || '').toLowerCase();
                        if (empStatus === 'inactive' || empStatus === 'resigned') return false;
                        return selectedStore === 'all' ? true : isStoreMatch(e.store_name, selectedStore, stores);
                    })}
                    onSaved={(newCfg) => {
                        setRescueConfig(newCfg);
                        showToast('✅ Đã lưu cấu hình tiêu chí cứu & chế độ!');
                    }}
                />
            )}

            {/* MODAL CẤU HÌNH TOP / BOT CHUNG HỆ THỐNG */}
            {isConfigModalOpen && (
                <PerformanceConfigModal
                    isOpen={isConfigModalOpen}
                    onClose={() => setIsConfigModalOpen(false)}
                    stores={stores}
                    currentStoreName={selectedStore === 'all' ? 'ALL' : selectedStore}
                    month={selectedMonth}
                    year={selectedYear}
                    totalEmployees={summary.totalEmployees}
                    onConfigSaved={() => {
                        refreshConfigs();
                        showToast('✅ Đã lưu và đồng bộ cấu hình TOP/BOT trên toàn hệ thống!');
                    }}
                />
            )}

            {/* MODAL NHẬN XÉT TÓM TẮT XẾP HẠNG NHÂN VIÊN */}
            {isAssessmentModalOpen && (
                <EmployeeRankingAssessmentModal
                    isOpen={isAssessmentModalOpen}
                    onClose={() => setIsAssessmentModalOpen(false)}
                    rows={displayRows}
                    summary={summary}
                    storeName={selectedStore}
                    month={selectedMonth}
                    year={selectedYear}
                    initialData={assessmentData}
                    showAssessment={showAssessment}
                    onToggleShowAssessment={(show) => setShowAssessment(show)}
                    onSaved={() => {
                        loadAllData();
                        showToast('✅ Đã lưu nhận xét tóm tắt kết quả xếp hạng!');
                    }}
                />
            )}
            {/* MODAL CHECKLIST NV HIỂN THỊ THEO ST */}
            {isVisibilityModalOpen && selectedStore !== 'all' && (
                <EmployeeVisibilityChecklistModal
                    isOpen={isVisibilityModalOpen}
                    onClose={() => setIsVisibilityModalOpen(false)}
                    storeName={selectedStore}
                    month={selectedMonth}
                    year={selectedYear}
                    candidates={assignmentCandidates}
                    tableReady={assignmentsTableReady}
                    storageType={assignmentsStorageType}
                    canManage={canManage}
                    isAdmin={isAdmin}
                    updatedBy={currentUser?.full_name || currentUser?.employee_id}
                    onSaved={loadAllData}
                />
            )}
        </div>
    );
}
