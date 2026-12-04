import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Plus,
  X,
} from 'lucide-react';
import {
  AppModal,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  MODAL_TEXTAREA_CLASS,
  ModalButton,
  ModalSummaryBanner,
} from './AppModal';
import { EditableAttributeSelect, type EditableAttributeMeta } from './EditableAttributeSelect';
import { WarrantyAttributeSelect, type WarrantyAttributeMeta } from './WarrantyAttributeSelect';
import { WarrantyCalendarPicker } from './WarrantyCalendarPicker';
import {
  calculateWarrantyEndDate,
  evaluateWarrantyStatus,
  formatIsoDateShortId,
  getTodayWibIso,
  type WarrantyAttributeOption,
  type WarrantyDurationUnit,
} from '../utils/warranty';
import type { TagActionItem } from './TagActionModal';

export interface ReassignExistingProject {
  name: string;
  count: number;
  specs?: string;
  codeType?: string;
  prodCode?: string;
  note?: string;
  warranty?: string;
  warrantyStartDate?: string | null;
  warrantyEndDate?: string | null;
  warrantyDurationValue?: number | null;
  warrantyDurationUnit?: WarrantyDurationUnit | string | null;
}

export interface ReassignProjectSubmitPayload {
  targetProject: string;
  isNewProject: boolean;
  specs?: string;
  codeType?: string;
  warranty?: string;
  warrantyStartDate?: string | null;
  warrantyDurationValue?: number | null;
  warrantyDurationUnit?: WarrantyDurationUnit | null;
  prodCode?: string;
  note?: string;
  reason?: string;
}

export interface ReassignProjectModalProps {
  isOpen: boolean;
  batchId: string;
  tags: TagActionItem[];
  existingProjects: ReassignExistingProject[];
  scannedCount?: number;
  materialSpecOptions: string[];
  warrantyOptions: WarrantyAttributeOption[];
  isSavingProjectAttributes?: boolean;
  onUpdateMaterialSpecOptions: (next: string[], meta: EditableAttributeMeta) => Promise<void> | void;
  onUpdateWarrantyOptions: (next: WarrantyAttributeOption[], meta: WarrantyAttributeMeta) => Promise<void> | void;
  isSubmitting: boolean;
  errorText?: string | null;
  onClose: () => void;
  onConfirm: (payload: ReassignProjectSubmitPayload) => void;
}

export const ReassignProjectModal: React.FC<ReassignProjectModalProps> = ({
  isOpen,
  batchId,
  tags,
  existingProjects,
  scannedCount = 0,
  materialSpecOptions,
  warrantyOptions,
  isSavingProjectAttributes = false,
  onUpdateMaterialSpecOptions,
  onUpdateWarrantyOptions,
  isSubmitting,
  errorText,
  onClose,
  onConfirm,
}) => {
  const [targetProject, setTargetProject] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [specs, setSpecs] = useState('');
  const [codeType, setCodeType] = useState('');
  const [prodCode, setProdCode] = useState('');
  const [warranty, setWarranty] = useState('');
  const [warrantyStartDate, setWarrantyStartDate] = useState('');
  const [warrantyDurationValue, setWarrantyDurationValue] = useState<number>(0);
  const [warrantyDurationUnit, setWarrantyDurationUnit] = useState<WarrantyDurationUnit>('none');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');

  const comboRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Determine source projects of selected tags
  const sourceProjectNames = useMemo(() => {
    const names = new Set<string>();
    tags.forEach((t) => {
      const p = (t.project || '').trim();
      if (p) names.add(p);
    });
    return Array.from(names);
  }, [tags]);

  // Reset form and prefill defaults from single source project whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setTargetProject('');
    setIsDropdownOpen(false);
    setReason('');

    const singleSourceName = sourceProjectNames.length === 1 ? sourceProjectNames[0] : null;
    const sourceProj = singleSourceName
      ? existingProjects.find((p) => p.name.trim().toLowerCase() === singleSourceName.toLowerCase())
      : null;

    if (sourceProj) {
      const wLabel = sourceProj.warranty && sourceProj.warranty !== '-' ? sourceProj.warranty : '';
      const matchedOpt = warrantyOptions.find(
        (opt) => opt.label.trim().toLowerCase() === wLabel.trim().toLowerCase()
      );
      const rawUnit = sourceProj.warrantyDurationUnit || matchedOpt?.durationUnit || 'none';
      const normUnit: WarrantyDurationUnit =
        rawUnit === 'days' || rawUnit === 'months' || rawUnit === 'years' ? rawUnit : 'none';
      const normVal =
        typeof sourceProj.warrantyDurationValue === 'number' && sourceProj.warrantyDurationValue > 0
          ? sourceProj.warrantyDurationValue
          : matchedOpt?.durationValue || 0;

      setSpecs(sourceProj.specs && sourceProj.specs !== '-' ? sourceProj.specs : '');
      setCodeType(sourceProj.codeType && sourceProj.codeType !== '-' ? sourceProj.codeType : '');
      setProdCode(sourceProj.prodCode && sourceProj.prodCode !== '-' ? sourceProj.prodCode : '');
      setWarranty(wLabel);
      setWarrantyStartDate(sourceProj.warrantyStartDate || '');
      setWarrantyDurationValue(normUnit !== 'none' ? normVal : 0);
      setWarrantyDurationUnit(normVal > 0 ? normUnit : 'none');
      setNote(sourceProj.note && sourceProj.note !== '-' ? sourceProj.note : '');
    } else {
      setSpecs('');
      setCodeType('');
      setProdCode('');
      setWarranty('');
      setWarrantyStartDate('');
      setWarrantyDurationValue(0);
      setWarrantyDurationUnit('none');
      setNote('');
    }
  }, [isOpen, sourceProjectNames, existingProjects, warrantyOptions]);

  // Close combobox dropdown on outside click
  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isDropdownOpen]);

  const trimmedTarget = targetProject.trim();

  const matchedExistingProject = useMemo(() => {
    if (!trimmedTarget) return null;
    const lower = trimmedTarget.toLowerCase();
    return existingProjects.find((p) => p.name.trim().toLowerCase() === lower) || null;
  }, [trimmedTarget, existingProjects]);

  const isExistingTarget = matchedExistingProject !== null;
  const resolvedTargetName = matchedExistingProject ? matchedExistingProject.name : trimmedTarget;

  // How many selected tags would actually move (exclude tags already in resolvedTargetName)
  const { movingTags, skippedCount } = useMemo(() => {
    if (!resolvedTargetName) {
      return { movingTags: tags, skippedCount: 0 };
    }
    const lowerTarget = resolvedTargetName.toLowerCase();
    const moving = tags.filter((t) => (t.project || '').trim().toLowerCase() !== lowerTarget);
    return { movingTags: moving, skippedCount: tags.length - moving.length };
  }, [tags, resolvedTargetName]);

  const isAllAlreadyInTarget = Boolean(resolvedTargetName && movingTags.length === 0);

  // Filtered dropdown projects
  const filteredDropdownProjects = useMemo(() => {
    const q = trimmedTarget.toLowerCase();
    if (!q) return existingProjects;
    return existingProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.specs || '').toLowerCase().includes(q) ||
        (p.codeType || '').toLowerCase().includes(q)
    );
  }, [existingProjects, trimmedTarget]);

  // Before -> After impact summary
  const impactRows = useMemo(() => {
    if (!resolvedTargetName || movingTags.length === 0) return [];

    const removedBySource = new Map<string, number>();
    movingTags.forEach((t) => {
      const p = (t.project || '').trim();
      if (p) removedBySource.set(p, (removedBySource.get(p) || 0) + 1);
    });

    const rows: Array<{
      name: string;
      currentCount: number;
      nextCount: number;
      role: 'source' | 'target_existing' | 'target_new';
    }> = [];

    removedBySource.forEach((removed, name) => {
      const cur =
        existingProjects.find((p) => p.name.trim().toLowerCase() === name.toLowerCase())?.count ?? removed;
      rows.push({
        name,
        currentCount: cur,
        nextCount: Math.max(0, cur - removed),
        role: 'source',
      });
    });

    if (matchedExistingProject) {
      rows.push({
        name: matchedExistingProject.name,
        currentCount: matchedExistingProject.count,
        nextCount: matchedExistingProject.count + movingTags.length,
        role: 'target_existing',
      });
    } else {
      rows.push({
        name: resolvedTargetName,
        currentCount: 0,
        nextCount: movingTags.length,
        role: 'target_new',
      });
    }

    return rows;
  }, [resolvedTargetName, movingTags, existingProjects, matchedExistingProject]);

  if (!isOpen || tags.length === 0) return null;

  const count = tags.length;
  const previewLimit = 8;
  const previewPins = tags.slice(0, previewLimit);
  const extraCount = Math.max(0, count - previewPins.length);

  const needsNewProjectSpecs = Boolean(trimmedTarget && !isExistingTarget && !specs.trim());

  const validationHint = !trimmedTarget
    ? { ok: false, text: 'Pilih proyek yang ada atau ketik nama proyek baru' }
    : isAllAlreadyInTarget
      ? { ok: false, text: 'Seluruh PIN terpilih sudah berada di proyek ini' }
      : needsNewProjectSpecs
        ? { ok: false, text: 'Mohon isi Spesifikasi untuk proyek baru' }
        : isExistingTarget
          ? { ok: true, text: `${movingTags.length} PIN siap dipindahkan ke "${resolvedTargetName}"` }
          : { ok: true, text: `${movingTags.length} PIN siap dipindahkan ke proyek baru` };

  const isSubmitDisabled =
    !trimmedTarget || isAllAlreadyInTarget || needsNewProjectSpecs || isSubmitting;

  const computedWarrantyEnd =
    warrantyStartDate && warrantyDurationValue > 0 && warrantyDurationUnit !== 'none'
      ? calculateWarrantyEndDate(warrantyStartDate, warrantyDurationValue, warrantyDurationUnit)
      : null;

  const handleSubmit = () => {
    if (isSubmitDisabled) return;
    if (isExistingTarget) {
      onConfirm({
        targetProject: resolvedTargetName,
        isNewProject: false,
        reason: reason.trim() || undefined,
      });
      return;
    }

    onConfirm({
      targetProject: resolvedTargetName,
      isNewProject: true,
      specs: specs.trim(),
      codeType: codeType.trim(),
      warranty: warranty.trim(),
      warrantyStartDate: warrantyStartDate || null,
      warrantyDurationValue:
        warrantyDurationUnit !== 'none' && warrantyDurationValue > 0 ? warrantyDurationValue : null,
      warrantyDurationUnit:
        warrantyDurationUnit !== 'none' && warrantyDurationValue > 0 ? warrantyDurationUnit : null,
      prodCode: prodCode.trim(),
      note: note.trim(),
      reason: reason.trim() || undefined,
    });
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      closeDisabled={isSubmitting}
      zIndexClass="z-[10060]"
      maxWidthClass="max-w-2xl"
      title={`Pindah Proyek (${count} PIN)`}
      icon={<ArrowRightLeft size={18} />}
      footerClassName="px-5 sm:px-6 py-3.5 bg-slate-50/90 dark:bg-zinc-800/80 border-t border-slate-100 dark:border-zinc-800 flex flex-col sm:flex-row items-center justify-between gap-2.5 flex-shrink-0"
      footer={
        <>
          <div className="text-[11px] flex items-center gap-1.5 self-start sm:self-auto">
            {validationHint.ok ? (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                <CheckCircle2 size={12} className="shrink-0" />
                <span>{validationHint.text}</span>
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 font-medium inline-flex items-center gap-1">
                <AlertCircle size={12} className="shrink-0" />
                <span>{validationHint.text}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <ModalButton variant="secondary" disabled={isSubmitting} onClick={onClose}>
              Batal
            </ModalButton>
            <ModalButton
              variant="primary"
              isLoading={isSubmitting}
              disabled={isSubmitDisabled}
              onClick={handleSubmit}
            >
              <span>{isSubmitting ? 'Memindahkan...' : 'Pindahkan PIN'}</span>
            </ModalButton>
          </div>
        </>
      }
    >
      <ModalSummaryBanner
        label="Batch ID Sumber"
        title={batchId || '-'}
        metaText={
          sourceProjectNames.length === 1
            ? `Asal: ${sourceProjectNames[0]}`
            : sourceProjectNames.length > 1
              ? `Asal: ${sourceProjectNames.length} Proyek`
              : undefined
        }
        badgeText={`${count} PIN Terpilih`}
      />

      {scannedCount > 0 && (
        <div className="rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs leading-relaxed text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          <div>
            <strong className="font-semibold">
              {scannedCount} dari {count} PIN terpilih sudah pernah dipindai.
            </strong>{' '}
            Memindahkan proyek akan memperbarui info proyek dan garansi saat QR dipindai kembali.
          </div>
        </div>
      )}

      {/* SMART COMBOBOX: PILIH PROYEK YANG ADA ATAU KETIK PROYEK BARU */}
      <div ref={comboRef} className="relative">
        <label className={MODAL_LABEL_CLASS}>
          Proyek Tujuan <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            maxLength={200}
            value={targetProject}
            disabled={isSubmitting}
            onFocus={() => setIsDropdownOpen(true)}
            onChange={(e) => {
              setTargetProject(e.target.value);
              setIsDropdownOpen(true);
            }}
            placeholder="Pilih proyek yang ada atau ketik nama proyek baru..."
            className={`${MODAL_INPUT_CLASS} pr-16`}
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
            {targetProject && !isSubmitting && (
              <button
                type="button"
                onClick={() => {
                  setTargetProject('');
                  setIsDropdownOpen(true);
                  inputRef.current?.focus();
                }}
                aria-label="Hapus pilihan proyek tujuan"
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
              >
                <X size={13} />
              </button>
            )}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsDropdownOpen((prev) => !prev)}
              aria-label="Tampilkan daftar proyek"
              className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
            >
              <ChevronDown
                size={15}
                className={`transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* DROPDOWN DAFTAR PROYEK YANG ADA + OPSI BUAT BARU */}
        {isDropdownOpen && !isSubmitting && (
          <div className="absolute left-0 right-0 mt-1.5 z-30 rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden">
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800/80">
              {filteredDropdownProjects.length > 0 && (
                <div className="px-3.5 py-2 bg-slate-50/90 dark:bg-zinc-800/60 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Proyek Terdaftar di Batch Ini ({filteredDropdownProjects.length})
                </div>
              )}
              {filteredDropdownProjects.map((proj) => {
                const isSelected =
                  trimmedTarget.toLowerCase() === proj.name.trim().toLowerCase();
                const isOnlySource =
                  sourceProjectNames.length === 1 &&
                  sourceProjectNames[0].toLowerCase() === proj.name.trim().toLowerCase();
                return (
                  <button
                    key={proj.name}
                    type="button"
                    onClick={() => {
                      setTargetProject(proj.name);
                      setIsDropdownOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#c28e62]/10 dark:bg-[#c28e62]/15'
                        : 'hover:bg-slate-50 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-800 dark:text-zinc-100 truncate">
                          {proj.name}
                        </span>
                        {isOnlySource && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 shrink-0">
                            Proyek saat ini
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                        {[
                          proj.specs && proj.specs !== '-' ? proj.specs : null,
                          proj.warranty && proj.warranty !== '-' ? proj.warranty : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Tanpa rincian spesifikasi'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full bg-[#c28e62]/10 text-[#c28e62] text-[11px] font-bold tabular-nums">
                        {proj.count} Tag
                      </span>
                      {isSelected && <Check size={14} className="text-[#c28e62]" />}
                    </div>
                  </button>
                );
              })}

              {trimmedTarget && !isExistingTarget && (
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(false)}
                  className="w-full px-3.5 py-2.5 text-left bg-[#c28e62]/5 hover:bg-[#c28e62]/10 dark:bg-[#c28e62]/10 dark:hover:bg-[#c28e62]/15 transition-colors flex items-center gap-2.5"
                >
                  <span className="w-6 h-6 rounded-full bg-[#c28e62] text-white flex items-center justify-center shrink-0">
                    <Plus size={13} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#9a6b42] dark:text-[#e2b48b] truncate">
                      Buat proyek baru &ldquo;{trimmedTarget}&rdquo;
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                      Atur spesifikasi &amp; garansi untuk {count} PIN terpilih di bawah
                    </div>
                  </div>
                </button>
              )}

              {filteredDropdownProjects.length === 0 && !trimmedTarget && (
                <div className="px-4 py-3 text-xs text-slate-400 dark:text-zinc-500 text-center">
                  Ketik nama proyek baru untuk memindahkan PIN terpilih.
                </div>
              )}
            </div>
          </div>
        )}

        {/* STATUS BADGE MODE OTOMATIS */}
        {trimmedTarget && (
          <div className="mt-2">
            {isAllAlreadyInTarget ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                <AlertCircle size={12} className="shrink-0" />
                <span>Seluruh PIN terpilih sudah berada di proyek &ldquo;{resolvedTargetName}&rdquo;.</span>
              </div>
            ) : isExistingTarget ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/30 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 size={12} className="shrink-0" />
                <span>
                  Proyek sudah ada · spesifikasi &amp; garansi otomatis mengikuti proyek ini
                  {skippedCount > 0 ? ` (${skippedCount} PIN sudah di proyek ini akan dilewati)` : ''}
                </span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#c28e62]/30 bg-[#c28e62]/10 text-[11px] font-semibold text-[#9a6b42] dark:text-[#e2b48b]">
                <Building2 size={12} className="shrink-0" />
                <span>Proyek baru akan dibuat untuk {count} PIN terpilih</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODE A: PREVIEW READ-ONLY METADATA PROYEK TUJUAN YANG SUDAH ADA */}
      {matchedExistingProject && !isAllAlreadyInTarget && (
        <div className="rounded-xl border border-slate-200/90 dark:border-zinc-700/80 bg-slate-50/70 dark:bg-zinc-900/60 p-3.5 space-y-2.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Atribut Proyek Tujuan (Diterapkan Otomatis)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
            <div className="min-w-0">
              <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                Material
              </span>
              <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                {matchedExistingProject.specs || '-'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                Kode / Type
              </span>
              <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                {matchedExistingProject.codeType || '-'}
              </span>
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                Garansi
              </span>
              <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                {matchedExistingProject.warranty || '-'}
              </span>
              {matchedExistingProject.warrantyStartDate && matchedExistingProject.warrantyEndDate && (
                <span className="block text-[10px] text-slate-400 dark:text-zinc-500 tabular-nums mt-0.5">
                  {formatIsoDateShortId(matchedExistingProject.warrantyStartDate)} –{' '}
                  {formatIsoDateShortId(matchedExistingProject.warrantyEndDate)}
                </span>
              )}
            </div>
          </div>
          {((matchedExistingProject.prodCode && matchedExistingProject.prodCode !== '-') ||
            (matchedExistingProject.note && matchedExistingProject.note !== '-')) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-2 pt-2 border-t border-slate-200/70 dark:border-zinc-800 text-xs">
              {matchedExistingProject.prodCode && matchedExistingProject.prodCode !== '-' && (
                <div className="min-w-0">
                  <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    Kode Produksi
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-zinc-200 break-words">
                    {matchedExistingProject.prodCode}
                  </span>
                </div>
              )}
              {matchedExistingProject.note && matchedExistingProject.note !== '-' && (
                <div
                  className={`min-w-0 ${
                    matchedExistingProject.prodCode && matchedExistingProject.prodCode !== '-'
                      ? 'sm:col-span-2'
                      : 'sm:col-span-3'
                  }`}
                >
                  <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400 dark:text-zinc-500">
                    Catatan
                  </span>
                  <span className="font-medium text-slate-600 dark:text-zinc-300 break-words">
                    {matchedExistingProject.note}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* MODE B: FORM ATRIBUT UNTUK PROYEK BARU */}
      {trimmedTarget && !isExistingTarget && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-zinc-700/80 bg-slate-50/50 dark:bg-zinc-900/40 p-3.5 sm:p-4 space-y-3.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Detail Proyek Baru
          </div>

          <div>
            <label className={MODAL_LABEL_CLASS}>
              Spesifikasi <span className="text-rose-500">*</span>
            </label>
            <EditableAttributeSelect
              value={specs}
              onChange={setSpecs}
              options={materialSpecOptions}
              onUpdateOptions={onUpdateMaterialSpecOptions}
              placeholder="Pilih spesifikasi..."
              searchPlaceholder="Cari spesifikasi..."
              addPlaceholder="Tambah spesifikasi baru..."
              allowClear
              disabled={isSubmitting}
              isSaving={isSavingProjectAttributes}
              maxLength={300}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={MODAL_LABEL_CLASS}>Kode Produksi</label>
              <input
                type="text"
                value={prodCode}
                disabled={isSubmitting}
                onChange={(e) => setProdCode(e.target.value)}
                placeholder="Contoh: PRD-2026-10-A"
                className={MODAL_INPUT_CLASS}
              />
            </div>
            <div>
              <label className={MODAL_LABEL_CLASS}>Kode / Type</label>
              <input
                type="text"
                value={codeType}
                disabled={isSubmitting}
                onChange={(e) => setCodeType(e.target.value)}
                placeholder="Contoh: SUMAS-CUB-2026"
                className={MODAL_INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className={MODAL_LABEL_CLASS}>Garansi</label>
              <WarrantyAttributeSelect
                value={warranty}
                onSelect={(opt) => {
                  if (!opt) {
                    setWarranty('');
                    setWarrantyStartDate('');
                    setWarrantyDurationValue(0);
                    setWarrantyDurationUnit('none');
                    return;
                  }
                  const hasDur = opt.durationUnit !== 'none' && opt.durationValue > 0;
                  setWarranty(opt.label);
                  setWarrantyDurationValue(hasDur ? opt.durationValue : 0);
                  setWarrantyDurationUnit(hasDur ? opt.durationUnit : 'none');
                  setWarrantyStartDate(hasDur ? warrantyStartDate || getTodayWibIso() : '');
                }}
                options={warrantyOptions}
                onUpdateOptions={onUpdateWarrantyOptions}
                placeholder="Pilih garansi..."
                searchPlaceholder="Cari garansi..."
                allowClear
                disabled={isSubmitting}
                isSaving={isSavingProjectAttributes}
              />
            </div>
            <div>
              <label className={MODAL_LABEL_CLASS}>Tanggal Mulai Garansi</label>
              <WarrantyCalendarPicker
                value={warrantyStartDate}
                onChange={setWarrantyStartDate}
                disabled={
                  isSubmitting ||
                  !warranty.trim() ||
                  warrantyDurationUnit === 'none' ||
                  warrantyDurationValue < 1
                }
                placeholder={
                  warranty.trim() && warrantyDurationUnit !== 'none'
                    ? 'Pilih tanggal mulai...'
                    : 'Pilih garansi dulu'
                }
              />
            </div>
          </div>

          {warrantyStartDate && computedWarrantyEnd && (() => {
            const wStatus = evaluateWarrantyStatus(computedWarrantyEnd);
            return (
              <div className="rounded-xl border border-slate-200/80 dark:border-zinc-700/80 bg-white dark:bg-zinc-900 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-zinc-300 tabular-nums">
                  Masa Berlaku:{' '}
                  <strong className="text-slate-800 dark:text-zinc-100">
                    {formatIsoDateShortId(warrantyStartDate)} – {formatIsoDateShortId(computedWarrantyEnd)}
                  </strong>
                </span>
                {wStatus.status !== 'none' && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                    {wStatus.label}
                  </span>
                )}
              </div>
            );
          })()}

          <div>
            <label className={MODAL_LABEL_CLASS}>Catatan</label>
            <textarea
              rows={2}
              value={note}
              disabled={isSubmitting}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tuliskan catatan proyek, lokasi gedung, atau keterangan..."
              className={MODAL_TEXTAREA_CLASS}
            />
          </div>
        </div>
      )}

      {/* DAMPAK BEFORE -> AFTER */}
      {impactRows.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Dampak Perpindahan Proyek
          </div>
          <div className="space-y-1.5">
            {impactRows.map((row) => (
              <div key={`${row.role}-${row.name}`} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-semibold text-slate-700 dark:text-zinc-200 truncate">
                    {row.name}
                  </span>
                  {row.role === 'source' && row.nextCount === 0 && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 shrink-0">
                      Akan kosong
                    </span>
                  )}
                  {row.role === 'target_new' && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                      Baru
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] shrink-0 tabular-nums">
                  <span className="text-slate-400 line-through">{row.currentCount} Tag</span>
                  <span className="mx-1.5 text-slate-400">→</span>
                  <strong
                    className={
                      row.role === 'source'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }
                  >
                    {row.nextCount} Tag
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PREVIEW DAFTAR PIN TERPILIH */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <span className="text-xs font-bold text-slate-700 dark:text-zinc-300">
            Daftar PIN Terpilih
          </span>
          {extraCount > 0 && (
            <span className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
              Menampilkan {previewPins.length} dari {count}
            </span>
          )}
        </div>
        <div className="border border-slate-200 dark:border-zinc-700/80 rounded-2xl bg-slate-50/60 dark:bg-zinc-900/60 p-2.5 sm:p-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2">
            {previewPins.map((t) => (
              <div
                key={t.id}
                className="flex flex-col items-center justify-center py-1.5 px-1.5 rounded-lg border border-slate-300/90 dark:border-zinc-700 bg-slate-200/90 dark:bg-zinc-900 text-center font-mono select-none"
              >
                <span className="font-kode-mono font-bold text-xs sm:text-[13px] leading-[1.15] tracking-tight tabular-nums text-slate-700 dark:text-zinc-200 truncate w-full">
                  {t.pin}
                </span>
                {t.tagNumber && (
                  <span className="font-mono font-medium text-[10px] leading-[1.15] tracking-tight text-slate-500 dark:text-zinc-400 truncate w-full mt-0.5">
                    {t.tagNumber}
                  </span>
                )}
              </div>
            ))}
            {extraCount > 0 && (
              <div className="flex flex-col items-center justify-center py-1.5 px-1.5 rounded-lg border border-dashed border-slate-300 dark:border-zinc-700 bg-white/80 dark:bg-zinc-800/70 text-center select-none">
                <span className="text-xs font-bold text-slate-600 dark:text-zinc-300 tabular-nums">
                  +{extraCount}
                </span>
                <span className="text-[10px] font-medium text-slate-400 dark:text-zinc-500">
                  lainnya
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ALASAN OPSIONAL */}
      <div>
        <label className={MODAL_LABEL_CLASS}>
          Alasan{' '}
          <span className="text-slate-400 dark:text-zinc-500 font-normal">
            (opsional, tercatat di Riwayat)
          </span>
        </label>
        <input
          type="text"
          maxLength={240}
          value={reason}
          disabled={isSubmitting}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Contoh: Salah masuk proyek, realokasi ke lokasi pemasangan baru..."
          className={MODAL_INPUT_CLASS}
        />
      </div>

      {errorText && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{errorText}</span>
        </div>
      )}
    </AppModal>
  );
};
