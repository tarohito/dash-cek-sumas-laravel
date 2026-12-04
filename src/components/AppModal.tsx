import React from 'react';
import { Loader2, X } from 'lucide-react';

export const MODAL_LABEL_CLASS = 'block text-xs font-bold text-slate-700 dark:text-zinc-300 mb-1.5';
export const MODAL_INPUT_CLASS =
  'w-full h-[42px] bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full px-4 sm:px-5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-medium transition-all';
export const MODAL_TEXTAREA_CLASS =
  'w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:border-[#c28e62] focus:ring-2 focus:ring-[#c28e62]/20 outline-none font-medium transition-all resize-none';

export type ModalButtonVariant = 'primary' | 'secondary' | 'danger' | 'warning' | 'success';
export type ModalButtonLayout = 'auto' | 'equal' | 'compact';

const MODAL_BUTTON_BASE_CLASS =
  'h-10 px-5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed';

const MODAL_BUTTON_VARIANT_CLASS: Record<ModalButtonVariant, string> = {
  primary: 'bg-[#c28e62] hover:bg-[#b07d53] text-white',
  secondary:
    'border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200',
  danger: 'bg-rose-600 hover:bg-rose-700 text-white',
  warning: 'bg-amber-600 hover:bg-amber-700 text-white',
  success: 'bg-emerald-600 hover:bg-emerald-700 text-white',
};

const MODAL_BUTTON_LAYOUT_CLASS: Record<ModalButtonLayout, string> = {
  auto: 'w-full sm:w-auto',
  equal: 'flex-1',
  compact: '',
};

/**
 * Returns the canonical pill button class string for modal footers and confirmation actions.
 *
 * Sumas Button Icon Standard:
 * - WITH icon (14–15px, `gap-1.5`, `shrink-0`): Create/Add CTAs (`Plus`), Transfer/Export (`Download`/`Upload`),
 *   Sync/Restore (`RefreshCw`/`RotateCcw`), Destructive toolbar/bulk actions (`Trash2`), Utility triggers (`Sliders`, `MapPin`, `FolderKanban`, `Copy`, `KeyRound`, `Sparkles`).
 * - WITHOUT icon (clean text-only): Generic submit/save (`Simpan ...`, `Masuk`), cancel/close/back (`Batal`, `Tutup`, `Kembali`),
 *   reset/test (`Reset`, `Uji Coba`), and confirmation modal buttons (`Ya, Hapus`, `Lanjutkan`). Loading states use `isLoading` spinner.
 */
export const getModalButtonClass = (
  variant: ModalButtonVariant = 'secondary',
  layout: ModalButtonLayout = 'auto',
  className = ''
): string =>
  `${MODAL_BUTTON_LAYOUT_CLASS[layout]} ${MODAL_BUTTON_BASE_CLASS} ${MODAL_BUTTON_VARIANT_CLASS[variant]} ${className}`.trim();

export interface ModalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ModalButtonVariant;
  layout?: ModalButtonLayout;
  isLoading?: boolean;
}

/**
 * Reusable modal action button guaranteeing consistent pill sizing, typography, and colors across all modals.
 */
export const ModalButton: React.FC<ModalButtonProps> = ({
  variant = 'secondary',
  layout = 'auto',
  isLoading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || isLoading}
    className={getModalButtonClass(variant, layout, className)}
    {...rest}
  >
    {isLoading && <Loader2 size={14} className="animate-spin shrink-0" />}
    {children}
  </button>
);

export interface ModalCloseButtonProps {
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  positionClassName?: string;
}

/**
 * Reusable top-right close button for modals and slide-over drawers.
 */
export const ModalCloseButton: React.FC<ModalCloseButtonProps> = ({
  onClick,
  disabled = false,
  ariaLabel = 'Tutup',
  positionClassName = 'top-3.5 right-3.5 sm:top-4 sm:right-4',
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    aria-label={ariaLabel}
    data-tooltip="Tutup"
    data-tooltip-shortcut="Esc"
    data-tooltip-pos="bottom"
    className={`absolute ${positionClassName} z-20 w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-200 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-700 border border-slate-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer`}
  >
    <X size={16} />
  </button>
);

export interface AppModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  icon?: React.ReactNode;
  iconBoxClassName?: string;
  maxWidthClass?: string;
  zIndexClass?: string;
  closeDisabled?: boolean;
  bodyClassName?: string;
  footer?: React.ReactNode;
  footerClassName?: string;
  children: React.ReactNode;
}

/**
 * Reusable modal shell matching the unified dashboard modal design:
 * header (icon + single-line title + close button), scrollable body, and footer bar.
 */
export const AppModal: React.FC<AppModalProps> = ({
  isOpen,
  onClose,
  title,
  icon,
  iconBoxClassName = 'bg-[#c28e62]/10 text-[#c28e62]',
  maxWidthClass = 'max-w-lg',
  zIndexClass = 'z-[10010]',
  closeDisabled = false,
  bodyClassName = 'p-5 sm:p-6 space-y-3.5 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-zinc-700 flex-1',
  footer,
  footerClassName = 'px-5 sm:px-6 py-3.5 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-end gap-2.5 flex-shrink-0',
  children,
}) => {
  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !closeDisabled) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className={`fixed inset-0 bg-black/60 dark:bg-black/80 ${zIndexClass} flex items-center justify-center p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200`}
    >
      <div
        className={`relative bg-white dark:bg-zinc-900 rounded-2xl w-full ${maxWidthClass} max-h-[92dvh] sm:max-h-[90dvh] flex flex-col overflow-hidden border border-slate-200/90 dark:border-zinc-700/80 animate-in zoom-in-95 duration-200`}
      >
        <ModalCloseButton onClick={onClose} disabled={closeDisabled} />

        <div className="px-5 sm:px-6 pr-14 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center gap-3 bg-slate-50/80 dark:bg-zinc-800/80 flex-shrink-0">
          {icon && (
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconBoxClassName}`}>
              {icon}
            </div>
          )}
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-800 dark:text-zinc-100 leading-snug truncate">
            {title}
          </h3>
        </div>

        <div className={bodyClassName}>{children}</div>

        {footer && <div className={footerClassName}>{footer}</div>}
      </div>
    </div>
  );
};

export interface ModalSummaryBannerProps {
  label: string;
  title: string;
  metaText?: string;
  badgeText: string;
  badgeClassName?: string;
}

/**
 * Reusable compact summary banner placed at the top of modal bodies (e.g., Batch ID & selection count).
 */
export const ModalSummaryBanner: React.FC<ModalSummaryBannerProps> = ({
  label,
  title,
  metaText,
  badgeText,
  badgeClassName = 'bg-[#c28e62]/10 text-[#c28e62] border-[#c28e62]/25',
}) => (
  <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700 flex items-center justify-between gap-3">
    <div className="min-w-0">
      <span className="text-slate-400 dark:text-zinc-500 block text-[10px] uppercase font-semibold tracking-wide">
        {label}
      </span>
      <span className="font-bold text-slate-800 dark:text-zinc-100 text-xs sm:text-sm truncate block mt-0.5">
        {title || '-'}
      </span>
    </div>
    <div className="flex items-center gap-2 shrink-0">
      {metaText && (
        <span className="hidden sm:inline-block font-mono text-[11px] text-slate-500 dark:text-zinc-400">
          {metaText}
        </span>
      )}
      <span
        className={`text-xs font-bold px-2.5 py-1 rounded-full border tabular-nums whitespace-nowrap ${badgeClassName}`}
      >
        {badgeText}
      </span>
    </div>
  </div>
);
