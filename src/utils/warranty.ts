export type WarrantyDurationUnit = 'days' | 'months' | 'years' | 'none';

export interface WarrantyAttributeOption {
  label: string;
  durationValue: number;
  durationUnit: WarrantyDurationUnit;
}

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

const MONTHS_FULL_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function getTodayWibIso(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(dateStr?: string | null): boolean {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1970 || y > 2199 || m < 1 || m > 12 || d < 1) return false;
  return d <= daysInMonth(y, m);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseIsoDate(dateStr: string): { year: number; month: number; day: number } | null {
  if (!isValidIsoDate(dateStr)) return null;
  const [y, m, d] = dateStr.trim().split('-').map(Number);
  return { year: y, month: m, day: d };
}

/**
 * Pure proleptic Gregorian calendar calculation matching backend WarrantyDateService::calculateEndDate.
 * - days:   exact +N calendar days
 * - months: +N months with end-of-month clamping (e.g. 2026-01-31 + 1m = 2026-02-28)
 * - years:  +(N*12) months with end-of-month clamping (e.g. 2028-02-29 + 1y = 2029-02-28)
 */
export function calculateWarrantyEndDate(
  startIso?: string | null,
  durationValue?: number | null,
  durationUnit?: WarrantyDurationUnit | null
): string | null {
  if (!startIso || !isValidIsoDate(startIso)) return null;
  if (!durationValue || !Number.isInteger(durationValue) || durationValue < 1 || durationValue > 999) return null;
  if (!durationUnit || durationUnit === 'none') return null;

  const parsed = parseIsoDate(startIso);
  if (!parsed) return null;

  if (durationUnit === 'days') {
    const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + durationValue));
    const y = dt.getUTCFullYear();
    if (y > 2199) return null;
    return toIsoDate(y, dt.getUTCMonth() + 1, dt.getUTCDate());
  }

  const monthsToAdd = durationUnit === 'years' ? durationValue * 12 : durationValue;
  const zeroBasedMonth = parsed.year * 12 + (parsed.month - 1) + monthsToAdd;
  const targetYear = Math.floor(zeroBasedMonth / 12);
  const targetMonth = (zeroBasedMonth % 12) + 1;
  if (targetYear > 2199) return null;

  const targetDay = Math.min(parsed.day, daysInMonth(targetYear, targetMonth));
  return toIsoDate(targetYear, targetMonth, targetDay);
}

export function diffIsoDays(fromIso: string, toIso: string): number | null {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if (!a || !b) return null;
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86400000);
}

export function formatIsoDateShortId(dateStr?: string | null): string {
  const parsed = dateStr ? parseIsoDate(dateStr) : null;
  if (!parsed) return '-';
  return `${pad2(parsed.day)} ${MONTHS_SHORT_ID[parsed.month - 1]} ${parsed.year}`;
}

export function formatIsoDateLongId(dateStr?: string | null): string {
  const parsed = dateStr ? parseIsoDate(dateStr) : null;
  if (!parsed) return '-';
  return `${parsed.day} ${MONTHS_FULL_ID[parsed.month - 1]} ${parsed.year}`;
}

export function formatDurationBadge(value: number, unit: WarrantyDurationUnit): string {
  if (unit === 'none' || !value || value < 1) return 'Tanpa batas waktu';
  if (unit === 'days') return `${value} Hari`;
  if (unit === 'months') return `${value} Bulan`;
  return `${value} Tahun`;
}

export function formatDurationShort(value: number, unit: WarrantyDurationUnit): string {
  if (unit === 'none' || !value || value < 1) return 'Non-tgl';
  if (unit === 'days') return `${value} hr`;
  if (unit === 'months') return `${value} bln`;
  return `${value} thn`;
}

export type WarrantyStatusKind = 'active' | 'expiring' | 'expired' | 'none';

export interface WarrantyStatusInfo {
  status: WarrantyStatusKind;
  label: string;
  detail: string;
  daysRemaining: number | null;
}

export function evaluateWarrantyStatus(
  endIso?: string | null,
  todayIso: string = getTodayWibIso()
): WarrantyStatusInfo {
  if (!endIso || !isValidIsoDate(endIso)) {
    return { status: 'none', label: 'Tanpa Tanggal', detail: '', daysRemaining: null };
  }

  const remaining = diffIsoDays(todayIso, endIso);
  if (remaining === null) {
    return { status: 'none', label: 'Tanpa Tanggal', detail: '', daysRemaining: null };
  }

  if (remaining < 0) {
    const overdue = Math.abs(remaining);
    return {
      status: 'expired',
      label: 'Kedaluwarsa',
      detail: `Berakhir ${overdue} hari lalu`,
      daysRemaining: remaining,
    };
  }

  if (remaining === 0) {
    return {
      status: 'expiring',
      label: 'Berakhir Hari Ini',
      detail: 'Berlaku s/d hari ini',
      daysRemaining: 0,
    };
  }

  if (remaining <= 30) {
    return {
      status: 'expiring',
      label: 'Segera Habis',
      detail: `Sisa ${remaining} hari`,
      daysRemaining: remaining,
    };
  }

  return {
    status: 'active',
    label: 'Aktif',
    detail: `Sisa ${remaining} hari`,
    daysRemaining: remaining,
  };
}

export function normalizeWarrantyAttribute(raw: unknown): WarrantyAttributeOption | null {
  if (typeof raw === 'string') {
    const label = raw.trim();
    if (!label || label === '-') return null;
    return { label, durationValue: 0, durationUnit: 'none' };
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const label = typeof obj.label === 'string' ? obj.label.trim() : '';
  if (!label || label === '-') return null;

  const rawUnit = typeof obj.durationUnit === 'string' ? obj.durationUnit.trim().toLowerCase() : 'none';
  const durationUnit: WarrantyDurationUnit =
    rawUnit === 'days' || rawUnit === 'months' || rawUnit === 'years' ? rawUnit : 'none';
  const rawVal = Number(obj.durationValue);
  const durationValue =
    durationUnit !== 'none' && Number.isFinite(rawVal) && rawVal >= 1
      ? Math.min(999, Math.floor(rawVal))
      : 0;

  return {
    label,
    durationValue,
    durationUnit: durationValue > 0 ? durationUnit : 'none',
  };
}
