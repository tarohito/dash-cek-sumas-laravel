import React from 'react';
import { Ban, Box, Building2, CheckCircle2, MoreVertical, Plus, Search, X } from 'lucide-react';
import { BusinessTypeBadge, CustomSelect, TablePagination } from '../components/AppControls';
import { NewBadge } from '../components/NewBadge';
import { TableEmptyRow } from '../components/TableEmptyState';
import { getAvatarColorCss, getBrandInitialsLogo, getInitials, getInitialsAvatar } from '../utils/avatar';
import type { BrandItem, UserItem } from '../types/models';

export interface BrandPageProps {
  canManageBrands: boolean;
  canManageUsers: boolean;
  brandSearch: string;
  setBrandSearch: (v: string) => void;
  brandSortBy: string;
  setBrandSortBy: (v: string) => void;
  brandFilterStatus: string;
  setBrandFilterStatus: (v: string) => void;
  brandPage: number;
  setBrandPage: (p: number) => void;
  brandPerPage: number;
  setBrandPerPage: (n: number) => void;
  totalBrandPages: number;
  filteredBrands: BrandItem[];
  currentBrands: BrandItem[];
  users: UserItem[];
  openBrandDropdownId: string | null;
  getBrandProductList: (brandName: string) => string[];
  onOpenCreateBrand: () => void;
  onOpenDetailBrand: (brand: BrandItem) => void;
  onOpenDetailUser: (user: UserItem) => void;
  onToggleBrandStatus: (brand: BrandItem) => void;
  onOpenBrandDropdownMenu: (el: HTMLElement, brandId: string, hoverMode?: boolean) => void;
  onToggleBrandDropdownMenu: (e: React.MouseEvent<HTMLButtonElement>, brandId: string) => void;
  onScheduleCloseDropdowns: () => void;
  onScrollDismiss: () => void;
}

export const BrandPage: React.FC<BrandPageProps> = ({
  canManageBrands,
  canManageUsers,
  brandSearch,
  setBrandSearch,
  brandSortBy,
  setBrandSortBy,
  brandFilterStatus,
  setBrandFilterStatus,
  brandPage,
  setBrandPage,
  brandPerPage,
  setBrandPerPage,
  totalBrandPages,
  filteredBrands,
  currentBrands,
  users,
  openBrandDropdownId,
  getBrandProductList,
  onOpenCreateBrand,
  onOpenDetailBrand,
  onOpenDetailUser,
  onToggleBrandStatus,
  onOpenBrandDropdownMenu,
  onToggleBrandDropdownMenu,
  onScheduleCloseDropdowns,
  onScrollDismiss,
}) => {
  const isBrandFiltered = Boolean(brandSearch || brandFilterStatus !== 'all' || brandSortBy !== 'newest');

  return (
    <div
      className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
      onScroll={onScrollDismiss}
    >
      <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
        {/* TOP STATUS BAR / HEADER BRAND */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
              <Building2 size={16} />
            </div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
              Katalog Brand &amp; Kepemilikan Tag
            </h2>
          </div>

          {canManageBrands && (
            <button
              type="button"
              onClick={onOpenCreateBrand}
              className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
            >
              <Plus size={15} className="shrink-0" />
              <span>Tambah Brand / Merk</span>
            </button>
          )}
        </div>

        {/* BRAND TABLE & CONTROLS */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
              <input
                type="text"
                placeholder="Cari merk, pemilik, deskripsi, atau kategori..."
                value={brandSearch}
                onChange={(e) => {
                  setBrandSearch(e.target.value);
                  setBrandPage(1);
                }}
                className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
              />
              {brandSearch && (
                <button
                  onClick={() => {
                    setBrandSearch('');
                    setBrandPage(1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="w-full sm:w-auto min-w-[150px] sm:min-w-[170px]">
                <CustomSelect
                  value={brandSortBy}
                  onChange={(val) => {
                    setBrandSortBy(val);
                    setBrandPage(1);
                  }}
                  placeholder="Urutkan Brand"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={[
                    { value: 'newest', label: 'Terbaru' },
                    { value: 'oldest', label: 'Terlama' },
                    { value: 'name-asc', label: 'Nama Brand (A - Z)' },
                    { value: 'name-desc', label: 'Nama Brand (Z - A)' },
                  ]}
                />
              </div>

              <div className="w-full sm:w-auto min-w-[130px] sm:min-w-[150px]">
                <CustomSelect
                  value={brandFilterStatus}
                  onChange={(val) => {
                    setBrandFilterStatus(val);
                    setBrandPage(1);
                  }}
                  placeholder="Semua Status"
                  searchable={false}
                  buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                  options={[
                    { value: 'all', label: 'Semua Status' },
                    { value: 'Aktif', label: 'Aktif' },
                    { value: 'Nonaktif', label: 'Nonaktif' },
                  ]}
                />
              </div>
            </div>
          </div>

          {isBrandFiltered && (
            <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">
                Menampilkan hasil filter: <strong className="text-slate-800 dark:text-zinc-200">{filteredBrands.length}</strong> brand
                {brandSearch && <span> untuk kata kunci "{brandSearch}"</span>}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBrandSearch('');
                  setBrandFilterStatus('all');
                  setBrandSortBy('newest');
                  setBrandPage(1);
                }}
                className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          )}

          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap min-w-[780px]">
              <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] select-none">
                <tr>
                  <th className="px-5 py-3.5">Brand / Merk</th>
                  <th className="px-5 py-3.5">Akun Pengguna</th>
                  <th className="px-5 py-3.5">SKU Produk</th>
                  <th className="px-5 py-3.5">Jenis Bisnis</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-slate-700 dark:text-zinc-300">
                {currentBrands.map((brand) => (
                  <tr
                    key={brand.id}
                    style={{ contentVisibility: 'auto', containIntrinsicSize: '0 56px' }}
                    className="group/brand hover:bg-slate-50/80 dark:hover:bg-zinc-800/60 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {brand.logo ? (
                          <img
                            src={
                              brand.name.toLowerCase() === 'sumas' &&
                              (!brand.logo || brand.logo.includes('541888946425') || brand.logo.includes('logo_vertikal'))
                                ? '/assets/brand/logo_horizontal.svg'
                                : brand.logo
                            }
                            alt={brand.name}
                            onError={(e) => {
                              const el = e.currentTarget;
                              el.onerror = null;
                              el.src = getBrandInitialsLogo(brand.name, brand.id || brand.name);
                            }}
                            className="w-10 h-10 rounded-xl object-contain p-0.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 flex-shrink-0 group-hover:border-[#c28e62] transition-colors"
                          />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-xl text-white flex items-center justify-center font-bold text-sm flex-shrink-0"
                            style={{ backgroundColor: getAvatarColorCss(brand.id || brand.name) }}
                          >
                            {getInitials(brand.name, 'B')}
                          </div>
                        )}
                        <div className="flex flex-col items-start min-w-0">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenDetailBrand(brand);
                              }}
                              className="font-bold text-slate-800 dark:text-zinc-100 text-sm hover:text-[#c28e62] hover:underline transition-colors text-left cursor-pointer truncate"
                            >
                              {brand.name}
                            </button>
                            <NewBadge date={brand.createdAt} id={brand.id} />
                          </div>
                          <span className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate">
                            ID: {brand.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3.5">
                      {(() => {
                        const hasOwner = Boolean(brand.ownerId && brand.ownerName !== 'Belum Ditentukan');
                        const linkedUser = hasOwner ? users.find((u) => u.id === brand.ownerId) : null;
                        const ownerDisplayName = linkedUser ? linkedUser.name : brand.ownerName;
                        const ownerDisplayRole = linkedUser ? linkedUser.role : brand.ownerRole || 'Brand Owner';
                        const ownerAvatar = linkedUser?.avatar;

                        if (!hasOwner) {
                          return <span className="text-xs text-slate-400 dark:text-zinc-500">Belum ditautkan</span>;
                        }

                        return (
                          <div className="flex items-center gap-2.5">
                            {ownerAvatar ? (
                              <img
                                src={ownerAvatar}
                                alt={ownerDisplayName}
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  el.onerror = null;
                                  el.src = getInitialsAvatar(
                                    ownerDisplayName,
                                    linkedUser?.id || linkedUser?.email || ownerDisplayName
                                  );
                                }}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-zinc-700 flex-shrink-0"
                              />
                            ) : (
                              <div
                                className="w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs flex-shrink-0"
                                style={{
                                  backgroundColor: getAvatarColorCss(
                                    linkedUser?.id || linkedUser?.email || ownerDisplayName
                                  ),
                                }}
                              >
                                {getInitials(ownerDisplayName)}
                              </div>
                            )}
                            <div>
                              {linkedUser && canManageUsers ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenDetailUser(linkedUser);
                                  }}
                                  className="font-semibold text-slate-800 dark:text-zinc-200 text-xs hover:text-[#c28e62] hover:underline cursor-pointer text-left block"
                                >
                                  {ownerDisplayName}
                                </button>
                              ) : (
                                <div className="font-semibold text-slate-800 dark:text-zinc-200 text-xs">
                                  {ownerDisplayName}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-400 dark:text-zinc-500">{ownerDisplayRole}</div>
                            </div>
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-5 py-3.5">
                      {(() => {
                        const productList = getBrandProductList(brand.name);
                        return (
                          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm">
                            <Box size={14} className="text-[#c28e62]" />
                            <span>
                              {productList.length}{' '}
                              <span className="font-normal text-slate-400 dark:text-zinc-500 text-xs">SKU Terdaftar</span>
                            </span>
                          </div>
                        );
                      })()}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <BusinessTypeBadge type={brand.businessType} brandName={brand.name} size="sm" />
                    </td>

                    <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={!canManageBrands}
                        onClick={() => {
                          if (canManageBrands) onToggleBrandStatus(brand);
                        }}
                        data-tooltip={
                          canManageBrands
                            ? brand.status === 'Nonaktif'
                              ? 'Klik untuk Aktifkan Brand'
                              : 'Klik untuk Nonaktifkan Brand'
                            : 'Akses Baca Saja'
                        }
                        data-tooltip-pos="top"
                        className={`relative inline-flex items-center select-none transition-transform ${
                          canManageBrands ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'
                        }`}
                      >
                        {brand.status === 'Nonaktif' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors">
                            <Ban size={13} className="text-rose-600 dark:text-rose-400" />
                            <span>Nonaktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors">
                            <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                            <span>Aktif</span>
                          </span>
                        )}
                      </button>
                    </td>

                    <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div
                        className={`relative inline-block transition-opacity duration-150 ${
                          openBrandDropdownId === brand.id
                            ? 'opacity-100 pointer-events-auto'
                            : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/brand:opacity-100 lg:group-hover/brand:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
                        }`}
                      >
                        <button
                          type="button"
                          data-dropdown-trigger="true"
                          aria-label="Opsi Brand"
                          onMouseEnter={(e) => onOpenBrandDropdownMenu(e.currentTarget, brand.id, true)}
                          onMouseLeave={onScheduleCloseDropdowns}
                          onClick={(e) => onToggleBrandDropdownMenu(e, brand.id)}
                          className={`p-2 rounded-full transition-colors relative z-20 cursor-pointer ${
                            openBrandDropdownId === brand.id
                              ? 'bg-slate-200 dark:bg-zinc-700 text-slate-800 dark:text-zinc-100'
                              : 'text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <MoreVertical size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {currentBrands.length === 0 && (
                  <TableEmptyRow
                    colSpan={6}
                    icon={<Building2 size={22} className="stroke-[1.8]" />}
                    isFiltered={isBrandFiltered}
                    title={isBrandFiltered ? 'Tidak Ada Brand yang Cocok' : 'Belum Ada Brand Terdaftar'}
                    description={
                      isBrandFiltered
                        ? 'Tidak ditemukan brand dengan filter atau kata kunci saat ini. Ubah pencarian atau reset filter.'
                        : 'Tambahkan brand pertama beserta logo dan akun pengelola untuk mulai menerbitkan SKU dan batch tag.'
                    }
                    onResetFilter={() => {
                      setBrandSearch('');
                      setBrandFilterStatus('all');
                      setBrandSortBy('newest');
                      setBrandPage(1);
                    }}
                    actionLabel={canManageBrands ? 'Tambah Brand Baru' : undefined}
                    onAction={canManageBrands ? onOpenCreateBrand : undefined}
                    hint={!isBrandFiltered && !canManageBrands ? 'Hubungi Super Admin untuk mendaftarkan brand baru.' : undefined}
                  />
                )}
              </tbody>
            </table>
          </div>

          {filteredBrands.length > 0 && (
            <TablePagination
              currentPage={brandPage}
              totalPages={totalBrandPages}
              totalItems={filteredBrands.length}
              itemsPerPage={brandPerPage}
              onPageChange={setBrandPage}
              onItemsPerPageChange={(val) => {
                setBrandPerPage(val);
                setBrandPage(1);
              }}
              itemName="brand"
            />
          )}
        </div>
      </div>
    </div>
  );
};
