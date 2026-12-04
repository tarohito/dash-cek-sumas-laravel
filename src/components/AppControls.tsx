import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Search, X } from 'lucide-react';
import { NewBadge } from './NewBadge';
import { getAvatarColorCss, getInitials, getInitialsAvatar } from '../utils/avatar';

// Registry untuk mendeteksi brand B2B yang berhak alokasi proyek (dinamis berdasarkan businessType di master database)
export const b2bBrandsRegistry = new Set<string>();

export const registerB2BBrand = (brandName: string, isB2B: boolean) => {
  const normalized = brandName.trim().toLowerCase();
  if (isB2B) {
    b2bBrandsRegistry.add(normalized);
  } else {
    b2bBrandsRegistry.delete(normalized);
  }
};

export const isB2BBatch = (batch?: { brand?: string; isB2B?: number | boolean } | null): boolean => {
  if (!batch) return false;
  if (batch.isB2B === 1 || batch.isB2B === true) return true;
  if (batch.isB2B === 0 || batch.isB2B === false) return false;
  if (!batch.brand) return false;
  const normalized = batch.brand.trim().toLowerCase();
  return b2bBrandsRegistry.has(normalized);
};

export const isSumasBatch = isB2BBatch;

export const BusinessTypeBadge: React.FC<{
  type?: string | null;
  brandName?: string | null;
  isB2B?: boolean | number | null;
  size?: 'sm' | 'md';
  className?: string;
}> = ({
  type,
  brandName,
  isB2B: isB2BProp,
  size = 'sm',
  className = '',
}) => {
  const isB2B =
    isB2BProp !== undefined && isB2BProp !== null
      ? Boolean(isB2BProp)
      : type === 'B2B' || (brandName ? b2bBrandsRegistry.has(brandName.trim().toLowerCase()) : false);

  const sizeClasses = size === 'md' ? 'px-3.5 py-1 text-xs' : 'px-3 py-1 text-xs';

  return isB2B ? (
    <span
      className={`inline-flex items-center justify-center rounded-full font-bold tracking-wider uppercase bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 select-none shadow-2xs ${sizeClasses} ${className}`}
    >
      B2B
    </span>
  ) : (
    <span
      className={`inline-flex items-center justify-center rounded-full font-bold tracking-wider uppercase bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70 select-none shadow-2xs ${sizeClasses} ${className}`}
    >
      Retail
    </span>
  );
};

export interface CustomSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  avatar?: string | null;
  isNew?: boolean;
}

export const CustomSelect = ({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder: customSearchPlaceholder,
  className = '',
  buttonClassName,
  searchable = true,
  minDropdownWidth,
}: {
  value: any;
  onChange: (val: any) => void;
  options: CustomSelectOption[];
  placeholder: string;
  searchPlaceholder?: string;
  className?: string;
  buttonClassName?: string;
  searchable?: boolean;
  minDropdownWidth?: number;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0 });
  const [direction, setDirection] = useState<'up' | 'down'>('down');
  const [searchQuery, setSearchQuery] = useState('');
  const buttonRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const calculatePosition = () => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const minW = minDropdownWidth ?? 220;
    const dropdownW = Math.min(Math.max(rect.width, minW), window.innerWidth - 20);
    const estimatedHeight = Math.min(options.length * 44 + 68, 320);

    if (spaceBelow < estimatedHeight && rect.top > estimatedHeight) {
      setDirection('up');
      setPos({ top: rect.top - 6, left: rect.left, width: dropdownW });
    } else {
      setDirection('down');
      setPos({ top: rect.bottom + 6, left: rect.left, width: dropdownW });
    }
  };

  const toggleDropdown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      setSearchQuery('');
      return;
    }

    calculatePosition();
    setSearchQuery('');
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => calculatePosition();
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
    };
  }, [isOpen, options.length, minDropdownWidth]);

  useEffect(() => {
    if (isOpen && searchable) {
      const isFinePointer =
        typeof window !== 'undefined' &&
        window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (!isFinePointer) return;
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen, searchable]);

  const selectedOpt = options.find((o) => o.value === value);

  const filteredOptions = options.filter((opt) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      (opt.label && opt.label.toLowerCase().includes(q)) ||
      (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
      (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  });

  const cleanPlaceholder = (placeholder || '')
    .replace(/^(Pilih|Semua|Urutkan)\s+/i, '')
    .replace(/^-+\s*|\s*-+$/g, '')
    .trim();
  const searchPlaceholder =
    customSearchPlaceholder || (cleanPlaceholder ? `Cari ${cleanPlaceholder}...` : 'Cari pilihan...');

  return (
    <div className={className || 'w-full'}>
      <div
        ref={buttonRef}
        onClick={toggleDropdown}
        className={`cursor-pointer flex items-center justify-between select-none transition-colors duration-200 ${
          buttonClassName ||
          `w-full bg-white dark:bg-zinc-800 border ${isOpen ? 'border-[#c28e62]' : 'border-slate-300 dark:border-zinc-600'} rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-zinc-200 hover:border-[#c28e62] dark:hover:border-[#c28e62]`
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 pr-2">
          {selectedOpt?.avatar ? (
            <img
              src={selectedOpt.avatar}
              alt={selectedOpt.label}
              onError={(e) => {
                const el = e.currentTarget;
                el.onerror = null;
                el.src = getInitialsAvatar(selectedOpt.label, selectedOpt.value || selectedOpt.label);
              }}
              className="w-5 h-5 rounded-full object-cover flex-shrink-0"
            />
          ) : selectedOpt?.sublabel ? (
            <div
              className="w-5 h-5 rounded-full text-white flex items-center justify-center font-bold text-[10px] flex-shrink-0"
              style={{ backgroundColor: getAvatarColorCss(selectedOpt.value || selectedOpt.label) }}
            >
              {getInitials(selectedOpt.label)}
            </div>
          ) : null}
          <span className={selectedOpt ? 'font-medium truncate' : 'text-slate-400 dark:text-zinc-500 truncate'}>
            {selectedOpt
              ? selectedOpt.sublabel
                ? `${selectedOpt.label} (${selectedOpt.sublabel})`
                : selectedOpt.label
              : placeholder}
          </span>
          {selectedOpt?.isNew && <NewBadge force size="xs" />}
          {selectedOpt?.badge && (
            <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 flex-shrink-0">
              {selectedOpt.badge}
            </span>
          )}
        </div>
        <ChevronDown
          size={15}
          className={`text-slate-400 dark:text-zinc-400 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
        />
      </div>

      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[999990]"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                setSearchQuery('');
              }}
            />
            <div
              className={`fixed z-[999991] bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-2 animate-in fade-in zoom-in-95 duration-150 overflow-y-auto max-h-80 flex flex-col shadow-2xl ${
                direction === 'up' ? '-translate-y-full origin-bottom' : 'origin-top'
              }`}
              style={{
                top: pos.top,
                left: Math.max(10, Math.min(pos.left, window.innerWidth - pos.width - 14)),
                width: pos.width,
              }}
            >
              {searchable && (
                <div className="p-1.5 pb-2 border-b border-slate-100 dark:border-zinc-700/80 mb-1 sticky top-0 bg-white dark:bg-zinc-800 z-30">
                  <div className="relative">
                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      placeholder={searchPlaceholder}
                      className="w-full pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62] focus:ring-1 focus:ring-[#c28e62]/30"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 cursor-pointer p-0.5"
                        title="Hapus pencarian"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                  {searchQuery && (
                    <div className="mt-1 px-1 flex items-center justify-between text-[10px] text-slate-400 dark:text-zinc-500">
                      <span>{filteredOptions.length} opsi ditemukan</span>
                    </div>
                  )}
                </div>
              )}

              {filteredOptions.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400 dark:text-zinc-500">
                  {searchQuery ? `Tidak ada pilihan "${searchQuery}"` : 'Tidak ada pilihan data.'}
                </div>
              ) : (
                filteredOptions.map((opt) => (
                  <div
                    key={opt.value}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(opt.value);
                      setIsOpen(false);
                      setSearchQuery('');
                    }}
                    className={`px-3.5 py-2 text-xs sm:text-sm cursor-pointer transition-colors flex items-center justify-between gap-2.5 rounded-full my-0.5 select-none ${
                      value === opt.value
                        ? 'bg-[#fcf7f3] dark:bg-zinc-700/80 text-[#c28e62] font-bold'
                        : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {opt.avatar ? (
                        <img
                          src={opt.avatar}
                          alt={opt.label}
                          onError={(e) => {
                            const el = e.currentTarget;
                            el.onerror = null;
                            el.src = getInitialsAvatar(opt.label, opt.value || opt.label);
                          }}
                          className="w-6 h-6 rounded-full object-cover flex-shrink-0 border border-slate-200 dark:border-zinc-700"
                        />
                      ) : opt.sublabel ? (
                        <div
                          className="w-6 h-6 rounded-full text-white flex items-center justify-center font-bold text-[10px] flex-shrink-0"
                          style={{ backgroundColor: getAvatarColorCss(opt.value || opt.label) }}
                        >
                          {getInitials(opt.label)}
                        </div>
                      ) : null}
                      <div className="min-w-0">
                        <div className="truncate font-semibold">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[11px] text-slate-400 dark:text-zinc-400 truncate">{opt.sublabel}</div>
                        )}
                      </div>
                    </div>
                    {(opt.isNew || opt.badge) && (
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {opt.isNew && <NewBadge force size="xs" />}
                        {opt.badge && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-700 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-600 whitespace-nowrap">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
};

export interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (items: number) => void;
  itemName?: string;
}

export const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemName = 'data',
}) => {
  if (totalItems === 0) return null;

  const startIdx = (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (currentPage <= 3) {
      return [1, 2, 3, 4, 5];
    }
    if (currentPage >= totalPages - 2) {
      return [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [currentPage - 2, currentPage - 1, currentPage, currentPage + 1, currentPage + 2];
  };

  const pageNumbers = getPageNumbers();

  return (
    <div className="px-4 sm:px-6 py-4 sm:py-5 border-t border-slate-100 dark:border-zinc-800 flex flex-col md:flex-row items-center justify-between gap-3 bg-white dark:bg-zinc-900 rounded-b-2xl">
      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-500 dark:text-zinc-400">
        <span>
          Menampilkan <strong className="text-slate-800 dark:text-zinc-200">{startIdx.toLocaleString('id-ID')}</strong> -{' '}
          <strong className="text-slate-800 dark:text-zinc-200">{endIdx.toLocaleString('id-ID')}</strong> dari{' '}
          <strong className="text-[#c28e62]">{totalItems.toLocaleString('id-ID')}</strong> {itemName}
        </span>

        {onItemsPerPageChange && (
          <div className="flex items-center gap-2 pl-2.5 border-l border-slate-200 dark:border-zinc-700">
            <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">Baris:</span>
            <CustomSelect
              value={String(itemsPerPage)}
              onChange={(val) => {
                onItemsPerPageChange(Number(val));
                onPageChange(1);
              }}
              placeholder={String(itemsPerPage)}
              className="w-auto"
              searchable={false}
              minDropdownWidth={84}
              buttonClassName="bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-2.5 py-1 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex items-center justify-between gap-1.5 transition-colors select-none font-semibold"
              options={[
                { value: '10', label: '10' },
                { value: '25', label: '25' },
                { value: '50', label: '50' },
                { value: '100', label: '100' },
              ]}
            />
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
            data-tooltip="Halaman Pertama"
            data-tooltip-pos="top"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-bold"
          >
            «
          </button>
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="px-3 py-1 sm:py-1.5 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Prev
          </button>

          {pageNumbers[0] > 1 && <span className="px-1 text-xs text-slate-400 dark:text-zinc-500">...</span>}

          {pageNumbers.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full text-xs font-semibold transition-all cursor-pointer ${
                currentPage === p
                  ? 'bg-[#c28e62] text-white'
                  : 'border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
              }`}
            >
              {p}
            </button>
          ))}

          {pageNumbers[pageNumbers.length - 1] < totalPages && (
            <span className="px-1 text-xs text-slate-400 dark:text-zinc-500">...</span>
          )}

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="px-3 py-1 sm:py-1.5 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
            data-tooltip="Halaman Terakhir"
            data-tooltip-pos="top"
            className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-full border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-bold"
          >
            »
          </button>
        </div>
      )}
    </div>
  );
};
