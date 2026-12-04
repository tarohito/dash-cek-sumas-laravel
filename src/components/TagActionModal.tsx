import React from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import {
  AppModal,
  MODAL_INPUT_CLASS,
  MODAL_LABEL_CLASS,
  ModalButton,
  ModalSummaryBanner,
} from './AppModal';

export type TagActionModalMode = 'delete_available' | 'deallocate' | 'delete_allocated';

export interface TagActionItem {
  id: string;
  pin: string;
  tagNumber: string;
  project?: string | null;
}

export interface TagActionProjectImpact {
  name: string;
  currentCount: number;
  nextCount: number;
}

export interface TagActionModalProps {
  isOpen: boolean;
  mode: TagActionModalMode;
  batchId: string;
  tags: TagActionItem[];
  projectImpacts: TagActionProjectImpact[];
  reason: string;
  onReasonChange: (value: string) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Reusable confirmation modal for removing PINs to Trash or returning allocated PINs to Tersedia.
 */
export const TagActionModal: React.FC<TagActionModalProps> = ({
  isOpen,
  mode,
  batchId,
  tags,
  projectImpacts,
  reason,
  onReasonChange,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  if (!isOpen || tags.length === 0) return null;

  const isDeallocate = mode === 'deallocate';
  const isDeleteAllocated = mode === 'delete_allocated';
  const count = tags.length;

  const previewLimit = projectImpacts.length > 0 ? 7 : 8;
  const previewPins = tags.slice(0, previewLimit);
  const extraCount = Math.max(0, count - previewPins.length);

  const modalTitle = isDeallocate
    ? `Kembalikan ${count} PIN ke Tersedia`
    : isDeleteAllocated
      ? `Lepas & Hapus ${count} PIN Proyek`
      : `Hapus ${count} PIN Terpilih`;

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      closeDisabled={isSubmitting}
      zIndexClass="z-[10060]"
      maxWidthClass="max-w-lg"
      title={modalTitle}
      icon={isDeallocate ? <RotateCcw size={18} /> : <Trash2 size={18} />}
      iconBoxClassName={
        isDeallocate
          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
      }
      footer={
        <>
          <ModalButton
            variant="secondary"
            disabled={isSubmitting}
            onClick={onClose}
          >
            Batal
          </ModalButton>
          <ModalButton
            variant={isDeallocate ? 'warning' : 'danger'}
            isLoading={isSubmitting}
            onClick={onConfirm}
          >
            <span>
              {isSubmitting
                ? 'Memproses...'
                : isDeallocate
                  ? 'Ya, Kembalikan PIN'
                  : 'Ya, Hapus PIN'}
            </span>
          </ModalButton>
        </>
      }
    >
      <ModalSummaryBanner
        label="Batch ID Sumber"
        title={batchId || '-'}
        badgeText={`${count} PIN Terpilih`}
        badgeClassName={
          isDeallocate
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25'
            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25'
        }
      />

      <div
        className={`rounded-xl border p-3.5 text-xs leading-relaxed flex items-start gap-2.5 ${
          isDeallocate
            ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/50 text-amber-800 dark:text-amber-200'
            : 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/50 text-rose-800 dark:text-rose-200'
        }`}
      >
        <AlertTriangle size={15} className="shrink-0 mt-0.5" />
        <div>
          {isDeallocate ? (
            <>
              PIN terpilih akan dilepas dari proyek terkait dan kembali berstatus{' '}
              <strong className="font-semibold">Tersedia</strong> sehingga dapat dialokasikan ulang.
            </>
          ) : (
            <>
              PIN terpilih langsung dinonaktifkan dari verifikasi QR dan masuk ke{' '}
              <strong className="font-semibold">Tempat Sampah (30 hari)</strong>
              {isDeleteAllocated ? ' sebagai PIN Tersedia' : ''}.
            </>
          )}
        </div>
      </div>

      {projectImpacts.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Dampak pada Proyek Terkait
          </div>
          <div className="space-y-1.5">
            {projectImpacts.map((imp) => (
              <div key={imp.name} className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-zinc-200 truncate">
                  {imp.name}
                </span>
                <span className="font-mono text-[11px] shrink-0 tabular-nums">
                  <span className="text-slate-400 line-through">{imp.currentCount} Tag</span>
                  <span className="mx-1.5 text-slate-400">→</span>
                  <strong className="text-amber-700 dark:text-amber-300">{imp.nextCount} Tag</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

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

      <div>
        <label className={MODAL_LABEL_CLASS}>
          Alasan{' '}
          <span className="text-slate-400 dark:text-zinc-500 font-normal">
            (opsional, tercatat di Riwayat)
          </span>
        </label>
        <input
          type="text"
          maxLength={200}
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          placeholder={
            isDeallocate
              ? 'Contoh: Salah pilih proyek atau revisi jumlah...'
              : 'Contoh: Stiker fisik rusak, luntur, atau salah cetak...'
          }
          className={MODAL_INPUT_CLASS}
        />
      </div>
    </AppModal>
  );
};
