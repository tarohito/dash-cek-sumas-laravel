import React, { Suspense, lazy } from 'react';
import { Layers, MapPin, QrCode, Scan, ShieldCheck, TrendingUp } from 'lucide-react';
import type { BatchRecord, BrandItem, DashboardStats, ScanPoint, ScanStats } from '../types/models';

const ScanActivityChart = lazy(() =>
  import('../components/ScanActivityChart').then((m) => ({ default: m.ScanActivityChart }))
);
const ScanLocationMap = lazy(() =>
  import('../components/ScanLocationMap').then((m) => ({ default: m.ScanLocationMap }))
);

export interface DashboardPageProps {
  isSuperAdmin: boolean;
  batches: BatchRecord[];
  scanPoints: ScanPoint[];
  dashboardStats: DashboardStats | null;
  scanStats: ScanStats | null;
  managedBrands: BrandItem[];
  managedBrandNameSet: Set<string>;
  onScrollDismiss: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  isSuperAdmin,
  batches,
  scanPoints,
  dashboardStats,
  scanStats,
  managedBrands,
  managedBrandNameSet,
  onScrollDismiss,
}) => {
  const brandBatches = isSuperAdmin
    ? batches
    : batches.filter((b) => managedBrandNameSet.has((b.brand || '').trim().toLowerCase()));
  const brandPoints = isSuperAdmin
    ? scanPoints
    : scanPoints.filter((p) => managedBrandNameSet.has((p.brand || '').trim().toLowerCase()));

  const totalTagsCount = isSuperAdmin
    ? (dashboardStats?.totalTags ?? 0)
    : brandBatches.reduce((acc, curr) => acc + (Number(curr.actualTagCount || curr.qty) || 0), 0);

  const totalBatchesCount = isSuperAdmin
    ? (dashboardStats?.totalBatches ?? batches.length)
    : brandBatches.length;

  const totalScansCount = isSuperAdmin
    ? (dashboardStats?.totalScans ?? scanStats?.totalScans ?? 0)
    : brandPoints.reduce((acc, curr) => acc + (Number(curr.totalScans) || 1), 0);

  const todayScansCount = isSuperAdmin
    ? (dashboardStats?.todayScans ?? scanStats?.todayScans ?? 0)
    : brandPoints.reduce((acc, curr) => acc + (Number(curr.todayScans) || 0), 0);

  const distinctCitiesCount = isSuperAdmin
    ? (dashboardStats?.distinctCities ?? 0)
    : new Set(brandPoints.map((p) => p.city)).size;

  const totalLocationsCount = isSuperAdmin
    ? (dashboardStats?.totalScanPoints ?? scanStats?.totalLocations ?? 0)
    : brandPoints.length;

  const validCount = isSuperAdmin
    ? (scanStats?.valid ?? dashboardStats?.validScans ?? 0)
    : brandPoints.filter((p) => p.status === 'valid').length;

  const repeatedCount = isSuperAdmin
    ? (scanStats?.repeated ?? 0)
    : brandPoints.filter((p) => p.status === 'repeated').length;

  const suspiciousCount = isSuperAdmin
    ? (scanStats?.suspicious ?? 0)
    : brandPoints.filter((p) => p.status === 'suspicious').length;

  return (
    <div
      className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
      onScroll={onScrollDismiss}
    >
      <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
        {/* 4 CARD RANGKUMAN DATA PENTING */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 md:gap-5">
          {/* Card 1: Total Tag QR */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:border-slate-300 dark:hover:border-zinc-700">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center">
                <QrCode size={20} />
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#c28e62]/10 text-[#c28e62] border border-[#c28e62]/20">
                Tag Aktif
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Total Tag QR</p>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-zinc-100 tracking-tight mt-1">
              {totalTagsCount.toLocaleString('id-ID')}
            </h3>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <Layers size={13} className="text-[#c28e62]" />
              <span className="font-semibold text-slate-700 dark:text-zinc-300">{totalBatchesCount}</span>
              <span>Batch Produksi</span>
            </div>
          </div>

          {/* Card 2: Total Pemindaian */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:border-slate-300 dark:hover:border-zinc-700">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Scan size={20} />
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900/40">
                Konsumen
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Total Pemindaian</p>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-zinc-100 tracking-tight mt-1">
              {totalScansCount.toLocaleString('id-ID')}
            </h3>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                <TrendingUp size={13} />
                +{todayScansCount.toLocaleString('id-ID')}
              </span>
              <span className="text-slate-400 dark:text-zinc-500">pemindaian hari ini</span>
            </div>
          </div>

          {/* Card 3: Sebaran Wilayah */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:border-slate-300 dark:hover:border-zinc-700">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <MapPin size={20} />
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900/40">
                Nasional
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Sebaran Wilayah</p>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-slate-900 dark:text-zinc-100 tracking-tight mt-1">
              {distinctCitiesCount}{' '}
              <span className="text-base sm:text-lg font-semibold text-slate-500 dark:text-zinc-400">Kota</span>
            </h3>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
              <span className="font-semibold text-slate-700 dark:text-zinc-300">{totalLocationsCount}</span>
              <span>titik lokasi pemantauan</span>
            </div>
          </div>

          {/* Card 4: Status Keaslian Tag */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200/90 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs transition-all hover:border-slate-300 dark:hover:border-zinc-700">
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ShieldCheck size={20} />
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/40">
                Otentikasi
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">Status Keaslian Tag</p>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight mt-1">
              {validCount}{' '}
              <span className="text-base sm:text-lg font-semibold text-slate-600 dark:text-zinc-300">Asli</span>
            </h3>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                {repeatedCount} Waspada
              </span>
              <span className="text-slate-300 dark:text-zinc-700">•</span>
              <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                {suspiciousCount} Palsu
              </span>
            </div>
          </div>
        </div>

        {/* 1. CHART GARIS AKTIVITAS SCAN */}
        <Suspense
          fallback={
            <div className="h-[340px] rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 animate-pulse" />
          }
        >
          <ScanActivityChart
            brandFilter={!isSuperAdmin && managedBrands.length === 1 ? managedBrands[0].name : undefined}
          />
        </Suspense>

        {/* 2. MAPS DENGAN POIN-POIN LOKASI SCAN (LEAFLET + OPENSTREETMAP) */}
        <Suspense
          fallback={
            <div className="h-[380px] rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 animate-pulse" />
          }
        >
          <ScanLocationMap points={brandPoints} />
        </Suspense>
      </div>
    </div>
  );
};
