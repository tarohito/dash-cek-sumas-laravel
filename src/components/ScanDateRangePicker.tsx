import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  daysInMonth,
  formatIsoDateShortId,
  getTodayWibIso,
  parseIsoDate,
  toIsoDate,
} from '../utils/warranty';
import { computeDynamicDropdownLayout, type DynamicDropdownLayout } from '../utils/dropdownLayout';

export interface ScanDateRange {
  startDate: string;
  endDate: string;
}

interface ScanDateRangePickerProps {
  active: boolean;
  value: ScanDateRange | null;
  onSelectRange: (range: ScanDateRange) => void;
  onClear: () => void;
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const ScanDateRangePicker: React.FC<ScanDateRangePickerProps> = ({
  active,
  value,
  onSelectRange,
  onClear,
}) => {
  const todayIso = getTodayWibIso();
  const initialRef = parseIsoDate(value?.startDate || '') || parseIsoDate(todayIso) || { year: 2026, month: 12, day: 3 };

  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialRef.year);
  const [viewMonth, setViewMonth] = useState(initialRef.month);
  const [showYearGrid, setShowYearGrid] = useState(false);
  const [draftStart, setDraftStart] = useState<string | null>(value?.startDate ?? null);
  const [hoverIso, setHoverIso] = useState<string | null>(null);
  const [layout, setLayout] = useState<DynamicDropdownLayout>({
    top: 0,
    left: 0,
    width: 300,
    maxHeight: 390,
    direction: 'down',
  });

  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const calculateLayout = useCallback(() => {
    const next = computeDynamicDropdownLayout(triggerRef.current, panelRef.current, {
      minWidth: 296,
      maxWidth: 320,
      estimatedHeight: 382,
      maxCapHeight: 410,
    });
    if (next) setLayout(next);
  }, []);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOpen) {
      setIsOpen(false);
      setShowYearGrid(false);
      setHoverIso(null);
      return;
    }
    const target = parseIsoDate(value?.endDate || value?.startDate || '') || parseIsoDate(getTodayWibIso());
    if (target) {
      setViewYear(target.year);
      setViewMonth(target.month);
    }
    setDraftStart(null);
    setHoverIso(null);
    setShowYearGrid(false);
    calculateLayout();
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    calculateLayout();
  }, [isOpen, showYearGrid, viewYear, viewMonth, draftStart, calculateLayout]);

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => calculateLayout();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showYearGrid) setShowYearGrid(false);
        else {
          setIsOpen(false);
          setDraftStart(null);
          setHoverIso(null);
        }
      }
    };
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, showYearGrid, calculateLayout]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const commitRange = (startDate: string, endDate: string) => {
    const normalized = startDate <= endDate ? { startDate, endDate } : { startDate: endDate, endDate: startDate };
    onSelectRange(normalized);
    setDraftStart(null);
    setHoverIso(null);
    setIsOpen(false);
  };

  const handleDayClick = (iso: string) => {
    if (!draftStart) {
      setDraftStart(iso);
      return;
    }
    commitRange(draftStart, iso);
  };

  const firstDow = new Date(viewYear, viewMonth - 1, 1).getDay();
  const totalDays = daysInMonth(viewYear, viewMonth);
  const prevMonthYear = viewMonth === 1 ? viewYear - 1 : viewYear;
  const prevMonthNum = viewMonth === 1 ? 12 : viewMonth - 1;
  const prevMonthDays = daysInMonth(prevMonthYear, prevMonthNum);
  const nextMonthYear = viewMonth === 12 ? viewYear + 1 : viewYear;
  const nextMonthNum = viewMonth === 12 ? 1 : viewMonth + 1;

  const calendarCells: { iso: string; day: number; isCurrentMonth: boolean }[] = [];
  for (let i = firstDow - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    calendarCells.push({ iso: toIsoDate(prevMonthYear, prevMonthNum, d), day: d, isCurrentMonth: false });
  }
  for (let d = 1; d <= totalDays; d++) {
    calendarCells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d, isCurrentMonth: true });
  }
  const trailingCount = calendarCells.length % 7 === 0 ? 0 : 7 - (calendarCells.length % 7);
  for (let d = 1; d <= trailingCount; d++) {
    calendarCells.push({ iso: toIsoDate(nextMonthYear, nextMonthNum, d), day: d, isCurrentMonth: false });
  }

  // Visual preview bounds (pending selection overrides committed selection while picking)
  const previewA = draftStart ?? value?.startDate ?? null;
  const previewB = draftStart ? (hoverIso || draftStart) : (value?.endDate ?? null);
  const rangeMin = previewA && previewB ? (previewA <= previewB ? previewA : previewB) : previewA;
  const rangeMax = previewA && previewB ? (previewA <= previewB ? previewB : previewA) : previewA;

  const startYear = Math.floor(viewYear / 12) * 12;
  const yearsGrid = Array.from({ length: 12 }, (_, idx) => startYear + idx);

  const labelText = active && value
    ? value.startDate === value.endDate
      ? formatIsoDateShortId(value.startDate)
      : `${formatIsoDateShortId(value.startDate)} – ${formatIsoDateShortId(value.endDate)}`
    : 'Pilih Tanggal';

  const currentToday = parseIsoDate(todayIso);
  const monthStartIso = currentToday ? toIsoDate(currentToday.year, currentToday.month, 1) : todayIso;

  return (
    <div ref={triggerRef} className="inline-flex items-center">
      <div
        role="button"
        tabIndex={0}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen(e as any);
          }
        }}
        className={`h-8 sm:h-[34px] px-3 sm:px-3.5 rounded-full text-xs font-semibold border inline-flex items-center gap-1.5 transition-all cursor-pointer select-none ${
          active || isOpen
            ? 'border-[#c28e62] bg-[#c28e62]/10 text-[#c28e62] dark:text-[#d4a379] font-bold'
            : 'border-slate-200 dark:border-zinc-700 bg-slate-100/80 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:border-[#c28e62]/60 hover:text-slate-800 dark:hover:text-zinc-100'
        }`}
      >
        <Calendar size={13} className="shrink-0" />
        <span className="whitespace-nowrap">{labelText}</span>
        {active && value && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDraftStart(null);
              setIsOpen(false);
              onClear();
            }}
            aria-label="Hapus filter tanggal"
            className="w-4 h-4 -mr-1 rounded-full inline-flex items-center justify-center text-[#c28e62] hover:bg-[#c28e62]/20 transition-colors cursor-pointer"
          >
            <X size={11} />
          </button>
        )}
      </div>

      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[999990]"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                setDraftStart(null);
                setHoverIso(null);
              }}
            />
            <div
              ref={panelRef}
              onClick={(e) => e.stopPropagation()}
              style={{
                top: layout.top,
                left: layout.left,
                width: layout.width,
                maxHeight: layout.maxHeight,
              }}
              className={`fixed z-[999992] bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-700 p-3 flex flex-col overflow-hidden animate-in fade-in duration-150 ${
                layout.direction === 'up' ? 'origin-bottom' : 'origin-top'
              }`}
            >
              {/* Status petunjuk seleksi */}
              <div className="mb-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-zinc-800/80 border border-slate-200/70 dark:border-zinc-700/60 text-[11px] text-slate-600 dark:text-zinc-300 flex items-center justify-between gap-2">
                <span className="truncate">
                  {draftStart
                    ? `Awal: ${formatIsoDateShortId(draftStart)} → pilih akhir`
                    : 'Klik 1 tanggal (harian) atau 2 tanggal (rentang)'}
                </span>
                {draftStart && (
                  <button
                    type="button"
                    onClick={() => commitRange(draftStart, draftStart)}
                    className="px-2 py-0.5 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white text-[10px] font-semibold shrink-0 cursor-pointer"
                  >
                    1 Hari Ini
                  </button>
                )}
              </div>

              {/* Header Bulan & Tahun */}
              <div className="flex items-center justify-between gap-1 mb-2 px-0.5">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Bulan sebelumnya"
                  className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:border-[#c28e62] text-slate-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>

                <button
                  type="button"
                  onClick={() => setShowYearGrid((s) => !s)}
                  className="px-3 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-bold text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{MONTHS_ID[viewMonth - 1]} {viewYear}</span>
                  <ChevronDown size={13} className={`text-slate-400 transition-transform ${showYearGrid ? 'rotate-180' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Bulan berikutnya"
                  className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:border-[#c28e62] text-slate-600 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              {showYearGrid ? (
                <div className="space-y-2 py-1">
                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => setViewYear((y) => y - 12)}
                      className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hover:text-[#c28e62] cursor-pointer px-2 py-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800"
                    >
                      &lt; Sebelumnya
                    </button>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-zinc-400">
                      {startYear} – {startYear + 11}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewYear((y) => y + 12)}
                      className="text-[11px] font-semibold text-slate-500 dark:text-zinc-400 hover:text-[#c28e62] cursor-pointer px-2 py-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800"
                    >
                      Berikutnya &gt;
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {yearsGrid.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setViewYear(yr);
                          setShowYearGrid(false);
                        }}
                        className={`py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          yr === viewYear
                            ? 'bg-[#c28e62] text-white font-bold'
                            : 'bg-slate-50 dark:bg-zinc-800/70 text-slate-700 dark:text-zinc-300 hover:bg-[#c28e62]/15 hover:text-[#c28e62]'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-0.5 mb-1">
                    {WEEKDAYS_ID.map((w) => (
                      <div key={w} className="text-center text-[10px] font-bold text-slate-400 dark:text-zinc-500 py-1">
                        {w}
                      </div>
                    ))}
                  </div>

                  <div
                    className="grid grid-cols-7 gap-y-0.5"
                    onMouseLeave={() => setHoverIso(null)}
                  >
                    {calendarCells.map((cell) => {
                      const isEndpoint = Boolean(rangeMin && rangeMax && (cell.iso === rangeMin || cell.iso === rangeMax));
                      const isInRange = Boolean(rangeMin && rangeMax && cell.iso > rangeMin && cell.iso < rangeMax);
                      const isToday = cell.iso === todayIso;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          onMouseEnter={() => draftStart && setHoverIso(cell.iso)}
                          onClick={() => handleDayClick(cell.iso)}
                          className={`h-8 text-xs font-medium flex items-center justify-center transition-colors cursor-pointer relative ${
                            isEndpoint
                              ? 'rounded-full bg-[#c28e62] text-white font-bold z-10'
                              : isInRange
                                ? 'bg-[#c28e62]/15 text-[#c28e62] dark:text-[#d4a379] font-semibold'
                                : cell.isCurrentMonth
                                  ? 'rounded-full text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                                  : 'rounded-full text-slate-300 dark:text-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-800/60'
                          } ${isToday && !isEndpoint ? 'ring-1 ring-[#c28e62]/60 font-bold text-[#c28e62]' : ''}`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick shortcuts */}
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => commitRange(todayIso, todayIso)}
                        className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 hover:bg-[#c28e62]/15 text-slate-600 dark:text-zinc-300 hover:text-[#c28e62] font-semibold transition-colors cursor-pointer"
                      >
                        Hari Ini
                      </button>
                      <button
                        type="button"
                        onClick={() => commitRange(monthStartIso, todayIso)}
                        className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-zinc-800 hover:bg-[#c28e62]/15 text-slate-600 dark:text-zinc-300 hover:text-[#c28e62] font-semibold transition-colors cursor-pointer"
                      >
                        Bulan Ini
                      </button>
                    </div>
                    {active && (
                      <button
                        type="button"
                        onClick={() => {
                          setDraftStart(null);
                          setIsOpen(false);
                          onClear();
                        }}
                        className="text-slate-400 dark:text-zinc-500 hover:text-rose-500 font-semibold transition-colors cursor-pointer px-1.5 py-0.5"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
};
