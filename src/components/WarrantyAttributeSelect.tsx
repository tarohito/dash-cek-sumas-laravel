import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  formatDurationBadge,
  type WarrantyAttributeOption,
  type WarrantyDurationUnit,
} from '../utils/warranty';
import { computeDynamicDropdownLayout, type DynamicDropdownLayout } from '../utils/dropdownLayout';

export interface WarrantyAttributeMeta {
  action: 'add' | 'edit' | 'delete';
  option: WarrantyAttributeOption;
  previousLabel?: string;
}

export interface WarrantyAttributeSelectProps {
  value: string;
  onSelect: (option: WarrantyAttributeOption | null) => void;
  options: WarrantyAttributeOption[];
  onUpdateOptions: (nextOptions: WarrantyAttributeOption[], meta: WarrantyAttributeMeta) => Promise<void> | void;
  placeholder?: string;
  searchPlaceholder?: string;
  allowClear?: boolean;
  disabled?: boolean;
  isSaving?: boolean;
  minDropdownWidth?: number;
}

const UNIT_ITEMS: Array<{ value: WarrantyDurationUnit; label: string }> = [
  { value: 'years', label: 'Tahun' },
  { value: 'months', label: 'Bulan' },
  { value: 'days', label: 'Hari' },
  { value: 'none', label: 'Teks' },
];

const getUnitLabel = (unit: WarrantyDurationUnit): string =>
  UNIT_ITEMS.find((u) => u.value === unit)?.label ?? 'Tahun';

interface UnitSelectorProps {
  value: WarrantyDurationUnit;
  onChange: (unit: WarrantyDurationUnit) => void;
  compact?: boolean;
}

const UnitSelector: React.FC<UnitSelectorProps> = ({ value, onChange, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [unitLayout, setUnitLayout] = useState<DynamicDropdownLayout>({
    top: 0,
    left: 0,
    width: 118,
    maxHeight: 180,
    direction: 'down',
  });
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const calculateUnitLayout = useCallback(() => {
    const next = computeDynamicDropdownLayout(wrapRef.current, menuRef.current, {
      minWidth: 118,
      maxWidth: 132,
      estimatedHeight: 148,
      maxCapHeight: 180,
    });
    if (next) setUnitLayout(next);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    calculateUnitLayout();
  }, [open, calculateUnitLayout]);

  useEffect(() => {
    if (!open) return;
    const handleUpdate = () => calculateUnitLayout();
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('keydown', handleEscape, true);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('keydown', handleEscape, true);
    };
  }, [open, calculateUnitLayout]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
            return;
          }
          calculateUnitLayout();
          setOpen(true);
        }}
        className={`${
          compact ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-xs'
        } rounded-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:border-[#c28e62] text-slate-700 dark:text-zinc-200 font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer`}
      >
        <span>{getUnitLabel(value)}</span>
        <ChevronDown
          size={compact ? 11 : 12}
          className={`text-slate-400 transition-transform ${open ? 'rotate-180 text-[#c28e62]' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[999998]"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
            />
            <div
              ref={menuRef}
              onClick={(e) => e.stopPropagation()}
              style={{
                top: unitLayout.top,
                left: unitLayout.left,
                width: unitLayout.width,
                maxHeight: unitLayout.maxHeight,
              }}
              className={`fixed z-[999999] bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl p-1 space-y-0.5 overflow-y-auto animate-in fade-in zoom-in-95 duration-100 ${
                unitLayout.direction === 'up' ? '-translate-y-full origin-bottom' : 'origin-top'
              }`}
            >
              {UNIT_ITEMS.map((item) => {
                const active = item.value === value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-full text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#c28e62]/15 text-[#b07d53] dark:text-[#d4a379] font-semibold'
                        : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && <Check size={11} strokeWidth={2.75} className="text-[#c28e62]" />}
                  </button>
                );
              })}
            </div>
          </>,
          document.body
        )}
    </div>
  );
};

export const WarrantyAttributeSelect: React.FC<WarrantyAttributeSelectProps> = ({
  value,
  onSelect,
  options,
  onUpdateOptions,
  placeholder = 'Pilih masa garansi...',
  searchPlaceholder = 'Cari...',
  allowClear = true,
  disabled = false,
  isSaving = false,
  minDropdownWidth = 280,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [layout, setLayout] = useState<DynamicDropdownLayout>({
    top: 0,
    left: 0,
    width: 280,
    maxHeight: 320,
    direction: 'down',
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Bottom add state: Tahun | Bulan | Hari | Teks
  const [newInput, setNewInput] = useState('');
  const [newUnit, setNewUnit] = useState<WarrantyDurationUnit>('years');

  // Inline row edit state
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editInput, setEditInput] = useState('');
  const [editUnit, setEditUnit] = useState<WarrantyDurationUnit>('years');

  const [deletingIndex, setDeletingIndex] = useState<number | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const resetTransientStates = () => {
    setSearchQuery('');
    setNewInput('');
    setNewUnit('years');
    setEditingIndex(null);
    setEditInput('');
    setEditUnit('years');
    setDeletingIndex(null);
    setInlineError(null);
  };

  const closeDropdown = () => {
    setIsOpen(false);
    resetTransientStates();
  };

  const calculateLayout = useCallback(() => {
    const next = computeDynamicDropdownLayout(triggerRef.current, panelRef.current, {
      minWidth: minDropdownWidth,
      estimatedHeight: Math.min(Math.max(options.length, 1) * 38 + 112, 340),
      maxCapHeight: 340,
    });
    if (next) setLayout(next);
  }, [minDropdownWidth, options.length]);

  const toggleDropdown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (isOpen) {
      closeDropdown();
      return;
    }
    resetTransientStates();
    calculateLayout();
    setIsOpen(true);
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    calculateLayout();
  }, [isOpen, calculateLayout, searchQuery, editingIndex, deletingIndex, options.length, inlineError]);

  useEffect(() => {
    if (!isOpen) return;
    const handleUpdate = () => calculateLayout();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingIndex !== null) {
          setEditingIndex(null);
          setInlineError(null);
        } else if (deletingIndex !== null) {
          setDeletingIndex(null);
        } else {
          closeDropdown();
        }
      }
    };
    window.addEventListener('resize', handleUpdate);
    window.addEventListener('scroll', handleUpdate, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, calculateLayout, editingIndex, deletingIndex]);

  useEffect(() => {
    if (!isOpen) return;
    const isFinePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isFinePointer) return;
    const timer = setTimeout(() => {
      if (editingIndex !== null) {
        editInputRef.current?.focus();
      } else if (options.length === 0) {
        addInputRef.current?.focus();
      } else {
        searchInputRef.current?.focus();
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [isOpen, editingIndex, options.length]);

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const indexedOptions = options.map((opt, index) => ({ opt, index }));
  const filteredOptions = indexedOptions.filter(({ opt }) =>
    trimmedQuery ? opt.label.toLowerCase().includes(trimmedQuery) : true
  );

  const buildOption = (
    rawVal: string,
    unit: WarrantyDurationUnit
  ): { ok: true; option: WarrantyAttributeOption } | { ok: false; error: string } => {
    if (unit === 'none') {
      const text = rawVal.trim().slice(0, 120);
      if (!text || text === '-') {
        return { ok: false, error: 'Teks garansi tidak boleh kosong.' };
      }
      return {
        ok: true,
        option: {
          label: text,
          durationValue: 0,
          durationUnit: 'none',
        },
      };
    }

    const parsedNum = Number(rawVal);
    if (!Number.isInteger(parsedNum) || parsedNum < 1 || parsedNum > 999) {
      return { ok: false, error: 'Masukkan angka 1 - 999.' };
    }

    return {
      ok: true,
      option: {
        label: formatDurationBadge(parsedNum, unit),
        durationValue: parsedNum,
        durationUnit: unit,
      },
    };
  };

  const handleAddWarranty = async () => {
    const built = buildOption(newInput, newUnit);
    if (!built.ok) {
      setInlineError(built.error);
      return;
    }
    const existing = options.find(
      (opt) => opt.label.trim().toLowerCase() === built.option.label.toLowerCase()
    );
    if (existing) {
      setInlineError(`"${existing.label}" sudah ada.`);
      return;
    }

    setInlineError(null);
    const nextOptions = [built.option, ...options];
    await onUpdateOptions(nextOptions, { action: 'add', option: built.option });
    onSelect(built.option);
    setNewInput('');
    setSearchQuery('');
  };

  const handleSaveEdit = async (targetIndex: number) => {
    const built = buildOption(editInput, editUnit);
    if (!built.ok) {
      setInlineError(built.error);
      return;
    }
    const previousLabel = options[targetIndex].label;
    const duplicate = options.find(
      (opt, idx) =>
        idx !== targetIndex &&
        opt.label.trim().toLowerCase() === built.option.label.toLowerCase()
    );
    if (duplicate) {
      setInlineError(`"${duplicate.label}" sudah ada.`);
      return;
    }

    setInlineError(null);
    const nextOptions = options.map((opt, idx) => (idx === targetIndex ? built.option : opt));
    await onUpdateOptions(nextOptions, {
      action: 'edit',
      option: built.option,
      previousLabel,
    });
    if (value.trim().toLowerCase() === previousLabel.trim().toLowerCase()) {
      onSelect(built.option);
    }
    setEditingIndex(null);
    setEditInput('');
  };

  const handleConfirmDelete = async (targetIndex: number) => {
    const removed = options[targetIndex];
    const nextOptions = options.filter((_, idx) => idx !== targetIndex);
    setDeletingIndex(null);
    setInlineError(null);
    await onUpdateOptions(nextOptions, { action: 'delete', option: removed });
    if (value.trim().toLowerCase() === removed.label.trim().toLowerCase()) {
      onSelect(null);
    }
  };

  const handleUnitChange = (
    nextUnit: WarrantyDurationUnit,
    currentVal: string,
    setVal: (v: string) => void,
    setUnitFn: (u: WarrantyDurationUnit) => void
  ) => {
    setUnitFn(nextUnit);
    setInlineError(null);
    if (nextUnit !== 'none' && !/^\d+$/.test(currentVal.trim())) {
      setVal('');
    }
  };

  return (
    <div className="w-full">
      {/* CLEAN TEXT-ONLY FULL-ROUNDED TRIGGER */}
      <div
        ref={triggerRef}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        onClick={toggleDropdown}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleDropdown(e as unknown as React.MouseEvent);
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
            value ? 'font-medium text-slate-800 dark:text-zinc-100' : 'font-normal text-slate-400 dark:text-zinc-500'
          }`}
        >
          {value || placeholder}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(null);
              }}
              title="Kosongkan masa garansi"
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

      {/* PORTAL MENU */}
      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[999990]"
              onClick={(e) => {
                e.stopPropagation();
                closeDropdown();
              }}
            />

            <div
              ref={panelRef}
              onClick={(e) => e.stopPropagation()}
              className={`fixed z-[999991] bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-700 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150 ${
                layout.direction === 'up' ? '-translate-y-full origin-bottom' : 'origin-top'
              }`}
              style={{
                top: layout.top,
                left: layout.left,
                width: layout.width,
                maxHeight: layout.maxHeight,
              }}
            >
              {/* TOP: SEARCH */}
              <div className="p-2 border-b border-slate-100 dark:border-zinc-800 shrink-0">
                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-500 pointer-events-none"
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setInlineError(null);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full h-8 pl-8 pr-7 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300 cursor-pointer"
                      title="Hapus pencarian"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* MIDDLE: CLEAN OPTIONS LIST */}
              <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
                {filteredOptions.length === 0 ? (
                  <div className="py-5 px-3 text-center text-xs text-slate-400 dark:text-zinc-500">
                    {trimmedQuery ? `Tidak ada "${searchQuery.trim()}"` : 'Belum ada atribut.'}
                  </div>
                ) : (
                  filteredOptions.map(({ opt, index }) => {
                    const isSelected = value.trim().toLowerCase() === opt.label.trim().toLowerCase();
                    const isEditingRow = editingIndex === index;
                    const isDeletingRow = deletingIndex === index;

                    if (isEditingRow) {
                      return (
                        <div
                          key={`${index}-${opt.label}`}
                          className="p-1 rounded-full bg-[#fcf7f3] dark:bg-zinc-800 border border-[#c28e62]/50 flex items-center gap-1"
                        >
                          <input
                            ref={editInputRef}
                            type={editUnit === 'none' ? 'text' : 'number'}
                            min={editUnit === 'none' ? undefined : 1}
                            max={editUnit === 'none' ? undefined : 999}
                            maxLength={editUnit === 'none' ? 120 : undefined}
                            value={editInput}
                            onChange={(e) => {
                              setEditInput(e.target.value);
                              setInlineError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(index);
                              }
                            }}
                            placeholder={editUnit === 'none' ? 'Teks...' : 'Angka'}
                            className="flex-1 min-w-0 h-7 px-3 bg-white dark:bg-zinc-900 border border-[#c28e62]/40 rounded-full text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#c28e62]"
                          />
                          <UnitSelector
                            value={editUnit}
                            onChange={(u) => handleUnitChange(u, editInput, setEditInput, setEditUnit)}
                            compact
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(index)}
                            disabled={isSaving || !editInput.trim()}
                            className="w-7 h-7 rounded-full bg-[#c28e62] hover:bg-[#b07d53] disabled:opacity-50 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            title="Simpan"
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIndex(null);
                              setInlineError(null);
                            }}
                            className="w-7 h-7 rounded-full border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-500 hover:text-slate-700 dark:hover:text-zinc-200 inline-flex items-center justify-center shrink-0 cursor-pointer"
                            title="Batal"
                          >
                            <X size={12} />
                          </button>
                        </div>
                      );
                    }

                    if (isDeletingRow) {
                      return (
                        <div
                          key={`${index}-${opt.label}`}
                          className="pl-3 pr-1.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-2"
                        >
                          <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 truncate">
                            Hapus "{opt.label}"?
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(index)}
                              disabled={isSaving}
                              className="px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-semibold cursor-pointer transition-colors"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingIndex(null)}
                              className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 text-[11px] font-medium cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`${index}-${opt.label}`}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onSelect(opt);
                          closeDropdown();
                        }}
                        className={`group pl-3.5 pr-1.5 py-1.5 rounded-full flex items-center justify-between gap-2 cursor-pointer transition-colors select-none ${
                          isSelected
                            ? 'bg-[#c28e62]/12 dark:bg-[#c28e62]/20 text-[#b07d53] dark:text-[#d4a379] font-semibold'
                            : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100/90 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <span className="text-xs sm:text-[13px] truncate flex-1" title={opt.label}>
                          {opt.label}
                        </span>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {isSelected && (
                            <Check size={13} strokeWidth={2.75} className="text-[#c28e62] mr-0.5 shrink-0" />
                          )}
                          <div
                            className="flex items-center gap-0.5 sm:opacity-55 sm:group-hover:opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingIndex(null);
                                setInlineError(null);
                                setEditingIndex(index);
                                setEditUnit(opt.durationUnit);
                                setEditInput(
                                  opt.durationUnit === 'none'
                                    ? opt.label
                                    : String(opt.durationValue > 0 ? opt.durationValue : 1)
                                );
                              }}
                              title="Edit atribut"
                              className="w-6 h-6 rounded-full text-slate-400 hover:text-[#c28e62] hover:bg-[#c28e62]/10 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIndex(null);
                                setInlineError(null);
                                setDeletingIndex(index);
                              }}
                              title="Hapus atribut"
                              className="w-6 h-6 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* BOTTOM: SINGLE CLEAN ADD ROW (INPUT + DROPDOWN UNIT + BUTTON +) */}
              <div className="p-2 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/50 shrink-0">
                {inlineError && (
                  <p className="mb-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 px-2">
                    {inlineError}
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                  <input
                    ref={addInputRef}
                    type={newUnit === 'none' ? 'text' : 'number'}
                    min={newUnit === 'none' ? undefined : 1}
                    max={newUnit === 'none' ? undefined : 999}
                    maxLength={newUnit === 'none' ? 120 : undefined}
                    value={newInput}
                    onChange={(e) => {
                      setNewInput(e.target.value);
                      setInlineError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddWarranty();
                      }
                    }}
                    placeholder={
                      newUnit === 'none'
                        ? 'Ketik teks garansi...'
                        : `Jumlah ${getUnitLabel(newUnit).toLowerCase()}...`
                    }
                    className="flex-1 min-w-0 h-8 px-3.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                  />

                  <UnitSelector
                    value={newUnit}
                    onChange={(u) => handleUnitChange(u, newInput, setNewInput, setNewUnit)}
                  />

                  <button
                    type="button"
                    aria-label="Tambah masa garansi"
                    title="Tambah masa garansi"
                    onClick={handleAddWarranty}
                    disabled={isSaving || !newInput.trim()}
                    className="w-8 h-8 rounded-full bg-[#c28e62] hover:bg-[#b07d53] disabled:opacity-45 disabled:cursor-not-allowed text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  >
                    <Plus size={15} strokeWidth={2.5} />
                  </button>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
};
