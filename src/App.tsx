import React, { Suspense, lazy, useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  LayoutDashboard, 
  Building2, 
  ShoppingBag,
  Layers, 
  Box, 
  QrCode, 
  Scan, 
  Users, 
  Settings, 
  Moon,
  Sun, 
  Search, 
  ChevronLeft, 
  ChevronRight,
  LogOut,
  Hash,
  AlertCircle,
  Download, 
  Trash2, 
  Check,
  CheckCircle2, 
  ChevronDown, 
  ChevronUp,
  Edit3, 
  Clock, 
  List, 
  Printer, 
  FileSpreadsheet, 
  MoreVertical, 
  X, 
  Menu, 
  Ban, 
  RotateCcw,
  Info,
  Database as DatabaseIcon,
  Activity,
  TrendingUp,
  RefreshCw,
  FolderKanban,
  ArrowUpRight,
  Plus,
  Image as ImageIcon,
  Upload,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Sparkles,
  AtSign,
  UserCheck,
  UserX,
  Briefcase,
  Tag,
  Filter,
  Globe,
  Mail,
  User,
  UserPlus,
  Bell,
  KeyRound,
  CheckCheck,
  FileEdit,
  AlertTriangle,
  Sliders,
  FileText,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  Copy
} from 'lucide-react';
import { CustomTooltipProvider } from './components/CustomTooltip';
import { EditableAttributeSelect, type EditableAttributeMeta } from './components/EditableAttributeSelect';
import { WarrantyAttributeSelect, type WarrantyAttributeMeta } from './components/WarrantyAttributeSelect';
import { WarrantyCalendarPicker } from './components/WarrantyCalendarPicker';
import {
  calculateWarrantyEndDate,
  evaluateWarrantyStatus,
  formatDurationBadge,
  formatIsoDateShortId,
  getTodayWibIso,
  normalizeWarrantyAttribute,
  type WarrantyAttributeOption,
  type WarrantyDurationUnit,
} from './utils/warranty';
import type { TrashCachePayload, TrashEntityType } from './components/TrashManager';
import { LoginPage } from './components/LoginPage';
import { SplashScreen } from './components/SplashScreen';
import type { ProfileUpdatePayload } from './components/ProfileAccountPage';
import type {
  ResetPasswordUser,
  PasswordResetRequestContext,
} from './components/ResetPasswordPage';
import {
  NotificationPanel,
  type NotificationCategoryFilter,
  type NotificationCounts,
  type NotificationRoleScope,
} from './components/NotificationPanel';
import { TableEmptyRow, EmptyStatePanel } from './components/TableEmptyState';
import {
  NewBadge,
  parseFlexibleDate,
  isRecentlyCreated,
  getRelativeCreatedTime,
  formatDateTimeDisplay,
} from './components/NewBadge';
import {
  ALL_PERMISSIONS,
  ALL_ROLES,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_META,
  canAccessMenu,
  hasPermission,
  mergeRbacMatrix,
  normalizeRole,
  type AppMenuId,
  type PermissionKey,
  type RbacMatrix,
  type RoleName,
} from './utils/rbac';
import { createQrCodeDataUrl } from './utils/qrHelper';
import {
  AppModal,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_TEXTAREA_CLASS,
  ModalButton,
  ModalCloseButton,
  ModalSummaryBanner,
} from './components/AppModal';
import { TagActionModal } from './components/TagActionModal';
import { TagGridTile } from './components/TagGridTile';
import { FloatingWhatsAppButton, type SupportContactConfig } from './components/FloatingWhatsAppButton';

const ScanLocationMap = lazy(() =>
  import('./components/ScanLocationMap').then((m) => ({ default: m.ScanLocationMap }))
);
const ScanActivityChart = lazy(() =>
  import('./components/ScanActivityChart').then((m) => ({ default: m.ScanActivityChart }))
);
const ScanDetailModal = lazy(() =>
  import('./components/ScanDetailModal').then((m) => ({ default: m.ScanDetailModal }))
);
const CategoryManager = lazy(() =>
  import('./components/CategoryManager').then((m) => ({ default: m.CategoryManager }))
);
const CreateSkuPage = lazy(() =>
  import('./components/CreateSkuPage').then((m) => ({ default: m.CreateSkuPage }))
);
const SettingsManager = lazy(() =>
  import('./components/SettingsManager').then((m) => ({ default: m.SettingsManager }))
);
const TrashManager = lazy(() =>
  import('./components/TrashManager').then((m) => ({ default: m.TrashManager }))
);
const RolePermissionsPanel = lazy(() =>
  import('./components/RolePermissionsPanel').then((m) => ({ default: m.RolePermissionsPanel }))
);
const ProfileAccountPage = lazy(() =>
  import('./components/ProfileAccountPage').then((m) => ({ default: m.ProfileAccountPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./components/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const TagLayoutStudioModal = lazy(() =>
  import('./components/TagLayoutStudioModal').then((m) => ({ default: m.TagLayoutStudioModal }))
);
const TagStickerPreview = lazy(() =>
  import('./components/TagStickerPreview').then((m) => ({ default: m.TagStickerPreview }))
);
import {
  computeSheetGrid,
  getBuiltInTemplates,
  getSelectedTagTemplateId,
  loadSavedTagTemplates,
  mergeServerTagTemplates,
  saveTagTemplates,
  setSelectedTagTemplateId as persistSelectedTagTemplateId,
  type TagLayoutTemplate,
} from './utils/tagLayoutTemplate';
import { compressAndConvertToWebP } from './utils/imageOptimizer';
import { apiFetch, clearStoredSessionToken, setCsrfToken } from './utils/authSession';
import { UsernameField, type UsernameFieldStatus } from './components/UsernameField';
import {
  slugifyUsername as buildUsernameSlug,
  validateUsernameFormat,
} from './utils/username';
import {
  getAvatarColorCss,
  getBrandInitialsLogo,
  getInitials,
  getInitialsAvatar,
} from './utils/avatar';

// Helper tanggal & badge "Baru" kini dikelola terpusat di ./components/NewBadge.tsx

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

// ==========================================
// BADGE MODEL BISNIS (B2B VS RETAIL) - FULL ROUNDED TANPA ICON
// ==========================================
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
  className = ''
}) => {
  const isB2B = isB2BProp !== undefined && isB2BProp !== null
    ? Boolean(isB2BProp)
    : (type === 'B2B' || (brandName ? b2bBrandsRegistry.has(brandName.trim().toLowerCase()) : false));

  const sizeClasses = size === 'md' 
    ? 'px-3.5 py-1 text-xs' 
    : 'px-3 py-1 text-xs';

  return isB2B ? (
    <span className={`inline-flex items-center justify-center rounded-full font-bold tracking-wider uppercase bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/70 select-none shadow-2xs ${sizeClasses} ${className}`}>
      B2B
    </span>
  ) : (
    <span className={`inline-flex items-center justify-center rounded-full font-bold tracking-wider uppercase bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/70 select-none shadow-2xs ${sizeClasses} ${className}`}>
      Retail
    </span>
  );
};

// ==========================================
// KOMPONEN CUSTOM SELECT (REUSABLE)
// ==========================================
interface CustomSelectOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  avatar?: string | null;
  isNew?: boolean;
}

const CustomSelect = ({ 
  value, 
  onChange, 
  options, 
  placeholder,
  searchPlaceholder: customSearchPlaceholder,
  className = '',
  buttonClassName,
  searchable = true,
  minDropdownWidth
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

  const selectedOpt = options.find(o => o.value === value);

  const filteredOptions = options.filter(opt => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (opt.label && opt.label.toLowerCase().includes(q)) ||
           (opt.sublabel && opt.sublabel.toLowerCase().includes(q)) ||
           (opt.badge && opt.badge.toLowerCase().includes(q));
  });

  const cleanPlaceholder = (placeholder || '')
    .replace(/^(Pilih|Semua|Urutkan)\s+/i, '')
    .replace(/^-+\s*|\s*-+$/g, '')
    .trim();
  const searchPlaceholder = customSearchPlaceholder || (cleanPlaceholder ? `Cari ${cleanPlaceholder}...` : 'Cari pilihan...');

  return (
    <div className={className || 'w-full'}>
      <div 
        ref={buttonRef}
        onClick={toggleDropdown}
        className={`cursor-pointer flex items-center justify-between select-none transition-colors duration-200 ${
          buttonClassName || `w-full bg-white dark:bg-zinc-800 border ${isOpen ? 'border-[#c28e62]' : 'border-slate-300 dark:border-zinc-600'} rounded-full px-4 sm:px-5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-zinc-200 hover:border-[#c28e62] dark:hover:border-[#c28e62]`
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
            {selectedOpt ? (selectedOpt.sublabel ? `${selectedOpt.label} (${selectedOpt.sublabel})` : selectedOpt.label) : placeholder}
          </span>
          {selectedOpt?.isNew && <NewBadge force size="xs" />}
          {selectedOpt?.badge && (
            <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 flex-shrink-0">
              {selectedOpt.badge}
            </span>
          )}
        </div>
        <ChevronDown size={15} className={`text-slate-400 dark:text-zinc-400 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`} />
      </div>

      {isOpen && createPortal(
        <>
          {/* BACKDROP PALING ATAS */}
          <div 
            className="fixed inset-0 z-[999990]" 
            onClick={(e) => { e.stopPropagation(); setIsOpen(false); setSearchQuery(''); }}
          />
          {/* MENU DROPDOWN PALING ATAS DENGAN SHADOW & MAX-H */}
          <div 
            className={`fixed z-[999991] bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-2 animate-in fade-in zoom-in-95 duration-150 overflow-y-auto max-h-80 flex flex-col shadow-2xl ${
              direction === 'up' ? '-translate-y-full origin-bottom' : 'origin-top'
            }`}
            style={{ 
              top: pos.top, 
              left: Math.max(10, Math.min(pos.left, window.innerWidth - pos.width - 14)), 
              width: pos.width 
            }}
          >
            {/* FITUR PENCARIAN DI DALAM MENU DROPDOWN */}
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
                      onClick={(e) => { e.stopPropagation(); setSearchQuery(''); }}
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
                  className={`px-3.5 py-2 text-xs sm:text-sm cursor-pointer transition-colors flex items-center justify-between gap-2.5 rounded-full my-0.5 select-none ${value === opt.value ? 'bg-[#fcf7f3] dark:bg-zinc-700/80 text-[#c28e62] font-bold' : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62]'}`}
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

// ==========================================
// HIGH PERFORMANCE TABLE PAGINATION (SLICING & VIRTUAL WINDOWING)
// ==========================================
interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange?: (items: number) => void;
  itemName?: string;
}

const TablePagination: React.FC<TablePaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange,
  itemName = 'data'
}) => {
  if (totalItems === 0) return null;

  const startIdx = (currentPage - 1) * itemsPerPage + 1;
  const endIdx = Math.min(currentPage * itemsPerPage, totalItems);

  // Sliding window of max 5 page buttons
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
          Menampilkan <strong className="text-slate-800 dark:text-zinc-200">{startIdx.toLocaleString('id-ID')}</strong> - <strong className="text-slate-800 dark:text-zinc-200">{endIdx.toLocaleString('id-ID')}</strong> dari <strong className="text-[#c28e62]">{totalItems.toLocaleString('id-ID')}</strong> {itemName}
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

          {pageNumbers[0] > 1 && (
            <span className="px-1 text-xs text-slate-400 dark:text-zinc-500">...</span>
          )}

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

// ==========================================
// LOGO SUMAS (HORIZONTAL - BRAND ASSET)
// ==========================================
const SumasLogo = ({ className = "h-8 w-auto" }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 105.06 26.73" 
    className={className} 
    role="img"
    aria-label="SUMAS Logo"
  >
    <g>
      {/* Emblem & Laurel Wreath in Brand Warm Gold / Bronze */}
      <path className="fill-[#c2986b]" d="M20.92,13.75l-.7-1.05C18.27,9.82,15.9,7.29,15.9,4.52A4.21,4.21,0,0,1,16.72,2a3,3,0,0,1,1-.77A3.3,3.3,0,0,1,19.13,1a2.24,2.24,0,0,1,2,.91,5.74,5.74,0,0,1,.92,2,6.9,6.9,0,0,1,.25,2h1V.39h-1c-.05.51-.15.77-.29.8A1.09,1.09,0,0,1,21.33,1,5.3,5.3,0,0,0,19.09,0,3.93,3.93,0,0,0,16,1,5.65,5.65,0,0,0,14.46,3.7a7,7,0,0,0-.07,2.67c.74,3.59,3.35,6.87,5.3,9.87h0l-1.14,2.32L11.85,5.88H9v.67h1V19.77a10.18,10.18,0,0,1-1-.67A10.82,10.82,0,0,1,6.31,16,10.47,10.47,0,0,1,4.9,11.36a10.61,10.61,0,0,1,.71-4.77.37.37,0,0,0,0-.11,3.08,3.08,0,0,0,.44-1A11.06,11.06,0,0,1,7.86,3,2.36,2.36,0,0,0,9.05,2,2.57,2.57,0,0,0,9,.2,2.52,2.52,0,0,0,7.55,1.29,2.32,2.32,0,0,0,7.48,2.9c.36-.63.62-1.07.91-1.52.18-.26.25-.2.14.1s-.4.92-.65,1.41l-.08,0A11.07,11.07,0,0,0,6.17,5.06s0-.06,0-.09A3.53,3.53,0,0,0,5,2.69,3.54,3.54,0,0,0,3.85,5a3.27,3.27,0,0,0,.92,2c.06-1,.1-1.71.19-2.45,0-.44.18-.4.22,0a19.35,19.35,0,0,1,.08,2.34A10.85,10.85,0,0,0,4.64,9.5a3.17,3.17,0,0,0-.55-1.37A4.42,4.42,0,0,0,1.21,6.67a4.5,4.5,0,0,0,.51,3.19,4,4,0,0,0,2.45,1.38C3.49,10.18,3,9.43,2.54,8.62c-.27-.48-.11-.55.26-.14a26.38,26.38,0,0,1,1.76,2.25c0,.22,0,.44,0,.66a10.45,10.45,0,0,0,.32,2.09,3.72,3.72,0,0,0-1.35-1.11A4.92,4.92,0,0,0,0,12.56a4.85,4.85,0,0,0,2.22,2.75,4.46,4.46,0,0,0,3.08,0c-1.23-.64-2.1-1.08-3-1.6-.52-.31-.4-.46.17-.27A28.49,28.49,0,0,1,5.18,14.5a10.38,10.38,0,0,0,.72,1.67,11.42,11.42,0,0,0,.71,1.13,4,4,0,0,0-1.25-.44A6.23,6.23,0,0,0,1,18.24a6.3,6.3,0,0,0,3.65,2.7,5.75,5.75,0,0,0,3.82-1c-1.73-.4-3-.68-4.22-1-.75-.21-.65-.44.13-.39A35.34,35.34,0,0,1,8,19c.22.21.44.41.66.59a11.75,11.75,0,0,0,2.66,1.63c.34.15.63.24.82.31l.05,0v-.7c-.16-.06-.37-.12-.62-.23l-.4-.18V9.61l6.32,12h.61l2.18-4.37A8.75,8.75,0,0,1,22,22.08,5.22,5.22,0,0,1,21,24.85a3,3,0,0,1-1.06.83,2.37,2.37,0,0,1-1.2.3,3.35,3.35,0,0,1-1.35-.33,3.15,3.15,0,0,1-.91-.73,3.67,3.67,0,0,1-.58-1,8.47,8.47,0,0,1-.37-1.07,11.88,11.88,0,0,1-.2-1.37c0-.34,0-.71,0-.71h-.93v5.69h.95c0-.49.13-.74.31-.77a1.44,1.44,0,0,1,.75.2,4.77,4.77,0,0,0,2.32.8,3.53,3.53,0,0,0,2-.4,4.1,4.1,0,0,0,1.34-1,5.24,5.24,0,0,0,.9-1.4,9.29,9.29,0,0,0,.63-3,12,12,0,0,0-2.11-6.22C21.34,14.42,21.14,14.09,20.92,13.75Zm-3,7.43h-.13L11.13,8.66V8.11l.2.36L17.94,21h0Zm4.64.77a5.68,5.68,0,0,1-1,3l-.1.11.11-.1c-.08.09-.17.17-.26.26l.1-.12a5.62,5.62,0,0,0,1-3c.1-1.69-.72-3.46-1.86-5.31-.19-.31-.4-.63-.61-1-.32-.49-.66-1-1-1.48-1.73-2.55-3.53-5.2-4.12-8.06a6.47,6.47,0,0,1,.07-2.5,5.17,5.17,0,0,1,1.39-2.51l.07-.06A5.26,5.26,0,0,0,15,3.64a6.47,6.47,0,0,0-.07,2.5c.59,2.86,2.39,5.5,4.13,8.06l1,1.41c.21.32.42.64.61,1C21.79,18.44,22.63,20.24,22.52,22Z" />
      <path className="fill-[#c2986b]" d="M18.06,4.28a2.29,2.29,0,0,0,.65,1.45c0-.67,0-1.06.06-1.72,0-.31.14-.34.16,0,.05.67.07,1,.13,1.74a2.24,2.24,0,0,0,.66-1.45,3,3,0,0,0-.86-1.75A3,3,0,0,0,18.06,4.28Z" />
      <path className="fill-[#c2986b]" d="M31.64,16.86a4,4,0,0,0-1.25.44,11.42,11.42,0,0,0,.71-1.13,10.38,10.38,0,0,0,.72-1.67,27.45,27.45,0,0,1,2.69-1.08c.57-.19.68,0,.16.27-.88.52-1.74,1-3,1.6a4.46,4.46,0,0,0,3.08,0A4.89,4.89,0,0,0,37,12.56a4.92,4.92,0,0,0-3.53-.19,3.72,3.72,0,0,0-1.35,1.11,10.45,10.45,0,0,0,.32-2.09c0-.22,0-.44,0-.66A26.38,26.38,0,0,1,34.2,8.48c.37-.41.53-.34.25.14-.46.81-.94,1.56-1.62,2.62a4,4,0,0,0,2.45-1.38,4.5,4.5,0,0,0,.51-3.19A4.45,4.45,0,0,0,32.9,8.13a3.15,3.15,0,0,0-.54,1.37,10.86,10.86,0,0,0-.63-2.57c0-.83,0-1.64.08-2.34.05-.43.18-.47.23,0,.08.74.13,1.45.19,2.45a3.27,3.27,0,0,0,.92-2A3.54,3.54,0,0,0,32,2.69,3.57,3.57,0,0,0,30.81,5s0,.06,0,.09A11.48,11.48,0,0,0,29.2,2.94l-.08,0c-.25-.49-.48-1-.65-1.41s0-.36.14-.1c.29.45.54.89.91,1.52a2.38,2.38,0,0,0-.07-1.61A2.55,2.55,0,0,0,28,.2,2.51,2.51,0,0,0,28,2a2.31,2.31,0,0,0,1.18,1,10.78,10.78,0,0,1,1.77,2.5,3.06,3.06,0,0,0,.43,1l.06.11a10.61,10.61,0,0,1,.71,4.77A10.6,10.6,0,0,1,30.69,16,11,11,0,0,1,28,19.1c-.3.23-.58.42-.86.6V6.55h1V5.88H24.79L21.2,13.17h0c.22.33.43.66.62,1l3-5.95V20.8h0v.7l.06,0c.19-.07.47-.16.82-.31a12,12,0,0,0,2.66-1.63c.22-.18.44-.38.66-.59a34.65,34.65,0,0,1,3.61-.46c.78,0,.87.18.13.39-1.27.36-2.49.64-4.23,1a5.79,5.79,0,0,0,3.83,1A6.3,6.3,0,0,0,36,18.24,6.23,6.23,0,0,0,31.64,16.86ZM25.19,7.71l.19-.35V20.59l-.19.07Z" />

      {/* SUMAS Typography: Dark Navy in light mode, clean white in dark mode */}
      <path className="fill-[#242156] dark:fill-white transition-colors" d="M48.26,18.71a5.26,5.26,0,0,1-3.84,1.34A6.67,6.67,0,0,1,40.65,19a2.89,2.89,0,0,1,0,.63c-.05.2-.26.3-.6.3V15.41h.65q.36,4,3.66,4a3.64,3.64,0,0,0,1.53-.31A2.31,2.31,0,0,0,47,15.89a5.41,5.41,0,0,0-2.46-1.75c-1.39-.6-2.21-1-2.46-1.1a3.35,3.35,0,0,1-2-2.95A2.94,2.94,0,0,1,41,8a4.9,4.9,0,0,1,3.62-1.3A7,7,0,0,1,48,7.52a1.45,1.45,0,0,1,0-.4c.06-.22.26-.33.61-.33v3.77H48a3.29,3.29,0,0,0-.6-2,3.29,3.29,0,0,0-2.76-1.23,3.8,3.8,0,0,0-1.34.23,2,2,0,0,0-1.4,2,2,2,0,0,0,.26,1,4.92,4.92,0,0,0,2.41,1.68c1.41.62,2.25,1,2.52,1.15a3.47,3.47,0,0,1,2.07,3.08A3.13,3.13,0,0,1,48.26,18.71Z" />
      <path className="fill-[#242156] dark:fill-white transition-colors" d="M50.48,6.9h5.28v.56h-1.7v7.39a8.16,8.16,0,0,0,.3,2.38,3.08,3.08,0,0,0,3.32,2.22,4.36,4.36,0,0,0,.51,0q3.11-.32,3.11-4.5V7.46H59.57V6.9h4.21v.56H62.05v7.33A9.48,9.48,0,0,1,61.82,17c-.54,2.06-2.07,3.1-4.6,3.1q-5,0-5-5.07V7.46H50.48Z" />
      <path className="fill-[#242156] dark:fill-white transition-colors" d="M80.72,7.46H79V19.27h1.16a.83.83,0,0,1,.22,0c.23,0,.34.22.34.53H75.55v-.56h1.72V8.84l-5,11.1h-.45L67.12,10v9.27h1.16a.78.78,0,0,1,.22,0c.23,0,.34.22.34.53H64.53v-.56h1.73V7.46H64.53V6.9h3.09l5,10.54L77.27,6.9h3.45Z" />
      <path className="fill-[#242156] dark:fill-white transition-colors" d="M89.93,19.83v-.56h1.4l-1.62-4.18h-4.5l-1.62,4.18h1.06a.76.76,0,0,1,.21,0c.23,0,.35.22.35.53H81.37v-.56h1.36L87.56,6.9h.8l4.93,12.37H94a.78.78,0,0,1,.22,0c.23,0,.35.22.35.53ZM87.45,9.25l-2,5.22h4Z" />
      <path className="fill-[#242156] dark:fill-white transition-colors" d="M104.14,18.71a5.26,5.26,0,0,1-3.84,1.34A6.67,6.67,0,0,1,96.53,19a2.89,2.89,0,0,1,0,.63c0,.2-.26.3-.6.3V15.41h.65q.36,4,3.66,4a3.64,3.64,0,0,0,1.53-.31,2.31,2.31,0,0,0,1.19-3.25,5.41,5.41,0,0,0-2.46-1.75c-1.4-.6-2.21-1-2.46-1.1a3.35,3.35,0,0,1-2-2.95A2.94,2.94,0,0,1,96.83,8a4.9,4.9,0,0,1,3.62-1.3,7,7,0,0,1,3.45.84,1.45,1.45,0,0,1,0-.4c.06-.22.26-.33.61-.33v3.77h-.65a3.29,3.29,0,0,0-.6-2,3.29,3.29,0,0,0-2.76-1.23,3.8,3.8,0,0,0-1.34.23,2,2,0,0,0-1.4,2,2,2,0,0,0,.26,1,4.92,4.92,0,0,0,2.41,1.68c1.41.62,2.25,1,2.52,1.15a3.47,3.47,0,0,1,2.07,3.08A3.13,3.13,0,0,1,104.14,18.71Z" />
    </g>
  </svg>
);

// ==========================================
// EMBLEM SUMAS (HANYA SIMBOL LAUREL & S - TANPA TEKS & TANPA BG LINGKARAN)
// ==========================================
const SumasEmblem = ({ className = "h-7 w-auto" }: { className?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    viewBox="0 0 37 26.73" 
    className={className} 
    role="img"
    aria-label="SUMAS Emblem"
  >
    <path className="fill-[#c2986b]" d="M28.13,6.55h-1V20.77l1,0v.65H24.78v-.68h0V8.21L18.12,21.58h-.61l-6.33-12V20.77l1,0v.65H9v-.68h1V6.55H9V5.88h2.85l6.7,12.69L24.79,5.88h3.34Z"/>
    <path className="fill-[#c2986b]" d="M15.9,4.52A4.14,4.14,0,0,1,16.72,2a2.79,2.79,0,0,1,1-.77A3.33,3.33,0,0,1,19.12,1a2.26,2.26,0,0,1,2,.91,5.58,5.58,0,0,1,.91,2,7.11,7.11,0,0,1,.26,2h1V.39h-1c-.05.51-.15.77-.29.8A1.09,1.09,0,0,1,21.33,1,5.42,5.42,0,0,0,19.09,0,3.93,3.93,0,0,0,16,1,5.57,5.57,0,0,0,14.46,3.7a6.83,6.83,0,0,0-.07,2.67c1.26,6.08,7.87,11.29,7.58,15.71A5.24,5.24,0,0,1,21,24.84a3,3,0,0,1-1.06.84,2.41,2.41,0,0,1-1.2.3,3.27,3.27,0,0,1-1.35-.33,3,3,0,0,1-.91-.73,3.71,3.71,0,0,1-.59-1,10.34,10.34,0,0,1-.36-1.07,10,10,0,0,1-.2-1.37,4.89,4.89,0,0,1,0-.71h-.93v5.68h.95c0-.48.12-.74.31-.76a1.39,1.39,0,0,1,.74.2,4.86,4.86,0,0,0,2.32.8,3.49,3.49,0,0,0,2-.4,4,4,0,0,0,1.35-1A5.11,5.11,0,0,0,23,23.91a9.17,9.17,0,0,0,.63-3c0-2.71-1.33-5.15-3.41-8.25C18.27,9.82,15.9,7.29,15.9,4.52Z"/>
    <path className="fill-[#c2986b]" d="M4.41,18.49a38.65,38.65,0,0,1,4.24.57,5.76,5.76,0,0,0-3.29-2.2A6.23,6.23,0,0,0,1,18.24a6.26,6.26,0,0,0,3.65,2.69,5.75,5.75,0,0,0,3.82-1c-1.73-.4-3-.68-4.22-1C3.53,18.66,3.63,18.44,4.41,18.49Z"/>
    <path className="fill-[#c2986b]" d="M2.49,13.42a30.36,30.36,0,0,1,3.09,1.25,4.52,4.52,0,0,0-2.05-2.3A4.92,4.92,0,0,0,0,12.56a4.85,4.85,0,0,0,2.22,2.75,4.46,4.46,0,0,0,3.08,0c-1.23-.64-2.1-1.08-3-1.6C1.8,13.38,1.92,13.23,2.49,13.42Z"/>
    <path className="fill-[#c2986b]" d="M2.8,8.48a26.8,26.8,0,0,1,1.87,2.4,4,4,0,0,0-.58-2.75A4.42,4.42,0,0,0,1.21,6.67a4.5,4.5,0,0,0,.51,3.19,4.1,4.1,0,0,0,2.45,1.38C3.49,10.18,3,9.43,2.54,8.62,2.27,8.14,2.43,8.07,2.8,8.48Z"/>
    <path className="fill-[#c2986b]" d="M5.18,4.59A18.67,18.67,0,0,1,5.26,7a3.17,3.17,0,0,0,.92-2A3.53,3.53,0,0,0,5,2.69,3.54,3.54,0,0,0,3.85,5a3.27,3.27,0,0,0,.92,2c.06-1,.1-1.71.19-2.45C5,4.12,5.14,4.16,5.18,4.59Z"/>
    <path className="fill-[#c2986b]" d="M8.53,1.48A15.27,15.27,0,0,1,7.8,3.05,2.3,2.3,0,0,0,9.05,2,2.57,2.57,0,0,0,9,.2,2.52,2.52,0,0,0,7.55,1.29,2.32,2.32,0,0,0,7.48,2.9c.36-.63.62-1.07.91-1.52C8.56,1.12,8.64,1.18,8.53,1.48Z"/>
    <path className="fill-[#c2986b]" d="M12.21,20.8c-.16-.06-.37-.12-.62-.23A10.93,10.93,0,0,1,9,19.1,10.82,10.82,0,0,1,6.31,16,10.47,10.47,0,0,1,4.9,11.36a10.61,10.61,0,0,1,.71-4.77A11.4,11.4,0,0,1,7.88,3s.12-.08.06-.13-.14.06-.14.06A11.43,11.43,0,0,0,5.41,6.51a11.22,11.22,0,0,0,.49,9.66,11.32,11.32,0,0,0,2.78,3.37,11.75,11.75,0,0,0,2.66,1.63c.34.15.63.24.82.31l.05,0Z"/>
    <path className="fill-[#c2986b]" d="M18.77,4c0,.66-.06,1-.06,1.72a2.34,2.34,0,0,1-.65-1.45,3,3,0,0,1,.8-1.75,3,3,0,0,1,.86,1.75,2.24,2.24,0,0,1-.66,1.45C19,5,19,4.66,18.93,4,18.91,3.67,18.79,3.7,18.77,4Z"/>
    <path className="fill-[#c2986b]" d="M32.59,18.49a38.33,38.33,0,0,0-4.24.57,5.76,5.76,0,0,1,3.29-2.2A6.23,6.23,0,0,1,36,18.24a6.26,6.26,0,0,1-3.65,2.69,5.79,5.79,0,0,1-3.83-1c1.74-.4,3-.68,4.23-1C33.46,18.66,33.37,18.44,32.59,18.49Z"/>
    <path className="fill-[#c2986b]" d="M34.51,13.42a30.36,30.36,0,0,0-3.09,1.25,4.48,4.48,0,0,1,2-2.3,4.92,4.92,0,0,1,3.53.19,4.88,4.88,0,0,1-2.23,2.75,4.43,4.43,0,0,1-3.07,0c1.23-.64,2.09-1.08,3-1.6C35.19,13.38,35.08,13.23,34.51,13.42Z"/>
    <path className="fill-[#c2986b]" d="M34.2,8.48a26.8,26.8,0,0,0-1.87,2.4,4.05,4.05,0,0,1,.57-2.75,4.45,4.45,0,0,1,2.89-1.46,4.5,4.5,0,0,1-.51,3.19,4.15,4.15,0,0,1-2.45,1.38c.68-1.06,1.16-1.81,1.62-2.62C34.73,8.14,34.57,8.07,34.2,8.48Z"/>
    <path className="fill-[#c2986b]" d="M31.81,4.59A23.08,23.08,0,0,0,31.73,7a3.27,3.27,0,0,1-.92-2A3.57,3.57,0,0,1,32,2.69,3.54,3.54,0,0,1,33.15,5a3.27,3.27,0,0,1-.92,2c-.06-1-.11-1.71-.19-2.45C32,4.12,31.86,4.16,31.81,4.59Z"/>
    <path className="fill-[#c2986b]" d="M28.47,1.48a15.27,15.27,0,0,0,.73,1.57A2.3,2.3,0,0,1,28,2,2.51,2.51,0,0,1,28,.2a2.55,2.55,0,0,1,1.48,1.09,2.38,2.38,0,0,1,.07,1.61c-.37-.63-.62-1.07-.91-1.52C28.43,1.12,28.36,1.18,28.47,1.48Z"/>
    <path className="fill-[#c2986b]" d="M24.78,20.8c.17-.06.38-.12.63-.23A10.71,10.71,0,0,0,30.69,16a10.6,10.6,0,0,0,1.41-4.59,10.61,10.61,0,0,0-.71-4.77A11.4,11.4,0,0,0,29.12,3s-.12-.08-.07-.13.15.06.15.06a11.41,11.41,0,0,1,2.38,3.57,10.86,10.86,0,0,1,.86,4.87,10.9,10.9,0,0,1-1.35,4.79,11.3,11.3,0,0,1-2.77,3.37,12,12,0,0,1-2.66,1.63c-.35.15-.63.24-.82.31l-.06,0Z"/>
  </svg>
);

export default function App() {
  // STATE UNTUK MENU AKTIF
  const [activeMenu, setActiveMenu] = useState('dashboard');

  const [selectedSku, setSelectedSku] = useState('');
  const [selectedPinLength, setSelectedPinLength] = useState('8');
  
  // TEMA & ANIMASI
  const [isDarkMode, setIsDarkMode] = useState(() => {
    try {
      const saved = localStorage.getItem('sumas_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    try {
      localStorage.setItem('sumas_theme', isDarkMode ? 'dark' : 'light');
    } catch (_) {}
  }, [isDarkMode]);

  const toggleTheme = (e?: React.MouseEvent) => {
    const nextTheme = !isDarkMode;
    const isAppearanceTransition =
      typeof document !== 'undefined' &&
      'startViewTransition' in document &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!isAppearanceTransition || !e) {
      setIsDarkMode(nextTheme);
      return;
    }

    try {
      const rect = (e.currentTarget as HTMLElement)?.getBoundingClientRect?.() || {
        left: window.innerWidth - 60,
        top: 30,
        width: 40,
        height: 40,
      };
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = (document as any).startViewTransition(() => {
        setIsDarkMode(nextTheme);
      });

      transition.ready?.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 500,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      }).catch(() => {
        setIsDarkMode(nextTheme);
      });
    } catch (_) {
      setIsDarkMode(nextTheme);
    }
  };

  const [isSidebarMinimized, setIsSidebarMinimized] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1200;
    }
    return false;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const [formQty, setFormQty] = useState('');
  const [formQrType, setFormQrType] = useState<'dynamic' | 'static'>('dynamic');
  const [formRedirectUrl, setFormRedirectUrl] = useState('https://cek.sumas.id/');
  const [formRequirePin, setFormRequirePin] = useState(true);
  const [formEnableGps, setFormEnableGps] = useState(true);
  const [isCreateBatchModalOpen, setIsCreateBatchModalOpen] = useState(false);

  // Pencarian & Pengurutan (Sort By) Riwayat Batch
  const [batchSearch, setBatchSearch] = useState('');
  const [batchSortBy, setBatchSortBy] = useState('newest');
  const [batchFilterStatus, setBatchFilterStatus] = useState('all');

  // Modal Edit URL Pengalihan Dinamis Pasca-Cetak
  const [isEditUrlModalOpen, setIsEditUrlModalOpen] = useState(false);
  const [batchToEditUrl, setBatchToEditUrl] = useState<any>(null);
  const [editRedirectUrlInput, setEditRedirectUrlInput] = useState('');
  const [editQrTypeInput, setEditQrTypeInput] = useState<'dynamic' | 'static'>('dynamic');
  const [editRequirePinInput, setEditRequirePinInput] = useState(true);
  const [editEnableGpsInput, setEditEnableGpsInput] = useState(true);
  const [isUpdatingUrl, setIsUpdatingUrl] = useState(false);

  interface UserItem {
    id: string;
    name: string;
    username?: string;
    email: string;
    phone?: string;
    role: string;
    avatar?: string | null;
    status?: 'Aktif' | 'Nonaktif';
    createdAt?: string;
  }

  interface BrandItem {
    id: string;
    name: string;
    logo: string | null;
    ownerId: string;
    ownerName: string;
    ownerEmail?: string;
    ownerRole?: string;
    description: string;
    businessType?: 'B2B' | 'Retail';
    status: 'Aktif' | 'Nonaktif';
    createdAt: string;
  }

  interface ProductItem {
    id: string;
    brandId: string;
    brandName: string;
    sku: string;
    skuCode?: string;
    category: string;
    description?: string;
    image?: string;
    isB2B?: number | boolean;
    createdAt?: string;
  }

  const currentActorRef = useRef<{ id: string; name: string } | null>(null);

  const parseApiResponse = async (res: Response, fallbackError: string) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const serverMsg =
        (data && typeof data.error === 'string' && data.error) ||
        (data && typeof data.message === 'string' && data.message) ||
        fallbackError;
      throw new Error(serverMsg);
    }
    return data;
  };

  // HELPER API UNTUK SQLITE (Otentikasi murni berbasis cookie HttpOnly)
  const api = {
    async getAuthMe() {
      const res = await apiFetch('/api/auth/me');
      return parseApiResponse(res, 'Gagal memeriksa sesi aktif');
    },
    async login(identifier: string, password: string) {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      return parseApiResponse(res, 'Email/username atau kata sandi tidak valid.');
    },
    async logout() {
      const res = await apiFetch('/api/auth/logout', { method: 'POST' });
      return parseApiResponse(res, 'Gagal keluar dari sesi');
    },
    async getBatches() {
      const res = await apiFetch('/api/batches');
      return parseApiResponse(res, 'Gagal memuat batch');
    },
    async createBatch(batch: any) {
      const res = await apiFetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
      });
      return parseApiResponse(res, 'Gagal membuat batch');
    },
    async updateBatch(id: string, updates: any) {
      const res = await apiFetch(`/api/batches/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      return parseApiResponse(res, 'Gagal memperbarui batch');
    },
    async updateBatchRedirectUrl(id: string, payload: { redirectUrl: string; qrType?: string; requirePin?: boolean; enableGps?: boolean }) {
      const res = await apiFetch(`/api/batches/${id}/redirect-url`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal memperbarui URL Pengalihan QR');
    },
    async deleteBatch(id: string) {
      const res = await apiFetch(`/api/batches/${id}`, { method: 'DELETE' });
      return parseApiResponse(res, 'Gagal menghapus batch');
    },
    async getBatchTags(batchId: string, page = 1, limit = 96, search = '', status = 'all', project = 'all') {
      const q = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        search,
        status,
        project
      });
      const res = await apiFetch(`/api/batches/${batchId}/tags?${q.toString()}`);
      return parseApiResponse(res, 'Gagal memuat tags');
    },
    async getAllBatchTags(batchId: string) {
      const res = await apiFetch(`/api/batches/${batchId}/all-tags`);
      return parseApiResponse(res, 'Gagal memuat seluruh data tag batch');
    },
    async getBatchSummary(batchId: string) {
      const res = await apiFetch(`/api/batches/${batchId}/summary`);
      return parseApiResponse(res, 'Gagal memuat ringkasan batch');
    },
    async allocateTags(batchId: string, payload: any) {
      const res = await apiFetch(`/api/batches/${batchId}/allocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal mengalokasikan tag');
    },
    async deallocateProject(batchId: string, project: string) {
      const res = await apiFetch(`/api/batches/${batchId}/deallocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ project }),
      });
      return parseApiResponse(res, 'Gagal membatalkan alokasi');
    },
    async deleteBatchTags(batchId: string, payload: { tagIds: string[]; reason?: string; allowAllocatedRelease?: boolean }) {
      const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/tags/delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal menghapus PIN terpilih');
    },
    async deallocateBatchTags(batchId: string, payload: { tagIds: string[]; reason?: string }) {
      const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/tags/deallocate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal melepas alokasi PIN terpilih');
    },
    async updateProject(batchId: string, payload: any) {
      const res = await apiFetch(`/api/batches/${batchId}/projects`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal memperbarui data proyek');
    },
    async getProjectAttributes() {
      const res = await apiFetch('/api/project-attributes');
      return parseApiResponse(res, 'Gagal memuat daftar atribut proyek');
    },
    async updateProjectAttributes(payload: { materialSpecs?: string[]; warranties?: WarrantyAttributeOption[] }) {
      const res = await apiFetch('/api/project-attributes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal memperbarui daftar atribut proyek');
    },
    async getAuditLogs() {
      const res = await apiFetch('/api/audit-logs');
      return parseApiResponse(res, 'Gagal memuat audit log');
    },
    async createAuditLog(log: any) {
      const dedupeKey = `${log?.batchId || ''}|${log?.reason || ''}|${JSON.stringify(log?.changes || [])}`;
      const win = window as any;
      if (!win.__sumasInFlightAuditLogs) {
        win.__sumasInFlightAuditLogs = new Map<string, Promise<any>>();
      }
      const inFlightMap: Map<string, Promise<any>> = win.__sumasInFlightAuditLogs;
      if (inFlightMap.has(dedupeKey)) {
        return inFlightMap.get(dedupeKey);
      }
      const reqPromise = (async () => {
        try {
          const res = await apiFetch('/api/audit-logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(log),
          });
          return await parseApiResponse(res, 'Gagal menyimpan log');
        } finally {
          inFlightMap.delete(dedupeKey);
        }
      })();
      inFlightMap.set(dedupeKey, reqPromise);
      return reqPromise;
    },
    async getDashboardStats() {
      const res = await apiFetch('/api/dashboard/stats');
      return parseApiResponse(res, 'Gagal memuat stats');
    },
    async getBrands() {
      const res = await apiFetch('/api/brands');
      return parseApiResponse(res, 'Gagal memuat brands');
    },
    async createBrand(brand: any) {
      const res = await apiFetch('/api/brands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(brand),
      });
      return parseApiResponse(res, 'Gagal membuat brand');
    },
    async updateBrand(id: string, updates: any) {
      const res = await apiFetch(`/api/brands/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      return parseApiResponse(res, 'Gagal memperbarui brand');
    },
    async deleteBrand(id: string) {
      const res = await apiFetch(`/api/brands/${id}`, { method: 'DELETE' });
      return parseApiResponse(res, 'Gagal menghapus brand');
    },
    async getUsers() {
      const res = await apiFetch('/api/users');
      return parseApiResponse(res, 'Gagal memuat users');
    },
    async createUser(user: any) {
      const res = await apiFetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(user),
      });
      return parseApiResponse(res, 'Gagal membuat user');
    },
    async updateUser(id: string, updates: any) {
      const res = await apiFetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      });
      return parseApiResponse(res, 'Gagal memperbarui user');
    },
    async deleteUser(id: string) {
      const res = await apiFetch(`/api/users/${id}`, {
        method: 'DELETE',
      });
      return parseApiResponse(res, 'Gagal menghapus user');
    },
    async checkUsername(username: string, excludeUserId?: string) {
      const q = new URLSearchParams({ username });
      if (excludeUserId) q.set('excludeUserId', excludeUserId);
      const res = await apiFetch(`/api/auth/check-username?${q.toString()}`);
      return parseApiResponse(res, 'Gagal memeriksa ketersediaan username');
    },
    async updateOwnProfile(payload: ProfileUpdatePayload) {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return parseApiResponse(res, 'Gagal memperbarui profil akun');
    },
    async getCategories() {
      const res = await apiFetch('/api/categories');
      return parseApiResponse(res, 'Gagal memuat categories');
    },
    async getProducts() {
      const res = await apiFetch('/api/products');
      return parseApiResponse(res, 'Gagal memuat products');
    },
    async createProduct(product: any) {
      const res = await apiFetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      return parseApiResponse(res, 'Gagal membuat product');
    },
    async updateProduct(id: string, product: any) {
      const res = await apiFetch(`/api/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product),
      });
      return parseApiResponse(res, 'Gagal memperbarui product');
    },
    async deleteProduct(id: string) {
      const res = await apiFetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      return parseApiResponse(res, 'Gagal menghapus product');
    },
    async getNotifications(
      userId?: string,
      opts?: { category?: NotificationCategoryFilter; limit?: number; offset?: number }
    ) {
      const cacheUserId = userId || currentActorRef.current?.id || 'guest';
      const category = opts?.category || 'all';
      const limit = opts?.limit ?? 20;
      const offset = opts?.offset ?? 0;
      const cacheKey = `sumas_notifications_cache_${cacheUserId}_${category}`;
      const params = new URLSearchParams({
        category,
        limit: String(limit),
        offset: String(offset),
      });
      try {
        const res = await apiFetch(`/api/notifications?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (offset === 0) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(data));
          } catch (_) {}
        }
        return data;
      } catch (err) {
        console.warn('Gagal memuat notifikasi dari server, menggunakan cache lokal:', err);
        if (offset === 0) {
          try {
            const cached = localStorage.getItem(cacheKey);
            if (cached) return JSON.parse(cached);
          } catch (_) {}
        }
        return {
          unreadCount: 0,
          pendingResetCount: 0,
          importantCount: 0,
          counts: { all: 0, important: 0, scan: 0, edit: 0, reset: 0 },
          hasMore: false,
          notifications: []
        };
      }
    },
    async markNotificationsRead(payload?: { id?: string; all?: boolean; ids?: string[] }) {
      const res = await apiFetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload || { all: true }),
      });
      return parseApiResponse(res, 'Gagal menandai notifikasi');
    },
    async respondPasswordReset(id: string, action: 'approve' | 'reject', actionNote?: string) {
      const res = await apiFetch(`/api/password-resets/${id}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, actionNote }),
      });
      return parseApiResponse(res, 'Gagal memproses permohonan reset sandi');
    },
    async getTagLayouts() {
      const res = await apiFetch('/api/tag-layouts');
      return parseApiResponse(res, 'Gagal memuat template layout tag');
    },
    async saveTagLayout(template: TagLayoutTemplate) {
      const res = await apiFetch('/api/tag-layouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template }),
      });
      return parseApiResponse(res, 'Gagal menyimpan template layout tag');
    },
    async setActiveTagLayout(templateId: string) {
      const res = await apiFetch('/api/tag-layouts/active', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId }),
      });
      return parseApiResponse(res, 'Gagal mengatur template aktif');
    },
    async deleteTagLayout(id: string) {
      const res = await apiFetch(`/api/tag-layouts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      return parseApiResponse(res, 'Gagal menghapus template layout tag');
    },
    async getTrashCount() {
      const res = await apiFetch('/api/trash/count');
      return parseApiResponse(res, 'Gagal memuat jumlah Tempat Sampah');
    }
  };

  const [trashCount, setTrashCount] = useState<number>(0);
  const [trashCache, setTrashCache] = useState<TrashCachePayload | null>(null);
  const refreshTrashCount = () => {
    apiFetch('/api/trash')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.items)) return;
        const nextCounts = data.counts || {
          all: data.items.length,
          brand: 0,
          product: 0,
          category: 0,
          batch: 0,
          user: 0,
          tag_layout: 0,
        };
        setTrashCount(nextCounts.all ?? data.items.length);
        setTrashCache({
          items: data.items,
          counts: nextCounts,
          retentionDays: typeof data.retentionDays === 'number' ? data.retentionDays : 30,
        });
      })
      .catch(() => {});
  };

  const [dbStatus, setDbStatus] = useState<'connected' | 'connecting' | 'fallback'>('connecting');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

  const [batches, setBatches] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  // State master kategori produk dari database SQLite (untuk resolusi hirarki 3 layer)
  const [categories, setCategories] = useState<{ id: string; name: string; level: number; parentId?: string | null; specSchema?: string | null }[]>([]);

  const [materialSpecOptions, setMaterialSpecOptions] = useState<string[]>([]);
  const [warrantyOptions, setWarrantyOptions] = useState<WarrantyAttributeOption[]>([]);
  const [isSavingProjectAttributes, setIsSavingProjectAttributes] = useState(false);

  // Helper resolusi teks kategori 3 layer (misal: "SUMAS Architectural & Partisi > Partisi Cubicle Toilet > Phenolic Board 12mm Standard")
  const resolveCategoryHierarchy = (categoryStr: string, categoriesList?: { id: string; name: string; level: number; parentId?: string | null }[]) => {
    if (!categoryStr) return null;
    const trimmed = categoryStr.trim();

    // 1. Cek pemisah umum ' > ', '>', '›', '→', atau ' / '
    for (const sep of ['>', '›', '→', ' / ']) {
      if (trimmed.includes(sep)) {
        const parts = trimmed.split(sep).map(p => p.trim()).filter(Boolean);
        if (parts.length > 1) return parts;
      }
    }

    // 2. Lookup ke database kategori berdasarkan nama jika kategori tunggal
    if (categoriesList && categoriesList.length > 0) {
      const match = categoriesList.find(c => c.name.toLowerCase() === trimmed.toLowerCase());
      if (match) {
        if (match.level === 3) {
          const parent = categoriesList.find(c => c.id === match.parentId);
          const grandparent = parent ? categoriesList.find(c => c.id === parent.parentId) : null;
          const res: string[] = [];
          if (grandparent) res.push(grandparent.name);
          if (parent) res.push(parent.name);
          res.push(match.name);
          return res;
        } else if (match.level === 2) {
          const parent = categoriesList.find(c => c.id === match.parentId);
          const res: string[] = [];
          if (parent) res.push(parent.name);
          res.push(match.name);
          return res;
        } else if (match.level === 1) {
          return [match.name];
        }
      }
    }

    return null;
  };


  // Fungsi sinkronisasi manual live dengan database SQLite
  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      const [dbBatches, dbLogs, dbBrands, dbUsers, dbProducts, dbCategories, dbStats, dbProjAttrs] = await Promise.all([
        api.getBatches(), 
        api.getAuditLogs(),
        api.getBrands(),
        api.getUsers(),
        api.getProducts(),
        api.getCategories(),
        api.getDashboardStats(),
        api.getProjectAttributes().catch(() => null)
      ]);
      if (Array.isArray(dbBatches)) setBatches(dbBatches);
      if (Array.isArray(dbLogs)) setAuditLogs(dbLogs);
      if (Array.isArray(dbBrands)) setBrands(dbBrands);
      if (Array.isArray(dbUsers)) setUsers(dbUsers);
      if (Array.isArray(dbProducts)) setProducts(dbProducts);
      if (Array.isArray(dbCategories)) setCategories(dbCategories);
      if (dbStats) setDashboardStats(dbStats);
      if (Array.isArray(dbProjAttrs?.materialSpecs)) setMaterialSpecOptions(dbProjAttrs.materialSpecs);
      if (Array.isArray(dbProjAttrs?.warranties)) {
        setWarrantyOptions(
          dbProjAttrs.warranties
            .map((w: unknown) => normalizeWarrantyAttribute(w))
            .filter((w: WarrantyAttributeOption | null): w is WarrantyAttributeOption => w !== null)
        );
      }
      setLastSyncTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      setDbStatus('connected');
    } catch (err) {
      console.error('Gagal sinkronkan data:', err);
    } finally {
      setTimeout(() => setIsSyncing(false), 500);
    }
  };

  // Sesi autentikasi dinamis & Matriks Hak Akses (RBAC) dari server
  const [authUser, setAuthUser] = useState<UserItem | null>(null);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const [rbacMatrix, setRbacMatrix] = useState<RbacMatrix>(DEFAULT_ROLE_PERMISSIONS);
  const [rbacDraft, setRbacDraft] = useState<RbacMatrix>(DEFAULT_ROLE_PERMISSIONS);
  const [isSavingRbac, setIsSavingRbac] = useState(false);
  const inFlightBatchActionsRef = useRef<Set<string>>(new Set());
  const [busyBatchAction, setBusyBatchAction] = useState<string | null>(null);
  const [tagsLoadError, setTagsLoadError] = useState<string | null>(null);
  const [usersSubTab, setUsersSubTab] = useState<'list' | 'rbac'>('list');

  useEffect(() => {
    setRbacDraft(rbacMatrix);
  }, [rbacMatrix]);

  const rbacChangedKeys = React.useMemo(() => {
    const savedSet = new Set(rbacMatrix['Admin Brand'] || []);
    const draftSet = new Set(rbacDraft['Admin Brand'] || []);
    const diff = new Set<PermissionKey>();
    for (const perm of ALL_PERMISSIONS) {
      if (savedSet.has(perm) !== draftSet.has(perm)) {
        diff.add(perm);
      }
    }
    return diff;
  }, [rbacMatrix, rbacDraft]);

  const rbacHasChanges = rbacChangedKeys.size > 0;

  const isRbacAtDefaults = React.useMemo(() => {
    const defaultSet = new Set(DEFAULT_ROLE_PERMISSIONS['Admin Brand']);
    const draftSet = new Set(rbacDraft['Admin Brand'] || []);
    if (defaultSet.size !== draftSet.size) return false;
    for (const perm of defaultSet) {
      if (!draftSet.has(perm)) return false;
    }
    return true;
  }, [rbacDraft]);

  const roleUserCounts = React.useMemo(() => {
    const counts: Record<RoleName, number> = {
      'Super Admin': 0,
      'Admin Brand': 0,
    };
    for (const u of users) {
      const normalized = normalizeRole(u.role);
      counts[normalized] = (counts[normalized] || 0) + 1;
    }
    return counts;
  }, [users]);

  const handleToggleRbacPermission = (role: RoleName, perm: PermissionKey) => {
    if (!isAdminRole || role === 'Super Admin') return;
    setRbacDraft((prev) => {
      const current = prev[role] || [];
      const exists = current.includes(perm);
      const next = exists ? current.filter((p) => p !== perm) : [...current, perm];
      return { ...prev, [role]: next };
    });
  };

  const handleToggleRbacGroup = (role: RoleName, permKeys: PermissionKey[], enable: boolean) => {
    if (!isAdminRole || role === 'Super Admin') return;
    setRbacDraft((prev) => {
      const current = new Set(prev[role] || []);
      for (const key of permKeys) {
        if (enable) current.add(key);
        else current.delete(key);
      }
      return { ...prev, [role]: Array.from(current) };
    });
  };

  const handleResetRbacDefaults = () => {
    if (!isAdminRole) return;
    setRbacDraft({
      'Super Admin': [...ALL_PERMISSIONS],
      'Admin Brand': [...DEFAULT_ROLE_PERMISSIONS['Admin Brand']],
    });
  };

  const handleDiscardRbacChanges = () => {
    setRbacDraft(rbacMatrix);
  };

  const handleSaveRbacMatrix = async () => {
    if (!isAdminRole || !rbacHasChanges || isSavingRbac) return;
    setIsSavingRbac(true);
    try {
      const res = await apiFetch('/api/rbac/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matrix: rbacDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'Gagal menyimpan matriks hak akses.');
      }
      setRbacMatrix(mergeRbacMatrix(data.matrix));
      triggerAlert(
        'Hak Akses Diperbarui',
        'Matriks izin untuk setiap peran telah disimpan dan langsung berlaku pada API maupun antarmuka.',
        'success'
      );
    } catch (err: any) {
      triggerAlert('Gagal Menyimpan Hak Akses', err?.message || 'Terjadi kesalahan sistem.', 'error');
    } finally {
      setIsSavingRbac(false);
    }
  };

  // Load awal dari database SQLite (hanya berjalan saat sesi login aktif)
  useEffect(() => {
    if (!authUser?.id) return;
    let isMounted = true;
    Promise.all([
      api.getBatches().catch(() => null),
      api.getAuditLogs().catch(() => null),
      api.getBrands().catch(() => null),
      api.getUsers().catch(() => null),
      api.getProducts().catch(() => null),
      api.getCategories().catch(() => null),
      api.getDashboardStats().catch(() => null),
      api.getProjectAttributes().catch(() => null)
    ])
      .then(([dbBatches, dbLogs, dbBrands, dbUsers, dbProducts, dbCategories, dbStats, dbProjAttrs]) => {
        if (!isMounted) return;
        if (Array.isArray(dbBatches)) setBatches(dbBatches);
        if (Array.isArray(dbLogs)) setAuditLogs(dbLogs);
        if (Array.isArray(dbBrands)) setBrands(dbBrands);
        if (Array.isArray(dbUsers)) setUsers(dbUsers);
        if (Array.isArray(dbProducts)) setProducts(dbProducts);
        if (Array.isArray(dbCategories)) setCategories(dbCategories);
        if (dbStats) setDashboardStats(dbStats);
        if (Array.isArray(dbProjAttrs?.materialSpecs)) setMaterialSpecOptions(dbProjAttrs.materialSpecs);
        if (Array.isArray(dbProjAttrs?.warranties)) {
          setWarrantyOptions(
            dbProjAttrs.warranties
              .map((w: unknown) => normalizeWarrantyAttribute(w))
              .filter((w: WarrantyAttributeOption | null): w is WarrantyAttributeOption => w !== null)
          );
        }
        setDbStatus('connected');
        setLastSyncTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      })
      .catch((err) => {
        console.warn('Gagal menghubungkan ke server backend:', err);
        if (isMounted) setDbStatus('fallback');
      });

    loadNotifications({ category: notifCategoryRef.current, offset: 0, append: false });

    const syncRbacPermissions = () => {
      apiFetch('/api/rbac/permissions')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (isMounted && data?.matrix) {
            setRbacMatrix(mergeRbacMatrix(data.matrix));
          }
        })
        .catch(() => {});
    };

    const syncTagLayouts = (syncActiveId = true) => {
      api.getTagLayouts()
        .then((data) => {
          if (!isMounted || !data) return;
          if (Array.isArray(data.templates)) {
            const merged = mergeServerTagTemplates(data.templates);
            setTagTemplates(merged);
            saveTagTemplates(merged);
          }
          if (syncActiveId && typeof data.activeTemplateId === 'string' && data.activeTemplateId.trim()) {
            setSelectedTagTemplateId(data.activeTemplateId.trim());
            persistSelectedTagTemplateId(data.activeTemplateId.trim());
          }
        })
        .catch(() => {});
    };

    syncTagLayouts(true);

    // Sinkronisasi hemat-resource (jeda saat tab tidak aktif + throttle 15 detik saat ganti tab/focus)
    // Menghindari loop reconnect SSE berulang karena PHP-FPM/artisan serve menutup stream secara langsung.
    let lastSoftSyncAt = Date.now();
    const MIN_SOFT_SYNC_GAP_MS = 15000;

    const runThrottledSync = (includeNotifications: boolean, includeStats: boolean) => {
      if (!isMounted || (typeof document !== 'undefined' && document.hidden)) return;
      const now = Date.now();
      if (now - lastSoftSyncAt < MIN_SOFT_SYNC_GAP_MS) return;
      lastSoftSyncAt = now;

      if (includeNotifications) {
        loadNotifications({ category: notifCategoryRef.current, offset: 0, append: false, silent: true });
      }
      if (includeStats) {
        api.getDashboardStats().then(s => { if (isMounted && s) setDashboardStats(s); }).catch(() => {});
      }
      syncRbacPermissions();
      syncTagLayouts(false);
    };

    const notifInterval = setInterval(() => {
      if (isMounted && typeof document !== 'undefined' && !document.hidden) {
        lastSoftSyncAt = Date.now();
        loadNotifications({ category: notifCategoryRef.current, offset: 0, append: false, silent: true });
        api.getDashboardStats().then(s => { if (isMounted && s) setDashboardStats(s); }).catch(() => {});
        syncRbacPermissions();
        syncTagLayouts(false);
      }
    }, 45000);

    const handleVisibilityChange = () => {
      if (isMounted && !document.hidden) {
        runThrottledSync(true, false);
      }
    };
    const handleWindowFocus = () => {
      if (isMounted) {
        runThrottledSync(false, false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      isMounted = false;
      clearInterval(notifInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [authUser?.id]);

  useEffect(() => {
    brands.forEach(b => {
      registerB2BBrand(b.name, b.businessType === 'B2B');
    });
  }, [brands]);

  // Sinkronisasi otomatis dinamis dari backend saat berpindah menu
  useEffect(() => {
    if (!authUser?.id) return;
    if (activeMenu !== 'trash') {
      refreshTrashCount();
    }
    if (activeMenu === 'dashboard') {
      Promise.all([
        api.getDashboardStats().catch(() => null),
        api.getBatches().catch(() => null),
        api.getBrands().catch(() => null),
        api.getProducts().catch(() => null),
        api.getAuditLogs().catch(() => null),
      ])
        .then(([dbStats, dbBatches, dbBrands, dbProducts, dbLogs]) => {
          if (dbStats) setDashboardStats(dbStats);
          if (Array.isArray(dbBatches)) setBatches(dbBatches);
          if (Array.isArray(dbBrands)) setBrands(dbBrands);
          if (Array.isArray(dbProducts)) setProducts(dbProducts);
          if (Array.isArray(dbLogs)) setAuditLogs(dbLogs);
        })
        .catch(() => {});
    } else if (activeMenu === 'brand' || activeMenu === 'users' || activeMenu === 'sku') {
      Promise.all([
        api.getBrands().catch(() => null),
        api.getUsers().catch(() => null),
        api.getProducts().catch(() => null),
        api.getCategories().catch(() => null),
        api.getBatches().catch(() => null),
      ])
        .then(([dbBrands, dbUsers, dbProducts, dbCategories, dbBatches]) => {
          if (Array.isArray(dbBrands)) setBrands(dbBrands);
          if (Array.isArray(dbUsers)) setUsers(dbUsers);
          if (Array.isArray(dbProducts)) setProducts(dbProducts);
          if (Array.isArray(dbCategories)) setCategories(dbCategories);
          if (Array.isArray(dbBatches)) setBatches(dbBatches);
        })
        .catch(() => {});
    } else if (activeMenu === 'tag-qr') {
      Promise.all([
        api.getBatches().catch(() => null),
        api.getBrands().catch(() => null),
        api.getProducts().catch(() => null),
        api.getAuditLogs().catch(() => null),
      ])
        .then(([dbBatches, dbBrands, dbProducts, dbLogs]) => {
          if (Array.isArray(dbBatches)) setBatches(dbBatches);
          if (Array.isArray(dbBrands)) setBrands(dbBrands);
          if (Array.isArray(dbProducts)) setProducts(dbProducts);
          if (Array.isArray(dbLogs)) setAuditLogs(dbLogs);
        })
        .catch(() => {});
    } else if (activeMenu === 'category') {
      Promise.all([
        api.getCategories().catch(() => null),
        api.getProducts().catch(() => null),
      ])
        .then(([dbCategories, dbProducts]) => {
          if (Array.isArray(dbCategories)) setCategories(dbCategories);
          if (Array.isArray(dbProducts)) setProducts(dbProducts);
        })
        .catch(() => {});
    } else if (activeMenu === 'scan') {
      Promise.all([
        api.getBrands().catch(() => null),
        api.getBatches().catch(() => null),
      ])
        .then(([dbBrands, dbBatches]) => {
          if (Array.isArray(dbBrands)) setBrands(dbBrands);
          if (Array.isArray(dbBatches)) setBatches(dbBatches);
        })
        .catch(() => {});
    }
  }, [activeMenu, authUser?.id]);

  // ==========================================
  // STATE KHUSUS BRAND MANAGEMENT (CRUD)
  // ==========================================
  const [brandSearch, setBrandSearch] = useState('');
  const [brandSortBy, setBrandSortBy] = useState('newest');
  const [brandFilterStatus, setBrandFilterStatus] = useState('all');

  const [isCreateBrandModalOpen, setIsCreateBrandModalOpen] = useState(false);
  const [isEditBrandModalOpen, setIsEditBrandModalOpen] = useState(false);
  const [isDeleteBrandModalOpen, setIsDeleteBrandModalOpen] = useState(false);
  const [isDetailBrandModalOpen, setIsDetailBrandModalOpen] = useState(false);
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);

  const [brandToDelete, setBrandToDelete] = useState<BrandItem | null>(null);
  const [brandToView, setBrandToView] = useState<BrandItem | null>(null);
  const [isBrandProductsExpanded, setIsBrandProductsExpanded] = useState(false);

  const [brandForm, setBrandForm] = useState({
    id: '',
    name: '',
    logo: '',
    ownerId: '',
    description: '',
    businessType: 'B2B' as 'B2B' | 'Retail',
    status: 'Aktif' as 'Aktif' | 'Nonaktif'
  });

  // State sinkronisasi metrik dasbor real-time
  const [dashboardStats, setDashboardStats] = useState<{
    totalBatches: number;
    activeBatches: number;
    suspendedBatches: number;
    totalTags: number;
    totalProducts: number;
    totalBrands: number;
    activeBrands: number;
    totalScans: number;
    todayScans: number;
    distinctCities: number;
    totalScanPoints: number;
    validScans: number;
  } | null>(null);

  // ==========================================
  // STATE KHUSUS AKTIVITAS SCAN & TELEMETRI
  // ==========================================
  const [scanPoints, setScanPoints] = useState<any[]>([]);
  const [scanStats, setScanStats] = useState<{
    totalLocations: number;
    totalScans: number;
    todayScans: number;
    valid: number;
    repeated: number;
    suspicious: number;
  } | null>(null);
  const [isScanLoading, setIsScanLoading] = useState(false);
  const [scanSearch, setScanSearch] = useState('');
  const [scanStatusFilter, setScanStatusFilter] = useState('all');
  const [scanBrandFilter, setScanBrandFilter] = useState('all');
  const [scanSortBy, setScanSortBy] = useState('newest');
  const [scanPage, setScanPage] = useState(1);
  const [scanPerPage, setScanPerPage] = useState(10);
  const [selectedScanDetail, setSelectedScanDetail] = useState<any | null>(null);
  const [isScanDetailModalOpen, setIsScanDetailModalOpen] = useState(false);

  const handleOpenScanDetail = (item: any) => {
    setSelectedScanDetail(item);
    setIsScanDetailModalOpen(true);
  };
  const [isScanMapOpen, setIsScanMapOpen] = useState(false);
  const [hasMapEverOpened, setHasMapEverOpened] = useState(false);

  const fetchScanData = async () => {
    try {
      setIsScanLoading(true);
      const [ptsRes, stRes] = await Promise.all([
        apiFetch('/api/scans/locations'),
        apiFetch('/api/scans/stats')
      ]);
      if (ptsRes.ok) {
        const pts = await ptsRes.json();
        if (Array.isArray(pts)) setScanPoints(pts);
      }
      if (stRes.ok) {
        const st = await stRes.json();
        setScanStats(st);
      }
    } catch (err) {
      console.error('Gagal mengambil data scan:', err);
    } finally {
      setIsScanLoading(false);
    }
  };

  useEffect(() => {
    if (!authUser?.id) return;
    if (activeMenu === 'scan' || activeMenu === 'dashboard') {
      fetchScanData();
    }
  }, [activeMenu, authUser?.id]);

  // ==========================================
  // STATE KHUSUS SKU / PRODUK MANAGEMENT (CRUD)
  // ==========================================
  const [skuSearch, setSkuSearch] = useState('');
  const [skuFilterBrand, setSkuFilterBrand] = useState('all');
  const [skuSortBy, setSkuSortBy] = useState('newest');
  const [skuPage, setSkuPage] = useState(1);
  const [skuPerPage, setSkuPerPage] = useState(10);
  const [skuSubView, setSkuSubView] = useState<'list' | 'create' | 'edit'>('list');
  const [isSkuFormDirty, setIsSkuFormDirty] = useState<boolean>(false);
  const [showSkuLeaveModal, setShowSkuLeaveModal] = useState<boolean>(false);
  const [pendingSkuLeaveNav, setPendingSkuLeaveNav] = useState<(() => void) | null>(null);

  // Helper pelindung navigasi saat form SKU sedang diedit / belum disimpan
  const requestLeaveSkuPage = (onProceed: () => void) => {
    if (activeMenu === 'sku' && (skuSubView === 'create' || skuSubView === 'edit') && isSkuFormDirty) {
      setPendingSkuLeaveNav(() => onProceed);
      setShowSkuLeaveModal(true);
    } else {
      onProceed();
    }
  };

  // Tangani navigasi mundur browser (popstate) saat di halaman tambah SKU
  useEffect(() => {
    if (activeMenu === 'sku' && (skuSubView === 'create' || skuSubView === 'edit')) {
      window.history.pushState({ skuView: 'create' }, '');

      const handlePopState = () => {
        if (isSkuFormDirty) {
          window.history.pushState({ skuView: 'create' }, '');
          setPendingSkuLeaveNav(() => () => {
            setIsSkuFormDirty(false);
            setSkuSubView('list');
          });
          setShowSkuLeaveModal(true);
        } else {
          setSkuSubView('list');
        }
      };

      window.addEventListener('popstate', handlePopState);
      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    }
  }, [activeMenu, skuSubView, isSkuFormDirty]);

  // Tangani refresh atau tutup tab browser saat form SKU belum tersimpan
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (activeMenu === 'sku' && (skuSubView === 'create' || skuSubView === 'edit') && isSkuFormDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [activeMenu, skuSubView, isSkuFormDirty]);

  const [isCreateSkuModalOpen, setIsCreateSkuModalOpen] = useState(false);
  const [isEditSkuModalOpen, setIsEditSkuModalOpen] = useState(false);
  const [isDeleteSkuModalOpen, setIsDeleteSkuModalOpen] = useState(false);
  const [isDetailSkuModalOpen, setIsDetailSkuModalOpen] = useState(false);

  const [skuToEdit, setSkuToEdit] = useState<ProductItem | null>(null);
  const [skuToDelete, setSkuToDelete] = useState<ProductItem | null>(null);
  const [skuToView, setSkuToView] = useState<ProductItem | null>(null);
  const [skuRelationalData, setSkuRelationalData] = useState<any | null>(null);
  const [isSkuRelationalLoading, setIsSkuRelationalLoading] = useState(false);
  const [showAllSkuProdCodes, setShowAllSkuProdCodes] = useState(false);

  const [openSkuDropdownId, setOpenSkuDropdownId] = useState<string | null>(null);
  const [skuDropdownPos, setSkuDropdownPos] = useState({ top: 0, left: 0 });
  const [skuDropdownDirection, setSkuDropdownDirection] = useState<'up' | 'down'>('down');

  const defaultSkuForm = {
    id: '',
    brandId: '',
    brandName: '',
    sku: '',
    skuCode: '',
    category: '',
    description: ''
  };
  const [skuForm, setSkuForm] = useState(defaultSkuForm);

  // ==========================================
  // STATE KHUSUS USER MANAGEMENT (CRUD)
  // ==========================================
  const [userSearch, setUserSearch] = useState('');
  const [userSortBy, setUserSortBy] = useState('newest');
  const [userFilterRole, setUserFilterRole] = useState('all');

  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [isDeleteUserModalOpen, setIsDeleteUserModalOpen] = useState(false);
  const [isDetailUserModalOpen, setIsDetailUserModalOpen] = useState(false);

  const [userToDelete, setUserToDelete] = useState<UserItem | null>(null);
  const [userToView, setUserToView] = useState<UserItem | null>(null);
  const [isUserBrandsExpanded, setIsUserBrandsExpanded] = useState(false);
  const [isUserProductsExpanded, setIsUserProductsExpanded] = useState(false);

  const [openUserDropdownId, setOpenUserDropdownId] = useState<string | null>(null);
  const [userDropdownPos, setUserDropdownPos] = useState({ top: 0, left: 0 });
  const [userDropdownDirection, setUserDropdownDirection] = useState<'up' | 'down'>('down');


  useEffect(() => {
    let active = true;
    api.getAuthMe()
      .then((res) => {
        if (!active) return;
        if (typeof res?.csrfToken === 'string') {
          setCsrfToken(res.csrfToken);
        }
        if (res?.matrix) {
          setRbacMatrix(mergeRbacMatrix(res.matrix));
        }
        if (res?.authenticated && res?.user) {
          setAuthUser(res.user);
        } else {
          clearStoredSessionToken();
          setAuthUser(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthUser(null);
      })
      .finally(() => {
        if (active) setIsAuthChecked(true);
      });
    return () => { active = false; };
  }, []);

  const handleLoginSuccess = (payload: {
    user: any;
    permissions?: string[];
    matrix?: RbacMatrix;
    csrfToken?: string;
    rememberMe?: boolean;
  }) => {
    if (typeof payload.csrfToken === 'string') {
      setCsrfToken(payload.csrfToken);
    }
    if (payload.matrix) {
      setRbacMatrix(mergeRbacMatrix(payload.matrix));
    }
    setAuthUser(payload.user);
    setTrashCache(null);
    setTrashCount(0);
    setActiveMenu('dashboard');
    setUsersSubTab('list');
    triggerAlert(
      'Berhasil Masuk',
      `Selamat datang, ${payload.user.name} (${normalizeRole(payload.user.role)}).`,
      'success'
    );
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch (_) {}
    clearStoredSessionToken();
    setAuthUser(null);
    setTrashCache(null);
    setTrashCount(0);
    setBatches([]);
    setAuditLogs([]);
    setBrands([]);
    setUsers([]);
    setProducts([]);
    setCategories([]);
    setScanPoints([]);
    setNotifications([]);
    setUnreadNotifCount(0);
    setPendingResetCount(0);
    setNotifCounts({ all: 0, important: 0, scan: 0, edit: 0, reset: 0 });
    notifCategoryRef.current = 'all';
    setNotifCategory('all');
    setNotifHasMore(false);
    setNotifRoleScope(null);
    setResetPasswordTarget(null);
    setIsNotifOpen(false);
    setIsMobileMenuOpen(false);
    setActiveMenu('dashboard');
    try {
      localStorage.removeItem('sumas_batches');
      localStorage.removeItem('sumas_auditLogs');
      localStorage.removeItem('sumas_brands');
      localStorage.removeItem('sumas_users');
      localStorage.removeItem('sumas_products');
      localStorage.removeItem('sumas_notifications_cache');
      if (authUser?.id) {
        localStorage.removeItem(`sumas_notifications_cache_${authUser.id}`);
        for (const cat of ['all', 'important', 'reset', 'scan', 'edit']) {
          localStorage.removeItem(`sumas_notifications_cache_${authUser.id}_${cat}`);
        }
      }
    } catch (_) {}
  };

  // Akun aktif yang sedang login (100% dari sesi terverifikasi server)
  const currentUser = React.useMemo<UserItem | null>(() => {
    if (!authUser) return null;
    const synced = users.find(u => u.id === authUser.id);
    return synced || authUser;
  }, [authUser, users]);

  useEffect(() => {
    currentActorRef.current = currentUser ? { id: currentUser.id, name: currentUser.name } : null;
  }, [currentUser]);

  const currentRole = normalizeRole(currentUser?.role);
  const can = React.useCallback(
    (perm: PermissionKey) => {
      if (!currentUser) return false;
      return hasPermission(currentUser.role, perm, rbacMatrix);
    },
    [currentUser, rbacMatrix]
  );

  // Izin granular berbasis RBAC
  const canViewAllBrands = can('scope.all_brands');
  const canManageBrands = can('brands.manage');
  const canManageCategories = can('categories.manage');
  const canManageSku = can('sku.manage');
  const canCreateBatch = can('batches.create');
  const canDeleteBatch = can('batches.delete');
  const canAllocateBatch = can('batches.allocate');
  const canEditRedirectUrl = can('batches.redirect_url');
  const canSuspendBatch = can('batches.suspend');
  const canDownloadBatch = can('batches.download');
  const canEditTagLayout = can('batches.layout_edit');
  const canViewUsers = can('users.view') || can('users.manage');
  const canManageUsers = can('users.manage');
  const canManageSettings = can('settings.manage');
  const canManageNotifications = can('notifications.manage');

  // Scope tampilan data: Super Admin melihat seluruh brand; Admin Brand terisolasi ke brand yang dipegangnya
  const isSuperAdmin = canViewAllBrands;
  const isAdminRole = currentRole === 'Super Admin';

  // Semua brand yang dikelola akun aktif (mendukung 1 brand maupun multi-brand; tanpa fallback bocor ke brand lain)
  const managedBrands = React.useMemo(() => {
    if (canViewAllBrands || !currentUser) return [];
    const uid = currentUser.id;
    const uname = (currentUser.name || '').trim().toLowerCase();
    return brands.filter(
      (b) =>
        b.ownerId === uid ||
        (!b.ownerId && b.ownerName && uname && b.ownerName.trim().toLowerCase() === uname)
    );
  }, [brands, canViewAllBrands, currentUser]);

  const managedBrand = managedBrands[0] || null;
  const managedBrandNameSet = React.useMemo(
    () => new Set(managedBrands.map((b) => (b.name || '').trim().toLowerCase()).filter(Boolean)),
    [managedBrands]
  );
  const managedBrandIdSet = React.useMemo(
    () => new Set(managedBrands.map((b) => b.id).filter(Boolean)),
    [managedBrands]
  );
  const activeBrandIdSet = React.useMemo(
    () => new Set(brands.map((b) => b.id).filter(Boolean)),
    [brands]
  );
  const activeBrandNameSet = React.useMemo(
    () => new Set(brands.map((b) => (b.name || '').trim().toLowerCase()).filter(Boolean)),
    [brands]
  );
  const isProductBrandAvailable = (p: { id?: string; brandId?: string; brandName?: string }) => {
    const lowerBrand = (p.brandName || '').trim().toLowerCase();
    if (trashCache?.items?.length) {
      const inTrash = trashCache.items.some(
        (t) =>
          (t.entityType === 'product' && t.entityId === p.id) ||
          (t.entityType === 'brand' &&
            ((p.brandId && t.entityId === p.brandId) ||
              (lowerBrand !== '' && (t.brandName || t.title || '').trim().toLowerCase() === lowerBrand)))
      );
      if (inTrash) return false;
    }
    if (brands.length > 0 || dbStatus === 'connected') {
      const matchId = Boolean(p.brandId && activeBrandIdSet.has(p.brandId));
      const matchName = lowerBrand !== '' && activeBrandNameSet.has(lowerBrand);
      return matchId || matchName;
    }
    return true;
  };
  const activeBrandName = managedBrand?.name || '';
  const managedBrandScopeLabel =
    managedBrands.length === 0
      ? 'Belum Ada Brand'
      : managedBrands.length === 1
        ? managedBrands[0].name
        : `${managedBrands.length} Brand`;

  const isCurrentBrandB2B = React.useMemo(() => {
    if (canViewAllBrands) return true;
    return managedBrands.some(
      (b) =>
        b.businessType === 'B2B' ||
        b2bBrandsRegistry.has((b.name || '').toLowerCase())
    );
  }, [canViewAllBrands, managedBrands]);

  const isBrandB2B = !canViewAllBrands && isCurrentBrandB2B;
  const isBrandRetail = !canViewAllBrands && !isCurrentBrandB2B;
  const [supportContact, setSupportContact] = useState<SupportContactConfig | null>(null);

  useEffect(() => {
    if (!currentUser?.id) {
      setSupportContact(null);
      return;
    }
    let cancelled = false;
    apiFetch('/api/support-contact')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data !== 'object') return;
        setSupportContact({
          enabled: Boolean(data.enabled),
          whatsappNumber: String(data.whatsappNumber || ''),
          displayNumber: String(data.displayNumber || ''),
          label: String(data.label ?? ''),
          defaultMessage: String(data.defaultMessage || ''),
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id]);

  // Auto-redirect jika akun mencoba membuka menu di luar hak akses perannya
  useEffect(() => {
    if (!currentUser) return;
    if (!canAccessMenu(currentUser.role, activeMenu as AppMenuId, rbacMatrix)) {
      const orderedMenus: AppMenuId[] = ['dashboard', 'brand', 'category', 'sku', 'tag-qr', 'scan', 'users', 'settings'];
      const firstAllowed = orderedMenus.find((m) => canAccessMenu(currentUser.role, m, rbacMatrix));
      setActiveMenu(firstAllowed || 'users');
    }
  }, [currentUser, activeMenu, rbacMatrix]);

  const defaultUserForm = {
    id: '',
    name: '',
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'Admin Brand',
    status: 'Aktif' as 'Aktif' | 'Nonaktif',
    avatar: '',
    brandIds: [] as string[]
  };

  const [userForm, setUserForm] = useState(defaultUserForm);
  const [userFormUsernameStatus, setUserFormUsernameStatus] = useState<UsernameFieldStatus | null>(null);

  const handleSaveOwnProfile = async (
    payload: ProfileUpdatePayload
  ): Promise<{ ok: boolean; error?: string; passwordUpdated?: boolean }> => {
    try {
      const res = await api.updateOwnProfile(payload);
      if (res?.user) {
        setAuthUser(res.user);
        setUsers((prev) => prev.map((u) => (u.id === res.user.id ? { ...u, ...res.user } : u)));
        setBrands((prev) =>
          prev.map((b) =>
            b.ownerId === res.user.id
              ? { ...b, ownerName: res.user.name, ownerEmail: res.user.email }
              : b
          )
        );
      }
      triggerAlert(
        res?.passwordUpdated ? 'Kata Sandi Diperbarui' : 'Profil Akun Diperbarui',
        res?.passwordUpdated
          ? 'Kata sandi akun Anda berhasil diubah.'
          : 'Informasi profil akun Anda berhasil disimpan.',
        'success'
      );
      return { ok: true, passwordUpdated: Boolean(res?.passwordUpdated) };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Gagal memperbarui profil akun.' };
    }
  };
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isResetPasswordMode, setIsResetPasswordMode] = useState(false);
  const [resetPasswordTarget, setResetPasswordTarget] = useState<{
    user: ResetPasswordUser;
    requestContext?: PasswordResetRequestContext | null;
  } | null>(null);
  const [processingResetId, setProcessingResetId] = useState<string | null>(null);

  const slugifyUsername = buildUsernameSlug;

  const otherTakenUsernames = React.useMemo(
    () => users.filter((u) => u.id !== userForm.id && u.username).map((u) => u.username as string),
    [users, userForm.id]
  );

  const isValidEmail = (email: string): boolean => {
    return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim());
  };

  const generateRandomPassword = () => {
    const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lowercase = 'abcdefghijkmnpqrstuvwxyz';
    const numbers = '23456789';
    const symbols = '!@#$%&*';
    const all = uppercase + lowercase + numbers + symbols;
    let res = '';
    res += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
    res += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
    res += numbers.charAt(Math.floor(Math.random() * numbers.length));
    res += symbols.charAt(Math.floor(Math.random() * symbols.length));
    for (let i = 0; i < 8; i++) {
      res += all.charAt(Math.floor(Math.random() * all.length));
    }
    const shuffled = res.split('').sort(() => 0.5 - Math.random()).join('');
    setUserForm(prev => ({
      ...prev,
      password: shuffled,
      confirmPassword: shuffled
    }));
  };

  const userRolesList = [...ALL_ROLES];

  const presetUserAvatars = [
    { label: 'Kalingga Jeandy (Super Admin)', url: '/assets/avatars/user_kalingga.svg' },
    { label: 'Budi Santoso (Admin Brand)', url: '/assets/avatars/user_budi.svg' },
    { label: 'Rina Wijaya (Admin Brand)', url: '/assets/avatars/user_rina.svg' },
    { label: 'Siti Rahma (Admin Brand)', url: '/assets/avatars/user_siti.svg' },
  ];

  const [logoInputTab, setLogoInputTab] = useState<'upload' | 'url' | 'preset'>('upload');

  // Preset foto/logo brand arsitektural & skincare siap pakai (100% lokal SVG)
  const presetBrandLogos = [
    { label: 'Sumas / Architectural & Partisi', url: '/assets/brand/logo_horizontal.svg' },
    { label: 'Somethinc / Skincare & Kosmetik', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="%232b3990"/><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="%23ffffff" font-family="sans-serif" font-weight="bold" font-size="36">ST</text></svg>' },
    { label: 'Avoskin / Natural & Active Skincare', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="%233a5a40"/><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="%23ffffff" font-family="sans-serif" font-weight="bold" font-size="36">AV</text></svg>' },
    { label: 'Skintific / Skin Barrier Solution', url: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="%230284c7"/><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" fill="%23ffffff" font-family="sans-serif" font-weight="bold" font-size="36">SK</text></svg>' },
  ];

  const [isEditProjectModalOpen, setIsEditProjectModalOpen] = useState(false);
  const [projectToEdit, setProjectToEdit] = useState<any>(null);
  const [editProjectError, setEditProjectError] = useState<string | null>(null);
  const [deallocatingProject, setDeallocatingProject] = useState<{ name: string; count: number } | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false); 
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false); 
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false); 
  const [isDownloadingLayout, setIsDownloadingLayout] = useState(false); 
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false); 
  const [batchToDownload, setBatchToDownload] = useState<any>(null); 
  const [batchToDelete, setBatchToDelete] = useState<any>(null); 
  const [showLabelGuide, setShowLabelGuide] = useState(false);
  const [isTagStudioOpen, setIsTagStudioOpen] = useState(false);
  const [tagTemplates, setTagTemplates] = useState<TagLayoutTemplate[]>(() => loadSavedTagTemplates());
  const [selectedTagTemplateId, setSelectedTagTemplateId] = useState<string>(() => getSelectedTagTemplateId());

  useEffect(() => {
    if (isTagStudioOpen && !canEditTagLayout) {
      setIsTagStudioOpen(false);
    }
    if (isDownloadModalOpen && !canDownloadBatch) {
      setIsDownloadModalOpen(false);
    }
  }, [isTagStudioOpen, canEditTagLayout, isDownloadModalOpen, canDownloadBatch]);

  const activeTagTemplate =
    tagTemplates.find((t) => t.id === selectedTagTemplateId) ||
    tagTemplates[0] ||
    getBuiltInTemplates()[0];
  const activeTagGrid = computeSheetGrid(activeTagTemplate);

  const handleOpenTagStudio = () => {
    if (!canEditTagLayout) {
      triggerAlert(
        'Akses Ditolak',
        'Fitur Edit Layout Tag hanya dapat diakses oleh Super Admin atau peran dengan izin Edit Layout Tag.',
        'error'
      );
      return;
    }
    setIsTagStudioOpen(true);
  };

  const handleSelectTagTemplate = (templateId: string, persistToServer = true) => {
    setSelectedTagTemplateId(templateId);
    persistSelectedTagTemplateId(templateId);
    if (persistToServer && canEditTagLayout) {
      api.setActiveTagLayout(templateId).catch((err: any) => {
        console.warn('Gagal menyinkronkan template aktif ke server:', err);
      });
    }
  };

  const handleSaveTagTemplate = (template: TagLayoutTemplate, saveAsNew = false): TagLayoutTemplate => {
    if (!canEditTagLayout) {
      triggerAlert(
        'Akses Ditolak',
        'Anda tidak memiliki izin untuk mengubah atau menyimpan template layout tag.',
        'error'
      );
      return activeTagTemplate;
    }

    const nowIso = new Date().toISOString();
    const updated: TagLayoutTemplate = {
      ...template,
      createdAt: saveAsNew ? nowIso : (template.createdAt || (!template.isBuiltIn ? nowIso : undefined)),
      updatedAt: nowIso,
    };
    const prevTemplates = tagTemplates;
    const prevSelectedId = selectedTagTemplateId;

    setTagTemplates((prev) => {
      const exists = !saveAsNew && prev.some((t) => t.id === updated.id);
      const next = exists
        ? prev.map((t) => (t.id === updated.id ? updated : t))
        : [...prev, updated];
      saveTagTemplates(next);
      return next;
    });
    handleSelectTagTemplate(updated.id, false);

    api
      .saveTagLayout(updated)
      .then((res) => {
        if (res && Array.isArray(res.templates)) {
          const merged = mergeServerTagTemplates(res.templates);
          setTagTemplates(merged);
          saveTagTemplates(merged);
        }
        if (res && typeof res.activeTemplateId === 'string') {
          setSelectedTagTemplateId(res.activeTemplateId);
          persistSelectedTagTemplateId(res.activeTemplateId);
        }
      })
      .catch((err: any) => {
        setTagTemplates(prevTemplates);
        saveTagTemplates(prevTemplates);
        setSelectedTagTemplateId(prevSelectedId);
        persistSelectedTagTemplateId(prevSelectedId);
        triggerAlert('Gagal Menyimpan Layout Tag', err?.message || 'Perubahan layout ditolak oleh server.', 'error');
      });

    return updated;
  };

  const handleDeleteTagTemplate = (templateId: string) => {
    if (!canEditTagLayout) {
      triggerAlert(
        'Akses Ditolak',
        'Anda tidak memiliki izin untuk menghapus template layout tag.',
        'error'
      );
      return;
    }

    const prevTemplates = tagTemplates;
    const prevSelectedId = selectedTagTemplateId;

    setTagTemplates((prev) => {
      const filtered = prev.filter((t) => t.id !== templateId || t.isBuiltIn);
      saveTagTemplates(filtered);
      if (selectedTagTemplateId === templateId && filtered[0]) {
        handleSelectTagTemplate(filtered[0].id, false);
      }
      return filtered;
    });

    api
      .deleteTagLayout(templateId)
      .then((res) => {
        if (res && Array.isArray(res.templates)) {
          const merged = mergeServerTagTemplates(res.templates);
          setTagTemplates(merged);
          saveTagTemplates(merged);
        }
        if (res && typeof res.activeTemplateId === 'string') {
          setSelectedTagTemplateId(res.activeTemplateId);
          persistSelectedTagTemplateId(res.activeTemplateId);
        }
        refreshTrashCount();
      })
      .catch((err: any) => {
        const msg = String(err?.message || '');
        if (msg.toLowerCase().includes('tidak ditemukan')) {
          return;
        }
        setTagTemplates(prevTemplates);
        saveTagTemplates(prevTemplates);
        setSelectedTagTemplateId(prevSelectedId);
        persistSelectedTagTemplateId(prevSelectedId);
        triggerAlert('Gagal Menghapus Layout Tag', msg || 'Penghapusan template ditolak oleh server.', 'error');
      });
  };
  const [activeTab, setActiveTab] = useState('tags'); 
  const [currentTags, setCurrentTags] = useState<any[]>([]); 
  const [tagSearch, setTagSearch] = useState(''); 
  const [projectTabSearch, setProjectTabSearch] = useState('');
  const [historyTabSearch, setHistoryTabSearch] = useState('');
  const [tagProjectFilter, setTagProjectFilter] = useState<string>('all');
  const [tagsPage, setTagsPage] = useState(1);
  const [tagsTotalPages, setTagsTotalPages] = useState(1);
  const [tagsTotalCount, setTagsTotalCount] = useState(0);
  const [tagsAvailableCount, setTagsAvailableCount] = useState(0);
  const [tagsUsedCount, setTagsUsedCount] = useState(0);
  const [isTagsLoading, setIsTagsLoading] = useState(false);
  const [batchProjectsList, setBatchProjectsList] = useState<any[]>([]);
  
  const [activeBatch, setActiveBatch] = useState<any>(null);
  const [hoveredTagInfo, setHoveredTagInfo] = useState<{ tag: any; rect: DOMRect } | null>(null);
  const [hoveredTagQrUrl, setHoveredTagQrUrl] = useState<string>('');
  const hoveredTagQrCacheRef = useRef<Map<string, string>>(new Map());
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const [dropdownDirection, setDropdownDirection] = useState<'up' | 'down'>('down');

  const [openBrandDropdownId, setOpenBrandDropdownId] = useState<string | null>(null);
  const [brandDropdownPos, setBrandDropdownPos] = useState({ top: 0, left: 0 });
  const [brandDropdownDirection, setBrandDropdownDirection] = useState<'up' | 'down'>('down');

  const actionDropdownCloseTimerRef = useRef<number | null>(null);
  const actionDropdownHoverTimestampRef = useRef<number>(0);

  const isFinePointerDevice = () =>
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const cancelCloseActionDropdowns = () => {
    if (actionDropdownCloseTimerRef.current !== null) {
      window.clearTimeout(actionDropdownCloseTimerRef.current);
      actionDropdownCloseTimerRef.current = null;
    }
  };

  const closeAllActionDropdowns = () => {
    cancelCloseActionDropdowns();
    setOpenDropdownId(null);
    setOpenBrandDropdownId(null);
    setOpenUserDropdownId(null);
    setOpenSkuDropdownId(null);
  };

  const scheduleCloseActionDropdowns = (delay = 160) => {
    if (!isFinePointerDevice()) return;
    cancelCloseActionDropdowns();
    actionDropdownCloseTimerRef.current = window.setTimeout(() => {
      setOpenDropdownId(null);
      setOpenBrandDropdownId(null);
      setOpenUserDropdownId(null);
      setOpenSkuDropdownId(null);
      actionDropdownCloseTimerRef.current = null;
    }, delay);
  };

  // Notifikasi Sistem & Aktivitas (Scan, Pengeditan User, Reset Password)
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [pendingResetCount, setPendingResetCount] = useState(0);
  const [notifCounts, setNotifCounts] = useState<NotificationCounts>({
    all: 0,
    important: 0,
    scan: 0,
    edit: 0,
    reset: 0,
  });
  const [notifCategory, setNotifCategory] = useState<NotificationCategoryFilter>('all');
  const notifCategoryRef = useRef<NotificationCategoryFilter>('all');
  const [notifHasMore, setNotifHasMore] = useState(false);
  const [notifRoleScope, setNotifRoleScope] = useState<NotificationRoleScope | null>(null);
  const [isNotifLoading, setIsNotifLoading] = useState(false);
  const [isNotifLoadingMore, setIsNotifLoadingMore] = useState(false);
  const [notifToast, setNotifToast] = useState<string | null>(null);
  const notifButtonRef = useRef<HTMLButtonElement>(null);
  const [notifPos, setNotifPos] = useState({ top: 0, right: 0 });

  // Blueprint Standard In-App Toast Alert System (Bottom-Right Positioned)
  interface AlertToast {
    id: string;
    title: string;
    message: string;
    type: 'success' | 'warning' | 'info' | 'error';
    timestamp: number;
  }

  const [alerts, setAlerts] = useState<AlertToast[]>([]);
  const alertTimersRef = useRef<Map<string, {
    timerId: ReturnType<typeof setTimeout> | null;
    startedAt: number;
    remaining: number;
  }>>(new Map());

  const dismissAlert = (id: string) => {
    const entry = alertTimersRef.current.get(id);
    if (entry?.timerId) {
      clearTimeout(entry.timerId);
    }
    alertTimersRef.current.delete(id);
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const scheduleAlertDismiss = (id: string, delayMs: number) => {
    const existing = alertTimersRef.current.get(id);
    if (existing?.timerId) {
      clearTimeout(existing.timerId);
    }
    const safeDelay = Math.max(400, delayMs);
    const timerId = setTimeout(() => {
      dismissAlert(id);
    }, safeDelay);
    alertTimersRef.current.set(id, {
      timerId,
      startedAt: Date.now(),
      remaining: safeDelay,
    });
  };

  const pauseAlertTimer = (id: string) => {
    const entry = alertTimersRef.current.get(id);
    if (!entry || !entry.timerId) return;
    clearTimeout(entry.timerId);
    const elapsed = Date.now() - entry.startedAt;
    entry.timerId = null;
    entry.remaining = Math.max(400, entry.remaining - elapsed);
  };

  const resumeAlertTimer = (id: string) => {
    const entry = alertTimersRef.current.get(id);
    if (!entry || entry.timerId !== null) return;
    scheduleAlertDismiss(id, entry.remaining);
  };

  useEffect(() => {
    const timers = alertTimersRef.current;
    return () => {
      timers.forEach((entry) => {
        if (entry.timerId) clearTimeout(entry.timerId);
      });
      timers.clear();
    };
  }, []);

  const triggerAlert = (
    title: string, 
    message: string, 
    type: 'success' | 'warning' | 'info' | 'error' = 'success',
    duration = 3000
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newAlert: AlertToast = { id, title, message, type, timestamp: Date.now() };

    setAlerts(prev => {
      // Keep up to 4 latest toasts to prevent screen crowding
      const updated = [...prev, newAlert];
      if (updated.length > 4) {
        const dropped = updated.slice(0, updated.length - 4);
        dropped.forEach(item => {
          const entry = alertTimersRef.current.get(item.id);
          if (entry?.timerId) clearTimeout(entry.timerId);
          alertTimersRef.current.delete(item.id);
        });
      }
      return updated.slice(-4);
    });

    // Auto dismiss setelah 3 detik (3000ms), tertahan saat di-hover
    scheduleAlertDismiss(id, duration || 3000);
  };

  // Ambil daftar SKU produk per brand langsung dari database products & batches
  const getBrandProductList = (brandName: string): string[] => {
    const norm = (brandName || '').toLowerCase().trim();
    const catalogSkus = products
      .filter(p => (p.brandName || '').toLowerCase().trim() === norm)
      .map(p => p.sku)
      .filter(Boolean);
    const batchSkus = batches
      .filter(b => (b.brand || '').toLowerCase().trim() === norm)
      .map(b => b.sku)
      .filter(Boolean);
    const uniqueSkus = Array.from(new Set([...catalogSkus, ...batchSkus]));
    return uniqueSkus.length > 0 ? uniqueSkus : ['1 SKU Produk Standar'];
  };

  const [selectedTagsToAllocate, setSelectedTagsToAllocate] = useState<string[]>([]);
  const [selectedTagKind, setSelectedTagKind] = useState<'available' | 'allocated' | null>(null);
  const [selectedTagMetaMap, setSelectedTagMetaMap] = useState<
    Record<string, { id: string; pin: string; tagNumber: string; status: string; project?: string | null }>
  >({});

  const [tagActionModal, setTagActionModal] = useState<{
    mode: 'delete_available' | 'deallocate' | 'delete_allocated';
    tags: Array<{ id: string; pin: string; tagNumber: string; project?: string | null }>;
  } | null>(null);
  const [deleteTagsReason, setDeleteTagsReason] = useState('');
  const [isDeletingTags, setIsDeletingTags] = useState(false);
  
  // STATE UNTUK MODAL ALOKASI BARU
  const [isAllocateModalOpen, setIsAllocateModalOpen] = useState(false);
  const [allocationForm, setAllocationForm] = useState<{
    project: string;
    codeType: string;
    specs: string;
    warranty: string;
    warrantyStartDate: string;
    warrantyDurationValue: number;
    warrantyDurationUnit: WarrantyDurationUnit;
    prodCode: string;
    note: string;
  }>({
    project: '',
    codeType: '',
    specs: '',
    warranty: '',
    warrantyStartDate: '',
    warrantyDurationValue: 0,
    warrantyDurationUnit: 'none',
    prodCode: '',
    note: ''
  });

  const [isSuspendModalOpen, setIsSuspendModalOpen] = useState(false);
  const [suspendForm, setSuspendForm] = useState({
    reason: ''
  });

  const [isUnsuspendModalOpen, setIsUnsuspendModalOpen] = useState(false);
  const [unsuspendForm, setUnsuspendForm] = useState({
    reason: ''
  });

  const [editProjectForm, setEditProjectForm] = useState<{
    oldProjectName: string;
    name: string;
    specs: string;
    codeType: string;
    warranty: string;
    warrantyStartDate: string;
    warrantyDurationValue: number;
    warrantyDurationUnit: WarrantyDurationUnit;
    prodCode: string;
    note: string;
    reason: string;
  }>({
    oldProjectName: '',
    name: '',
    specs: '',
    codeType: '',
    warranty: '',
    warrantyStartDate: '',
    warrantyDurationValue: 0,
    warrantyDurationUnit: 'none',
    prodCode: '',
    note: '',
    reason: ''
  });

  // Paginasi & Optimasi Render Tabel Skala Besar (Ribuan - Puluhan Ribu Data)
  const [currentPage, setCurrentPage] = useState(1);
  const [batchPerPage, setBatchPerPage] = useState(10);

  const [brandPage, setBrandPage] = useState(1);
  const [brandPerPage, setBrandPerPage] = useState(10);

  const [userPage, setUserPage] = useState(1);
  const [userPerPage, setUserPerPage] = useState(10); 

  // Menutup modal, dropdown, atau menu saat tombol Escape (Esc) ditekan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        // Jangan batalkan jika sedang dalam proses unduh / render file
        if (isDownloadingLayout || isDownloadingExcel) return;

        if (isNotifOpen) {
          setIsNotifOpen(false);
          return;
        }

        // Tutup modal paling atas terlebih dahulu sesuai hierarki
        if (isScanDetailModalOpen) {
          setIsScanDetailModalOpen(false);
          setSelectedScanDetail(null);
          return;
        }
        if (isScanMapOpen) {
          setIsScanMapOpen(false);
          return;
        }
        if (isAddUserModalOpen) {
          setIsAddUserModalOpen(false);
          return;
        }
        if (isCreateBrandModalOpen) {
          setIsCreateBrandModalOpen(false);
          return;
        }
        if (isEditBrandModalOpen) {
          setIsEditBrandModalOpen(false);
          return;
        }
        if (isDeleteBrandModalOpen) {
          setIsDeleteBrandModalOpen(false);
          setBrandToDelete(null);
          return;
        }
        if (isDetailBrandModalOpen) {
          setIsDetailBrandModalOpen(false);
          setBrandToView(null);
          return;
        }
        if (isAllocateModalOpen) {
          setIsAllocateModalOpen(false);
          return;
        }
        if (isSuspendModalOpen) {
          setIsSuspendModalOpen(false);
          return;
        }
        if (isUnsuspendModalOpen) {
          setIsUnsuspendModalOpen(false);
          return;
        }
        if (isTagStudioOpen) {
          setIsTagStudioOpen(false);
          return;
        }
        if (isDownloadModalOpen) {
          setIsDownloadModalOpen(false);
          return;
        }
        if (isCreateBatchModalOpen) {
          setIsCreateBatchModalOpen(false);
          return;
        }
        if (isEditUrlModalOpen) {
          setIsEditUrlModalOpen(false);
          setBatchToEditUrl(null);
          return;
        }
        if (isDeleteModalOpen) {
          setIsDeleteModalOpen(false);
          setBatchToDelete(null);
          return;
        }
        if (isEditProjectModalOpen) {
          setIsEditProjectModalOpen(false);
          setProjectToEdit(null);
          return;
        }
        if (tagActionModal) {
          if (!isDeletingTags) {
            setTagActionModal(null);
            setDeleteTagsReason('');
          }
          return;
        }
        if (isDetailModalOpen) {
          closeDetailModal();
          return;
        }
        if (openUserDropdownId) {
          setOpenUserDropdownId(null);
          return;
        }
        if (openSkuDropdownId) {
          setOpenSkuDropdownId(null);
          return;
        }
        if (isCreateSkuModalOpen) {
          setIsCreateSkuModalOpen(false);
          return;
        }
        if (isEditSkuModalOpen) {
          setIsEditSkuModalOpen(false);
          return;
        }
        if (isDeleteSkuModalOpen) {
          setIsDeleteSkuModalOpen(false);
          setSkuToDelete(null);
          return;
        }
        if (isDetailSkuModalOpen) {
          setIsDetailSkuModalOpen(false);
          setSkuToView(null);
          return;
        }
        if (isCreateUserModalOpen) {
          setIsCreateUserModalOpen(false);
          return;
        }
        if (isEditUserModalOpen) {
          setIsEditUserModalOpen(false);
          setIsResetPasswordMode(false);
          return;
        }
        if (isDeleteUserModalOpen) {
          setIsDeleteUserModalOpen(false);
          setUserToDelete(null);
          return;
        }
        if (isDetailUserModalOpen) {
          setIsDetailUserModalOpen(false);
          setUserToView(null);
          return;
        }
        if (openBrandDropdownId) {
          setOpenBrandDropdownId(null);
          return;
        }
        if (openDropdownId) {
          setOpenDropdownId(null);
          return;
        }
        if (isMobileMenuOpen) {
          setIsMobileMenuOpen(false);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isAddUserModalOpen,
    isCreateBrandModalOpen,
    isEditBrandModalOpen,
    isDeleteBrandModalOpen,
    isDetailBrandModalOpen,
    isCreateSkuModalOpen,
    isEditSkuModalOpen,
    isDeleteSkuModalOpen,
    isDetailSkuModalOpen,
    openSkuDropdownId,
    isCreateUserModalOpen,
    isEditUserModalOpen,
    isDeleteUserModalOpen,
    isDetailUserModalOpen,
    openUserDropdownId,
    isAllocateModalOpen,
    isSuspendModalOpen,
    isUnsuspendModalOpen,
    isTagStudioOpen,
    isDownloadModalOpen,
    isCreateBatchModalOpen,
    isEditUrlModalOpen,
    isDeleteModalOpen,
    isEditProjectModalOpen,
    isDetailModalOpen,
    isDownloadingLayout,
    isDownloadingExcel,
    openDropdownId,
    openBrandDropdownId,
    isMobileMenuOpen,
    isNotifOpen,
    isScanDetailModalOpen,
    isScanMapOpen
  ]); 

  // Membersihkan hoveredTagInfo secara otomatis saat modal detail ditutup atau batch berubah
  useEffect(() => {
    if (!isDetailModalOpen || !activeBatch) {
      setHoveredTagInfo(null);
    }
  }, [isDetailModalOpen, activeBatch]);

  // Global dismiss untuk hoveredTagInfo saat ada scroll atau klik di mana pun
  useEffect(() => {
    if (!hoveredTagInfo) return;
    const handleDismiss = () => setHoveredTagInfo(null);
    window.addEventListener('scroll', handleDismiss, true);
    window.addEventListener('click', handleDismiss, true);
    window.addEventListener('resize', handleDismiss);
    return () => {
      window.removeEventListener('scroll', handleDismiss, true);
      window.removeEventListener('click', handleDismiss, true);
      window.removeEventListener('resize', handleDismiss);
    };
  }, [hoveredTagInfo]);

  // Generate & cache QR Code untuk tooltip hover tag secara instan
  useEffect(() => {
    if (!hoveredTagInfo || !activeBatch) {
      setHoveredTagQrUrl('');
      return;
    }

    const tag = hoveredTagInfo.tag;
    const base = String(activeBatch.redirectUrl || 'https://cek.sumas.id/').trim();
    const payload = activeBatch.qrType === 'static'
      ? base
      : `${base.replace(/\/+$/, '')}${base.includes('?') ? '&' : '/?'}id=${encodeURIComponent(tag.tagNumber)}&pin=${encodeURIComponent(tag.pin)}`;

    const cached = hoveredTagQrCacheRef.current.get(payload);
    if (cached) {
      setHoveredTagQrUrl(cached);
      return;
    }

    let cancelled = false;
    createQrCodeDataUrl(payload, {
      width: 160,
      margin: 1,
      errorCorrectionLevel: 'M',
      darkColor: '#0f172a',
      lightColor: '#ffffff',
    })
      .then((url) => {
        if (hoveredTagQrCacheRef.current.size > 200) {
          hoveredTagQrCacheRef.current.clear();
        }
        hoveredTagQrCacheRef.current.set(payload, url);
        if (!cancelled) setHoveredTagQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setHoveredTagQrUrl('');
      });

    return () => {
      cancelled = true;
    };
  }, [hoveredTagInfo, activeBatch]);


  // Global dismiss untuk seluruh dropdown menu Aksi:
  // Menutup dropdown segera saat pengguna mulai scroll / wheel atau sentuh layar,
  // sehingga scroll halaman TIDAK PERNAH terblokir atau macet!
  useEffect(() => {
    return () => {
      if (actionDropdownCloseTimerRef.current !== null) {
        window.clearTimeout(actionDropdownCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!openDropdownId && !openBrandDropdownId && !openUserDropdownId && !openSkuDropdownId) return;

    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement;
      if (target && target.closest && target.closest('[data-dropdown-menu], [data-dropdown-trigger]')) return;
      closeAllActionDropdowns();
    };

    const handleScrollOrWheel = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest && target.closest('[data-dropdown-menu]')) return;
      closeAllActionDropdowns();
    };

    const handleResize = () => {
      closeAllActionDropdowns();
    };

    window.addEventListener('pointerdown', handleOutsidePointerDown, true);
    window.addEventListener('scroll', handleScrollOrWheel, { capture: true, passive: true });
    window.addEventListener('wheel', handleScrollOrWheel, { capture: true, passive: true });
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('pointerdown', handleOutsidePointerDown, true);
      window.removeEventListener('scroll', handleScrollOrWheel, true);
      window.removeEventListener('wheel', handleScrollOrWheel, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [openDropdownId, openBrandDropdownId, openUserDropdownId, openSkuDropdownId]);

  // Live timer ticker untuk update NewBadge otomatis hilang setelah 5 menit
  const [, setLiveTick] = useState<number>(Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveTick(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  // Responsiveness: Otomatis minimize saat layar mengecil (< 1200px) dan otomatis muncul saat layar melebar (>= 1200px)
  useEffect(() => {
    const BREAKPOINT = 1200;
    let prevWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;

    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const currentWidth = window.innerWidth;

      // Layar mengecil melewati ambang batas -> otomatis minimize
      if (currentWidth < BREAKPOINT && prevWidth >= BREAKPOINT) {
        setIsSidebarMinimized(true);
      }
      // Layar melebar melewati ambang batas -> otomatis munculkan sidebar (expand)
      else if (currentWidth >= BREAKPOINT && prevWidth < BREAKPOINT) {
        setIsSidebarMinimized(false);
      }

      // Jika layar mengecil lebih jauh di bawah breakpoint, pastikan tetap minimize
      if (currentWidth < prevWidth && currentWidth < BREAKPOINT) {
        setIsSidebarMinimized(prev => (prev ? prev : true));
      }
      // Jika layar melebar lebih jauh pada atau di atas breakpoint, pastikan muncul
      else if (currentWidth > prevWidth && currentWidth >= BREAKPOINT) {
        setIsSidebarMinimized(prev => (!prev ? prev : false));
      }

      // Tutup drawer menu mobile jika ukuran layar melebar ke tampilan tablet/desktop (>= 768px)
      if (currentWidth >= 768) {
        setIsMobileMenuOpen(false);
      }

      prevWidth = currentWidth;
    };

    // Sinkronisasi inisial
    if (typeof window !== 'undefined') {
      setIsSidebarMinimized(window.innerWidth < BREAKPOINT);
    }

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // ==========================================
  // HANDLERS UNTUK BRAND CRUD & USER LINKING
  // ==========================================
  const handleOpenCreateBrand = () => {
    setBrandForm({
      id: '',
      name: '',
      logo: '',
      ownerId: '', // Default kosong: Penanggung Jawab bersifat opsional / bisa diatur nanti
      description: '',
      businessType: 'B2B',
      status: 'Aktif'
    });
    setLogoInputTab('upload');
    setIsCreateBrandModalOpen(true);

    api.getUsers()
      .then((dbUsers) => {
        if (Array.isArray(dbUsers) && dbUsers.length > 0) {
          setUsers(dbUsers);
        }
      })
      .catch(() => {});
  };

  const handleOpenEditBrand = (brand: BrandItem) => {
    let targetOwnerId = brand.ownerId || '';
    if (targetOwnerId && !users.some(u => u.id === targetOwnerId)) {
      const matchedByName = users.find(u => u.name.toLowerCase() === (brand.ownerName || '').toLowerCase());
      targetOwnerId = matchedByName ? matchedByName.id : '';
    }

    setBrandForm({
      id: brand.id,
      name: brand.name,
      logo: brand.logo || '',
      ownerId: targetOwnerId,
      description: brand.description || '',
      businessType: brand.businessType || 'B2B',
      status: brand.status
    });
    setLogoInputTab(brand.logo ? (brand.logo.startsWith('data:') ? 'upload' : 'url') : 'upload');
    setIsEditBrandModalOpen(true);

    api.getUsers()
      .then((dbUsers) => {
        if (Array.isArray(dbUsers) && dbUsers.length > 0) {
          setUsers(dbUsers);
          if (!targetOwnerId && brand.ownerId) {
            const matched = dbUsers.find(u => u.id === brand.ownerId)
              || dbUsers.find(u => u.name.toLowerCase() === (brand.ownerName || '').toLowerCase());
            if (matched) {
              setBrandForm(prev => (prev.id === brand.id && !prev.ownerId ? { ...prev, ownerId: matched.id } : prev));
            }
          }
        }
      })
      .catch(() => {});
  };

  const handleCreateBrand = async () => {
    if (!brandForm.name.trim()) return;
    const owner = users.find(u => u.id === brandForm.ownerId);
    const resolvedBusinessType = brandForm.businessType || 'B2B';
    const newBrand: BrandItem = {
      id: `br-${Date.now()}`,
      name: brandForm.name.trim(),
      logo: brandForm.logo.trim() || null,
      ownerId: owner?.id || '',
      ownerName: owner?.name || 'Belum Ditentukan',
      ownerEmail: owner?.email,
      ownerRole: owner?.role,
      description: brandForm.description.trim() || '',
      businessType: resolvedBusinessType,
      status: brandForm.status,
      createdAt: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
    };

    registerB2BBrand(newBrand.name, resolvedBusinessType === 'B2B');
    setBrands(prev => [newBrand, ...prev]);
    setIsCreateBrandModalOpen(false);

    try {
      await api.createBrand(newBrand);
      const [freshBrands, freshUsers] = await Promise.all([api.getBrands(), api.getUsers()]);
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      if (Array.isArray(freshUsers)) setUsers(freshUsers);
      triggerAlert(
        'Brand Berhasil Ditambahkan',
        `Brand "${newBrand.name}" berhasil disimpan ke sistem${newBrand.ownerId ? ` dengan akun "${newBrand.ownerName}"` : ' (akun pengguna dapat ditautkan nanti)'}.`,
        'success'
      );
    } catch (err) {
      console.error('Gagal menyimpan brand ke SQLite:', err);
      triggerAlert(
        'Gagal Menyimpan Brand',
        'Terjadi kesalahan sistem saat menyimpan data brand.',
        'error'
      );
    }
  };

  const handleUpdateBrand = async () => {
    if (!brandForm.id || !brandForm.name.trim()) return;
    const owner = users.find(u => u.id === brandForm.ownerId);
    const resolvedBusinessType = brandForm.businessType || 'B2B';

    const updatedData: Partial<BrandItem> = {
      name: brandForm.name.trim(),
      logo: brandForm.logo.trim() || null,
      ownerId: owner?.id || '',
      ownerName: owner?.name || 'Belum Ditentukan',
      ownerEmail: owner?.email,
      ownerRole: owner?.role,
      description: brandForm.description.trim(),
      businessType: resolvedBusinessType,
      status: brandForm.status
    };

    registerB2BBrand(updatedData.name || '', resolvedBusinessType === 'B2B');
    setBrands(prev => prev.map(b => b.id === brandForm.id ? { ...b, ...updatedData } : b));
    setIsEditBrandModalOpen(false);

    try {
      await api.updateBrand(brandForm.id, updatedData);
      const [freshBrands, freshUsers, freshProducts, freshBatches, freshStats] = await Promise.all([
        api.getBrands().catch(() => null),
        api.getUsers().catch(() => null),
        api.getProducts().catch(() => null),
        api.getBatches().catch(() => null),
        api.getDashboardStats().catch(() => null),
      ]);
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      if (Array.isArray(freshUsers)) setUsers(freshUsers);
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      if (Array.isArray(freshBatches)) setBatches(freshBatches);
      if (freshStats) setDashboardStats(freshStats);
      fetchScanData();
      triggerAlert(
        'Brand Berhasil Diperbarui',
        `Data brand "${brandForm.name.trim()}" berhasil diperbarui.`,
        'success'
      );
    } catch (err) {
      console.error('Gagal update brand ke SQLite:', err);
      triggerAlert(
        'Gagal Memperbarui Brand',
        'Terjadi kesalahan saat memperbarui data brand.',
        'error'
      );
    }
  };

  const handleOpenDeleteBrand = (brand: BrandItem) => {
    setBrandToDelete(brand);
    setIsDeleteBrandModalOpen(true);
  };

  const handleConfirmDeleteBrand = async () => {
    if (!brandToDelete) return;
    const brandId = brandToDelete.id;
    const brandName = brandToDelete.name;
    const lowerBrandName = brandName.trim().toLowerCase();
    const prevBrands = brands;
    const prevProducts = products;
    const prevBatches = batches;
    setBrands(prev => prev.filter(b => b.id !== brandId));
    setProducts(prev => prev.filter(p => p.brandId !== brandId && (p.brandName || '').trim().toLowerCase() !== lowerBrandName));
    setBatches(prev => prev.filter(bt => (bt.brand || '').trim().toLowerCase() !== lowerBrandName));
    setIsDeleteBrandModalOpen(false);
    setBrandToDelete(null);

    try {
      await api.deleteBrand(brandId);
      const [freshBrands, freshProducts, freshBatches, freshStats] = await Promise.all([
        api.getBrands().catch(() => null),
        api.getProducts().catch(() => null),
        api.getBatches().catch(() => null),
        api.getDashboardStats().catch(() => null),
      ]);
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      if (Array.isArray(freshBatches)) setBatches(freshBatches);
      if (freshStats) setDashboardStats(freshStats);
      fetchScanData();
      refreshTrashCount();
      triggerAlert(
        'Dipindahkan ke Tempat Sampah',
        `Brand "${brandName}" dipindahkan ke Tempat Sampah (tersimpan 30 hari).`,
        'success'
      );
    } catch (err: any) {
      setBrands(prevBrands);
      setProducts(prevProducts);
      setBatches(prevBatches);
      console.error('Gagal hapus brand di SQLite:', err);
      triggerAlert(
        'Gagal Menghapus Brand',
        err?.message || 'Terjadi kesalahan saat menghapus brand.',
        'error'
      );
    }
  };

  const handleToggleBrandStatus = async (brand: BrandItem) => {
    const prevStatus = brand.status;
    const nextStatus = brand.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    setBrands(prev => prev.map(b => b.id === brand.id ? { ...b, status: nextStatus } : b));
    try {
      await api.updateBrand(brand.id, { status: nextStatus });
      triggerAlert(
        'Status Brand Diperbarui',
        `Brand "${brand.name}" berhasil diubah menjadi: ${nextStatus}`,
        nextStatus === 'Aktif' ? 'success' : 'warning'
      );
    } catch (err) {
      setBrands(prev => prev.map(b => b.id === brand.id ? { ...b, status: prevStatus } : b));
      console.error('Gagal ubah status brand:', err);
      triggerAlert(
        'Gagal Mengubah Status',
        'Terjadi kesalahan saat memperbarui status brand.',
        'error'
      );
    }
  };

  const handleToggleUserStatus = async (user: UserItem) => {
    if (!isAdminRole && normalizeRole(user.role) === 'Super Admin') {
      triggerAlert('Akses Ditolak', 'Hanya Super Admin yang dapat mengubah status akun Super Admin.', 'warning');
      return;
    }
    const prevStatus = user.status || 'Aktif';
    const nextStatus = prevStatus === 'Aktif' ? 'Nonaktif' : 'Aktif';
    if (currentUser && user.id === currentUser.id && nextStatus === 'Nonaktif') {
      triggerAlert(
        'Aksi Ditolak',
        'Akun aktif yang sedang Anda gunakan tidak dapat dinonaktifkan sendiri.',
        'warning'
      );
      return;
    }
    setUsers(prev => prev.map(u => u.id === user.id ? { ...u, status: nextStatus } : u));
    try {
      await api.updateUser(user.id, { status: nextStatus });
      triggerAlert(
        'Status Akun Diperbarui',
        `Akun pengguna "${user.name}" berhasil diubah menjadi: ${nextStatus}`,
        nextStatus === 'Aktif' ? 'success' : 'warning'
      );
    } catch (err: any) {
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, status: prevStatus } : u));
      console.error('Gagal ubah status akun pengguna:', err);
      triggerAlert(
        'Gagal Mengubah Status',
        err?.message || 'Terjadi kesalahan saat memperbarui status akun pengguna.',
        'error'
      );
    }
  };

  const handleToggleBatchStatus = async (batch: any) => {
    const prevStatus = batch.status || 'Aktif';
    const isCurrentlySuspended = prevStatus === 'Disuspend';
    const nextStatus = isCurrentlySuspended ? 'Aktif' : 'Disuspend';

    // Update state batches & activeBatch secara optimistik
    setBatches(prev => prev.map(b => b.id === batch.id ? { ...b, status: nextStatus } : b));
    setActiveBatch((prev: any) => prev && prev.id === batch.id ? { ...prev, status: nextStatus } : prev);

    const newLog = {
      id: Date.now(),
      batchId: batch.batchId,
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      user: currentUser?.name || currentRole,
      reason: isCurrentlySuspended 
        ? 'Pemulihan status langsung melalui badge status' 
        : 'Suspensi langsung melalui badge status',
      changes: [
        { field: 'Status Batch', old: prevStatus, new: nextStatus }
      ]
    };

    try {
      await api.updateBatch(batch.id, { status: nextStatus });
      setAuditLogs(prev => [newLog, ...prev]);
      api.createAuditLog(newLog).catch(e => console.error('Gagal catat audit log status batch:', e));
      triggerAlert(
        nextStatus === 'Disuspend' ? 'Batch Disuspend' : 'Batch Dipulihkan',
        `Status batch "${batch.batchId}" berhasil diubah menjadi: ${nextStatus}.`,
        nextStatus === 'Disuspend' ? 'warning' : 'success'
      );
    } catch (err: any) {
      // Rollback state jika server menolak
      setBatches(prev => prev.map(b => b.id === batch.id ? { ...b, status: prevStatus } : b));
      setActiveBatch((prev: any) => prev && prev.id === batch.id ? { ...prev, status: prevStatus } : prev);
      console.error('Gagal memperbarui status batch di SQLite:', err);
      triggerAlert(
        'Gagal Mengubah Status',
        err?.message || 'Terjadi kesalahan saat memperbarui status batch.',
        'error'
      );
    }
  };

  const handleOpenDetailBrand = (brand: BrandItem) => {
    setBrandToView(brand);
    setIsBrandProductsExpanded(false);
    setIsDetailBrandModalOpen(true);
  };

  const handleQuickCreateUser = async () => {
    if (!userForm.name.trim()) {
      triggerAlert('Validasi Formulir', 'Nama lengkap pengguna wajib diisi.', 'warning');
      return;
    }
    const usernameCheck = validateUsernameFormat(userForm.username.trim() || slugifyUsername(userForm.name));
    if (!usernameCheck.valid) {
      triggerAlert('Format Username Tidak Valid', usernameCheck.error || 'Format username tidak memenuhi standar.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'checking') {
      triggerAlert('Mohon Tunggu', 'Sedang memeriksa ketersediaan username di server.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'taken') {
      triggerAlert('Username Sudah Dipakai', userFormUsernameStatus.message || 'Gunakan username lain yang masih tersedia.', 'warning');
      return;
    }
    if (!userForm.email.trim()) {
      triggerAlert('Validasi Formulir', 'Alamat email pengguna wajib diisi.', 'warning');
      return;
    }
    if (!isValidEmail(userForm.email)) {
      triggerAlert('Format Email Tidak Valid', 'Silakan masukkan format alamat email yang valid (contoh: nama@perusahaan.com).', 'warning');
      return;
    }
    const newUser: UserItem = {
      id: `u${Date.now()}`,
      name: userForm.name.trim(),
      username: usernameCheck.normalized,
      email: userForm.email.trim(),
      phone: userForm.phone.trim() || undefined,
      role: userForm.role || 'Admin Brand',
      avatar: userForm.avatar.trim() || null
    };

    const prevOwnerId = brandForm.ownerId;
    setUsers(prev => [newUser, ...prev]);
    setBrandForm(prev => ({ ...prev, ownerId: newUser.id }));
    setIsAddUserModalOpen(false);
    setUserForm(defaultUserForm);

    try {
      await api.createUser(newUser);
      const freshUsers = await api.getUsers();
      if (Array.isArray(freshUsers)) {
        setUsers(freshUsers);
        setBrandForm(prev => ({ ...prev, ownerId: newUser.id }));
      }
      triggerAlert(
        'Pengguna Berhasil Ditambahkan',
        `Akun baru "${newUser.name}" (${newUser.role}) berhasil dibuat.`,
        'success'
      );
    } catch (err: any) {
      setUsers(prev => prev.filter(u => u.id !== newUser.id));
      setBrandForm(prev => ({ ...prev, ownerId: prevOwnerId }));
      console.error('Gagal membuat user baru di SQLite:', err);
      triggerAlert(
        'Gagal Menyimpan Akun',
        err?.message || 'Terjadi kesalahan sistem saat menambahkan akun pengguna.',
        'error'
      );
    }
  };

  const handleOpenCreateUser = () => {
    setUserForm({
      id: '',
      name: '',
      username: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      role: 'Admin Brand',
      status: 'Aktif',
      avatar: '',
      brandIds: []
    });
    setIsResetPasswordMode(false);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setIsCreateUserModalOpen(true);
  };

  const handleOpenEditUser = (user: UserItem, resetPasswordDirectly = false) => {
    if (!isAdminRole && normalizeRole(user.role) === 'Super Admin') {
      triggerAlert('Akses Ditolak', 'Hanya Super Admin yang dapat menyunting akun Super Admin.', 'warning');
      return;
    }
    const ownedBrandIds = brands.filter(b => b.ownerId === user.id).map(b => b.id);
    setUserForm({
      id: user.id,
      name: user.name,
      username: user.username || slugifyUsername(user.name),
      email: user.email,
      phone: user.phone || '',
      password: '',
      confirmPassword: '',
      role: user.role,
      status: user.status || 'Aktif',
      avatar: user.avatar || '',
      brandIds: ownedBrandIds
    });
    setIsResetPasswordMode(resetPasswordDirectly);
    setShowPassword(resetPasswordDirectly);
    setShowConfirmPassword(resetPasswordDirectly);
    if (resetPasswordDirectly) {
      const uppercase = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
      const lowercase = 'abcdefghijkmnpqrstuvwxyz';
      const numbers = '23456789';
      const symbols = '!@#$%&*';
      const all = uppercase + lowercase + numbers + symbols;
      let res = '';
      res += uppercase.charAt(Math.floor(Math.random() * uppercase.length));
      res += lowercase.charAt(Math.floor(Math.random() * lowercase.length));
      res += numbers.charAt(Math.floor(Math.random() * numbers.length));
      res += symbols.charAt(Math.floor(Math.random() * symbols.length));
      for (let i = 0; i < 8; i++) {
        res += all.charAt(Math.floor(Math.random() * all.length));
      }
      const shuffled = res.split('').sort(() => 0.5 - Math.random()).join('');
      setUserForm(prev => ({
        ...prev,
        password: shuffled,
        confirmPassword: shuffled
      }));
    }
    setIsEditUserModalOpen(true);
  };

  const handleOpenDetailUser = (user: UserItem) => {
    setUserToView(user);
    setIsUserBrandsExpanded(false);
    setIsUserProductsExpanded(false);
    setIsDetailUserModalOpen(true);
  };

  const handleOpenDeleteUser = (user: UserItem) => {
    if (!isAdminRole && normalizeRole(user.role) === 'Super Admin') {
      triggerAlert('Akses Ditolak', 'Hanya Super Admin yang dapat menghapus akun Super Admin.', 'warning');
      return;
    }
    if (currentUser && user.id === currentUser.id) {
      triggerAlert(
        'Aksi Ditolak',
        'Akun aktif yang sedang Anda gunakan tidak dapat dihapus.',
        'warning'
      );
      return;
    }
    setUserToDelete(user);
    setIsDeleteUserModalOpen(true);
  };

  const handleCreateUser = async () => {
    if (!userForm.name.trim()) {
      triggerAlert('Validasi Formulir', 'Nama lengkap pengguna wajib diisi.', 'warning');
      return;
    }
    const usernameCheck = validateUsernameFormat(userForm.username.trim() || slugifyUsername(userForm.name));
    if (!usernameCheck.valid) {
      triggerAlert('Format Username Tidak Valid', usernameCheck.error || 'Format username tidak memenuhi standar.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'checking') {
      triggerAlert('Mohon Tunggu', 'Sedang memeriksa ketersediaan username di server.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'taken') {
      triggerAlert('Username Sudah Dipakai', userFormUsernameStatus.message || 'Gunakan username lain yang masih tersedia.', 'warning');
      return;
    }
    if (!userForm.email.trim()) {
      triggerAlert('Validasi Formulir', 'Alamat email pengguna wajib diisi.', 'warning');
      return;
    }
    if (!isValidEmail(userForm.email)) {
      triggerAlert('Format Email Tidak Valid', 'Silakan masukkan format alamat email yang valid (contoh: nama@perusahaan.com).', 'warning');
      return;
    }
    if (userForm.password && userForm.confirmPassword && userForm.password !== userForm.confirmPassword) {
      triggerAlert('Validasi Formulir', 'Konfirmasi kata sandi tidak cocok!', 'warning');
      return;
    }
    const cleanUsername = usernameCheck.normalized;
    const newUserId = `u${Date.now()}`;
    const newUser: UserItem = {
      id: newUserId,
      name: userForm.name.trim(),
      username: cleanUsername,
      email: userForm.email.trim(),
      phone: userForm.phone.trim() || undefined,
      role: userForm.role || 'Admin Brand',
      status: (userForm.status as 'Aktif' | 'Nonaktif') || 'Aktif',
      avatar: userForm.avatar.trim() || null,
      createdAt: new Date().toISOString()
    };

    const prevUsers = users;
    const prevBrands = brands;
    const prevOwnerId = brandForm.ownerId;
    setUsers(prev => [newUser, ...prev]);

    // Update brands owned by this newly created user
    const selectedBrandIds = userForm.brandIds || [];
    if (selectedBrandIds.length > 0) {
      setBrands(prev => prev.map(b => selectedBrandIds.includes(b.id) ? {
        ...b,
        ownerId: newUserId,
        ownerName: newUser.name,
        ownerEmail: newUser.email,
        ownerRole: newUser.role
      } : b));
    }

    setBrandForm(prev => ({ ...prev, ownerId: newUserId }));
    setIsCreateUserModalOpen(false);

    try {
      await api.createUser(newUser);
      if (selectedBrandIds.length > 0) {
        for (const bId of selectedBrandIds) {
          await api.updateBrand(bId, {
            ownerId: newUserId,
            ownerName: newUser.name,
            ownerEmail: newUser.email,
            ownerRole: newUser.role
          });
        }
      }
      const [freshUsers, freshBrands] = await Promise.all([api.getUsers(), api.getBrands()]);
      if (Array.isArray(freshUsers)) {
        setUsers(freshUsers);
        setBrandForm(prev => ({ ...prev, ownerId: newUserId }));
      }
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      triggerAlert(
        'Akun Berhasil Dibuat',
        `Akun pengguna "${newUser.name}" (${newUser.role}) berhasil ditambahkan.`,
        'success'
      );
    } catch (err: any) {
      setUsers(prevUsers);
      setBrands(prevBrands);
      setBrandForm(prev => ({ ...prev, ownerId: prevOwnerId }));
      console.error('Gagal membuat user di SQLite:', err);
      triggerAlert(
        'Gagal Menyimpan Akun',
        err?.message || 'Terjadi kesalahan sistem saat membuat akun pengguna.',
        'error'
      );
    }
  };

  const handleUpdateUser = async () => {
    if (!userForm.id) return;
    if (!userForm.name.trim()) {
      triggerAlert('Validasi Formulir', 'Nama lengkap pengguna wajib diisi.', 'warning');
      return;
    }
    const usernameCheck = validateUsernameFormat(userForm.username.trim() || slugifyUsername(userForm.name));
    if (!usernameCheck.valid) {
      triggerAlert('Format Username Tidak Valid', usernameCheck.error || 'Format username tidak memenuhi standar.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'checking') {
      triggerAlert('Mohon Tunggu', 'Sedang memeriksa ketersediaan username di server.', 'warning');
      return;
    }
    if (userFormUsernameStatus?.status === 'taken') {
      triggerAlert('Username Sudah Dipakai', userFormUsernameStatus.message || 'Gunakan username lain yang masih tersedia.', 'warning');
      return;
    }
    if (!userForm.email.trim()) {
      triggerAlert('Validasi Formulir', 'Alamat email pengguna wajib diisi.', 'warning');
      return;
    }
    if (!isValidEmail(userForm.email)) {
      triggerAlert('Format Email Tidak Valid', 'Silakan masukkan format alamat email yang valid (contoh: nama@perusahaan.com).', 'warning');
      return;
    }
    if (isResetPasswordMode) {
      if (!userForm.password.trim()) {
        triggerAlert('Validasi Kata Sandi', 'Kata sandi baru tidak boleh kosong!', 'warning');
        return;
      }
      if (userForm.password !== userForm.confirmPassword) {
        triggerAlert('Validasi Kata Sandi', 'Konfirmasi kata sandi baru tidak cocok!', 'warning');
        return;
      }
    }
    if (currentUser && userForm.id === currentUser.id && userForm.status === 'Nonaktif') {
      triggerAlert(
        'Aksi Ditolak',
        'Akun aktif yang sedang Anda gunakan tidak dapat dinonaktifkan sendiri.',
        'warning'
      );
      return;
    }
    const cleanUsername = usernameCheck.normalized;
    const updatedUser: UserItem & { password?: string } = {
      id: userForm.id,
      name: userForm.name.trim(),
      username: cleanUsername,
      email: userForm.email.trim(),
      phone: userForm.phone.trim(),
      role: userForm.role || 'Admin Brand',
      status: (userForm.status as 'Aktif' | 'Nonaktif') || 'Aktif',
      avatar: userForm.avatar.trim() || null,
      ...(isResetPasswordMode && userForm.password.trim() ? { password: userForm.password.trim() } : {})
    };

    const targetUserId = userForm.id;

    // Synchronize brand owner details if user information changed
    const updatedBrands = brands.map(b => {
      if (b.ownerId === targetUserId) {
        return {
          ...b,
          ownerName: updatedUser.name,
          ownerEmail: updatedUser.email,
          ownerRole: updatedUser.role
        };
      }
      return b;
    });

    const prevUsers = users;
    const prevBrands = brands;
    setUsers(prev => prev.map(u => u.id === userForm.id ? { ...u, ...updatedUser } : u));
    setBrands(updatedBrands);

    setIsEditUserModalOpen(false);
    setIsResetPasswordMode(false);

    try {
      await api.updateUser(userForm.id, updatedUser);

      // Persist changed brands in SQLite
      for (const b of updatedBrands) {
        const prevB = prevBrands.find(ob => ob.id === b.id);
        if (prevB && (prevB.ownerId !== b.ownerId || prevB.ownerName !== b.ownerName)) {
          await api.updateBrand(b.id, {
            ownerId: b.ownerId,
            ownerName: b.ownerName,
            ownerEmail: b.ownerEmail,
            ownerRole: b.ownerRole
          });
        }
      }

      const [freshUsers, freshBrands] = await Promise.all([api.getUsers(), api.getBrands()]);
      if (Array.isArray(freshUsers)) setUsers(freshUsers);
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      triggerAlert(
        'Akun Berhasil Diperbarui',
        `Perubahan data pengguna "${updatedUser.name}" berhasil disimpan.`,
        'success'
      );
    } catch (err: any) {
      setUsers(prevUsers);
      setBrands(prevBrands);
      console.error('Gagal update user di SQLite:', err);
      triggerAlert(
        'Gagal Memperbarui Akun',
        err?.message || 'Terjadi kesalahan saat menyimpan pembaruan akun pengguna.',
        'error'
      );
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!userToDelete) return;
    if (currentUser && userToDelete.id === currentUser.id) {
      triggerAlert('Aksi Ditolak', 'Akun aktif yang sedang Anda gunakan tidak dapat dihapus.', 'warning');
      setIsDeleteUserModalOpen(false);
      setUserToDelete(null);
      return;
    }
    const userId = userToDelete.id;
    const userName = userToDelete.name;
    setIsDeleteUserModalOpen(false);
    setUserToDelete(null);

    try {
      await api.deleteUser(userId);
      setUsers(prev => prev.filter(u => u.id !== userId));
      const [freshUsers, freshBrands] = await Promise.all([api.getUsers(), api.getBrands()]);
      if (Array.isArray(freshUsers)) setUsers(freshUsers);
      if (Array.isArray(freshBrands)) setBrands(freshBrands);
      refreshTrashCount();
      triggerAlert(
        'Dipindahkan ke Tempat Sampah',
        `Pengguna "${userName}" dipindahkan ke Tempat Sampah (tersimpan 30 hari).`,
        'success'
      );
    } catch (err: any) {
      console.error('Gagal hapus user di SQLite:', err);
      triggerAlert(
        'Gagal Menghapus Akun',
        err?.message || 'Terjadi kesalahan sistem saat menghapus akun pengguna.',
        'error'
      );
    }
  };

  const openUserDropdownMenu = (target: HTMLElement, userId: string, isHover = false) => {
    if (isHover && !isFinePointerDevice()) return;
    cancelCloseActionDropdowns();
    setOpenDropdownId(null);
    setOpenBrandDropdownId(null);
    setOpenSkuDropdownId(null);

    const rect = target.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedDropdownHeight = 195;

    if (spaceBelow < estimatedDropdownHeight) {
      setUserDropdownDirection('up');
      setUserDropdownPos({ top: rect.top - 4, left: rect.right });
    } else {
      setUserDropdownDirection('down');
      setUserDropdownPos({ top: rect.bottom + 4, left: rect.right });
    }

    if (isHover) {
      actionDropdownHoverTimestampRef.current = Date.now();
    }
    setOpenUserDropdownId(userId);
  };

  const toggleUserDropdownMenu = (e: React.MouseEvent<HTMLButtonElement>, userId: string) => {
    e.stopPropagation();
    cancelCloseActionDropdowns();
    if (openUserDropdownId === userId) {
      if (Date.now() - actionDropdownHoverTimestampRef.current < 350) return;
      setOpenUserDropdownId(null);
      return;
    }
    openUserDropdownMenu(e.currentTarget, userId, false);
  };

  const activeDropdownUser = users.find(u => u.id === openUserDropdownId);

  const handleUserAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimizedWebP = await compressAndConvertToWebP(file, {
        maxWidth: 600,
        maxHeight: 600,
        quality: 0.82
      });
      setUserForm(prev => ({ ...prev, avatar: optimizedWebP }));
    } catch (err) {
      console.error('Gagal optimasi avatar:', err);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUserForm(prev => ({ ...prev, avatar: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const optimizedWebP = await compressAndConvertToWebP(file, {
        maxWidth: 800,
        maxHeight: 800,
        quality: 0.85
      });
      setBrandForm(prev => ({ ...prev, logo: optimizedWebP }));
    } catch (err) {
      console.error('Gagal optimasi logo:', err);
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setBrandForm(prev => ({ ...prev, logo: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  // ==========================================
  // HANDLERS KHUSUS SKU / PRODUK (CRUD & RELATIONAL)
  // ==========================================
  const openSkuDropdownMenu = (target: HTMLElement, productId: string, isHover = false) => {
    if (isHover && !isFinePointerDevice()) return;
    cancelCloseActionDropdowns();
    setOpenDropdownId(null);
    setOpenBrandDropdownId(null);
    setOpenUserDropdownId(null);

    const rect = target.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedDropdownHeight = 165;

    if (spaceBelow < estimatedDropdownHeight) {
      setSkuDropdownDirection('up');
      setSkuDropdownPos({ top: rect.top - 4, left: rect.right });
    } else {
      setSkuDropdownDirection('down');
      setSkuDropdownPos({ top: rect.bottom + 4, left: rect.right });
    }

    if (isHover) {
      actionDropdownHoverTimestampRef.current = Date.now();
    }
    setOpenSkuDropdownId(productId);
  };

  const toggleSkuDropdownMenu = (e: React.MouseEvent<HTMLButtonElement>, productId: string) => {
    e.stopPropagation();
    cancelCloseActionDropdowns();
    if (openSkuDropdownId === productId) {
      if (Date.now() - actionDropdownHoverTimestampRef.current < 350) return;
      setOpenSkuDropdownId(null);
      return;
    }
    openSkuDropdownMenu(e.currentTarget, productId, false);
  };

  const getSkuBatches = (skuName: string, brandName?: string) => {
    const sNorm = (skuName || '').toLowerCase().trim();
    const bNorm = (brandName || '').toLowerCase().trim();
    return batches.filter(b => {
      const bSku = (b.sku || '').toLowerCase().trim();
      const bBrand = (b.brand || '').toLowerCase().trim();
      const matchBrand = !bNorm || bBrand === bNorm;
      const matchSku = bSku === sNorm || bSku.includes(sNorm) || sNorm.includes(bSku);
      return matchBrand && matchSku;
    });
  };

  const handleOpenCreateSku = () => {
    setIsSkuFormDirty(false);
    setSkuSubView('create');
  };

  const handleSaveNewSkuFromPage = async (productData: {
    brandId: string;
    brandName: string;
    sku: string;
    skuCode: string;
    category: string;
    description?: string;
    image?: string;
  }) => {
    const matchedBrand = brands.find(b => b.id === productData.brandId) || brands.find(b => b.name === productData.brandName) || brands[0];
    const resolvedBrandId = matchedBrand?.id || productData.brandId || '';
    const resolvedBrandName = matchedBrand?.name || productData.brandName?.trim() || '';
    if (!resolvedBrandName) {
      triggerAlert('Brand Wajib Dipilih', 'Silakan pilih atau daftarkan brand terlebih dahulu sebelum membuat SKU.', 'warning');
      return;
    }
    const newSkuItem: ProductItem = {
      id: `p-${Date.now()}`,
      brandId: resolvedBrandId,
      brandName: resolvedBrandName,
      sku: productData.sku.trim(),
      skuCode: productData.skuCode.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      category: productData.category.trim() || 'Umum',
      description: productData.description?.trim() || undefined,
      image: productData.image,
      createdAt: new Date().toISOString()
    };

    setProducts(prev => [newSkuItem, ...prev]);
    setIsSkuFormDirty(false);
    setSkuSubView('list');

    try {
      await api.createProduct(newSkuItem);
      const freshProducts = await api.getProducts();
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      triggerAlert(
        'SKU Berhasil Ditambahkan',
        `Produk "${newSkuItem.sku}" (${newSkuItem.brandName}) berhasil didaftarkan ke katalog master.`,
        'success'
      );
    } catch (err: any) {
      console.error('Gagal membuat SKU di SQLite:', err);
      setProducts(prev => prev.filter(p => p.id !== newSkuItem.id));
      triggerAlert(
        'Gagal Menyimpan SKU',
        err?.message || 'Terjadi kesalahan sistem saat menyimpan data SKU ke database.',
        'error'
      );
    }
  };

  const handleCreateSku = async () => {
    if (!skuForm.sku.trim()) {
      triggerAlert('Nama SKU Wajib Diisi', 'Silakan masukkan nama atau kode SKU produk.', 'warning');
      return;
    }

    const matchedBrand = brands.find(b => b.id === skuForm.brandId) || brands.find(b => b.name === skuForm.brandName) || brands[0];
    const resolvedBrandId = matchedBrand?.id || skuForm.brandId || '';
    const resolvedBrandName = matchedBrand?.name || skuForm.brandName?.trim() || '';
    if (!resolvedBrandName) {
      triggerAlert('Brand Wajib Dipilih', 'Silakan pilih atau daftarkan brand terlebih dahulu sebelum membuat SKU.', 'warning');
      return;
    }
    const newSkuItem: ProductItem = {
      id: `p-${Date.now()}`,
      brandId: resolvedBrandId,
      brandName: resolvedBrandName,
      sku: skuForm.sku.trim(),
      skuCode: skuForm.skuCode.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      category: skuForm.category.trim() || 'Umum',
      description: skuForm.description.trim() || undefined,
      createdAt: new Date().toISOString()
    };

    setProducts(prev => [newSkuItem, ...prev]);
    setIsCreateSkuModalOpen(false);

    try {
      await api.createProduct(newSkuItem);
      const freshProducts = await api.getProducts();
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      triggerAlert(
        'SKU Berhasil Ditambahkan',
        `Produk "${newSkuItem.sku}" (${newSkuItem.brandName}) berhasil didaftarkan ke katalog master.`,
        'success'
      );
    } catch (err: any) {
      console.error('Gagal membuat SKU di SQLite:', err);
      setProducts(prev => prev.filter(p => p.id !== newSkuItem.id));
      triggerAlert(
        'Gagal Menyimpan SKU',
        err?.message || 'Terjadi kesalahan sistem saat menyimpan data SKU ke database.',
        'error'
      );
    }
  };

  const handleOpenEditSku = (prod: ProductItem) => {
    setSkuToEdit(prod);
    setIsSkuFormDirty(false);
    setSkuSubView('edit');
    setOpenSkuDropdownId(null);
    setIsDetailSkuModalOpen(false);
  };

  const handleUpdateSkuFromPage = async (productData: {
    brandId: string;
    brandName: string;
    sku: string;
    skuCode: string;
    category: string;
    description?: string;
    image?: string;
  }) => {
    if (!skuToEdit) return;

    const editingId = skuToEdit.id;
    const updatedData: Partial<ProductItem> = {
      brandId: productData.brandId,
      brandName: productData.brandName,
      sku: productData.sku.trim(),
      skuCode: productData.skuCode.trim(),
      category: productData.category.trim() || 'Umum',
      description: productData.description?.trim(),
      image: productData.image
    };

    const prevProducts = products;
    setProducts(prev => prev.map(p => p.id === editingId ? { ...p, ...updatedData } : p));
    setIsSkuFormDirty(false);
    setSkuSubView('list');
    setSkuToEdit(null);

    try {
      await api.updateProduct(editingId, updatedData);
      const freshProducts = await api.getProducts();
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      triggerAlert(
        'SKU Berhasil Diperbarui',
        `Data produk "${productData.sku.trim()}" telah diperbarui di katalog master.`,
        'success'
      );
    } catch (err: any) {
      setProducts(prevProducts);
      console.error('Gagal memperbarui SKU di SQLite:', err);
      triggerAlert(
        'Gagal Memperbarui SKU',
        err?.message || 'Terjadi kesalahan saat menyimpan perubahan ke database.',
        'error'
      );
    }
  };

  const handleUpdateSku = async () => {
    if (!skuForm.id || !skuForm.sku.trim()) {
      triggerAlert('Nama SKU Wajib Diisi', 'Silakan masukkan nama atau kode SKU produk.', 'warning');
      return;
    }

    const matchedBrand = brands.find(b => b.id === skuForm.brandId) || brands.find(b => b.name === skuForm.brandName) || brands[0];
    const updatedData: Partial<ProductItem> = {
      brandId: matchedBrand?.id || skuForm.brandId,
      brandName: matchedBrand?.name || skuForm.brandName,
      sku: skuForm.sku.trim(),
      skuCode: skuForm.skuCode.trim() || (skuToEdit?.skuCode || `SKU-${skuForm.id.toUpperCase()}`),
      category: skuForm.category.trim() || 'Umum',
      description: skuForm.description.trim()
    };

    const prevProducts = products;
    setProducts(prev => prev.map(p => p.id === skuForm.id ? { ...p, ...updatedData } : p));
    setIsEditSkuModalOpen(false);
    setSkuToEdit(null);

    try {
      await api.updateProduct(skuForm.id, updatedData);
      const [freshProducts, freshBatches, freshStats] = await Promise.all([
        api.getProducts().catch(() => null),
        api.getBatches().catch(() => null),
        api.getDashboardStats().catch(() => null),
      ]);
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      if (Array.isArray(freshBatches)) setBatches(freshBatches);
      if (freshStats) setDashboardStats(freshStats);
      fetchScanData();
      triggerAlert(
        'SKU Berhasil Diperbarui',
        `Data produk "${skuForm.sku.trim()}" telah diperbarui di database.`,
        'success'
      );
    } catch (err: any) {
      setProducts(prevProducts);
      console.error('Gagal memperbarui SKU di SQLite:', err);
      triggerAlert(
        'Gagal Memperbarui SKU',
        err?.message || 'Terjadi kesalahan sistem saat memperbarui data SKU.',
        'error'
      );
    }
  };

  const handleOpenDeleteSku = (prod: ProductItem) => {
    setSkuToDelete(prod);
    setOpenSkuDropdownId(null);
    setIsDeleteSkuModalOpen(true);
  };

  const handleConfirmDeleteSku = async () => {
    if (!skuToDelete) return;
    const skuId = skuToDelete.id;
    const skuName = skuToDelete.sku;
    const prevProducts = products;

    setProducts(prev => prev.filter(p => p.id !== skuId));
    setIsDeleteSkuModalOpen(false);
    setSkuToDelete(null);

    try {
      await api.deleteProduct(skuId);
      const [freshProducts, freshStats] = await Promise.all([
        api.getProducts().catch(() => null),
        api.getDashboardStats().catch(() => null),
      ]);
      if (Array.isArray(freshProducts)) setProducts(freshProducts);
      if (freshStats) setDashboardStats(freshStats);
      refreshTrashCount();
      triggerAlert(
        'Dipindahkan ke Tempat Sampah',
        `Produk "${skuName}" dipindahkan ke Tempat Sampah (tersimpan 30 hari).`,
        'success'
      );
    } catch (err: any) {
      setProducts(prevProducts);
      console.error('Gagal menghapus SKU di SQLite:', err);
      triggerAlert(
        'Gagal Menghapus SKU',
        err?.message || 'Terjadi kesalahan saat menghapus data SKU.',
        'error'
      );
    }
  };

  const handleOpenDetailSku = async (prod: ProductItem) => {
    setSkuToView(prod);
    setSkuRelationalData(null);
    setShowAllSkuProdCodes(false);
    setOpenSkuDropdownId(null);
    setIsDetailSkuModalOpen(true);
    setIsSkuRelationalLoading(true);

    try {
      const res = await apiFetch(`/api/products/${encodeURIComponent(prod.id)}/relational`);
      if (res.ok) {
        const data = await res.json();
        setSkuRelationalData(data);
      }
    } catch (err) {
      console.error('Error fetching SKU relational data:', err);
    } finally {
      setIsSkuRelationalLoading(false);
    }
  };

  const getTagTilePinTextClass = (pin?: string, hasSideControl = false) => {
    const len = (pin || '').length;
    if (hasSideControl) {
      if (len >= 10) return 'text-xs';
      if (len >= 9) return 'text-xs sm:text-[13px]';
      return 'text-sm sm:text-[15px]';
    }
    if (len >= 11) return 'text-xs sm:text-[13px]';
    if (len >= 9) return 'text-[13px] sm:text-sm';
    return 'text-[15px] sm:text-base';
  };

  const getTagTileIdTextClass = (tagNumber?: string) =>
    (tagNumber || '').length >= 12 ? 'text-[10.5px] sm:text-[11px]' : 'text-[11px] sm:text-xs';

  const renderDetailTabSearchBar = ({
    value,
    onChange,
    onClear,
    placeholder,
    showReset,
    onReset,
  }: {
    value: string;
    onChange: (next: string) => void;
    onClear: () => void;
    placeholder: string;
    showReset?: boolean;
    onReset?: () => void;
  }) => {
    const canReset = showReset ?? Boolean(value);
    const handleReset = onReset ?? onClear;
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 flex-shrink-0">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
          <input
            type="text"
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full pl-10 pr-9 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-600 rounded-full text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#c28e62]/20 focus:border-[#c28e62] dark:focus:border-[#c28e62] transition-all"
          />
          {value && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
        {canReset && (
          <button
            type="button"
            onClick={handleReset}
            className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer whitespace-nowrap self-center"
          >
            Reset Filter
          </button>
        )}
      </div>
    );
  };

  type AuditTone = 'delete' | 'release' | 'allocate' | 'restore' | 'suspend' | 'activate' | 'url' | 'update';

  const getAuditLogPresentation = (log: any): {
    tone: AuditTone;
    badgeLabel: string;
    badgeClass: string;
    headline: string;
    note: string | null;
  } => {
    const rawReason = String(log?.reason || '').trim();
    const changes = Array.isArray(log?.changes) ? log.changes : [];
    const lowerReason = rawReason.toLowerCase();
    const firstField = String(changes[0]?.field || '').toLowerCase();
    const firstNew = String(changes[0]?.new ?? changes[0]?.newValue ?? '').toLowerCase();
    const firstOld = String(changes[0]?.old ?? changes[0]?.oldValue ?? '').toLowerCase();

    const badgeStyles: Record<AuditTone, string> = {
      delete: 'bg-rose-500/10 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400',
      release: 'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400',
      allocate: 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      restore: 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      suspend: 'bg-amber-500/10 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400',
      activate: 'bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
      url: 'bg-sky-500/10 dark:bg-sky-500/15 text-sky-700 dark:text-sky-400',
      update: 'bg-slate-200/70 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300',
    };

    const splitActionAndReason = (text: string): { prefix: string; note: string | null } => {
      const colonIdx = text.indexOf(':');
      if (colonIdx === -1) return { prefix: text, note: null };
      const prefix = text.slice(0, colonIdx).trim();
      const note = text.slice(colonIdx + 1).trim();
      return { prefix: prefix || text, note: note || null };
    };

    if (lowerReason.includes('tempat sampah') && lowerReason.includes('pemulihan')) {
      const m = rawReason.match(/Pemulihan\s+(\d+\s+PIN)/i);
      return {
        tone: 'restore',
        badgeLabel: 'Pulihkan PIN',
        badgeClass: badgeStyles.restore,
        headline: m ? `${m[1]} dikembalikan ke daftar aktif` : rawReason,
        note: null,
      };
    }

    if (lowerReason.includes('hapus') && (lowerReason.includes('pin') || firstField.includes('pin dihapus'))) {
      const { prefix, note } = splitActionAndReason(rawReason);
      const countMatch = prefix.match(/(\d+\s+PIN)/i);
      const qtyLabel = countMatch ? countMatch[1] : 'PIN';
      const isReleasedFromProject = prefix.toLowerCase().includes('lepas');
      return {
        tone: 'delete',
        badgeLabel: 'Hapus PIN',
        badgeClass: badgeStyles.delete,
        headline: isReleasedFromProject
          ? `${qtyLabel} proyek dilepas & masuk Tempat Sampah`
          : `${qtyLabel} dipindahkan ke Tempat Sampah`,
        note,
      };
    }

    if (lowerReason.includes('lepas alokasi')) {
      const { prefix, note } = splitActionAndReason(rawReason);
      const countMatch = prefix.match(/(\d+\s+PIN)/i);
      return {
        tone: 'release',
        badgeLabel: 'Lepas PIN',
        badgeClass: badgeStyles.release,
        headline: countMatch ? `${countMatch[1]} dikembalikan ke status Tersedia` : prefix,
        note,
      };
    }

    if (lowerReason.startsWith('membatalkan alokasi proyek')) {
      const { note: projName } = splitActionAndReason(rawReason);
      return {
        tone: 'release',
        badgeLabel: 'Lepas Proyek',
        badgeClass: badgeStyles.release,
        headline: projName ? `Seluruh tag proyek ${projName} dilepas ke Tersedia` : rawReason,
        note: null,
      };
    }

    if (lowerReason.startsWith('alokasi ')) {
      const match = rawReason.match(/^Alokasi\s+(.+?)\s+untuk\s+proyek:\s*(.+)$/i);
      return {
        tone: 'allocate',
        badgeLabel: 'Alokasi Proyek',
        badgeClass: badgeStyles.allocate,
        headline: match ? `${match[1]} dialokasikan ke proyek ${match[2]}` : rawReason,
        note: null,
      };
    }

    if ((firstField.includes('status batch') && firstNew === 'disuspend') || lowerReason.includes('suspensi')) {
      return {
        tone: 'suspend',
        badgeLabel: 'Disuspend',
        badgeClass: badgeStyles.suspend,
        headline: 'Batch dinonaktifkan sementara',
        note: rawReason || null,
      };
    }

    if ((firstField.includes('status batch') && (firstOld === 'disuspend' || firstNew === 'aktif'))) {
      return {
        tone: 'activate',
        badgeLabel: 'Diaktifkan',
        badgeClass: badgeStyles.activate,
        headline: 'Batch diaktifkan kembali',
        note: rawReason || null,
      };
    }

    if (lowerReason.includes('url pengalihan') || firstField.includes('url pengalihan')) {
      return {
        tone: 'url',
        badgeLabel: 'Pengaturan QR',
        badgeClass: badgeStyles.url,
        headline: 'Tautan tujuan & tipe QR diperbarui',
        note: null,
      };
    }

    const isProjectEdit = changes.some((c: any) =>
      ['nama proyek', 'spesifikasi material', 'kode + type', 'masa garansi', 'pembaruan data proyek'].includes(
        String(c?.field || '').toLowerCase()
      )
    );
    if (isProjectEdit) {
      return {
        tone: 'update',
        badgeLabel: 'Edit Proyek',
        badgeClass: badgeStyles.update,
        headline: 'Data proyek teralokasi diperbarui',
        note: rawReason || null,
      };
    }

    return {
      tone: 'update',
      badgeLabel: 'Pembaruan',
      badgeClass: badgeStyles.update,
      headline: rawReason || 'Perubahan data batch',
      note: null,
    };
  };

  const getAuditChangeNewValueClass = (tone: AuditTone, fieldName: string, oldVal: string, newVal: string): string => {
    const f = fieldName.toLowerCase();
    const nv = newVal.toLowerCase();

    if (f.includes('total tag batch')) {
      const oldNum = Number(oldVal.replace(/[^\d]/g, ''));
      const newNum = Number(newVal.replace(/[^\d]/g, ''));
      if (!Number.isNaN(oldNum) && !Number.isNaN(newNum) && newNum < oldNum) {
        return 'text-slate-700 dark:text-zinc-200';
      }
    }

    if (nv.includes('tempat sampah') || tone === 'delete') {
      if (f.startsWith('proyek ') && !nv.startsWith('0 tag')) {
        return 'text-slate-700 dark:text-zinc-200';
      }
      return 'text-rose-600 dark:text-rose-400';
    }

    if (tone === 'release' || tone === 'suspend' || nv === 'disuspend' || nv.includes('tersedia kembali')) {
      return 'text-amber-600 dark:text-amber-400';
    }

    if (tone === 'allocate' || tone === 'restore' || tone === 'activate' || nv.includes('aktif')) {
      return 'text-emerald-600 dark:text-emerald-400';
    }

    return 'text-sky-600 dark:text-sky-400';
  };

  const clearTagSelections = () => {
    setSelectedTagsToAllocate([]);
    setSelectedTagKind(null);
    setSelectedTagMetaMap({});
  };

  const toggleTagSelection = (tag: any) => {
    if (!tag || !tag.id) return;
    const isAvailable = tag.status === 'Tersedia' && !tag.project;
    const isB2BAllocated = isB2BBatch(activeBatch) && tag.status === 'Telah Digunakan' && Boolean(tag.project);

    const canSelectAvailable = (isB2BBatch(activeBatch) && canAllocateBatch && activeBatch?.status !== 'Disuspend') || canDeleteBatch;
    const canSelectAllocated = isB2BAllocated && (canAllocateBatch || canDeleteBatch);

    if (isAvailable && !canSelectAvailable) return;
    if (isB2BAllocated && !canSelectAllocated) return;
    if (!isAvailable && !isB2BAllocated) return;

    const kind: 'available' | 'allocated' = isAvailable ? 'available' : 'allocated';
    if (selectedTagKind && selectedTagKind !== kind && selectedTagsToAllocate.length > 0) {
      return;
    }

    setSelectedTagsToAllocate((prev) => {
      const exists = prev.includes(tag.id);
      const next = exists ? prev.filter((id) => id !== tag.id) : [...prev, tag.id];
      if (next.length === 0) {
        setSelectedTagKind(null);
      } else if (!selectedTagKind) {
        setSelectedTagKind(kind);
      }
      return next;
    });

    setSelectedTagMetaMap((prev) => {
      const next = { ...prev };
      if (next[tag.id]) {
        delete next[tag.id];
      } else {
        next[tag.id] = {
          id: tag.id,
          pin: tag.pin,
          tagNumber: tag.tagNumber,
          status: tag.status,
          project: tag.project ?? null,
        };
      }
      return next;
    });
  };

  const renderTagSelectionBanner = (context: 'tags' | 'projects') => {
    const isB2B = isB2BBatch(activeBatch);
    const hasAvailableAction = (isB2B && canAllocateBatch && activeBatch?.status !== 'Disuspend') || canDeleteBatch;
    const availableCount = Math.max(0, (tagsTotalCount || activeBatch?.qty || 0) - tagsUsedCount);

    if (selectedTagsToAllocate.length > 0 && selectedTagKind === 'allocated') {
      const selectedProjNames = Array.from(
        new Set(
          selectedTagsToAllocate
            .map((id) => selectedTagMetaMap[id]?.project)
            .filter((p): p is string => Boolean(p))
        )
      );
      return (
        <div
          className={`bg-slate-100/90 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0 text-xs animate-in fade-in ${
            context === 'tags' ? 'mb-3' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-zinc-200">
            <span className="font-bold text-slate-800 dark:text-zinc-100">
              {selectedTagsToAllocate.length} PIN Teralokasi dipilih
            </span>
            {selectedProjNames.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 font-semibold text-[11px] text-slate-700 dark:text-zinc-300">
                {selectedProjNames.join(', ')}
              </span>
            )}
            {context === 'tags' && (
              <span className="text-slate-500 dark:text-zinc-400">
                · PIN hijau terkunci sementara.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={clearTagSelections}
            className="text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer whitespace-nowrap"
          >
            Batal Pilih ({selectedTagsToAllocate.length})
          </button>
        </div>
      );
    }

    if (selectedTagsToAllocate.length > 0 && selectedTagKind === 'available') {
      return (
        <div
          className={`bg-[#fcf7f3] dark:bg-zinc-800/70 border border-[#c28e62]/40 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 flex-shrink-0 text-xs animate-in fade-in ${
            context === 'tags' ? 'mb-3' : ''
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-zinc-200">
            <span className="font-bold text-[#b07d53] dark:text-[#d4a379]">
              Sedang memilih {selectedTagsToAllocate.length} PIN Tersedia
            </span>
            {isB2B && (
              <span className="text-slate-500 dark:text-zinc-400">
                · Kosongkan pilihan dulu jika ingin memilih PIN proyek.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={clearTagSelections}
            className="text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer whitespace-nowrap"
          >
            Batal Pilih ({selectedTagsToAllocate.length})
          </button>
        </div>
      );
    }

    if (context === 'tags' && isB2B && hasAvailableAction && availableCount === 0) {
      return (
        <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-xl px-3.5 py-2.5 mb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
            <CheckCircle2 size={16} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
            <span>
              <strong>Semua Tag Telah Teralokasi:</strong> Anda masih dapat memilih PIN abu-abu di bawah untuk melepas atau menghapusnya, atau kelola langsung per proyek.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('projects')}
            className="text-xs font-semibold text-[#c28e62] hover:underline whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Kelola di Tab Proyek →
          </button>
        </div>
      );
    }

    return null;
  };

  const loadBatchDetailData = async (batchId: string, page = 1, search = '', filter = 'all') => {
    setIsTagsLoading(true);
    setTagsLoadError(null);
    try {
      const statusParam = filter === 'available' ? 'Tersedia' : filter === 'used' ? 'Telah Digunakan' : 'all';
      const projectParam = (filter !== 'all' && filter !== 'available' && filter !== 'used') ? filter : 'all';

      const [summaryRes, tagsRes] = await Promise.all([
        api.getBatchSummary(batchId),
        api.getBatchTags(batchId, page, 96, search, statusParam, projectParam)
      ]);

      if (summaryRes) {
        const nextProjects = Array.isArray(summaryRes.projects) ? summaryRes.projects : [];
        const isNamedProjectFilter = filter !== 'all' && filter !== 'available' && filter !== 'used';
        const filterProjectStillExists = !isNamedProjectFilter || nextProjects.some((p: any) => p.name === filter);

        setTagsTotalCount(summaryRes.totalTags);
        setTagsAvailableCount(summaryRes.availableCount);
        setTagsUsedCount(summaryRes.usedCount);
        setBatchProjectsList(nextProjects);
        if (summaryRes.batch) {
          setActiveBatch((prev: any) =>
            prev && prev.id === batchId
              ? {
                  ...prev,
                  ...summaryRes.batch,
                  qty: summaryRes.totalTags ?? summaryRes.batch.qty ?? prev.qty,
                  actualTagCount: summaryRes.totalTags ?? prev.actualTagCount,
                  availableCount: summaryRes.availableCount ?? prev.availableCount,
                  usedCount: summaryRes.usedCount ?? prev.usedCount,
                }
              : prev
          );
        }

        if (!filterProjectStillExists) {
          setTagProjectFilter('all');
          const fallbackTagsRes = await api.getBatchTags(batchId, 1, 96, search, 'all', 'all');
          if (fallbackTagsRes) {
            setCurrentTags(fallbackTagsRes.tags || []);
            setTagsPage(fallbackTagsRes.page || 1);
            setTagsTotalPages(fallbackTagsRes.totalPages || 1);
            return;
          }
        }
      }

      if (tagsRes) {
        setCurrentTags(tagsRes.tags || []);
        setTagsPage(tagsRes.page || 1);
        setTagsTotalPages(tagsRes.totalPages || 1);
      }
    } catch (err: any) {
      console.error('Gagal memuat data batch:', err);
      setTagsLoadError(err?.message || 'Koneksi ke server terputus saat memuat daftar tag.');
    } finally {
      setIsTagsLoading(false);
    }
  };

  const handleTagSearchChange = (val: string) => {
    setHoveredTagInfo(null);
    setTagSearch(val);
    setTagsPage(1);
    if (activeBatch) {
      loadBatchDetailData(activeBatch.id, 1, val, tagProjectFilter);
    }
  };

  const handleTagFilterChange = (filter: string) => {
    setHoveredTagInfo(null);
    setTagProjectFilter(filter);
    setTagsPage(1);
    if (activeBatch) {
      loadBatchDetailData(activeBatch.id, 1, tagSearch, filter);
    }
  };

  const handleTagPageChange = (newPage: number) => {
    if (newPage < 1 || newPage > tagsTotalPages) return;
    setHoveredTagInfo(null);
    setTagsPage(newPage);
    if (activeBatch) {
      loadBatchDetailData(activeBatch.id, newPage, tagSearch, tagProjectFilter);
    }
  };

  const openTagActionConfirm = (
    mode: 'delete_available' | 'deallocate' | 'delete_allocated'
  ) => {
    const tags = selectedTagsToAllocate
      .map((id) => selectedTagMetaMap[id] || currentTags.find((t) => t.id === id))
      .filter(Boolean)
      .map((t: any) => ({
        id: t.id,
        pin: t.pin,
        tagNumber: t.tagNumber,
        project: t.project ?? null,
      }));
    if (tags.length === 0) return;
    setDeleteTagsReason('');
    setTagActionModal({ mode, tags });
  };

  const handleConfirmTagAction = async () => {
    if (!activeBatch || !tagActionModal || tagActionModal.tags.length === 0 || isDeletingTags) return;
    const { mode, tags } = tagActionModal;
    const targetIds = tags.map((t) => t.id);

    setIsDeletingTags(true);
    try {
      if (mode === 'deallocate') {
        const res = await api.deallocateBatchTags(activeBatch.id, {
          tagIds: targetIds,
          reason: deleteTagsReason.trim() || undefined,
        });
        const count = typeof res?.deallocatedCount === 'number' ? res.deallocatedCount : targetIds.length;

        setTagActionModal(null);
        setDeleteTagsReason('');
        setHoveredTagInfo(null);
        clearTagSelections();

        await Promise.all([
          loadBatchDetailData(activeBatch.id, 1, tagSearch, tagProjectFilter),
          api.getBatches().then((b) => { if (Array.isArray(b)) setBatches(b); }).catch(() => {}),
          api.getAuditLogs().then((l) => { if (Array.isArray(l)) setAuditLogs(l); }).catch(() => {}),
          api.getDashboardStats().then((s) => { if (s) setDashboardStats(s); }).catch(() => {}),
        ]);

        triggerAlert(
          'PIN Dikembalikan ke Tersedia',
          `${count} PIN berhasil dilepas dari proyek dan kembali berstatus Tersedia.`,
          'success'
        );
        return;
      }

      const res = await api.deleteBatchTags(activeBatch.id, {
        tagIds: targetIds,
        reason: deleteTagsReason.trim() || undefined,
        allowAllocatedRelease: mode === 'delete_allocated',
      });

      const deletedCount = typeof res?.deletedCount === 'number' ? res.deletedCount : targetIds.length;
      const remainingQty = typeof res?.remainingQty === 'number' ? res.remainingQty : undefined;

      setTagActionModal(null);
      setDeleteTagsReason('');
      setHoveredTagInfo(null);
      clearTagSelections();

      if (remainingQty !== undefined) {
        setActiveBatch((prev: any) =>
          prev && prev.id === activeBatch.id
            ? { ...prev, qty: remainingQty, actualTagCount: remainingQty }
            : prev
        );
      }

      await Promise.all([
        loadBatchDetailData(activeBatch.id, 1, tagSearch, tagProjectFilter),
        api.getBatches().then((b) => { if (Array.isArray(b)) setBatches(b); }).catch(() => {}),
        api.getAuditLogs().then((l) => { if (Array.isArray(l)) setAuditLogs(l); }).catch(() => {}),
        api.getDashboardStats().then((s) => { if (s) setDashboardStats(s); }).catch(() => {}),
      ]);
      refreshTrashCount();

      triggerAlert(
        'PIN Dipindahkan ke Tempat Sampah',
        `${deletedCount} PIN dari batch ${activeBatch.batchId} dipindahkan ke Tempat Sampah (dapat dipulihkan selama 30 hari) dan dinonaktifkan dari verifikasi QR.`,
        'success'
      );
    } catch (err: any) {
      triggerAlert(
        mode === 'deallocate' ? 'Gagal Melepas Alokasi PIN' : 'Gagal Menghapus PIN',
        err?.message || 'Operasi ditolak demi menjaga integritas data.',
        'error'
      );
    } finally {
      setIsDeletingTags(false);
    }
  };

  const handleUpdateMaterialSpecOptions = async (
    nextOptions: string[],
    meta: EditableAttributeMeta
  ) => {
    const prevOptions = materialSpecOptions;
    setMaterialSpecOptions(nextOptions);
    setIsSavingProjectAttributes(true);
    try {
      const res = await api.updateProjectAttributes({ materialSpecs: nextOptions });
      if (Array.isArray(res?.materialSpecs)) {
        setMaterialSpecOptions(res.materialSpecs);
      }
      if (meta.action === 'edit' && meta.previousValue) {
        const prevLower = meta.previousValue.trim().toLowerCase();
        setAllocationForm((f) =>
          f.specs.trim().toLowerCase() === prevLower ? { ...f, specs: meta.value } : f
        );
        setEditProjectForm((f) =>
          f.specs.trim().toLowerCase() === prevLower ? { ...f, specs: meta.value } : f
        );
      }
    } catch (err: any) {
      setMaterialSpecOptions(prevOptions);
      triggerAlert(
        'Gagal Menyimpan Atribut',
        err?.message || 'Terjadi kesalahan saat menyimpan daftar spesifikasi material.',
        'error'
      );
    } finally {
      setIsSavingProjectAttributes(false);
    }
  };

  const handleUpdateWarrantyOptions = async (
    nextOptions: WarrantyAttributeOption[],
    meta: WarrantyAttributeMeta
  ) => {
    const prevOptions = warrantyOptions;
    setWarrantyOptions(nextOptions);
    setIsSavingProjectAttributes(true);
    try {
      const res = await api.updateProjectAttributes({ warranties: nextOptions });
      if (Array.isArray(res?.warranties)) {
        setWarrantyOptions(
          res.warranties
            .map((w: unknown) => normalizeWarrantyAttribute(w))
            .filter((w: WarrantyAttributeOption | null): w is WarrantyAttributeOption => w !== null)
        );
      }
      if (meta.action === 'edit' && meta.previousLabel) {
        const prevLower = meta.previousLabel.trim().toLowerCase();
        setAllocationForm((f) =>
          f.warranty.trim().toLowerCase() === prevLower
            ? {
                ...f,
                warranty: meta.option.label,
                warrantyDurationValue: meta.option.durationValue,
                warrantyDurationUnit: meta.option.durationUnit,
              }
            : f
        );
        setEditProjectForm((f) =>
          f.warranty.trim().toLowerCase() === prevLower
            ? {
                ...f,
                warranty: meta.option.label,
                warrantyDurationValue: meta.option.durationValue,
                warrantyDurationUnit: meta.option.durationUnit,
              }
            : f
        );
      }
    } catch (err: any) {
      setWarrantyOptions(prevOptions);
      triggerAlert(
        'Gagal Menyimpan Atribut',
        err?.message || 'Terjadi kesalahan saat menyimpan daftar masa garansi.',
        'error'
      );
    } finally {
      setIsSavingProjectAttributes(false);
    }
  };

  const renderWarrantySchedulePreview = (
    warrantyLabel: string,
    startDate: string,
    durationValue: number,
    durationUnit: WarrantyDurationUnit
  ) => {
    if (!warrantyLabel.trim()) return null;

    if (durationUnit === 'none' || durationValue < 1) {
      return (
        <div className="px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700 text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-2">
          <ShieldCheck size={14} className="text-[#c28e62] shrink-0" />
          <span>Garansi ini tidak memiliki durasi hari/bulan/tahun sehingga tanggal berakhir tidak dihitung otomatis.</span>
        </div>
      );
    }

    if (!startDate) {
      return (
        <div className="px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700 text-[11px] text-slate-500 dark:text-zinc-400 flex items-center gap-2">
          <Clock size={14} className="text-[#c28e62] shrink-0" />
          <span>Pilih <strong>Tanggal Mulai Garansi</strong> di kalender untuk menghitung otomatis tanggal berakhir ({formatDurationBadge(durationValue, durationUnit)}).</span>
        </div>
      );
    }

    const endDate = calculateWarrantyEndDate(startDate, durationValue, durationUnit);
    if (!endDate) return null;
    const statusInfo = evaluateWarrantyStatus(endDate);
    const badgeClass =
      statusInfo.status === 'expired'
        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
        : statusInfo.status === 'expiring'
        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';

    return (
      <div className="px-3.5 py-2.5 rounded-2xl bg-[#fcf7f3] dark:bg-[#c28e62]/10 border border-[#c28e62]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700 dark:text-zinc-200">
          <ShieldCheck size={14} className="text-[#c28e62] shrink-0" />
          <span>
            Berlaku <strong className="font-semibold">{formatIsoDateShortId(startDate)}</strong>
            {' '}s/d{' '}
            <strong className="font-bold text-[#b07d53] dark:text-[#d4a379]">{formatIsoDateShortId(endDate)}</strong>
          </span>
          <span className="text-[11px] text-slate-500 dark:text-zinc-400">
            ({formatDurationBadge(durationValue, durationUnit)})
          </span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${badgeClass}`}>
          {statusInfo.label}{statusInfo.detail ? ` · ${statusInfo.detail}` : ''}
        </span>
      </div>
    );
  };

  const renderProjectFormModal = ({
    mode,
    onClose,
    onSubmit,
    zIndexClass,
    summaryLabel,
    summaryTitle,
    tagCountText,
    batchCode,
    projectName,
    onProjectNameChange,
    specsRequired,
    values,
    onChangeValues,
    reasonValue,
    onReasonChange,
    errorText,
    validationHint,
    isSubmitDisabled,
    submitLabel,
  }: {
    mode: 'create' | 'edit';
    onClose: () => void;
    onSubmit: () => void;
    zIndexClass: string;
    summaryLabel: string;
    summaryTitle: string;
    tagCountText: string;
    batchCode?: string;
    projectName: string;
    onProjectNameChange: (val: string) => void;
    specsRequired?: boolean;
    values: {
      specs: string;
      codeType: string;
      warranty: string;
      warrantyStartDate: string;
      warrantyDurationValue: number;
      warrantyDurationUnit: WarrantyDurationUnit;
      prodCode: string;
      note: string;
    };
    onChangeValues: (patch: Partial<{
      specs: string;
      codeType: string;
      warranty: string;
      warrantyStartDate: string;
      warrantyDurationValue: number;
      warrantyDurationUnit: WarrantyDurationUnit;
      prodCode: string;
      note: string;
    }>) => void;
    reasonValue?: string;
    onReasonChange?: (val: string) => void;
    errorText?: string | null;
    validationHint: { ok: boolean; text: string };
    isSubmitDisabled: boolean;
    submitLabel: string;
  }) => {
    const inputCls = MODAL_INPUT_CLASS;
    const textareaCls = MODAL_TEXTAREA_CLASS;
    const labelCls = MODAL_LABEL_CLASS;

    return (
      <AppModal
        isOpen
        onClose={onClose}
        zIndexClass={zIndexClass}
        maxWidthClass="max-w-2xl"
        title={mode === 'edit' ? 'Edit Alokasi Proyek' : 'Alokasi Proyek'}
        icon={mode === 'edit' ? <Edit3 size={18} /> : <Building2 size={18} />}
        footerClassName="px-5 sm:px-6 py-3.5 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 flex-shrink-0"
        footer={
          <>
            <div className="text-[11px] flex items-center gap-1.5 self-start sm:self-auto">
              {validationHint.ok ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                  <CheckCircle2 size={12} />
                  <span>{validationHint.text}</span>
                </span>
              ) : (
                <span className="text-amber-600 dark:text-amber-400 font-medium inline-flex items-center gap-1">
                  <AlertCircle size={12} />
                  <span>{validationHint.text}</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
              <ModalButton variant="secondary" onClick={onClose}>
                Batal
              </ModalButton>
              <ModalButton
                variant="primary"
                onClick={onSubmit}
                disabled={isSubmitDisabled}
              >
                <span>{submitLabel}</span>
              </ModalButton>
            </div>
          </>
        }
      >
        <ModalSummaryBanner
          label={summaryLabel}
          title={summaryTitle}
          metaText={mode === 'edit' ? batchCode : undefined}
          badgeText={tagCountText}
        />

        {/* ROW 1: NAMA PROYEK (1 BARIS PENUH) */}
        <div>
          <label className={labelCls}>
            Nama Proyek <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            placeholder="Contoh: RSUD Kediri, Hotel Aston"
            className={inputCls}
          />
        </div>

        {/* ROW 2: SPESIFIKASI (1 BARIS PENUH) */}
        <div>
          <label className={labelCls}>
            Spesifikasi {specsRequired && <span className="text-rose-500">*</span>}
          </label>
          <EditableAttributeSelect
            value={values.specs}
            onChange={(val) => onChangeValues({ specs: val })}
            options={materialSpecOptions}
            onUpdateOptions={(next, meta) => handleUpdateMaterialSpecOptions(next, meta)}
            placeholder="Pilih spesifikasi..."
            searchPlaceholder="Cari spesifikasi..."
            addPlaceholder="Tambah spesifikasi baru..."
            allowClear
            isSaving={isSavingProjectAttributes}
            maxLength={300}
          />
        </div>

        {/* ROW 3: KODE PRODUKSI & KODE / TYPE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Kode Produksi</label>
            <input
              type="text"
              value={values.prodCode}
              onChange={(e) => onChangeValues({ prodCode: e.target.value })}
              placeholder="Contoh: PRD-2026-10-A"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Kode / Type</label>
            <input
              type="text"
              value={values.codeType}
              onChange={(e) => onChangeValues({ codeType: e.target.value })}
              placeholder="Contoh: SUMAS-CUB-2026"
              className={inputCls}
            />
          </div>
        </div>

        {/* ROW 4: GARANSI & TANGGAL MULAI GARANSI */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Garansi</label>
            <WarrantyAttributeSelect
              value={values.warranty}
              onSelect={(opt) => {
                if (!opt) {
                  onChangeValues({
                    warranty: '',
                    warrantyStartDate: '',
                    warrantyDurationValue: 0,
                    warrantyDurationUnit: 'none',
                  });
                  return;
                }
                const hasDur = opt.durationUnit !== 'none' && opt.durationValue > 0;
                onChangeValues({
                  warranty: opt.label,
                  warrantyDurationValue: hasDur ? opt.durationValue : 0,
                  warrantyDurationUnit: hasDur ? opt.durationUnit : 'none',
                  warrantyStartDate: hasDur ? values.warrantyStartDate || getTodayWibIso() : '',
                });
              }}
              options={warrantyOptions}
              onUpdateOptions={(next, meta) => handleUpdateWarrantyOptions(next, meta)}
              placeholder="Pilih garansi..."
              searchPlaceholder="Cari garansi..."
              allowClear
              isSaving={isSavingProjectAttributes}
            />
          </div>
          <div>
            <label className={labelCls}>Tanggal Mulai Garansi</label>
            <WarrantyCalendarPicker
              value={values.warrantyStartDate}
              onChange={(iso) => onChangeValues({ warrantyStartDate: iso })}
              disabled={
                !values.warranty.trim() ||
                values.warrantyDurationUnit === 'none' ||
                values.warrantyDurationValue < 1
              }
              placeholder={
                values.warranty.trim() && values.warrantyDurationUnit !== 'none'
                  ? 'Pilih tanggal mulai...'
                  : 'Pilih garansi dulu'
              }
            />
          </div>
        </div>

        {renderWarrantySchedulePreview(
          values.warranty,
          values.warrantyStartDate,
          values.warrantyDurationValue,
          values.warrantyDurationUnit
        )}

        {/* ROW 5: CATATAN (1 BARIS PENUH, IDENTIK DI CREATE & EDIT) */}
        <div>
          <label className={labelCls}>Catatan</label>
          <textarea
            rows={2}
            value={values.note}
            onChange={(e) => onChangeValues({ note: e.target.value })}
            placeholder="Tuliskan catatan proyek, lokasi gedung, atau keterangan..."
            className={textareaCls}
          />
        </div>

        {/* ROW 6 (KHUSUS EDIT): ALASAN PERUBAHAN */}
        {mode === 'edit' && (
          <div>
            <label className={labelCls}>
              Alasan Perubahan <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={2}
              value={reasonValue || ''}
              onChange={(e) => onReasonChange?.(e.target.value)}
              placeholder="Jelaskan alasan perubahan untuk riwayat audit..."
              className={textareaCls}
            />
          </div>
        )}

            {errorText && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorText}</span>
              </div>
            )}
      </AppModal>
    );
  };

  const handleSaveAllocation = async () => {
    if (!isB2BBatch(activeBatch)) return;
    if (!allocationForm.project.trim() || !allocationForm.specs.trim() || !activeBatch) return;
    if (selectedTagsToAllocate.length === 0) return;

    const lockKey = `allocate:${activeBatch.id}`;
    if (inFlightBatchActionsRef.current.has(lockKey)) return;
    inFlightBatchActionsRef.current.add(lockKey);
    setBusyBatchAction('allocate');

    try {
      const allocRes = await api.allocateTags(activeBatch.id, {
        tagIds: selectedTagsToAllocate,
        project: allocationForm.project.trim(),
        specs: allocationForm.specs.trim(),
        codeType: allocationForm.codeType.trim() || '-',
        warranty: allocationForm.warranty.trim() || '-',
        warrantyStartDate: allocationForm.warrantyStartDate || null,
        warrantyDurationValue:
          allocationForm.warrantyDurationUnit !== 'none' && allocationForm.warrantyDurationValue > 0
            ? allocationForm.warrantyDurationValue
            : null,
        warrantyDurationUnit:
          allocationForm.warrantyDurationUnit !== 'none' && allocationForm.warrantyDurationValue > 0
            ? allocationForm.warrantyDurationUnit
            : null,
        prodCode: allocationForm.prodCode.trim() || '-',
        note: allocationForm.note.trim() || '-'
      });

      if (allocRes?.allocatedCount !== 0) {
        const actualCount = typeof allocRes?.allocatedCount === 'number' ? allocRes.allocatedCount : selectedTagsToAllocate.length;
        const newLog = {
          id: Date.now(),
          batchId: activeBatch.batchId,
          timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
          user: currentUser?.name || currentRole,
          reason: `Alokasi ${actualCount} tag untuk proyek: ${allocationForm.project.trim()}`,
          changes: [
            { field: 'Alokasi Proyek', old: 'Tersedia', new: `${allocationForm.project.trim()} (${actualCount} Tag)` }
          ]
        };
        await api.createAuditLog(newLog);
      }

      const [freshBatches, freshLogs] = await Promise.all([api.getBatches(), api.getAuditLogs()]);
      if (Array.isArray(freshBatches)) setBatches(freshBatches);
      if (Array.isArray(freshLogs)) setAuditLogs(freshLogs);

      await loadBatchDetailData(activeBatch.id, tagsPage, tagSearch, tagProjectFilter);

      triggerAlert(
        'Alokasi Berhasil Disimpan',
        `${selectedTagsToAllocate.length} tag berhasil dialokasikan ke proyek "${allocationForm.project.trim()}".`,
        'success'
      );

      clearTagSelections();
      setIsAllocateModalOpen(false);
      setAllocationForm({
        project: '',
        codeType: '',
        specs: '',
        warranty: '',
        warrantyStartDate: '',
        warrantyDurationValue: 0,
        warrantyDurationUnit: 'none',
        prodCode: '',
        note: ''
      });
    } catch (err: any) {
      console.error('Gagal simpan alokasi ke database:', err);
      triggerAlert(
        'Gagal Menyimpan Alokasi',
        err?.message || 'Terjadi kesalahan saat menyimpan alokasi tag ke proyek.',
        'error'
      );
    } finally {
      inFlightBatchActionsRef.current.delete(lockKey);
      setBusyBatchAction(null);
    }
  };

  const handleDeallocateProject = async (projectName: string) => {
    if (!activeBatch) return;

    const lockKey = `deallocate:${activeBatch.id}:${projectName}`;
    if (inFlightBatchActionsRef.current.has(lockKey)) return;
    inFlightBatchActionsRef.current.add(lockKey);
    setBusyBatchAction('deallocate');

    try {
      const deallocRes = await api.deallocateProject(activeBatch.id, projectName);

      if (deallocRes?.deallocatedCount !== 0) {
        const newLog = {
          id: Date.now(),
          batchId: activeBatch.batchId,
          timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
          user: currentUser?.name || currentRole,
          reason: `Membatalkan alokasi proyek: ${projectName}`,
          changes: [
            { field: 'Alokasi Proyek', old: projectName, new: 'Tersedia Kembali' }
          ]
        };
        await api.createAuditLog(newLog);
      }

      const [freshBatches, freshLogs] = await Promise.all([api.getBatches(), api.getAuditLogs()]);
      if (Array.isArray(freshBatches)) setBatches(freshBatches);
      if (Array.isArray(freshLogs)) setAuditLogs(freshLogs);

      await loadBatchDetailData(activeBatch.id, 1, tagSearch, 'all');
      setTagProjectFilter('all');

      triggerAlert(
        'Alokasi Proyek Dibatalkan',
        `Seluruh tag proyek "${projectName}" berhasil dikembalikan ke status Tersedia.`,
        'success'
      );
    } catch (err: any) {
      console.error('Gagal membatalkan alokasi:', err);
      triggerAlert(
        'Gagal Membatalkan Alokasi',
        err?.message || 'Terjadi kesalahan saat mengembalikan tag proyek ke stok.',
        'error'
      );
    } finally {
      inFlightBatchActionsRef.current.delete(lockKey);
      setBusyBatchAction(null);
    }
  };

  const generateAlphanumericPIN = (length: number) => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Menghilangkan O, 0, I, 1 agar tidak membingungkan
    let pin = '';
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(length);
      window.crypto.getRandomValues(bytes);
      for (let i = 0; i < length; i++) {
        pin += chars.charAt(bytes[i] & 31);
      }
      return pin;
    }
    for (let i = 0; i < length; i++) {
      pin += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pin;
  };

  const getBrandBatchCode = (brandName: string, skuCode?: string) => {
    // 1. Jika produk sudah memiliki kode SKU dengan prefix (misal SMS-001, WHL-002), gunakan prefix tersebut
    const skuPrefix = skuCode?.split('-')[0]?.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (skuPrefix && skuPrefix.length >= 2 && skuPrefix.length <= 4) {
      return skuPrefix;
    }

    // 2. Cek apakah brand memiliki properti code di master data brands
    const matchedBrand = brands.find(b => b.name?.trim().toLowerCase() === (brandName || '').trim().toLowerCase());
    if (matchedBrand && (matchedBrand as any).code) {
      const bCode = String((matchedBrand as any).code).trim().toUpperCase();
      if (bCode.length >= 2 && bCode.length <= 4) return bCode;
    }

    // 3. Algoritma akronim dinamis berdasarkan kata dan konsonan brandName
    const cleanName = (brandName || '').trim();
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length >= 3) {
      return words.slice(0, 3).map(w => w[0]).join('').toUpperCase();
    }
    if (words.length === 2) {
      return `${words[0].slice(0, 2)}${words[1].slice(0, 1)}`.toUpperCase();
    }
    
    // Satu kata: ambil huruf pertama + konsonan berikutnya
    const letters = cleanName.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (letters.length <= 3) return letters.padEnd(3, 'X');
    const firstLetter = letters[0];
    const restConsonants = letters.slice(1).replace(/[AEIOU]/g, '');
    if (restConsonants.length >= 2) {
      return `${firstLetter}${restConsonants.slice(0, 2)}`;
    }
    return letters.slice(0, 3);
  };

  const generateNextBatchId = (brandName: string, skuCode?: string) => {
    const brandCode = getBrandBatchCode(brandName, skuCode);
    const now = new Date();
    const period = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prefix = `${brandCode}-${period}-`;

    let maxSeq = 0;
    for (const item of batches) {
      const code = String(item?.batchId || '').toUpperCase();
      if (code.startsWith(prefix)) {
        const seqPart = Number.parseInt(code.slice(prefix.length), 10);
        if (!Number.isNaN(seqPart) && seqPart > maxSeq) {
          maxSeq = seqPart;
        }
      }
    }

    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
  };

  const handleGenerateBatch = () => {
    if (!isSuperAdmin) {
      triggerAlert(
        'Akses Ditolak',
        'Penerbitan batch baru hanya dapat dilakukan oleh Super Admin platform (Developer / Bos). Klien hanya dapat melihat batch yang telah diterbitkan.',
        'warning'
      );
      setIsCreateBatchModalOpen(false);
      return;
    }

    if (!selectedSku || !formQty) return; 

    const matchedProduct = products.find(p => p.id === selectedSku || p.sku === selectedSku);
    const brandName = matchedProduct ? matchedProduct.brandName : 'UMUM';
    const isBrandB2B = isB2BBatch({ brand: brandName, isB2B: matchedProduct?.isB2B });
    const skuName = matchedProduct ? matchedProduct.sku : selectedSku;
    const newId = `b${Date.now()}`;
    const formattedBatchId = generateNextBatchId(brandName, matchedProduct?.skuCode);
    
    // Batch baru terdaftar sesuai identitas B2B atau Retail (project selalu null saat inisiasi)
    const newBatch = {
      id: newId,
      batchId: formattedBatchId,
      date: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      createdAt: new Date().toISOString(),
      project: null, 
      sku: skuName,
      brand: brandName,
      qty: Number(formQty),
      specs: '-', 
      pinLength: Number(selectedPinLength),
      pinFormat: 'alphanumeric' as const,
      status: 'Aktif', // Status batch aktif normal
      isB2B: isBrandB2B ? 1 : 0,
      redirectUrl: (formRedirectUrl && formRedirectUrl.trim()) || 'https://cek.sumas.id/',
      qrType: formQrType || 'dynamic',
      requirePin: Boolean(formRequirePin),
      enableGps: Boolean(formEnableGps),
      tags: null
    };

    setBatches([newBatch, ...batches]);
    setFormQty('');
    setIsCreateBatchModalOpen(false);
    setCurrentPage(1);

    // Simpan ke SQLite backend dan refresh data riwayat
    api.createBatch(newBatch)
      .then(async () => {
        const [freshBatches, freshStats] = await Promise.all([
          api.getBatches().catch(() => null),
          api.getDashboardStats().catch(() => null),
        ]);
        if (Array.isArray(freshBatches)) setBatches(freshBatches);
        if (freshStats) setDashboardStats(freshStats);
        triggerAlert(
          'Batch Berhasil Dibuat',
          `Batch "${newBatch.batchId}" (${newBatch.qty} tag) berhasil di-generate dengan PIN ${newBatch.pinLength} digit Huruf & Angka.`,
          'success'
        );
      })
      .catch(err => {
        console.error('Gagal simpan batch ke SQLite:', err);
        triggerAlert(
          'Gagal Membuat Batch',
          err?.message || 'Terjadi kesalahan saat menyimpan batch tag ke database.',
          'error'
        );
      });
  };

  const openEditUrlModal = (batch: any) => {
    if (!batch || batch.qrType === 'static') {
      triggerAlert(
        'Aksi Dibatasi',
        'Batch dengan tipe QR Statis tidak mendukung pengeditan URL karena URL tertanam permanen pada stiker fisik.',
        'warning'
      );
      return;
    }
    setBatchToEditUrl(batch);
    setEditRedirectUrlInput(batch.redirectUrl || 'https://cek.sumas.id/');
    setEditQrTypeInput(batch.qrType || 'dynamic');
    setEditRequirePinInput(batch.requirePin !== false);
    setEditEnableGpsInput(batch.enableGps !== false);
    setIsEditUrlModalOpen(true);
  };

  const handleSaveRedirectUrl = async () => {
    if (!batchToEditUrl) return;
    if (batchToEditUrl.qrType === 'static') {
      triggerAlert('Aksi Dibatasi', 'Batch dengan tipe QR Statis tidak mendukung pengeditan URL.', 'error');
      setIsEditUrlModalOpen(false);
      return;
    }
    if (!editRedirectUrlInput.trim()) {
      triggerAlert('URL Tidak Boleh Kosong', 'Harap masukkan alamat URL tujuan pemindaian yang valid.', 'error');
      return;
    }

    let formattedUrl = editRedirectUrlInput.trim();
    if (/^(javascript|data|vbscript|file):/i.test(formattedUrl)) {
      triggerAlert('URL Tidak Aman', 'Protokol URL tidak diizinkan. Gunakan hanya alamat http:// atau https://.', 'error');
      return;
    }
    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = `https://${formattedUrl}`;
    }
    try {
      const parsed = new URL(formattedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        throw new Error('Protokol tidak valid');
      }
    } catch {
      triggerAlert('Format URL Tidak Valid', 'Masukkan alamat URL tujuan yang valid (contoh: https://cek.sumas.id/).', 'error');
      return;
    }

    try {
      setIsUpdatingUrl(true);
      await api.updateBatchRedirectUrl(batchToEditUrl.id, {
        redirectUrl: formattedUrl,
        qrType: editQrTypeInput,
        requirePin: editRequirePinInput,
        enableGps: editEnableGpsInput,
      });

      // Update local state
      setBatches(prev => prev.map(b => b.id === batchToEditUrl.id ? {
        ...b,
        redirectUrl: formattedUrl,
        qrType: editQrTypeInput,
        requirePin: editRequirePinInput,
        enableGps: editEnableGpsInput,
      } : b));

      if (activeBatch && activeBatch.id === batchToEditUrl.id) {
        setActiveBatch((prev: any) => prev ? {
          ...prev,
          redirectUrl: formattedUrl,
          qrType: editQrTypeInput,
          requirePin: editRequirePinInput,
          enableGps: editEnableGpsInput,
        } : null);
      }

      setIsEditUrlModalOpen(false);
      setBatchToEditUrl(null);

      triggerAlert(
        'URL Pengalihan Diperbarui',
        `Tautan QR Code batch "${batchToEditUrl.batchId}" kini otomatis dialihkan ke: ${formattedUrl}`,
        'success'
      );
    } catch (err: any) {
      console.error('Gagal memperbarui URL Pengalihan:', err);
      triggerAlert('Gagal Menyimpan URL', err.message || 'Terjadi kesalahan saat menyimpan URL.', 'error');
    } finally {
      setIsUpdatingUrl(false);
    }
  };

  const confirmDelete = (batchId: string) => {
    setOpenDropdownId(null);
    setBatchToDelete(batchId);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteBatch = () => {
    if (!batchToDelete) return;
    const prevBatches = batches;
    const prevLogs = auditLogs;
    const targetId = batchToDelete;
    const targetBatch = batches.find(b => b.id === targetId);
    const batchName = targetBatch ? targetBatch.batchId : targetId;
    setBatches(batches.filter(b => b.id !== targetId));
    if (targetBatch) {
      setAuditLogs(auditLogs.filter(log => log.batchId !== targetBatch.batchId));
    }
    setIsDeleteModalOpen(false);
    setBatchToDelete(null);

    // Hapus dari SQLite backend
    api.deleteBatch(targetId)
      .then(() => {
        refreshTrashCount();
        api.getDashboardStats().then((s) => { if (s) setDashboardStats(s); }).catch(() => {});
        fetchScanData();
        triggerAlert(
          'Dipindahkan ke Tempat Sampah',
          `Batch "${batchName}" beserta seluruh nomor tag dipindahkan ke Tempat Sampah (tersimpan 30 hari).`,
          'success'
        );
      })
      .catch((err: any) => {
        setBatches(prevBatches);
        setAuditLogs(prevLogs);
        console.error('Gagal hapus batch dari SQLite:', err);
        triggerAlert(
          'Gagal Menghapus Batch',
          err?.message || 'Terjadi kesalahan sistem saat menghapus data batch.',
          'error'
        );
      });
  };

  const openSuspendModal = (batch: any) => {
    setOpenDropdownId(null);
    setActiveBatch(batch);
    setSuspendForm({ reason: '' });
    setIsSuspendModalOpen(true);
  };

  const handleSuspendBatch = () => {
    if (!suspendForm.reason.trim() || !activeBatch) return;

    const targetBatch = activeBatch;
    const prevStatus = targetBatch.status || 'Aktif';
    const prevBatches = batches;
    const prevLogs = auditLogs;

    const newLog = {
      id: Date.now(),
      batchId: targetBatch.batchId,
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      user: currentUser?.name || currentRole,
      reason: suspendForm.reason,
      changes: [
        { field: 'Status Batch', old: prevStatus, new: 'Disuspend' }
      ]
    };
    
    setAuditLogs([newLog, ...auditLogs]);
    setBatches(batches.map(b => b.id === targetBatch.id ? { ...b, status: 'Disuspend' } : b));
    setActiveBatch((prev: any) => prev && prev.id === targetBatch.id ? { ...prev, status: 'Disuspend' } : prev);
    setIsSuspendModalOpen(false);

    // Sinkronkan ke SQLite
    api.updateBatch(targetBatch.id, { status: 'Disuspend' })
      .then(async () => {
        await api.createAuditLog(newLog).catch(err => console.error(err));
        await Promise.all([
          api.getAuditLogs().then((l) => { if (Array.isArray(l)) setAuditLogs(l); }).catch(() => {}),
          api.getDashboardStats().then((s) => { if (s) setDashboardStats(s); }).catch(() => {}),
        ]);
        triggerAlert(
          'Batch Disuspend',
          `Batch "${targetBatch.batchId}" berhasil dinonaktifkan sementara.`,
          'warning'
        );
      })
      .catch((err: any) => {
        setBatches(prevBatches);
        setAuditLogs(prevLogs);
        setActiveBatch((prev: any) => prev && prev.id === targetBatch.id ? { ...prev, status: prevStatus } : prev);
        console.error(err);
        triggerAlert('Gagal Mengubah Status', err?.message || 'Terjadi kesalahan saat suspend batch.', 'error');
      });
  };

  const openUnsuspendModal = (batch: any) => {
    setOpenDropdownId(null);
    setActiveBatch(batch);
    setUnsuspendForm({ reason: '' });
    setIsUnsuspendModalOpen(true);
  };

  const handleUnsuspendBatch = () => {
    if (!unsuspendForm.reason.trim() || !activeBatch) return;

    const targetBatch = activeBatch;
    const prevStatus = targetBatch.status || 'Disuspend';
    const prevBatches = batches;
    const prevLogs = auditLogs;

    const newLog = {
      id: Date.now(),
      batchId: targetBatch.batchId,
      timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
      user: currentUser?.name || currentRole,
      reason: unsuspendForm.reason,
      changes: [
        { field: 'Status Batch', old: prevStatus, new: 'Aktif' }
      ]
    };
    
    setAuditLogs([newLog, ...auditLogs]);
    setBatches(batches.map(b => b.id === targetBatch.id ? { ...b, status: 'Aktif' } : b));
    setActiveBatch((prev: any) => prev && prev.id === targetBatch.id ? { ...prev, status: 'Aktif' } : prev);
    setIsUnsuspendModalOpen(false);

    // Sinkronkan ke SQLite
    api.updateBatch(targetBatch.id, { status: 'Aktif' })
      .then(async () => {
        await api.createAuditLog(newLog).catch(err => console.error(err));
        await Promise.all([
          api.getAuditLogs().then((l) => { if (Array.isArray(l)) setAuditLogs(l); }).catch(() => {}),
          api.getDashboardStats().then((s) => { if (s) setDashboardStats(s); }).catch(() => {}),
        ]);
        triggerAlert(
          'Batch Diaktifkan Kembali',
          `Batch "${targetBatch.batchId}" telah aktif dan siap digunakan.`,
          'success'
        );
      })
      .catch((err: any) => {
        setBatches(prevBatches);
        setAuditLogs(prevLogs);
        setActiveBatch((prev: any) => prev && prev.id === targetBatch.id ? { ...prev, status: prevStatus } : prev);
        console.error(err);
        triggerAlert('Gagal Mengaktifkan Batch', err?.message || 'Terjadi kesalahan saat mengaktifkan batch.', 'error');
      });
  };

  const openEditProjectModal = (proj: any) => {
    setProjectToEdit(proj);
    setEditProjectError(null);
    const wLabel = proj.warranty && proj.warranty !== '-' ? proj.warranty : '';
    const matchedOpt = warrantyOptions.find(
      (opt) => opt.label.trim().toLowerCase() === wLabel.trim().toLowerCase()
    );
    const rawUnit = proj.warrantyDurationUnit || matchedOpt?.durationUnit || 'none';
    const normUnit: WarrantyDurationUnit =
      rawUnit === 'days' || rawUnit === 'months' || rawUnit === 'years' ? rawUnit : 'none';
    const normVal =
      typeof proj.warrantyDurationValue === 'number' && proj.warrantyDurationValue > 0
        ? proj.warrantyDurationValue
        : matchedOpt?.durationValue || 0;

    setEditProjectForm({
      oldProjectName: proj.name,
      name: proj.name,
      specs: proj.specs && proj.specs !== '-' ? proj.specs : '',
      codeType: proj.codeType && proj.codeType !== '-' ? proj.codeType : '',
      warranty: wLabel,
      warrantyStartDate: proj.warrantyStartDate || '',
      warrantyDurationValue: normUnit !== 'none' ? normVal : 0,
      warrantyDurationUnit: normVal > 0 ? normUnit : 'none',
      prodCode: proj.prodCode && proj.prodCode !== '-' ? proj.prodCode : '',
      note: proj.note && proj.note !== '-' ? proj.note : '',
      reason: ''
    });
    setIsEditProjectModalOpen(true);
  };

  const handleSaveEditProject = async () => {
    if (!editProjectForm.name.trim() || !editProjectForm.reason.trim() || !activeBatch) return;
    setEditProjectError(null);

    try {
      await api.updateProject(activeBatch.id, {
        oldProjectName: editProjectForm.oldProjectName,
        newProjectName: editProjectForm.name.trim(),
        specs: editProjectForm.specs.trim(),
        codeType: editProjectForm.codeType.trim(),
        warranty: editProjectForm.warranty.trim(),
        warrantyStartDate: editProjectForm.warrantyStartDate || null,
        warrantyDurationValue:
          editProjectForm.warrantyDurationUnit !== 'none' && editProjectForm.warrantyDurationValue > 0
            ? editProjectForm.warrantyDurationValue
            : null,
        warrantyDurationUnit:
          editProjectForm.warrantyDurationUnit !== 'none' && editProjectForm.warrantyDurationValue > 0
            ? editProjectForm.warrantyDurationUnit
            : null,
        prodCode: editProjectForm.prodCode.trim(),
        note: editProjectForm.note.trim()
      });

      const changes: any[] = [];
      if (editProjectForm.oldProjectName !== editProjectForm.name.trim()) {
        changes.push({ field: 'Nama Proyek', old: editProjectForm.oldProjectName, new: editProjectForm.name.trim() });
      }
      if ((projectToEdit?.specs || '-') !== (editProjectForm.specs.trim() || '-')) {
        changes.push({ field: 'Spesifikasi Material', old: projectToEdit?.specs || '-', new: editProjectForm.specs.trim() || '-' });
      }
      if ((projectToEdit?.codeType || '-') !== (editProjectForm.codeType.trim() || '-')) {
        changes.push({ field: 'Kode + Type', old: projectToEdit?.codeType || '-', new: editProjectForm.codeType.trim() || '-' });
      }
      const nextWarrantyEnd =
        editProjectForm.warrantyStartDate && editProjectForm.warrantyDurationValue > 0
          ? calculateWarrantyEndDate(
              editProjectForm.warrantyStartDate,
              editProjectForm.warrantyDurationValue,
              editProjectForm.warrantyDurationUnit
            )
          : null;
      const prevWarrantySummary = projectToEdit?.warrantyStartDate && projectToEdit?.warrantyEndDate
        ? `${projectToEdit?.warranty || '-'} (${formatIsoDateShortId(projectToEdit.warrantyStartDate)} - ${formatIsoDateShortId(projectToEdit.warrantyEndDate)})`
        : (projectToEdit?.warranty || '-');
      const nextWarrantySummary = editProjectForm.warrantyStartDate && nextWarrantyEnd
        ? `${editProjectForm.warranty.trim() || '-'} (${formatIsoDateShortId(editProjectForm.warrantyStartDate)} - ${formatIsoDateShortId(nextWarrantyEnd)})`
        : (editProjectForm.warranty.trim() || '-');
      if (prevWarrantySummary !== nextWarrantySummary) {
        changes.push({ field: 'Masa Garansi', old: prevWarrantySummary, new: nextWarrantySummary });
      }

      if (changes.length === 0) {
        changes.push({ field: 'Pembaruan Data Proyek', old: editProjectForm.oldProjectName, new: editProjectForm.name.trim() });
      }

      const newLog = {
        id: Date.now(),
        batchId: activeBatch.batchId,
        timestamp: new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }),
        user: currentUser?.name || currentRole,
        reason: editProjectForm.reason.trim(),
        changes
      };
      await api.createAuditLog(newLog);

      const [freshBatches, freshLogs] = await Promise.all([api.getBatches(), api.getAuditLogs()]);
      if (Array.isArray(freshBatches)) {
        setBatches(freshBatches);
        const updated = freshBatches.find((b: any) => b.id === activeBatch.id);
        if (updated) setActiveBatch(updated);
      }
      if (Array.isArray(freshLogs)) setAuditLogs(freshLogs);

      const targetFilter = tagProjectFilter === editProjectForm.oldProjectName ? editProjectForm.name.trim() : tagProjectFilter;
      setTagProjectFilter(targetFilter);

      await loadBatchDetailData(
        activeBatch.id, 
        tagsPage, 
        tagSearch, 
        targetFilter
      );

      triggerAlert(
        'Data Proyek Diperbarui',
        `Informasi proyek "${editProjectForm.name.trim()}" berhasil disimpan.`,
        'success'
      );

      setIsEditProjectModalOpen(false);
      setProjectToEdit(null);
    } catch (err: any) {
      console.error('Gagal memperbarui data proyek:', err);
      setEditProjectError(err.message || 'Gagal menyimpan perubahan data proyek');
      triggerAlert(
        'Gagal Memperbarui Proyek',
        err.message || 'Terjadi kesalahan sistem saat menyimpan perubahan proyek.',
        'error'
      );
    }
  };


  const openDetailModal = async (batch: any, initialTab = 'tags') => {
    setHoveredTagInfo(null);
    setActiveBatch(batch);
    const targetTab = (!isB2BBatch(batch) && initialTab === 'projects') ? 'tags' : initialTab;
    setActiveTab(targetTab);
    setTagSearch('');
    setProjectTabSearch('');
    setHistoryTabSearch('');
    clearTagSelections();
    setTagActionModal(null);
    setDeleteTagsReason('');
    setTagProjectFilter('all');
    setTagsPage(1);
    setIsDetailModalOpen(true);
    
    // Load real summary, tags, and fresh audit logs from database
    await Promise.all([
      loadBatchDetailData(batch.id, 1, '', 'all'),
      api.getAuditLogs().then((l) => { if (Array.isArray(l)) setAuditLogs(l); }).catch(() => {}),
    ]);
  };

  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setTagSearch('');
    setProjectTabSearch('');
    setHistoryTabSearch('');
    clearTagSelections();
    setTagActionModal(null);
    setDeleteTagsReason('');
    setHoveredTagInfo(null);
    setActiveBatch(null);
  };

  const filteredTags = currentTags;

  const activeBatchProjects = React.useMemo(() => {
    if (!isB2BBatch(activeBatch)) return [];
    if (Array.isArray(batchProjectsList) && batchProjectsList.length > 0) {
      return batchProjectsList;
    }
    if (Array.isArray(batchProjectsList) && batchProjectsList.length === 0 && !isTagsLoading) {
      return [];
    }
    if (!currentTags || currentTags.length === 0) return [];
    const projectsMap: { 
      [key: string]: { 
        name: string; 
        count: number; 
        specs: string; 
        warranty: string; 
        codeType: string; 
        prodCode: string; 
        note: string; 
        date: string; 
        tagNumbers: string[];
        allocatedTags: Array<{ id: string; tagNumber: string; pin: string }>;
      } 
    } = {};

    currentTags.forEach((t: any) => {
      if (t.project && t.status === 'Telah Digunakan') {
        if (!projectsMap[t.project]) {
          projectsMap[t.project] = {
            name: t.project,
            count: 0,
            specs: t.specs || '-',
            warranty: t.warranty || '-',
            codeType: t.codeType || '-',
            prodCode: t.prodCode || '-',
            note: t.note || '-',
            date: t.allocatedAt || activeBatch?.date || '-',
            tagNumbers: [],
            allocatedTags: [],
          };
        }
        projectsMap[t.project].count += 1;
        projectsMap[t.project].tagNumbers.push(t.tagNumber);
        if (projectsMap[t.project].allocatedTags.length < 24) {
          projectsMap[t.project].allocatedTags.push({
            id: t.id,
            tagNumber: t.tagNumber,
            pin: t.pin,
          });
        }
      }
    });

    const list = Object.values(projectsMap);
    return list.sort((a, b) => {
      const aRecent = isRecentlyCreated(a.date);
      const bRecent = isRecentlyCreated(b.date);
      if (aRecent && !bRecent) return -1;
      if (!aRecent && bRecent) return 1;
      return 0;
    });
  }, [batchProjectsList, isTagsLoading, currentTags, activeBatch]);

  // Handler Notifikasi Sistem Terpusat (2 Hak Akses: Super Admin & Admin Brand + Pagination)
  const loadNotifications = async (opts?: {
    category?: NotificationCategoryFilter;
    offset?: number;
    append?: boolean;
    silent?: boolean;
  }) => {
    const activeCat = opts?.category ?? notifCategoryRef.current ?? 'all';
    const offset = opts?.offset ?? 0;
    const append = Boolean(opts?.append);
    const silent = Boolean(opts?.silent);
    const pageSize = 20;

    try {
      if (append) {
        setIsNotifLoadingMore(true);
      } else if (!silent) {
        setIsNotifLoading(true);
      }

      const data = await api.getNotifications(authUser?.id, {
        category: activeCat,
        limit: pageSize,
        offset,
      });

      if (data && Array.isArray(data.notifications)) {
        setNotifications((prev) => {
          if (!append) return data.notifications;
          const seen = new Set(prev.map((n) => n.id));
          const merged = [...prev];
          for (const item of data.notifications) {
            if (!seen.has(item.id)) merged.push(item);
          }
          return merged;
        });
        setUnreadNotifCount(data.unreadCount || 0);
        setPendingResetCount(data.pendingResetCount || 0);
        setNotifHasMore(Boolean(data.hasMore));
        if (data.roleScope) {
          setNotifRoleScope(data.roleScope);
        }
        setNotifCounts(
          data.counts || { all: 0, important: 0, scan: 0, edit: 0, reset: 0 }
        );
      }
    } catch (err) {
      console.warn('Pemberitahuan sementara tidak dapat disinkronkan:', err);
    } finally {
      if (append) {
        setIsNotifLoadingMore(false);
      } else if (!silent) {
        setIsNotifLoading(false);
      }
    }
  };

  const handleSelectNotifCategory = (category: NotificationCategoryFilter) => {
    notifCategoryRef.current = category;
    setNotifCategory(category);
    loadNotifications({ category, offset: 0, append: false });
  };

  const handleLoadMoreNotifications = () => {
    if (isNotifLoadingMore || !notifHasMore) return;
    loadNotifications({
      category: notifCategoryRef.current,
      offset: notifications.length,
      append: true,
    });
  };

  const toggleNotificationPanel = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isNotifOpen) {
      setIsNotifOpen(false);
      return;
    }
    if (notifButtonRef.current) {
      const rect = notifButtonRef.current.getBoundingClientRect();
      setNotifPos({
        top: rect.bottom + 8,
        right: Math.max(12, window.innerWidth - rect.right)
      });
    }
    setIsNotifOpen(true);
    loadNotifications({ category: notifCategoryRef.current, offset: 0, append: false });
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!canManageNotifications) return;
    try {
      await api.markNotificationsRead({ all: true });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadNotifCount(0);
      triggerAlert('Notifikasi Dibaca', 'Semua notifikasi Anda telah ditandai sudah dibaca.', 'info');
    } catch (err) {
      console.error('Gagal menandai semua dibaca:', err);
      triggerAlert('Gagal Memperbarui Notifikasi', 'Terjadi kesalahan saat menandai notifikasi.', 'error');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!canManageNotifications) return;
    const target = notifications.find(n => n.id === id);
    if (target?.isRead) return;
    try {
      await api.markNotificationsRead({ id });
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
      setUnreadNotifCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Gagal menandai dibaca:', err);
    }
  };

  const openUserResetPasswordPage = (
    targetUser: ResetPasswordUser,
    requestContext?: PasswordResetRequestContext | null
  ) => {
    setIsNotifOpen(false);
    setActiveMenu('users');
    setUsersSubTab('list');
    setResetPasswordTarget({
      user: targetUser,
      requestContext: requestContext || null,
    });
  };

  const handleSaveResetPasswordFromPage = async (userId: string, newPassword: string) => {
    try {
      await api.updateUser(userId, { password: newPassword });
      const freshUsers = await api.getUsers();
      if (Array.isArray(freshUsers)) {
        setUsers(freshUsers);
      }
      await loadNotifications();
      triggerAlert(
        'Kata Sandi Diperbarui',
        'Kata sandi baru berhasil disimpan dan seluruh sesi login lama pengguna telah dicabut.',
        'success'
      );
    } catch (err: any) {
      console.error('Gagal menyimpan kata sandi baru:', err);
      triggerAlert(
        'Gagal Menyimpan Kata Sandi',
        err?.message || 'Terjadi kesalahan saat memperbarui kata sandi pengguna.',
        'error'
      );
      throw err;
    }
  };

  const resolveRequestingUser = async (
    apiTargetUser?: any,
    notifUser?: any
  ): Promise<ResetPasswordUser | null> => {
    if (apiTargetUser && apiTargetUser.id) {
      return apiTargetUser;
    }

    const matchInList = (list: UserItem[]) =>
      list.find(
        (u) =>
          (notifUser?.id && u.id === notifUser.id) ||
          (notifUser?.email && u.email.toLowerCase() === String(notifUser.email).toLowerCase())
      );

    const localMatch = matchInList(users);
    if (localMatch) return localMatch;

    try {
      const freshUsers = await api.getUsers();
      if (Array.isArray(freshUsers)) {
        setUsers(freshUsers);
        const freshMatch = matchInList(freshUsers);
        if (freshMatch) return freshMatch;
      }
    } catch (_) {}

    if (notifUser && (notifUser.id || notifUser.email)) {
      return {
        id: notifUser.id || '',
        name: notifUser.name || 'Pengguna',
        email: notifUser.email || '',
        role: notifUser.role || 'Admin Brand',
        avatar: notifUser.avatar || null,
        status: 'Aktif',
      };
    }
    return null;
  };

  const handleRespondPasswordReset = async (
    requestId: string,
    action: 'approve' | 'reject',
    notifItem?: any
  ) => {
    if (processingResetId === requestId) return;
    setProcessingResetId(requestId);
    try {
      const res = await api.respondPasswordReset(requestId, action);
      if (res.success) {
        if (action === 'approve') {
          const targetUser = await resolveRequestingUser(res.targetUser, notifItem?.user);
          await loadNotifications();

          if (targetUser) {
            openUserResetPasswordPage(targetUser, {
              requestId,
              requestedAt: res.requestedAt || notifItem?.timestamp,
              reason: res.originalReason || notifItem?.description,
              status: res.status || 'Disetujui',
              actionNote: res.actionNote,
              tempPassword: res.tempPassword || null,
              emailSent: Boolean(res.emailSent),
            });
            triggerAlert(
              'Permintaan Disetujui',
              `Mengarahkan ke halaman reset kata sandi untuk ${targetUser.name}.`,
              'success'
            );
          } else {
            triggerAlert(
              'Permintaan Disetujui',
              res.actionNote || 'Permintaan reset sandi telah disetujui.',
              'success'
            );
          }
        } else {
          triggerAlert(
            'Permintaan Ditolak',
            res.actionNote || 'Permintaan reset sandi pengguna telah ditolak.',
            'info'
          );
          await loadNotifications();
        }
      } else {
        triggerAlert(
          'Gagal Memproses Permintaan',
          res.message || res.error || 'Terjadi kendala saat memproses reset sandi.',
          'error'
        );
      }
    } catch (err: any) {
      console.error('Gagal memproses reset password:', err);
      triggerAlert(
        'Gagal Memproses Permintaan',
        err?.message || 'Terjadi kesalahan sistem saat memproses permintaan.',
        'error'
      );
    } finally {
      setProcessingResetId(null);
    }
  };

  const handleNotificationClick = async (item: any) => {
    handleMarkNotificationRead(item.id);
    setIsNotifOpen(false);

    if (item.category === 'scan') {
      setActiveMenu('scan');
    } else if (item.category === 'edit') {
      const targetBatchKey = item.batchId || item.sourceId;
      let matchedBatch = batches.find(b => b.batchId === targetBatchKey || b.id === targetBatchKey);
      if (!matchedBatch && targetBatchKey) {
        try {
          const freshBatches = await api.getBatches();
          if (Array.isArray(freshBatches)) {
            setBatches(freshBatches);
            matchedBatch = freshBatches.find((b: any) => b.batchId === targetBatchKey || b.id === targetBatchKey);
          }
        } catch (_) {}
      }
      if (matchedBatch) {
        openDetailModal(matchedBatch, 'history');
      } else {
        setActiveMenu('tag-qr');
      }
    } else if (item.category === 'password_reset') {
      if (canManageUsers && item.user) {
        const targetUser = await resolveRequestingUser(null, item.user);
        if (targetUser) {
          openUserResetPasswordPage(targetUser, {
            requestId: item.sourceId,
            requestedAt: item.timestamp,
            reason: item.description,
            status: item.status,
          });
          return;
        }
      }
      if (canAccessMenu(currentRole, 'users', rbacMatrix)) {
        setActiveMenu('users');
      }
    } else if (item.category === 'system') {
      if (item.sourceId === 'RBAC-POLICY' && canAccessMenu(currentRole, 'users', rbacMatrix)) {
        setActiveMenu('users');
        setUsersSubTab('rbac');
      } else if (canAccessMenu(currentRole, 'dashboard', rbacMatrix)) {
        setActiveMenu('dashboard');
      }
    }
  };

  const openDropdownMenu = (target: HTMLElement, batchId: string, isHover = false) => {
    if (isHover && !isFinePointerDevice()) return;
    cancelCloseActionDropdowns();
    setOpenBrandDropdownId(null);
    setOpenUserDropdownId(null);
    setOpenSkuDropdownId(null);

    const rect = target.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedDropdownHeight = 230;

    if (spaceBelow < estimatedDropdownHeight) {
      setDropdownDirection('up');
      setDropdownPos({ top: rect.top - 4, left: rect.right });
    } else {
      setDropdownDirection('down');
      setDropdownPos({ top: rect.bottom + 4, left: rect.right });
    }

    if (isHover) {
      actionDropdownHoverTimestampRef.current = Date.now();
    }
    setOpenDropdownId(batchId);
  };

  const toggleDropdownMenu = (e: React.MouseEvent<HTMLButtonElement>, batchId: string) => {
    e.stopPropagation();
    cancelCloseActionDropdowns();
    if (openDropdownId === batchId) {
      if (Date.now() - actionDropdownHoverTimestampRef.current < 350) return;
      setOpenDropdownId(null);
      return;
    }
    openDropdownMenu(e.currentTarget, batchId, false);
  };

  const activeDropdownBatch = batches.find(b => b.id === openDropdownId);

  const openBrandDropdownMenu = (target: HTMLElement, brandId: string, isHover = false) => {
    if (isHover && !isFinePointerDevice()) return;
    cancelCloseActionDropdowns();
    setOpenDropdownId(null);
    setOpenUserDropdownId(null);
    setOpenSkuDropdownId(null);

    const rect = target.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedDropdownHeight = 195;

    if (spaceBelow < estimatedDropdownHeight) {
      setBrandDropdownDirection('up');
      setBrandDropdownPos({ top: rect.top - 4, left: rect.right });
    } else {
      setBrandDropdownDirection('down');
      setBrandDropdownPos({ top: rect.bottom + 4, left: rect.right });
    }

    if (isHover) {
      actionDropdownHoverTimestampRef.current = Date.now();
    }
    setOpenBrandDropdownId(brandId);
  };

  const toggleBrandDropdownMenu = (e: React.MouseEvent<HTMLButtonElement>, brandId: string) => {
    e.stopPropagation();
    cancelCloseActionDropdowns();
    if (openBrandDropdownId === brandId) {
      if (Date.now() - actionDropdownHoverTimestampRef.current < 350) return;
      setOpenBrandDropdownId(null);
      return;
    }
    openBrandDropdownMenu(e.currentTarget, brandId, false);
  };

  const activeDropdownBrand = brands.find(b => b.id === openBrandDropdownId);

  const filteredAndSortedBatches = React.useMemo(() => {
    let list = [...batches];

    // PEMILIK BRAND HANYA BISA MELIHAT BATCH DARI BRAND YANG DIKELOLA
    if (!isSuperAdmin) {
      list = list.filter((b) => managedBrandNameSet.has((b.brand || '').trim().toLowerCase()));
    }

    // Filter pencarian: Batch ID, SKU, Brand, Proyek
    const q = batchSearch.toLowerCase().trim();
    if (q) {
      list = list.filter(b => {
        const matchId = (b.batchId || '').toLowerCase().includes(q);
        const matchSku = (b.sku || '').toLowerCase().includes(q);
        const matchBrand = (b.brand || '').toLowerCase().includes(q);
        const matchProject = (b.project || '').toLowerCase().includes(q);
        return matchId || matchSku || matchBrand || matchProject;
      });
    }

    // Filter status: all, Aktif, Disuspend
    if (batchFilterStatus !== 'all') {
      list = list.filter(b => b.status === batchFilterStatus);
    }

    // Pengurutan (Sort By)
    list.sort((a, b) => {
      // Prioritaskan data yang baru dibuat (< 5 menit) selalu di posisi paling atas tabel
      const aRecent = isRecentlyCreated(a.createdAt || a.date, a.id, 5);
      const bRecent = isRecentlyCreated(b.createdAt || b.date, b.id, 5);
      if (aRecent && !bRecent) return -1;
      if (!aRecent && bRecent) return 1;

      if (batchSortBy === 'newest') {
        const dateA = new Date(a.createdAt || a.date).getTime() || 0;
        const dateB = new Date(b.createdAt || b.date).getTime() || 0;
        if (dateA !== dateB) return dateB - dateA;
        return (b.id || '').localeCompare(a.id || '');
      }
      if (batchSortBy === 'oldest') {
        const dateA = new Date(a.createdAt || a.date).getTime() || 0;
        const dateB = new Date(b.createdAt || b.date).getTime() || 0;
        if (dateA !== dateB) return dateA - dateB;
        return (a.id || '').localeCompare(b.id || '');
      }
      if (batchSortBy === 'batchId-asc' || batchSortBy === 'id-asc') {
        return (a.batchId || '').localeCompare(b.batchId || '', undefined, { numeric: true });
      }
      if (batchSortBy === 'batchId-desc') {
        return (b.batchId || '').localeCompare(a.batchId || '', undefined, { numeric: true });
      }
      if (batchSortBy === 'sku-asc') {
        return (a.sku || '').localeCompare(b.sku || '');
      }
      if (batchSortBy === 'sku-desc') {
        return (b.sku || '').localeCompare(a.sku || '');
      }
      if (batchSortBy === 'brand-asc') {
        return (a.brand || '').localeCompare(b.brand || '');
      }
      if (batchSortBy === 'qty-desc') {
        return (Number(b.qty) || 0) - (Number(a.qty) || 0);
      }
      if (batchSortBy === 'qty-asc') {
        return (Number(a.qty) || 0) - (Number(b.qty) || 0);
      }
      return 0;
    });

    return list;
  }, [batches, batchSearch, batchFilterStatus, batchSortBy, isSuperAdmin, managedBrandNameSet]);

  const currentBatches = React.useMemo(() => {
    const start = (currentPage - 1) * batchPerPage;
    return filteredAndSortedBatches.slice(start, start + batchPerPage);
  }, [filteredAndSortedBatches, currentPage, batchPerPage]);
  const totalPages = Math.ceil(filteredAndSortedBatches.length / batchPerPage) || 1;
  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  // Memoized calculations for Brand Table (Top level to adhere to React Hook rules)
  const filteredBrands = React.useMemo(() => {
    const q = brandSearch.toLowerCase().trim();
    const matched = brands.filter(b => {
      // PEMILIK BRAND HANYA BISA MELIHAT BRAND YANG DIKELOLA
      if (!isSuperAdmin) {
        const matchId = managedBrandIdSet.has(b.id);
        const matchName = managedBrandNameSet.has((b.name || '').trim().toLowerCase());
        if (!matchId && !matchName) return false;
      }

      const matchSearch = !q || 
        b.name.toLowerCase().includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q));
      
      const matchStatus = brandFilterStatus === 'all' || b.status === brandFilterStatus;

      return matchSearch && matchStatus;
    });

    // Pengurutan brand sesuai pilihan
    return [...matched].sort((a, b) => {
      if (brandSortBy === 'newest') {
        const aRecent = isRecentlyCreated(a.createdAt, a.id, 5);
        const bRecent = isRecentlyCreated(b.createdAt, b.id, 5);
        if (aRecent && !bRecent) return -1;
        if (!aRecent && bRecent) return 1;
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtB - dtA;
      }
      if (brandSortBy === 'oldest') {
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtA - dtB;
      }
      if (brandSortBy === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (brandSortBy === 'name-desc') {
        return b.name.localeCompare(a.name);
      }
      return 0;
    });
  }, [brands, brandSearch, brandFilterStatus, brandSortBy, isSuperAdmin, managedBrandIdSet, managedBrandNameSet]);

  const totalBrandPages = Math.ceil(filteredBrands.length / brandPerPage) || 1;
  const currentBrands = React.useMemo(() => {
    const start = (brandPage - 1) * brandPerPage;
    return filteredBrands.slice(start, start + brandPerPage);
  }, [filteredBrands, brandPage, brandPerPage]);


  // Memoized calculations for Users Table (Top level to adhere to React Hook rules)
  const filteredUsers = React.useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    const qUsername = q.replace(/^@+/, '');
    const matched = users.filter(u => {
      const matchSearch = !q || 
        u.name.toLowerCase().includes(q) ||
        (u.username && u.username.toLowerCase().includes(qUsername)) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q);
      
      const matchRole = userFilterRole === 'all' || u.role === userFilterRole;
      return matchSearch && matchRole;
    });

    return [...matched].sort((a, b) => {
      if (currentUser) {
        if (a.id === currentUser.id) return -1;
        if (b.id === currentUser.id) return 1;
      }
      if (userSortBy === 'newest') {
        const aRecent = isRecentlyCreated(a.createdAt, a.id, 5);
        const bRecent = isRecentlyCreated(b.createdAt, b.id, 5);
        if (aRecent && !bRecent) return -1;
        if (!aRecent && bRecent) return 1;
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtB - dtA;
      }
      if (userSortBy === 'oldest') {
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtA - dtB;
      }
      if (userSortBy === 'name-asc') {
        return a.name.localeCompare(b.name);
      }
      if (userSortBy === 'name-desc') {
        return b.name.localeCompare(a.name);
      }
      if (userSortBy === 'role-asc') {
        return a.role.localeCompare(b.role);
      }
      return 0;
    });
  }, [users, userSearch, userFilterRole, userSortBy, currentUser]);

  const totalUserPages = Math.ceil(filteredUsers.length / userPerPage) || 1;
  const currentUsers = React.useMemo(() => {
    const start = (userPage - 1) * userPerPage;
    return filteredUsers.slice(start, start + userPerPage);
  }, [filteredUsers, userPage, userPerPage]);

  const rolesInUse = React.useMemo(() => {
    return Array.from(new Set(users.map(u => u.role))).filter(Boolean);
  }, [users]);

  // Memoized calculations for SKU / Produk Table
  const filteredProducts = React.useMemo(() => {
    const q = skuSearch.toLowerCase().trim();
    const matched = products.filter(p => {
      if (!isProductBrandAvailable(p)) return false;

      // PEMILIK BRAND HANYA BISA MELIHAT DATA PRODUK DARI BRAND YANG DIKELOLA
      if (!isSuperAdmin) {
        const matchId = p.brandId && managedBrandIdSet.has(p.brandId);
        const matchName = managedBrandNameSet.has((p.brandName || '').trim().toLowerCase());
        if (!matchId && !matchName) return false;
      }

      const matchSearch = !q ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.brandName && p.brandName.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q));

      const matchBrand = skuFilterBrand === 'all' || 
        p.brandId === skuFilterBrand || 
        (p.brandName && p.brandName.toLowerCase() === skuFilterBrand.toLowerCase());

      return matchSearch && matchBrand;
    });

    return [...matched].sort((a, b) => {
      if (skuSortBy === 'newest') {
        const aRecent = isRecentlyCreated(a.createdAt, a.id, 5);
        const bRecent = isRecentlyCreated(b.createdAt, b.id, 5);
        if (aRecent && !bRecent) return -1;
        if (!aRecent && bRecent) return 1;
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtB - dtA;
      }
      if (skuSortBy === 'oldest') {
        const dtA = parseFlexibleDate(a.createdAt, a.id)?.getTime() || 0;
        const dtB = parseFlexibleDate(b.createdAt, b.id)?.getTime() || 0;
        return dtA - dtB;
      }
      if (skuSortBy === 'name-asc') {
        return (a.sku || '').localeCompare(b.sku || '');
      }
      if (skuSortBy === 'name-desc') {
        return (b.sku || '').localeCompare(a.sku || '');
      }
      if (skuSortBy === 'brand-asc') {
        return (a.brandName || '').localeCompare(b.brandName || '');
      }
      return 0;
    });
  }, [products, skuSearch, skuFilterBrand, skuSortBy, isSuperAdmin, managedBrandIdSet, managedBrandNameSet, activeBrandIdSet, activeBrandNameSet, trashCache, dbStatus]);

  const totalSkuPages = Math.ceil(filteredProducts.length / skuPerPage) || 1;
  const currentProducts = React.useMemo(() => {
    const start = (skuPage - 1) * skuPerPage;
    return filteredProducts.slice(start, start + skuPerPage);
  }, [filteredProducts, skuPage, skuPerPage]);

  const activeDropdownSku = products.find(p => p.id === openSkuDropdownId);

  const openDownloadModal = (batch: any) => {
    setOpenDropdownId(null);
    if (!canDownloadBatch) {
      triggerAlert(
        'Akses Ditolak',
        'Fitur unduh data batch hanya dapat diakses oleh Super Admin atau peran yang memiliki izin Unduh Data Batch.',
        'error'
      );
      return;
    }
    setBatchToDownload(batch);
    setIsDownloadModalOpen(true);
  };

  const handleDownloadPDF = async (templateOverride?: TagLayoutTemplate) => {
    if (!canDownloadBatch) {
      setIsDownloadModalOpen(false);
      triggerAlert(
        'Akses Ditolak',
        'Anda tidak memiliki izin untuk mengunduh lembar cetak PDF batch.',
        'error'
      );
      return;
    }
    if (!batchToDownload) return;
    const batch = batchToDownload;
    const template = templateOverride || activeTagTemplate;
    const gridInfo = computeSheetGrid(template);

    setIsDownloadModalOpen(false);
    setIsTagStudioOpen(false);
    setIsDownloadingLayout(true);
    triggerAlert(
      `Menyiapkan Lembar Cetak ${template.sheet.preset}`,
      `Mengambil seluruh data tag untuk batch "${batch.batchId}"...`,
      'info'
    );

    try {
      // 1. Ambil seluruh data tag dari database
      const data = await api.getAllBatchTags(batch.id);
      const tags = (data && data.tags) ? data.tags : [];
      if (tags.length === 0) {
        triggerAlert('Data Tag Kosong', 'Tidak ada data tag yang ditemukan untuk batch ini.', 'error');
        setIsDownloadingLayout(false);
        return;
      }

      triggerAlert(
        `Merender Layout PDF ${template.sheet.preset}`,
        `Menata ${tags.length} label (${template.sticker.widthMm}×${template.sticker.heightMm} mm · ${gridInfo.perPage}/hlm)...`,
        'info'
      );

      // 2. Muat generator PDF secara on-demand agar bundle awal tetap ringan
      const { generateCustomStickersPdf, saveFileWithNativePicker } = await import('./utils/pdfGenerator');
      const pdfBlob = await generateCustomStickersPdf(batch, tags, template);

      // 3. Nama file default
      const cleanBatchId = String(batch.batchId).trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
      const cleanSheet = String(template.sheet.preset).replace(/[^a-zA-Z0-9_-]/g, '');
      const defaultFileName = `Batch_${cleanBatchId}_Label_${template.sticker.widthMm}x${template.sticker.heightMm}_${cleanSheet}.pdf`;

      // 4. Buka dialog native file picker OS untuk memilih lokasi folder dan nama file
      const result = await saveFileWithNativePicker(
        pdfBlob,
        defaultFileName,
        'application/pdf',
        'pdf'
      );

      if (result.aborted) {
        triggerAlert('Batal Menyimpan', 'Penyimpanan file dibatalkan pengguna.', 'info');
      } else {
        triggerAlert(
          'Unduh Layout Selesai',
          `File "${result.fileName}" berhasil disimpan (${template.sticker.widthMm}×${template.sticker.heightMm} mm di kertas ${template.sheet.preset}).`,
          'success'
        );
      }
    } catch (err: any) {
      console.error('Gagal membuat file PDF:', err);
      triggerAlert('Gagal Mengunduh PDF', err?.message || 'Terjadi kesalahan saat memproses layout PDF.', 'error');
    } finally {
      setIsDownloadingLayout(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!canDownloadBatch) {
      setIsDownloadModalOpen(false);
      triggerAlert(
        'Akses Ditolak',
        'Anda tidak memiliki izin untuk mengekspor data tag batch.',
        'error'
      );
      return;
    }
    if (!batchToDownload) return;
    const batch = batchToDownload;
    setIsDownloadModalOpen(false);
    setIsDownloadingExcel(true);
    triggerAlert('Menyiapkan Data Spreadsheet', `Mengambil data tag batch "${batch.batchId}"...`, 'info');

    try {
      const data = await api.getAllBatchTags(batch.id);
      const tags = (data && data.tags) ? data.tags : [];
      if (tags.length === 0) {
        triggerAlert('Data Tag Kosong', 'Tidak ada data tag yang ditemukan untuk batch ini.', 'error');
        setIsDownloadingExcel(false);
        return;
      }

      const { generateTagsCsv, saveFileWithNativePicker } = await import('./utils/pdfGenerator');
      const csvBlob = generateTagsCsv(batch, tags);
      const cleanBatchId = String(batch.batchId).trim().replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
      const defaultFileName = `Batch_${cleanBatchId}_Data_Tag.csv`;

      const result = await saveFileWithNativePicker(
        csvBlob,
        defaultFileName,
        'text/csv',
        'csv'
      );

      if (result.aborted) {
        triggerAlert('Batal Menyimpan', 'Penyimpanan file dibatalkan pengguna.', 'info');
      } else {
        triggerAlert('Ekspor Berhasil', `File "${result.fileName}" berhasil disimpan.`, 'success');
      }
    } catch (err: any) {
      console.error('Gagal ekspor data tag:', err);
      triggerAlert('Gagal Ekspor Data', err?.message || 'Terjadi kesalahan saat mengekspor data tag.', 'error');
    } finally {
      setIsDownloadingExcel(false);
    }
  };

  const renderSidebarContent = (isMobile = false) => {
    // Komponen dinamis untuk menu item dengan dukungan sub-item menjorok
    const NavItem = ({ 
      id, 
      icon: Icon, 
      label,
      badgeCount
    }: { 
      id: string; 
      icon: any; 
      label: string;
      badgeCount?: number;
    }) => {
      const isSelected = activeMenu === id;
      const isMin = isSidebarMinimized && !isMobile;

      return (
        <a 
          href="#" 
          onClick={(e) => { 
            e.preventDefault(); 
            requestLeaveSkuPage(() => {
              setActiveMenu(id); 
              if (id === 'sku') setSkuSubView('list');
              if (id === 'users') setResetPasswordTarget(null);
              if (isMobile) setIsMobileMenuOpen(false); 
            });
          }} 
          className={`group flex items-center transition-all ${
            isMin 
              ? 'justify-center w-9 h-9 min-w-[36px] min-h-[36px] max-w-[36px] max-h-[36px] rounded-full aspect-square mx-auto p-0 shrink-0 relative' 
              : 'gap-3 rounded-full w-full px-4 py-2 text-xs sm:text-sm'
          } ${
            isSelected 
              ? 'bg-[#fcf7f3] dark:bg-zinc-800 text-[#c28e62] font-semibold border border-[#c28e62]/30 dark:border-zinc-700' 
              : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100/80 dark:hover:bg-zinc-800/60 hover:text-slate-900 dark:hover:text-zinc-100 font-medium'
          }`} 
          {...(isMin ? { 'data-tooltip': badgeCount && badgeCount > 0 ? `${label} (${badgeCount})` : label, 'data-tooltip-pos': 'right' } : {})}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 transition-colors">
            <Icon size={18} className={isSelected ? 'text-[#c28e62]' : 'text-slate-400 dark:text-zinc-500 group-hover:text-slate-700 dark:group-hover:text-zinc-300'} />
          </div>
          {isMin && badgeCount !== undefined && badgeCount > 0 && (
            <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-[#c28e62]" />
          )}
          {!isMin && (
            <div className="flex items-center justify-between gap-2 flex-1 min-w-0">
              <span className="truncate">
                {label}
              </span>
              {badgeCount !== undefined && badgeCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 tabular-nums shrink-0">
                  {badgeCount > 99 ? '99+' : badgeCount}
                </span>
              )}
            </div>
          )}
        </a>
      );
    };

    return (
      <div className="flex flex-col h-full bg-white dark:bg-zinc-900 overflow-hidden">
        {/* TOP HEADER LOGO */}
        <div className={`h-16 flex items-center border-b border-slate-200 dark:border-zinc-700 flex-shrink-0 relative ${isSidebarMinimized && !isMobile ? 'justify-center px-0' : 'px-5'}`}>
          <div className={`flex items-center gap-2 overflow-hidden w-full ${isSidebarMinimized && !isMobile ? 'justify-center px-0' : ''}`}>
            {isSidebarMinimized && !isMobile ? (
              <div 
                onClick={() => requestLeaveSkuPage(() => setActiveMenu('dashboard'))}
                className="cursor-pointer flex items-center justify-center hover:opacity-80 transition-opacity py-1 select-none"
              >
                <SumasEmblem className="h-7 w-auto object-contain" />
              </div>
            ) : (
              <div 
                onClick={() => requestLeaveSkuPage(() => setActiveMenu('dashboard'))}
                className="cursor-pointer py-1 flex items-center"
              >
                <SumasLogo className="h-7 w-auto object-contain" />
              </div>
            )}
          </div>
        </div>

        {/* SIDEBAR NAVIGATION ITEMS (SCROLLABLE INNER - RBAC DYNAMIC) */}
        <div className={`flex-1 overflow-y-auto overflow-x-hidden ${isSidebarMinimized && !isMobile ? 'px-1.5 flex flex-col items-center' : 'px-2.5'} py-2 space-y-1`}>
          {canAccessMenu(currentUser?.role, 'dashboard', rbacMatrix) && (
            <NavItem id="dashboard" icon={LayoutDashboard} label="Dashboard" />
          )}

          {/* MASTER DATA SECTION */}
          {(canAccessMenu(currentUser?.role, 'brand', rbacMatrix) ||
            canAccessMenu(currentUser?.role, 'category', rbacMatrix) ||
            canAccessMenu(currentUser?.role, 'sku', rbacMatrix) ||
            canAccessMenu(currentUser?.role, 'tag-qr', rbacMatrix)) && (
            <>
              {(!isSidebarMinimized || isMobile) && (
                <div className="pt-2 pb-0.5 px-3 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase truncate">
                    Master Data
                  </span>
                  <span className="w-6 h-px bg-slate-200 dark:bg-zinc-800"></span>
                </div>
              )}

              <div className={`space-y-1 ${isSidebarMinimized && !isMobile ? 'w-full flex flex-col items-center' : ''}`}>
                {canAccessMenu(currentUser?.role, 'brand', rbacMatrix) && (
                  <NavItem id="brand" icon={Building2} label={canViewAllBrands ? 'Brand / Merk' : 'Brand Dikelola'} />
                )}
                {canAccessMenu(currentUser?.role, 'category', rbacMatrix) && (
                  <NavItem id="category" icon={Layers} label="Kategori Produk" />
                )}
                {canAccessMenu(currentUser?.role, 'sku', rbacMatrix) && (
                  <NavItem id="sku" icon={Box} label="SKU Produk" />
                )}
                {canAccessMenu(currentUser?.role, 'tag-qr', rbacMatrix) && (
                  <NavItem id="tag-qr" icon={QrCode} label={canViewAllBrands ? 'Tag / QRCode' : 'Batch Tag'} />
                )}
              </div>
            </>
          )}

          {/* SISTEM & OPERASIONAL SECTION */}
          <>
            {(!isSidebarMinimized || isMobile) && (
              <div className="pt-2 pb-0.5 px-3 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 tracking-wider uppercase">
                  Sistem &amp; Log
                </span>
                <span className="w-6 h-px bg-slate-200 dark:bg-zinc-800"></span>
              </div>
            )}

            <div className={`space-y-1 ${isSidebarMinimized && !isMobile ? 'w-full flex flex-col items-center' : ''}`}>
              {canAccessMenu(currentUser?.role, 'scan', rbacMatrix) && (
                <NavItem id="scan" icon={Scan} label="Aktivitas Scan" />
              )}
              <NavItem
                id="users"
                icon={canViewUsers ? Users : User}
                label={canViewUsers ? 'Akun & Hak Akses' : 'Akun'}
              />
              {canAccessMenu(currentUser?.role, 'trash', rbacMatrix) && (
                <NavItem id="trash" icon={Trash2} label="Tempat Sampah" badgeCount={trashCount} />
              )}
              {canAccessMenu(currentUser?.role, 'settings', rbacMatrix) && (
                <NavItem id="settings" icon={Settings} label="Pengaturan" />
              )}
            </div>
          </>
        </div>

        {/* BOTTOM USER PROFILE CARD */}
        <div className="p-3 border-t border-slate-100 dark:border-zinc-800 flex-shrink-0 bg-white dark:bg-zinc-900">
          {isSidebarMinimized && !isMobile ? (
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={handleLogout}
                data-tooltip="Keluar"
                data-tooltip-pos="right"
                aria-label="Keluar dari akun"
                className="w-9 h-9 rounded-full text-slate-500 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:bg-rose-100 dark:active:bg-rose-950/60 flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="flex-1 min-w-0 flex items-center gap-2.5 px-2 py-1.5">
                {currentUser?.avatar ? (
                  <img 
                    src={currentUser.avatar} 
                    alt={currentUser.name} 
                    onError={(e) => {
                      const el = e.currentTarget;
                      el.onerror = null;
                      el.src = getInitialsAvatar(currentUser.name, currentUser.id || currentUser.email || currentUser.name);
                    }}
                    className="w-9 h-9 rounded-full object-cover flex-shrink-0 border border-[#c28e62]/40" 
                  />
                ) : (
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-xs flex-shrink-0 aspect-square overflow-hidden"
                    style={{ backgroundColor: getAvatarColorCss(currentUser?.id || currentUser?.email || currentUser?.name) }}
                  >
                    {getInitials(currentUser?.name, isSuperAdmin ? 'SA' : isBrandB2B ? 'SM' : 'RT')}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold truncate text-slate-700 dark:text-zinc-200">
                    {currentUser?.name || 'Memuat akun...'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium truncate mt-0.5">
                    {currentUser?.role || ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                data-tooltip="Keluar"
                data-tooltip-pos="top"
                aria-label="Keluar dari akun"
                className="p-2 rounded-full text-slate-400 dark:text-zinc-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer shrink-0"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Helper mendapatkan properti menu aktif untuk header dan konten
  const getActiveMenuDetails = () => {
    switch (activeMenu) {
      case 'dashboard': 
        return { 
          title: 'Dashboard',
          pageTitle: 'Monitoring Geolokasi & Scan',
          subtitle: 'Live Telemetri Pemindaian & Sebaran Tag',
          icon: LayoutDashboard 
        };
      case 'brand': 
        return { 
          title: 'Brand / Merk',
          pageTitle: 'Katalog Brand & Kepemilikan Tag',
          subtitle: 'Profil Brand Mitra & Sertifikasi Hak Milik',
          icon: Building2 
        };
      case 'category': 
        return { 
          title: 'Kategori Produk',
          pageTitle: 'Struktur Kategori Produk 3 Level',
          subtitle: 'Kategori Utama, Sub Kategori & Varian',
          icon: Layers 
        };
      case 'sku': 
        return { 
          title: 'SKU Produk',
          pageTitle: 'Master Katalog SKU Produk',
          subtitle: 'Registrasi Kode Barang & Spesifikasi',
          icon: Box 
        };
      case 'tag-qr': 
        return { 
          title: 'Tag / QRCode',
          pageTitle: 'Penerbitan Batch Tag & Serial QR',
          subtitle: 'Generasi Batch, Alokasi & Verifikasi',
          icon: QrCode 
        };
      case 'scan': 
        return { 
          title: 'Aktivitas Scan',
          pageTitle: 'Log Pemantauan Aktivitas Scan',
          subtitle: 'Telemetri Scan & Deteksi Anomali',
          icon: Scan 
        };
      case 'users': 
        return { 
          title: canViewUsers ? 'Akun Pengguna' : 'Akun',
          pageTitle: canViewUsers ? 'Kelola Akun & Hak Akses Pengguna' : 'Profil Akun & Keamanan',
          subtitle: canViewUsers ? 'Daftar Pengguna, Pembagian Peran & Profil Akun' : 'Kelola Informasi Akun & Kata Sandi',
          icon: canViewUsers ? Users : User 
        };
      case 'trash':
        return {
          title: 'Tempat Sampah',
          pageTitle: 'Tempat Sampah (Pemulihan 30 Hari)',
          subtitle: 'Pulihkan Item Terhapus atau Hapus Permanen',
          icon: Trash2
        };
      case 'settings': 
        return { 
          title: 'Pengaturan',
          pageTitle: 'Konfigurasi Sistem & Keamanan',
          subtitle: 'Preferensi Aplikasi & Kebijakan Proteksi',
          icon: Settings 
        };
      default: 
        return { 
          title: 'Tag / QRCode',
          pageTitle: 'Penerbitan Batch Tag & Serial QR',
          subtitle: 'Manajemen Batch Tag Fisik & Serial QR',
          icon: QrCode 
        };
    }
  };

  const activeDetails = getActiveMenuDetails();
  const ActiveIcon = activeDetails.icon;

  const renderDashboardContent = () => {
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
      : new Set(brandPoints.map(p => p.city)).size;

    const totalLocationsCount = isSuperAdmin 
      ? (dashboardStats?.totalScanPoints ?? scanStats?.totalLocations ?? 0)
      : brandPoints.length;

    const validCount = isSuperAdmin 
      ? (scanStats?.valid ?? dashboardStats?.validScans ?? 0)
      : brandPoints.filter(p => p.status === 'valid').length;

    const repeatedCount = isSuperAdmin 
      ? (scanStats?.repeated ?? 0)
      : brandPoints.filter(p => p.status === 'repeated').length;

    const suspiciousCount = isSuperAdmin 
      ? (scanStats?.suspicious ?? 0)
      : brandPoints.filter(p => p.status === 'suspicious').length;

    return (
      <div 
        className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
        onScroll={() => { if(openDropdownId) setOpenDropdownId(null); }}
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
                {distinctCitiesCount} <span className="text-base sm:text-lg font-semibold text-slate-500 dark:text-zinc-400">Kota</span>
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
                {validCount} <span className="text-base sm:text-lg font-semibold text-slate-600 dark:text-zinc-300">Asli</span>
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
          <ScanActivityChart brandFilter={!isSuperAdmin && managedBrands.length === 1 ? managedBrands[0].name : undefined} />

          {/* 2. MAPS DENGAN POIN-POIN LOKASI SCAN (LEAFLET + OPENSTREETMAP) */}
          <ScanLocationMap points={brandPoints} />



        </div>
      </div>
    );
  };

  // ==========================================
  // RENDER HALAMAN BRAND (MASTER BRAND & OWNER CRUD)
  // ==========================================
  const renderBrandContent = () => {
    return (
      <div 
        className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
        onScroll={() => { 
          if(openDropdownId) setOpenDropdownId(null); 
          if(openBrandDropdownId) setOpenBrandDropdownId(null);
        }}
      >
        <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
          {/* TOP STATUS BAR / HEADER BRAND (SIMPLE) */}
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
                onClick={handleOpenCreateBrand}
                className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
              >
                <span>Tambah Brand / Merk</span>
              </button>
            )}
          </div>

          {/* BRAND TABLE & CONTROLS (TERPADU DALAM SATU CARD SEPERTI TABEL SCAN) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
            {/* Filter & Pencarian Bar */}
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

              {/* Controls Pengurutan & Filter Brand */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Dropdown Sort By Brand (Tanpa Pencarian) */}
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

                {/* Dropdown Custom Semua Status (Tanpa Pencarian) */}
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
                      { value: 'Nonaktif', label: 'Nonaktif' }
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Reset filter button if active (seperti di halaman tag qrcode) */}
            {(brandSearch || brandFilterStatus !== 'all' || brandSortBy !== 'newest') && (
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

            {/* BRAND TABLE DISPLAY */}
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
                      {/* KOLOM 1: LOGO & NAMA BRAND */}
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          {brand.logo ? (
                            <img 
                              src={brand.name.toLowerCase() === 'sumas' && (!brand.logo || brand.logo.includes('541888946425') || brand.logo.includes('logo_vertikal')) ? '/assets/brand/logo_horizontal.svg' : brand.logo} 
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
                                  handleOpenDetailBrand(brand);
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

                      {/* KOLOM 2: AKUN PENGGUNA TERHUBUNG */}
                      <td className="px-5 py-3.5">
                        {(() => {
                          const hasOwner = Boolean(brand.ownerId && brand.ownerName !== 'Belum Ditentukan');
                          const linkedUser = hasOwner ? users.find(u => u.id === brand.ownerId) : null;
                          const ownerDisplayName = linkedUser ? linkedUser.name : brand.ownerName;
                          const ownerDisplayRole = linkedUser ? linkedUser.role : (brand.ownerRole || 'Brand Owner');
                          const ownerAvatar = linkedUser?.avatar;

                          if (!hasOwner) {
                            return (
                              <span className="text-xs text-slate-400 dark:text-zinc-500">
                                Belum ditautkan
                              </span>
                            );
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
                                    el.src = getInitialsAvatar(ownerDisplayName, linkedUser?.id || linkedUser?.email || ownerDisplayName);
                                  }}
                                  className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-zinc-700 flex-shrink-0" 
                                />
                              ) : (
                                <div
                                  className="w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs flex-shrink-0"
                                  style={{ backgroundColor: getAvatarColorCss(linkedUser?.id || linkedUser?.email || ownerDisplayName) }}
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
                                      handleOpenDetailUser(linkedUser);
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
                                <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                                  {ownerDisplayRole}
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </td>

                      {/* KOLOM 3: SKU PRODUK (JUMLAH PRODUK TERDAFTAR OLEH BRAND) */}
                      <td className="px-5 py-3.5">
                        {(() => {
                          const productList = getBrandProductList(brand.name);
                          return (
                            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm">
                              <Box size={14} className="text-[#c28e62]" />
                              <span>{productList.length} <span className="font-normal text-slate-400 dark:text-zinc-500 text-xs">SKU Terdaftar</span></span>
                            </div>
                          );
                        })()}
                      </td>

                      {/* KOLOM 4: JENIS BISNIS (B2B / RETAIL) */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <BusinessTypeBadge type={brand.businessType} brandName={brand.name} size="sm" />
                      </td>

                      {/* KOLOM 5: STATUS OPERASIONAL (KONSISTEN: AKTIF / NONAKTIF) */}
                      <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={!canManageBrands}
                          onClick={() => { if (canManageBrands) handleToggleBrandStatus(brand); }}
                          data-tooltip={canManageBrands ? (brand.status === 'Nonaktif' ? 'Klik untuk Aktifkan Brand' : 'Klik untuk Nonaktifkan Brand') : 'Akses Baca Saja'}
                          data-tooltip-pos="top"
                          className={`relative inline-flex items-center select-none transition-transform ${canManageBrands ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'}`}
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

                      {/* KOLOM 6: AKSI (BUTTON 3-DOTS PERSIS SEPERTI DI HALAMAN TAG/QRCODE) */}
                      <td className="px-5 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className={`relative inline-block transition-opacity duration-150 ${
                          openBrandDropdownId === brand.id 
                            ? 'opacity-100 pointer-events-auto' 
                            : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/brand:opacity-100 lg:group-hover/brand:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
                        }`}>
                          <button 
                            type="button"
                            data-dropdown-trigger="true"
                            aria-label="Opsi Brand"
                            onMouseEnter={(e) => openBrandDropdownMenu(e.currentTarget, brand.id, true)}
                            onMouseLeave={() => scheduleCloseActionDropdowns()}
                            onClick={(e) => toggleBrandDropdownMenu(e, brand.id)}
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

                    {currentBrands.length === 0 && (() => {
                      const isBrandFiltered = Boolean(brandSearch || brandFilterStatus !== 'all' || brandSortBy !== 'newest');
                      return (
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
                          onAction={canManageBrands ? handleOpenCreateBrand : undefined}
                          hint={!isBrandFiltered && !canManageBrands ? 'Hubungi Super Admin untuk mendaftarkan brand baru.' : undefined}
                        />
                      );
                    })()}
                </tbody>
              </table>
            </div>

            {/* HIGH-PERFORMANCE PAGINATION CONTROLS */}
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

  // ==========================================
  // RENDER HALAMAN USERS (USERS & ROLES CRUD)
  // ==========================================
  const renderUsersContent = () => {
    if (!canViewUsers) {
      return (
        <ProfileAccountPage
          user={currentUser}
          onSave={handleSaveOwnProfile}
          onCheckUsername={(username) => api.checkUsername(username, currentUser?.id)}
        />
      );
    }

    if (resetPasswordTarget && canManageUsers) {
      const liveUser =
        users.find(
          (u) =>
            (resetPasswordTarget.user.id && u.id === resetPasswordTarget.user.id) ||
            (resetPasswordTarget.user.email &&
              u.email.toLowerCase() === resetPasswordTarget.user.email.toLowerCase())
        ) || resetPasswordTarget.user;

      return (
        <ResetPasswordPage
          user={liveUser}
          requestContext={resetPasswordTarget.requestContext}
          onBack={() => setResetPasswordTarget(null)}
          onPasswordSaved={handleSaveResetPasswordFromPage}
          onAlert={triggerAlert}
        />
      );
    }

    return (
      <div 
        className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
        onScroll={() => { 
          if(openDropdownId) setOpenDropdownId(null); 
          if(openBrandDropdownId) setOpenBrandDropdownId(null);
          if(openUserDropdownId) setOpenUserDropdownId(null);
        }}
      >
        <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
          {/* TOP STATUS BAR / HEADER USERS (KONSISTEN DENGAN SEMUA HALAMAN LAIN) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                <Users size={16} />
              </div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                Kelola Akun &amp; Hak Akses Pengguna
              </h2>
            </div>

            {usersSubTab === 'list' ? (
              canManageUsers ? (
                <button
                  type="button"
                  onClick={handleOpenCreateUser}
                  className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
                >
                  <span>Tambah Pengguna</span>
                </button>
              ) : null
            ) : isAdminRole ? (
              <div className="flex flex-wrap items-center justify-end gap-2.5 w-full sm:w-auto">
                {rbacHasChanges && (
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-medium whitespace-nowrap w-full sm:w-auto">
                    Belum disimpan
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetRbacDefaults}
                  disabled={isSavingRbac || isRbacAtDefaults}
                  className="flex-1 sm:flex-none h-10 px-4 sm:px-5 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
                >
                  <span>Reset Default</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveRbacMatrix}
                  disabled={!rbacHasChanges || isSavingRbac}
                  className="flex-1 sm:flex-none h-10 px-4 sm:px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
                >
                  <span>{isSavingRbac ? 'Menyimpan...' : 'Simpan Hak Akses'}</span>
                </button>
              </div>
            ) : (
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 px-3 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700">
                Mode Baca Saja · Khusus Super Admin
              </span>
            )}
          </div>

          {/* UNIFIED CARD: TAB SWITCHER BERGAYA UNDERLINE (KONSISTEN DENGAN TAMBAH SKU) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
            {/* TAB HEADER BAR */}
            <div className="px-2 sm:px-3 h-14 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div
                className="flex items-center gap-1 sm:gap-3 overflow-x-auto scrollbar-none h-full"
                role="tablist"
                aria-label="Navigasi Daftar Pengguna dan Matriks Hak Akses"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={usersSubTab === 'list'}
                  onClick={() => setUsersSubTab('list')}
                  className={`h-full px-3 sm:px-4 text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c28e62]/40 ${
                    usersSubTab === 'list'
                      ? 'border-[#c28e62] text-[#c28e62] font-bold'
                      : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <Users size={15} />
                  <span>Daftar Pengguna</span>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      usersSubTab === 'list'
                        ? 'text-[#c28e62]/80'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    ({users.length})
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={usersSubTab === 'rbac'}
                  onClick={() => setUsersSubTab('rbac')}
                  className={`h-full px-3 sm:px-4 text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-2 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c28e62]/40 ${
                    usersSubTab === 'rbac'
                      ? 'border-[#c28e62] text-[#c28e62] font-bold'
                      : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 hover:border-slate-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <ShieldCheck size={15} />
                  <span>Matriks Hak Akses</span>
                  {rbacHasChanges && isAdminRole && (
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      · Diubah
                    </span>
                  )}
                </button>
              </div>
            </div>

            {usersSubTab === 'rbac' ? (
              <RolePermissionsPanel
                draft={rbacDraft}
                changedKeys={rbacChangedKeys}
                canManage={isAdminRole}
                roleUserCounts={roleUserCounts}
                onTogglePermission={handleToggleRbacPermission}
                onToggleGroup={handleToggleRbacGroup}
                onDiscardChanges={handleDiscardRbacChanges}
              />
            ) : (
            <>
            {/* Filter & Pencarian Bar */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                <input
                  type="text"
                  placeholder="Cari nama, username, email, atau peran..."
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                />
                {userSearch && (
                  <button
                    onClick={() => {
                      setUserSearch('');
                      setUserPage(1);
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Controls Pengurutan & Filter Peran User */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Dropdown Sort By User (Tanpa Pencarian) */}
                <div className="w-full sm:w-auto min-w-[150px] sm:min-w-[170px]">
                  <CustomSelect
                    value={userSortBy}
                    onChange={(val) => {
                      setUserSortBy(val);
                      setUserPage(1);
                    }}
                    placeholder="Urutkan Pengguna"
                    searchable={false}
                    buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                    options={[
                      { value: 'newest', label: 'Terbaru' },
                      { value: 'oldest', label: 'Terlama' },
                      { value: 'name-asc', label: 'Nama (A - Z)' },
                      { value: 'name-desc', label: 'Nama (Z - A)' },
                      { value: 'role-asc', label: 'Hak Akses (A - Z)' },
                    ]}
                  />
                </div>

                <div className="w-full sm:w-auto min-w-[160px] sm:min-w-[180px]">
                  <CustomSelect
                    value={userFilterRole}
                    onChange={(val) => {
                      setUserFilterRole(val);
                      setUserPage(1);
                    }}
                    placeholder="Semua Role"
                    searchable={false}
                    buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                    options={[
                      { value: 'all', label: `Semua Role (${users.length})` },
                      ...rolesInUse.map(r => ({ value: r, label: r }))
                    ]}
                  />
                </div>
              </div>
            </div>

            {/* Reset filter button if active (seperti di halaman tag qrcode) */}
            {(userSearch || userFilterRole !== 'all' || userSortBy !== 'newest') && (
              <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-zinc-400">
                  Menampilkan hasil filter: <strong className="text-slate-800 dark:text-zinc-200">{filteredUsers.length}</strong> pengguna
                  {userSearch && <span> untuk kata kunci "{userSearch}"</span>}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setUserSearch('');
                    setUserFilterRole('all');
                    setUserSortBy('newest');
                    setUserPage(1);
                  }}
                  className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer"
                >
                  Reset Filter
                </button>
              </div>
            )}

            {/* USERS TABLE */}
            <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap min-w-[640px]">
                <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] select-none">
                  <tr>
                    <th className="px-5 py-3.5">Pengguna</th>
                    <th className="px-5 py-3.5">Hak Akses</th>
                    <th className="px-5 py-3.5">Brand Dikelola</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-slate-700 dark:text-zinc-300">
                  {currentUsers.map((user) => {
                    return (
                      <tr 
                        key={user.id} 
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 56px' }}
                        className="group/user hover:bg-slate-50/80 dark:hover:bg-zinc-800/60 transition-colors"
                      >
                        {/* KOLOM 1: PENGGUNA (AVATAR, NAMA & EMAIL DI BAWAHNYA) */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            {user.avatar ? (
                              <img 
                                src={user.avatar} 
                                alt={user.name} 
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  el.onerror = null;
                                  el.src = getInitialsAvatar(user.name, user.id || user.email || user.name);
                                }}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-zinc-700 flex-shrink-0" 
                              />
                            ) : (
                              <div
                                className="w-10 h-10 rounded-full text-white flex items-center justify-center font-bold text-xs sm:text-sm flex-shrink-0 shadow-xs"
                                style={{ backgroundColor: getAvatarColorCss(user.id || user.email || user.name) }}
                              >
                                {getInitials(user.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenDetailUser(user)}
                                  className="font-bold text-slate-800 dark:text-zinc-100 hover:text-[#c28e62] hover:underline cursor-pointer text-left truncate"
                                >
                                  {user.name}
                                </button>
                                {currentUser && user.id === currentUser.id ? (
                                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#c28e62]/15 text-[#c28e62] border border-[#c28e62]/30 flex-shrink-0">
                                    Anda
                                  </span>
                                ) : (
                                  <NewBadge date={user.createdAt} id={user.id} />
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-slate-500 dark:text-zinc-400 font-medium text-[11px] sm:text-xs mt-0.5 flex-wrap">
                                {user.username && (
                                  <span className="inline-flex items-center font-mono text-[#a67346] dark:text-[#d4a379] font-semibold truncate">
                                    @{user.username}
                                  </span>
                                )}
                                {user.username && <span className="text-slate-300 dark:text-zinc-600">•</span>}
                                <span className="inline-flex items-center gap-1 truncate">
                                  <Mail size={12} className="text-slate-400 flex-shrink-0" />
                                  <span className="truncate">{user.email}</span>
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* KOLOM 2: HAK AKSES */}
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                            user.role === 'Super Admin'
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                              : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                          }`}>
                            <UserCheck size={13} />
                            <span>{user.role}</span>
                          </span>
                        </td>

                        {/* KOLOM 3: BRAND DIKELOLA */}
                        <td className="px-5 py-3.5">
                          {(() => {
                            const userBrands = brands.filter(b => b.ownerId === user.id);
                            if (userBrands.length === 0) {
                              return (
                                <span className="inline-flex items-center gap-1 text-slate-400 dark:text-zinc-500 text-xs italic">
                                  <span>Tidak mengelola brand</span>
                                </span>
                              );
                            }
                            return (
                              <div className="flex flex-wrap items-center gap-1.5 max-w-[320px]">
                                {userBrands.map((b) => (
                                  <button 
                                    key={b.id}
                                    type="button"
                                    onClick={() => handleOpenDetailBrand(b)}
                                    className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] hover:text-[#c28e62] cursor-pointer transition-colors"
                                  >
                                    <span>{b.name}</span>
                                  </button>
                                ))}
                              </div>
                            );
                          })()}
                        </td>

                        {/* KOLOM 4: STATUS (KONSISTEN: AKTIF / NONAKTIF) */}
                        <td className="px-5 py-3.5">
                          {(() => {
                            const isSelfAccount = Boolean(currentUser && user.id === currentUser.id);
                            const isProtectedAdmin = !isAdminRole && normalizeRole(user.role) === 'Super Admin';
                            const canToggleThisUser = canManageUsers && !isProtectedAdmin && !(isSelfAccount && (user.status || 'Aktif') === 'Aktif');
                            return (
                              <button
                                type="button"
                                disabled={!canToggleThisUser}
                                onClick={() => { if (canToggleThisUser) handleToggleUserStatus(user); }}
                                data-tooltip={
                                  !canManageUsers
                                    ? 'Akses Baca Saja'
                                    : isProtectedAdmin
                                      ? 'Akun Super Admin dilindungi'
                                      : isSelfAccount
                                        ? 'Akun aktif Anda tidak dapat dinonaktifkan sendiri'
                                        : (user.status || 'Aktif') === 'Nonaktif'
                                          ? 'Klik untuk Aktifkan Akun'
                                          : 'Klik untuk Nonaktifkan Akun'
                                }
                                data-tooltip-pos="top"
                                className={`relative inline-flex items-center select-none transition-transform ${
                                  !canToggleThisUser
                                    ? 'cursor-not-allowed opacity-85'
                                    : 'cursor-pointer hover:scale-105 active:scale-95'
                                }`}
                              >
                                {(user.status || 'Aktif') === 'Nonaktif' ? (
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
                            );
                          })()}
                        </td>

                        {/* KOLOM 5: AKSI (3-DOTS) */}
                        <td className="px-5 py-3.5 text-right">
                          <div className={`relative inline-block transition-opacity duration-150 ${
                            openUserDropdownId === user.id 
                              ? 'opacity-100 pointer-events-auto' 
                              : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/user:opacity-100 lg:group-hover/user:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
                          }`}>
                            <button 
                              type="button"
                              data-dropdown-trigger="true"
                              aria-label="Opsi Pengguna"
                              onMouseEnter={(e) => openUserDropdownMenu(e.currentTarget, user.id, true)}
                              onMouseLeave={() => scheduleCloseActionDropdowns()}
                              onClick={(e) => toggleUserDropdownMenu(e, user.id)}
                              className={`p-2 rounded-full transition-colors cursor-pointer ${
                                openUserDropdownId === user.id 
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

                  {currentUsers.length === 0 && (() => {
                    const isUserFiltered = Boolean(userSearch || userFilterRole !== 'all' || userSortBy !== 'newest');
                    return (
                      <TableEmptyRow
                        colSpan={5}
                        icon={<Users size={22} className="stroke-[1.8]" />}
                        isFiltered={isUserFiltered}
                        title={isUserFiltered ? 'Tidak Ada Pengguna yang Cocok' : 'Belum Ada Pengguna Terdaftar'}
                        description={
                          isUserFiltered
                            ? 'Tidak ditemukan akun dengan filter atau kata kunci saat ini. Ubah pencarian atau reset filter.'
                            : 'Tambahkan akun pengguna pertama untuk mengelola operasional brand dan hak akses sistem.'
                        }
                        onResetFilter={() => {
                          setUserSearch('');
                          setUserFilterRole('all');
                          setUserSortBy('newest');
                          setUserPage(1);
                        }}
                        actionLabel={canManageUsers ? 'Tambah Pengguna Baru' : undefined}
                        onAction={canManageUsers ? handleOpenCreateUser : undefined}
                      />
                    );
                  })()}
                </tbody>
              </table>
            </div>

            {/* HIGH-PERFORMANCE PAGINATION CONTROLS */}
            {filteredUsers.length > 0 && (
              <TablePagination
                currentPage={userPage}
                totalPages={totalUserPages}
                totalItems={filteredUsers.length}
                itemsPerPage={userPerPage}
                onPageChange={setUserPage}
                onItemsPerPageChange={(val) => {
                  setUserPerPage(val);
                  setUserPage(1);
                }}
                itemName="pengguna"
              />
            )}
            </>
            )}
          </div>
        </div>
      </div>
  );
};

  // ==========================================
  // RENDER HALAMAN SKU PRODUK (KATALOG MASTER)
  // ==========================================
  const renderSkuContent = () => {
    if (skuSubView === 'create' || skuSubView === 'edit') {
      return (
        <CreateSkuPage
          mode={skuSubView}
          initialData={skuSubView === 'edit' ? skuToEdit : null}
          brands={canViewAllBrands ? brands : managedBrands}
          categories={categories}
          existingProducts={products}
          onBack={() => {
            requestLeaveSkuPage(() => {
              setIsSkuFormDirty(false);
              setSkuSubView('list');
              setSkuToEdit(null);
            });
          }}
          onSave={skuSubView === 'edit' ? handleUpdateSkuFromPage : handleSaveNewSkuFromPage}
          onAlert={triggerAlert}
          onDirtyChange={setIsSkuFormDirty}
          onCategoriesUpdated={setCategories}
        />
      );
    }

    const isFilterActive = skuSearch || skuFilterBrand !== 'all' || skuSortBy !== 'newest';

    const scopedBrandList = canViewAllBrands ? brands : managedBrands;
    const brandFilterOptions = [
      { value: 'all', label: canViewAllBrands ? 'Semua Brand' : `Semua Brand (${scopedBrandList.length})` },
      ...scopedBrandList.map(b => ({ value: b.id, label: b.name }))
    ];

    const sortOptions = [
      { value: 'newest', label: 'Terbaru' },
      { value: 'oldest', label: 'Terlama' },
      { value: 'name-asc', label: 'Nama SKU (A - Z)' },
      { value: 'name-desc', label: 'Nama SKU (Z - A)' },
      { value: 'brand-asc', label: 'Nama Brand (A - Z)' }
    ];

    const connectedBrandsCount = new Set(products.map(p => p.brandName)).size;
    const totalBatchesCount = batches.length;
    const totalPhysicalTagsCount = batches.reduce((acc, b) => acc + (Number(b.qty) || 0), 0);

    return (
      <div 
        className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
        onScroll={() => { 
          if (openDropdownId) setOpenDropdownId(null); 
          if (openBrandDropdownId) setOpenBrandDropdownId(null);
          if (openUserDropdownId) setOpenUserDropdownId(null);
          if (openSkuDropdownId) setOpenSkuDropdownId(null);
        }}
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
                onClick={handleOpenCreateSku}
                className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
              >
                <span>Tambah SKU Produk</span>
              </button>
            )}
          </div>

          {/* SKU TABLE & CONTROLS (TERPADU DALAM SATU CARD SEPERTI TABEL SCAN) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
            {/* Filter & Pencarian Bar */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                <input
                  type="text"
                  placeholder="Cari SKU, brand, kategori, atau deskripsi..."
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

              {/* Controls Pengurutan & Filter Brand */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Filter Brand */}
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

                {/* Urutkan SKU */}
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

            {/* Reset Filter Button */}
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

            {/* SKU TABLE DISPLAY (RINGKAS, DATA PENTING DI DEPAN, CLEAN) */}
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
                          {/* KOLOM 1: SKU & NAMA PRODUK (DILENGKAPI FOTO 1:1 DI SAMPING KIRI NAMA PRODUK) */}
                          <td className="px-5 py-3.5 whitespace-normal">
                            <div 
                              onClick={() => handleOpenDetailSku(prod)}
                              className="min-w-0 flex items-center gap-3 cursor-pointer group/sku-name text-left"
                            >
                              {/* FOTO 1:1 PRODUK */}
                              <div className="w-10 h-10 rounded-xl overflow-hidden aspect-square shrink-0 bg-slate-100 dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-center group-hover/sku-name:border-[#c28e62]/50 transition-colors shadow-2xs">
                                {prod.image ? (
                                  <img 
                                    src={prod.image} 
                                    alt={prod.sku} 
                                    className="w-full h-full object-cover" 
                                  />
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

                          {/* KOLOM 2: BRAND / MERK */}
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                              <span>{prod.brandName}</span>
                            </span>
                          </td>

                          {/* KOLOM 3: KATEGORI (MENGAKOMODASI TEKS PANJANG & HIRARKI 3 LAYER) */}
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

                          {/* KOLOM 4: BATCH DAN TAG (1 KOLOM 2 BARIS DENGAN ICON QRCODE SEPERTI DI MENU TAG) */}
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                                <QrCode size={15} />
                              </div>
                              <div className="flex flex-col">
                                <span className="font-semibold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm">
                                  {linkedBatches.length} <span className="font-normal text-slate-500 dark:text-zinc-400 text-xs">Batch</span>
                                </span>
                                <span className="text-slate-500 dark:text-zinc-400 font-mono text-[11px] sm:text-xs mt-0.5">
                                  {totalTags.toLocaleString('id-ID')} <span className="font-sans">Tag Fisik</span>
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* KOLOM 5: AKSI */}
                          <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className={`relative inline-block transition-opacity duration-150 ${
                              openSkuDropdownId === prod.id 
                                ? 'opacity-100 pointer-events-auto' 
                                : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/sku:opacity-100 lg:group-hover/sku:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'
                            }`}>
                              <button 
                                type="button"
                                data-dropdown-trigger="true"
                                aria-label="Opsi SKU"
                                onMouseEnter={(e) => openSkuDropdownMenu(e.currentTarget, prod.id, true)}
                                onMouseLeave={() => scheduleCloseActionDropdowns()}
                                onClick={(e) => toggleSkuDropdownMenu(e, prod.id)}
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
                        isFiltered={Boolean(isFilterActive)}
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
                        onAction={canManageSku ? handleOpenCreateSku : undefined}
                        hint={!isFilterActive && !canManageSku ? 'Peran Anda tidak memiliki izin mendaftarkan SKU baru.' : undefined}
                      />
                    )}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION CONTROLS */}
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

  // ==========================================
  // RENDER HALAMAN AKTIVITAS SCAN (TELEMETRI & AUDIT)
  // ==========================================
  const renderScanContent = () => {
    // Dropdown opsi Brand dari scanPoints & master brands (mendukung multi-brand untuk Admin Brand)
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

    // Filter dan sort log scan telemetri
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
        if (!matchCity && !matchProv && !matchVenue && !matchBrand && !matchProduct && !matchBatch && !matchTag && !matchPin && !matchDevice && !matchAnomaly) {
          return false;
        }
      }
      return true;
    });

    // Helper parsing timestamp absolut (ISO-8601 maupun format Indonesia "29 Nov 2026, 10.00 WIB")
    const parseIndonesianDateTimeMs = (raw?: string | null): number | null => {
      if (!raw) return null;
      const s = String(raw).trim();
      if (!s) return null;

      if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
        const parsed = Date.parse(s);
        return Number.isFinite(parsed) ? parsed : null;
      }

      const monthMap: Record<string, string> = {
        jan: '01', januari: '01',
        feb: '02', februari: '02',
        mar: '03', maret: '03',
        apr: '04', april: '04',
        mei: '05', may: '05',
        jun: '06', juni: '06',
        jul: '07', juli: '07',
        agt: '08', aug: '08', agustus: '08',
        sep: '09', sept: '09', september: '09',
        okt: '10', oct: '10', oktober: '10',
        nov: '11', november: '11',
        des: '12', dec: '12', desember: '12',
      };

      const m = s.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[\s,]+(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?)?(?:\s*(WIB|WITA|WIT))?/i);
      if (m) {
        const day = m[1].padStart(2, '0');
        const mon = monthMap[m[2].toLowerCase()];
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
    };

    const isRelativeTimeLabel = (raw: string): boolean => {
      const s = raw.trim().toLowerCase();
      return (
        s.includes('baru saja') ||
        s.includes('just now') ||
        /\d+\s*(?:detik|dtk|menit|mnt|m|jam|j|hari|d)\s*(?:yang\s*)?lalu/.test(s)
      );
    };

    // Helper cerdas parsing waktu pemindaian terbaru (prioritaskan scanHistory ISO & latestTime agar akurat pada scan ulang maupun beda QR)
    const parseScanTimeScore = (item: any): number => {
      // 1. Prioritas tertinggi: scannedAtIso terbaru dari riwayat scan (akurat hingga detik untuk semua mode GPS/GeoIP & scan ulang)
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

      // 2. Format absolut pada latestTime (contoh: "29 Nov 2026, 10.00 WIB" atau ISO)
      const parsedLatestAbs = parseIndonesianDateTimeMs(rawLatest);
      if (parsedLatestAbs !== null) {
        return parsedLatestAbs;
      }

      // 3. Format relatif pada latestTime (data seed / label relatif)
      if (str.includes('baru saja') || str.includes('just now')) {
        return now;
      }

      const sMatch = str.match(/(\d+)\s*(?:detik|dtk)\s*(?:yang\s*)?lalu/);
      if (sMatch) {
        return now - parseInt(sMatch[1], 10) * 1000;
      }

      const mMatch = str.match(/(\d+)\s*(?:menit|mnt|m)\s*(?:yang\s*)?lalu/);
      if (mMatch) {
        return now - parseInt(mMatch[1], 10) * 60 * 1000;
      }

      const hMatch = str.match(/(\d+)\s*(?:jam|j)\s*(?:yang\s*)?lalu/);
      if (hMatch) {
        return now - parseInt(hMatch[1], 10) * 3600 * 1000;
      }

      const dMatch = str.match(/(\d+)\s*(?:hari|d)\s*(?:yang\s*)?lalu/);
      if (dMatch) {
        return now - parseInt(dMatch[1], 10) * 86400 * 1000;
      }

      // 4. Fallback: scannedAt berformat Indonesia pada riwayat scan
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

      // 5. Fallback terakhir: createdAt atau Date native
      if (item.createdAt) {
        const cd = new Date(item.createdAt).getTime();
        if (!isNaN(cd)) return cd;
      }
      if (rawLatest) {
        const dt = new Date(rawLatest).getTime();
        if (!isNaN(dt)) return dt;
      }

      return 0;
    };

    // Helper cerdas format tanggal dan jam scan terbaru (wajib tanggal dan jam WIB + waktu relatif yang bersih)
    const getScanDateTimeDisplay = (item: any) => {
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
    };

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
      // default 'newest': wajib urut berdasarkan pemindaian terbaru ke terlama
      return parseScanTimeScore(b) - parseScanTimeScore(a);
    });

    const totalPages = Math.ceil(sortedPoints.length / scanPerPage) || 1;
    const paginatedPoints = sortedPoints.slice((scanPage - 1) * scanPerPage, scanPage * scanPerPage);

    return (
      <div 
        className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
        onScroll={() => {
          if (openDropdownId) setOpenDropdownId(null);
        }}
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
                  fetchScanData();
                  triggerAlert('Diperbarui', 'Data telemetri pemindaian berhasil disinkronkan', 'success');
                }}
                disabled={isScanLoading}
                className="w-full sm:w-auto h-10 px-4 sm:px-5 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
              >
                <span>{isScanLoading ? 'Menyinkronkan...' : 'Segarkan Data'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!hasMapEverOpened) setHasMapEverOpened(true);
                  setIsScanMapOpen(!isScanMapOpen);
                }}
                className="w-full sm:w-auto h-10 px-4 sm:px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
              >
                <span>{isScanMapOpen ? 'Tutup Maps' : 'Buka Maps'}</span>
              </button>
            </div>
          </div>

          {/* ACCORDION PETA PERSEBARAN SCAN LIVE (SMOOTH FLUID ANIMATION) */}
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
                  <ScanLocationMap
                    points={sourcePoints}
                    isLoading={isScanLoading}
                    onClose={() => setIsScanMapOpen(false)}
                  />
                )}
              </div>
            </div>
          </div>

          {/* TABEL AKTIVITAS SCAN (KONSISTEN DENGAN TABEL LAIN) */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl overflow-hidden shadow-xs">
            {/* Filter & Pencarian Bar (Konsisten & Minimalis tanpa judul redundant) */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              {/* Search Bar */}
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

              {/* Controls Filter & Pengurutan */}
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Status Filter */}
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

                {/* Brand Filter */}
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

                {/* Sort Filter */}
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

            {/* Reset filter button if active (seperti di brand & sku) */}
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

            {/* Table Content (Ringkas, Rapi & Konsisten) */}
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
                            handleOpenScanDetail(item);
                          }}
                          onKeyDown={(e) => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleOpenScanDetail(item);
                            }
                          }}
                          className="group cursor-pointer hover:bg-slate-50/90 dark:hover:bg-zinc-800/70 focus-visible:outline-none focus-visible:bg-slate-50 dark:focus-visible:bg-zinc-800/80 transition-colors"
                        >
                          {/* 1. Waktu Scan */}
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

                          {/* 2. Tag / QRCode & PIN */}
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

                          {/* 3. Nama Produk & Brand (Tanpa Gambar, Maksimal 2 Baris) */}
                          <td className="px-5 py-3.5 whitespace-normal">
                            <div className="max-w-[240px] sm:max-w-[320px]">
                              <div 
                                className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm leading-snug line-clamp-2 break-words whitespace-normal" 
                                title={item.productType}
                              >
                                {item.productType}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1 text-[11px] sm:text-xs">
                                <span className="font-bold text-[#c28e62] uppercase tracking-wider text-xs">
                                  {item.brand}
                                </span>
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

                          {/* 4. Status & Jumlah Scan (Selaras dengan Penamaan di Peta) */}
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

                          {/* 5. Aksi: Button Bulat Icon Mata Saja (Desain Hover Samakan Button Aksi, Tooltip Persingkat Jelas) */}
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenScanDetail(item);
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
                  ) : (() => {
                    const isScanFiltered = Boolean(scanSearch || scanStatusFilter !== 'all' || scanBrandFilter !== 'all');
                    return (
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
                    );
                  })()}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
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

        {/* MODAL DETAIL RIWAYAT TELEMETRI & PETA TITIK LOKASI SCAN */}
        {isScanDetailModalOpen && (
          <Suspense fallback={null}>
            <ScanDetailModal
              isOpen={isScanDetailModalOpen}
              onClose={() => {
                setIsScanDetailModalOpen(false);
                setSelectedScanDetail(null);
              }}
              scan={selectedScanDetail}
              onTriggerAlert={triggerAlert}
            />
          </Suspense>
        )}
      </div>
    );
  };

  const availableCount = tagsAvailableCount || (activeBatch?.availableCount ?? currentTags.filter((t: any) => t.status === 'Tersedia').length);
  const usedCount = tagsUsedCount || (activeBatch?.usedCount ?? currentTags.filter((t: any) => t.status === 'Telah Digunakan').length);

  if (!isAuthChecked) {
    return <SplashScreen message="Memeriksa sesi autentikasi..." />;
  }

  if (!authUser) {
    return (
      <LoginPage
        isDarkMode={isDarkMode}
        onToggleTheme={toggleTheme}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="flex h-[100dvh] bg-[#f8fafc] dark:bg-black font-sans text-slate-800 dark:text-zinc-200 antialiased overflow-hidden">
      <CustomTooltipProvider />
      
      {/* DESKTOP / TABLET SIDEBAR */}
      <aside className={`bg-white dark:bg-zinc-900 border-r border-slate-200 dark:border-zinc-700 hidden md:flex flex-col flex-shrink-0 z-30 transition-all duration-300 relative ${isSidebarMinimized ? 'w-[76px] lg:w-[80px]' : 'w-[230px] lg:w-[250px] xl:w-[260px]'}`}>
        {renderSidebarContent(false)}
      </aside>

      {/* MOBILE DRAWER SIDEBAR */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-[1200] md:hidden flex animate-in fade-in duration-200">
          <div className="fixed inset-0 bg-slate-900/60 dark:bg-black/80 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}></div>
          <div className="relative bg-white dark:bg-zinc-900 w-[min(18rem,85vw)] h-full flex flex-col z-10 animate-in slide-in-from-left duration-300 border-r border-slate-200 dark:border-zinc-800">
            <button 
              type="button"
              aria-label="Tutup menu navigasi"
              onClick={() => setIsMobileMenuOpen(false)}
              className="absolute right-3 top-3.5 z-20 text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <X size={20} />
            </button>
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* TOP HEADER */}
        <header className="h-16 bg-white dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-700 flex items-center justify-between px-3.5 sm:px-6 lg:px-8 flex-shrink-0 z-30 gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Menu Toggle */}
            <button 
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden w-10 h-10 -ml-1.5 flex items-center justify-center text-slate-600 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 active:bg-slate-200/70 dark:active:bg-zinc-700 transition-colors cursor-pointer shrink-0"
            >
              <Menu size={22} />
            </button>

            {/* Laptop & Desktop Sidebar Toggle */}
            <button 
              type="button"
              aria-label={isSidebarMinimized ? "Perluas Sidebar" : "Persempit Sidebar"}
              onClick={() => setIsSidebarMinimized(prev => !prev)}
              className="hidden md:flex w-9 h-9 -ml-1 items-center justify-center text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 active:bg-slate-200/70 dark:active:bg-zinc-700 transition-colors cursor-pointer shrink-0"
              data-tooltip={isSidebarMinimized ? "Perluas Sidebar" : "Persempit Sidebar"}
              data-tooltip-pos="bottom"
            >
              <Menu size={19} />
            </button>

            <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-tight truncate">{activeDetails.title}</h1>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            {/* FITUR NOTIFIKASI (DI SEBELAH TOGGLE TEMA) */}
            <div className="relative">
              <button 
                ref={notifButtonRef}
                onClick={toggleNotificationPanel}
                className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border transition-all duration-300 flex items-center justify-center cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400/30 ${
                  isNotifOpen
                    ? 'border-slate-400 dark:border-zinc-500 bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100'
                    : 'border-slate-200/90 dark:border-zinc-700 bg-slate-50/80 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-700/60 hover:text-slate-900 dark:hover:text-zinc-100'
                }`}
                data-tooltip="Notifikasi"
                data-tooltip-pos="bottom"
                aria-label="Buka notifikasi sistem"
              >
                <Bell size={18} className="text-slate-700 dark:text-zinc-200" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[19px] h-[19px] px-1 rounded-full bg-rose-600 text-white font-black text-[10px] flex items-center justify-center border-2 border-white dark:border-zinc-900 animate-in zoom-in-75 duration-200">
                    {unreadNotifCount > 99 ? '99+' : unreadNotifCount}
                  </span>
                )}
              </button>
            </div>

            {/* TOGGLE TEMA SIANG & MALAM */}
            <button 
              onClick={(e) => toggleTheme(e)}
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-slate-200/90 dark:border-zinc-700 bg-slate-50/80 dark:bg-zinc-800/80 hover:bg-slate-100 dark:hover:bg-zinc-700/60 flex items-center justify-center overflow-hidden transition-all duration-500 focus:outline-none focus:ring-2 focus:ring-[#c28e62]/30 cursor-pointer"
              data-tooltip={isDarkMode ? "Mode Terang" : "Mode Gelap"}
              data-tooltip-pos="bottom"
              aria-label="Toggle tema siang dan malam"
            >
              <div className="relative w-5 h-5 flex items-center justify-center">
                {/* Ikon Matahari (Siang) */}
                <div 
                  className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-in-out ${
                    isDarkMode 
                      ? 'rotate-90 scale-0 opacity-0 text-amber-400' 
                      : 'rotate-0 scale-100 opacity-100 text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.35)]'
                  }`}
                >
                  <Sun size={19} className="stroke-[2.2]" />
                </div>

                {/* Ikon Bulan (Malam) */}
                <div 
                  className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-in-out ${
                    isDarkMode 
                      ? 'rotate-0 scale-100 opacity-100 text-indigo-300 drop-shadow-[0_0_8px_rgba(165,180,252,0.4)]' 
                      : '-rotate-90 scale-0 opacity-0 text-slate-400'
                  }`}
                >
                  <Moon size={18} className="stroke-[2.2]" />
                </div>
              </div>
            </button>
          </div>
        </header>

        {/* SCROLLABLE CONTENT */}
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center p-10">
              <div className="flex items-center gap-3 text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400">
                <span className="w-5 h-5 rounded-full border-2 border-[#c28e62]/30 border-t-[#c28e62] animate-spin" />
                <span>Memuat modul...</span>
              </div>
            </div>
          }
        >
        {activeMenu === 'tag-qr' ? (
          <div 
            className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300"
            onScroll={() => { if(openDropdownId) setOpenDropdownId(null) }}
          >
            <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
            
            {/* TOP STATUS BAR / HEADER TAG / QRCODE */}
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                  <QrCode size={16} />
                </div>
                <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                  Penerbitan Batch Tag &amp; Serial QR
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                {canEditTagLayout && (
                  <button
                    type="button"
                    onClick={handleOpenTagStudio}
                    className="w-full sm:w-auto h-10 px-4 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:border-[#c28e62] text-slate-700 dark:text-zinc-200 hover:text-[#c28e62] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95"
                  >
                    <Sliders size={15} />
                    <span>Layout Tag</span>
                  </button>
                )}

                {canCreateBatch && (
                  <button
                    type="button"
                    onClick={() => setIsCreateBatchModalOpen(true)}
                    className="w-full sm:w-auto h-10 px-5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap active:scale-95"
                  >
                    <span>Generate Batch Baru</span>
                  </button>
                )}
              </div>
            </div>

            {/* TABEL RIWAYAT BATCH (TERPADU DALAM SATU CARD SEPERTI TABEL SCAN) */}
            <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden shadow-xs">
              {/* SEARCH & SORT BY CONTROLS (HEADER CARD) */}
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-zinc-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                  <input
                    type="text"
                    placeholder="Cari Batch ID, SKU produk, brand, atau proyek..."
                    value={batchSearch}
                    onChange={(e) => {
                      setBatchSearch(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                  />
                  {batchSearch && (
                    <button
                      onClick={() => {
                        setBatchSearch('');
                        setCurrentPage(1);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Sort By & Filter Status Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Dropdown Sort By (Tanpa Pencarian) */}
                  <div className="w-full sm:w-auto min-w-[160px] sm:min-w-[190px]">
                    <CustomSelect
                      value={batchSortBy}
                      onChange={(val) => {
                        setBatchSortBy(val);
                        setCurrentPage(1);
                      }}
                      placeholder="Urutkan Batch"
                      searchable={false}
                      buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                      options={[
                        { value: 'newest', label: 'Terbaru (Tanggal Dibuat)' },
                        { value: 'oldest', label: 'Terlama (Tanggal Dibuat)' },
                        { value: 'batchId-asc', label: 'Batch ID (A - Z)' },
                        { value: 'batchId-desc', label: 'Batch ID (Z - A)' },
                        { value: 'sku-asc', label: 'Nama Produk (A - Z)' },
                        { value: 'sku-desc', label: 'Nama Produk (Z - A)' },
                        { value: 'brand-asc', label: 'Brand / Merk (A - Z)' },
                        { value: 'qty-desc', label: 'Jumlah Tag (Terbanyak)' },
                        { value: 'qty-asc', label: 'Jumlah Tag (Tersedikit)' }
                      ]}
                    />
                  </div>

                  {/* Dropdown Filter Status (Tanpa Pencarian) */}
                  <div className="w-full sm:w-auto min-w-[130px] sm:min-w-[150px]">
                    <CustomSelect
                      value={batchFilterStatus}
                      onChange={(val) => {
                        setBatchFilterStatus(val);
                        setCurrentPage(1);
                      }}
                      placeholder="Semua Status"
                      searchable={false}
                      buttonClassName="w-full bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-3.5 py-2 text-xs text-slate-700 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                      options={[
                        { value: 'all', label: `Semua Status (${batches.length})` },
                        { value: 'Aktif', label: `Aktif (${batches.filter(b => b.status === 'Aktif').length})` },
                        { value: 'Disuspend', label: `Disuspend (${batches.filter(b => b.status === 'Disuspend').length})` }
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* Reset filter button if active */}
              {(batchSearch || batchFilterStatus !== 'all' || batchSortBy !== 'newest') && (
                <div className="px-5 py-2.5 bg-slate-50/60 dark:bg-zinc-800/40 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-zinc-400">
                    Menampilkan hasil filter: <strong className="text-slate-800 dark:text-zinc-200">{filteredAndSortedBatches.length}</strong> batch
                    {batchSearch && <span> untuk kata kunci "{batchSearch}"</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBatchSearch('');
                      setBatchFilterStatus('all');
                      setBatchSortBy('newest');
                      setCurrentPage(1);
                    }}
                    className="text-xs text-[#c28e62] hover:underline font-semibold cursor-pointer"
                  >
                    Reset Filter
                  </button>
                </div>
              )}
              {batchSearch && (
                <div className="px-4 sm:px-6 py-2.5 border-b border-slate-100 dark:border-zinc-700 text-xs text-[#c28e62] font-medium bg-slate-50/60 dark:bg-zinc-800/40">
                  Hasil pencarian untuk "{batchSearch}"
                </div>
              )}
              
              <div className="overflow-x-auto scrollbar-thin">
                <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap min-w-[760px]">
                  <thead className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 font-semibold text-slate-500 dark:text-zinc-400 uppercase tracking-wider text-[11px] select-none">
                    <tr>
                      <th className="px-5 py-3.5">Batch ID &amp; Info</th>
                      <th className="px-5 py-3.5">Produk &amp; Brand</th>
                      <th className="px-5 py-3.5">Jumlah Tag</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-slate-700 dark:text-zinc-300">
                    {currentBatches.map((batch) => (
                      <tr 
                        key={batch.id} 
                        style={{ contentVisibility: 'auto', containIntrinsicSize: '0 56px' }}
                        className="group/row hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openDetailModal(batch)}
                              className="font-bold text-slate-800 dark:text-zinc-100 hover:text-[#c28e62] hover:underline cursor-pointer text-left transition-colors"
                            >
                              {batch.batchId}
                            </button>
                            <NewBadge date={batch.createdAt || batch.date} id={batch.id} />
                          </div>
                          <div className="text-[11px] sm:text-xs text-slate-400 dark:text-zinc-500 mt-0.5">{batch.date}</div>
                          <div className="mt-1.5 flex items-center">
                            {batch.qrType === 'static' ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700 select-none">
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                QR Statis
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60 select-none">
                                <span className="w-1.5 h-1.5 rounded-full bg-sky-500"></span>
                                QR Dinamis
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div>
                            <button
                              type="button"
                              onClick={() => {
                                const foundSku = products.find(p => p.sku === batch.sku || (p.brandName?.toLowerCase() === (batch.brand || '').toLowerCase() && p.sku === batch.sku));
                                if (foundSku) handleOpenDetailSku(foundSku);
                              }}
                              className="font-semibold text-slate-800 dark:text-zinc-200 hover:text-[#c28e62] hover:underline cursor-pointer text-left block"
                            >
                              {batch.sku}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const foundBrand = brands.find(b => b.name.toLowerCase() === (batch.brand || '').toLowerCase());
                                if (foundBrand) handleOpenDetailBrand(foundBrand);
                              }}
                              className="text-xs text-[#c28e62] hover:underline font-medium mt-0.5 cursor-pointer text-left inline-block"
                            >
                              {batch.brand}
                            </button>
                          </div>
                          {(() => {
                            if (!isB2BBatch(batch)) return null;
                            const distinctProjects = batch.tags 
                              ? Array.from(new Set(batch.tags.filter((t: any) => t.project).map((t: any) => t.project)))
                              : (batch.project ? batch.project.split(',').map((p: string) => p.trim()) : []);
                            
                            if (distinctProjects.length === 0) return null;
                            return (
                              <div className="flex items-center gap-1 mt-1 flex-wrap max-w-xs">
                                {distinctProjects.slice(0, 2).map((proj: any, pIdx: number) => (
                                  <span key={pIdx} className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700">
                                    {proj}
                                  </span>
                                ))}
                                {distinctProjects.length > 2 && (
                                  <span className="text-[10px] text-slate-400">+{distinctProjects.length - 2} lagi</span>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-5 py-3.5">
                          {(() => {
                            const used = typeof batch.usedCount === 'number' 
                              ? batch.usedCount 
                              : (batch.tags ? batch.tags.filter((t: any) => t.status === 'Telah Digunakan').length : 0);
                            const qtyNum = Number(batch.qty) || 0;
                            const remaining = typeof batch.availableCount === 'number'
                              ? batch.availableCount
                              : Math.max(0, qtyNum - used);
                            const isB2B = isB2BBatch(batch);
                            return (
                              <div
                                onClick={() => openDetailModal(batch, 'tags')}
                                className="group/tag inline-block text-left cursor-pointer select-none"
                              >
                                <div className="inline-flex items-baseline gap-1">
                                  <span className="font-semibold text-slate-800 dark:text-zinc-100 group-hover/tag:text-[#c28e62] group-hover/tag:underline underline-offset-2 transition-colors">
                                    {qtyNum.toLocaleString('id-ID')}
                                  </span>
                                  <span className="font-normal text-slate-400 dark:text-zinc-500 group-hover/tag:text-[#c28e62] transition-colors">
                                    Tag
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  <span className="px-2 py-0.5 rounded-full bg-zinc-50 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 text-[10px] font-medium">
                                    PIN: {batch.pinLength} Digit {batch.pinFormat === 'numeric' ? 'Angka' : batch.pinFormat === 'alphanumeric' ? 'Huruf & Angka' : ''}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                      used === 0 
                                        ? 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50'
                                        : remaining > 0
                                          ? 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50'
                                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700'
                                    }`}>
                                      {isB2B
                                        ? (used === 0 ? `${qtyNum} Siap Alokasi` : `${used} Teralokasi • ${remaining} Sisa`)
                                        : (used === 0 ? `${qtyNum} Siap Edar` : `${used} Terverifikasi • ${remaining} Sisa`)}
                                    </span>
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        {/* KOLOM 4: STATUS BATCH (MODAL ALASAN: AKTIF / DISUSPEND) */}
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={!canSuspendBatch}
                            onClick={() => {
                              if (!canSuspendBatch) return;
                              if (batch.status === 'Disuspend') {
                                openUnsuspendModal(batch);
                              } else {
                                openSuspendModal(batch);
                              }
                            }}
                            data-tooltip={canSuspendBatch ? (batch.status === 'Disuspend' ? 'Klik untuk Pulihkan / Aktifkan Batch' : 'Klik untuk Suspend Batch') : 'Status Batch (Baca Saja)'}
                            data-tooltip-pos="top"
                            className={`relative inline-flex items-center select-none transition-transform ${canSuspendBatch ? 'cursor-pointer hover:scale-105 active:scale-95' : 'cursor-default'}`}
                          >
                            {batch.status === 'Disuspend' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors">
                                <Ban size={13} className="text-amber-600 dark:text-amber-400" />
                                <span>Disuspend</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors">
                                <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                                <span>Aktif</span>
                              </span>
                            )}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className={`relative inline-block transition-opacity duration-150 ${openDropdownId === batch.id ? 'opacity-100 pointer-events-auto' : 'opacity-100 pointer-events-auto lg:opacity-0 lg:pointer-events-none lg:group-hover/row:opacity-100 lg:group-hover/row:pointer-events-auto lg:focus-within:opacity-100 lg:focus-within:pointer-events-auto [@media(hover:none)]:opacity-100 [@media(hover:none)]:pointer-events-auto'}`}>
                            <button 
                              type="button"
                              data-dropdown-trigger="true"
                              aria-label="Opsi Batch"
                              onMouseEnter={(e) => openDropdownMenu(e.currentTarget, batch.id, true)}
                              onMouseLeave={() => scheduleCloseActionDropdowns()}
                              onClick={(e) => toggleDropdownMenu(e, batch.id)}
                              className={`p-2 rounded-full transition-colors relative z-20 cursor-pointer ${openDropdownId === batch.id ? 'bg-slate-200 dark:bg-zinc-700 text-slate-800 dark:text-zinc-100' : 'text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'}`}
                            >
                              <MoreVertical size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {currentBatches.length === 0 && (() => {
                      const isBatchFiltered = Boolean(batchSearch || batchFilterStatus !== 'all' || batchSortBy !== 'newest');
                      return (
                        <TableEmptyRow
                          colSpan={5}
                          icon={<Layers size={22} className="stroke-[1.8]" />}
                          isFiltered={isBatchFiltered}
                          title={isBatchFiltered ? 'Tidak Ada Batch yang Cocok' : 'Belum Ada Batch Tag Terdaftar'}
                          description={
                            isBatchFiltered
                              ? 'Tidak ditemukan batch produksi dengan filter atau kata kunci saat ini. Ubah pencarian atau reset filter.'
                              : 'Mulai dengan membuat batch pertama untuk menghasilkan nomor tag QR dan PIN verifikasi keaslian produk.'
                          }
                          onResetFilter={() => {
                            setBatchSearch('');
                            setBatchFilterStatus('all');
                            setBatchSortBy('newest');
                            setCurrentPage(1);
                          }}
                          actionLabel={canCreateBatch ? 'Generate Batch Pertama' : undefined}
                          onAction={canCreateBatch ? () => setIsCreateBatchModalOpen(true) : undefined}
                          hint={!isBatchFiltered && !canCreateBatch ? `Peran Anda (${ROLE_META[currentRole].label}) tidak memiliki izin menerbitkan batch baru.` : undefined}
                        />
                      );
                    })()}
                  </tbody>
                </table>
              </div>

              {/* HIGH-PERFORMANCE PAGINATION CONTROLS */}
              <TablePagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={filteredAndSortedBatches.length}
                itemsPerPage={batchPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={(val) => {
                  setBatchPerPage(val);
                  setCurrentPage(1);
                }}
                itemName="batch"
              />
            </div>
          </div>
        </div>
      ) : activeMenu === 'dashboard' ? (
          renderDashboardContent()
        ) : activeMenu === 'brand' ? (
          renderBrandContent()
        ) : activeMenu === 'category' ? (
          <CategoryManager
            currentRole={currentRole}
            canManage={canManageCategories}
            onAlert={triggerAlert}
            onCategoriesUpdated={(updatedCats) => setCategories(updatedCats)}
            onCategoryRenamed={() => {
              api.getProducts()
                .then((freshProducts) => {
                  if (Array.isArray(freshProducts)) setProducts(freshProducts);
                })
                .catch(() => {});
            }}
            onTrashChanged={refreshTrashCount}
          />
        ) : activeMenu === 'sku' ? (
          renderSkuContent()
        ) : activeMenu === 'users' ? (
          renderUsersContent()
        ) : activeMenu === 'scan' ? (
          renderScanContent()
        ) : activeMenu === 'trash' ? (
          <TrashManager
            initialData={trashCache}
            onDataLoaded={setTrashCache}
            onAlert={triggerAlert}
            onCountChanged={(cnt) => setTrashCount(cnt)}
            onRestored={(types: TrashEntityType[]) => {
              if (types.includes('brand')) {
                Promise.all([
                  api.getBrands().catch(() => null),
                  api.getProducts().catch(() => null),
                  api.getBatches().catch(() => null),
                  api.getDashboardStats().catch(() => null),
                ]).then(([b, p, bt, s]) => {
                  if (Array.isArray(b)) setBrands(b);
                  if (Array.isArray(p)) setProducts(p);
                  if (Array.isArray(bt)) setBatches(bt);
                  if (s) setDashboardStats(s);
                });
                fetchScanData();
              }
              if (types.includes('product')) {
                Promise.all([
                  api.getProducts().catch(() => null),
                  api.getDashboardStats().catch(() => null),
                ]).then(([p, s]) => {
                  if (Array.isArray(p)) setProducts(p);
                  if (s) setDashboardStats(s);
                });
              }
              if (types.includes('category')) {
                api.getCategories().then((res) => { if (Array.isArray(res)) setCategories(res); }).catch(() => {});
              }
              if (types.includes('batch') || types.includes('tag')) {
                Promise.all([
                  api.getBatches().catch(() => null),
                  api.getAuditLogs().catch(() => null),
                  api.getDashboardStats().catch(() => null),
                ]).then(([b, l, s]) => {
                  if (Array.isArray(b)) setBatches(b);
                  if (Array.isArray(l)) setAuditLogs(l);
                  if (s) setDashboardStats(s);
                });
                if (types.includes('batch')) {
                  fetchScanData();
                }
              }
              if (types.includes('user')) {
                Promise.all([api.getUsers().catch(() => null), api.getBrands().catch(() => null)])
                  .then(([u, b]) => {
                    if (Array.isArray(u)) setUsers(u);
                    if (Array.isArray(b)) setBrands(b);
                  });
              }
              if (types.includes('tag_layout')) {
                api.getTagLayouts().then((res) => {
                  if (res && Array.isArray(res.templates)) {
                    const merged = mergeServerTagTemplates(res.templates);
                    setTagTemplates(merged);
                    saveTagTemplates(merged);
                  }
                }).catch(() => {});
              }
            }}
          />
        ) : activeMenu === 'settings' ? (
          <SettingsManager
            onAlert={triggerAlert}
            isSuperAdmin={canManageSettings}
            currentUser={currentUser}
            onSupportContactUpdated={setSupportContact}
          />
        ) : (
          /* KONTEN KOSONG (PLACEHOLDER) UNTUK MENU LAIN */
          <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-7 xl:p-8 pb-16 sm:pb-24 animate-in fade-in duration-300">
            <div className="w-full max-w-[1720px] mx-auto space-y-5 sm:space-y-6 pb-8 sm:pb-12">
              {/* TOP STATUS BAR DI BAWAH HEADER */}
              <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700/80 rounded-2xl px-5 py-3.5 min-h-[62px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                    <ActiveIcon size={16} />
                  </div>
                  <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                    {activeDetails.pageTitle}
                  </h2>
                </div>
              </div>

              <div className="p-8 sm:p-12 rounded-2xl border border-dashed border-slate-300 dark:border-zinc-700 bg-white/60 dark:bg-zinc-900/40 flex flex-col items-center justify-center text-center max-w-xl mx-auto my-8">
                <div className="w-16 h-16 mx-auto bg-slate-50 dark:bg-zinc-800 rounded-full flex items-center justify-center mb-4 text-[#c28e62] border border-slate-200 dark:border-zinc-700">
                  <ActiveIcon size={28} />
                </div>
                <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">
                  {activeDetails.pageTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 max-w-md">
                  {activeDetails.subtitle}. Modul ini terhubung secara terpusat dengan sistem manajemen tag fisik & otentikasi Sumas.
                </p>
              </div>
            </div>
          </div>
        )}
        </Suspense>
      </main>

      {/* FLOATING WHATSAPP BANTUAN PENYEDIA LAYANAN (KHUSUS DASHBOARD KLIEN / ADMIN BRAND) */}
      {!isAdminRole && (
        <FloatingWhatsAppButton
          config={supportContact}
          userName={currentUser?.name}
          brandName={
            managedBrands.length > 1
              ? managedBrands.map((b) => b.name).join(', ')
              : activeBrandName
          }
        />
      )}

      {/* ============================================================== */}
      {/* SELURUH MODAL & DROPDOWN PORTAL DIKEMBALIKAN UTUH DI SINI */}
      {/* ============================================================== */}

      {/* PANEL NOTIFIKASI TERPUSAT (REAL-TIME SSE + 2 HAK AKSES + FILTER KATEGORI + PAGINATION) */}
      <NotificationPanel
        isOpen={isNotifOpen}
        notifPos={notifPos}
        notifications={notifications}
        unreadCount={unreadNotifCount}
        counts={notifCounts}
        activeCategory={notifCategory}
        hasMore={notifHasMore}
        isLoading={isNotifLoading}
        isLoadingMore={isNotifLoadingMore}
        canManageUsers={canManageUsers}
        canManageNotifications={canManageNotifications}
        roleScope={notifRoleScope}
        notifToast={notifToast}
        processingResetId={processingResetId}
        onClose={() => setIsNotifOpen(false)}
        onSelectCategory={handleSelectNotifCategory}
        onLoadMore={handleLoadMoreNotifications}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onMarkRead={handleMarkNotificationRead}
        onRespondPasswordReset={handleRespondPasswordReset}
        onClickItem={handleNotificationClick}
        onOpenScanPage={() => {
          setIsNotifOpen(false);
          setActiveMenu('scan');
        }}
        onOpenSecondaryPage={() => {
          setIsNotifOpen(false);
          setActiveMenu(canManageUsers ? 'users' : 'tag-qr');
        }}
        secondaryPageLabel={canManageUsers ? 'Kelola Akun Pengguna →' : 'Kelola Batch Tag →'}
      />

      {/* MODAL GENERATE BATCH BARU (CLEAN, KONSISTEN DENGAN MODAL LAINNYA) */}
      {isCreateBatchModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsCreateBatchModalOpen(false); }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10005] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => setIsCreateBatchModalOpen(false)} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  <QrCode size={19} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                    Generate Batch Baru
                  </h3>
                </div>
              </div>
            </div>

            {/* MODAL BODY */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs sm:text-sm">
              {/* BARIS 1: PILIH PRODUK (SKU) - 1 KOLOM UTUH */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Pilih Produk (SKU)
                </label>
                <CustomSelect 
                  value={selectedSku}
                  onChange={setSelectedSku}
                  placeholder="-- Pilih Produk --"
                  options={products
                    .filter((p) => {
                      if (!isProductBrandAvailable(p)) return false;
                      return canViewAllBrands || managedBrandNameSet.has((p.brandName || '').trim().toLowerCase());
                    })
                    .map(p => ({
                      value: p.id,
                      label: `${p.sku} (${p.brandName})`
                    }))}
                />
                {selectedSku && (() => {
                  const previewProduct = products.find(p => p.id === selectedSku || p.sku === selectedSku);
                  if (!previewProduct) return null;
                  const previewId = generateNextBatchId(previewProduct.brandName, previewProduct.skuCode);
                  return (
                    <div className="mt-2 flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700/70">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        ID Batch otomatis
                      </span>
                      <span className="font-mono text-xs font-bold tracking-wide text-slate-800 dark:text-zinc-100">
                        {previewId}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {/* BARIS 2: DIBUAT DUA KOLOM - JUMLAH TAG (KIRI) & PANJANG PIN ACAK (KANAN) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Jumlah Tag (Quantity)
                  </label>
                  <div className="relative flex items-center bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full transition-all focus-within:border-[#c28e62] focus-within:ring-2 focus-within:ring-[#c28e62]/20">
                    <input 
                      type="number" 
                      min="1"
                      placeholder="Contoh: 100" 
                      value={formQty}
                      onChange={(e) => setFormQty(e.target.value)}
                      className="w-full h-10 pl-5 pr-10 text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none font-medium"
                    />
                    <div className="absolute right-3.5 flex flex-col items-center justify-center -space-y-1 select-none pointer-events-auto">
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          const delta = e.shiftKey ? 10 : 1;
                          const current = parseInt(formQty);
                          if (isNaN(current)) {
                            setFormQty('10');
                          } else {
                            setFormQty(String(current + delta));
                          }
                        }}
                        className="text-slate-400 hover:text-[#c28e62] dark:hover:text-[#d4a379] p-0.5 cursor-pointer transition-colors"
                        title="Tambah (Shift+klik: +10)"
                      >
                        <ChevronUp size={12} strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => {
                          const delta = e.shiftKey ? 10 : 1;
                          const current = parseInt(formQty);
                          if (isNaN(current)) {
                            setFormQty('1');
                          } else {
                            setFormQty(String(Math.max(1, current - delta)));
                          }
                        }}
                        className="text-slate-400 hover:text-[#c28e62] dark:hover:text-[#d4a379] p-0.5 cursor-pointer transition-colors"
                        title="Kurangi (Shift+klik: -10)"
                      >
                        <ChevronDown size={12} strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span>Panjang PIN Acak</span>
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-medium">
                      Default: 8 Digit
                    </span>
                  </label>
                  <CustomSelect
                    value={selectedPinLength}
                    onChange={setSelectedPinLength}
                    placeholder="Pilih Panjang PIN"
                    searchable={false}
                    buttonClassName="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] rounded-full px-4 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 cursor-pointer flex justify-between items-center gap-2 transition-colors select-none"
                    options={[
                      { value: '8', label: '8 Digit (Default)' },
                      { value: '7', label: '7 Digit' },
                      { value: '6', label: '6 Digit' },
                      { value: '5', label: '5 Digit' },
                      { value: '4', label: '4 Digit' },
                    ]}
                  />
                </div>
              </div>

              {/* BARIS 3: TIPE QR CODE - 1 KOLOM UTUH */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Tipe QR Code
                </label>
                <div className="grid grid-cols-2 gap-2 h-[42px] p-1 bg-slate-100 dark:bg-zinc-800 rounded-full">
                  <button
                    type="button"
                    onClick={() => setFormQrType('dynamic')}
                    className={`text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      formQrType === 'dynamic'
                        ? 'bg-white dark:bg-zinc-900 text-[#c28e62] '
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    Dinamis
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormQrType('static')}
                    className={`text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      formQrType === 'static'
                        ? 'bg-white dark:bg-zinc-900 text-[#c28e62] '
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    Statis
                  </button>
                </div>
              </div>

              {/* BARIS 4: URL PENGALIHAN - 1 KOLOM UTUH */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  URL Pengalihan (Target Redirect URL)
                </label>
                <input 
                  type="url"
                  placeholder="https://cek.sumas.id/"
                  value={formRedirectUrl}
                  onChange={(e) => setFormRedirectUrl(e.target.value)}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full px-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62] transition-colors font-mono"
                />
              </div>

              {/* INFO FORMAT ID TAG & PIN OTOMATIS */}
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700/70 rounded-full flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                <span className="flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span>Format:</span>
                </span>
                <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-zinc-200 bg-white dark:bg-zinc-900 px-3 py-1 rounded-full border border-slate-200 dark:border-zinc-700 whitespace-nowrap">
                  ID 8 &amp; PIN {selectedPinLength} Digit (Huruf &amp; Angka)
                </span>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row justify-end gap-2.5 flex-shrink-0">
              <ModalButton variant="secondary" onClick={() => setIsCreateBatchModalOpen(false)}>
                Batal
              </ModalButton>
              <ModalButton
                variant="primary"
                onClick={handleGenerateBatch}
                disabled={!selectedSku || !formQty}
              >
                Generate Batch
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT URL PENGALIHAN QR CODE DINAMIS */}
      {isEditUrlModalOpen && batchToEditUrl && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsEditUrlModalOpen(false); }}
          className="fixed inset-0 bg-black/65 dark:bg-black/80 z-[10006] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => setIsEditUrlModalOpen(false)} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  <Globe size={19} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                    Edit URL QR Dinamis
                  </h3>
                </div>
              </div>
            </div>

            {/* MODAL BODY */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Perubahan URL pengalihan akan langsung berlaku saat QR Code fisik batch ini dipindai oleh publik, tanpa perlu mencetak ulang stiker tag QR.
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider mb-1.5">
                  URL Pengalihan Tujuan (Redirect URL)
                </label>
                <div className="relative">
                  <Globe size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="url"
                    value={editRedirectUrlInput}
                    onChange={(e) => setEditRedirectUrlInput(e.target.value)}
                    placeholder="https://cek.sumas.id/"
                    className="w-full pl-10 pr-5 py-2.5 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-800 dark:text-zinc-100 text-xs sm:text-sm focus:outline-none focus:border-[#c28e62]"
                  />
                </div>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
                  Masukkan URL landing page verifikasi resmi atau URL kustom bebas.
                </p>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-4 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-end gap-2.5 bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <ModalButton variant="secondary" onClick={() => setIsEditUrlModalOpen(false)}>
                Batal
              </ModalButton>
              <ModalButton
                variant="primary"
                isLoading={isUpdatingUrl}
                onClick={handleSaveRedirectUrl}
                disabled={isUpdatingUrl || !editRedirectUrlInput.trim()}
              >
                <span>{isUpdatingUrl ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT DATA PROYEK (DI AKSES DARI HALAMAN/TAB ALOKASI PROYEK) */}
      {isEditProjectModalOpen && renderProjectFormModal({
        mode: 'edit',
        onClose: () => setIsEditProjectModalOpen(false),
        onSubmit: handleSaveEditProject,
        zIndexClass: 'z-[10006]',
        summaryLabel: 'Proyek yang Diedit',
        summaryTitle: projectToEdit?.name || '-',
        tagCountText: `${projectToEdit?.count || 0} Tag`,
        batchCode: activeBatch?.batchId,
        projectName: editProjectForm.name,
        onProjectNameChange: (val) => setEditProjectForm({ ...editProjectForm, name: val }),
        specsRequired: false,
        values: editProjectForm,
        onChangeValues: (patch) => setEditProjectForm({ ...editProjectForm, ...patch }),
        reasonValue: editProjectForm.reason,
        onReasonChange: (val) => setEditProjectForm({ ...editProjectForm, reason: val }),
        errorText: editProjectError,
        validationHint: !editProjectForm.name.trim()
          ? { ok: false, text: 'Mohon isi Nama Proyek' }
          : !editProjectForm.reason.trim()
            ? { ok: false, text: 'Mohon isi Alasan Perubahan' }
            : { ok: true, text: 'Data lengkap & siap disimpan' },
        isSubmitDisabled: !editProjectForm.name.trim() || !editProjectForm.reason.trim(),
        submitLabel: 'Simpan Perubahan',
      })}

      {/* MODAL KONFIRMASI LEPAS ALOKASI PROYEK */}
      {deallocatingProject && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setDeallocatingProject(null); }}
          className="fixed inset-0 bg-black/65 dark:bg-black/80 z-[10010] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-md overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200 p-5 sm:p-6 text-center">
            <ModalCloseButton onClick={() => setDeallocatingProject(null)} />
            <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center mb-4">
              <RotateCcw size={22} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">
              Lepas Alokasi Proyek?
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-6 leading-relaxed">
              Anda akan melepas alokasi <span className="font-bold text-slate-800 dark:text-zinc-200">{deallocatingProject.count} tag</span> dari proyek <span className="font-bold text-[#c28e62]">"{deallocatingProject.name}"</span> dan mengembalikan status seluruh tag tersebut menjadi <span className="font-bold text-emerald-600">Tersedia</span>.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <ModalButton
                variant="secondary"
                layout="equal"
                disabled={busyBatchAction === 'deallocate'}
                onClick={() => setDeallocatingProject(null)}
              >
                Batal
              </ModalButton>
              <ModalButton
                variant="danger"
                layout="equal"
                isLoading={busyBatchAction === 'deallocate'}
                onClick={async () => {
                  const projName = deallocatingProject.name;
                  setDeallocatingProject(null);
                  await handleDeallocateProject(projName);
                }}
              >
                <span>{busyBatchAction === 'deallocate' ? 'Memproses...' : 'Ya, Lepas Alokasi'}</span>
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ALOKASI PROYEK (MUNCUL DI ATAS MODAL DETAIL) */}
      {isAllocateModalOpen && renderProjectFormModal({
        mode: 'create',
        onClose: () => setIsAllocateModalOpen(false),
        onSubmit: handleSaveAllocation,
        zIndexClass: 'z-[10005]',
        summaryLabel: 'Batch ID Sumber',
        summaryTitle: activeBatch?.batchId || '-',
        tagCountText: `${selectedTagsToAllocate.length} Tag Terpilih`,
        projectName: allocationForm.project,
        onProjectNameChange: (val) => setAllocationForm({ ...allocationForm, project: val }),
        specsRequired: true,
        values: allocationForm,
        onChangeValues: (patch) => setAllocationForm({ ...allocationForm, ...patch }),
        validationHint: !allocationForm.project.trim() || !allocationForm.specs.trim()
          ? { ok: false, text: 'Mohon isi Nama Proyek & Spesifikasi' }
          : { ok: true, text: 'Data alokasi siap disimpan' },
        isSubmitDisabled: !allocationForm.project.trim() || !allocationForm.specs.trim() || busyBatchAction === 'allocate',
        submitLabel: busyBatchAction === 'allocate' ? 'Menyimpan...' : 'Simpan & Alokasikan',
      })}

      {/* MODAL DETAIL TAG & RIWAYAT */}
      {isDetailModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { closeDetailModal(); } }}
          className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10000] flex items-center justify-center p-2 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-4xl lg:max-w-5xl overflow-hidden flex flex-col max-h-[90dvh] border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton
              onClick={closeDetailModal}
              ariaLabel="Tutup modal detail batch"
              positionClassName="top-3.5 right-3.5 sm:top-4 sm:right-5"
            />
            
            <div className="pt-3.5 sm:pt-4 px-4 sm:px-6 border-b border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 flex-shrink-0">
              <div className="flex items-center justify-between mb-3.5 sm:mb-4 gap-2 pr-11 sm:pr-12">
                <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap min-w-0">
                  <Layers size={18} className="text-[#c28e62] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">Detail Batch ID</h3>
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeBatch) return;
                      if (activeBatch.status === 'Disuspend') {
                        openUnsuspendModal(activeBatch);
                      } else {
                        openSuspendModal(activeBatch);
                      }
                    }}
                    data-tooltip={activeBatch?.status === 'Disuspend' ? 'Klik untuk Pulihkan / Aktifkan Batch' : 'Klik untuk Suspend Batch'}
                    data-tooltip-pos="top"
                    className="relative inline-flex items-center cursor-pointer select-none transition-transform hover:scale-105 active:scale-95"
                  >
                    {activeBatch?.status === 'Disuspend' ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors">
                        <Ban size={13} className="text-amber-600 dark:text-amber-400" />
                        <span>Disuspend</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors">
                        <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Aktif</span>
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex gap-4 sm:gap-6 text-xs sm:text-sm font-medium -mb-[1px] overflow-x-auto no-scrollbar">
                <button 
                  type="button"
                  onClick={() => { setActiveTab('tags'); setHoveredTagInfo(null); }}
                  className={`pb-3 px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${activeTab === 'tags' ? 'border-[#c28e62] text-[#c28e62] font-bold' : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'}`}
                >
                  <QrCode size={15} />
                  <span>Daftar Tag ({(tagsTotalCount || activeBatch?.actualTagCount || activeBatch?.qty || currentTags.length).toLocaleString('id-ID')})</span>
                </button>
                {isB2BBatch(activeBatch) && (
                  <button 
                    type="button"
                    onClick={() => { setActiveTab('projects'); setHoveredTagInfo(null); }}
                    className={`pb-3 px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${activeTab === 'projects' ? 'border-[#c28e62] text-[#c28e62] font-bold' : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'}`}
                  >
                    <Building2 size={15} />
                    <span>Alokasi Proyek ({activeBatchProjects.length})</span>
                  </button>
                )}
                <button 
                  type="button"
                  onClick={() => { setActiveTab('history'); setHoveredTagInfo(null); }}
                  className={`pb-3 px-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${activeTab === 'history' ? 'border-[#c28e62] text-[#c28e62] font-bold' : 'border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200'}`}
                >
                  <Clock size={15} />
                  <span>Riwayat Perubahan</span>
                </button>
              </div>
            </div>
            
            <div className="p-4 sm:p-5 pb-6 sm:pb-8 flex-1 flex flex-col min-h-0 bg-white dark:bg-zinc-900 overflow-y-auto">
              {/* STATS BREADCRUMB / SUMMARY */}
              {(() => {
                const isB2B = isB2BBatch(activeBatch);
                return (
                  <div className="bg-slate-50 dark:bg-zinc-800 p-3.5 sm:p-4 rounded-2xl border border-slate-100 dark:border-zinc-700 mb-3 flex flex-wrap items-center gap-x-5 sm:gap-x-8 lg:gap-x-10 gap-y-3 flex-shrink-0 text-xs sm:text-sm">
                    {/* BATCH ID */}
                    <div className="shrink-0 w-auto">
                      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wider">Batch ID</span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-bold text-slate-800 dark:text-zinc-100 block font-mono whitespace-nowrap">{activeBatch?.batchId}</span>
                        <NewBadge date={activeBatch?.createdAt || activeBatch?.date} id={activeBatch?.id} size="xs" />
                      </div>
                    </div>

                    {/* BRAND & SKU */}
                    <div className="min-w-0">
                      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wider">Brand &amp; SKU</span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const foundBrand = brands.find(b => b.name.toLowerCase() === (activeBatch?.brand || '').toLowerCase());
                            if (foundBrand) {
                              closeDetailModal();
                              handleOpenDetailBrand(foundBrand);
                            }
                          }}
                          className="font-bold text-[#c28e62] hover:underline cursor-pointer shrink-0 text-left"
                        >
                          {activeBatch?.brand}
                        </button>
                        <span className="text-slate-300 dark:text-zinc-600 font-bold shrink-0">•</span>
                        <button
                          type="button"
                          onClick={() => {
                            const foundSku = products.find(p => p.sku === activeBatch?.sku || (p.brandName?.toLowerCase() === (activeBatch?.brand || '').toLowerCase() && p.sku === activeBatch?.sku));
                            if (foundSku) {
                              closeDetailModal();
                              handleOpenDetailSku(foundSku);
                            }
                          }}
                          className="font-medium text-slate-700 dark:text-zinc-300 hover:text-[#c28e62] hover:underline cursor-pointer text-left"
                          title={activeBatch?.sku}
                        >
                          {activeBatch?.sku}
                        </button>
                      </div>
                    </div>

                    {/* TOTAL TAG */}
                    <div className="shrink-0 w-auto whitespace-nowrap">
                      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wider">Total Tag</span>
                      <span className="font-bold text-slate-800 dark:text-zinc-100 mt-0.5 block">{activeBatch?.qty} Tag</span>
                    </div>

                    {/* TERSEDIA */}
                    <div className="shrink-0 w-auto whitespace-nowrap">
                      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wider">
                        {isB2B ? 'Tersedia' : 'Siap Edar'}
                      </span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">{availableCount} Tag</span>
                    </div>

                    {/* TELAH TERALOKASI (B2B) ATAU TERVERIFIKASI (RETAIL) */}
                    <div className="shrink-0 w-auto whitespace-nowrap">
                      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wider">
                        {isB2B ? 'Teralokasi' : 'Terverifikasi'}
                      </span>
                      <span className="font-bold text-[#c28e62] mt-0.5 block">
                        {usedCount} Tag {isB2B ? `(${activeBatchProjects.length} Proyek)` : ''}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* TAB 1: DAFTAR TAG & PIN */}
              {activeTab === 'tags' && (
                <div className="flex flex-col min-h-0 relative space-y-2.5">
                  {/* QR CONFIGURATION & MODE BANNER (HANYA MUNCUL DI MENU DAFTAR TAG) */}
                  <div className="bg-slate-50 dark:bg-zinc-800/70 p-3 sm:p-3.5 rounded-2xl border border-slate-200/80 dark:border-zinc-700/80 flex items-center justify-between gap-3 text-xs flex-shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                        activeBatch?.qrType === 'static'
                          ? 'bg-slate-200 dark:bg-zinc-700 text-slate-700 dark:text-zinc-300'
                          : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300 border border-sky-200 dark:border-sky-800/60'
                      }`}>
                        {activeBatch?.qrType === 'static' ? 'QR Statis' : 'QR Dinamis'}
                      </span>
                      <span className="font-mono text-xs text-slate-600 dark:text-zinc-300 truncate">
                        {activeBatch?.redirectUrl || 'https://cek.sumas.id/'}
                      </span>
                    </div>

                    {canEditRedirectUrl && activeBatch?.qrType !== 'static' && (
                      <button
                        type="button"
                        onClick={() => openEditUrlModal(activeBatch)}
                        className="h-9 px-4 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 font-semibold text-xs inline-flex items-center justify-center transition-all shrink-0 cursor-pointer whitespace-nowrap active:scale-95"
                      >
                        <span>Edit URL</span>
                      </button>
                    )}
                  </div>
                  {renderDetailTabSearchBar({
                    value: tagSearch,
                    onChange: handleTagSearchChange,
                    onClear: () => handleTagSearchChange(''),
                    placeholder: isB2BBatch(activeBatch)
                      ? 'Cari Digit PIN, No. Tag, atau Nama Proyek...'
                      : 'Cari Digit PIN atau No. Tag...',
                    showReset: Boolean(tagSearch || tagProjectFilter !== 'all'),
                    onReset: () => {
                      setTagSearch('');
                      setTagProjectFilter('all');
                      if (activeBatch) loadBatchDetailData(activeBatch.id, 1, '', 'all');
                    },
                  })}

                  {/* FILTER PILLS STATUS TAG */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-2 flex-shrink-0">
                      <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium whitespace-nowrap mr-1">Filter:</span>
                      <button
                        type="button"
                        onClick={() => handleTagFilterChange('all')}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          tagProjectFilter === 'all'
                            ? 'bg-[#c28e62] border-[#c28e62] text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        Semua ({tagsTotalCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTagFilterChange('available')}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          tagProjectFilter === 'available'
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                        }`}
                      >
                        {isB2BBatch(activeBatch) ? 'Tersedia' : 'Siap Edar'} ({tagsAvailableCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTagFilterChange('used')}
                        className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                          tagProjectFilter === 'used'
                            ? 'bg-slate-700 dark:bg-zinc-600 border-slate-700 dark:border-zinc-500 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {isB2BBatch(activeBatch) ? 'Teralokasi' : 'Terverifikasi'} ({tagsUsedCount})
                      </button>
                      {isB2BBatch(activeBatch) && activeBatchProjects.map((p: any) => (
                        <button
                          key={p.name}
                          type="button"
                          onClick={() => handleTagFilterChange(p.name)}
                          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            tagProjectFilter === p.name
                              ? 'bg-[#c28e62] border-[#c28e62] text-white'
                              : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:bg-slate-200 dark:hover:bg-zinc-700'
                          }`}
                        >
                          {p.name} ({p.count})
                        </button>
                      ))}
                    </div>


                  {/* ACTIVE PROJECT FILTER INFO BANNER (KHUSUS B2B) */}
                  {isB2BBatch(activeBatch) && tagProjectFilter !== 'all' && tagProjectFilter !== 'available' && tagProjectFilter !== 'used' && (
                    <div className="bg-slate-100 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl px-3.5 py-2 mb-3 text-xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 size={15} className="text-[#c28e62]" />
                        <span className="text-slate-600 dark:text-zinc-400">
                          Memfilter proyek: <strong className="text-slate-800 dark:text-zinc-200">{tagProjectFilter}</strong> (Menampilkan PIN yang sudah dialokasikan ke proyek ini).
                        </span>
                      </div>
                      <button 
                        onClick={() => setTagProjectFilter('available')} 
                        className="text-xs text-[#c28e62] font-semibold hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Beralih ke PIN Tersedia →
                      </button>
                    </div>
                  )}

                  {/* SUSPENDED STATUS ALERT BANNER */}
                  {activeBatch?.status === 'Disuspend' && (
                    <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-3.5 sm:p-4 mb-3 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                          <Ban size={17} />
                        </div>
                        <div className="leading-relaxed">
                          <strong className="font-bold text-amber-800 dark:text-amber-300 block text-xs sm:text-sm">
                            Batch Sedang Disuspend (Tag Dibekukan Sementara)
                          </strong>
                          <p className="text-amber-700 dark:text-amber-400 mt-0.5 text-[11px] sm:text-xs">
                            Seluruh tag fisik di dalam batch ini sedang ditangguhkan sementara demi kendali mutu. Tag tidak dapat dialokasikan ke proyek baru.
                          </p>
                        </div>
                      </div>
                      {canSuspendBatch && (
                        <button
                          type="button"
                          onClick={() => openUnsuspendModal(activeBatch)}
                          className="h-9 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full font-semibold text-xs inline-flex items-center justify-center transition-all whitespace-nowrap self-start sm:self-auto cursor-pointer shrink-0 active:scale-95"
                        >
                          <span>Pulihkan Batch</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* STATUS SELEKSI AKTIF / LOCK NOTICE (TANPA PILIH CEPAT) */}
                  {renderTagSelectionBanner('tags')}

                  {/* LEGENDA STATUS TAG (3 STATUS SEDERHANA + CHECKMARK TERPILIH) */}
                  <div className="flex items-center gap-4 text-xs font-semibold mb-2.5 px-1 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 dark:border-emerald-400"></div>
                      <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                        {isB2BBatch(activeBatch) ? 'Tersedia' : 'Siap Edar'}
                      </span>
                    </div>
                    {(isB2BBatch(activeBatch) || canDeleteBatch) && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-3.5 h-3.5 rounded border border-[#b07d53] bg-[#c28e62] text-white flex items-center justify-center">
                          <Check size={9} strokeWidth={3} />
                        </div>
                        <span className="text-[#c28e62] dark:text-[#d4a379] font-bold">Dipilih</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <div className="w-3.5 h-3.5 rounded border border-slate-300 dark:border-zinc-700 bg-slate-200/90 dark:bg-zinc-900"></div>
                      <span className="text-slate-500 dark:text-zinc-400 font-medium">
                        {isB2BBatch(activeBatch) ? 'Teralokasi' : 'Terverifikasi'}
                      </span>
                    </div>
                  </div>

                  {/* GRID PIN TAG PAS 8 KOLOM (SIMETRIS & IMBANG KIRI-KANAN) */}
                  <div 
                    className="border border-slate-200 dark:border-zinc-700/80 rounded-2xl bg-slate-50/60 dark:bg-zinc-900/60 p-2.5 sm:p-3 relative transition-all flex-shrink-0 w-full overflow-x-hidden"
                    style={{
                      maxHeight: filteredTags.length <= 16 ? 'none' : '480px',
                      overflowY: filteredTags.length <= 16 ? 'hidden' : 'auto',
                      overflowX: 'hidden'
                    }}
                    onScroll={() => setHoveredTagInfo(null)}
                  >
                    {isTagsLoading ? (
                      <div className="py-10 px-8 flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 text-xs sm:text-sm">
                        <div className="w-7 h-7 border-2 border-[#c28e62] border-t-transparent rounded-full animate-spin mb-2"></div>
                        <span>Memuat data tag dari database...</span>
                      </div>
                    ) : filteredTags.length > 0 ? (
                      <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1.5 sm:gap-2 w-full">
                        {filteredTags.map((tag) => {
                          const isAvailable = tag.status === 'Tersedia' && !tag.project;
                          const isB2B = isB2BBatch(activeBatch);
                          const isB2BAllocated = isB2B && tag.status === 'Telah Digunakan' && Boolean(tag.project);
                          const isSelected = selectedTagsToAllocate.includes(tag.id);

                          const canSelectAlloc = isB2B && canAllocateBatch && activeBatch?.status !== 'Disuspend';
                          const allowAvailClick = isAvailable && (canSelectAlloc || canDeleteBatch);
                          const allowAllocatedClick = isB2BAllocated && (canAllocateBatch || canDeleteBatch);

                          const lockedByOtherKind =
                            (selectedTagKind === 'available' && !isAvailable) ||
                            (selectedTagKind === 'allocated' && !isB2BAllocated);

                          const isInteractive = !lockedByOtherKind && (allowAvailClick || allowAllocatedClick);

                          return (
                            <TagGridTile
                              key={tag.id}
                              pin={tag.pin}
                              tagNumber={tag.tagNumber}
                              isSelected={isSelected}
                              isAvailable={isAvailable}
                              isAllocated={isB2BAllocated}
                              isInteractive={isInteractive}
                              isDimmed={lockedByOtherKind}
                              pinTextClass={getTagTilePinTextClass(tag.pin)}
                              idTextClass={getTagTileIdTextClass(tag.tagNumber)}
                              onClick={(e) => {
                                if (isInteractive) {
                                  if (isFinePointerDevice()) {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setHoveredTagInfo({ tag, rect });
                                  }
                                  toggleTagSelection(tag);
                                }
                              }}
                              onMouseEnter={(e) => {
                                if (!isFinePointerDevice()) return;
                                const rect = e.currentTarget.getBoundingClientRect();
                                setHoveredTagInfo({ tag, rect });
                              }}
                              onMouseLeave={() => setHoveredTagInfo(null)}
                            />
                          );
                        })}
                      </div>
                    ) : tagsLoadError ? (
                      <EmptyStatePanel
                        icon={<AlertTriangle size={22} className="stroke-[1.8] text-amber-500" />}
                        title="Gagal Memuat Daftar Tag"
                        description={tagsLoadError}
                        actionLabel="Muat Ulang Tag"
                        onAction={() => {
                          if (activeBatch) loadBatchDetailData(activeBatch.id, tagsPage, tagSearch, tagProjectFilter);
                        }}
                      />
                    ) : (
                      <EmptyStatePanel
                        icon={<QrCode size={22} className="stroke-[1.8]" />}
                        isFiltered={Boolean(tagSearch || tagProjectFilter !== 'all')}
                        title={tagSearch || tagProjectFilter !== 'all' ? 'Tidak Ada PIN yang Cocok' : 'Belum Ada Tag pada Batch Ini'}
                        description={
                          tagSearch
                            ? `Tidak ditemukan nomor tag atau PIN yang cocok dengan kata kunci "${tagSearch}".`
                            : tagProjectFilter !== 'all'
                              ? 'Tidak ditemukan PIN pada filter proyek yang dipilih.'
                              : 'Daftar tag dan PIN untuk batch ini masih kosong.'
                        }
                        onResetFilter={() => {
                          setTagSearch('');
                          setTagProjectFilter('all');
                          if (activeBatch) loadBatchDetailData(activeBatch.id, 1, '', 'all');
                        }}
                      />
                    )}
                  </div>

                  {/* PAGINASI SERVER-SIDE: RINGAN UNTUK RIBUAN DATA */}
                  {tagsTotalPages > 1 && (
                    <div className="pt-4 pb-4 sm:pb-5 mt-3 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100 dark:border-zinc-800 flex-shrink-0 text-xs">
                      <div className="text-slate-500 dark:text-zinc-400 text-[11px]">
                        Halaman <strong className="text-slate-800 dark:text-zinc-200">{tagsPage}</strong> dari <strong className="text-slate-800 dark:text-zinc-200">{tagsTotalPages}</strong> ({tagsTotalCount} Total Tag)
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTagPageChange(tagsPage - 1)}
                          disabled={tagsPage === 1 || isTagsLoading}
                          className="px-3 py-1 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded-full font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Sebelumnya
                        </button>
                        
                        <div className="flex items-center gap-1 px-1">
                          {Array.from({ length: Math.min(5, tagsTotalPages) }, (_, i) => {
                            let p = i + 1;
                            if (tagsTotalPages > 5) {
                              if (tagsPage > 3) {
                                p = Math.min(tagsPage - 2 + i, tagsTotalPages - (4 - i));
                              }
                            }
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => handleTagPageChange(p)}
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs transition-colors cursor-pointer ${
                                  tagsPage === p
                                    ? 'bg-[#c28e62] text-white'
                                    : 'bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300'
                                }`}
                              >
                                {p}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleTagPageChange(tagsPage + 1)}
                          disabled={tagsPage === tagsTotalPages || isTagsLoading}
                          className="px-3 py-1 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 rounded-full font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Berikutnya
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: RINGKASAN PROYEK */}
              {activeTab === 'projects' && (() => {
                const projectQuery = projectTabSearch.trim().toLowerCase();
                const filteredProjects = projectQuery
                  ? activeBatchProjects.filter((proj: any) => {
                      const fields = [
                        proj.name,
                        proj.specs,
                        proj.codeType,
                        proj.prodCode,
                        proj.warranty,
                        proj.note,
                        proj.date,
                      ];
                      if (fields.some((f) => String(f || '').toLowerCase().includes(projectQuery))) {
                        return true;
                      }
                      if (
                        Array.isArray(proj.tagNumbers) &&
                        proj.tagNumbers.some((t: string) => String(t || '').toLowerCase().includes(projectQuery))
                      ) {
                        return true;
                      }
                      return Array.isArray(proj.allocatedTags)
                        ? proj.allocatedTags.some((t: any) =>
                            [t?.pin, t?.tagNumber].some((v) => String(v || '').toLowerCase().includes(projectQuery))
                          )
                        : false;
                    })
                  : activeBatchProjects;

                return (
                  <div className="flex flex-col flex-1 min-h-0 space-y-2.5">
                    {renderDetailTabSearchBar({
                      value: projectTabSearch,
                      onChange: setProjectTabSearch,
                      onClear: () => setProjectTabSearch(''),
                      placeholder: 'Cari Nama Proyek, Material, Kode/Type, Garansi, atau PIN/No. Tag...',
                    })}

                    {renderTagSelectionBanner('projects')}

                    <div
                      className="flex-1 overflow-y-auto pr-1.5 space-y-2.5"
                      onScroll={() => setHoveredTagInfo(null)}
                    >
                      {filteredProjects.length > 0 ? (
                        filteredProjects.map((proj: any, idx: number) => (
                      <div
                        key={proj.name || idx}
                        className="bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 hover:border-[#c28e62]/40 rounded-xl px-4 py-3.5 transition-colors"
                      >
                        {/* Baris 1: Nama Proyek, Tanggal & Jumlah Tag */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-100 truncate">
                                {proj.name}
                              </h4>
                              <NewBadge date={proj.date} size="xs" />
                            </div>
                            <p className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums mt-0.5">
                              {proj.date}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full bg-[#c28e62]/10 text-[#c28e62] text-xs font-bold tabular-nums shrink-0">
                            {proj.count} Tag
                          </span>
                        </div>

                        {/* Baris 2: Spesifikasi Ringkas */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80 text-xs">
                          <div className="min-w-0">
                            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                              Material
                            </span>
                            <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                              {proj.specs || '-'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                              Kode / Type
                            </span>
                            <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                              {proj.codeType || '-'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                              Garansi
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                                {proj.warranty || '-'}
                              </span>
                              {proj.warrantyEndDate && (() => {
                                const wStatus = evaluateWarrantyStatus(proj.warrantyEndDate);
                                if (wStatus.status === 'none') return null;
                                const pillCls =
                                  wStatus.status === 'expired'
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                                    : wStatus.status === 'expiring'
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60';
                                return (
                                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${pillCls}`}>
                                    {wStatus.label}
                                  </span>
                                );
                              })()}
                            </div>
                            {proj.warrantyStartDate && proj.warrantyEndDate && (
                              <span className="block text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                                {formatIsoDateShortId(proj.warrantyStartDate)} – {formatIsoDateShortId(proj.warrantyEndDate)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Baris 2.5: Tag & PIN Teralokasi Langsung di Kartu Proyek (Sama Interaktif Seperti Daftar Tag) */}
                        {Array.isArray(proj.allocatedTags) &&
                          proj.allocatedTags.length > 0 && (() => {
                            const visibleTags = proj.allocatedTags;
                            const lockedByOtherKind = selectedTagKind === 'available';
                            const canSelectProjectTag = !lockedByOtherKind && (canAllocateBatch || canDeleteBatch);
                            return (
                              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80">
                                <div className="flex items-center justify-between gap-2 mb-2">
                                  <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                                    Tag Teralokasi ({proj.count})
                                  </span>
                                  {(canAllocateBatch || canDeleteBatch) && (
                                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                                      Klik PIN untuk lepas / hapus
                                    </span>
                                  )}
                                </div>
                                <div
                                  onScroll={() => setHoveredTagInfo(null)}
                                  className={`border border-slate-200 dark:border-zinc-700/80 rounded-2xl bg-slate-50/60 dark:bg-zinc-900/60 p-2.5 sm:p-3 w-full overflow-x-hidden ${
                                    visibleTags.length > 16 ? 'max-h-60 overflow-y-auto' : ''
                                  }`}
                                >
                                  <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1.5 sm:gap-2 w-full">
                                    {visibleTags.map((t: any) => {
                                      const fullTag = {
                                        ...t,
                                        status: 'Telah Digunakan',
                                        project: proj.name,
                                        specs: proj.specs,
                                        codeType: proj.codeType,
                                        prodCode: proj.prodCode,
                                        note: proj.note,
                                        warranty: proj.warranty,
                                        warrantyStartDate: proj.warrantyStartDate,
                                        warrantyEndDate: proj.warrantyEndDate,
                                      };
                                      const isSelected = Boolean(t.id && selectedTagsToAllocate.includes(t.id));
                                      const isInteractive = Boolean(t.id && canSelectProjectTag);
                                      return (
                                        <TagGridTile
                                          key={t.id || t.tagNumber}
                                          pin={t.pin}
                                          tagNumber={t.tagNumber}
                                          isSelected={isSelected}
                                          isAllocated
                                          isInteractive={isInteractive}
                                          isDimmed={lockedByOtherKind}
                                          pinTextClass={getTagTilePinTextClass(t.pin)}
                                          idTextClass={getTagTileIdTextClass(t.tagNumber)}
                                          onClick={(e) => {
                                            if (!isInteractive) return;
                                            if (isFinePointerDevice()) {
                                              const rect = e.currentTarget.getBoundingClientRect();
                                              setHoveredTagInfo({ tag: fullTag, rect });
                                            }
                                            toggleTagSelection(fullTag);
                                          }}
                                          onMouseEnter={(e) => {
                                            if (!isFinePointerDevice()) return;
                                            const rect = e.currentTarget.getBoundingClientRect();
                                            setHoveredTagInfo({ tag: fullTag, rect });
                                          }}
                                          onMouseLeave={() => setHoveredTagInfo(null)}
                                        />
                                      );
                                    })}
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                      </div>
                        ))
                      ) : (
                        <EmptyStatePanel
                          icon={<Building2 size={22} className="stroke-[1.8]" />}
                          isFiltered={Boolean(activeBatchProjects.length > 0 && projectTabSearch.trim())}
                          title={
                            activeBatchProjects.length > 0 && projectTabSearch.trim()
                              ? 'Tidak Ada Proyek yang Cocok'
                              : 'Belum Ada Proyek Teralokasi'
                          }
                          description={
                            activeBatchProjects.length > 0 && projectTabSearch.trim()
                              ? `Tidak ditemukan proyek alokasi yang cocok dengan kata kunci "${projectTabSearch}".`
                              : 'Pilih tag di tab "Daftar Tag" untuk mengalokasikannya ke proyek.'
                          }
                          onResetFilter={() => setProjectTabSearch('')}
                        />
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* TAB 3: RIWAYAT PERUBAHAN */}
              {activeTab === 'history' && (() => {
                const batchLogs = auditLogs.filter(log => log.batchId === activeBatch?.batchId);
                const historyQuery = historyTabSearch.trim().toLowerCase();
                const filteredBatchLogs = historyQuery
                  ? batchLogs.filter((log) => {
                      const meta = getAuditLogPresentation(log);
                      if (
                        [log.user, log.timestamp, log.reason, meta.badgeLabel, meta.headline, meta.note].some((v) =>
                          String(v || '').toLowerCase().includes(historyQuery)
                        )
                      ) {
                        return true;
                      }
                      const changesList = Array.isArray(log.changes) ? log.changes : [];
                      return changesList.some((c: any) =>
                        [c?.field, c?.old ?? c?.oldValue, c?.new ?? c?.newValue].some((v) =>
                          String(v || '').toLowerCase().includes(historyQuery)
                        )
                      );
                    })
                  : batchLogs;

                return (
                  <div className="flex flex-col flex-1 min-h-0 space-y-2.5">
                    {renderDetailTabSearchBar({
                      value: historyTabSearch,
                      onChange: setHistoryTabSearch,
                      onClear: () => setHistoryTabSearch(''),
                      placeholder: 'Cari Nama Pengguna, Keterangan, Waktu, atau Detail Perubahan...',
                    })}

                    <div className="flex-1 overflow-y-auto pr-2">
                      {filteredBatchLogs.length > 0 ? (
                        <ol className="relative pl-4 ml-1 my-0.5 space-y-2.5 before:content-[''] before:absolute before:left-[3px] before:top-4 before:bottom-4 before:w-px before:bg-slate-200/80 dark:before:bg-zinc-800">
                          {filteredBatchLogs.map((log) => {
                            const changesList = Array.isArray(log.changes) ? log.changes : [];
                            const isLatest = log === batchLogs[0];
                            const meta = getAuditLogPresentation(log);
                            return (
                              <li key={log.id} className="relative">
                                {/* Titik Timeline */}
                                <span
                                  className={`absolute -left-4 top-3.5 w-2 h-2 rounded-full ring-4 ring-white dark:ring-zinc-900 ${
                                    isLatest
                                      ? 'bg-[#c28e62]'
                                      : 'bg-slate-300 dark:bg-zinc-600'
                                  }`}
                                />

                                <div className="rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
                                  {/* Bagian Header: Apa, Kapan, Oleh Siapa & Alasan */}
                                  <div className="px-3 py-2 bg-slate-50/70 dark:bg-zinc-800/40">
                                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-1">
                                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none shrink-0 ${meta.badgeClass}`}>
                                          {meta.badgeLabel}
                                        </span>
                                        <span className="text-xs font-semibold text-slate-800 dark:text-zinc-100 leading-snug break-words">
                                          {meta.headline}
                                        </span>
                                        <NewBadge date={log.timestamp} id={String(log.id)} size="xs" />
                                      </div>
                                      <span className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums shrink-0">
                                        {log.timestamp}
                                      </span>
                                    </div>

                                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-snug text-slate-500 dark:text-zinc-400">
                                      <span>
                                        Oleh <span className="font-medium text-slate-700 dark:text-zinc-200">{log.user}</span>
                                      </span>
                                      {meta.note && (
                                        <>
                                          <span className="text-slate-300 dark:text-zinc-700 select-none">•</span>
                                          <span>
                                            Alasan: <span className="text-slate-600 dark:text-zinc-300">{meta.note}</span>
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  {/* Bagian Rincian: Tabel 2 Kolom Rapi & Sejajar */}
                                  {changesList.length > 0 && (
                                    <div className="border-t border-slate-200/70 dark:border-zinc-800 divide-y divide-slate-100 dark:divide-zinc-800/80 text-[11px] leading-snug">
                                      {changesList.map((change: any, idx: number) => {
                                        const fieldName = String(change?.field || 'Perubahan');
                                        const rawOld = change?.old ?? change?.oldValue;
                                        const rawNew = change?.new ?? change?.newValue;
                                        const oldVal = rawOld !== undefined && rawOld !== null ? String(rawOld).trim() : '';
                                        const newVal = rawNew !== undefined && rawNew !== null ? String(rawNew).trim() : '-';
                                        const hasOld = oldVal !== '' && oldVal !== '-';
                                        const newValClass = getAuditChangeNewValueClass(meta.tone, fieldName, oldVal, newVal);

                                        return (
                                          <div
                                            key={idx}
                                            className="flex flex-col sm:flex-row sm:items-center"
                                          >
                                            <div className="sm:w-36 shrink-0 px-3 pt-1.5 sm:py-1.5 sm:bg-slate-50/40 dark:sm:bg-zinc-900/40 sm:border-r sm:border-slate-100 dark:sm:border-zinc-800/80 text-slate-500 dark:text-zinc-400 font-medium">
                                              {fieldName}
                                            </div>
                                            <div className="px-3 pb-1.5 pt-0.5 sm:py-1.5 flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
                                              {hasOld && (
                                                <>
                                                  <span className="text-slate-600 dark:text-zinc-300 font-medium break-all">
                                                    {oldVal}
                                                  </span>
                                                  <span className="text-slate-300 dark:text-zinc-600 select-none">→</span>
                                                </>
                                              )}
                                              <span className={`font-semibold break-all ${newValClass}`}>
                                                {newVal}
                                              </span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ol>
                      ) : (
                        <EmptyStatePanel
                          icon={<Clock size={22} className="stroke-[1.8]" />}
                          isFiltered={Boolean(batchLogs.length > 0 && historyTabSearch.trim())}
                          title={
                            batchLogs.length > 0 && historyTabSearch.trim()
                              ? 'Tidak Ada Riwayat yang Cocok'
                              : 'Belum Ada Riwayat Perubahan'
                          }
                          description={
                            batchLogs.length > 0 && historyTabSearch.trim()
                              ? `Tidak ditemukan catatan perubahan yang cocok dengan kata kunci "${historyTabSearch}".`
                              : 'Catatan perubahan batch akan muncul di sini.'
                          }
                          onResetFilter={() => setHistoryTabSearch('')}
                        />
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
            
            {(() => {
              const hasAllocatedTabSelection =
                (activeTab === 'tags' || (activeTab === 'projects' && selectedTagKind === 'allocated')) &&
                selectedTagsToAllocate.length > 0;
              const canShowSelectionActions =
                hasAllocatedTabSelection &&
                (canDeleteBatch || (canAllocateBatch && (selectedTagKind === 'allocated' || (isB2BBatch(activeBatch) && activeBatch?.status !== 'Disuspend'))));

              if (!canDownloadBatch && !canShowSelectionActions) return null;

              return (
                <div className="px-4 sm:px-6 py-3 bg-slate-50/90 dark:bg-zinc-800/90 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
                  <div className="text-xs sm:text-sm font-medium text-slate-500 dark:text-zinc-400 self-start sm:self-center">
                    {hasAllocatedTabSelection ? (
                      <span>
                        <span className="font-bold text-[#c28e62] dark:text-[#d4a379]">{selectedTagsToAllocate.length}</span>{' '}
                        {selectedTagKind === 'allocated' ? 'PIN Teralokasi Terpilih' : 'PIN Tersedia Terpilih'}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-2.5 w-full sm:w-auto justify-end">
                    {canDownloadBatch && (
                      <ModalButton
                        variant={
                          hasAllocatedTabSelection && (canDeleteBatch || (canAllocateBatch && (selectedTagKind === 'allocated' || isB2BBatch(activeBatch))))
                            ? 'secondary'
                            : 'primary'
                        }
                        onClick={() => {
                          if (activeBatch) {
                            openDownloadModal(activeBatch);
                          }
                        }}
                        data-tooltip="Unduh Lembar Cetak PDF A3+ / File CSV"
                        data-tooltip-pos="top"
                      >
                        Unduh
                      </ModalButton>
                    )}
                    {hasAllocatedTabSelection && selectedTagKind === 'allocated' && canAllocateBatch && (
                      <ModalButton
                        variant="secondary"
                        disabled={isDeletingTags}
                        onClick={() => openTagActionConfirm('deallocate')}
                      >
                        <RotateCcw size={14} />
                        <span>Lepas dari Proyek ({selectedTagsToAllocate.length})</span>
                      </ModalButton>
                    )}
                    {canDeleteBatch && hasAllocatedTabSelection && (
                      <ModalButton
                        variant="danger"
                        disabled={isDeletingTags}
                        onClick={() => openTagActionConfirm(selectedTagKind === 'allocated' ? 'delete_allocated' : 'delete_available')}
                      >
                        <Trash2 size={14} />
                        <span>Hapus ({selectedTagsToAllocate.length})</span>
                      </ModalButton>
                    )}
                    {selectedTagKind !== 'allocated' && canAllocateBatch && isB2BBatch(activeBatch) && activeBatch?.status !== 'Disuspend' && activeTab === 'tags' && selectedTagsToAllocate.length > 0 && (
                      <ModalButton
                        variant="primary"
                        onClick={() => setIsAllocateModalOpen(true)}
                      >
                        Alokasikan ke Proyek
                      </ModalButton>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI BEFORE -> AFTER (LEPAS / HAPUS PIN AMAN) */}
      {tagActionModal && activeBatch && tagActionModal.tags.length > 0 && (() => {
        const projectImpacts = Array.from(
          tagActionModal.tags.reduce((acc, t) => {
            const p = (t.project || '').trim();
            if (p) acc.set(p, (acc.get(p) || 0) + 1);
            return acc;
          }, new Map<string, number>()).entries()
        ).map(([name, removed]) => {
          const cur = activeBatchProjects.find((p: any) => p.name === name)?.count ?? removed;
          return { name, currentCount: cur, nextCount: Math.max(0, cur - removed) };
        });

        return (
          <TagActionModal
            isOpen
            mode={tagActionModal.mode}
            batchId={activeBatch.batchId}
            tags={tagActionModal.tags}
            projectImpacts={projectImpacts}
            reason={deleteTagsReason}
            onReasonChange={setDeleteTagsReason}
            isSubmitting={isDeletingTags}
            onClose={() => setTagActionModal(null)}
            onConfirm={handleConfirmTagAction}
          />
        );
      })()}

      {/* DROPDOWN PORTAL KEMBALI DI SINI (HOVER-ACTIVATED & UNBLOCKED SCROLLING) */}
      {openDropdownId && activeDropdownBatch && createPortal(
        <div 
          data-dropdown-menu="true"
          onMouseEnter={cancelCloseActionDropdowns}
          onMouseLeave={() => scheduleCloseActionDropdowns()}
          className={`fixed z-[999991] w-48 bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-1.5 animate-in fade-in zoom-in-95 duration-150 before:content-[''] before:absolute before:inset-x-0 ${
            dropdownDirection === 'up'
              ? '-translate-y-full origin-bottom-right before:-bottom-3 before:h-3'
              : 'origin-top-right before:-top-3 before:h-3'
          }`}
          style={{ 
            top: dropdownPos.top, 
            left: Math.max(12, Math.min(dropdownPos.left - 192, window.innerWidth - 204)), 
          }}
        >
          <button 
            onClick={() => { closeAllActionDropdowns(); openDetailModal(activeDropdownBatch, 'tags'); }}
            className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
          >
            <List size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Detail Batch ID
          </button>

          {canAllocateBatch && isB2BBatch(activeDropdownBatch) && (
            <button 
              onClick={() => { closeAllActionDropdowns(); openDetailModal(activeDropdownBatch, 'projects'); }}
              className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
            >
              <FolderKanban size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Alokasi Proyek
            </button>
          )}
          
          {canDownloadBatch && (
            <button 
              onClick={() => { closeAllActionDropdowns(); openDownloadModal(activeDropdownBatch); }}
              className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
            >
              <Download size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Unduh
            </button>
          )}

          {canEditRedirectUrl && activeDropdownBatch.qrType !== 'static' && (
            <button 
              onClick={() => {
                const b = activeDropdownBatch;
                closeAllActionDropdowns();
                openEditUrlModal(b);
              }}
              className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
            >
              <Globe size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Edit URL Dinamis
            </button>
          )}
          {canSuspendBatch && (
            activeDropdownBatch.status !== 'Disuspend' ? (
              <button 
                onClick={() => { closeAllActionDropdowns(); openSuspendModal(activeDropdownBatch); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Ban size={16} className="text-amber-500 dark:text-amber-400 group-hover:text-amber-600 dark:group-hover:text-amber-300 transition-colors" /> Suspend Batch
              </button>
            ) : (
              <button 
                onClick={() => { closeAllActionDropdowns(); openUnsuspendModal(activeDropdownBatch); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <RotateCcw size={16} className="text-emerald-500 dark:text-emerald-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors" /> Pulihkan Batch
              </button>
            )
          )}
          {canDeleteBatch && (
            <>
              <div className="h-px bg-slate-100 dark:bg-zinc-700 my-1.5 mx-2"></div>
              <button 
                onClick={() => { closeAllActionDropdowns(); confirmDelete(activeDropdownBatch.id); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Trash2 size={16} className="text-rose-400 dark:text-rose-500 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" /> Hapus Batch
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* BRAND DROPDOWN MENU PORTAL (HOVER-ACTIVATED) */}
      {openBrandDropdownId && activeDropdownBrand && createPortal(
        <div 
          data-dropdown-menu="true"
          onMouseEnter={cancelCloseActionDropdowns}
          onMouseLeave={() => scheduleCloseActionDropdowns()}
          className={`fixed z-[999991] w-48 bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-1.5 animate-in fade-in zoom-in-95 duration-150 before:content-[''] before:absolute before:inset-x-0 ${
            brandDropdownDirection === 'up'
              ? '-translate-y-full origin-bottom-right before:-bottom-3 before:h-3'
              : 'origin-top-right before:-top-3 before:h-3'
          }`}
          style={{ 
            top: brandDropdownPos.top, 
            left: Math.max(12, Math.min(brandDropdownPos.left - 192, window.innerWidth - 204)), 
          }}
        >
          <button 
            onClick={() => { closeAllActionDropdowns(); handleOpenDetailBrand(activeDropdownBrand); }}
            className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
          >
            <Eye size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Detail Brand
          </button>
          
          {canManageBrands && (
            <>
              <button 
                onClick={() => { closeAllActionDropdowns(); handleOpenEditBrand(activeDropdownBrand); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Edit3 size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Edit Data Brand
              </button>

              <button 
                onClick={() => { closeAllActionDropdowns(); handleToggleBrandStatus(activeDropdownBrand); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-700/60"
              >
                {(activeDropdownBrand.status || 'Aktif') === 'Aktif' ? (
                  <>
                    <Ban size={16} className="text-rose-500 dark:text-rose-400 group-hover:text-rose-600 transition-colors" />
                    <span className="text-rose-600 dark:text-rose-400">Nonaktifkan Brand</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} className="text-emerald-500 dark:text-emerald-400 group-hover:text-emerald-600 transition-colors" />
                    <span className="text-emerald-600 dark:text-emerald-400">Aktifkan Brand</span>
                  </>
                )}
              </button>

              <div className="h-px bg-slate-100 dark:bg-zinc-700 my-1.5 mx-2"></div>
              
              <button 
                onClick={() => { closeAllActionDropdowns(); handleOpenDeleteBrand(activeDropdownBrand); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Trash2 size={16} className="text-rose-400 dark:text-rose-500 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" /> Hapus Brand
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* PORTAL DROPDOWN MENU AKSI USER (HOVER-ACTIVATED) */}
      {openUserDropdownId && activeDropdownUser && createPortal(
        <div 
          data-dropdown-menu="true"
          onMouseEnter={cancelCloseActionDropdowns}
          onMouseLeave={() => scheduleCloseActionDropdowns()}
          className={`fixed z-[999991] w-48 bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-1.5 animate-in fade-in zoom-in-95 duration-150 before:content-[''] before:absolute before:inset-x-0 ${
            userDropdownDirection === 'up'
              ? '-translate-y-full origin-bottom-right before:-bottom-3 before:h-3'
              : 'origin-top-right before:-top-3 before:h-3'
          }`}
          style={{ 
            top: userDropdownPos.top, 
            left: Math.max(12, Math.min(userDropdownPos.left - 192, window.innerWidth - 204)), 
          }}
        >
          {canManageUsers && (isAdminRole || normalizeRole(activeDropdownUser.role) !== 'Super Admin') ? (
            <>
              <button 
                onClick={() => { closeAllActionDropdowns(); handleOpenEditUser(activeDropdownUser); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Edit3 size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Edit Pengguna
              </button>

              <button 
                onClick={() => { closeAllActionDropdowns(); openUserResetPasswordPage(activeDropdownUser); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#c28e62] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <KeyRound size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#c28e62] transition-colors" /> Reset Password
              </button>

              {(() => {
                const isSelfDropdownUser = Boolean(currentUser && activeDropdownUser.id === currentUser.id);
                return (
                  <>
                    <button 
                      type="button"
                      disabled={isSelfDropdownUser && (activeDropdownUser.status || 'Aktif') === 'Aktif'}
                      onClick={() => { closeAllActionDropdowns(); handleToggleUserStatus(activeDropdownUser); }}
                      className={`w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium rounded-full transition-colors flex items-center gap-2 group my-0.5 ${
                        isSelfDropdownUser && (activeDropdownUser.status || 'Aktif') === 'Aktif'
                          ? 'opacity-45 cursor-not-allowed'
                          : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-700/60'
                      }`}
                    >
                      {(activeDropdownUser.status || 'Aktif') === 'Aktif' ? (
                        <>
                          <Ban size={16} className="text-rose-500 dark:text-rose-400 group-hover:text-rose-600 transition-colors" />
                          <span className="text-rose-600 dark:text-rose-400">
                            {isSelfDropdownUser ? 'Nonaktifkan (Akun Anda)' : 'Nonaktifkan Akun'}
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={16} className="text-emerald-500 dark:text-emerald-400 group-hover:text-emerald-600 transition-colors" />
                          <span className="text-emerald-600 dark:text-emerald-400">Aktifkan Akun</span>
                        </>
                      )}
                    </button>

                    <div className="h-px bg-slate-100 dark:bg-zinc-700 my-1.5 mx-2"></div>
                    
                    <button 
                      type="button"
                      disabled={isSelfDropdownUser}
                      onClick={() => { closeAllActionDropdowns(); handleOpenDeleteUser(activeDropdownUser); }}
                      className={`w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 rounded-full transition-colors flex items-center gap-2 group my-0.5 ${
                        isSelfDropdownUser
                          ? 'opacity-45 cursor-not-allowed'
                          : 'hover:bg-rose-50 dark:hover:bg-rose-900/30 cursor-pointer'
                      }`}
                    >
                      <Trash2 size={16} className="text-rose-400 dark:text-rose-500 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" />
                      {isSelfDropdownUser ? 'Hapus (Akun Anda)' : 'Hapus Pengguna'}
                    </button>
                  </>
                );
              })()}
            </>
          ) : (
            <div className="px-4 py-2.5 text-xs text-slate-400 dark:text-zinc-500 italic text-center">
              Akses terbatas Super Admin
            </div>
          )}
        </div>,
        document.body
      )}

      {/* MODAL KONFIRMASI HAPUS */}
      {isDeleteModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setIsDeleteModalOpen(false); setBatchToDelete(null); } }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-sm overflow-hidden text-center p-6 mx-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsDeleteModalOpen(false); setBatchToDelete(null); }} />
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">Pindahkan Batch ke Tempat Sampah?</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-6 leading-relaxed">
              Batch ini beserta seluruh Tag, PIN, dan Riwayat Perubahannya akan dipindahkan ke <strong>Tempat Sampah</strong> dan dapat dipulihkan dalam 30 hari sebelum dihapus permanen.
            </p>
            <div className="flex gap-2.5 justify-center items-center">
              <ModalButton
                variant="secondary"
                layout="equal"
                onClick={() => { setIsDeleteModalOpen(false); setBatchToDelete(null); }}
              >
                Batal
              </ModalButton>
              <ModalButton variant="danger" layout="equal" onClick={handleDeleteBatch}>
                Ya, Hapus
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SUSPEND / RECALL */}
      {isSuspendModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsSuspendModalOpen(false); }}
          className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10050] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-md max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => setIsSuspendModalOpen(false)} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                  <Ban size={19} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  Suspend Batch
                </h3>
              </div>
            </div>
            
            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm border border-amber-200 dark:border-amber-800/60 leading-relaxed">
                Tindakan ini akan menangguhkan seluruh tag di dalam batch <strong>{activeBatch?.batchId}</strong>. Gunakan jika terdapat masalah kendali mutu, cacat produksi masal, atau anomali verifikasi.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1">
                  Alasan Suspend <span className="text-rose-500">*</span>
                </label>
                <textarea 
                  rows={4}
                  placeholder="Contoh: Penangguhan batch karena tidak lolos Quality Control (QC), cacat produksi masal, atau investigasi material..."
                  value={suspendForm.reason}
                  onChange={(e) => setSuspendForm({ reason: e.target.value })}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none resize-none font-medium transition-all"
                ></textarea>
              </div>
            </div>
            
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row justify-end gap-2.5 flex-shrink-0">
              <ModalButton variant="secondary" onClick={() => setIsSuspendModalOpen(false)}>
                Batal
              </ModalButton>
              <ModalButton
                variant="warning"
                onClick={handleSuspendBatch}
                disabled={!suspendForm.reason.trim()}
              >
                Suspend Batch
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PULIHKAN BATCH (UNSUSPEND) */}
      {isUnsuspendModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsUnsuspendModalOpen(false); }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10050] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-md max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => setIsUnsuspendModalOpen(false)} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                  <RotateCcw size={19} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  Pulihkan Batch
                </h3>
              </div>
            </div>
            
            <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
              <div className="bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 p-3.5 sm:p-4 rounded-2xl text-xs sm:text-sm border border-emerald-200 dark:border-emerald-800/60 leading-relaxed">
                Tindakan ini akan mengaktifkan kembali seluruh tag di dalam batch <strong>{activeBatch?.batchId}</strong> ke status Aktif sehingga dapat dialokasikan dan diverifikasi normal.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center gap-1">
                  Alasan Pemulihan <span className="text-rose-500">*</span>
                </label>
                <textarea 
                  rows={4}
                  placeholder="Contoh: Kesalahan klik saat melakukan suspend, atau batch telah diverifikasi ulang lolos kendali mutu dan aman digunakan..."
                  value={unsuspendForm.reason}
                  onChange={(e) => setUnsuspendForm({ reason: e.target.value })}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none resize-none font-medium transition-all"
                ></textarea>
              </div>
            </div>
            
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row justify-end gap-2.5 flex-shrink-0">
              <ModalButton variant="secondary" onClick={() => setIsUnsuspendModalOpen(false)}>
                Batal
              </ModalButton>
              <ModalButton
                variant="success"
                onClick={handleUnsuspendBatch}
                disabled={!unsuspendForm.reason.trim()}
              >
                Pulihkan Batch
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PILIHAN DOWNLOAD (SIMPEL & ELEGAN) */}
      {canDownloadBatch && isDownloadModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsDownloadModalOpen(false); }}
          className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10000] flex items-center justify-center p-3 sm:p-5 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 w-full max-w-xl max-h-[86dvh] flex flex-col overflow-hidden">
            <ModalCloseButton onClick={() => setIsDownloadModalOpen(false)} />
            <div className="px-5 pr-12 py-3.5 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#c28e62]/10 dark:bg-zinc-800 flex items-center justify-center text-[#c28e62] shrink-0">
                  <Download size={18} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">Unduh Data Batch</h3>
              </div>
            </div>
            
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 min-h-0">
              <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-3.5">
                Pilih format unduhan untuk batch <span className="font-bold text-slate-700 dark:text-zinc-200">{batchToDownload?.batchId}</span>:
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Opsi 1: PDF */}
                <button 
                  type="button"
                  onClick={() => handleDownloadPDF()}
                  className="group flex flex-col text-left p-4 rounded-xl border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] hover:bg-[#fcf7f3] dark:hover:bg-zinc-800/60 transition-all bg-white dark:bg-zinc-900 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#fcf7f3] dark:bg-zinc-800 text-[#c28e62] flex items-center justify-center mb-2.5 group-hover:bg-[#c28e62] group-hover:text-white transition-colors">
                    <Printer size={17} />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm mb-1 group-hover:text-[#c28e62] transition-colors">
                    Cetak Stiker (PDF {activeTagTemplate.sheet.preset})
                  </h4>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                    {activeTagTemplate.sticker.widthMm}×{activeTagTemplate.sticker.heightMm} mm · {activeTagGrid.perPage} label per lembar ({activeTagGrid.cols}×{activeTagGrid.rows}).
                  </p>
                </button>

                {/* Opsi 2: Excel */}
                <button 
                  type="button"
                  onClick={handleDownloadExcel}
                  className="group flex flex-col text-left p-4 rounded-xl border border-slate-200 dark:border-zinc-700 hover:border-emerald-500 dark:hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-zinc-800/60 transition-all bg-white dark:bg-zinc-900 cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-zinc-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-2.5 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                    <FileSpreadsheet size={17} />
                  </div>
                  <h4 className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm mb-1 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    Data Tag (Excel / CSV)
                  </h4>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 leading-relaxed">
                    Rekap nomor seri, PIN autentikasi, dan tautan verifikasi.
                  </p>
                </button>
              </div>

              {/* Template Layout & Custom Canvas Studio */}
              <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-zinc-800 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                      Template Tag
                    </label>
                    <CustomSelect
                      value={activeTagTemplate.id}
                      onChange={(val) => handleSelectTagTemplate(val)}
                      placeholder="Pilih Template"
                      searchable={tagTemplates.length > 5}
                      minDropdownWidth={260}
                      buttonClassName="w-full h-9 px-3.5 rounded-full border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-[#c28e62] cursor-pointer flex items-center justify-between gap-2"
                      options={tagTemplates.map((tpl) => ({
                        value: tpl.id,
                        label: tpl.name,
                        badge: tpl.sheet.preset,
                        isNew: !tpl.isBuiltIn && isRecentlyCreated(tpl.createdAt, tpl.id),
                      }))}
                    />
                  </div>
                  {canEditTagLayout && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDownloadModalOpen(false);
                        handleOpenTagStudio();
                      }}
                      className="sm:mt-4 h-9 px-4 rounded-full border border-[#c28e62]/40 bg-[#fcf7f3] dark:bg-zinc-800 hover:bg-[#c28e62] text-[#c28e62] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 active:scale-95"
                    >
                      <Sliders size={14} />
                      <span>Edit Layout</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setShowLabelGuide(!showLabelGuide)}
                  className="w-full flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-zinc-800/50 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Tag size={14} className="text-[#c28e62]" />
                    <span>
                      Preview Tag ({activeTagTemplate.sticker.widthMm} × {activeTagTemplate.sticker.heightMm} mm)
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-zinc-500 flex items-center gap-1">
                    {showLabelGuide ? 'Tutup' : 'Lihat'}
                    <ChevronDown size={14} className={`transform transition-transform ${showLabelGuide ? 'rotate-180' : ''}`} />
                  </span>
                </button>

                {showLabelGuide && (
                  <div className="mt-2 p-3 bg-slate-50 dark:bg-zinc-950/60 rounded-xl border border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row items-center gap-3.5">
                    <div className="relative shrink-0 flex items-center justify-center p-2.5 bg-slate-100 dark:bg-zinc-900 rounded-xl border border-slate-200 dark:border-zinc-800">
                      <Suspense fallback={<div className="w-28 h-28 rounded-lg bg-slate-200/70 dark:bg-zinc-800 animate-pulse" />}>
                        <TagStickerPreview
                          template={activeTagTemplate}
                          pxPerMm={Math.min(
                            3.4,
                            140 / Math.max(10, activeTagTemplate.sticker.widthMm),
                            155 / Math.max(10, activeTagTemplate.sticker.heightMm)
                          )}
                          sampleBatch={batchToDownload}
                        />
                      </Suspense>
                    </div>

                    <div className="flex-1 min-w-0 text-left space-y-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-zinc-200 truncate">{activeTagTemplate.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 line-clamp-2">{activeTagTemplate.description}</div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-0.5 text-[11px]">
                        <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                          <div className="text-slate-400 dark:text-zinc-500">Ukuran Stiker</div>
                          <div className="font-mono font-bold text-slate-700 dark:text-zinc-200">
                            {activeTagTemplate.sticker.widthMm} × {activeTagTemplate.sticker.heightMm} mm
                          </div>
                        </div>
                        <div className="p-2 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                          <div className="text-slate-400 dark:text-zinc-500">Kertas &amp; Isi</div>
                          <div className="font-mono font-bold text-slate-700 dark:text-zinc-200">
                            {activeTagTemplate.sheet.preset} · {activeTagGrid.perPage}/hlm
                          </div>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                        Elemen aktif: {activeTagTemplate.layers.filter((l) => l.visible).map((l) => l.label).join(', ')}.
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-zinc-800/50 border-t border-slate-100 dark:border-zinc-800 flex justify-end shrink-0">
              <ModalButton variant="secondary" onClick={() => setIsDownloadModalOpen(false)}>
                Tutup
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LOADING PDF */}
      {isDownloadingLayout && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 w-full max-w-sm overflow-hidden text-center p-6 sm:p-7 flex flex-col items-center mx-4">
            <div className="relative w-14 h-14 mb-3.5">
              <div className="absolute inset-0 border-4 border-slate-100 dark:border-zinc-800 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-[#c28e62] rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center text-[#c28e62]">
                <Printer size={20} />
              </div>
            </div>
            <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm sm:text-base mb-1">Memproses Layout A3+</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Menyusun tag ke format vektor presisi...</p>
          </div>
        </div>
      )}

      {/* MODAL LOADING EXCEL */}
      {isDownloadingExcel && (
        <div className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10000] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 w-full max-w-sm overflow-hidden text-center p-6 sm:p-7 flex flex-col items-center mx-4">
            <div className="relative w-14 h-14 mb-3.5">
              <div className="absolute inset-0 border-4 border-slate-100 dark:border-zinc-800 rounded-full"></div>
              <div className="absolute inset-0 border-4 border-emerald-500 rounded-full border-t-transparent animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center text-emerald-600">
                <FileSpreadsheet size={20} />
              </div>
            </div>
            <h3 className="font-bold text-slate-800 dark:text-zinc-100 text-sm sm:text-base mb-1">Menyiapkan File Excel</h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400">Mengekspor daftar tag dan PIN (.xlsx)...</p>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL BRAND MANAGEMENT (CRUD & LINKED OWNER) */}
      {/* ============================================================== */}

      {/* MODAL 1: TAMBAH / EDIT BRAND */}
      {(isCreateBrandModalOpen || isEditBrandModalOpen) && (
        <div 
          onClick={(e) => { 
            if (e.target === e.currentTarget) { 
              setIsCreateBrandModalOpen(false); 
              setIsEditBrandModalOpen(false); 
            } 
          }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10005] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsCreateBrandModalOpen(false); setIsEditBrandModalOpen(false); }} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  <Building2 size={20} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  {isEditBrandModalOpen ? 'Edit Data Brand' : 'Tambah Brand / Merk'}
                </h3>
              </div>
            </div>
            
            {/* MODAL FORM BODY */}
            <div className="p-5 sm:p-6 overflow-y-auto overflow-x-hidden scrollbar-thin space-y-4 sm:space-y-4.5 flex-1">
              {/* TOP ROW: KOLOM KIRI (UPLOAD LOGO 1:1) & KOLOM KANAN (NAMA BRAND & PENANGGUNG JAWAB) */}
              <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5 w-full">
                {/* KOLOM KIRI: UPLOAD LOGO BRAND (1:1 KOTAK) */}
                <div className="w-full sm:w-auto flex flex-col items-center sm:items-start flex-shrink-0">
                  <div className="relative w-32 h-32 sm:w-36 sm:h-36">
                    <input 
                      type="file" 
                      id="brand-logo-file-input" 
                      accept="image/*" 
                      onChange={handleLogoFileUpload} 
                      className="hidden" 
                    />
                    <label
                      htmlFor="brand-logo-file-input"
                      className={`w-full h-full aspect-square rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative group ${
                        brandForm.logo 
                          ? 'border-[#c28e62] bg-slate-50 dark:bg-zinc-800' 
                          : 'border-slate-300 dark:border-zinc-700 hover:border-[#c28e62] bg-slate-50/50 dark:bg-zinc-800/50 hover:bg-[#fcf7f3] dark:hover:bg-zinc-800'
                      }`}
                    >
                      {brandForm.logo ? (
                        <>
                          <img 
                            src={brandForm.logo} 
                            alt="" 
                            onError={(e) => {
                              const el = e.currentTarget;
                              el.onerror = null;
                              el.src = getBrandInitialsLogo(brandForm.name || 'Brand');
                            }}
                            className="w-full h-full object-cover" 
                          />
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-black/60 lg:inset-0 lg:bg-black/50 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-semibold gap-1">
                            <Upload size={16} />
                            <span>Ganti Logo</span>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1 p-2.5 text-center text-slate-400 dark:text-zinc-500">
                          <div className="w-9 h-9 rounded-full bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center">
                            <Upload size={18} />
                          </div>
                          <span className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                            Unggah Logo
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500 leading-snug">
                            JPG, PNG, WEBP · Maks 5MB · 1:1
                          </span>
                        </div>
                      )}
                    </label>

                    {brandForm.logo && (
                      <button
                        type="button"
                        onClick={() => setBrandForm(prev => ({ ...prev, logo: '' }))}
                        className="absolute -top-1.5 -right-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 transition-colors cursor-pointer z-10"
                        data-tooltip="Hapus logo brand"
                        data-tooltip-pos="top"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>

                {/* KOLOM KANAN: NAMA BRAND & PENANGGUNG JAWAB */}
                <div className="flex-1 w-full min-w-0 space-y-3.5">
                  {/* NAMA BRAND (SATU-SATUNYA YANG WAJIB) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                      Nama Brand / Merk <span className="text-rose-500">*</span>
                    </label>
                    <input 
                      type="text" 
                      placeholder="Contoh: Sumas, Somethinc, Avoskin, Skintific" 
                      value={brandForm.name}
                      onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
                      className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full px-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-semibold transition-all" 
                    />
                  </div>

                  {/* AKUN PENGGUNA TERHUBUNG (OPSIONAL) */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                        Akun Pengguna
                      </label>
                      <button
                        type="button"
                        onClick={handleOpenCreateUser}
                        className="text-[11px] font-semibold text-[#c28e62] dark:text-[#d4a379] hover:underline cursor-pointer"
                      >
                        <span>+ Akun Baru</span>
                      </button>
                    </div>
                    
                    <CustomSelect
                      value={brandForm.ownerId}
                      onChange={(val) => setBrandForm({ ...brandForm, ownerId: val })}
                      placeholder="-- Belum Ditetapkan --"
                      searchPlaceholder="Cari nama pemilik..."
                      searchable={true}
                      buttonClassName="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 cursor-pointer flex justify-between items-center transition-colors select-none font-medium truncate"
                      options={[
                        {
                          value: '',
                          label: '-- Belum Ditetapkan --',
                          avatar: null
                        },
                        ...users.map((u) => ({
                          value: u.id,
                          label: `${u.name} (${u.role})`,
                          avatar: u.avatar || getInitialsAvatar(u.name, u.id || u.email || u.name)
                        }))
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* MODEL BISNIS (TOGGLE SEPERTI TIPE QR DI TAMBAH BATCH) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Model Bisnis
                </label>
                <div className="grid grid-cols-2 gap-2 h-[42px] p-1 bg-slate-100 dark:bg-zinc-800 rounded-full">
                  <button
                    type="button"
                    onClick={() => setBrandForm({ ...brandForm, businessType: 'B2B' })}
                    className={`inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      brandForm.businessType === 'B2B'
                        ? 'bg-white dark:bg-zinc-900 text-[#c28e62]'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <Building2 size={15} />
                    <span>B2B</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrandForm({ ...brandForm, businessType: 'Retail' })}
                    className={`inline-flex items-center justify-center gap-2 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                      brandForm.businessType === 'Retail'
                        ? 'bg-white dark:bg-zinc-900 text-[#c28e62]'
                        : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                    }`}
                  >
                    <ShoppingBag size={15} />
                    <span>Retail</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1.5 px-1">
                  {brandForm.businessType === 'B2B'
                    ? 'B2B: Mendukung fitur alokasi tag ke proyek fisik.'
                    : 'Retail: Katalog produk terdaftar & verifikasi keaslian konsumen.'}
                </p>
              </div>

              {/* DESKRIPSI BRAND (PALING BAWAH) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Deskripsi Brand
                </label>
                <textarea 
                  rows={3}
                  placeholder="Tuliskan catatan profil merk, katalog produk, atau keterangan..." 
                  value={brandForm.description}
                  onChange={(e) => setBrandForm({ ...brandForm, description: e.target.value })}
                  className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-4 py-3 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none resize-none transition-all font-medium placeholder:font-normal" 
                ></textarea>
              </div>
            </div>
            
            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-end flex-shrink-0">
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <ModalButton
                  variant="secondary"
                  onClick={() => { setIsCreateBrandModalOpen(false); setIsEditBrandModalOpen(false); }}
                >
                  Batal
                </ModalButton>
                <ModalButton
                  variant="primary"
                  onClick={isEditBrandModalOpen ? handleUpdateBrand : handleCreateBrand}
                  disabled={!brandForm.name.trim()}
                >
                  {isEditBrandModalOpen ? 'Simpan Perubahan' : 'Buat Brand Sekarang'}
                </ModalButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL USER MANAGEMENT: DAFTAR / EDIT PENGGUNA LOGIN */}
      {(isCreateUserModalOpen || isEditUserModalOpen) && (
        <div 
          onClick={(e) => { 
            if (e.target === e.currentTarget) { 
              setIsCreateUserModalOpen(false); 
              setIsEditUserModalOpen(false); 
              setIsResetPasswordMode(false);
            } 
          }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-2xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsCreateUserModalOpen(false); setIsEditUserModalOpen(false); setIsResetPasswordMode(false); }} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  {isEditUserModalOpen ? <Users size={18} /> : <UserPlus size={18} />}
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  {isEditUserModalOpen ? 'Edit Pengguna' : 'Tambah Pengguna Baru'}
                </h3>
              </div>
            </div>
            
            {/* MODAL FORM BODY */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {/* TOP ROW: KOLOM KIRI (FOTO PROFIL) & KOLOM KANAN (NAMA LENGKAP & USERNAME) */}
              <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-4 sm:gap-5">
                {/* KOLOM KIRI: UPLOAD FOTO PROFIL */}
                <div className="w-full sm:w-44 flex flex-col items-center sm:items-stretch flex-shrink-0">
                  <div className="relative w-36 h-36 sm:w-full sm:h-full sm:flex-1 sm:min-h-[152px]">
                    <input 
                      type="file" 
                      id="user-avatar-file-input" 
                      accept="image/*" 
                      onChange={handleUserAvatarUpload} 
                      className="hidden" 
                    />
                    <label
                      htmlFor="user-avatar-file-input"
                      className={`w-full h-full aspect-square sm:aspect-auto rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden relative group ${
                        userForm.avatar 
                          ? 'border-[#c28e62] bg-slate-50 dark:bg-zinc-800' 
                          : 'border-slate-300 dark:border-zinc-700 hover:border-[#c28e62] bg-slate-50/50 dark:bg-zinc-800/50 hover:bg-[#fcf7f3] dark:hover:bg-zinc-800'
                      }`}
                    >
                      {userForm.avatar ? (
                        <>
                          <img 
                            src={userForm.avatar} 
                            alt="Foto Profil" 
                            onError={(e) => {
                              const el = e.currentTarget;
                              el.onerror = null;
                              el.src = getInitialsAvatar(userForm.name || 'Pengguna');
                            }}
                            className="w-full h-full object-cover" 
                          />
                          <div className="absolute inset-x-0 bottom-0 py-1.5 bg-black/60 lg:inset-0 lg:bg-black/50 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[11px] font-semibold gap-1">
                            <Upload size={16} />
                            <span>Ganti Foto</span>
                          </div>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1 p-2.5 text-center text-slate-400 dark:text-zinc-500">
                          <div className="w-9 h-9 rounded-full bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center">
                            <Upload size={18} />
                          </div>
                          <span className="text-[11px] font-bold text-slate-700 dark:text-zinc-300">
                            Unggah Foto
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-zinc-500 leading-snug">
                            JPG, PNG, WEBP · Maks 5MB · 1:1
                          </span>
                        </div>
                      )}
                    </label>

                    {userForm.avatar && (
                      <button
                        type="button"
                        onClick={() => setUserForm(prev => ({ ...prev, avatar: '' }))}
                        className="absolute -top-1.5 -right-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-1 transition-colors cursor-pointer z-10"
                        data-tooltip="Hapus foto"
                        data-tooltip-pos="top"
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>

                {/* KOLOM KANAN: NAMA LENGKAP & USERNAME */}
                <div className="flex-1 w-full space-y-3.5 min-w-0">
                  {/* Nama Lengkap */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                      Nama Lengkap <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                      <input 
                        type="text" 
                        placeholder="Cth: Rina Wijaya" 
                        value={userForm.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setUserForm(prev => {
                            const prevAuto = slugifyUsername(prev.name || '');
                            const shouldAutoSlug = !prev.id && (!prev.username || prev.username === prevAuto);
                            return {
                              ...prev,
                              name: val,
                              username: shouldAutoSlug ? slugifyUsername(val) : prev.username
                            };
                          });
                        }}
                        className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none transition-all" 
                      />
                    </div>
                  </div>

                  {/* Username (ID Unik Login selain Email) */}
                  <UsernameField
                    value={userForm.username}
                    onChange={(nextUsername) => setUserForm(prev => ({ ...prev, username: nextUsername }))}
                    currentSavedUsername={isEditUserModalOpen ? users.find(u => u.id === userForm.id)?.username : undefined}
                    excludeUserId={isEditUserModalOpen ? userForm.id : undefined}
                    onCheckAvailability={(u, exclId) => api.checkUsername(u, exclId)}
                    localTakenUsernames={otherTakenUsernames}
                    onStatusChange={setUserFormUsernameStatus}
                  />
                </div>
              </div>

              {/* BARIS BAWAH: EMAIL & WHATSAPP, HAK AKSES & BRAND YANG DIKELOLA */}
              <div className="space-y-3.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Email */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                      <span>Email <span className="text-rose-500">*</span></span>
                      {userForm.email.trim().length > 0 && !isValidEmail(userForm.email) && (
                        <span className="text-[10px] text-rose-500 font-medium">Format email tidak valid</span>
                      )}
                    </label>
                    <div className="relative">
                      <Mail size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${userForm.email.trim().length > 0 && !isValidEmail(userForm.email) ? 'text-rose-500' : 'text-slate-400 dark:text-zinc-500'}`} />
                      <input 
                        type="email" 
                        placeholder="email@perusahaan.com" 
                        value={userForm.email}
                        onChange={(e) => setUserForm(prev => ({ ...prev, email: e.target.value }))}
                        className={`w-full bg-white dark:bg-zinc-800 border rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 outline-none transition-all ${
                          userForm.email.trim().length > 0 && !isValidEmail(userForm.email)
                            ? 'border-rose-400 dark:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                            : 'border-slate-200 dark:border-zinc-700 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20'
                        }`} 
                      />
                    </div>
                  </div>

                  {/* Nomor WhatsApp */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                      <span>WhatsApp</span>
                      <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500">Opsional</span>
                    </label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                      <input 
                        type="tel" 
                        placeholder="Cth: +62 812-3456-7890" 
                        value={userForm.phone}
                        onChange={(e) => setUserForm(prev => ({ ...prev, phone: e.target.value }))}
                        className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none transition-all" 
                      />
                    </div>
                  </div>
                </div>

                {/* Hak Akses */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Hak Akses <span className="text-rose-500">*</span>
                  </label>
                  <CustomSelect
                    value={userForm.role}
                    onChange={(val) => setUserForm({ ...userForm, role: val })}
                    placeholder="Pilih Peran"
                    buttonClassName="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 cursor-pointer flex justify-between items-center transition-colors select-none font-medium"
                    options={(isAdminRole ? userRolesList : userRolesList.filter(r => r !== 'Super Admin')).map(r => ({
                      value: r,
                      label: r
                    }))}
                  />
                </div>

                {isEditUserModalOpen && (() => {
                  const isEditingSelf = Boolean(currentUser && userForm.id === currentUser.id);
                  return (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                        Status Akun
                      </label>
                      <div className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-800/50">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-2.5 h-2.5 rounded-full ${userForm.status === 'Aktif' ? 'bg-emerald-500 ring-4 ring-emerald-500/20' : 'bg-rose-500 ring-4 ring-rose-500/20'}`} />
                          <div>
                            <div className="text-xs font-bold text-slate-800 dark:text-zinc-200">
                              {userForm.status === 'Aktif' ? 'Akun Aktif' : 'Akun Dinonaktifkan'}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                              {isEditingSelf
                                ? 'Akun aktif yang sedang Anda gunakan tidak dapat dinonaktifkan sendiri'
                                : userForm.status === 'Aktif'
                                  ? 'Pengguna dapat masuk dan mengakses sistem'
                                  : 'Pengguna diblokir sementara dari akses login'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={isEditingSelf && userForm.status === 'Aktif'}
                          onClick={() => setUserForm(prev => ({ ...prev, status: prev.status === 'Aktif' ? 'Nonaktif' : 'Aktif' }))}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all flex items-center gap-1.5 ${
                            isEditingSelf && userForm.status === 'Aktif'
                              ? 'opacity-45 cursor-not-allowed bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-700'
                              : userForm.status === 'Aktif'
                                ? 'cursor-pointer bg-rose-50 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                                : 'cursor-pointer bg-emerald-50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                          }`}
                        >
                          {userForm.status === 'Aktif' ? (
                            <>
                              <Ban size={13} />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={13} />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })()}

                {isEditUserModalOpen ? (
                  /* MODE EDIT PENGGUNA: FITUR RESET PASSWORD */
                  !isResetPasswordMode ? (
                    <div className="p-3.5 rounded-2xl border border-slate-200/80 dark:border-zinc-700 bg-slate-50/70 dark:bg-zinc-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center shrink-0">
                          <KeyRound size={17} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-800 dark:text-zinc-200">Reset Kata Sandi</div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">Atur ulang kata sandi pengguna ini jika lupa atau perlu diperbarui</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsResetPasswordMode(true);
                          generateRandomPassword();
                          setShowPassword(true);
                          setShowConfirmPassword(true);
                        }}
                        className="h-9 px-4 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold inline-flex items-center justify-center transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-95"
                      >
                        Reset Password
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl border border-[#c28e62]/40 bg-[#fcf7f3]/70 dark:bg-zinc-800/80 space-y-3.5 animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center justify-between pb-2 border-b border-[#c28e62]/20">
                        <div className="flex items-center gap-2 text-[#c28e62] dark:text-[#d4a379] font-bold text-xs">
                          <KeyRound size={16} />
                          <span>Form Reset Kata Sandi</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsResetPasswordMode(false);
                            setUserForm(prev => ({ ...prev, password: '', confirmPassword: '' }));
                          }}
                          className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          Batalkan Reset
                        </button>
                      </div>

                      {/* Sandi Baru */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                            Kata Sandi Baru <span className="text-rose-500">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={generateRandomPassword}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#c28e62] dark:text-[#d4a379] hover:underline cursor-pointer"
                          >
                            <Sparkles size={11} />
                            <span>Acak Sandi</span>
                          </button>
                        </div>
                        <div className="relative">
                          <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                          <input 
                            type={showPassword ? 'text' : 'password'}
                            placeholder="Masukkan kata sandi baru" 
                            value={userForm.password}
                            onChange={(e) => setUserForm(prev => ({ ...prev, password: e.target.value }))}
                            className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-mono transition-all" 
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                          >
                            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>

                      {/* Tulis Ulang Sandi */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                            Tulis Ulang Kata Sandi Baru <span className="text-rose-500">*</span>
                          </label>
                          {userForm.password && userForm.confirmPassword && (
                            userForm.password === userForm.confirmPassword ? (
                              <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">Cocok</span>
                            ) : (
                              <span className="text-rose-500 text-[11px] font-medium">Tidak cocok</span>
                            )
                          )}
                        </div>
                        <div className="relative">
                          <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                          <input 
                            type={showConfirmPassword ? 'text' : 'password'}
                            placeholder="Konfirmasi kata sandi baru" 
                            value={userForm.confirmPassword}
                            onChange={(e) => setUserForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                            className={`w-full bg-white dark:bg-zinc-800 border rounded-full pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 outline-none font-mono transition-all ${
                              userForm.password && userForm.confirmPassword && userForm.password !== userForm.confirmPassword
                                ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                                : 'border-slate-200 dark:border-zinc-700 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20'
                            }`} 
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                          >
                            {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                ) : (
                  /* MODE TAMBAH PENGGUNA BARU: SANDI & KONFIRMASI */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Sandi Baru */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                          Sandi Baru <span className="text-rose-500">*</span>
                        </label>
                        <button
                          type="button"
                          onClick={generateRandomPassword}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#c28e62] dark:text-[#d4a379] hover:underline cursor-pointer"
                        >
                          <Sparkles size={11} />
                          <span>Acak Sandi</span>
                        </button>
                      </div>
                      <div className="relative">
                        <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        <input 
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Masukkan sandi" 
                          value={userForm.password}
                          onChange={(e) => setUserForm(prev => ({ ...prev, password: e.target.value }))}
                          className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-mono transition-all" 
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    {/* Tulis Ulang Sandi */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-700 dark:text-zinc-300">
                          Tulis Ulang Sandi <span className="text-rose-500">*</span>
                        </label>
                        {userForm.password && userForm.confirmPassword && (
                          userForm.password === userForm.confirmPassword ? (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-medium">Cocok</span>
                          ) : (
                            <span className="text-rose-500 text-[11px] font-medium">Tidak cocok</span>
                          )
                        )}
                      </div>
                      <div className="relative">
                        <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                        <input 
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="Tulis ulang sandi" 
                          value={userForm.confirmPassword}
                          onChange={(e) => setUserForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                          className={`w-full bg-white dark:bg-zinc-800 border rounded-full pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 outline-none font-mono transition-all ${
                            userForm.password && userForm.confirmPassword && userForm.password !== userForm.confirmPassword
                              ? 'border-rose-400 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                              : 'border-slate-200 dark:border-zinc-700 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20'
                          }`} 
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 cursor-pointer p-0.5"
                        >
                          {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-end gap-2.5 flex-shrink-0">
              <ModalButton
                variant="secondary"
                onClick={() => { setIsCreateUserModalOpen(false); setIsEditUserModalOpen(false); setIsResetPasswordMode(false); }}
              >
                Batal
              </ModalButton>
              <ModalButton
                variant="primary"
                onClick={isEditUserModalOpen ? handleUpdateUser : handleCreateUser}
                disabled={
                  !userForm.name.trim() || 
                  (userFormUsernameStatus !== null && !userFormUsernameStatus.canSubmit) ||
                  !userForm.email.trim() || 
                  !isValidEmail(userForm.email) ||
                  (!isEditUserModalOpen && (!userForm.password.trim() || userForm.password !== userForm.confirmPassword)) ||
                  (isEditUserModalOpen && isResetPasswordMode && (!userForm.password.trim() || userForm.password !== userForm.confirmPassword))
                }
              >
                {isEditUserModalOpen ? 'Simpan Perubahan' : 'Tambah Pengguna'}
              </ModalButton>
            </div>
          </div>
        </div>
      )}



      {/* MODAL KONFIRMASI HAPUS PENGGUNA */}
      {isDeleteUserModalOpen && userToDelete && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setIsDeleteUserModalOpen(false); setUserToDelete(null); } }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-sm overflow-hidden text-center p-6 mx-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsDeleteUserModalOpen(false); setUserToDelete(null); }} />
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">Pindahkan Pengguna ke Tempat Sampah?</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-4 leading-relaxed">
              Akun <strong>{userToDelete.name}</strong> ({userToDelete.email}) akan dinonaktifkan dan dipindahkan ke <strong>Tempat Sampah</strong> selama 30 hari sebelum dihapus permanen.
            </p>
            {(() => {
              const ownedCount = brands.filter(b => b.ownerId === userToDelete.id).length;
              return ownedCount > 0 ? (
                <div className="bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-3 mb-4 text-xs text-left leading-relaxed">
                  ⚠️ <strong>Perhatian:</strong> Pengguna ini tercatat sebagai pemilik dari {ownedCount} brand.
                </div>
              ) : null;
            })()}
            <div className="flex gap-2.5 justify-center items-center">
              <ModalButton
                variant="secondary"
                layout="equal"
                onClick={() => { setIsDeleteUserModalOpen(false); setUserToDelete(null); }}
              >
                Batal
              </ModalButton>
              <ModalButton variant="danger" layout="equal" onClick={handleConfirmDeleteUser}>
                Ya, Hapus
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL AKUN PENGGUNA */}
      {isDetailUserModalOpen && userToView && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setIsDetailUserModalOpen(false); setUserToView(null); setIsUserBrandsExpanded(false); setIsUserProductsExpanded(false); } }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10005] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 w-full max-w-3xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90dvh] shadow-2xl">
            <ModalCloseButton onClick={() => { setIsDetailUserModalOpen(false); setUserToView(null); setIsUserBrandsExpanded(false); setIsUserProductsExpanded(false); }} />
            {/* HEADER MODAL: CUKUP ICON DAN JUDUL MODAL TANPA SUBTITLE */}
            <div className="px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-zinc-800/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#c28e62]/10 dark:bg-[#c28e62]/20 text-[#c28e62] flex items-center justify-center font-bold border border-[#c28e62]/20 shrink-0">
                  <Users size={20} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  Detail Akun Pengguna
                </h3>
              </div>
            </div>

            {/* DETAIL MODAL BODY (SCROLLABLE) */}
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
              {(() => {
                const isTargetSuperAdmin = userToView.role === 'Super Admin';
                const userBrands = isTargetSuperAdmin
                  ? brands
                  : brands.filter(b => b.ownerId === userToView.id || (b.ownerName && b.ownerName.toLowerCase() === userToView.name.toLowerCase()));
                const userBrandNames = userBrands.map(b => b.name.toLowerCase());
                const userProducts = products.filter(p => 
                  (p.brandId && userBrands.some(b => b.id === p.brandId)) ||
                  (p.brandName && userBrandNames.includes(p.brandName.toLowerCase()))
                );
                const userBatches = batches.filter(b => 
                  b.brand && userBrandNames.includes(b.brand.toLowerCase())
                );
                const activeBatches = userBatches.filter(b => b.status === 'Aktif').length;

                return (
                  <>
                    {/* BAGIAN ATAS: 2 KOLOM (KIRI AVATAR 1:1, KANAN INFORMASI UTAMA PENGGUNA) */}
                    <div className="p-6">
                      <div className="flex flex-col sm:flex-row gap-6 sm:items-stretch">
                        {/* KOLOM KIRI: AVATAR PENGGUNA 1:1 (ASPECT-SQUARE) */}
                        <div className="w-full sm:w-44 md:w-48 shrink-0 flex items-center sm:items-start justify-center sm:justify-start">
                          <div className="w-full sm:w-44 sm:h-44 md:w-48 md:h-48 aspect-square max-w-[200px] sm:max-w-none rounded-2xl overflow-hidden bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 p-2 sm:p-2.5 flex items-center justify-center shadow-xs">
                            {userToView.avatar ? (
                              <img 
                                src={userToView.avatar} 
                                alt={userToView.name} 
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  el.onerror = null;
                                  el.src = getInitialsAvatar(userToView.name, userToView.id || userToView.email || userToView.name);
                                }}
                                className="w-full h-full object-cover rounded-xl" 
                              />
                            ) : (
                              <div
                                className="w-28 h-28 sm:w-32 sm:h-32 rounded-full text-white flex items-center justify-center font-bold text-3xl sm:text-4xl shadow-xs"
                                style={{ backgroundColor: getAvatarColorCss(userToView.id || userToView.email || userToView.name) }}
                              >
                                {getInitials(userToView.name)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* KOLOM KANAN: INFORMASI UTAMA PENGGUNA */}
                        <div className="flex-1 min-w-0 w-full flex flex-col justify-between sm:self-stretch">
                          <div>
                            {/* NAMA PENGGUNA, STATUS, & ROLE */}
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                                {userToView.name}
                              </h2>
                              {!(currentUser && userToView.id === currentUser.id) && (
                                <NewBadge date={userToView.createdAt} id={userToView.id} />
                              )}
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                                userToView.status === 'Aktif'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                              }`}>
                                {userToView.status === 'Aktif' ? <CheckCircle2 size={13} /> : <Ban size={13} />}
                                <span>{userToView.status || 'Aktif'}</span>
                              </span>
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                                userToView.role === 'Super Admin'
                                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                                  : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                              }`}>
                                <UserCheck size={13} />
                                <span>{userToView.role}</span>
                              </span>
                            </div>

                            {/* USERNAME & ID PENGGUNA BADGE */}
                            <div className="flex flex-wrap items-center gap-2">
                              {userToView.username && (
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#c28e62]/10 dark:bg-[#c28e62]/15 rounded-xl border border-[#c28e62]/25 text-xs font-mono font-semibold text-[#a67346] dark:text-[#d4a379]">
                                  <span className="text-[10px] font-sans font-bold uppercase tracking-wider opacity-75">Username</span>
                                  <span className="font-sans opacity-50">•</span>
                                  <span>@{userToView.username}</span>
                                </div>
                              )}
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-zinc-800/70 rounded-xl border border-slate-200/80 dark:border-zinc-700/70 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-300">
                                <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">ID Pengguna</span>
                                <span className="text-slate-300 dark:text-zinc-600 font-sans">•</span>
                                <span>{userToView.id}</span>
                              </div>
                            </div>
                          </div>

                          {/* 3 KARTU RINGKASAN METRIK RELASIONAL (TINGGI DITAMBAHKAN & POSISI DINAIKKAN SEDIKIT) */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 sm:mt-auto sm:mb-2.5">
                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <Building2 size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Brand Dikelola</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {userBrands.length} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">Brand</span>
                              </div>
                            </div>

                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <Box size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Katalog SKU</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {userProducts.length} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">SKU</span>
                              </div>
                            </div>

                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <QrCode size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Batch Produksi</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {userBatches.length} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">Batch ({activeBatches} Aktif)</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* BAGIAN BAWAH: 1 KOLOM PENUH UNTUK SELURUH INFORMASI LAINNYA */}
                    <div className="p-6 space-y-5">
                      {/* SEKSI: KONTAK & INFORMASI AKUN */}
                      <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800">
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                          <UserCheck size={14} className="text-[#c28e62]" />
                          <span>Kontak &amp; Informasi Akun</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-slate-200/70 dark:border-zinc-700/70">
                            <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                              <User size={13} className="text-[#c28e62]" />
                              <span>Username Login</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate font-mono">
                              {userToView.username ? `@${userToView.username}` : '-'}
                            </div>
                          </div>

                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-slate-200/70 dark:border-zinc-700/70">
                            <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                              <Mail size={13} className="text-[#c28e62]" />
                              <span>Email Akun</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate font-mono">
                              {userToView.email}
                            </div>
                          </div>

                          <div className="p-3 bg-white dark:bg-zinc-800 rounded-xl border border-slate-200/70 dark:border-zinc-700/70">
                            <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                              <Phone size={13} className="text-[#c28e62]" />
                              <span>WhatsApp</span>
                            </div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-zinc-100 font-mono">
                              {userToView.phone || '-'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* SEKSI: BRAND YANG DIKELOLA (SIMPEL NAMA & LOGO, 3 KOLOM 2 BARIS) */}
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Building2 size={14} className="text-[#c28e62]" />
                            <span>Brand yang Dikelola ({userBrands.length})</span>
                          </div>
                          {userBrands.length > 6 && (
                            <button
                              type="button"
                              onClick={() => setIsUserBrandsExpanded(!isUserBrandsExpanded)}
                              className="text-xs font-semibold text-[#c28e62] hover:text-[#b07d53] inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <span>{isUserBrandsExpanded ? 'Ciutkan' : `Buka Semua (${userBrands.length})`}</span>
                              {isUserBrandsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>
                          )}
                        </div>

                        {userBrands.length > 0 ? (
                          <>
                            {/* 2 BARIS PERTAMA (6 BRAND PADA GRID 3 KOLOM) */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                              {userBrands.slice(0, 6).map(b => (
                                <div
                                  key={b.id}
                                  onClick={() => {
                                    setIsDetailUserModalOpen(false);
                                    setUserToView(null);
                                    setIsUserBrandsExpanded(false);
                                    setIsUserProductsExpanded(false);
                                    handleOpenDetailBrand(b);
                                  }}
                                  className="p-2.5 sm:p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center gap-2.5 hover:border-[#c28e62] dark:hover:border-[#c28e62] hover:bg-white dark:hover:bg-zinc-800/80 transition-all cursor-pointer group shadow-2xs"
                                >
                                    {b.logo ? (
                                      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                                        <img 
                                          src={b.name.toLowerCase() === 'sumas' && (!b.logo || b.logo.includes('541888946425') || b.logo.includes('logo_vertikal')) ? '/assets/brand/logo_horizontal.svg' : b.logo} 
                                          alt={b.name} 
                                          onError={(e) => {
                                            const el = e.currentTarget;
                                            el.onerror = null;
                                            el.src = getBrandInitialsLogo(b.name, b.id || b.name);
                                          }}
                                          className="w-full h-full object-contain" 
                                        />
                                      </div>
                                    ) : (
                                      <div
                                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform font-bold text-[11px]"
                                        style={{ backgroundColor: getAvatarColorCss(b.id || b.name) }}
                                      >
                                        {getInitials(b.name, 'B')}
                                      </div>
                                    )}
                                  <span className="font-semibold text-xs text-slate-800 dark:text-zinc-200 truncate group-hover:text-[#c28e62] transition-colors">
                                    {b.name}
                                  </span>
                                </div>
                              ))}
                            </div>

                            {/* ACCORDION SMOOTH UNTUK SISA BRAND (MINIMIZE ACCORDION) */}
                            {userBrands.length > 6 && (
                              <>
                                <div
                                  className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 transition-all duration-300 ease-in-out overflow-hidden ${
                                    isUserBrandsExpanded
                                      ? 'max-h-[2000px] opacity-100 mt-2.5'
                                      : 'max-h-0 opacity-0 mt-0 pointer-events-none'
                                  }`}
                                >
                                  {userBrands.slice(6).map(b => (
                                    <div
                                      key={b.id}
                                      onClick={() => {
                                        setIsDetailUserModalOpen(false);
                                        setUserToView(null);
                                        setIsUserBrandsExpanded(false);
                                        setIsUserProductsExpanded(false);
                                        handleOpenDetailBrand(b);
                                      }}
                                      className="p-2.5 sm:p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center gap-2.5 hover:border-[#c28e62] dark:hover:border-[#c28e62] hover:bg-white dark:hover:bg-zinc-800/80 transition-all cursor-pointer group shadow-2xs"
                                    >
                                        {b.logo ? (
                                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                                            <img 
                                              src={b.name.toLowerCase() === 'sumas' && (!b.logo || b.logo.includes('541888946425') || b.logo.includes('logo_vertikal')) ? '/assets/brand/logo_horizontal.svg' : b.logo} 
                                              alt={b.name} 
                                              onError={(e) => {
                                                const el = e.currentTarget;
                                                el.onerror = null;
                                                el.src = getBrandInitialsLogo(b.name, b.id || b.name);
                                              }}
                                              className="w-full h-full object-contain" 
                                            />
                                          </div>
                                        ) : (
                                          <div
                                            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-105 transition-transform font-bold text-[11px]"
                                            style={{ backgroundColor: getAvatarColorCss(b.id || b.name) }}
                                          >
                                            {getInitials(b.name, 'B')}
                                          </div>
                                        )}
                                      <span className="font-semibold text-xs text-slate-800 dark:text-zinc-200 truncate group-hover:text-[#c28e62] transition-colors">
                                        {b.name}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setIsUserBrandsExpanded(!isUserBrandsExpanded)}
                                  className="w-full mt-2.5 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800/80 hover:bg-slate-50 dark:hover:bg-zinc-700/80 text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:border-[#c28e62]/40"
                                >
                                  {isUserBrandsExpanded ? (
                                    <>
                                      <span>Sembunyikan ({userBrands.length - 6} Brand)</span>
                                      <ChevronUp size={14} className="text-[#c28e62]" />
                                    </>
                                  ) : (
                                    <>
                                      <span>Lihat Semua Brand (+{userBrands.length - 6} lainnya)</span>
                                      <ChevronDown size={14} className="text-[#c28e62]" />
                                    </>
                                  )}
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="p-4 bg-slate-50 dark:bg-zinc-800/40 rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-center text-xs text-slate-400">
                            Pengguna ini belum ditugaskan sebagai PIC dari brand manapun.
                          </div>
                        )}
                      </div>



                      {/* SEKSI: KATALOG PRODUK TERKAIT */}
                      {userProducts.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between mb-2.5">
                            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                              <Box size={14} className="text-[#c28e62]" />
                              <span>Katalog Produk Terkait ({userProducts.length})</span>
                            </div>
                            {userProducts.length > 4 && (
                              <button
                                type="button"
                                onClick={() => setIsUserProductsExpanded(!isUserProductsExpanded)}
                                className="text-xs font-semibold text-[#c28e62] hover:text-[#b07d53] inline-flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span>{isUserProductsExpanded ? 'Ciutkan' : `Buka Semua (${userProducts.length})`}</span>
                                {isUserProductsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                            )}
                          </div>

                          {/* 2 BARIS PERTAMA (4 PRODUK PADA GRID 2 KOLOM) */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {userProducts.slice(0, 4).map((p) => (
                              <div 
                                key={p.id}
                                onClick={() => {
                                  setIsDetailUserModalOpen(false);
                                  setUserToView(null);
                                  setIsUserBrandsExpanded(false);
                                  setIsUserProductsExpanded(false);
                                  handleOpenDetailSku(p);
                                }}
                                className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs hover:border-[#c28e62] dark:hover:border-[#c28e62] transition-colors cursor-pointer group"
                              >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  {p.image ? (
                                    <img
                                      src={p.image}
                                      alt={p.sku}
                                      className="w-10 h-10 rounded-xl object-cover bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-zinc-700 flex items-center justify-center text-[#c28e62] shrink-0 font-bold text-[11px]">
                                      <Box size={16} />
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div 
                                      className="font-semibold text-slate-800 dark:text-zinc-200 line-clamp-2 leading-snug group-hover:text-[#c28e62] transition-colors"
                                      title={p.sku}
                                    >
                                      {p.sku}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                      {p.brandName}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-[11px] text-[#c28e62] font-semibold shrink-0 ml-1 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                                  Lihat →
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* ACCORDION SMOOTH UNTUK SISA PRODUK (MINIMIZE ACCORDION) */}
                          {userProducts.length > 4 && (
                            <>
                              <div
                                className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-all duration-300 ease-in-out overflow-hidden ${
                                  isUserProductsExpanded
                                    ? 'max-h-[3000px] opacity-100 mt-2.5'
                                    : 'max-h-0 opacity-0 mt-0 pointer-events-none'
                                }`}
                              >
                                {userProducts.slice(4).map((p) => (
                                  <div 
                                    key={p.id}
                                    onClick={() => {
                                      setIsDetailUserModalOpen(false);
                                      setUserToView(null);
                                      setIsUserBrandsExpanded(false);
                                      setIsUserProductsExpanded(false);
                                      handleOpenDetailSku(p);
                                    }}
                                    className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs hover:border-[#c28e62] dark:hover:border-[#c28e62] transition-colors cursor-pointer group"
                                  >
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      {p.image ? (
                                        <img
                                          src={p.image}
                                          alt={p.sku}
                                          className="w-10 h-10 rounded-xl object-cover bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0"
                                        />
                                      ) : (
                                        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-zinc-700 flex items-center justify-center text-[#c28e62] shrink-0 font-bold text-[11px]">
                                          <Box size={16} />
                                        </div>
                                      )}
                                      <div className="min-w-0 flex-1">
                                        <div 
                                          className="font-semibold text-slate-800 dark:text-zinc-200 line-clamp-2 leading-snug group-hover:text-[#c28e62] transition-colors"
                                          title={p.sku}
                                        >
                                          {p.sku}
                                        </div>
                                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                          {p.brandName}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="text-[11px] text-[#c28e62] font-semibold shrink-0 ml-1 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                                      Lihat →
                                    </span>
                                  </div>
                                ))}
                              </div>

                              <button
                                type="button"
                                onClick={() => setIsUserProductsExpanded(!isUserProductsExpanded)}
                                className="w-full mt-2.5 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800/80 hover:bg-slate-50 dark:hover:bg-zinc-700/80 text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:border-[#c28e62]/40"
                              >
                                {isUserProductsExpanded ? (
                                  <>
                                    <span>Sembunyikan ({userProducts.length - 4} Produk)</span>
                                    <ChevronUp size={14} className="text-[#c28e62]" />
                                  </>
                                ) : (
                                  <>
                                    <span>Lihat Semua Produk (+{userProducts.length - 4} lainnya)</span>
                                    <ChevronDown size={14} className="text-[#c28e62]" />
                                  </>
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      )}

                    </div>
                  </>
                );
              })()}
            </div>

            {/* MODAL FOOTER */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                Terdaftar sejak: <span className="font-semibold text-slate-600 dark:text-zinc-300">{userToView.createdAt ? formatDateTimeDisplay(userToView.createdAt) : '-'}</span>
              </span>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <ModalButton
                  variant="secondary"
                  onClick={() => {
                    setIsDetailUserModalOpen(false);
                    setUserToView(null);
                    setIsUserBrandsExpanded(false);
                    setIsUserProductsExpanded(false);
                  }}
                >
                  Tutup
                </ModalButton>
                <ModalButton
                  variant="primary"
                  onClick={() => {
                    const u = userToView;
                    setIsDetailUserModalOpen(false);
                    setUserToView(null);
                    setIsUserBrandsExpanded(false);
                    setIsUserProductsExpanded(false);
                    handleOpenEditUser(u);
                  }}
                >
                  Edit Data Pengguna
                </ModalButton>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL 2: DAFTARKAN AKUN USER BARU (QUICK ADD FROM BRAND MODAL) */}
      {isAddUserModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsAddUserModalOpen(false); }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-xl max-h-[92dvh] sm:max-h-[88vh] overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <ModalCloseButton onClick={() => setIsAddUserModalOpen(false)} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  <UserPlus size={19} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  Daftarkan Akun User Baru
                </h3>
              </div>
            </div>
            
            {/* MODAL FORM BODY */}
            <div className="p-5 sm:p-6 space-y-4 sm:space-y-4.5 overflow-y-auto flex-1">
              {/* UPLOAD FOTO PROFIL CEPAT (1:1 CARD) */}
              <div className="p-3.5 sm:p-4 bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/70 dark:border-zinc-700/60 flex items-center gap-3.5">
                <div className="relative flex-shrink-0">
                  <input 
                    type="file" 
                    id="user-quick-avatar-file"
                    accept="image/*"
                    onChange={handleUserAvatarUpload}
                    className="hidden" 
                  />
                  <label 
                    htmlFor="user-quick-avatar-file"
                    className={`w-16 h-16 sm:w-18 sm:h-18 rounded-full border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all aspect-square overflow-hidden relative ${
                      userForm.avatar 
                        ? 'border-[#c28e62] bg-white dark:bg-zinc-800' 
                        : 'border-slate-300 dark:border-zinc-600 hover:border-[#c28e62] bg-white dark:bg-zinc-800/80 hover:bg-[#fcf7f3]'
                    }`}
                  >
                    {userForm.avatar ? (
                      <img 
                        src={userForm.avatar} 
                        alt="Avatar Preview" 
                        onError={(e) => {
                          const el = e.currentTarget;
                          el.onerror = null;
                          el.src = getInitialsAvatar(userForm.name || 'Pengguna');
                        }}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-0.5 text-slate-400 dark:text-zinc-500">
                        <Upload size={15} className="text-[#c28e62]" />
                        <span className="text-[10px] font-semibold text-slate-600 dark:text-zinc-300">
                          1:1
                        </span>
                      </div>
                    )}
                  </label>
                  {userForm.avatar && (
                    <button
                      type="button"
                      onClick={() => setUserForm(prev => ({ ...prev, avatar: '' }))}
                      className="absolute -top-1 -right-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full p-0.5 transition-colors cursor-pointer"
                      data-tooltip="Hapus foto profil"
                      data-tooltip-pos="top"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-zinc-200">
                      Foto Profil Pengguna
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500">Opsional</span>
                  </div>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 mb-2 leading-snug">
                    JPG, PNG, WEBP · Maks 5MB · 1:1
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="user-quick-avatar-file"
                      className="h-8 px-3.5 rounded-full bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 text-xs font-semibold cursor-pointer inline-flex items-center justify-center transition-all whitespace-nowrap active:scale-95"
                    >
                      {userForm.avatar ? 'Ganti Foto' : 'Unggah Foto'}
                    </label>
                  </div>
                </div>
              </div>

              {/* NAMA LENGKAP & USERNAME */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5">
                    Nama Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    <input 
                      type="text" 
                      placeholder="Cth: Kalingga Jeandy" 
                      value={userForm.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUserForm(prev => {
                          const prevAuto = slugifyUsername(prev.name || '');
                          const shouldAutoSlug = !prev.id && (!prev.username || prev.username === prevAuto);
                          return {
                            ...prev,
                            name: val,
                            username: shouldAutoSlug ? slugifyUsername(val) : prev.username
                          };
                        });
                      }}
                      className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-medium transition-all" 
                    />
                  </div>
                </div>

                <UsernameField
                  value={userForm.username}
                  onChange={(nextUsername) => setUserForm(prev => ({ ...prev, username: nextUsername }))}
                  onCheckAvailability={(u) => api.checkUsername(u)}
                  localTakenUsernames={otherTakenUsernames}
                  onStatusChange={setUserFormUsernameStatus}
                  compactRules
                />
              </div>

              {/* EMAIL & WHATSAPP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span>Alamat Email <span className="text-rose-500">*</span></span>
                    {userForm.email.trim().length > 0 && !isValidEmail(userForm.email) && (
                      <span className="text-[10px] text-rose-500 font-medium">Format email tidak valid</span>
                    )}
                  </label>
                  <div className="relative">
                    <Mail size={15} className={`absolute left-3.5 top-1/2 -translate-y-1/2 ${userForm.email.trim().length > 0 && !isValidEmail(userForm.email) ? 'text-rose-500' : 'text-slate-400 dark:text-zinc-500'}`} />
                    <input 
                      type="email" 
                      placeholder="Cth: kalingga@sumas.id" 
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      className={`w-full bg-white dark:bg-zinc-800 border rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 outline-none font-medium transition-all ${
                        userForm.email.trim().length > 0 && !isValidEmail(userForm.email)
                          ? 'border-rose-400 dark:border-rose-500 focus:ring-2 focus:ring-rose-500/20'
                          : 'border-slate-200 dark:border-zinc-700 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20'
                      }`} 
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                    <span>WhatsApp</span>
                    <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500">Opsional</span>
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500" />
                    <input 
                      type="tel" 
                      placeholder="Cth: +62 812-3456-7890" 
                      value={userForm.phone}
                      onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                      className="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full pl-10 pr-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-medium transition-all" 
                    />
                  </div>
                </div>
              </div>

              {/* PERAN / HAK AKSES */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <UserCheck size={14} className="text-[#c28e62]" />
                    <span>Peran & Hak Akses (Role)</span>
                  </span>
                  <span className="text-[11px] font-normal text-slate-400 dark:text-zinc-500">Pilihan: Super Admin / Admin Brand</span>
                </label>
                <CustomSelect
                  value={userForm.role}
                  onChange={(val) => setUserForm({ ...userForm, role: val })}
                  placeholder="Pilih Hak Akses"
                  buttonClassName="w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] dark:hover:border-[#c28e62] rounded-full px-5 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 cursor-pointer flex justify-between items-center transition-colors select-none font-medium"
                  options={(isAdminRole ? userRolesList : userRolesList.filter(r => r !== 'Super Admin')).map(r => ({
                    value: r,
                    label: r,
                    sublabel: r === 'Super Admin' 
                      ? 'Akses penuh sistem, kelola user & reset password, master brand' 
                      : 'Kelola SKU, penerbitan batch QR, alokasi proyek & pantau scan brand sendiri',
                    badge: r === 'Super Admin' ? 'Akses Penuh' : 'Brand Sendiri'
                  }))}
                />
              </div>
            </div>
            
            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-end flex-shrink-0">
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <ModalButton variant="secondary" onClick={() => setIsAddUserModalOpen(false)}>
                  Batal
                </ModalButton>
                <ModalButton
                  variant="primary"
                  onClick={handleQuickCreateUser}
                  disabled={
                    !userForm.name.trim() ||
                    (userFormUsernameStatus !== null && !userFormUsernameStatus.canSubmit) ||
                    !userForm.email.trim() ||
                    !isValidEmail(userForm.email)
                  }
                >
                  Simpan &amp; Pilih Pemilik
                </ModalButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: DETAIL BRAND (CLEAN, DATABASE-RELATIONAL & PROFESSIONAL) */}
      {isDetailBrandModalOpen && brandToView && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setIsDetailBrandModalOpen(false); setBrandToView(null); setIsBrandProductsExpanded(false); } }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10005] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 w-full max-w-3xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90dvh] shadow-2xl">
            <ModalCloseButton onClick={() => { setIsDetailBrandModalOpen(false); setBrandToView(null); setIsBrandProductsExpanded(false); }} />
            {/* HEADER MODAL: CUKUP ICON DAN JUDUL MODAL TANPA SUBTITLE */}
            <div className="px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-zinc-800/30">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#c28e62]/10 dark:bg-[#c28e62]/20 text-[#c28e62] flex items-center justify-center font-bold border border-[#c28e62]/20 shrink-0">
                  <Building2 size={20} />
                </div>
                <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                  Detail Brand
                </h3>
              </div>
            </div>

            {/* DETAIL MODAL BODY (SCROLLABLE) */}
            <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
              {(() => {
                const brandProducts = products.filter(p => (p.brandId && p.brandId === brandToView.id) || (p.brandName && p.brandName.toLowerCase() === brandToView.name.toLowerCase()));
                const brandBatches = batches.filter(b => (b.brand || '').toLowerCase() === brandToView.name.toLowerCase());
                const totalTags = brandBatches.reduce((acc, b) => acc + (Number(b.qty) || 0), 0);
                const activeBatches = brandBatches.filter(b => b.status === 'Aktif').length;

                return (
                  <>
                    {/* BAGIAN ATAS: 2 KOLOM (KIRI LOGO BRAND 1:1, KANAN INFORMASI UTAMA BRAND) */}
                    <div className="p-6">
                      <div className="flex flex-col sm:flex-row gap-6 sm:items-stretch">
                        {/* KOLOM KIRI: LOGO/GAMBAR BRAND 1:1 (ASPECT-SQUARE) */}
                        <div className="w-full sm:w-44 md:w-48 shrink-0 flex items-center sm:items-start justify-center sm:justify-start">
                          <div className="w-full sm:w-44 sm:h-44 md:w-48 md:h-48 aspect-square max-w-[200px] sm:max-w-none rounded-2xl overflow-hidden bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/80 p-3.5 sm:p-4 flex items-center justify-center shadow-xs">
                            {brandToView.logo ? (
                              <img 
                                src={brandToView.name.toLowerCase() === 'sumas' && (!brandToView.logo || brandToView.logo.includes('541888946425') || brandToView.logo.includes('logo_vertikal')) ? '/assets/brand/logo_horizontal.svg' : brandToView.logo} 
                                alt={brandToView.name} 
                                onError={(e) => {
                                  const el = e.currentTarget;
                                  el.onerror = null;
                                  el.src = getBrandInitialsLogo(brandToView.name, brandToView.id || brandToView.name);
                                }}
                                className="w-full h-full object-contain" 
                              />
                            ) : (
                              <div
                                className="w-full h-full rounded-xl flex items-center justify-center font-bold text-3xl text-white"
                                style={{ backgroundColor: getAvatarColorCss(brandToView.id || brandToView.name) }}
                              >
                                {getInitials(brandToView.name, 'B')}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* KOLOM KANAN: INFORMASI UTAMA BRAND */}
                        <div className="flex-1 min-w-0 w-full flex flex-col justify-between sm:self-stretch">
                          <div>
                            {/* NAMA BRAND, STATUS, & MODEL BISNIS */}
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                                {brandToView.name}
                              </h2>
                              <NewBadge date={brandToView.createdAt} id={brandToView.id} />
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                                brandToView.status === 'Aktif'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                              }`}>
                                {brandToView.status === 'Aktif' ? <CheckCircle2 size={13} /> : <Ban size={13} />}
                                <span>{brandToView.status}</span>
                              </span>
                              <BusinessTypeBadge type={brandToView.businessType} brandName={brandToView.name} size="sm" />
                            </div>

                            {/* ID BRAND BADGE */}
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-zinc-800/70 rounded-xl border border-slate-200/80 dark:border-zinc-700/70 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-300">
                              <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">ID Brand</span>
                              <span className="text-slate-300 dark:text-zinc-600 font-sans">•</span>
                              <span>{brandToView.id}</span>
                            </div>
                          </div>

                          {/* 3 KARTU RINGKASAN METRIK RELASIONAL (POSISI DINAIKKAN SEDIKIT) */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 sm:mt-auto sm:mb-2.5">
                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <Box size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Katalog Produk</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {brandProducts.length} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">SKU</span>
                              </div>
                            </div>

                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <QrCode size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Batch Produksi</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {brandBatches.length} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">Batch ({activeBatches} Aktif)</span>
                              </div>
                            </div>

                            <div className="p-4 sm:py-4.5 sm:px-4 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between min-h-[84px] sm:min-h-[94px]">
                              <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500 text-xs mb-1">
                                <Tag size={15} className="text-[#c28e62]" />
                                <span className="font-medium">Tag Fisik</span>
                              </div>
                              <div className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                                {totalTags.toLocaleString()} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">Tag</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* BAGIAN BAWAH: 1 KOLOM PENUH UNTUK SELURUH INFORMASI LAINNYA */}
                    <div className="p-6 space-y-5">

                      {/* SEKSI: PIC / PEMILIK AKUN TERHUBUNG */}
                      {(() => {
                        const hasOwner = Boolean(brandToView.ownerId && brandToView.ownerName !== 'Belum Ditentukan');
                        const linkedUser = hasOwner ? users.find(u => u.id === brandToView.ownerId) : null;
                        const ownerDisplayName = linkedUser ? linkedUser.name : brandToView.ownerName;
                        const ownerDisplayRole = linkedUser ? linkedUser.role : (brandToView.ownerRole || 'PIC Brand');
                        const ownerDisplayEmail = linkedUser ? linkedUser.email : (brandToView.ownerEmail || '-');
                        const ownerDisplayStatus = linkedUser?.status || 'Aktif';
                        const ownerAvatar = linkedUser?.avatar;

                        if (!hasOwner) {
                          return (
                            <div className="px-4 py-3.5 bg-slate-50/70 dark:bg-zinc-800/40 rounded-xl border border-slate-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                                  Akun Pengelola
                                </div>
                                <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
                                  Belum ditautkan ke akun pengguna
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setIsDetailBrandModalOpen(false);
                                  handleOpenEditBrand(brandToView);
                                }}
                                className="h-8 px-4 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-xs font-semibold inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer whitespace-nowrap self-start sm:self-auto active:scale-95"
                              >
                                Tautkan Akun
                              </button>
                            </div>
                          );
                        }

                        return (
                          <div className="p-4 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800">
                            <div className="text-[11px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mb-3 flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <Users size={14} className="text-[#c28e62]" />
                                <span>Akun Pengguna Terhubung</span>
                              </div>
                              <span className="font-mono text-[10px] text-slate-400 dark:text-zinc-500">ID: {brandToView.ownerId}</span>
                            </div>

                            <div className="flex items-center justify-between gap-4">
                              <div className="flex items-center gap-3">
                                {ownerAvatar ? (
                                  <img 
                                    src={ownerAvatar} 
                                    alt={ownerDisplayName} 
                                    onError={(e) => {
                                      const el = e.currentTarget;
                                      el.onerror = null;
                                      el.src = getInitialsAvatar(ownerDisplayName, linkedUser?.id || linkedUser?.email || ownerDisplayName);
                                    }}
                                    className="w-11 h-11 rounded-full object-cover border-2 border-white dark:border-zinc-700 shrink-0" 
                                  />
                                ) : (
                                  <div
                                    className="w-11 h-11 rounded-full text-white flex items-center justify-center font-bold text-sm shrink-0"
                                    style={{ backgroundColor: getAvatarColorCss(linkedUser?.id || linkedUser?.email || ownerDisplayName) }}
                                  >
                                    {getInitials(ownerDisplayName)}
                                  </div>
                                )}
                                <div>
                                  <div className="flex items-center gap-2">
                                    {linkedUser && canManageUsers ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setIsDetailBrandModalOpen(false);
                                          handleOpenDetailUser(linkedUser);
                                        }}
                                        className="font-bold text-slate-800 dark:text-zinc-100 text-sm hover:text-[#c28e62] dark:hover:text-[#d4a379] hover:underline cursor-pointer text-left inline-flex items-center gap-1"
                                      >
                                        <span>{ownerDisplayName}</span>
                                        <ArrowUpRight size={13} className="text-[#c28e62]" />
                                      </button>
                                    ) : (
                                      <span className="font-bold text-slate-800 dark:text-zinc-100 text-sm">
                                        {ownerDisplayName}
                                      </span>
                                    )}
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                                      ownerDisplayRole === 'Super Admin'
                                        ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                                    }`}>
                                      <UserCheck size={13} />
                                      <span>{ownerDisplayRole}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                      {ownerDisplayStatus}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-slate-500 dark:text-zinc-400 mt-1">
                                    <span className="flex items-center gap-1.5">
                                      <Mail size={12} className="text-slate-400" />
                                      <span>{ownerDisplayEmail}</span>
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* SEKSI: DESKRIPSI & PROFIL BISNIS */}
                      {brandToView.description && (
                        <div>
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                            <FileText size={14} className="text-[#c28e62]" />
                            <span>Deskripsi &amp; Profil Brand</span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-300 leading-relaxed bg-slate-50 dark:bg-zinc-800/40 p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800">
                            {brandToView.description}
                          </p>
                        </div>
                      )}

                      {/* SEKSI: KATALOG PRODUK & SKU */}
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Box size={14} className="text-[#c28e62]" />
                            <span>Katalog Produk Terdaftar ({brandProducts.length})</span>
                          </div>
                          {brandProducts.length > 4 && (
                            <button
                              type="button"
                              onClick={() => setIsBrandProductsExpanded(!isBrandProductsExpanded)}
                              className="text-xs font-semibold text-[#c28e62] hover:text-[#b07d53] inline-flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <span>{isBrandProductsExpanded ? 'Ciutkan' : `Buka Semua (${brandProducts.length})`}</span>
                              {isBrandProductsExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>
                          )}
                        </div>

                        {brandProducts.length > 0 ? (
                          <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {brandProducts.slice(0, 4).map((p) => (
                                <div 
                                  key={p.id}
                                  onClick={() => {
                                    setIsDetailBrandModalOpen(false);
                                    setBrandToView(null);
                                    setIsBrandProductsExpanded(false);
                                    handleOpenDetailSku(p);
                                  }}
                                  className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs hover:border-[#c28e62] dark:hover:border-[#c28e62] transition-colors cursor-pointer group"
                                >
                                  <div className="flex items-center gap-3 min-w-0 flex-1">
                                    {p.image ? (
                                      <img
                                        src={p.image}
                                        alt={p.sku}
                                        className="w-10 h-10 rounded-xl object-cover bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0"
                                      />
                                    ) : (
                                      <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-zinc-700 flex items-center justify-center text-[#c28e62] shrink-0 font-bold text-[11px]">
                                        <Box size={16} />
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div 
                                        className="font-semibold text-slate-800 dark:text-zinc-200 line-clamp-2 leading-snug group-hover:text-[#c28e62] transition-colors"
                                        title={p.sku}
                                      >
                                        {p.sku}
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                        {p.skuCode || p.category || 'SKU Terdaftar'}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-[11px] text-[#c28e62] font-semibold shrink-0 ml-1 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                                    Lihat →
                                  </span>
                                </div>
                              ))}
                            </div>

                            {/* ACCORDION SMOOTH UNTUK SISA PRODUK (MINIMIZE ACCORDION) */}
                            {brandProducts.length > 4 && (
                              <>
                                <div
                                  className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-all duration-300 ease-in-out overflow-hidden ${
                                    isBrandProductsExpanded
                                      ? 'max-h-[3000px] opacity-100 mt-2.5'
                                      : 'max-h-0 opacity-0 mt-0 pointer-events-none'
                                  }`}
                                >
                                  {brandProducts.slice(4).map((p) => (
                                    <div 
                                      key={p.id}
                                      onClick={() => {
                                        setIsDetailBrandModalOpen(false);
                                        setBrandToView(null);
                                        setIsBrandProductsExpanded(false);
                                        handleOpenDetailSku(p);
                                      }}
                                      className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between gap-3 text-xs hover:border-[#c28e62] dark:hover:border-[#c28e62] transition-colors cursor-pointer group"
                                    >
                                      <div className="flex items-center gap-3 min-w-0 flex-1">
                                        {p.image ? (
                                          <img
                                            src={p.image}
                                            alt={p.sku}
                                            className="w-10 h-10 rounded-xl object-cover bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-zinc-700 flex items-center justify-center text-[#c28e62] shrink-0 font-bold text-[11px]">
                                            <Box size={16} />
                                          </div>
                                        )}
                                        <div className="min-w-0 flex-1">
                                          <div 
                                            className="font-semibold text-slate-800 dark:text-zinc-200 line-clamp-2 leading-snug group-hover:text-[#c28e62] transition-colors"
                                            title={p.sku}
                                          >
                                            {p.sku}
                                          </div>
                                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                            {p.skuCode || p.category || 'SKU Terdaftar'}
                                          </div>
                                        </div>
                                      </div>
                                      <span className="text-[11px] text-[#c28e62] font-semibold shrink-0 ml-1 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                                        Lihat →
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setIsBrandProductsExpanded(!isBrandProductsExpanded)}
                                  className="w-full mt-2.5 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-700/80 bg-white dark:bg-zinc-800/80 hover:bg-slate-50 dark:hover:bg-zinc-700/80 text-xs font-semibold text-slate-700 dark:text-zinc-200 flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs hover:border-[#c28e62]/40"
                                >
                                  {isBrandProductsExpanded ? (
                                    <>
                                      <span>Sembunyikan ({brandProducts.length - 4} Produk)</span>
                                      <ChevronUp size={14} className="text-[#c28e62]" />
                                    </>
                                  ) : (
                                    <>
                                      <span>Lihat Semua Produk (+{brandProducts.length - 4} lainnya)</span>
                                      <ChevronDown size={14} className="text-[#c28e62]" />
                                    </>
                                  )}
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/80 dark:border-zinc-800">
                            <EmptyStatePanel
                              compact
                              icon={<Box size={18} className="stroke-[1.8]" />}
                              title="Belum Ada SKU Terhubung"
                              description="Belum ada produk SKU yang terdaftar untuk brand ini."
                            />
                          </div>
                        )}
                      </div>

                      {/* SEKSI: RIWAYAT BATCH PRODUKSI */}
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <QrCode size={14} className="text-[#c28e62]" />
                            <span>Riwayat Batch Produksi ({brandBatches.length})</span>
                          </div>
                          {brandBatches.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsDetailBrandModalOpen(false);
                                setActiveMenu('tag-qr');
                              }}
                              className="text-[11px] text-[#c28e62] hover:underline font-semibold cursor-pointer"
                            >
                              Buka di Menu Tag / QR Code →
                            </button>
                          )}
                        </div>

                        {brandBatches.length > 0 ? (
                          <div className="space-y-2">
                            {brandBatches.map(b => (
                              <div 
                                key={b.id} 
                                className="p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-200/80 dark:border-zinc-800 flex items-center justify-between text-xs"
                              >
                                <div>
                                  <div className="font-mono font-bold text-slate-800 dark:text-zinc-200 flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIsDetailBrandModalOpen(false);
                                        openDetailModal(b);
                                      }}
                                      className="hover:text-[#c28e62] hover:underline cursor-pointer text-left"
                                    >
                                      {b.batchId}
                                    </button>
                                    {b.project && (
                                      <span className="text-[10px] font-sans font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                        {b.project}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    SKU: {b.sku} • {b.qty?.toLocaleString()} Tag • {b.date}
                                  </div>
                                </div>
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 border ${
                                  b.status === 'Disuspend'
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                }`}>
                                  {b.status === 'Disuspend' ? <Ban size={12} /> : <CheckCircle2 size={12} />}
                                  <span>{b.status}</span>
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl border border-slate-200/80 dark:border-zinc-800">
                            <EmptyStatePanel
                              compact
                              icon={<Layers size={18} className="stroke-[1.8]" />}
                              title="Belum Ada Batch Produksi"
                              description="Belum ada batch tag QR yang diterbitkan untuk brand ini."
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* DETAIL MODAL FOOTER */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
              <span className="text-xs text-slate-400 dark:text-zinc-500">
                Terdaftar sejak: <span className="font-semibold text-slate-600 dark:text-zinc-300">{brandToView.createdAt}</span>
              </span>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <ModalButton
                  variant="secondary"
                  onClick={() => { setIsDetailBrandModalOpen(false); setBrandToView(null); setIsBrandProductsExpanded(false); }}
                >
                  Tutup
                </ModalButton>
                {canManageBrands && (
                  <ModalButton
                    variant="primary"
                    onClick={() => {
                      setIsDetailBrandModalOpen(false);
                      setBrandToView(null);
                      setIsBrandProductsExpanded(false);
                      handleOpenEditBrand(brandToView);
                    }}
                  >
                    Edit Data Brand
                  </ModalButton>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: KONFIRMASI HAPUS BRAND */}
      {isDeleteBrandModalOpen && brandToDelete && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) { setIsDeleteBrandModalOpen(false); setBrandToDelete(null); } }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-sm overflow-hidden text-center p-6 mx-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsDeleteBrandModalOpen(false); setBrandToDelete(null); }} />
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">
              Pindahkan Brand {brandToDelete.name} ke Tempat Sampah?
            </h3>
            
            {(() => {
              const batchCount = batches.filter(b => b.brand.toLowerCase() === brandToDelete.name.toLowerCase()).length;
              return (
                <div>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-4 leading-relaxed">
                    Brand ini akan dipindahkan ke <strong>Tempat Sampah</strong> dan dapat dipulihkan dalam 30 hari sebelum dihapus permanen.
                  </p>
                  {batchCount > 0 && (
                    <div className="mb-4 p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50 text-xs text-left leading-relaxed">
                      ⚠️ <strong>Perhatian:</strong> Terdapat <strong>{batchCount} batch</strong> yang saat ini menggunakan merk ini. Riwayat batch tetap ada namun katalog brand akan dihapus.
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex gap-2.5 justify-center items-center">
              <ModalButton
                variant="secondary"
                layout="equal"
                onClick={() => { setIsDeleteBrandModalOpen(false); setBrandToDelete(null); }}
              >
                Batal
              </ModalButton>
              <ModalButton variant="danger" layout="equal" onClick={handleConfirmDeleteBrand}>
                Ya, Hapus
              </ModalButton>
            </div>
          </div>
        </div>
      )}

      {isDetailModalOpen && activeBatch && hoveredTagInfo && createPortal(
        (() => {
          const cardWidth = 324;
          const halfWidth = cardWidth / 2;
          const anchorX = hoveredTagInfo.rect.left + hoveredTagInfo.rect.width / 2;
          const isFlipped = hoveredTagInfo.rect.top < 175;
          const leftPos = Math.max(halfWidth + 12, Math.min(window.innerWidth - halfWidth - 12, anchorX));
          const arrowOffset = Math.max(-halfWidth + 20, Math.min(halfWidth - 20, anchorX - leftPos));
          const topPos = isFlipped ? hoveredTagInfo.rect.bottom + 8 : hoveredTagInfo.rect.top - 8;

          const isAvailable = hoveredTagInfo.tag.status === 'Tersedia';
          const statusLabel = isAvailable
            ? 'Tersedia'
            : hoveredTagInfo.tag.project
              ? 'Teralokasi'
              : 'Terpakai';

          return (
            <div 
              className={`pointer-events-none fixed z-[999999] -translate-x-1/2 w-[324px] p-3 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md text-slate-800 dark:text-zinc-100 rounded-2xl border border-slate-200 dark:border-zinc-700/80 shadow-xl text-left font-sans normal-case tracking-normal animate-in fade-in zoom-in-95 duration-150 ${
                isFlipped ? '' : '-translate-y-full'
              }`}
              style={{
                top: topPos,
                left: leftPos
              }}
            >
              <div className="flex items-stretch gap-3">
                {/* Sisi Kiri: Pratinjau QR Code Asli */}
                <div className="w-[88px] h-[88px] rounded-xl bg-white border border-slate-200/80 dark:border-transparent p-1.5 flex items-center justify-center shrink-0 self-center shadow-sm">
                  {hoveredTagQrUrl ? (
                    <img
                      src={hoveredTagQrUrl}
                      alt={`QR ${hoveredTagInfo.tag.tagNumber}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode size={32} className="text-slate-300 dark:text-zinc-400 animate-pulse" />
                  )}
                </div>

                {/* Sisi Kanan: Informasi Ringkas & Terstruktur */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                  {/* Header: ID Tag & Status */}
                  <div className="flex items-start justify-between gap-2 pb-1.5 border-b border-slate-200/80 dark:border-zinc-700/80">
                    <div className="min-w-0">
                      <div className="text-[9px] uppercase tracking-wider text-slate-400 dark:text-zinc-500 leading-none mb-0.5">
                        ID Tag
                      </div>
                      <div className="font-mono text-xs font-bold text-[#c28e62] dark:text-[#d4a379] leading-tight truncate">
                        {hoveredTagInfo.tag.tagNumber}
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                      isAvailable
                        ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-600/60'
                    }`}>
                      {statusLabel}
                    </span>
                  </div>

                  {/* Detail Utama */}
                  <div className="space-y-1 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500 dark:text-zinc-400 shrink-0">PIN</span>
                      <span
                        className={`font-kode-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums ${
                          (hoveredTagInfo.tag.pin || '').length >= 10 ? 'tracking-normal' : 'tracking-wider'
                        }`}
                      >
                        {hoveredTagInfo.tag.pin}
                      </span>
                    </div>
                    {hoveredTagInfo.tag.project && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400 shrink-0">Proyek</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-300 text-right truncate">
                          {hoveredTagInfo.tag.project}
                        </span>
                      </div>
                    )}
                    {hoveredTagInfo.tag.project && hoveredTagInfo.tag.specs && hoveredTagInfo.tag.specs !== '-' && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400 shrink-0">Spek</span>
                        <span className="text-slate-700 dark:text-zinc-300 text-right truncate text-[10px]">
                          {hoveredTagInfo.tag.specs}
                        </span>
                      </div>
                    )}
                    {hoveredTagInfo.tag.project && hoveredTagInfo.tag.warranty && hoveredTagInfo.tag.warranty !== '-' && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 dark:text-zinc-400 shrink-0">Garansi</span>
                        <span className="text-slate-700 dark:text-zinc-300 text-right truncate text-[10px]">
                          {hoveredTagInfo.tag.warrantyStartDate && hoveredTagInfo.tag.warrantyEndDate
                            ? `${formatIsoDateShortId(hoveredTagInfo.tag.warrantyStartDate)} – ${formatIsoDateShortId(hoveredTagInfo.tag.warrantyEndDate)}`
                            : hoveredTagInfo.tag.warranty}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Ringkasan Kondisi */}
                  <div className="pt-1 border-t border-slate-200/80 dark:border-zinc-700/60">
                    {hoveredTagInfo.tag.project ? (
                      <div className="text-[10px] text-amber-600 dark:text-amber-300/95 font-medium flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"></span>
                        <span className="truncate">Teralokasi · Terkunci</span>
                      </div>
                    ) : activeBatch?.status === 'Disuspend' ? (
                      <div className="text-[10px] text-amber-600 dark:text-amber-300 font-medium flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0"></span>
                        <span className="truncate">Batch disuspend · Terkunci</span>
                      </div>
                    ) : isB2BBatch(activeBatch) ? (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"></span>
                        <span className="truncate">Siap alokasi proyek</span>
                      </div>
                    ) : (
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"></span>
                        <span className="truncate">Siap scan konsumen</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Tooltip Arrow */}
              <div
                className={`absolute -translate-x-1/2 border-[5px] border-transparent ${
                  isFlipped
                    ? 'bottom-full border-b-white/95 dark:border-b-zinc-900/95'
                    : 'top-full border-t-white/95 dark:border-t-zinc-900/95'
                }`}
                style={{ left: `calc(50% + ${arrowOffset}px)` }}
              ></div>
            </div>
          );
        })(),
        document.body
      )}

      {/* ============================================================== */}
      {/* SKU DROPDOWN MENU PORTAL (3-DOTS ACTION - HOVER-ACTIVATED) */}
      {/* ============================================================== */}
      {openSkuDropdownId && activeDropdownSku && createPortal(
        <div 
          data-dropdown-menu="true"
          onMouseEnter={cancelCloseActionDropdowns}
          onMouseLeave={() => scheduleCloseActionDropdowns()}
          className={`fixed z-[999991] w-48 bg-white dark:bg-zinc-800 rounded-2xl border border-[#c28e62]/30 dark:border-zinc-600 p-1.5 animate-in fade-in zoom-in-95 duration-150 before:content-[''] before:absolute before:inset-x-0 ${
            skuDropdownDirection === 'up'
              ? '-translate-y-full origin-bottom-right before:-bottom-3 before:h-3'
              : 'origin-top-right before:-top-3 before:h-3'
          }`}
          style={{
            top: `${skuDropdownPos.top}px`,
            left: `${Math.max(12, Math.min(skuDropdownPos.left - 192, window.innerWidth - 204))}px`
          }}
        >
          <button 
            type="button"
            onClick={() => { closeAllActionDropdowns(); handleOpenDetailSku(activeDropdownSku); }}
            className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#d4a379] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
          >
            <Eye size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#d4a379] transition-colors" /> Detail SKU Produk
          </button>
          
          {canManageSku && (
            <>
              <button 
                type="button"
                onClick={() => { closeAllActionDropdowns(); handleOpenEditSku(activeDropdownSku); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 dark:text-zinc-300 hover:bg-[#fcf7f3] dark:hover:bg-zinc-700 hover:text-[#c28e62] dark:hover:text-[#d4a379] rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Edit3 size={16} className="text-slate-400 dark:text-zinc-500 group-hover:text-[#c28e62] dark:group-hover:text-[#d4a379] transition-colors" /> Edit Data SKU
              </button>

              <div className="h-px bg-slate-100 dark:bg-zinc-700 my-1.5 mx-2"></div>
              
              <button 
                type="button"
                onClick={() => { closeAllActionDropdowns(); handleOpenDeleteSku(activeDropdownSku); }}
                className="w-full text-left px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-full transition-colors flex items-center gap-2 group my-0.5 cursor-pointer"
              >
                <Trash2 size={16} className="text-rose-400 dark:text-rose-500 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors" /> Hapus SKU
              </button>
            </>
          )}
        </div>,
        document.body
      )}

      {/* ============================================================== */}
      {/* MODAL TAMBAH / EDIT SKU PRODUK */}
      {/* ============================================================== */}
      {(isCreateSkuModalOpen || isEditSkuModalOpen) && createPortal(
        <div 
          onClick={(e) => { 
            if (e.target === e.currentTarget) { 
              setIsCreateSkuModalOpen(false); 
              setIsEditSkuModalOpen(false); 
            } 
          }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10005] flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsCreateSkuModalOpen(false); setIsEditSkuModalOpen(false); }} />
            {/* MODAL HEADER */}
            <div className="px-5 sm:px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#c28e62]/10 text-[#c28e62] flex items-center justify-center font-bold shrink-0">
                  <Box size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                    {isEditSkuModalOpen ? 'Edit SKU Produk' : 'Tambah SKU Produk Baru'}
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                    {isEditSkuModalOpen ? 'Perbarui data spesifikasi dan relasi katalog produk' : 'Daftarkan SKU baru ke master katalog brand'}
                  </p>
                </div>
              </div>
            </div>

            {/* MODAL BODY */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs sm:text-sm">
              {/* Brand Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Brand / Merk Pemilik SKU <span className="text-rose-500">*</span>
                </label>
                <CustomSelect
                  value={skuForm.brandId}
                  onChange={(bId) => {
                    const b = brands.find(brand => brand.id === bId);
                    setSkuForm(prev => ({
                      ...prev,
                      brandId: bId,
                      brandName: b ? b.name : prev.brandName,
                    }));
                  }}
                  placeholder="Pilih Brand / Merk"
                  options={brands
                    .filter((b) => canViewAllBrands || managedBrandIdSet.has(b.id))
                    .map(b => ({
                      value: b.id,
                      label: b.name,
                      avatar: b.logo || getInitialsAvatar(b.name, b.id || b.name),
                    }))}
                />
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
                  SKU akan terhubung langsung dengan profil dan izin kepemilikan brand ini.
                </p>
              </div>

              {/* SKU Name Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Nama SKU Produk <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pintu Cubicle Toilet, Dew Drops, dll."
                  value={skuForm.sku}
                  onChange={(e) => setSkuForm(prev => ({ ...prev, sku: e.target.value }))}
                  className="w-full px-5 py-2.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                />
              </div>

              {/* SKU Code Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Kode SKU <span className="text-slate-400 dark:text-zinc-500 font-normal">(Contoh: SMS-CUB-01, ASC-TOP-01)</span>
                </label>
                <input
                  type="text"
                  placeholder="Kode identifikasi barang unik (otomatis jika kosong)"
                  value={skuForm.skuCode}
                  onChange={(e) => setSkuForm(prev => ({ ...prev, skuCode: e.target.value.toUpperCase() }))}
                  className="w-full px-5 py-2.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62] font-mono uppercase"
                />
              </div>

              {/* Category Input (Terkoneksi dengan Database Kategori - Mendukung Hirarki 3 Layer) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5 flex items-center justify-between">
                  <span>Kategori Produk</span>
                  <span className="text-[11px] font-normal text-slate-400 dark:text-zinc-500">Format 3 layer didukung</span>
                </label>
                <input
                  type="text"
                  list="category-suggestions"
                  placeholder="Contoh: Material &amp; Konstruksi &gt; Partisi Cubicle Toilet &gt; Phenolic Board 12mm Standard"
                  value={skuForm.category}
                  onChange={(e) => setSkuForm(prev => ({ ...prev, category: e.target.value }))}
                  className="w-full px-5 py-2.5 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                />
                <datalist id="category-suggestions">
                  {categories.length > 0 ? (
                    <>
                      {categories.filter(c => c.level === 3).map(l3 => {
                        const l2 = categories.find(c => c.id === l3.parentId);
                        const l1 = l2 ? categories.find(c => c.id === l2.parentId) : null;
                        const fullPath = [l1?.name, l2?.name, l3.name].filter(Boolean).join(' > ');
                        return <option key={l3.id} value={fullPath} />;
                      })}
                      {categories.filter(c => c.level === 2).map(l2 => {
                        const l1 = categories.find(c => c.id === l2.parentId);
                        const path = [l1?.name, l2.name].filter(Boolean).join(' > ');
                        return <option key={l2.id} value={path} />;
                      })}
                      {categories.filter(c => c.level === 1).map(l1 => (
                        <option key={l1.id} value={l1.name} />
                      ))}
                    </>
                  ) : (
                    <>
                      {Array.from(new Set(products.map(p => p.category))).filter(Boolean).map(catName => (
                        <option key={catName} value={catName} />
                      ))}
                    </>
                  )}
                </datalist>
              </div>

              {/* Description Textarea */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Deskripsi &amp; Spesifikasi Produk
                </label>
                <textarea
                  rows={3}
                  placeholder="Tuliskan spesifikasi produk, dimensi, ketahanan, atau catatan registrasi..."
                  value={skuForm.description}
                  onChange={(e) => setSkuForm(prev => ({ ...prev, description: e.target.value }))}
                  className="w-full px-5 py-3 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl text-xs sm:text-sm text-slate-700 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62] resize-none"
                />
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-end gap-2.5 flex-shrink-0">
              <ModalButton
                variant="secondary"
                onClick={() => { setIsCreateSkuModalOpen(false); setIsEditSkuModalOpen(false); }}
              >
                Batal
              </ModalButton>
              <ModalButton
                variant="primary"
                onClick={isEditSkuModalOpen ? handleUpdateSku : handleCreateSku}
              >
                {isEditSkuModalOpen ? 'Perbarui SKU' : 'Simpan SKU'}
              </ModalButton>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ============================================================== */}
      {/* MODAL DETAIL SKU PRODUK (RELATIONAL VIEW - CLEAN, SINGKAT & PADAT) */}
      {/* ============================================================== */}
      {isDetailSkuModalOpen && skuToView && createPortal(
        <div 
          onClick={(e) => { 
            if (e.target === e.currentTarget) { 
              setIsDetailSkuModalOpen(false); 
              setSkuToView(null); 
            } 
          }}
          className="fixed inset-0 bg-black/50 dark:bg-black/75 z-[10005] flex items-center justify-center p-4 sm:p-6 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden border border-slate-200 dark:border-zinc-800 shadow-2xl">
            <ModalCloseButton onClick={() => { setIsDetailSkuModalOpen(false); setSkuToView(null); setSkuRelationalData(null); }} />
            {(() => {
              // Real relational data from database tables or fallback
              const prod = skuRelationalData?.product || skuToView;
              const brand = skuRelationalData?.brand || brands.find(b => b.id === prod.brandId || b.name.toLowerCase() === prod.brandName.toLowerCase());
              const targetUser = skuRelationalData?.user || users.find(u => u.id === brand?.ownerId || u.name.toLowerCase() === (brand?.ownerName || '').toLowerCase());
              const batchesList = skuRelationalData?.batches || getSkuBatches(prod.sku, prod.brandName);
              const activeBatchesCount = skuRelationalData?.activeBatchesCount ?? batchesList.filter((b: any) => b.status !== 'Disuspend').length;
              const suspendedBatchesCount = skuRelationalData?.suspendedBatchesCount ?? batchesList.filter((b: any) => b.status === 'Disuspend').length;
              const tagStats = skuRelationalData?.tagStats || {
                totalTags: batchesList.reduce((acc: number, b: any) => acc + (Number(b.qty) || 0), 0),
                usedTags: 0,
                availableTags: batchesList.reduce((acc: number, b: any) => acc + (Number(b.qty) || 0), 0)
              };
              const projects = skuRelationalData?.projects || (batchesList.map((b: any) => b.project).filter(Boolean));
              const warranties = skuRelationalData?.warranties || [];
              const prodCodes = skuRelationalData?.prodCodes || [];

              const hierarchy = resolveCategoryHierarchy(prod.category, categories);
              const categoryParts = hierarchy && hierarchy.length > 0 
                ? hierarchy 
                : (prod.category || '').split('>').map((p: string) => p.trim()).filter(Boolean);

              // Parser spesifikasi terstruktur & deskripsi naratif dari description
              const parseSkuSpecs = (rawDesc?: string) => {
                if (!rawDesc) return { pureDesc: '', specs: [] };
                const lines = rawDesc.split('\n\n');
                const remainingLines: string[] = [];
                const specs: { key: string; value: string }[] = [];

                lines.forEach(line => {
                  if (line.includes(':') && (line.includes(' | ') || line.match(/^[A-Za-z0-9\s\/\-_]+:\s*.+$/))) {
                    const parts = line.split(' | ');
                    let lineHasSpec = false;
                    parts.forEach(part => {
                      const m = part.match(/^([^:]+):\s*(.*)$/);
                      if (m) {
                        lineHasSpec = true;
                        specs.push({ key: m[1].trim(), value: m[2].trim() });
                      }
                    });
                    if (!lineHasSpec) remainingLines.push(line);
                  } else {
                    remainingLines.push(line);
                  }
                });

                return {
                  pureDesc: remainingLines.join('\n\n').trim(),
                  specs
                };
              };

              const { pureDesc, specs } = parseSkuSpecs(prod.description);

              return (
                <>
                  {/* MODAL HEADER DENGAN ICON DAN JUDUL UTAMA */}
                  <div className="px-6 pr-12 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between shrink-0 bg-slate-50/50 dark:bg-zinc-800/30">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#c28e62]/10 dark:bg-[#c28e62]/20 text-[#c28e62] flex items-center justify-center font-bold border border-[#c28e62]/20 shrink-0">
                        <Box size={20} />
                      </div>
                      <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
                        Detail SKU Produk
                      </h3>
                    </div>
                  </div>

                  {/* MODAL CONTENT: SCROLLABLE */}
                  <div className="overflow-y-auto flex-1 divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                    
                    {/* BAGIAN ATAS: 2 KOLOM (KIRI GAMBAR 1:1, KANAN INFORMASI UTAMA & 3 KARTU RINGKASAN) */}
                    <div className="p-6">
                      <div className="flex flex-col sm:flex-row gap-6 sm:items-start">
                        
                        {/* KOLOM KIRI: GAMBAR 1:1 PRODUK (STRICT SQUARE 1:1 DENGAN OBJECT-COVER) */}
                        <div className="w-full sm:w-44 md:w-48 shrink-0 flex items-start justify-center sm:justify-start">
                          <div className="w-full aspect-square max-w-[200px] sm:max-w-none rounded-2xl overflow-hidden bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700/70 flex items-center justify-center shadow-xs">
                            {prod.image ? (
                              <img 
                                src={prod.image} 
                                alt={prod.sku} 
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-slate-400 dark:text-zinc-500 gap-1.5 p-4 text-center">
                                <Box size={32} strokeWidth={1.5} />
                                <span className="text-xs font-medium">Tidak ada foto</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* KOLOM KANAN: KATEGORI, NAMA PRODUK, SKU CODE, DAN 3 KARTU RINGKAS CEPAT */}
                        <div className="flex-1 min-w-0 w-full flex flex-col justify-between gap-3 sm:gap-3.5">
                          <div>
                            {/* TEKS KATEGORI PRODUK SAJA TANPA ICON & TANPA BADGE */}
                            {categoryParts.length > 0 && (
                              <div className="text-xs text-slate-400 dark:text-zinc-500 font-medium mb-1 truncate">
                                {categoryParts.join(' › ')}
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                                {prod.sku}
                              </h2>
                              <NewBadge date={prod.createdAt} id={prod.id} />
                            </div>

                            {/* SKU BADGE (HAPUS KATA 'ID', SEHINGGA MENJADI: SKU • KODE) */}
                            <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 dark:bg-zinc-800/70 rounded-xl border border-slate-200/80 dark:border-zinc-700/70 text-xs font-mono font-semibold text-slate-700 dark:text-zinc-300">
                              <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">SKU</span>
                              <span className="text-slate-300 dark:text-zinc-600 font-sans">•</span>
                              <span>{prod.skuCode || `SKU-${prod.id.toUpperCase()}`}</span>
                            </div>
                          </div>

                          {/* 3 KARTU RINGKASAN DATA RELASIONAL (MODEL KONSISTEN DENGAN DETAIL BRAND) */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {/* KARTU 1: BRAND */}
                            <div 
                              onClick={() => {
                                if (brand) {
                                  setIsDetailSkuModalOpen(false);
                                  setSkuToView(null);
                                  setSkuRelationalData(null);
                                  handleOpenDetailBrand(brand);
                                }
                              }}
                              className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                                brand 
                                  ? 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-800 hover:border-[#c28e62]/50 hover:bg-[#c28e62]/5 cursor-pointer group' 
                                  : 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-800'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs mb-1">
                                <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500">
                                  <Building2 size={14} className="text-[#c28e62] shrink-0" />
                                  <span>Brand</span>
                                </div>
                                {brand && (
                                  <span className="text-[11px] font-semibold text-[#c28e62] group-hover:underline">
                                    Detail →
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-slate-800 dark:text-zinc-100 group-hover:text-[#c28e62] transition-colors truncate">
                                {prod.brandName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                                Status: <span className="text-emerald-600 dark:text-emerald-400 font-medium">{brand?.status || 'Aktif'}</span>
                              </div>
                            </div>

                            {/* KARTU 2: AKUN PIC PENGGUNA */}
                            <div 
                              onClick={() => {
                                if (targetUser) {
                                  setIsDetailSkuModalOpen(false);
                                  setSkuToView(null);
                                  setSkuRelationalData(null);
                                  handleOpenDetailUser(targetUser);
                                }
                              }}
                              className={`p-3.5 rounded-2xl border transition-all flex flex-col justify-between ${
                                targetUser 
                                  ? 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-800 hover:border-[#c28e62]/50 hover:bg-[#c28e62]/5 cursor-pointer group' 
                                  : 'bg-slate-50 dark:bg-zinc-800/60 border-slate-200/80 dark:border-zinc-800'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs mb-1">
                                <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500">
                                  <UserCheck size={14} className="text-[#c28e62] shrink-0" />
                                  <span>Akun Pengguna</span>
                                </div>
                                {targetUser && (
                                  <span className="text-[11px] font-semibold text-[#c28e62] group-hover:underline">
                                    Detail →
                                  </span>
                                )}
                              </div>
                              <div className="font-bold text-slate-800 dark:text-zinc-100 group-hover:text-[#c28e62] transition-colors truncate">
                                {targetUser?.name || brand?.ownerName || '-'}
                              </div>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                  (targetUser?.role || 'Super Admin') === 'Super Admin'
                                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-700'
                                }`}>
                                  <UserCheck size={10} />
                                  <span>{targetUser?.role || 'Super Admin'}</span>
                                </span>
                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">• {targetUser?.status || 'Aktif'}</span>
                              </div>
                            </div>

                            {/* KARTU 3: BATCH PRODUKSI */}
                            <div className="p-3.5 bg-slate-50 dark:bg-zinc-800/60 rounded-2xl border border-slate-200/80 dark:border-zinc-800 flex flex-col justify-between">
                              <div className="flex items-center justify-between text-xs mb-1">
                                <div className="flex items-center gap-1.5 text-slate-400 dark:text-zinc-500">
                                  <QrCode size={14} className="text-[#c28e62] shrink-0" />
                                  <span>Batch Produksi</span>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  activeBatchesCount > 0 
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40' 
                                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 border border-slate-200 dark:border-zinc-700'
                                }`}>
                                  {activeBatchesCount} Aktif
                                </span>
                              </div>
                              <div className="font-bold text-slate-800 dark:text-zinc-100">
                                {batchesList.length} Batch
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                                {suspendedBatchesCount > 0 ? `${suspendedBatchesCount} Disuspend` : 'Semua Beroperasi Normal'}
                              </div>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>

                    {/* BAGIAN BAWAH: 2 KOLOM RAPIH & EFISIEN (SPESIFIKASI & DESKRIPSI DI KIRI, RIWAYAT BATCH DI KANAN) */}
                    <div className="p-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                        
                        {/* KOLOM KIRI: SPESIFIKASI PRODUK & DESKRIPSI LENGKAP */}
                        <div className="space-y-4">
                          
                          {/* SPESIFIKASI TEKNIS PRODUK */}
                          <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-700/80">
                            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-200/60 dark:border-zinc-700/60">
                              <div className="flex items-center gap-2">
                                <Sliders size={16} className="text-[#c28e62]" />
                                <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                                  Spesifikasi Teknis
                                </h4>
                              </div>
                              <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                                {specs.length} Parameter
                              </span>
                            </div>

                            <div className="divide-y divide-slate-100 dark:divide-zinc-800 text-xs">
                              {specs.map((item, idx) => (
                                <div key={idx} className="flex justify-between py-1.5 first:pt-0 last:pb-0">
                                  <span className="text-slate-500 dark:text-zinc-400">{item.key}</span>
                                  <span className="font-semibold text-slate-800 dark:text-zinc-200 text-right">{item.value}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* DESKRIPSI & CATATAN */}
                          <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-700/80">
                            <div className="flex items-center gap-2 mb-2.5 pb-2 border-b border-slate-200/60 dark:border-zinc-700/60">
                              <FileText size={16} className="text-[#c28e62]" />
                              <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                                Deskripsi &amp; Catatan
                              </h4>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                              {pureDesc || `Produk ${prod.sku} (${prod.brandName || 'Terdaftar'}) terdaftar resmi pada katalog sistem.`}
                            </p>
                          </div>
                        </div>

                        {/* KOLOM KANAN: RIWAYAT BATCH TERHUBUNG */}
                        <div className="space-y-4">
                          <div className="bg-slate-50/70 dark:bg-zinc-800/40 rounded-2xl p-4 border border-slate-200/80 dark:border-zinc-700/80">
                            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-slate-200/60 dark:border-zinc-700/60">
                              <div className="flex items-center gap-2">
                                <QrCode size={16} className="text-[#c28e62]" />
                                <h4 className="text-xs font-bold text-slate-800 dark:text-zinc-100 uppercase tracking-wider">
                                  Riwayat Batch Terhubung
                                </h4>
                              </div>
                              <span className="text-xs font-mono text-slate-400 dark:text-zinc-500 font-semibold">
                                {batchesList.length} Batch
                              </span>
                            </div>

                            {batchesList.length > 0 ? (
                              <div className="space-y-2 max-h-[360px] overflow-y-auto scrollbar-thin">
                                {batchesList.map((b: any) => {
                                  const isBatchActive = b.status !== 'Disuspend';
                                  return (
                                    <div 
                                      key={b.id}
                                      className="p-3 bg-white dark:bg-zinc-900/90 rounded-xl border border-slate-200/70 dark:border-zinc-700/70 flex items-center justify-between text-xs hover:border-[#c28e62]/40 transition-colors"
                                    >
                                      <div className="min-w-0 pr-2">
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setIsDetailSkuModalOpen(false);
                                              setSkuToView(null);
                                              setSkuRelationalData(null);
                                              setActiveBatch(b);
                                              setActiveMenu('tag-qr');
                                              openDetailModal(b);
                                            }}
                                            className="font-mono font-bold text-slate-900 dark:text-zinc-100 hover:text-[#c28e62] hover:underline text-left cursor-pointer truncate"
                                          >
                                            {b.batchId}
                                          </button>
                                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${isBatchActive ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400'}`}>
                                            {isBatchActive ? 'Aktif' : 'Disuspend'}
                                          </span>
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 truncate">
                                          {b.date} • PIN {b.pinLength} Digit {b.pinFormat === 'numeric' ? 'Angka' : b.pinFormat === 'alphanumeric' ? 'Huruf & Angka' : ''}{b.project ? ` • ${b.project}` : ''}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <span className="font-mono font-semibold text-slate-800 dark:text-zinc-200">
                                          {Number(b.qty).toLocaleString('id-ID')} Tag
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setIsDetailSkuModalOpen(false);
                                            setSkuToView(null);
                                            setSkuRelationalData(null);
                                            setActiveBatch(b);
                                            setActiveMenu('tag-qr');
                                            openDetailModal(b);
                                          }}
                                          className="text-[#c28e62] hover:underline font-semibold cursor-pointer text-xs"
                                        >
                                          Lihat →
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800">
                                <EmptyStatePanel
                                  compact
                                  icon={<Layers size={18} className="stroke-[1.8]" />}
                                  title="Belum Ada Batch Produksi"
                                  description="Belum ada batch produksi yang terhubung ke SKU ini."
                                />
                              </div>
                            )}
                          </div>
                        </div>

                      </div>
                    </div>

                  </div>

                  {/* MODAL FOOTER */}
                  <div className="px-6 py-3.5 bg-slate-50/50 dark:bg-zinc-800/50 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                      <span>Tanggal Registrasi:</span>
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">
                        {prod.createdAt ? formatDateTimeDisplay(prod.createdAt) : 'Katalog Master'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                      <ModalButton
                        variant="secondary"
                        onClick={() => { setIsDetailSkuModalOpen(false); setSkuToView(null); setSkuRelationalData(null); }}
                      >
                        Tutup
                      </ModalButton>
                      {canManageSku && (
                        <ModalButton
                          variant="primary"
                          onClick={() => {
                            const toEdit = prod;
                            setIsDetailSkuModalOpen(false);
                            setSkuToView(null);
                            setSkuRelationalData(null);
                            handleOpenEditSku(toEdit);
                          }}
                        >
                          Edit SKU
                        </ModalButton>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>,
        document.body
      )}

            {/* ============================================================== */}
      {/* MODAL KONFIRMASI HAPUS SKU */}
      {/* ============================================================== */}
      {isDeleteSkuModalOpen && skuToDelete && createPortal(
        <div 
          onClick={(e) => { 
            if (e.target === e.currentTarget) { 
              setIsDeleteSkuModalOpen(false); 
              setSkuToDelete(null); 
            } 
          }}
          className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[10010] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="relative bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 w-full max-w-sm overflow-hidden text-center p-6 mx-4 shadow-2xl animate-in zoom-in-95 duration-200">
            <ModalCloseButton onClick={() => { setIsDeleteSkuModalOpen(false); setSkuToDelete(null); }} />
            <div className="w-12 h-12 mx-auto rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-4">
              <Trash2 size={24} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug mb-2">
              Pindahkan SKU ke Tempat Sampah?
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mb-4 leading-relaxed">
              SKU <span className="font-semibold text-slate-700 dark:text-zinc-200">"{skuToDelete.sku}"</span> ({skuToDelete.brandName}) akan dipindahkan ke <strong>Tempat Sampah</strong> dan dapat dipulihkan dalam 30 hari sebelum dihapus permanen.
            </p>

            {(() => {
              const linkedBatches = getSkuBatches(skuToDelete.sku, skuToDelete.brandName);
              if (linkedBatches.length > 0) {
                return (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-3 text-left mb-4 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    <p className="font-bold flex items-center gap-1.5 mb-1">
                      <AlertTriangle size={14} /> Perhatian Relasi Data
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      SKU ini memiliki <span className="font-bold">{linkedBatches.length} batch produksi</span> yang terhubung di sistem. Menghapus SKU akan memutus tautan katalog master namun data fisik batch tetap tersimpan di arsip log.
                    </p>
                  </div>
                );
              }
              return null;
            })()}

            <div className="flex gap-2.5 justify-center items-center">
              <ModalButton
                variant="secondary"
                layout="equal"
                onClick={() => { setIsDeleteSkuModalOpen(false); setSkuToDelete(null); }}
              >
                Batal
              </ModalButton>
              <ModalButton variant="danger" layout="equal" onClick={handleConfirmDeleteSku}>
                Ya, Hapus
              </ModalButton>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL KONFIRMASI TINGGALKAN HALAMAN SKU (MODERN, CLEAN, SINGKAT & PADAT) */}
      {showSkuLeaveModal && createPortal(
        <div 
          className="fixed inset-0 z-[10006] bg-slate-900/60 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => {
            setShowSkuLeaveModal(false);
            setPendingSkuLeaveNav(null);
          }}
        >
          <div 
            className="relative bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-7 max-w-sm w-full shadow-2xl space-y-5 animate-in zoom-in-95 duration-150 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <ModalCloseButton
              onClick={() => {
                setShowSkuLeaveModal(false);
                setPendingSkuLeaveNav(null);
              }}
            />
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
              <AlertTriangle size={24} />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug">
                Tinggalkan Halaman?
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Perubahan yang belum disimpan akan hilang.
              </p>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <ModalButton
                variant="secondary"
                layout="equal"
                onClick={() => {
                  setShowSkuLeaveModal(false);
                  setPendingSkuLeaveNav(null);
                }}
              >
                Lanjut Edit
              </ModalButton>
              <ModalButton
                variant="danger"
                layout="equal"
                onClick={() => {
                  setShowSkuLeaveModal(false);
                  setIsSkuFormDirty(false);
                  if (pendingSkuLeaveNav) {
                    const nav = pendingSkuLeaveNav;
                    setPendingSkuLeaveNav(null);
                    nav();
                  } else {
                    setSkuSubView('list');
                  }
                }}
              >
                Tinggalkan
              </ModalButton>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* BLUEPRINT STANDARD: FLOATING ALERT NOTIFICATION TOASTS (TOP-RIGHT CORNER) */}
      {alerts.length > 0 && createPortal(
        <div 
          aria-live="polite"
          aria-atomic="true"
          className="fixed top-5 right-5 z-[100100] flex flex-col gap-2.5 max-w-[380px] w-[calc(100vw-2.5rem)] pointer-events-none"
        >
          {alerts.map((alert) => {
            const isSuccess = alert.type === 'success';
            const isWarning = alert.type === 'warning';
            const isError = alert.type === 'error';
            // Default to info

            return (
              <div
                key={alert.id}
                role="alert"
                onMouseEnter={() => pauseAlertTimer(alert.id)}
                onMouseLeave={() => resumeAlertTimer(alert.id)}
                onFocus={() => pauseAlertTimer(alert.id)}
                onBlur={() => resumeAlertTimer(alert.id)}
                className="pointer-events-auto w-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-zinc-800 hover:border-slate-300 dark:hover:border-zinc-700 p-3.5 sm:p-4 flex items-start gap-3 transition-all duration-300 animate-in fade-in slide-in-from-top-3"
              >
                {/* ICON INDICATOR */}
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  isSuccess 
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                    : isWarning
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                      : isError
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                }`}>
                  {isSuccess ? (
                    <CheckCircle2 size={17} className="stroke-[2.2]" />
                  ) : isWarning ? (
                    <AlertTriangle size={17} className="stroke-[2.2]" />
                  ) : isError ? (
                    <Ban size={17} className="stroke-[2.2]" />
                  ) : (
                    <Info size={17} className="stroke-[2.2]" />
                  )}
                </div>

                {/* CONTENT TEXT */}
                <div className="flex-1 min-w-0 pr-1">
                  <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-zinc-100 tracking-tight leading-snug">
                    {alert.title}
                  </div>
                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed break-words font-normal">
                    {alert.message}
                  </div>
                </div>

                {/* DISMISS BUTTON */}
                <button
                  type="button"
                  onClick={() => dismissAlert(alert.id)}
                  aria-label="Tutup notifikasi"
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 -mr-1 -mt-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body
      )}

      {canEditTagLayout && isTagStudioOpen && (
        <Suspense fallback={null}>
          <TagLayoutStudioModal
            isOpen={isTagStudioOpen}
            onClose={() => setIsTagStudioOpen(false)}
            canEdit={canEditTagLayout}
            templates={tagTemplates}
            activeTemplateId={activeTagTemplate.id}
            onSaveTemplate={handleSaveTagTemplate}
            onDeleteTemplate={handleDeleteTagTemplate}
            onSelectTemplate={handleSelectTagTemplate}
            sampleBatch={batchToDownload || batches[0] || null}
            sampleTag={(() => {
              const targetBatch = batchToDownload || batches[0];
              if (!targetBatch) return currentTags[0] || null;
              const matchedCurrent = currentTags.find((t) => t.batchId === targetBatch.id);
              return matchedCurrent || targetBatch.sampleTag || null;
            })()}
            onDownloadPdfWithTemplate={
              canDownloadBatch && batchToDownload ? (tpl) => handleDownloadPDF(tpl) : undefined
            }
          />
        </Suspense>
      )}

    </div>
  );
}
