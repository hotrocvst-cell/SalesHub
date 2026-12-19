import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileDown,
  FileImage,
  HelpCircle,
  Palette,
  Printer,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Type,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import CloudDataSyncStatusBanner from '../../shared/components/report/CloudDataSyncStatusBanner';
import { useAuth } from '../../shared/contexts/AuthContext';
import BrandConfigModal from './sticker-studio/BrandConfigModal';
import {
  calcDiscountPercent,
  downloadStickerPng,
  formatVndInput,
  printStickerSheets,
} from './sticker-studio/exportHelpers';
import PrintGuideModal from './sticker-studio/PrintGuideModal';
import {
  fetchStickerStudioCloudData,
  removeCustomStickerTemplate,
  saveBrandConfigToCloud,
  saveCustomStickerTemplate,
  STICKER_STUDIO_SQL_DDL,
} from './sticker-studio/stickerCloudService';
import { renderStickerSvgString } from './sticker-studio/svgRenderer';
import {
  BUILTIN_STICKER_TEMPLATES,
  CIRCLE_DIAMETER_PRESETS,
  computeStickerLayoutMetrics,
  DEFAULT_BRAND_CONFIG,
  GRID_PRESETS,
  PAPER_PRESETS,
  QUICK_PALETTES,
  STICKER_CATEGORIES,
  STICKER_FONTS,
} from './sticker-studio/templates';
import type {
  StickerBrandConfig,
  StickerCategoryId,
  StickerContentData,
  StickerFontId,
  StickerPrintConfig,
  StickerStyleConfig,
  StickerTemplate,
} from './sticker-studio/types';

type InspectorTab = 'content' | 'style' | 'print';
type LibraryFilter = 'all' | 'builtin' | 'custom';
type CanvasMode = 'single' | 'sheet';

export default function StickerStudioPage() {
  const { currentUser, isAdmin } = useAuth();
  const storeName = currentUser?.store_name || 'ST_CHUAN';
  const canExportPngOrPdf = isAdmin || currentUser?.account_tier === 'VIP';

  const [activeCategory, setActiveCategory] = useState<StickerCategoryId>('gia-soc');
  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [customTemplates, setCustomTemplates] = useState<StickerTemplate[]>([]);
  const [brandConfig, setBrandConfig] = useState<StickerBrandConfig>({
    ...DEFAULT_BRAND_CONFIG,
    storeDisplayName: storeName,
  });
  const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
  const [tableReady, setTableReady] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(BUILTIN_STICKER_TEMPLATES[0].id);
  const [content, setContent] = useState<StickerContentData>(BUILTIN_STICKER_TEMPLATES[0].content);
  const [style, setStyle] = useState<StickerStyleConfig>(BUILTIN_STICKER_TEMPLATES[0].style);
  const [printConfig, setPrintConfig] = useState<StickerPrintConfig>(
    BUILTIN_STICKER_TEMPLATES[0].printConfig
  );

  const [canvasMode, setCanvasMode] = useState<CanvasMode>('single');
  const [zoom, setZoom] = useState<number>(1);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('content');
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const jsonInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 3200);
  }, []);

  const loadCloudData = useCallback(async () => {
    const res = await fetchStickerStudioCloudData(storeName);
    setCustomTemplates(res.customTemplates);
    setBrandConfig(res.brandConfig);
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
    setLastSyncTime(new Date());
  }, [storeName]);

  useEffect(() => {
    void loadCloudData();
  }, [loadCloudData]);

  const allTemplates = useMemo(
    () => [...customTemplates, ...BUILTIN_STICKER_TEMPLATES],
    [customTemplates]
  );

  const activeTemplate = useMemo(
    () => allTemplates.find((t) => t.id === selectedTemplateId) || BUILTIN_STICKER_TEMPLATES[0],
    [allTemplates, selectedTemplateId]
  );

  const selectTemplate = useCallback((tpl: StickerTemplate) => {
    setSelectedTemplateId(tpl.id);
    setActiveCategory(tpl.category);
    setContent({ ...tpl.content });
    setStyle({ ...tpl.style });
    setPrintConfig({ ...tpl.printConfig });
  }, []);

  const handleCategorySwitch = (cat: StickerCategoryId) => {
    setActiveCategory(cat);
    const firstInCat = allTemplates.find((t) => t.category === cat);
    if (firstInCat) {
      selectTemplate(firstInCat);
    }
  };

  const categoryCounts = useMemo(() => {
    const map: Record<StickerCategoryId, number> = {
      'gia-soc': 0,
      'gio-vang': 0,
      'trien-khai': 0,
      event: 0,
      'ban-chay': 0,
    };
    for (const t of allTemplates) {
      map[t.category] = (map[t.category] || 0) + 1;
    }
    return map;
  }, [allTemplates]);

  const visibleTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTemplates.filter((t) => {
      if (t.category !== activeCategory) return false;
      if (libraryFilter === 'builtin' && t.isCustom) return false;
      if (libraryFilter === 'custom' && !t.isCustom) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.tag.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allTemplates, activeCategory, libraryFilter, searchQuery]);

  const metrics = useMemo(
    () => computeStickerLayoutMetrics(activeTemplate, printConfig, content.circleDiameterMm),
    [activeTemplate, printConfig, content.circleDiameterMm]
  );

  const mainSvgMarkup = useMemo(
    () =>
      renderStickerSvgString({
        template: activeTemplate,
        content,
        style,
        brand: brandConfig,
        widthMm: metrics.stickerWidthMm,
        heightMm: metrics.stickerHeightMm,
        responsive: true,
      }),
    [activeTemplate, content, style, brandConfig, metrics.stickerWidthMm, metrics.stickerHeightMm]
  );

  const handleDuplicateAsCustom = async (tpl?: StickerTemplate) => {
    const base = tpl || activeTemplate;
    const isEditingActive = !tpl || tpl.id === activeTemplate.id;
    const newTpl: StickerTemplate = {
      ...base,
      id: `custom_${Date.now()}`,
      baseId: base.baseId || base.id,
      name: `${base.name} (ST)`,
      tag: 'Mẫu cá nhân',
      isCustom: true,
      content: isEditingActive ? { ...content } : { ...base.content },
      style: isEditingActive ? { ...style } : { ...base.style },
      printConfig: isEditingActive ? { ...printConfig } : { ...base.printConfig },
    };

    const res = await saveCustomStickerTemplate({
      storeName,
      template: newTpl,
      createdBy: currentUser?.employee_id || currentUser?.email || '',
    });
    setCustomTemplates((prev) => [newTpl, ...prev]);
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
    selectTemplate(newTpl);
    showToast('Đã nhân bản thành mẫu cá nhân!');
  };

  const handleSaveCurrentCustom = async () => {
    const isAlreadyCustom = Boolean(activeTemplate.isCustom);
    const saved: StickerTemplate = {
      ...activeTemplate,
      id: isAlreadyCustom ? activeTemplate.id : `custom_${Date.now()}`,
      baseId: activeTemplate.baseId || activeTemplate.id,
      name: isAlreadyCustom ? activeTemplate.name : `${activeTemplate.name} (ST)`,
      tag: 'Mẫu cá nhân',
      isCustom: true,
      content: { ...content },
      style: { ...style },
      printConfig: { ...printConfig },
    };

    const res = await saveCustomStickerTemplate({
      storeName,
      template: saved,
      createdBy: currentUser?.employee_id || currentUser?.email || '',
    });
    setCustomTemplates((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
    setSelectedTemplateId(saved.id);
    showToast(
      res.storageType === 'cloud'
        ? 'Đã lưu mẫu cá nhân lên Supabase Cloud!'
        : 'Đã lưu mẫu cá nhân vào bộ nhớ cục bộ.'
    );
  };

  const handleDeleteCustom = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await removeCustomStickerTemplate(storeName, id);
    setCustomTemplates((prev) => prev.filter((item) => item.id !== id));
    if (selectedTemplateId === id) {
      const fallback = BUILTIN_STICKER_TEMPLATES.find((t) => t.category === activeCategory);
      if (fallback) selectTemplate(fallback);
    }
    showToast('Đã xóa mẫu cá nhân.');
  };

  const handleResetDefault = () => {
    const base =
      BUILTIN_STICKER_TEMPLATES.find((t) => t.id === (activeTemplate.baseId || activeTemplate.id)) ||
      activeTemplate;
    setContent({ ...base.content });
    setStyle({ ...base.style });
    setPrintConfig({ ...base.printConfig });
    showToast('Đã khôi phục thông số mặc định của mẫu.');
  };

  const handleExportJson = () => {
    const payload = {
      templateId: activeTemplate.id,
      category: activeTemplate.category,
      shape: activeTemplate.shape,
      name: activeTemplate.name,
      content,
      style,
      printConfig,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sticker_config_${activeTemplate.shape}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.content) setContent((prev) => ({ ...prev, ...parsed.content }));
        if (parsed.style) setStyle((prev) => ({ ...prev, ...parsed.style }));
        if (parsed.printConfig) setPrintConfig((prev) => ({ ...prev, ...parsed.printConfig }));
        showToast('Đã nhập file cấu hình mẫu (.json) thành công!');
      } catch {
        showToast('File JSON không hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSaveBrand = async (nextBrand: StickerBrandConfig) => {
    setBrandConfig(nextBrand);
    setShowBrandModal(false);
    const res = await saveBrandConfigToCloud({
      storeName,
      brand: nextBrand,
      updatedBy: currentUser?.employee_id || currentUser?.email || '',
    });
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
    showToast('Đã lưu & áp dụng nhận diện ST!');
  };

  const handleDownloadPng = async () => {
    setIsExportingPng(true);
    try {
      await downloadStickerPng({
        template: activeTemplate,
        content,
        style,
        brand: brandConfig,
        metrics,
        storeName,
      });
      showToast('Đã tải ảnh PNG độ phân giải cao!');
    } catch {
      showToast('Không thể xuất PNG, vui lòng thử lại.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handlePrintNow = () => {
    printStickerSheets({
      template: activeTemplate,
      content,
      style,
      brand: brandConfig,
      printConfig,
      metrics,
    });
  };

  const activeCategoryMeta = STICKER_CATEGORIES.find((c) => c.id === activeCategory);

  return (
    <div className="min-h-screen bg-slate-100/70 pb-8">
      {/* Cloud Sync Banner - Bắt buộc theo quy chuẩn 8 & 12 */}
      <div className="px-2 sm:px-4 pt-2" data-html2canvas-ignore="true" data-export-ignore="true">
        <CloudDataSyncStatusBanner
          storageType={storageType}
          syncStatus="synced"
          tableReady={tableReady}
          tableName="sticker_studio_templates"
          sqlDdl={STICKER_STUDIO_SQL_DDL}
          lastSyncTime={lastSyncTime}
          onSyncNow={loadCloudData}
          compact
        />
      </div>

      {toastMsg && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl border border-slate-700">
          {toastMsg}
        </div>
      )}

      <div className="mx-auto max-w-[1600px] px-2 sm:px-4 pt-2 space-y-3">
        {/* Studio Header Banner */}
        <header className="rounded-2xl bg-[#003DA5] px-3 sm:px-5 py-3 text-white shadow-md">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start sm:items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFD400] text-slate-900 shadow-sm">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base sm:text-lg font-black tracking-tight uppercase">
                    STICKER DESIGN STUDIO
                  </h1>
                  <span className="rounded-full bg-[#FFD400] px-2.5 py-0.5 text-[10px] font-black text-slate-900">
                    CHUẨN IN A4/A5
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-blue-100 line-clamp-1">
                  {activeCategoryMeta?.description}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBrandModal(true)}
                className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/25 transition truncate max-w-[230px]"
                title="Bấm để cấu hình nhận diện ST"
              >
                {brandConfig.storeDisplayName || storeName}
              </button>
              <button
                type="button"
                onClick={() => setShowGuideModal(true)}
                aria-label="Hướng dẫn cài đặt in Chrome chuẩn 100%"
                title="Hướng dẫn cài đặt in Chrome chuẩn 100%"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handlePrintNow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFD400] px-4 py-2 text-xs font-black text-slate-900 shadow hover:bg-yellow-300 transition"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                IN NGAY
              </button>
            </div>
          </div>
        </header>

        {/* 5 Category Tabs */}
        <nav
          aria-label="Nhóm mẫu sticker"
          className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin"
        >
          {STICKER_CATEGORIES.map((cat) => {
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySwitch(cat.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-black transition ${
                  isActive
                    ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span className="hidden sm:inline">{cat.label}</span>
                <span className="sm:hidden">{cat.shortLabel}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                    isActive ? 'bg-amber-400 text-slate-900' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {categoryCounts[cat.id]}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Main 3-Column Studio Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* LEFT PANEL: Template Library */}
          <section className="lg:col-span-3 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 px-3.5 py-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-black uppercase text-slate-800">
                  THƯ VIỆN MẪU ({visibleTemplates.length})
                </h2>
              </div>

              <div className="mt-2 flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'builtin', label: 'Chuẩn' },
                    { id: 'custom', label: `Của tôi (${customTemplates.filter((c) => c.category === activeCategory).length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLibraryFilter(tab.id)}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition ${
                      libraryFilter === tab.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative mt-2">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm nhanh mẫu sticker..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 p-2.5 max-h-[340px] lg:max-h-[620px] overflow-y-auto">
              {visibleTemplates.length === 0 ? (
                <div className="col-span-2 py-8 text-center text-xs text-slate-500">
                  Chưa có mẫu phù hợp trong nhóm này.
                </div>
              ) : (
                visibleTemplates.map((tpl) => {
                  const selected = tpl.id === activeTemplate.id;
                  const thumbSvg = renderStickerSvgString({
                    template: tpl,
                    content: tpl.content,
                    style: tpl.style,
                    brand: brandConfig,
                    responsive: true,
                  });
                  return (
                    <div
                      key={tpl.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectTemplate(tpl)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectTemplate(tpl);
                        }
                      }}
                      className={`group relative cursor-pointer rounded-xl border p-2 transition ${
                        selected
                          ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-200'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-black uppercase ${
                            tpl.isCustom
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {tpl.isCustom ? 'CÁ NHÂN' : 'CHUẨN'}
                        </span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDuplicateAsCustom(tpl);
                            }}
                            title="Nhân bản thành mẫu cá nhân"
                            aria-label={`Nhân bản mẫu ${tpl.name}`}
                            className="rounded p-1 text-slate-400 hover:bg-blue-100 hover:text-blue-700"
                          >
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          </button>
                          {tpl.isCustom && (
                            <button
                              type="button"
                              onClick={(e) => void handleDeleteCustom(tpl.id, e)}
                              title="Xóa mẫu cá nhân"
                              aria-label={`Xóa mẫu ${tpl.name}`}
                              className="rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-700"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className="mx-auto flex h-24 w-full items-center justify-center rounded-lg bg-slate-50 p-1 overflow-hidden"
                        dangerouslySetInnerHTML={{ __html: thumbSvg }}
                      />
                      <p className="mt-1.5 text-[11px] font-bold text-slate-800 line-clamp-2 leading-tight">
                        {tpl.name}
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500 truncate">{tpl.tag}</p>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* CENTER PANEL: Live Preview Canvas & Export Bar */}
          <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden">
            {/* Top Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 bg-slate-50/70">
              <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1">
                <button
                  type="button"
                  onClick={() => setCanvasMode('single')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    canvasMode === 'single'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Xem 1 Tem
                </button>
                <button
                  type="button"
                  onClick={() => setCanvasMode('sheet')}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                    canvasMode === 'sheet'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Trang In ({metrics.totalPages} tr)
                </button>
              </div>

              <div className="flex items-center gap-1">
                {canvasMode === 'sheet' && (
                  <button
                    type="button"
                    onClick={() =>
                      setPrintConfig((p) => ({ ...p, showCutLines: !p.showCutLines }))
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                      printConfig.showCutLines
                        ? 'border-blue-500 bg-blue-50 text-blue-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
                    Viền cắt
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.1) * 10) / 10))}
                  aria-label="Thu nhỏ"
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 tabular-nums"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))}
                  aria-label="Phóng to"
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Canvas Preview Area */}
            <div
              className="relative flex-1 min-h-[380px] lg:min-h-[540px] overflow-auto p-4 flex flex-col items-center justify-center"
              style={{
                backgroundColor: '#f8fafc',
                backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
            >
              <div className="mb-3 rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                {canvasMode === 'single'
                  ? `${activeTemplate.name} • ${
                      activeTemplate.isCircle
                        ? `Ø ${metrics.stickerWidthMm} mm`
                        : `${metrics.stickerWidthMm} × ${metrics.stickerHeightMm} mm`
                    }`
                  : `Khổ ${metrics.paperWidthMm}×${metrics.paperHeightMm}mm • ${metrics.cols} cột × ${metrics.rows} hàng (${metrics.totalCount} tem)`}
              </div>

              {canvasMode === 'single' ? (
                <div
                  className="rounded-2xl bg-white p-4 shadow-xl border border-slate-200 transition-transform origin-center"
                  style={{
                    width: `${Math.min(340, 290 * (activeTemplate.aspectRatio >= 1 ? 1 : activeTemplate.aspectRatio + 0.25))}px`,
                    transform: `scale(${zoom})`,
                  }}
                >
                  <div dangerouslySetInnerHTML={{ __html: mainSvgMarkup }} />
                </div>
              ) : (
                <div
                  className="bg-white shadow-xl border border-slate-300 transition-transform origin-top"
                  style={{
                    width: `${Math.round(metrics.paperWidthMm * 1.65)}px`,
                    minHeight: `${Math.round(metrics.paperHeightMm * 1.65)}px`,
                    padding: `${Math.round(printConfig.marginMm * 1.65)}px`,
                    display: 'grid',
                    gridTemplateColumns: `repeat(${metrics.cols}, 1fr)`,
                    gap: `${Math.round(printConfig.gapMm * 1.65)}px`,
                    alignContent: 'start',
                    transform: `scale(${zoom})`,
                  }}
                >
                  {Array.from({ length: Math.min(metrics.perPage, metrics.totalCount) }).map(
                    (_, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center justify-center p-0.5 ${
                          printConfig.showCutLines ? 'outline outline-1 outline-dashed outline-slate-400' : ''
                        }`}
                        dangerouslySetInnerHTML={{ __html: mainSvgMarkup }}
                      />
                    )
                  )}
                </div>
              )}
            </div>

            {/* Bottom Status & Export Bar */}
            <div className="border-t border-slate-200 bg-white px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600 tabular-nums">
                <span className="rounded-md bg-slate-100 px-2 py-0.5">
                  {metrics.paperWidthMm}×{metrics.paperHeightMm}mm
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5">
                  {activeTemplate.isCircle
                    ? `Ø ${metrics.stickerWidthMm} mm`
                    : `${metrics.stickerWidthMm}×${metrics.stickerHeightMm} mm`}
                </span>
                <span className="rounded-md bg-blue-50 text-blue-800 px-2 py-0.5">
                  {metrics.totalCount} tem • {metrics.totalPages} trang
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {canExportPngOrPdf ? (
                  <>
                    <button
                      type="button"
                      disabled={isExportingPng}
                      onClick={() => void handleDownloadPng()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
                      {isExportingPng ? 'Đang xuất...' : 'PNG'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePrintNow}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-700"
                    >
                      <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
                      Xuất PDF
                    </button>
                  </>
                ) : (
                  <span className="rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                    Hạng Basic: Chỉ hỗ trợ In
                  </span>
                )}
                <button
                  type="button"
                  onClick={handlePrintNow}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFD400] px-3 py-1.5 text-xs font-black text-slate-900 hover:bg-yellow-300"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  IN NGAY
                </button>
              </div>
            </div>
          </section>

          {/* RIGHT PANEL: 3-Tab Inspector & Sticky Footer */}
          <section className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col overflow-hidden">
            {/* Inspector Tabs */}
            <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50">
              {(
                [
                  { id: 'content', label: 'Nội Dung', icon: Type },
                  { id: 'style', label: 'Màu & Logo', icon: Palette },
                  { id: 'print', label: 'Hệ Thống In', icon: Settings2 },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = inspectorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInspectorTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-black border-b-2 transition ${
                      active
                        ? 'border-blue-600 bg-white text-blue-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Inspector Body */}
            <div className="p-3.5 space-y-3 max-h-[560px] overflow-y-auto">
              {inspectorTab === 'content' && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-slate-500">
                      Thông số mẫu đang chọn
                    </span>
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {activeTemplate.tag}
                    </span>
                  </div>

                  {/* Dynamic fields */}
                  <label className="block">
                    <span className="text-[11px] font-bold uppercase text-slate-600">
                      Tiêu đề chính
                    </span>
                    <input
                      type="text"
                      value={content.mainTitle}
                      onChange={(e) => setContent({ ...content, mainTitle: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                    />
                  </label>

                  {(activeCategory === 'trien-khai' ||
                    activeCategory === 'event' ||
                    activeCategory === 'ban-chay' ||
                    activeTemplate.shape === 'poster-golden' ||
                    activeTemplate.shape === 'hex-percent') && (
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600">
                        Tiêu đề phụ / Nhãn trên
                      </span>
                      <input
                        type="text"
                        value={content.subTitle}
                        onChange={(e) => setContent({ ...content, subTitle: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  )}

                  {(activeCategory === 'gia-soc' || activeCategory === 'gio-vang') && (
                    <>
                      <label className="block">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Tên sản phẩm
                        </span>
                        <input
                          type="text"
                          value={content.productName}
                          onChange={(e) => setContent({ ...content, productName: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase text-slate-600">
                              Giá cũ (gạch ngang)
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setContent({ ...content, oldPrice: formatVndInput(content.oldPrice) })
                              }
                              className="text-[10px] font-bold text-blue-600 hover:underline"
                            >
                              Định dạng VNĐ
                            </button>
                          </div>
                          <input
                            type="text"
                            value={content.oldPrice}
                            onChange={(e) => setContent({ ...content, oldPrice: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold focus:border-blue-600 focus:outline-none"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase text-slate-600">
                              Giá bán mới nổi bật
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setContent({ ...content, newPrice: formatVndInput(content.newPrice) })
                              }
                              className="text-[10px] font-bold text-blue-600 hover:underline"
                            >
                              Định dạng VNĐ
                            </button>
                          </div>
                          <input
                            type="text"
                            value={content.newPrice}
                            onChange={(e) => setContent({ ...content, newPrice: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-black text-rose-700 focus:border-blue-600 focus:outline-none"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {activeTemplate.shape === 'circle-bestseller-price' && (
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600">
                        Giá / Nhãn nổi bật
                      </span>
                      <input
                        type="text"
                        value={content.newPrice}
                        onChange={(e) => setContent({ ...content, newPrice: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-black text-rose-700 focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  )}

                  {activeCategory === 'gia-soc' && (
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Phần trăm giảm giá
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const pct = calcDiscountPercent(content.oldPrice, content.newPrice);
                            if (pct) setContent({ ...content, discountPercent: pct });
                          }}
                          className="text-[10px] font-bold text-blue-600 hover:underline"
                        >
                          Tính % tự động
                        </button>
                      </div>
                      <input
                        type="text"
                        value={content.discountPercent}
                        onChange={(e) =>
                          setContent({ ...content, discountPercent: e.target.value })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  )}

                  {activeCategory === 'gio-vang' && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Giờ bắt đầu
                        </span>
                        <input
                          type="time"
                          value={content.startTime}
                          onChange={(e) => setContent({ ...content, startTime: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Giờ kết thúc
                        </span>
                        <input
                          type="time"
                          value={content.endTime}
                          onChange={(e) => setContent({ ...content, endTime: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                    </div>
                  )}

                  {(activeCategory === 'trien-khai' || activeCategory === 'event') && (
                    <>
                      <label className="block">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Nội dung nhấn mạnh / Ưu đãi
                        </span>
                        <input
                          type="text"
                          value={content.highlightText}
                          onChange={(e) =>
                            setContent({ ...content, highlightText: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] font-bold uppercase text-slate-600">
                          Nội dung chi tiết chương trình
                        </span>
                        <textarea
                          rows={3}
                          value={content.detailText}
                          onChange={(e) => setContent({ ...content, detailText: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium focus:border-blue-600 focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  {activeCategory === 'ban-chay' && (
                    <div>
                      <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1.5">
                        Đường kính tem tròn (Ø {metrics.stickerWidthMm} mm)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {CIRCLE_DIAMETER_PRESETS.map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setContent({ ...content, circleDiameterMm: d });
                              setPrintConfig((p) => ({
                                ...p,
                                sizeMode: 'custom',
                                customDiameterMm: d,
                              }));
                            }}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                              metrics.stickerWidthMm === d
                                ? 'border-blue-600 bg-blue-50 text-blue-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            Ø{d}mm
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setPrintConfig((p) => ({ ...p, sizeMode: 'auto' }))
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            printConfig.sizeMode === 'auto'
                              ? 'border-blue-600 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          Tự động tối đa
                        </button>
                      </div>
                    </div>
                  )}

                  {activeCategory !== 'ban-chay' && (
                    <label className="block">
                      <span className="text-[11px] font-bold uppercase text-slate-600">
                        Thời gian áp dụng / Ghi chú chân tem
                      </span>
                      <input
                        type="text"
                        value={content.applyTime}
                        onChange={(e) => setContent({ ...content, applyTime: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  )}
                </>
              )}

              {inspectorTab === 'style' && (
                <>
                  {/* Brand Card */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">
                        {brandConfig.brandName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {brandConfig.storeDisplayName}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowBrandModal(true)}
                      className="shrink-0 rounded-lg border border-blue-300 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50"
                    >
                      Đổi nhận diện
                    </button>
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={style.showLogo}
                        onChange={(e) => setStyle({ ...style, showLogo: e.target.checked })}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      Hiện Logo
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={style.showStoreName}
                        onChange={(e) => setStyle({ ...style, showStoreName: e.target.checked })}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      Hiện Tên ST
                    </label>
                  </div>

                  <div className="border-t border-slate-200 pt-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-black uppercase text-slate-600">
                        Bảng màu nhanh
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={style.laserBlackWhite}
                          onChange={(e) =>
                            setStyle({ ...style, laserBlackWhite: e.target.checked })
                          }
                          className="rounded border-slate-300 text-slate-900"
                        />
                        In Laser Đen/Trắng
                      </label>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      {QUICK_PALETTES.map((pal) => (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() =>
                            setStyle({
                              ...style,
                              laserBlackWhite: Boolean(pal.laserBlackWhite),
                              frameColor: pal.frameColor,
                              accentColor: pal.accentColor,
                              bgColor: pal.bgColor,
                            })
                          }
                          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-slate-300"
                            style={{ backgroundColor: pal.frameColor }}
                          />
                          <span className="truncate">{pal.label}</span>
                        </button>
                      ))}
                    </div>

                    {!style.laserBlackWhite && (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {(
                          [
                            { key: 'frameColor', label: 'Màu khung' },
                            { key: 'accentColor', label: 'Màu nhấn' },
                            { key: 'bgColor', label: 'Màu nền' },
                          ] as const
                        ).map((item) => (
                          <label key={item.key} className="block">
                            <span className="text-[10px] font-bold uppercase text-slate-500">
                              {item.label}
                            </span>
                            <div className="mt-1 flex items-center gap-1 rounded-lg border border-slate-200 px-1.5 py-1">
                              <input
                                type="color"
                                value={style[item.key]}
                                onChange={(e) => setStyle({ ...style, [item.key]: e.target.value })}
                                className="h-5 w-6 cursor-pointer border-0 bg-transparent"
                              />
                              <span className="font-mono text-[10px] text-slate-700">
                                {style[item.key]}
                              </span>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <label className="block border-t border-slate-200 pt-3">
                    <span className="text-[11px] font-bold uppercase text-slate-600">
                      Font chữ tiếng Việt (Chuẩn dấu)
                    </span>
                    <select
                      value={style.fontFamily}
                      onChange={(e) =>
                        setStyle({ ...style, fontFamily: e.target.value as StickerFontId })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold focus:border-blue-600 focus:outline-none"
                    >
                      {STICKER_FONTS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="block">
                      <span className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Kích thước chữ</span>
                        <span className="tabular-nums">{Math.round(style.fontSizeScale * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.75}
                        max={1.3}
                        step={0.05}
                        value={style.fontSizeScale}
                        onChange={(e) =>
                          setStyle({ ...style, fontSizeScale: Number(e.target.value) })
                        }
                        className="mt-1 w-full"
                      />
                    </label>
                    <label className="block">
                      <span className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Độ dày viền</span>
                        <span className="tabular-nums">{Math.round(style.strokeWidthScale * 100)}%</span>
                      </span>
                      <input
                        type="range"
                        min={0.5}
                        max={2}
                        step={0.1}
                        value={style.strokeWidthScale}
                        onChange={(e) =>
                          setStyle({ ...style, strokeWidthScale: Number(e.target.value) })
                        }
                        className="mt-1 w-full"
                      />
                    </label>
                  </div>
                </>
              )}

              {inspectorTab === 'print' && (
                <>
                  <label className="block">
                    <span className="text-[11px] font-bold uppercase text-slate-600">
                      Khổ giấy in
                    </span>
                    <select
                      value={printConfig.paperPreset}
                      onChange={(e) =>
                        setPrintConfig({
                          ...printConfig,
                          paperPreset: e.target.value as StickerPrintConfig['paperPreset'],
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold focus:border-blue-600 focus:outline-none"
                    >
                      {PAPER_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {printConfig.paperPreset === 'CUSTOM' && (
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[10px] font-bold text-slate-600">Rộng giấy (mm)</span>
                        <input
                          type="number"
                          min={40}
                          max={594}
                          value={printConfig.customPaperWidthMm}
                          onChange={(e) =>
                            setPrintConfig({
                              ...printConfig,
                              customPaperWidthMm: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[10px] font-bold text-slate-600">Cao giấy (mm)</span>
                        <input
                          type="number"
                          min={40}
                          max={841}
                          value={printConfig.customPaperHeightMm}
                          onChange={(e) =>
                            setPrintConfig({
                              ...printConfig,
                              customPaperHeightMm: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold"
                        />
                      </label>
                    </div>
                  )}

                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Chế độ dàn trang
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setPrintConfig({ ...printConfig, layoutMode: 'single' })}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          printConfig.layoutMode === 'single'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        In 1 tem / trang
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintConfig({ ...printConfig, layoutMode: 'grid' })}
                        className={`rounded-lg py-1.5 text-xs font-bold ${
                          printConfig.layoutMode === 'grid'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        In nhiều tem / trang
                      </button>
                    </div>
                  </div>

                  {printConfig.layoutMode === 'grid' && (
                    <>
                      <div className="flex flex-wrap gap-1">
                        {GRID_PRESETS.map((g) => (
                          <button
                            key={g.label}
                            type="button"
                            onClick={() =>
                              setPrintConfig({
                                ...printConfig,
                                cols: g.cols,
                                rows: g.rows,
                                totalCount: g.total,
                              })
                            }
                            className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                              printConfig.cols === g.cols &&
                              printConfig.rows === g.rows &&
                              printConfig.totalCount === g.total
                                ? 'border-blue-600 bg-blue-50 text-blue-800'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <label className="block">
                          <span className="text-[10px] font-bold uppercase text-slate-500">
                            Số cột
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={printConfig.cols}
                            onChange={(e) =>
                              setPrintConfig({ ...printConfig, cols: Number(e.target.value) })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] font-bold uppercase text-slate-500">
                            Số hàng
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={12}
                            value={printConfig.rows}
                            onChange={(e) =>
                              setPrintConfig({ ...printConfig, rows: Number(e.target.value) })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold tabular-nums"
                          />
                        </label>
                        <label className="block">
                          <span className="text-[10px] font-bold uppercase text-slate-500">
                            Tổng số tem
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={300}
                            value={printConfig.totalCount}
                            onChange={(e) =>
                              setPrintConfig({ ...printConfig, totalCount: Number(e.target.value) })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold tabular-nums"
                          />
                        </label>
                      </div>
                    </>
                  )}

                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-600 block mb-1">
                      Kích thước tem (mm)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                      <button
                        type="button"
                        onClick={() => setPrintConfig({ ...printConfig, sizeMode: 'auto' })}
                        className={`rounded-lg py-1 text-xs font-bold ${
                          printConfig.sizeMode === 'auto'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        Tự động tối đa
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrintConfig({ ...printConfig, sizeMode: 'custom' })}
                        className={`rounded-lg py-1 text-xs font-bold ${
                          printConfig.sizeMode === 'custom'
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        Tùy chỉnh mm
                      </button>
                    </div>

                    {printConfig.sizeMode === 'custom' && (
                      <div className="mt-2">
                        {activeTemplate.isCircle ? (
                          <label className="block">
                            <span className="flex justify-between text-[11px] font-bold text-slate-600">
                              <span>Đường kính tem tròn</span>
                              <span className="tabular-nums">Ø {printConfig.customDiameterMm} mm</span>
                            </span>
                            <input
                              type="range"
                              min={25}
                              max={180}
                              value={printConfig.customDiameterMm}
                              onChange={(e) =>
                                setPrintConfig({
                                  ...printConfig,
                                  customDiameterMm: Number(e.target.value),
                                })
                              }
                              className="mt-1 w-full"
                            />
                          </label>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <label className="block">
                              <span className="text-[10px] font-bold text-slate-600">Rộng (mm)</span>
                              <input
                                type="number"
                                min={20}
                                max={300}
                                value={printConfig.customWidthMm}
                                onChange={(e) =>
                                  setPrintConfig({
                                    ...printConfig,
                                    customWidthMm: Number(e.target.value),
                                  })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
                              />
                            </label>
                            <label className="block">
                              <span className="text-[10px] font-bold text-slate-600">Cao (mm)</span>
                              <input
                                type="number"
                                min={20}
                                max={400}
                                value={printConfig.customHeightMm}
                                onChange={(e) =>
                                  setPrintConfig({
                                    ...printConfig,
                                    customHeightMm: Number(e.target.value),
                                  })
                                }
                                className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-bold"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Khoảng cách (mm)</span>
                        <span className="tabular-nums">{printConfig.gapMm} mm</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={25}
                        value={printConfig.gapMm}
                        onChange={(e) =>
                          setPrintConfig({ ...printConfig, gapMm: Number(e.target.value) })
                        }
                        className="mt-1 w-full"
                      />
                    </label>
                    <label className="block">
                      <span className="flex justify-between text-[11px] font-bold text-slate-600">
                        <span>Lề giấy (mm)</span>
                        <span className="tabular-nums">{printConfig.marginMm} mm</span>
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={25}
                        value={printConfig.marginMm}
                        onChange={(e) =>
                          setPrintConfig({ ...printConfig, marginMm: Number(e.target.value) })
                        }
                        className="mt-1 w-full"
                      />
                    </label>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printConfig.showCutLines}
                      onChange={(e) =>
                        setPrintConfig({ ...printConfig, showCutLines: e.target.checked })
                      }
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Hiển thị đường nét đứt cắt tem
                  </label>
                </>
              )}
            </div>

            {/* Sticky Footer Actions */}
            <div className="border-t border-slate-200 bg-slate-50 p-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleSaveCurrentCustom()}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white hover:bg-emerald-700 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Lưu Mẫu Cá Nhân
              </button>
              <button
                type="button"
                onClick={() => void handleDuplicateAsCustom()}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-blue-300 bg-white px-2.5 py-2 text-xs font-bold text-blue-700 hover:bg-blue-50 whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Nhân Bản
              </button>
              <button
                type="button"
                onClick={handleResetDefault}
                title="Khôi phục mặc định"
                aria-label="Khôi phục mặc định"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                title="Lưu file cấu hình mẫu (.json)"
                aria-label="Lưu file cấu hình mẫu (.json)"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => jsonInputRef.current?.click()}
                title="Nhập file cấu hình mẫu (.json)"
                aria-label="Nhập file cấu hình mẫu (.json)"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-100"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </section>
        </div>
      </div>

      <BrandConfigModal
        isOpen={showBrandModal}
        initialBrand={brandConfig}
        onClose={() => setShowBrandModal(false)}
        onSave={(b) => void handleSaveBrand(b)}
      />

      <PrintGuideModal
        isOpen={showGuideModal}
        metrics={metrics}
        onClose={() => setShowGuideModal(false)}
        onPrintNow={handlePrintNow}
      />
    </div>
  );
}
