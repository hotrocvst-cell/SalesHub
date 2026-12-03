import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchEmployees, fetchStores } from '../../../core/lib/storage';
import type { EmployeeItem, StoreItem } from '../../../core/lib/storage';
import {
  formatStoreDisplayName,
  getShortStoreName,
  isStoreMatch,
} from '../../../core/lib/formatters';
import { useAuth } from '../../../shared/contexts/AuthContext';
import { useUserStoreFilter } from '../../../shared/hooks/useUserStoreFilter';
import { DECOR_CEILING_FILES, DECOR_CUTOUT_GROUPS } from '../data/decorCatalog';
import { PRINT_TOOLS_CATALOG, getExactTemplateByRel } from '../data/printCatalog';
import {
  deletePrintPreset,
  fetchStorePrintPresets,
  upsertPrintPreset,
} from '../services/printPresetCloudService';
import type {
  BagQrRow,
  FifoPrintConfig,
  PaperSize,
  PrintCategoryKey,
  PrintPresetPayload,
  PrintPresetRecord,
  StoreAddressSlipConfig,
  TransferPackageConfig,
  WarrantyDeliveryConfig,
} from '../types';
import {
  BAG_PRESET_ALL_COUNTERS,
  renderBagCodeSheetHtml,
} from '../utils/bagCodeSheetBuilder';
import {
  getDefaultTransferPackageConfig,
  renderTransferPackageSheetHtml,
  TRANSFER_PACKAGE_SCOPED_CSS,
} from '../utils/transferPackageSheetBuilder';
import {
  MATERIAL_PRICE_SCOPED_CSS,
  renderMaterialPriceSheetHtml,
} from '../utils/materialPriceSheetBuilder';
import {
  RECORD_EXTRA_SCOPED_CSS,
  renderExtraRecordTemplateHtml,
} from '../utils/recordTemplatesBuilder';
import {
  DEFAULT_WARRANTY_DELIVERY_CONFIG,
  getWarrantyDeliveryScopedCss,
  renderWarrantyDeliverySheetHtml,
} from '../utils/warrantyDeliverySheetBuilder';
import {
  FIFO_SCOPED_CSS,
  getDefaultFifoConfig,
  renderFifoSheetHtml,
} from '../utils/fifoSheetBuilder';
import {
  DEFAULT_STORE_ADDRESS_SLIP_CONFIG,
  getStoreAddressSlipScopedCss,
  renderStoreAddressSlipSheetHtml,
} from '../utils/storeAddressSlipBuilder';
import { injectStorePlaceholders, type BatchFieldSlot } from '../utils/exactSheetEngine';
import type { ExactPaperHandle } from '../components/ExactPaperWorkspace';

export interface UsePrintHubControllerOptions {
  fixedCategory?: PrintCategoryKey;
  defaultToolId?: string;
}

export function usePrintHubController(options?: UsePrintHubControllerOptions) {
  const { currentUser, isAdmin } = useAuth();
  const paperHandleRef = useRef<ExactPaperHandle | null>(null);
  const fixedCategory = options?.fixedCategory;

  const [stores, setStores] = useState<StoreItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [selectedStore, setSelectedStore] = useState<string>('all');

  const { allowedStores, isLockedToSingleStore, canViewAllStores } = useUserStoreFilter(
    stores,
    selectedStore,
    setSelectedStore
  );

  const initialTool = useMemo(() => {
    if (options?.defaultToolId) {
      const found = PRINT_TOOLS_CATALOG.find((t) => t.id === options.defaultToolId);
      if (found) return found;
    }
    if (fixedCategory) {
      const found = PRINT_TOOLS_CATALOG.find((t) => t.category === fixedCategory);
      if (found) return found;
    }
    return PRINT_TOOLS_CATALOG[0];
  }, [fixedCategory, options?.defaultToolId]);

  const [activeCategory, setActiveCategory] = useState<PrintCategoryKey>(
    fixedCategory || initialTool.category || 'sticker'
  );
  const [activeToolId, setActiveToolId] = useState<string>(initialTool.id);
  const [activeVariantRel, setActiveVariantRel] = useState<string>(
    initialTool.variants[0]?.rel || 'in-sticker/in-ptg-6s.html'
  );
  const [paperSize, setPaperSize] = useState<PaperSize>(
    initialTool.variants[0]?.paperSize || 'A4'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [syncAllCards, setSyncAllCards] = useState(true);
  const [batchSlots, setBatchSlots] = useState<BatchFieldSlot[]>([]);
  const [cardCount, setCardCount] = useState(0);
  const [resetCounter, setResetCounter] = useState(0);

  const [bagRows, setBagRows] = useState<BagQrRow[]>(() => [...BAG_PRESET_ALL_COUNTERS]);
  const [bagSheetHtml, setBagSheetHtml] = useState('');
  const [transferPackage, setTransferPackage] = useState<TransferPackageConfig>(() =>
    getDefaultTransferPackageConfig()
  );
  const [fifoConfig, setFifoConfig] = useState<FifoPrintConfig>(() => getDefaultFifoConfig());
  const [warrantyDelivery, setWarrantyDelivery] = useState<WarrantyDeliveryConfig>(() => {
    try {
      const raw = localStorage.getItem('saleshub_warranty_delivery_cfg_v1');
      if (raw) return { ...DEFAULT_WARRANTY_DELIVERY_CONFIG, ...JSON.parse(raw) };
    } catch {}
    return { ...DEFAULT_WARRANTY_DELIVERY_CONFIG };
  });
  const [warrantySheetHtml, setWarrantySheetHtml] = useState('');
  const [storeAddressSlip, setStoreAddressSlip] = useState<StoreAddressSlipConfig>(() => {
    try {
      const raw = localStorage.getItem('saleshub_store_address_slip_cfg_v1');
      if (raw) return { ...DEFAULT_STORE_ADDRESS_SLIP_CONFIG, ...JSON.parse(raw) };
    } catch {}
    return { ...DEFAULT_STORE_ADDRESS_SLIP_CONFIG };
  });
  const [storeAddressSlipHtml, setStoreAddressSlipHtml] = useState('');

  const [decorCeilingVariant, setDecorCeilingVariant] = useState(1);
  const [decorCutoutGroup, setDecorCutoutGroup] = useState<'hoa' | 'sao' | 'ong' | 'buom'>('hoa');
  const [decorCutoutVariant, setDecorCutoutVariant] = useState(1);
  const [decorCopies, setDecorCopies] = useState<1 | 2>(1);

  const [presets, setPresets] = useState<PrintPresetRecord[]>([]);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [storageType, setStorageType] = useState<'cloud' | 'local'>('cloud');
  const [tableReady, setTableReady] = useState(true);
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    Promise.all([fetchStores(), fetchEmployees()])
      .then(([s, e]) => {
        setStores(Array.isArray(s) ? s : s?.data || []);
        setEmployees(Array.isArray(e) ? e : e?.data || []);
      })
      .catch(() => {
        setStores([]);
        setEmployees([]);
      });
  }, []);

  const activeStoreFull = useMemo(() => {
    if (!selectedStore || selectedStore === 'all') {
      return allowedStores[0] ? formatStoreDisplayName(allowedStores[0].name) : 'CỬA HÀNG ST';
    }
    return formatStoreDisplayName(selectedStore);
  }, [selectedStore, allowedStores]);

  const activeStoreShort = useMemo(() => getShortStoreName(activeStoreFull), [activeStoreFull]);

  const storeEmployees = useMemo(() => {
    const active = employees.filter((e) => e.is_active !== false && e.status !== 'inactive');
    if (!selectedStore || selectedStore === 'all') return active;
    return active.filter((e) => isStoreMatch(e.store_name, selectedStore, stores));
  }, [employees, selectedStore, stores]);

  const activeTool = useMemo(
    () => PRINT_TOOLS_CATALOG.find((t) => t.id === activeToolId) || PRINT_TOOLS_CATALOG[0],
    [activeToolId]
  );

  const selectTool = useCallback((toolId: string) => {
    const found = PRINT_TOOLS_CATALOG.find((t) => t.id === toolId);
    if (!found) return;
    if (fixedCategory && found.category !== fixedCategory) return;
    setActiveToolId(found.id);
    setActiveCategory(found.category);
    const firstVar = found.variants[0];
    if (firstVar) {
      setActiveVariantRel(firstVar.rel);
      setPaperSize(firstVar.paperSize || 'A4');
    }
    setActivePresetId(null);
  }, [fixedCategory]);

  useEffect(() => {
    if (fixedCategory && fixedCategory !== activeCategory) {
      setActiveCategory(fixedCategory);
      const first = PRINT_TOOLS_CATALOG.find((t) => t.category === fixedCategory);
      if (first) {
        setActiveToolId(first.id);
        const firstVar = first.variants[0];
        if (firstVar) {
          setActiveVariantRel(firstVar.rel);
          setPaperSize(firstVar.paperSize || 'A4');
        }
        setActivePresetId(null);
      }
    }
  }, [fixedCategory, activeCategory]);

  useEffect(() => {
    if (activeToolId !== 'wrk_codetui') return;
    let cancelled = false;
    void renderBagCodeSheetHtml(bagRows).then((html) => {
      if (!cancelled) setBagSheetHtml(html);
    });
    return () => {
      cancelled = true;
    };
  }, [activeToolId, bagRows]);

  useEffect(() => {
    if (activeToolId !== 'sls_csbh_giao_hang') return;
    try {
      localStorage.setItem('saleshub_warranty_delivery_cfg_v1', JSON.stringify(warrantyDelivery));
    } catch {}
    let cancelled = false;
    void renderWarrantyDeliverySheetHtml(warrantyDelivery, activeVariantRel).then((html) => {
      if (!cancelled) setWarrantySheetHtml(html);
    });
    return () => {
      cancelled = true;
    };
  }, [activeToolId, warrantyDelivery, activeVariantRel]);

  useEffect(() => {
    if (activeToolId !== 'wrk_phieu_dia_chi_st') return;
    try {
      localStorage.setItem('saleshub_store_address_slip_cfg_v1', JSON.stringify(storeAddressSlip));
    } catch {}
    let cancelled = false;
    void renderStoreAddressSlipSheetHtml(storeAddressSlip).then((html) => {
      if (!cancelled) setStoreAddressSlipHtml(html);
    });
    return () => {
      cancelled = true;
    };
  }, [activeToolId, storeAddressSlip]);

  const loadPresets = useCallback(async () => {
    const res = await fetchStorePrintPresets(selectedStore || 'all', activeToolId);
    setPresets(res.data);
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
  }, [selectedStore, activeToolId]);

  useEffect(() => {
    void loadPresets();
  }, [loadPresets]);

  const exactTemplate = useMemo(
    () => getExactTemplateByRel(activeVariantRel),
    [activeVariantRel]
  );

  const { scopedCss, renderedHtml } = useMemo(() => {
    if (activeCategory === 'decor') {
      const file =
        activeToolId === 'dec_ceiling'
          ? DECOR_CEILING_FILES.find((f) => f.variant === decorCeilingVariant) || DECOR_CEILING_FILES[0]
          : (DECOR_CUTOUT_GROUPS[decorCutoutGroup]?.files || []).find(
              (f) => f.num === decorCutoutVariant
            ) || DECOR_CUTOUT_GROUPS.hoa.files[0];

      const decorCss =
        decorCopies === 2
          ? '#sal-print-paper .decor-wrap { display:grid; grid-template-rows:1fr 1fr; height:1055px; gap:10px; } #sal-print-paper .decor-cell { display:flex; align-items:center; justify-content:center; border:1px dashed #cbd5e1; overflow:hidden; } #sal-print-paper img { max-width:100%; max-height:100%; object-fit:contain; }'
          : '#sal-print-paper .decor-wrap { display:flex; align-items:center; justify-content:center; height:1055px; } #sal-print-paper img { max-width:100%; max-height:100%; object-fit:contain; }';

      const decorHtml =
        decorCopies === 2
          ? `<div class="decor-wrap"><div class="decor-cell"><img src="${file.src}" alt="Trang trí ST" /></div><div class="decor-cell"><img src="${file.src}" alt="Trang trí ST" /></div></div>`
          : `<div class="decor-wrap"><img src="${file.src}" alt="Trang trí ST" /></div>`;
      return { scopedCss: decorCss, renderedHtml: decorHtml };
    }

    if (activeToolId === 'wrk_kienchuyenkho') {
      return {
        scopedCss: TRANSFER_PACKAGE_SCOPED_CSS,
        renderedHtml: renderTransferPackageSheetHtml(transferPackage),
      };
    }

    if (activeToolId === 'wrk_tem_fifo') {
      return {
        scopedCss: FIFO_SCOPED_CSS,
        renderedHtml: renderFifoSheetHtml(fifoConfig),
      };
    }

    if (activeToolId === 'wrk_phieu_dia_chi_st') {
      return {
        scopedCss: getStoreAddressSlipScopedCss(storeAddressSlip.density),
        renderedHtml: storeAddressSlipHtml,
      };
    }

    if (activeToolId === 'sls_vattu') {
      return {
        scopedCss: MATERIAL_PRICE_SCOPED_CSS,
        renderedHtml: renderMaterialPriceSheetHtml(activeVariantRel, activeStoreShort),
      };
    }

    if (activeToolId === 'sls_csbh_giao_hang') {
      return {
        scopedCss: getWarrantyDeliveryScopedCss(activeVariantRel),
        renderedHtml: warrantySheetHtml,
      };
    }

    if (activeToolId === 'rec_bb_khong_khui_seal' || activeToolId === 'rec_bb_tinh_trang_hang') {
      return {
        scopedCss: RECORD_EXTRA_SCOPED_CSS,
        renderedHtml: renderExtraRecordTemplateHtml(activeToolId, activeStoreShort, activeStoreFull),
      };
    }

    const baseHtml = exactTemplate?.html || '';
    const htmlWithData =
      activeToolId === 'wrk_codetui'
        ? bagSheetHtml
        : injectStorePlaceholders(baseHtml, activeStoreShort, activeStoreFull);

    return { scopedCss: exactTemplate?.css || '', renderedHtml: htmlWithData };
  }, [
    activeCategory,
    activeToolId,
    decorCeilingVariant,
    decorCutoutGroup,
    decorCutoutVariant,
    decorCopies,
    exactTemplate,
    bagSheetHtml,
    warrantySheetHtml,
    storeAddressSlipHtml,
    transferPackage,
    fifoConfig,
    storeAddressSlip,
    activeVariantRel,
    activeStoreShort,
    activeStoreFull,
  ]);

  const handleBatchStateReady = useCallback((slots: BatchFieldSlot[], count: number) => {
    setBatchSlots(slots);
    setCardCount(count);
  }, []);

  const handleBatchSlotChange = (slotIdx: number, nextValue: string) => {
    setBatchSlots((prev) =>
      prev.map((s) => (s.slotIdx === slotIdx ? { ...s, value: nextValue } : s))
    );
    paperHandleRef.current?.applyBatchSlot(slotIdx, nextValue, syncAllCards);
  };

  const handleSavePreset = async (presetName: string) => {
    setSavingPreset(true);
    const basePayload: PrintPresetPayload = {
      variantRel: activeVariantRel,
      paperSize,
      bagRows: activeToolId === 'wrk_codetui' ? bagRows : undefined,
      transferPackage: activeToolId === 'wrk_kienchuyenkho' ? transferPackage : undefined,
      fifoConfig: activeToolId === 'wrk_tem_fifo' ? fifoConfig : undefined,
      storeAddressSlip: activeToolId === 'wrk_phieu_dia_chi_st' ? storeAddressSlip : undefined,
      warrantyDelivery: activeToolId === 'sls_csbh_giao_hang' ? warrantyDelivery : undefined,
      decorVariant: activeToolId === 'dec_ceiling' ? decorCeilingVariant : decorCutoutVariant,
      decorGroup: activeToolId === 'dec_cutouts' ? decorCutoutGroup : undefined,
      decorCopies: activeCategory === 'decor' ? decorCopies : undefined,
    };
    const finalPayload = paperHandleRef.current
      ? paperHandleRef.current.captureSnapshot(basePayload)
      : basePayload;

    const res = await upsertPrintPreset({
      storeName: selectedStore || 'all',
      toolId: activeToolId,
      presetName,
      paperSize,
      configJson: finalPayload,
      createdBy: currentUser?.full_name || currentUser?.employee_id || '',
    });
    setStorageType(res.storageType);
    setTableReady(res.tableReady);
    setActivePresetId(res.record.id);
    setSavingPreset(false);
    await loadPresets();
  };

  const handleApplyPreset = (preset: PrintPresetRecord) => {
    setActivePresetId(preset.id);
    const p = preset.config_json;
    if (p.variantRel) setActiveVariantRel(p.variantRel);
    setPaperSize(p.paperSize || preset.paper_size || 'A4');
    if (p.bagRows) setBagRows(p.bagRows);
    if (p.transferPackage) setTransferPackage(p.transferPackage);
    if (p.fifoConfig) setFifoConfig(p.fifoConfig);
    if (p.storeAddressSlip) setStoreAddressSlip(p.storeAddressSlip);
    if (p.warrantyDelivery) setWarrantyDelivery(p.warrantyDelivery);
    if (p.decorGroup) setDecorCutoutGroup(p.decorGroup);
    if (p.decorVariant) {
      if (activeToolId === 'dec_ceiling') setDecorCeilingVariant(p.decorVariant);
      else setDecorCutoutVariant(p.decorVariant);
    }
    if (p.decorCopies) setDecorCopies(p.decorCopies);
    setTimeout(() => paperHandleRef.current?.applySnapshot(p), 60);
  };

  const handleDeletePreset = async (preset: PrintPresetRecord) => {
    await deletePrintPreset(preset.id, selectedStore || 'all');
    if (activePresetId === preset.id) setActivePresetId(null);
    await loadPresets();
  };

  return {
    isAdmin,
    paperHandleRef,
    allowedStores,
    isLockedToSingleStore,
    canViewAllStores,
    selectedStore,
    setSelectedStore,
    activeStoreShort,
    storeEmployees,
    fixedCategory,
    activeCategory,
    activeToolId,
    activeTool,
    activeVariantRel,
    setActiveVariantRel,
    paperSize,
    setPaperSize,
    searchQuery,
    setSearchQuery,
    selectTool,
    syncAllCards,
    setSyncAllCards,
    batchSlots,
    cardCount,
    resetCounter,
    setResetCounter,
    bagRows,
    setBagRows,
    transferPackage,
    setTransferPackage,
    fifoConfig,
    setFifoConfig,
    storeAddressSlip,
    setStoreAddressSlip,
    warrantyDelivery,
    setWarrantyDelivery,
    decorCeilingVariant,
    setDecorCeilingVariant,
    decorCutoutGroup,
    setDecorCutoutGroup,
    decorCutoutVariant,
    setDecorCutoutVariant,
    decorCopies,
    setDecorCopies,
    presets,
    activePresetId,
    setActivePresetId,
    storageType,
    tableReady,
    savingPreset,
    scopedCss,
    renderedHtml,
    handleBatchStateReady,
    handleBatchSlotChange,
    handleSavePreset,
    handleApplyPreset,
    handleDeletePreset,
  };
}

