import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { computeDynamicDropdownLayout, type DynamicDropdownLayout } from '../utils/dropdownLayout';

export interface EditableAttributeMeta {
  action: 'add' | 'edit' | 'delete';
  value: string;
  previousValue?: string;
}

export interface EditableAttributeSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  onUpdateOptions: (nextOptions: string[], meta: EditableAttributeMeta) => Promise<void> | void;
  placeholder?: string;
  searchPlaceholder?: string;
  addPlaceholder?: string;
  emptyMessage?: string;
  allowClear?: boolean;
  disabled?: boolean;
  isSaving?: boolean;
  minDropdownWidth?: number;
  maxLength?: number;
  leadingIcon?: React.ReactNode;
}

export const EditableAttributeSelect: React.FC<EditableAttributeSelectProps> = ({
  value,
  onChange,
  options,
  onUpdateOptions,
  placeholder = 'Pilih atribut...',
  searchPlaceholder = 'Cari...',
  addPlaceholder = 'Tambah atribut baru...',
  emptyMessage = 'Belum ada atribut.',
  allowClear = false,
  disabled = false,
  isSaving = false,
  minDropdownWidth = 260,
  maxLength = 200,
  leadingIcon,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [layout, setLayout] = useState<DynamicDropdownLayout>({
    top: 0,
    left: 0,
    width: 260,
    maxHeight: 300,
    direction: 'down',
  });
  const [searchQuery, setSearchQuery] = useState('');

  const [newText, setNewText] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [deletingIndex, setDeletingIndex] = useState<number | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const resetTransientStates = () => {
    setSearchQuery('');
    setNewText('');
    setEditingIndex(null);
    setEditText('');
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
          setEditText('');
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
        editInputRef.current?.select();
      } else if (options.length === 0) {
        addInputRef.current?.focus();
      } else {
        searchInputRef.current?.focus();
      }
    }, 40);
    return () => clearTimeout(timer);
  }, [isOpen, editingIndex, options.length]);

  const trimmedQuery = searchQuery.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();

  const indexedOptions = options.map((label, index) => ({ label, index }));
  const filteredOptions = indexedOptions.filter(({ label }) =>
    normalizedQuery ? label.toLowerCase().includes(normalizedQuery) : true
  );

  const valueExistsInOptions =
    value.trim() !== '' &&
    options.some((opt) => opt.trim().toLowerCase() === value.trim().toLowerCase());

  const handleAddAttribute = async (candidateRaw: string, selectAfterAdd = true) => {
    const clean = candidateRaw.trim().slice(0, maxLength);
    if (!clean || clean === '-') {
      setInlineError('Nama atribut tidak boleh kosong.');
      return;
    }
    const existing = options.find((opt) => opt.trim().toLowerCase() === clean.toLowerCase());
    if (existing) {
      setInlineError(`"${existing}" sudah ada.`);
      return;
    }

    setInlineError(null);
    const nextOptions = [clean, ...options];
    await onUpdateOptions(nextOptions, { action: 'add', value: clean });
    if (selectAfterAdd) {
      onChange(clean);
    }
    setNewText('');
    setSearchQuery('');
  };

  const handleSaveEdit = async (targetIndex: number) => {
    const clean = editText.trim().slice(0, maxLength);
    if (!clean || clean === '-') {
      setInlineError('Nama atribut tidak boleh kosong.');
      return;
    }
    const previousValue = options[targetIndex];
    const duplicate = options.find(
      (opt, idx) => idx !== targetIndex && opt.trim().toLowerCase() === clean.toLowerCase()
    );
    if (duplicate) {
      setInlineError(`"${duplicate}" sudah ada.`);
      return;
    }

    setInlineError(null);
    const nextOptions = options.map((opt, idx) => (idx === targetIndex ? clean : opt));
    await onUpdateOptions(nextOptions, { action: 'edit', value: clean, previousValue });
    if (value.trim().toLowerCase() === previousValue.trim().toLowerCase()) {
      onChange(clean);
    }
    setEditingIndex(null);
    setEditText('');
  };

  const handleConfirmDelete = async (targetIndex: number) => {
    const removed = options[targetIndex];
    const nextOptions = options.filter((_, idx) => idx !== targetIndex);
    setDeletingIndex(null);
    setInlineError(null);
    await onUpdateOptions(nextOptions, { action: 'delete', value: removed });
    if (value.trim().toLowerCase() === removed.trim().toLowerCase()) {
      onChange('');
    }
  };

  return (
    <div className="w-full">
      {/* TRIGGER */}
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
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {leadingIcon && (
            <span
              className={`shrink-0 transition-colors ${
                value ? 'text-[#c28e62]' : 'text-slate-400 dark:text-zinc-500'
              }`}
            >
              {leadingIcon}
            </span>
          )}
          <span
            className={`truncate ${
              value ? 'font-medium text-slate-800 dark:text-zinc-100' : 'font-normal text-slate-400 dark:text-zinc-500'
            }`}
          >
            {value || placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {allowClear && value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              title="Kosongkan pilihan"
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
              {/* TOP: SEARCH BAR */}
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

              {/* LEGACY VALUE SAVE HINT */}
              {value.trim() !== '' && !valueExistsInOptions && (
                <div className="px-3 py-1.5 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-800/50 flex items-center justify-between gap-2 text-[11px] shrink-0">
                  <span className="text-amber-800 dark:text-amber-300 truncate">{value}</span>
                  <button
                    type="button"
                    onClick={() => handleAddAttribute(value, true)}
                    className="w-6 h-6 rounded-full bg-[#c28e62] hover:bg-[#b07d53] text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    title="Simpan ke daftar"
                  >
                    <Plus size={12} strokeWidth={2.5} />
                  </button>
                </div>
              )}

              {/* MIDDLE: OPTIONS LIST */}
              <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5">
                {filteredOptions.length === 0 ? (
                  <div className="py-5 px-3 text-center text-xs text-slate-400 dark:text-zinc-500">
                    {trimmedQuery ? `Tidak ada "${trimmedQuery}"` : emptyMessage}
                  </div>
                ) : (
                  filteredOptions.map(({ label, index }) => {
                    const isSelected = value.trim().toLowerCase() === label.trim().toLowerCase();
                    const isEditingRow = editingIndex === index;
                    const isDeletingRow = deletingIndex === index;

                    if (isEditingRow) {
                      return (
                        <div
                          key={`${index}-${label}`}
                          className="p-1 rounded-full bg-[#fcf7f3] dark:bg-zinc-800 border border-[#c28e62]/50 flex items-center gap-1"
                        >
                          <input
                            ref={editInputRef}
                            type="text"
                            maxLength={maxLength}
                            value={editText}
                            onChange={(e) => {
                              setEditText(e.target.value);
                              setInlineError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleSaveEdit(index);
                              }
                            }}
                            className="flex-1 min-w-0 h-7 px-3 bg-white dark:bg-zinc-900 border border-[#c28e62]/40 rounded-full text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:border-[#c28e62]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(index)}
                            disabled={isSaving || !editText.trim()}
                            className="w-7 h-7 rounded-full bg-[#c28e62] hover:bg-[#b07d53] disabled:opacity-50 text-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                            title="Simpan"
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIndex(null);
                              setEditText('');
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
                          key={`${index}-${label}`}
                          className="pl-3 pr-1.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between gap-2"
                        >
                          <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 truncate">
                            Hapus "{label}"?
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
                        key={`${index}-${label}`}
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onChange(label);
                          closeDropdown();
                        }}
                        className={`group pl-3.5 pr-1.5 py-1.5 rounded-full flex items-center justify-between gap-2 cursor-pointer transition-colors select-none ${
                          isSelected
                            ? 'bg-[#c28e62]/12 dark:bg-[#c28e62]/20 text-[#b07d53] dark:text-[#d4a379] font-semibold'
                            : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-100/90 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="text-xs sm:text-[13px] truncate" title={label}>
                            {label}
                          </span>
                        </div>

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
                                setEditText(label);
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

              {/* BOTTOM: ADD ATTRIBUTE BAR */}
              <div className="p-2 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-800/50 shrink-0">
                {inlineError && (
                  <p className="mb-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 px-2">
                    {inlineError}
                  </p>
                )}
                <div className="flex items-center gap-1.5">
                  <input
                    ref={addInputRef}
                    type="text"
                    maxLength={maxLength}
                    value={newText}
                    onChange={(e) => {
                      setNewText(e.target.value);
                      setInlineError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddAttribute(newText, true);
                      }
                    }}
                    placeholder={addPlaceholder}
                    className="flex-1 min-w-0 h-8 px-3.5 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-full text-xs text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-[#c28e62]"
                  />
                  <button
                    type="button"
                    aria-label="Tambah atribut"
                    title="Tambah atribut"
                    onClick={() => handleAddAttribute(newText, true)}
                    disabled={isSaving || !newText.trim()}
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
