import React, { Suspense, lazy } from 'react';
import { Eye, MapPin, RefreshCw, Scan, Search, X } from 'lucide-react';
import { CustomSelect, TablePagination } from '../components/AppControls';
import { NewBadge } from '../components/NewBadge';
import { TableEmptyRow } from '../components/TableEmptyState';
import type { BrandItem, ScanPoint } from '../types/models';

const ScanLocationMap = lazy(() =>
  import('../components/ScanLocationMap').then((m) => ({ default: m.ScanLocationMap }))
);
const ScanDetailModal = lazy(() =>
  import('../components/ScanDetailModal').then((m) => ({ default: m.ScanDetailModal }))
);

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  feb: '02',
  februari: '02',
  mar: '03',
  maret: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  jul: '07',
  juli: '07',
  agt: '08',
  aug: '08',
  agustus: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oct: '10',
  oktober: '10',
  nov: '11',
  november: '11',
  des: '12',
  dec: '12',
  desember: '12',
};

function parseIndonesianDateTimeMs(raw?: string | null): number | null {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;

  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const parsed = Date.parse(s);
    return Number.isFinite(parsed) ? parsed : null;
  }

  const m = s.match(
    /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,]+(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?)?(?:\s*(WIB|WITA|WIT))?/i
  );
  if (m) {
    const day = m[1].padStart(2, '0');
    const mon = MONTH_MAP[m[2].toLowerCase()];
    const year = m[3];
    if (mon) {
      const hh = (m[4] || '00').padStart(2, '0');
      const mm = (m[5] || '00').padStart(2, '0');
      const ss = (m[6] || '00').padStart(2, '0');
      const tz = (m[7] || 'WIB').toUpperCase();
      const offset = tz === 'WIT' ? '+09:00' : tz === 'WITA' ? '+08:00' : '+07:00';
      const parsed = Date.parse(`${year}-${mon}-${day}T${hh}:${mm}:${ss}${offset}`);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  return null;
}

function isRelativeTimeLabel(raw: string): boolean {
  const s = raw.trim().toLowerCase();
  return (
    s.includes('baru saja') ||
    s.includes('just now') ||
    /\d+\s*(?:detik|dtk|menit|mnt|m|jam|j|hari|d)\s*(?:yang\s*)?lalu/.test(s)
  );
}

function parseScanTimeScore(item: ScanPoint): number {
  if (Array.isArray(item.scanHistory) && item.scanHistory.length > 0) {
    let latestIsoMs = 0;
    for (const h of item.scanHistory) {
      if (h?.scannedAtIso) {
        const ms = Date.parse(String(h.scannedAtIso));
        if (Number.isFinite(ms) && ms > latestIsoMs) {
          latestIsoMs = ms;
        }
      }
    }
    if (latestIsoMs > 0) return latestIsoMs;
  }

  const rawLatest = String(item.latestTime || '').trim();
  const str = rawLatest.toLowerCase();
  const now = Date.now();

  const parsedLatestAbs = parseIndonesianDateTimeMs(rawLatest);
  if (parsedLatestAbs !== null) {
    return parsedLatestAbs;
  }

  if (str.includes('baru saja') || str.includes('just now')) {
    return now;
  }

  const sMatch = str.match(/(\d+)\s*(?:detik|dtk)\s*(?:yang\s*)?lalu/);
  if (sMatch) return now - parseInt(sMatch[1], 10) * 1000;

  const mMatch = str.match(/(\d+)\s*(?:menit|mnt|m)\s*(?:yang\s*)?lalu/);
  if (mMatch) return now - parseInt(mMatch[1], 10) * 60 * 1000;

  const hMatch = str.match(/(\d+)\s*(?:jam|j)\s*(?:yang\s*)?lalu/);
  if (hMatch) return now - parseInt(hMatch[1], 10) * 3600 * 1000;

  const dMatch = str.match(/(\d+)\s*(?:hari|d)\s*(?:yang\s*)?lalu/);
  if (dMatch) return now - parseInt(dMatch[1], 10) * 86400 * 1000;

  if (Array.isArray(item.scanHistory) && item.scanHistory.length > 0) {
    let latestHistMs = 0;
    for (const h of item.scanHistory) {
      const ms = parseIndonesianDateTimeMs(h?.scannedAt);
      if (ms !== null && ms > latestHistMs) {
        latestHistMs = ms;
      }
    }
    if (latestHistMs > 0) return latestHistMs;
  }

  if (item.createdAt) {
    const cd = new Date(item.createdAt).getTime();
    if (!isNaN(cd)) return cd;
  }
  if (rawLatest) {
    const dt = new Date(rawLatest).getTime();
    if (!isNaN(dt)) return dt;
  }

  return 0;
}

function getScanDateTimeDisplay(item: ScanPoint) {
  const score = parseScanTimeScore(item);
  const d = new Date(score > 0 ? score : Date.now());

  const dateStr = d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const formattedTime = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  const timeStr = `${formattedTime} WIB`;

  const rawTime = String(item.latestTime || '').trim();
  let relativeStr: string;
  if (rawTime && isRelativeTimeLabel(rawTime)) {
    relativeStr = rawTime;
  } else {
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 60) {
      relativeStr = 'Baru saja';
    } else if (diffSec < 3600) {
      relativeStr = `${Math.floor(diffSec / 60)} menit yang lalu`;
    } else if (diffSec < 86400) {
      relativeStr = `${Math.floor(diffSec / 3600)} jam yang lalu`;
    } else {
      relativeStr = `${Math.floor(diffSec / 86400)} hari yang lalu`;
    }
  }

  return { dateStr, timeStr, relativeStr, timestampMs: d.getTime() };
}

export interface ScanTelemetryPageProps {
  isSuperAdmin: boolean;
  scanPoints: ScanPoint[];
  brands: BrandItem[];
  managedBrands: BrandItem[];
  managedBrandNameSet: Set<string>;
  isScanLoading: boolean;
  scanSearch: string;
  setScanSearch: (v: string) => void;
  scanStatusFilter: string;
  setScanStatusFilter: (v: string) => void;
  scanBrandFilter: string;
  setScanBrandFilter: (v: string) => void;
  scanSortBy: string;
  setScanSortBy: (v: string) => void;
  scanPage: number;
  setScanPage: (p: number) => void;
  scanPerPage: number;
  setScanPerPage: (n: number) => void;
  isScanMapOpen: boolean;
  setIsScanMapOpen: (open: boolean) => void;
  hasMapEverOpened: boolean;
  setHasMapEverOpened: (opened: boolean) => void;
  selectedScanDetail: ScanPoint | null;
  isScanDetailModalOpen: boolean;
  onOpenScanDetail: (item: ScanPoint) => void;
  onCloseScanDetail: () => void;
  onRefreshScanData: () => void;
  onScrollDismiss: () => void;
  onTriggerAlert: (title: string, message: string, type?: 'success' | 'error' | 'info') => void;
}

export const ScanTelemetryPage: React.FC<ScanTelemetryPageProps> = ({
  isSuperAdmin,
  scanPoints,
  brands,
  managedBrands,
  managedBrandNameSet,
  isScanLoading,
  scanSearch,
  setScanSearch,
  scanStatusFilter,
  setScanStatusFilter,
  scanBrandFilter,
  setScanBrandFilter,
  scanSortBy,
  setScanSortBy,
  scanPage,
  setScanPage,
  scanPerPage,
  setScanPerPage,
  isScanMapOpen,
  setIsScanMapOpen,
  hasMapEverOpened,
  setHasMapEverOpened,
  selectedScanDetail,
  isScanDetailModalOpen,
  onOpenScanDetail,
  onCloseScanDetail,
  onRefreshScanData,
  onScrollDismiss,
  onTriggerAlert,
}) => {
  const scanBrandOptions = isSuperAdmin
    ? [
        { value: 'all', label: 'Semua Brand' },
        ...Array.from(
          new Set([
            ...scanPoints.map((p) => p.brand).filter(Boolean),
            ...brands.map((b) => b.name).filter(Boolean),
          ])
        )
          .sort()
          .map((b) => ({ value: b, label: b })),
      ]
    : managedBrands.length <= 1
      ? managedBrands.map((b) => ({ value: b.name, label: b.name }))
      : [
          { value: 'all', label: `Semua Brand (${managedBrands.length})` },
          ...managedBrands
            .map((b) => b.name)
            .sort()
            .map((name) => ({ value: name, label: name })),
        ];

  const q = scanSearch.trim().toLowerCase();
  const sourcePoints = isSuperAdmin
    ? scanPoints
    : scanPoints.filter((p) => managedBrandNameSet.has((p.brand || '').trim().toLowerCase()));

  const filteredPoints = sourcePoints.filter((item) => {
    if (!isSuperAdmin && !managedBrandNameSet.has((item.brand || '').trim().toLowerCase())) {
      return false;
    }
    if (scanStatusFilter !== 'all' && item.status !== scanStatusFilter) return false;
    if (scanBrandFilter !== 'all' && item.brand?.toLowerCase() !== scanBrandFilter.toLowerCase()) return false;
    if (q) {
      const matchCity = item.city?.toLowerCase().includes(q);
      const matchProv = item.province?.toLowerCase().includes(q);
      const matchVenue = item.venue?.toLowerCase().includes(q);
      const matchBrand = item.brand?.toLowerCase().includes(q);
      const matchProduct = item.productType?.toLowerCase().includes(q);
      const matchBatch = item.batchId?.toLowerCase().includes(q);
      const matchTag = item.latestTagId?.toLowerCase().includes(q);
      const matchPin = item.pin?.toLowerCase().includes(q);
      const matchDevice = item.deviceInfo?.toLowerCase().includes(q);
      const matchAnomaly = item.anomalyReason?.toLowerCase().includes(q);
      if (
        !matchCity &&
        !matchProv &&
        !matchVenue &&
        !matchBrand &&
        !matchProduct &&
        !matchBatch &&
        !matchTag &&
        !matchPin &&
        !matchDevice &&
        !matchAnomaly
      ) {
        return false;
      }
    }
    return true;
  });

  const sortedPoints = [...filteredPoints].sort((a, b) => {
    if (scanSortBy === 'most-scans') {
      return (b.totalScans || 0) - (a.totalScans || 0);
    }
    if (scanSortBy === 'today-scans') {
      return (b.todayScans || 0) - (a.todayScans || 0);
    }
    if (scanSortBy === 'city-asc') {
      return (a.city || '').localeCompare(b.city || '');
    }
    return parseScanTimeScore(b) - parseScanTimeScore(a);
  });

  const totalPages = Math.ceil(sortedPoints.length / scanPerPage) || 1;
  const paginatedPoints = sortedPoints.slice((scanPage - 1) * scanPerPage, scanPage * scanPerPage);
  const isScanFiltered = Boolean(scanSearch || scanStatusFilter !== 'all' || scanBrandFilter !== 'all');

  return (
    <div
      className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
      onScroll={onScrollDismiss}
    >
      <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
        {/* TOP STATUS BAR AKTIVITAS SCAN */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
              <Scan size={16} />
            </div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
              Log Pemantauan Aktivitas Scan
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                onRefreshScanData();
                onTriggerAlert('Diperbarui', 'Data telemetri pemindaian berhasil disinkronkan', 'success');
              }}
              disabled={isScanLoading}
              className="w-full sm:w-auto h-10 px-4 sm:px-5 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <RefreshCw size={14} className={`shrink-0 ${isScanLoading ? 'animate-spin' : ''}`} />
              <span>{isScanLoading ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (!hasMapEverOpened) setHasMapEverOpened(true);
                setIsScanMapOpen(!isScanMapOpen);
              }}
              className="w-full sm:w-auto h-10 px-4 sm:px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <MapPin size={15} className="shrink-0" />
              <span>{isScanMapOpen ? 'Tutup Maps' : 'Buka Maps'}</span>
            </button>
          </div>
        </div>

        {/* ACCORDION PETA PERSEBARAN SCAN LIVE */}
        <div
          className={`grid transition-[grid-template-rows,opacity,margin] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isScanMapOpen
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0 pointer-events-none -mt-5 sm:-mt-6'
          }`}
        >
          <div className="overflow-hidden min-h-0">
            <div className="pt-0.5 pb-1">
              {hasMapEverOpened && (
                <Suspense
                  fallback={
                    <div className="h-[380px] rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 animate-pulse" />
                  }
                >
                  <ScanLocationMap
                    points={sourcePoints}
                    isLoading={isScanLoading}
                    onClose={() => setIsScanMapOpen(false)}
                  />
                </Suspense>
              )}
            </div>
          </div>
        </div>

        {/* TABEL AKTIVITAS SCAN */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                value={scanSearch}
                onChange={(e) => {
                  setScanSearch(e.target.value);
                  setScanPage(1);
                }}
                placeholder="Cari tag ID, PIN, brand, produk, kota, atau batch..."
                className="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-9 pr-9 py-2 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62] transition-colors"
              />
              {scanSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setScanSearch('');
                    setScanPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-full sm:w-auto min-w-[140px] sm:min-w-[160px]">
                <CustomSelect
                  value={scanStatusFilter}
                  onChange={(val) => {
                    setScanStatusFilter(val);
                    setScanPage(1);
                  }}
                  placeholder="Semua Status"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={[
                    { value: 'all', label: 'Semua Status' },
                    { value: 'valid', label: 'Asli' },
                    { value: 'repeated', label: 'Waspada' },
                    { value: 'suspicious', label: 'Palsu' },
                  ]}
                />
              </div>

              <div className="w-full sm:w-auto min-w-[140px] sm:min-w-[160px]">
                <CustomSelect
                  value={scanBrandFilter}
                  onChange={(val) => {
                    setScanBrandFilter(val);
                    setScanPage(1);
                  }}
                  placeholder="Semua Brand"
                  searchable={true}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={scanBrandOptions}
                />
              </div>

              <div className="w-full sm:w-auto min-w-[140px] sm:min-w-[160px]">
                <CustomSelect
                  value={scanSortBy}
                  onChange={(val) => {
                    setScanSortBy(val);
                    setScanPage(1);
                  }}
                  placeholder="Urutkan"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={[
                    { value: 'newest', label: 'Terbaru' },
                    { value: 'most-scans', label: 'Scan Terbanyak' },
                    { value: 'today-scans', label: 'Hari Ini Terbanyak' },
                    { value: 'city-asc', label: 'Kota (A - Z)' },
                  ]}
                />
              </div>
            </div>
          </div>

          {(scanSearch || scanStatusFilter !== 'all' || scanBrandFilter !== 'all' || scanSortBy !== 'newest') && (
            <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">
                Menampilkan hasil filter: <strong className="text-slate-800 dark:text-zinc-200">{sortedPoints.length}</strong> peristiwa
              </span>
              <button
                type="button"
                onClick={() => {
                  setScanSearch('');
                  setScanStatusFilter('all');
                  setScanBrandFilter('all');
                  setScanSortBy('newest');
                  setScanPage(1);
                }}
                className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          )}

          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap min-w-[760px]">
              <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] select-none">
                <tr>
                  <th className="px-5 py-3.5 whitespace-nowrap">Waktu Scan</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Tag / QRCode</th>
                  <th className="px-5 py-3.5">Nama Produk &amp; Brand</th>
                  <th className="px-5 py-3.5 text-center whitespace-nowrap">Status &amp; Jumlah Scan</th>
                  <th className="px-5 py-3.5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-slate-700 dark:text-zinc-300">
                {paginatedPoints.length > 0 ? (
                  paginatedPoints.map((item) => {
                    const isSuspicious = item.status === 'suspicious';
                    const isRepeated = item.status === 'repeated';
                    const timeInfo = getScanDateTimeDisplay(item);
                    return (
                      <tr
                        key={item.id}
                        tabIndex={0}
                        onClick={() => {
                          if (window.getSelection()?.toString()) return;
                          onOpenScanDetail(item);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onOpenScanDetail(item);
                          }
                        }}
                        className="group cursor-pointer hover:bg-slate-50/90 dark:hover:bg-zinc-800/70 focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-zinc-800/80 transition-colors"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="leading-tight">
                            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm">
                              <span>{timeInfo.dateStr}</span>
                              <NewBadge date={item.scanHistory?.[0]?.scannedAtIso || item.latestTime || item.createdAt} size="xs" />
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[11px] sm:text-xs text-slate-400 dark:text-zinc-500">
                              <span className="font-mono font-medium text-slate-600 dark:text-zinc-300">{timeInfo.timeStr}</span>
                              <span>•</span>
                              <span>{timeInfo.relativeStr}</span>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div>
                            <span className="font-mono text-xs font-bold text-[#c28e62] bg-[#c28e62]/10 dark:bg-[#c28e62]/15 px-2.5 py-1 rounded-lg border border-[#c28e62]/20 tracking-wide inline-block">
                              {item.latestTagId || '-'}
                            </span>
                            {item.pin && (
                              <div className="flex items-center gap-1.5 mt-1 text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 font-mono">
                                <span className="text-slate-400 dark:text-zinc-500 font-sans">PIN:</span>
                                <span className="font-semibold tracking-wider text-slate-700 dark:text-zinc-300">{item.pin}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 whitespace-normal">
                          <div className="max-w-[240px] sm:max-w-[320px]">
                            <div
                              className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm leading-snug line-clamp-2 break-words whitespace-normal"
                              title={item.productType}
                            >
                              {item.productType}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[11px] sm:text-xs">
                              <span className="font-bold text-[#c28e62] uppercase tracking-wider text-xs">{item.brand}</span>
                              {item.batchId && (
                                <>
                                  <span className="text-slate-300 dark:text-zinc-600">•</span>
                                  <span className="font-mono text-[11px] sm:text-xs text-slate-400 dark:text-zinc-500 truncate max-w-[140px]">
                                    {item.batchId}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-center whitespace-nowrap">
                          <div className="flex flex-col items-center gap-1">
                            <div>
                              {isSuspicious ? (
                                <span
                                  data-tooltip={`Palsu: Terdeteksi ${item.totalScans}x scan (melebihi batas aman 3x)`}
                                  data-tooltip-pos="top"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200/60 dark:border-rose-800/40 cursor-help"
                                >
                                  <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0 animate-ping"></span>
                                  <span>Palsu</span>
                                </span>
                              ) : isRepeated ? (
                                <span
                                  data-tooltip={`Waspada: Pemindaian berulang sebanyak ${item.totalScans}x`}
                                  data-tooltip-pos="top"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40 cursor-help"
                                >
                                  <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></span>
                                  <span>Waspada</span>
                                </span>
                              ) : (
                                <span
                                  data-tooltip="Asli: Pemindaian pertama sah (Otentikasi 1x)"
                                  data-tooltip-pos="top"
                                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40 cursor-help"
                                >
                                  <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                                  <span>Asli</span>
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 flex items-center gap-1 justify-center mt-0.5">
                              <span className="font-semibold text-slate-700 dark:text-zinc-300 font-mono">{item.totalScans}x scan</span>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenScanDetail(item);
                              }}
                              data-tooltip="Detail"
                              data-tooltip-pos="left"
                              aria-label="Detail"
                              className="p-2 rounded-full transition-colors cursor-pointer text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] group-hover:bg-[#c28e62]/10 dark:group-hover:bg-[#c28e62]/15 hover:text-[#b07d53] dark:hover:text-[#d4a379] hover:bg-[#c28e62]/15 dark:hover:bg-[#c28e62]/20 flex items-center justify-center"
                            >
                              <Eye size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <TableEmptyRow
                    colSpan={5}
                    icon={<Scan size={22} className="stroke-[1.8]" />}
                    isFiltered={isScanFiltered}
                    title={isScanFiltered ? 'Tidak Ada Log Telemetri yang Cocok' : 'Belum Ada Aktivitas Pemindaian'}
                    description={
                      isScanFiltered
                        ? 'Tidak ditemukan log pemindaian sesuai filter status, brand, atau kata kunci saat ini.'
                        : 'Data telemetri lokasi dan riwayat verifikasi tag QR akan tampil otomatis di sini saat konsumen memindai produk.'
                    }
                    onResetFilter={() => {
                      setScanSearch('');
                      setScanStatusFilter('all');
                      setScanBrandFilter('all');
                      setScanPage(1);
                    }}
                  />
                )}
              </tbody>
            </table>
          </div>

          <TablePagination
            currentPage={scanPage}
            totalPages={totalPages}
            totalItems={sortedPoints.length}
            itemsPerPage={scanPerPage}
            onPageChange={setScanPage}
            onItemsPerPageChange={(val) => {
              setScanPerPage(val);
              setScanPage(1);
            }}
            itemName="peristiwa scan"
          />
        </div>
      </div>

      {isScanDetailModalOpen && (
        <Suspense fallback={null}>
          <ScanDetailModal
            isOpen={isScanDetailModalOpen}
            onClose={onCloseScanDetail}
            scan={selectedScanDetail}
            onTriggerAlert={onTriggerAlert}
          />
        </Suspense>
      )}
    </div>
  );
};
