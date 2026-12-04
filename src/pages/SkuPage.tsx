import React, { Suspense, lazy } from 'react';
import { Box, ChevronRight, MoreVertical, Plus, QrCode, Search, X } from 'lucide-react';
import { CustomSelect, TablePagination } from '../components/AppControls';
import { isRecentlyCreated, NewBadge } from '../components/NewBadge';
import { TableEmptyRow } from '../components/TableEmptyState';
import type { BatchRecord, BrandItem, CategoryItem, ProductItem } from '../types/models';

const CreateSkuPage = lazy(() =>
  import('../components/CreateSkuPage').then((m) => ({ default: m.CreateSkuPage }))
);

export interface SkuPageProps {
  skuSubView: 'list' | 'create' | 'edit';
  skuToEdit: ProductItem | null;
  canViewAllBrands: boolean;
  canManageSku: boolean;
  brands: BrandItem[];
  managedBrands: BrandItem[];
  categories: CategoryItem[];
  products: ProductItem[];
  filteredProducts: ProductItem[];
  currentProducts: ProductItem[];
  skuSearch: string;
  setSkuSearch: (v: string) => void;
  skuFilterBrand: string;
  setSkuFilterBrand: (v: string) => void;
  skuSortBy: string;
  setSkuSortBy: (v: string) => void;
  skuPage: number;
  setSkuPage: (p: number) => void;
  skuPerPage: number;
  setSkuPerPage: (n: number) => void;
  totalSkuPages: number;
  openSkuDropdownId: string | null;
  getSkuBatches: (sku: string, brandName: string) => BatchRecord[];
  resolveCategoryHierarchy: (categoryStr: string, categoriesList?: CategoryItem[]) => string[] | null;
  onOpenCreateSku: () => void;
  onOpenDetailSku: (prod: ProductItem) => void;
  onOpenSkuDropdownMenu: (el: HTMLElement, prodId: string, hoverMode?: boolean) => void;
  onToggleSkuDropdownMenu: (e: React.MouseEvent<HTMLButtonElement>, prodId: string) => void;
  onScheduleCloseDropdowns: () => void;
  onScrollDismiss: () => void;
  onBackFromForm: () => void;
  onSaveNewSku: (payload: any) => Promise<void>;
  onUpdateSku: (payload: any) => Promise<void>;
  onAlert: (title: string, message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onDirtyChange: (dirty: boolean) => void;
  onCategoriesUpdated: (cats: CategoryItem[]) => void;
}

export const SkuPage: React.FC<SkuPageProps> = ({
  skuSubView,
  skuToEdit,
  canViewAllBrands,
  canManageSku,
  brands,
  managedBrands,
  categories,
  products,
  filteredProducts,
  currentProducts,
  skuSearch,
  setSkuSearch,
  skuFilterBrand,
  setSkuFilterBrand,
  skuSortBy,
  setSkuSortBy,
  skuPage,
  setSkuPage,
  skuPerPage,
  setSkuPerPage,
  totalSkuPages,
  openSkuDropdownId,
  getSkuBatches,
  resolveCategoryHierarchy,
  onOpenCreateSku,
  onOpenDetailSku,
  onOpenSkuDropdownMenu,
  onToggleSkuDropdownMenu,
  onScheduleCloseDropdowns,
  onScrollDismiss,
  onBackFromForm,
  onSaveNewSku,
  onUpdateSku,
  onAlert,
  onDirtyChange,
  onCategoriesUpdated,
}) => {
  if (skuSubView === 'create' || skuSubView === 'edit') {
    return (
      <Suspense
        fallback={
          <div className="flex-1 flex items-center justify-center p-10">
            <div className="w-5 h-5 rounded-full border-2 border-[#c28e62]/30 border-t-[#c28e62] animate-spin" />
          </div>
        }
      >
        <CreateSkuPage
          mode={skuSubView}
          initialData={skuSubView === 'edit' ? skuToEdit : null}
          brands={canViewAllBrands ? brands : managedBrands}
          categories={categories}
          existingProducts={products}
          onBack={onBackFromForm}
          onSave={skuSubView === 'edit' ? onUpdateSku : onSaveNewSku}
          onAlert={onAlert}
          onDirtyChange={onDirtyChange}
          onCategoriesUpdated={onCategoriesUpdated}
        />
      </Suspense>
    );
  }

  const isFilterActive = Boolean(skuSearch || skuFilterBrand !== 'all' || skuSortBy !== 'newest');
  const scopedBrandList = canViewAllBrands ? brands : managedBrands;
  const brandFilterOptions = [
    { value: 'all', label: canViewAllBrands ? 'Semua Brand' : `Semua Brand (${scopedBrandList.length})` },
    ...scopedBrandList.map((b) => ({ value: b.id, label: b.name })),
  ];

  const sortOptions = [
    { value: 'newest', label: 'Terbaru' },
    { value: 'oldest', label: 'Terlama' },
    { value: 'name-asc', label: 'Nama SKU (A - Z)' },
    { value: 'name-desc', label: 'Nama SKU (Z - A)' },
    { value: 'brand-asc', label: 'Nama Brand (A - Z)' },
  ];

  return (
    <div
      className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
      onScroll={onScrollDismiss}
    >
      <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
        {/* TOP STATUS BAR / HEADER SKU */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
              <Box size={16} />
            </div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
              Master Katalog SKU Produk
            </h2>
          </div>

          {canManageSku && (
            <button
              type="button"
              onClick={onOpenCreateSku}
              className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <Plus size={15} className="shrink-0" />
              <span>Tambah SKU Produk</span>
            </button>
          )}
        </div>

        {/* SKU TABLE & CONTROLS */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                placeholder="Cari nama SKU, kode SKU, brand, kategori, atau deskripsi..."
                value={skuSearch}
                onChange={(e) => {
                  setSkuSearch(e.target.value);
                  setSkuPage(1);
                }}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
              />
              {skuSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setSkuSearch('');
                    setSkuPage(1);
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
                  value={skuFilterBrand}
                  onChange={(val) => {
                    setSkuFilterBrand(val);
                    setSkuPage(1);
                  }}
                  placeholder="Semua Brand"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={brandFilterOptions}
                />
              </div>

              <div className="w-full sm:w-auto min-w-[140px] sm:min-w-[160px]">
                <CustomSelect
                  value={skuSortBy}
                  onChange={(val) => {
                    setSkuSortBy(val);
                    setSkuPage(1);
                  }}
                  placeholder="Urutkan SKU"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={sortOptions}
                />
              </div>
            </div>
          </div>

          {isFilterActive && (
            <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">
                Menampilkan hasil filter: <strong className="text-slate-800 dark:text-zinc-200">{filteredProducts.length}</strong> produk
                {skuSearch && <span> untuk kata kunci "{skuSearch}"</span>}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSkuSearch('');
                  setSkuFilterBrand('all');
                  setSkuSortBy('newest');
                  setSkuPage(1);
                }}
                className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          )}

          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs sm:text-sm min-w-[760px]">
              <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] select-none">
                <tr>
                  <th className="px-5 py-3.5 whitespace-nowrap">SKU &amp; Nama Produk</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Brand / Merk</th>
                  <th className="px-5 py-3.5 min-w-[220px] max-w-[340px]">Kategori</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Batch &amp; Tag Fisik</th>
                  <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-slate-700 dark:text-zinc-300">
                {currentProducts.map((prod) => {
                  const linkedBatches = getSkuBatches(prod.sku, prod.brandName);
                  const totalTags = linkedBatches.reduce((acc, b) => acc + (Number(b.qty) || 0), 0);

                  return (
                    <tr
                      key={prod.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors group/sku"
                    >
                      <td className="px-5 py-3.5 whitespace-normal">
                        <div
                          onClick={() => onOpenDetailSku(prod)}
                          className="min-w-0 flex items-center gap-3 cursor-pointer group/sku-name text-left"
                        >
                          <div className="w-10 h-10 rounded-xl overflow-hidden aspect-square shrink-0 bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-center group-hover/sku-name:border-[#c28e62]/50 transition-colors shadow-2xs">
                            {prod.image ? (
                              <img src={prod.image} alt={prod.sku} className="w-full h-full object-cover" />
                            ) : (
                              <Box size={18} className="text-slate-400 dark:text-zinc-500" />
                            )}
                          </div>

                          <div className="min-w-0 max-w-[260px] sm:max-w-[340px]">
                            <div className="flex items-start gap-2">
                              <span
                                className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm group-hover/sku-name:text-[#c28e62] group-hover/sku-name:underline underline-offset-2 transition-colors line-clamp-2 leading-snug break-words whitespace-normal"
                                title={prod.sku}
                              >
                                {prod.sku}
                              </span>
                              {isRecentlyCreated(prod.createdAt, prod.id, 5) && (
                                <span className="shrink-0 mt-0.5">
                                  <NewBadge date={prod.createdAt} id={prod.id} />
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] sm:text-xs font-mono font-medium text-slate-500 dark:text-zinc-400 mt-1 tracking-tight group-hover/sku-name:text-slate-700 dark:group-hover/sku-name:text-zinc-300 truncate">
                              {prod.skuCode || `SKU-${prod.id.toUpperCase()}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                          <span>{prod.brandName}</span>
                        </span>
                      </td>

                      <td className="px-5 py-3.5 min-w-[220px] max-w-[340px]">
                        {(() => {
                          const rawCat = prod.category || 'Umum';
                          const hierarchy = resolveCategoryHierarchy(rawCat, categories);

                          if (hierarchy && hierarchy.length >= 2) {
                            const topLevels = hierarchy.slice(0, hierarchy.length - 1);
                            const leafLevel = hierarchy[hierarchy.length - 1];

                            return (
                              <div className="flex flex-col gap-0.5 whitespace-normal break-words">
                                <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-slate-400 dark:text-zinc-500 font-medium flex-wrap leading-tight">
                                  {topLevels.map((lvl, idx) => (
                                    <React.Fragment key={idx}>
                                      {idx > 0 && <ChevronRight size={10} className="shrink-0 text-slate-300 dark:text-zinc-600" />}
                                      <span>{lvl}</span>
                                    </React.Fragment>
                                  ))}
                                </div>
                                <span className="font-semibold text-slate-800 dark:text-zinc-200 text-xs sm:text-sm leading-snug">
                                  {leafLevel}
                                </span>
                              </div>
                            );
                          }

                          return (
                            <span className="text-slate-700 dark:text-zinc-300 text-xs sm:text-sm font-medium whitespace-normal break-words leading-snug block">
                              {rawCat}
                            </span>
                          );
                        })()}
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                            <QrCode size={15} />
                          </div>
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm">
                              {linkedBatches.length}{' '}
                              <span className="font-normal text-slate-500 dark:text-zinc-400 text-xs">Batch</span>
                            </span>
                            <span className="text-slate-500 dark:text-zinc-400 font-mono text-[11px] sm:text-xs mt-0.5">
                              {totalTags.toLocaleString('id-ID')} <span className="font-sans">Tag Fisik</span>
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div
                          className={`relative inline-block transition-opacity duration-150 ${
                            openSkuDropdownId === prod.id
                              ? 'opacity-100 pointer-events-auto'
                              : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/sku:opacity-100 lg:group-hover/sku:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
                          }`}
                        >
                          <button
                            type="button"
                            data-dropdown-trigger="true"
                            aria-label="Opsi SKU"
                            onMouseEnter={(e) => onOpenSkuDropdownMenu(e.currentTarget, prod.id, true)}
                            onMouseLeave={onScheduleCloseDropdowns}
                            onClick={(e) => onToggleSkuDropdownMenu(e, prod.id)}
                            className={`p-1.5 rounded-full transition-colors relative z-20 cursor-pointer ${
                              openSkuDropdownId === prod.id
                                ? 'bg-slate-200 dark:bg-zinc-700 text-slate-800 dark:text-zinc-100'
                                : 'text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            <MoreVertical size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {currentProducts.length === 0 && (
                  <TableEmptyRow
                    colSpan={5}
                    icon={<Box size={22} className="stroke-[1.8]" />}
                    isFiltered={isFilterActive}
                    title={isFilterActive ? 'Tidak Ada SKU yang Cocok' : 'Belum Ada SKU Terdaftar'}
                    description={
                      isFilterActive
                        ? 'Tidak ditemukan SKU produk dengan kriteria pencarian atau filter saat ini. Ubah pencarian atau reset filter.'
                        : 'Daftarkan kode SKU produk pertama ke katalog master untuk memulai registrasi batch dan penerbitan tag fisik.'
                    }
                    onResetFilter={() => {
                      setSkuSearch('');
                      setSkuFilterBrand('all');
                      setSkuSortBy('newest');
                      setSkuPage(1);
                    }}
                    actionLabel={canManageSku ? 'Tambah SKU Produk' : undefined}
                    onAction={canManageSku ? onOpenCreateSku : undefined}
                    hint={!isFilterActive && !canManageSku ? 'Peran Anda tidak memiliki izin mendaftarkan SKU baru.' : undefined}
                  />
                )}
              </tbody>
            </table>
          </div>

          {filteredProducts.length > 0 && (
            <TablePagination
              currentPage={skuPage}
              totalPages={totalSkuPages}
              totalItems={filteredProducts.length}
              itemsPerPage={skuPerPage}
              onPageChange={setSkuPage}
              onItemsPerPageChange={(items) => {
                setSkuPerPage(items);
                setSkuPage(1);
              }}
              itemName="SKU Produk"
            />
          )}
        </div>
      </div>
    </div>
  );
};
