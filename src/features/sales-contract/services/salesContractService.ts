import { supabase } from '../../../core/lib/supabase';
import type {
    ContractMeta,
    ContractProductItem,
    PartyInfo,
    SavedContractRecord,
    SavedParty,
    SellerPreset
} from '../types';
import { MAX_SAVED_CONTRACTS_PER_USER } from '../types';

export const SALES_CONTRACT_TABLE_NAME = 'sales_contract_records';
export const SELLER_PRESETS_TABLE_NAME = 'sales_contract_seller_presets';
export const SAVED_PARTIES_TABLE_NAME = 'sales_contract_saved_parties';

const LOCAL_PRESETS_KEY = 'saleshub_contract_seller_presets_v1';
const LOCAL_PARTIES_KEY = 'saleshub_contract_saved_parties_v1';
const LOCAL_CONTRACTS_KEY = 'saleshub_contract_records_v1';
const LOCAL_STORE_NAMES_KEY = 'saleshub_contract_saved_store_names_v1';
const SEEDED_MARKER_ID = '__seeded_marker__';
export const STORE_NAME_RECORD_PREFIX = 'store-name-';

export interface SavedStoreName {
    id: string;
    name: string;
    ownerEmployeeId: string;
    updatedAt: string;
}

export const SALES_CONTRACT_SQL_DDL = `-- Khởi tạo 3 bảng lưu trữ Cloud cho phân hệ Hợp đồng mua bán
CREATE TABLE IF NOT EXISTS public.sales_contract_seller_presets (
    id TEXT PRIMARY KEY,
    region_name TEXT NOT NULL,
    contract_prefix TEXT NOT NULL DEFAULT 'KD-DMX/HĐMB',
    party_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_default BOOLEAN NOT NULL DEFAULT false,
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sales_contract_saved_parties (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('buyer', 'seller')),
    label TEXT NOT NULL,
    party_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    owner_employee_id TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contract_saved_parties_owner
    ON public.sales_contract_saved_parties (owner_employee_id, role);

CREATE TABLE IF NOT EXISTS public.sales_contract_records (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    owner_employee_id TEXT NOT NULL,
    owner_name TEXT,
    selected_docs JSONB NOT NULL DEFAULT '[]'::jsonb,
    meta JSONB NOT NULL DEFAULT '{}'::jsonb,
    seller_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    buyer_info JSONB NOT NULL DEFAULT '{}'::jsonb,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contract_records_owner
    ON public.sales_contract_records (owner_employee_id, updated_at DESC);

ALTER TABLE public.sales_contract_seller_presets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_contract_saved_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_contract_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all sales_contract_seller_presets" ON public.sales_contract_seller_presets;
CREATE POLICY "Allow all sales_contract_seller_presets"
    ON public.sales_contract_seller_presets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all sales_contract_saved_parties" ON public.sales_contract_saved_parties;
CREATE POLICY "Allow all sales_contract_saved_parties"
    ON public.sales_contract_saved_parties FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all sales_contract_records" ON public.sales_contract_records;
CREATE POLICY "Allow all sales_contract_records"
    ON public.sales_contract_records FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);`;

export function createEmptyPartyInfo(): PartyInfo {
    return {
        companyName: '',
        registeredAddress: '',
        operatingAddress: '',
        storeName: '',
        storeAddress: '',
        taxCode: '',
        phoneFax: '',
        bankAccount: '',
        bankName: '',
        bankBranch: '',
        swiftCode: '',
        representative: '',
        representativeTitle: '',
        contactPerson: '',
        contactPhone: ''
    };
}

export function createDefaultContractMeta(): ContractMeta {
    const today = new Date().toISOString().slice(0, 10);
    const currentYear = String(new Date().getFullYear());
    return {
        contractNumber: '',
        contractYear: currentYear,
        contractPrefix: 'KD-DMX/HĐMB',
        acceptanceNumber: '',
        liquidationNumber: '',
        signDate: today,
        handoverDate: today,
        liquidationDate: today,
        quoteDate: today,
        quoteValidUntil: today,
        deliveryAddress: '',
        paymentPlace: 'TP. Hồ Chí Minh',
        enableComboDiscount: false,
        comboDiscountPercent: 3,
        enableGeneralPromo: false,
        generalPromoTitle: 'Chương trình khuyến mãi chung khi mua máy lạnh tại Điện máy Xanh',
        generalPromoContent: [
            '1. Tặng Combo vật tư (Dây điện từ dàn lạnh đến dàn nóng, Simili, miễn phí tối đa 5 mét ống đồng, ống nước)',
            '2. Miễn phí Lắp đặt',
            '3. Mua Đồng hồ thời trang giảm 40% cho Đồng hồ dưới 3 triệu, giảm 30% cho Đồng hồ từ 3 triệu trở lên (không kèm KM khác)',
            '4. Giảm giá 20% dịch vụ vệ sinh Máy lạnh (trong 1 năm từ ngày mua Máy lạnh)',
            '5. Tặng suất mua 1 trong 9 Máy lọc nước giảm đến 2,000,000đ'
        ].join('\n'),
        quotationNotes: [
            '1. Giá trên đã bao gồm VAT.',
            '2. Thanh toán bằng chuyển khoản hoặc tiền mặt trước khi nhận hàng.',
            '3. Hàng hoá được bảo hành theo tiêu chuẩn nhà sản xuất và phân phối.',
            '4. Hàng hóa được giao tại 34 tỉnh thành.',
            '5. Thông tin chuyển khoản: Chuyển khoản qua ngân hàng cho chúng tôi theo thông tin bên dưới.'
        ]
    };
}

export function getDefaultSellerPresets(): SellerPreset[] {
    return [
        {
            id: 'preset-dmx-hcm',
            regionName: 'Hồ Chí Minh / Miền Nam (ĐMX)',
            contractPrefix: 'KD-DMX/HĐMB',
            isDefault: true,
            info: {
                companyName: 'CÔNG TY CỔ PHẦN ĐẦU TƯ ĐIỆN MÁY XANH',
                registeredAddress: '128 Trần Quang Khải, P. Tân Định, Quận 01, Tp. HCM',
                operatingAddress: 'Lô T2-1.2, Đường D1, Khu Công Nghệ Cao, P. Tân Phú, TP. Thủ Đức, TP.HCM.',
                storeName: 'Siêu thị Điện máy Xanh 290 Trương Công Định',
                taxCode: '0303217354',
                phoneFax: '1900 232460',
                bankAccount: '',
                bankName: '',
                bankBranch: '',
                swiftCode: '',
                representative: '',
                representativeTitle: 'GIÁM ĐỐC BÁN HÀNG',
                contactPerson: '',
                contactPhone: ''
            }
        },
        {
            id: 'preset-tgdd-brvt',
            regionName: 'Chi nhánh Bà Rịa - Vũng Tàu (290 Trương Công Định)',
            contractPrefix: 'KD-DMX/HĐMB',
            isDefault: false,
            info: {
                companyName: 'CHI NHÁNH CÔNG TY CỔ PHẦN THẾ GIỚI DI ĐỘNG',
                registeredAddress: 'Số 290 Trương Công Định, Phường 8, Thành Phố Vũng Tàu, Tỉnh Bà Rịa - Vũng Tàu, Việt Nam',
                operatingAddress: 'Số 290 Trương Công Định, Phường 8, Thành Phố Vũng Tàu, Tỉnh Bà Rịa - Vũng Tàu, Việt Nam',
                storeName: 'Siêu thị 290 Trương Công Định',
                taxCode: '0303217354-013',
                phoneFax: '1900 232460 (Bán hàng) - 1900 232463 (Bảo hành)',
                bankAccount: '',
                bankName: 'VIETCOMBANK',
                bankBranch: '',
                swiftCode: '',
                representative: 'Ông Lê Hoàng Hiếu',
                representativeTitle: 'Giám Đốc Vùng (RSM)',
                contactPerson: '',
                contactPhone: ''
            }
        }
    ];
}

function isMissingTableError(error: unknown): boolean {
    if (!error || typeof error !== 'object') return false;
    const err = error as { code?: string; message?: string };
    return err.code === 'PGRST205' || (typeof err.message === 'string' && err.message.includes('Could not find the table'));
}

function readLocal<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
        return fallback;
    }
}

function writeLocal<T>(key: string, value: T): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Bỏ qua nếu đầy bộ nhớ trình duyệt
    }
}

export interface ContractDataLoadResult {
    presets: SellerPreset[];
    savedParties: SavedParty[];
    savedStoreNames: SavedStoreName[];
    savedContracts: SavedContractRecord[];
    storageType: 'cloud' | 'local';
    tableReady: boolean;
    syncStatus: 'synced' | 'unsynced' | 'error';
    lastSyncTime: string;
}

export async function loadAllContractData(
    ownerEmployeeId: string,
    maxSavedContracts: number = MAX_SAVED_CONTRACTS_PER_USER
): Promise<ContractDataLoadResult> {
    const nowIso = new Date().toISOString();
    const fallbackPresets = readLocal<SellerPreset[]>(LOCAL_PRESETS_KEY, getDefaultSellerPresets());
    const fallbackParties = readLocal<SavedParty[]>(LOCAL_PARTIES_KEY, []).filter(
        p => p.ownerEmployeeId === ownerEmployeeId && !p.id.startsWith(STORE_NAME_RECORD_PREFIX)
    );
    const fallbackStoreNames = readLocal<SavedStoreName[]>(LOCAL_STORE_NAMES_KEY, []).filter(
        s => s.ownerEmployeeId === ownerEmployeeId
    );
    const fallbackContracts = readLocal<SavedContractRecord[]>(LOCAL_CONTRACTS_KEY, []).filter(
        c => c.ownerEmployeeId === ownerEmployeeId
    );

    try {
        const [presetsRes, partiesRes, recordsRes] = await Promise.all([
            supabase.from(SELLER_PRESETS_TABLE_NAME).select('*').order('is_default', { ascending: false }),
            supabase
                .from(SAVED_PARTIES_TABLE_NAME)
                .select('*')
                .eq('owner_employee_id', ownerEmployeeId)
                .order('updated_at', { ascending: false }),
            supabase
                .from(SALES_CONTRACT_TABLE_NAME)
                .select('*')
                .eq('owner_employee_id', ownerEmployeeId)
                .order('updated_at', { ascending: false })
                .limit(maxSavedContracts)
        ]);

        const anyMissing =
            isMissingTableError(presetsRes.error) ||
            isMissingTableError(partiesRes.error) ||
            isMissingTableError(recordsRes.error);

        if (anyMissing) {
            return {
                presets: fallbackPresets,
                savedParties: fallbackParties,
                savedStoreNames: fallbackStoreNames,
                savedContracts: fallbackContracts,
                storageType: 'local',
                tableReady: false,
                syncStatus: 'unsynced',
                lastSyncTime: nowIso
            };
        }

        if (presetsRes.error || partiesRes.error || recordsRes.error) {
            throw presetsRes.error || partiesRes.error || recordsRes.error;
        }

        let presets: SellerPreset[];
        if (presetsRes.data && presetsRes.data.length === 0) {
            const defaults = getDefaultSellerPresets();
            const seedRows = [
                {
                    id: SEEDED_MARKER_ID,
                    region_name: '__system_marker__',
                    contract_prefix: 'KD-DMX/HĐMB',
                    party_info: {},
                    is_default: false,
                    updated_by: 'system',
                    updated_at: nowIso
                },
                ...defaults.map(p => ({
                    id: p.id,
                    region_name: p.regionName,
                    contract_prefix: p.contractPrefix,
                    party_info: p.info,
                    is_default: Boolean(p.isDefault),
                    updated_by: 'system',
                    updated_at: nowIso
                }))
            ];
            await supabase.from(SELLER_PRESETS_TABLE_NAME).upsert(seedRows);
            presets = defaults;
        } else {
            presets = (presetsRes.data || [])
                .filter(row => row.id !== SEEDED_MARKER_ID)
                .map(row => ({
                    id: row.id,
                    regionName: row.region_name,
                    contractPrefix: row.contract_prefix || 'KD-DMX/HĐMB',
                    info: { ...createEmptyPartyInfo(), ...(row.party_info || {}) },
                    isDefault: Boolean(row.is_default),
                    updatedBy: row.updated_by || undefined,
                    updatedAt: row.updated_at || undefined
                }));
        }

        const rawPartyRows = partiesRes.data || [];
        const savedParties: SavedParty[] = rawPartyRows
            .filter(row => !String(row.id || '').startsWith(STORE_NAME_RECORD_PREFIX))
            .map(row => ({
                id: row.id,
                role: row.role,
                label: row.label,
                info: { ...createEmptyPartyInfo(), ...(row.party_info || {}) },
                ownerEmployeeId: row.owner_employee_id,
                updatedAt: row.updated_at
            }));

        const savedStoreNames: SavedStoreName[] = rawPartyRows
            .filter(row => String(row.id || '').startsWith(STORE_NAME_RECORD_PREFIX))
            .map(row => ({
                id: row.id,
                name: String(row.label || row.party_info?.storeName || '').trim(),
                ownerEmployeeId: row.owner_employee_id,
                updatedAt: row.updated_at
            }))
            .filter(s => s.name.length > 0);

        const savedContracts: SavedContractRecord[] = (recordsRes.data || []).map(row => ({
            id: row.id,
            title: row.title,
            ownerEmployeeId: row.owner_employee_id,
            ownerName: row.owner_name || '',
            selectedDocs: Array.isArray(row.selected_docs) ? row.selected_docs : ['contract'],
            meta: { ...createDefaultContractMeta(), ...(row.meta || {}) },
            seller: { ...createEmptyPartyInfo(), ...(row.seller_info || {}) },
            buyer: { ...createEmptyPartyInfo(), ...(row.buyer_info || {}) },
            items: Array.isArray(row.items) ? (row.items as ContractProductItem[]) : [],
            createdAt: row.created_at,
            updatedAt: row.updated_at
        }));

        writeLocal(LOCAL_PRESETS_KEY, presets);
        writeLocal(LOCAL_PARTIES_KEY, savedParties);
        writeLocal(LOCAL_STORE_NAMES_KEY, savedStoreNames);
        writeLocal(LOCAL_CONTRACTS_KEY, savedContracts);

        return {
            presets,
            savedParties,
            savedStoreNames,
            savedContracts,
            storageType: 'cloud',
            tableReady: true,
            syncStatus: 'synced',
            lastSyncTime: nowIso
        };
    } catch {
        return {
            presets: fallbackPresets,
            savedParties: fallbackParties,
            savedStoreNames: fallbackStoreNames,
            savedContracts: fallbackContracts,
            storageType: 'local',
            tableReady: true,
            syncStatus: 'error',
            lastSyncTime: nowIso
        };
    }
}

export async function upsertSellerPreset(
    preset: SellerPreset,
    actorName: string
): Promise<{ ok: boolean; tableReady: boolean; error?: string }> {
    const localList = readLocal<SellerPreset[]>(LOCAL_PRESETS_KEY, getDefaultSellerPresets());
    const nextList = [preset, ...localList.filter(p => p.id !== preset.id)];
    writeLocal(LOCAL_PRESETS_KEY, nextList);

    try {
        if (preset.isDefault) {
            await supabase
                .from(SELLER_PRESETS_TABLE_NAME)
                .update({ is_default: false })
                .neq('id', preset.id);
        }

        const { error } = await supabase.from(SELLER_PRESETS_TABLE_NAME).upsert({
            id: preset.id,
            region_name: preset.regionName,
            contract_prefix: preset.contractPrefix || 'KD-DMX/HĐMB',
            party_info: preset.info,
            is_default: Boolean(preset.isDefault),
            updated_by: actorName,
            updated_at: new Date().toISOString()
        });

        if (error) {
            return { ok: false, tableReady: !isMissingTableError(error), error: error.message };
        }
        return { ok: true, tableReady: true };
    } catch (err) {
        return { ok: false, tableReady: true, error: err instanceof Error ? err.message : 'Lỗi kết nối Cloud' };
    }
}

export async function deleteSellerPreset(id: string): Promise<{ ok: boolean; error?: string }> {
    const localList = readLocal<SellerPreset[]>(LOCAL_PRESETS_KEY, getDefaultSellerPresets()).filter(p => p.id !== id);
    writeLocal(LOCAL_PRESETS_KEY, localList);

    try {
        const { error } = await supabase.from(SELLER_PRESETS_TABLE_NAME).delete().eq('id', id);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa cấu hình' };
    }
}

export async function upsertSavedParty(
    party: SavedParty
): Promise<{ ok: boolean; tableReady: boolean; error?: string }> {
    const localList = readLocal<SavedParty[]>(LOCAL_PARTIES_KEY, []);
    const nextList = [party, ...localList.filter(p => p.id !== party.id)];
    writeLocal(LOCAL_PARTIES_KEY, nextList);

    try {
        const { error } = await supabase.from(SAVED_PARTIES_TABLE_NAME).upsert({
            id: party.id,
            role: party.role,
            label: party.label,
            party_info: party.info,
            owner_employee_id: party.ownerEmployeeId,
            updated_at: party.updatedAt
        });
        if (error) return { ok: false, tableReady: !isMissingTableError(error), error: error.message };
        return { ok: true, tableReady: true };
    } catch (err) {
        return { ok: false, tableReady: true, error: err instanceof Error ? err.message : 'Lỗi lưu danh bạ' };
    }
}

export async function deleteSavedParty(id: string): Promise<{ ok: boolean; error?: string }> {
    const localList = readLocal<SavedParty[]>(LOCAL_PARTIES_KEY, []).filter(p => p.id !== id);
    writeLocal(LOCAL_PARTIES_KEY, localList);

    try {
        const { error } = await supabase.from(SAVED_PARTIES_TABLE_NAME).delete().eq('id', id);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa danh bạ' };
    }
}

export async function upsertSavedStoreName(
    item: SavedStoreName
): Promise<{ ok: boolean; tableReady: boolean; error?: string }> {
    const localList = readLocal<SavedStoreName[]>(LOCAL_STORE_NAMES_KEY, []);
    const nextList = [
        item,
        ...localList.filter(s => s.id !== item.id && !(s.ownerEmployeeId === item.ownerEmployeeId && s.name === item.name))
    ];
    writeLocal(LOCAL_STORE_NAMES_KEY, nextList);

    try {
        const { error } = await supabase.from(SAVED_PARTIES_TABLE_NAME).upsert({
            id: item.id,
            role: 'seller',
            label: item.name,
            party_info: { ...createEmptyPartyInfo(), storeName: item.name },
            owner_employee_id: item.ownerEmployeeId,
            updated_at: item.updatedAt
        });
        if (error) return { ok: false, tableReady: !isMissingTableError(error), error: error.message };
        return { ok: true, tableReady: true };
    } catch (err) {
        return { ok: false, tableReady: true, error: err instanceof Error ? err.message : 'Lỗi lưu tên siêu thị' };
    }
}

export async function deleteSavedStoreName(id: string): Promise<{ ok: boolean; error?: string }> {
    const localList = readLocal<SavedStoreName[]>(LOCAL_STORE_NAMES_KEY, []).filter(s => s.id !== id);
    writeLocal(LOCAL_STORE_NAMES_KEY, localList);

    try {
        const { error } = await supabase.from(SAVED_PARTIES_TABLE_NAME).delete().eq('id', id);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa tên siêu thị' };
    }
}

export async function upsertSavedContract(
    record: SavedContractRecord,
    maxSavedContracts: number = MAX_SAVED_CONTRACTS_PER_USER
): Promise<{ ok: boolean; tableReady: boolean; error?: string }> {
    const localList = readLocal<SavedContractRecord[]>(LOCAL_CONTRACTS_KEY, []);
    const nextList = [record, ...localList.filter(r => r.id !== record.id)].slice(0, maxSavedContracts);
    writeLocal(LOCAL_CONTRACTS_KEY, nextList);

    try {
        const { error } = await supabase.from(SALES_CONTRACT_TABLE_NAME).upsert({
            id: record.id,
            title: record.title,
            owner_employee_id: record.ownerEmployeeId,
            owner_name: record.ownerName,
            selected_docs: record.selectedDocs,
            meta: record.meta,
            seller_info: record.seller,
            buyer_info: record.buyer,
            items: record.items,
            created_at: record.createdAt,
            updated_at: record.updatedAt
        });
        if (error) return { ok: false, tableReady: !isMissingTableError(error), error: error.message };
        return { ok: true, tableReady: true };
    } catch (err) {
        return { ok: false, tableReady: true, error: err instanceof Error ? err.message : 'Lỗi lưu hợp đồng' };
    }
}

export async function deleteSavedContract(id: string): Promise<{ ok: boolean; error?: string }> {
    const localList = readLocal<SavedContractRecord[]>(LOCAL_CONTRACTS_KEY, []).filter(r => r.id !== id);
    writeLocal(LOCAL_CONTRACTS_KEY, localList);

    try {
        const { error } = await supabase.from(SALES_CONTRACT_TABLE_NAME).delete().eq('id', id);
        if (error) return { ok: false, error: error.message };
        return { ok: true };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Lỗi xóa hợp đồng' };
    }
}
