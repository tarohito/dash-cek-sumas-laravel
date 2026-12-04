import React, { useRef } from 'react';
import { Check } from 'lucide-react';

export interface TagGridTileProps {
  pin: string;
  tagNumber: string;
  isSelected: boolean;
  isAvailable?: boolean;
  isAllocated?: boolean;
  isInteractive: boolean;
  isDimmed?: boolean;
  pinTextClass: string;
  idTextClass: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onMouseLeave?: () => void;
}

/**
 * Reusable QR tag grid tile shared between Daftar Tag and Alokasi Proyek.
 * Supports drag-selecting PIN or Tag ID text for copy-paste without triggering accidental tile selection.
 */
export const TagGridTile: React.FC<TagGridTileProps> = ({
  pin,
  tagNumber,
  isSelected,
  isAvailable = false,
  isAllocated = false,
  isInteractive,
  isDimmed = false,
  pinTextClass,
  idTextClass,
  onClick,
  onMouseEnter,
  onMouseLeave,
}) => {
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  const tileStateClass =
    isSelected && isAllocated
      ? 'bg-slate-700 dark:bg-zinc-700 border-[#c28e62] ring-2 ring-[#c28e62] text-white scale-[1.02] z-10'
      : isSelected
        ? 'bg-[#c28e62] dark:bg-[#c28e62] border-[#b07d53] dark:border-[#d4a379] text-white scale-[1.02] z-10'
        : isAvailable
          ? 'bg-emerald-50/70 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-500/60 text-emerald-800 dark:text-emerald-300 hover:border-emerald-500 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/60'
          : isAllocated && isInteractive && !isDimmed
            ? 'bg-slate-200/90 dark:bg-zinc-900 border-slate-300/90 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-[#c28e62] hover:bg-slate-200 dark:hover:bg-zinc-800'
            : 'bg-slate-200/90 dark:bg-zinc-950/90 border-slate-300/80 dark:border-zinc-800 text-slate-400 dark:text-zinc-600 opacity-70';

  const cursorClass = isInteractive
    ? 'cursor-pointer hover:-translate-y-0.5'
    : isDimmed
      ? 'cursor-not-allowed opacity-45'
      : 'cursor-default';

  const idSubtextClass = isSelected
    ? 'text-white/85'
    : isAvailable
      ? 'text-emerald-700/75 dark:text-emerald-300/75'
      : 'text-slate-500 dark:text-zinc-400';

  const selectionHighlightClass = isSelected
    ? 'selection:bg-white/30 selection:text-white'
    : 'selection:bg-[#c28e62]/30 selection:text-slate-900 dark:selection:text-white';

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;

    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) {
      return;
    }

    const selectedText = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : '';
    if (selectedText) {
      return;
    }

    onClick?.(e);
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={`relative flex flex-col items-center justify-center py-1.5 px-1.5 rounded-lg border text-center font-mono transition-all w-full ${cursorClass} ${tileStateClass}`}
    >
      {isSelected && (
        <span
          className={`absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center border transition-colors select-none pointer-events-none ${
            isAllocated
              ? 'bg-[#c28e62] border-white dark:border-zinc-900 text-white'
              : 'bg-white dark:bg-zinc-900 border-[#c28e62] dark:border-[#d4a379] text-[#c28e62] dark:text-[#d4a379]'
          }`}
        >
          <Check size={9} strokeWidth={3} />
        </span>
      )}
      <span
        className={`font-kode-mono font-bold leading-[1.15] tracking-tight tabular-nums truncate max-w-full select-text cursor-text ${selectionHighlightClass} ${pinTextClass}`}
      >
        {pin}
      </span>
      <span
        className={`font-mono font-medium leading-[1.15] tracking-tight truncate max-w-full mt-0.5 select-text cursor-text ${selectionHighlightClass} ${idTextClass} ${idSubtextClass}`}
      >
        {tagNumber}
      </span>
    </div>
  );
};
