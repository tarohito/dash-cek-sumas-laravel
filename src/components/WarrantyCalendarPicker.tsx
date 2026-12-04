import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  daysInMonth,
  formatIsoDateShortId,
  getTodayWibIso,
  parseIsoDate,
  toIsoDate,
} from '../utils/warranty';
import { computeDynamicDropdownLayout, type DynamicDropdownLayout } from '../utils/dropdownLayout';

export interface WarrantyCalendarPickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const WEEKDAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const WarrantyCalendarPicker: React.FC<WarrantyCalendarPickerProps> = ({
  value,
  onChange,
  placeholder = 'Pilih tanggal mulai...',
  allowClear = true,
  disabled = false,
}) => {
  const todayIso = getTodayWibIso();
  const initialRef = parseIsoDate(value) || parseIsoDate(todayIso) || { year: 2026, month: 12, day: 3 };

  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialRef.year);
  const [viewMonth, setViewMonth] = useState(initialRef.month);
  const [showYearGrid, setShowYearGrid] = useState(false);
  const [layout, setLayout] = useState<DynamicDropdownLayout>({
    top: 0,
    left: 0,
    width: 288,
    maxHeight: 360,
    direction: 'down',
  });

  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const calculateLayout = useCallback(() => {
    const next = computeDynamicDropdownLayout(triggerRef.current, panelRef.current, {
      minWidth: 288,
      maxWidth: 312,
      estimatedHeight: 344,
      maxCapHeight: 380,
    });
    if (next) setLayout(next);
  }, []);

  const toggleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (isOpen) {
      setIsOpen(false);
      setShowYearGrid(false);
      return;
    }
    const target = parseIsoDate(value) || parseIsoDate(getTodayWibIso());
    if (target) {
      setViewYear(target.year);
      setViewMonth(target.month);
    }
    setShowYearGrid(false);
    calculateLayout();
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    calculateLayout();
  }, [isOpen, showYearGrid, viewYear, viewMonth, calculateLayout]);

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => calculateLayout();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showYearGrid) setShowYearGrid(false);
        else setIsOpen(false);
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

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => Math.max(1970, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => Math.min(2100, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const totalDays = daysInMonth(viewYear, viewMonth);
  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
  const prevMonthYear = viewMonth === 1 ? viewYear - 1 : viewYear;
  const prevMonthNum = viewMonth === 1 ? 12 : viewMonth - 1;
  const prevMonthDays = daysInMonth(prevMonthYear, prevMonthNum);

  const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
  for (let i = firstWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    cells.push({ iso: toIsoDate(prevMonthYear, prevMonthNum, d), day: d, inMonth: false });
  }
  for (let d = 1; d <= totalDays; d++) {
    cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d, inMonth: true });
  }
  const trailingCount = (7 - (cells.length % 7)) % 7;
  const nextMonthYear = viewMonth === 12 ? viewYear + 1 : viewYear;
  const nextMonthNum = viewMonth === 12 ? 1 : viewMonth + 1;
  for (let d = 1; d <= trailingCount; d++) {
    cells.push({ iso: toIsoDate(nextMonthYear, nextMonthNum, d), day: d, inMonth: false });
  }

  const baseYearBlock = Math.floor(viewYear / 12) * 12;
  const yearChoices = Array.from({ length: 12 }, (_, idx) => baseYearBlock + idx);

  const formattedDisplay = value ? formatIsoDateShortId(value) : '';

  return (
    <div className="w-full">
      {/* TRIGGER */}
      <div
        ref={triggerRef}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={isOpen}
        onClick={toggleOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleOpen(e as unknown as React.MouseEvent);
          }
        }}
        className={`w-full min-h-[42px] rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm flex items-center justify-between gap-2 select-none transition-all border ${
          disabled
            ? 'bg-slate-100 dark:bg-zinc-800/60 border-slate-200 dark:border-zinc-700 text-slate-400 cursor-not-allowed'
            : isOpen
            ? 'bg-white dark:bg-zinc-800 border-[#c28e62] ring-2 ring-[#c28e62]/20 text-slate-800 dark:text-zinc-100 cursor-pointer'
            : 'bg-white dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 hover:border-[#c28e62] dark:hover:border-[#c28e62] cursor-pointer'
        }`}
      >
        <span
          className={`truncate flex-1 ${
            formattedDisplay && formattedDisplay !== '-'
              ? 'font-medium text-slate-800 dark:text-zinc-100'
              : 'font-normal text-slate-400 dark:text-zinc-500'
          }`}
        >
          {formattedDisplay && formattedDisplay !== '-' ? formattedDisplay : placeholder}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              title="Kosongkan tanggal"
              className="w-5 h-5 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
          <ChevronDown
            size={15}
            className={`text-slate-400 dark:text-zinc-400 transition-transform duration-200 ${
              isOpen ? 'rotate-180 text-[#c28e62]' : ''
            }`}
          />
        </div>
      </div>

      {/* PORTAL CALENDAR */}
      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[999990]"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                setShowYearGrid(false);
              }}
            />
            <div
              ref={panelRef}
              onClick={(e) => e.stopPropagation()}
              className={`fixed z-[999991] bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-700 overflow-hidden flex flex-col p-3 animate-in fade-in zoom-in-95 duration-150 ${
                layout.direction === 'up' ? '-translate-y-full origin-bottom' : 'origin-top'
              }`}
              style={{
                top: layout.top,
                left: layout.left,
                width: layout.width,
                maxHeight: layout.maxHeight,
              }}
            >
              {/* HEADER MONTH / YEAR */}
              <div className="flex items-center justify-between gap-1 mb-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    showYearGrid ? setViewYear((y) => Math.max(1970, y - 12)) : prevMonth()
                  }
                  className="w-8 h-8 rounded-full border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] text-slate-600 dark:text-zinc-300 hover:text-[#c28e62] inline-flex items-center justify-center transition-colors cursor-pointer"
                  title="Sebelumnya"
                >
                  <ChevronLeft size={15} />
                </button>

                <button
                  type="button"
                  onClick={() => setShowYearGrid((v) => !v)}
                  className="px-3 py-1 rounded-full hover:bg-[#c28e62]/10 text-xs sm:text-sm font-bold text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>{showYearGrid ? `${yearChoices[0]} – ${yearChoices[11]}` : `${MONTHS_ID[viewMonth - 1]} ${viewYear}`}</span>
                  <ChevronDown size={13} className={`text-[#c28e62] transition-transform ${showYearGrid ? 'rotate-180' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    showYearGrid ? setViewYear((y) => Math.min(2100, y + 12)) : nextMonth()
                  }
                  className="w-8 h-8 rounded-full border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] text-slate-600 dark:text-zinc-300 hover:text-[#c28e62] inline-flex items-center justify-center transition-colors cursor-pointer"
                  title="Berikutnya"
                >
                  <ChevronRight size={15} />
                </button>
              </div>

              {showYearGrid ? (
                <div className="grid grid-cols-3 gap-1.5 py-1 overflow-y-auto">
                  {yearChoices.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setViewYear(yr);
                        setShowYearGrid(false);
                      }}
                      className={`py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        yr === viewYear
                          ? 'bg-[#c28e62] text-white'
                          : 'bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 hover:bg-[#c28e62]/12 hover:text-[#b07d53]'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex-1 min-h-0 overflow-y-auto">
                  {/* WEEKDAY HEADERS */}
                  <div className="grid grid-cols-7 gap-1 mb-1">
                    {WEEKDAYS_ID.map((wd) => (
                      <div
                        key={wd}
                        className="text-center text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-zinc-500 py-1"
                      >
                        {wd}
                      </div>
                    ))}
                  </div>

                  {/* DAY GRID */}
                  <div className="grid grid-cols-7 gap-1">
                    {cells.map((cell) => {
                      const isSelected = value === cell.iso;
                      const isToday = todayIso === cell.iso;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          onClick={() => {
                            onChange(cell.iso);
                            setIsOpen(false);
                            setShowYearGrid(false);
                          }}
                          className={`h-8 w-full rounded-full text-xs font-medium inline-flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
                            isSelected
                              ? 'bg-[#c28e62] text-white font-bold'
                              : isToday
                              ? 'border border-[#c28e62] text-[#c28e62] font-bold hover:bg-[#c28e62]/10'
                              : cell.inMonth
                              ? 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
                              : 'text-slate-300 dark:text-zinc-600 hover:bg-slate-50 dark:hover:bg-zinc-800/60'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* QUICK FOOTER ACTIONS */}
              <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onChange(todayIso);
                    const p = parseIsoDate(todayIso);
                    if (p) {
                      setViewYear(p.year);
                      setViewMonth(p.month);
                    }
                    setIsOpen(false);
                    setShowYearGrid(false);
                  }}
                  className="px-3 py-1 rounded-full bg-[#c28e62]/10 hover:bg-[#c28e62]/20 text-[#b07d53] dark:text-[#d4a379] text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  Hari Ini (WIB)
                </button>
                {allowClear && value && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('');
                      setIsOpen(false);
                      setShowYearGrid(false);
                    }}
                    className="px-3 py-1 rounded-full border border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-rose-600 text-[11px] font-medium cursor-pointer transition-colors"
                  >
                    Kosongkan
                  </button>
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
};
