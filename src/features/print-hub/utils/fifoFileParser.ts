import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import type { FifoEntryRow } from '../types';

function extractCellText(val: any): string {
  if (val === null || val === undefined) return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'object') {
    if (Array.isArray(val.richText)) return val.richText.map((t: any) => t.text || '').join('').trim();
    if (val.result !== undefined) return extractCellText(val.result);
    if (val.text !== undefined) return String(val.text).trim();
  }
  return String(val).trim();
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Chuẩn hóa ngày nhập sang định dạng mm/dd (VD: "2026-11-25" -> "11/25", "25/11/2026" -> "11/25", Excel serial 46351 -> "11/25")
 */
export function formatFifoMonthDay(rawDate: string, fallbackMmDd: string): string {
  const s = rawDate.trim();
  if (!s) return fallbackMmDd;

  // Excel serial date (VD: 46351.5440162037)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial >= 20000 && serial <= 100000) {
      const dt = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${m}/${d}`;
    }
  }

  // YYYY-MM-DD hoặc YYYY/MM/DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[2].padStart(2, '0')}/${iso[3].padStart(2, '0')}`;
  }

  // DD/MM/YYYY hoặc DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return `${dmy[2].padStart(2, '0')}/${dmy[1].padStart(2, '0')}`;
  }

  // MM/DD
  const md = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (md) {
    return `${md[1].padStart(2, '0')}/${md[2].padStart(2, '0')}`;
  }

  return fallbackMmDd;
}

/**
 * Bóc tách RAM/ROM và Màu sắc từ tên sản phẩm
 * Hỗ trợ:
 * - "(12G+256G) Đen", "(4G+64GB) Xanh Lá", "(8+128GB) Xanh Dương"
 * - "Điện thoại iPhone 18 Pro Max 256GB Glacier", "... 512GB Burgundy", "... 256GB Silver"
 */
export function extractSpecAndColor(productName: string): { note: string; color: string } {
  const name = productName.replace(/\s+/g, ' ').trim();
  if (!name) return { note: '', color: '' };

  let note = '';
  let color = '';

  // 1. Dạng ngoặc "(12G+256G) Đen" hoặc "(8+128GB) Xanh Dương" hoặc "(8GB/128GB) Đen"
  const parenMatch = name.match(/\(([^)]*(?:\d+\s*G?B?\s*[+/]\s*\d+\s*(?:GB|G|TB))[^)]*)\)\s*(.*)$/i);
  if (parenMatch) {
    note = parenMatch[1].replace(/\s+/g, '').replace(/\+/g, '/').toUpperCase();
    color = parenMatch[2].replace(/\s*\([^)]*\)\s*/g, '').trim();
    return { note, color };
  }

  // 2. Dạng không ngoặc: "... 256GB Glacier", "... 512GB Burgundy", "... 1TB Silver"
  const capMatch = name.match(/\b(\d+\s*(?:GB|TB)(?:\s*[+/]\s*\d+\s*(?:GB|TB))?)\b\s*(.*)$/i);
  if (capMatch) {
    note = capMatch[1].replace(/\s+/g, '').replace(/\+/g, '/').toUpperCase();
    color = capMatch[2].replace(/\s*\([^)]*\)\s*/g, '').trim();
    return { note, color };
  }

  return { note: '', color: '' };
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function findFifoColumns(headers: string[]) {
  let dateIdx = -1;
  let nameIdx = -1;
  let qtyIdx = -1;

  headers.forEach((raw, idx) => {
    const h = normalizeText(raw);
    if (!h) return;
    if (dateIdx === -1 && (h.includes('ngay nhap') || h === 'ngay' || h.includes('ngay fifo'))) {
      dateIdx = idx;
    } else if (nameIdx === -1 && (h === 'ten hang' || h === 'ten hang hoa' || h.includes('ten san pham') || h === 'san pham')) {
      nameIdx = idx;
    } else if (qtyIdx === -1 && (h === 'sl' || h === 'so luong' || h === 'qty')) {
      qtyIdx = idx;
    }
  });

  return { dateIdx, nameIdx, qtyIdx };
}

function extractRowsFromMatrix(matrix: string[][], fallbackMmDd: string): FifoEntryRow[] {
  let headerRowIdx = -1;
  let cols = { dateIdx: -1, nameIdx: -1, qtyIdx: -1 };

  for (let r = 0; r < Math.min(25, matrix.length); r++) {
    const candidate = findFifoColumns(matrix[r]);
    if (candidate.nameIdx !== -1 && candidate.qtyIdx !== -1) {
      headerRowIdx = r;
      cols = candidate;
      break;
    }
  }

  if (headerRowIdx === -1) return [];

  const rows: FifoEntryRow[] = [];
  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row || row.length === 0) continue;

    const productName = (row[cols.nameIdx] || '').trim();
    const rawQty = Number(String(row[cols.qtyIdx] || '').replace(/[^\d.-]/g, ''));
    if (!productName || !isFinite(rawQty) || rawQty <= 0) continue;

    const normName = normalizeText(productName);
    if (normName.includes('tong cong') || normName.includes('ten hang')) continue;

    const rawDate = cols.dateIdx !== -1 ? row[cols.dateIdx] || '' : '';
    const dateStr = formatFifoMonthDay(rawDate, fallbackMmDd);
    const { note, color } = extractSpecAndColor(productName);

    rows.push({
      id: `fifo_${Date.now()}_${rows.length}`,
      dateStr,
      color: color || 'Khác',
      quantity: Math.round(rawQty),
      note,
      productName,
    });
  }

  return rows;
}

function colRefToIdx(ref: string): number {
  const m = ref.match(/^([A-Z]+)/i);
  if (!m) return 0;
  let n = 0;
  const col = m[1].toUpperCase();
  for (let i = 0; i < col.length; i++) {
    n = n * 26 + (col.charCodeAt(i) - 64);
  }
  return n - 1;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

async function readXlsxViaJsZip(buf: ArrayBuffer): Promise<string[][][]> {
  const zip = await JSZip.loadAsync(buf);
  const sstEntry = Object.keys(zip.files).find((k) => /^xl\/sharedStrings\.xml$/i.test(k));
  const sst: string[] = [];
  if (sstEntry) {
    const sstXml = await zip.file(sstEntry)!.async('string');
    for (const m of sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      const texts = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXmlEntities(t[1]));
      sst.push(texts.join(''));
    }
  }

  const sheetPaths = Object.keys(zip.files)
    .filter((k) => /^xl\/worksheets\/[^/]+\.xml$/i.test(k))
    .sort();

  const matrices: string[][][] = [];
  for (const path of sheetPaths) {
    const xml = await zip.file(path)!.async('string');
    const matrix: string[][] = [];
    for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const row: string[] = [];
      for (const cm of rm[1].matchAll(/<c\s+([^>]*)>([\s\S]*?)<\/c>/g)) {
        const attrs = cm[1];
        const refM = attrs.match(/r="([A-Z]+\d+)"/i);
        const tM = attrs.match(/t="([^"]+)"/i);
        const colIdx = refM ? colRefToIdx(refM[1]) : row.length;
        const cellType = tM ? tM[1] : '';
        let val = '';
        if (cellType === 'inlineStr') {
          const texts = [...cm[2].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXmlEntities(t[1]));
          val = texts.join('').trim();
        } else {
          const vm = cm[2].match(/<v>([\s\S]*?)<\/v>/);
          const raw = vm ? vm[1].trim() : '';
          val = cellType === 's' ? (sst[Number(raw)] ?? '').trim() : decodeXmlEntities(raw);
        }
        row[colIdx] = val;
      }
      if (row.some((cell) => Boolean(cell))) {
        matrix.push(row);
      }
    }
    matrices.push(matrix);
  }
  return matrices;
}

export async function parseFifoFiles(files: File[], fallbackMmDd: string): Promise<{
  rows: FifoEntryRow[];
  totalStickers: number;
  fileCount: number;
}> {
  const allRaw: FifoEntryRow[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const matrix = text.split(/\r?\n/).map(parseCsvLine);
      allRaw.push(...extractRowsFromMatrix(matrix, fallbackMmDd));
    } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const buf = await file.arrayBuffer();
      let parsedAny = false;

      // Thử ExcelJS trước
      try {
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        for (const ws of wb.worksheets) {
          if (ws.state && ws.state !== 'visible') continue;
          const matrix: string[][] = [];
          for (let r = 1; r <= ws.rowCount; r++) {
            const vals = (ws.getRow(r).values as any[]).slice(1).map(extractCellText);
            matrix.push(vals);
          }
          const extracted = extractRowsFromMatrix(matrix, fallbackMmDd);
          if (extracted.length > 0) {
            allRaw.push(...extracted);
            parsedAny = true;
          }
        }
      } catch {
        // Fallback sang JSZip / HTML bên dưới
      }

      // Fallback 1: JSZip đọc trực tiếp XML (xử lý file ERP có xl/worksheets/Sheet1.xml viết hoa khiến ExcelJS trả 0 sheet)
      if (!parsedAny) {
        try {
          const matrices = await readXlsxViaJsZip(buf);
          for (const matrix of matrices) {
            const extracted = extractRowsFromMatrix(matrix, fallbackMmDd);
            if (extracted.length > 0) {
              allRaw.push(...extracted);
              parsedAny = true;
            }
          }
        } catch {
          // Tiếp tục thử HTML table nếu là .xls xuất dạng HTML
        }
      }

      // Fallback 2: File .xls dạng HTML table hoặc CSV đổi đuôi
      if (!parsedAny && typeof DOMParser !== 'undefined') {
        const text = new TextDecoder('utf-8').decode(buf).replace(/^\uFEFF/, '');
        if (text.includes('<tr') || text.includes('<TR')) {
          const doc = new DOMParser().parseFromString(text, 'text/html');
          const matrix = Array.from(doc.querySelectorAll('tr')).map((tr) =>
            Array.from(tr.querySelectorAll('th,td')).map((cell) => (cell.textContent || '').trim())
          );
          allRaw.push(...extractRowsFromMatrix(matrix, fallbackMmDd));
        } else if (text.includes(',')) {
          const matrix = text.split(/\r?\n/).map(parseCsvLine);
          allRaw.push(...extractRowsFromMatrix(matrix, fallbackMmDd));
        }
      }
    }
  }

  // Gộp các dòng có cùng (Ngày FIFO + Màu sắc + Dung lượng) để cộng dồn SL (đặc biệt cho file Lệnh điều động 1 IMEI/dòng)
  const grouped = new Map<string, FifoEntryRow>();
  allRaw.forEach((item) => {
    const key = `${item.dateStr}__${item.color.toLowerCase()}__${item.note.toLowerCase()}`;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, { ...item });
    } else {
      existing.quantity += item.quantity;
    }
  });

  const merged = Array.from(grouped.values()).map((r, idx) => ({
    ...r,
    id: `fifo_merged_${Date.now()}_${idx}`,
  }));

  const totalStickers = merged.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);
  return { rows: merged, totalStickers, fileCount: files.length };
}
