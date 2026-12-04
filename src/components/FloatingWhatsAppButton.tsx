import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';

export interface SupportContactConfig {
  enabled: boolean;
  whatsappNumber: string;
  displayNumber?: string;
  label: string;
  defaultMessage: string;
}

export interface ParsedIndonesianWhatsapp {
  valid: boolean;
  normalized: string;
  formatted: string;
  localDigits: string;
  autoCorrected: boolean;
  error: string | null;
}

/**
 * Extracts local Indonesian digits (after +62) from any raw layperson input:
 * - "08952175677" -> { localDigits: "8952175677", autoCorrected: true }
 * - "+62 0895-2175-677" -> { localDigits: "8952175677", autoCorrected: true }
 * - "628952175677" -> { localDigits: "8952175677", autoCorrected: false }
 * - "+628952175677" -> { localDigits: "8952175677", autoCorrected: false }
 * - "00628952175677" -> { localDigits: "8952175677", autoCorrected: true }
 */
export const extractIndonesianLocalDigits = (
  raw?: string | null
): { localDigits: string; autoCorrected: boolean } => {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return { localDigits: '', autoCorrected: false };

  let clean = digits;
  let autoCorrected = false;

  if (clean.startsWith('00')) {
    clean = clean.slice(2);
    autoCorrected = true;
  }

  if (clean.startsWith('62')) {
    const rest = clean.slice(2);
    const trimmedRest = rest.replace(/^0+/, '');
    if (trimmedRest !== rest) autoCorrected = true;
    return { localDigits: trimmedRest.slice(0, 15), autoCorrected };
  }

  if (clean.startsWith('0')) {
    return {
      localDigits: clean.replace(/^0+/, '').slice(0, 15),
      autoCorrected: true,
    };
  }

  return {
    localDigits: clean.slice(0, 15),
    autoCorrected: false,
  };
};

export const parseIndonesianWhatsappNumber = (raw?: string | null): ParsedIndonesianWhatsapp => {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      localDigits: '',
      autoCorrected: false,
      error: 'Nomor WhatsApp belum diisi.',
    };
  }

  const digitsOnly = trimmed.replace(/\D+/g, '');
  if (!digitsOnly) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      localDigits: '',
      autoCorrected: false,
      error: 'Nomor WhatsApp harus berupa angka (contoh: +628952175677 atau 08952175677).',
    };
  }

  const { localDigits, autoCorrected } = extractIndonesianLocalDigits(trimmed);

  if (!localDigits) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      localDigits: '',
      autoCorrected,
      error: 'Masukkan angka nomor setelah +62 (contoh: 8952175677 atau 08952175677).',
    };
  }

  if (localDigits.length < 8) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      localDigits,
      autoCorrected,
      error: `Nomor WhatsApp terlalu pendek (${localDigits.length} digit setelah +62, minimal 8 digit — contoh: 8952175677).`,
    };
  }

  if (localDigits.length > 13) {
    return {
      valid: false,
      normalized: '',
      formatted: '',
      localDigits,
      autoCorrected,
      error: `Nomor WhatsApp terlalu panjang (${localDigits.length} digit setelah +62, maksimal 13 digit).`,
    };
  }

  const normalized = `62${localDigits}`;
  return {
    valid: true,
    normalized,
    formatted: `+${normalized}`,
    localDigits,
    autoCorrected,
    error: null,
  };
};

export const normalizeWhatsappNumberClient = (raw?: string | null): string => {
  const parsed = parseIndonesianWhatsappNumber(raw);
  return parsed.valid ? parsed.normalized : '';
};

export const buildWhatsAppSupportUrl = ({
  whatsappNumber,
  defaultMessage,
  userName,
  brandName,
}: {
  whatsappNumber: string;
  defaultMessage?: string;
  userName?: string | null;
  brandName?: string | null;
}): string | null => {
  const normalized = normalizeWhatsappNumberClient(whatsappNumber);
  if (!normalized) return null;

  const baseMessage =
    (defaultMessage || '').trim() ||
    'Halo Tim Layanan, saya membutuhkan bantuan terkait dashboard.';

  const metaLines: string[] = [];
  if (userName && userName.trim()) metaLines.push(`Akun: ${userName.trim()}`);
  if (brandName && brandName.trim()) metaLines.push(`Brand: ${brandName.trim()}`);

  const fullText = metaLines.length > 0 ? `${baseMessage}\n\n${metaLines.join('\n')}` : baseMessage;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(fullText)}`;
};

export const WhatsAppBrandIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 20,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.031 2C6.506 2 2.01 6.495 2.01 12.02c0 1.765.461 3.489 1.337 5.008L2 22l5.106-1.339a9.97 9.97 0 0 0 4.925 1.298h.004c5.524 0 10.02-4.496 10.02-10.02A9.953 9.953 0 0 0 19.12 4.91 9.946 9.946 0 0 0 12.03 2Zm5.847 14.132c-.248.698-1.441 1.337-2.008 1.42-.512.076-1.178.108-1.9-.121-.438-.139-1.001-.326-1.721-.637-3.028-1.307-5.005-4.355-5.156-4.557-.15-.202-1.23-1.637-1.23-3.123 0-1.487.78-2.217 1.057-2.519.277-.303.604-.378.805-.378.201 0 .403.002.579.011.186.009.435-.071.68.518.252.605.856 2.091.931 2.242.075.151.126.327.025.529-.101.201-.151.327-.302.504-.151.176-.318.394-.454.529-.151.151-.308.315-.132.617.176.303.783 1.292 1.681 2.092 1.155 1.03 2.13 1.349 2.432 1.5.302.151.479.126.655-.076.176-.202.755-.882.957-1.184.201-.303.403-.252.68-.151.277.101 1.762.831 2.064.982.302.151.503.227.579.353.076.126.076.731-.172 1.429Z" />
  </svg>
);

export interface FloatingWhatsAppButtonProps {
  config: SupportContactConfig | null;
  userName?: string | null;
  brandName?: string | null;
  /** Duration in ms without hover/focus before auto-docking to the right edge (default: 2 minutes). */
  idleMinimizeMs?: number;
}

const DEFAULT_IDLE_MINIMIZE_MS = 2 * 60 * 1000;

/**
 * Floating WhatsApp support button rendered at bottom-right for Client / Admin Brand dashboards.
 * Features gentle floating & pulse animations and automatically docks/tucks into the right screen edge
 * after a period of inactivity without hover.
 */
export const FloatingWhatsAppButton: React.FC<FloatingWhatsAppButtonProps> = ({
  config,
  userName,
  brandName,
  idleMinimizeMs = DEFAULT_IDLE_MINIMIZE_MS,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const idleTimerRef = useRef<number | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const href =
    config && config.enabled
      ? buildWhatsAppSupportUrl({
          whatsappNumber: config.whatsappNumber,
          defaultMessage: config.defaultMessage,
          userName,
          brandName,
        })
      : null;

  const isVisible = Boolean(config && config.enabled && href);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const scheduleMinimize = useCallback(() => {
    clearIdleTimer();
    idleTimerRef.current = window.setTimeout(() => {
      setIsMinimized(true);
    }, Math.max(5000, idleMinimizeMs));
  }, [clearIdleTimer, idleMinimizeMs]);

  useEffect(() => {
    if (!isVisible) {
      clearIdleTimer();
      setIsMinimized(false);
      setIsHovered(false);
      return;
    }

    if (isHovered) {
      clearIdleTimer();
    } else {
      scheduleMinimize();
    }

    return clearIdleTimer;
  }, [isVisible, isHovered, scheduleMinimize, clearIdleTimer]);

  if (!isVisible || !href || !config) return null;

  const label = (config.label || '').trim();
  const hasLabel = label.length > 0;
  const accessibleLabel = hasLabel ? `${label} via WhatsApp` : 'Hubungi via WhatsApp';
  const tooltipText = hasLabel
    ? isMinimized
      ? label
      : `${label} via WhatsApp`
    : 'Hubungi via WhatsApp';

  const handleMouseEnter = () => {
    setIsHovered(true);
    setIsMinimized(false);
    clearIdleTimer();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  const handleFocus = () => {
    setIsHovered(true);
    setIsMinimized(false);
    clearIdleTimer();
  };

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsHovered(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse';
  };

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isMinimized && lastPointerTypeRef.current === 'touch') {
      e.preventDefault();
      setIsMinimized(false);
      scheduleMinimize();
    }
  };

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={`fixed bottom-4 sm:bottom-6 right-0 z-[900] flex items-center justify-end sumas-wa-enter transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isMinimized ? 'pr-0' : 'pr-4 sm:pr-6'
      }`}
    >
      <div className={`relative ${isMinimized ? '' : 'sumas-wa-float'}`}>
        {/* Subtle expanding ring pulse when expanded (works with Pure Flat Design via outline) */}
        {!isMinimized && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full sumas-wa-ring"
          />
        )}

        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={accessibleLabel}
          data-tooltip={tooltipText}
          data-tooltip-pos="left"
          onPointerDown={handlePointerDown}
          onClick={handleClick}
          className={`relative group inline-flex items-center justify-center text-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/60 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-950 ${
            isMinimized
              ? 'h-11 pl-2 pr-2.5 rounded-l-full rounded-r-none border border-r-0 border-white/25 bg-[#25D366]/90 hover:bg-[#1ebe5d] opacity-85 hover:opacity-100 translate-x-2 hover:translate-x-0'
              : hasLabel
                ? 'h-12 pl-3.5 pr-3.5 sm:pl-4 sm:pr-5 rounded-full border border-white/25 bg-[#25D366] hover:bg-[#1ebe5d] opacity-100 translate-x-0 hover:-translate-y-0.5 active:scale-95'
                : 'w-12 h-12 rounded-full border border-white/25 bg-[#25D366] hover:bg-[#1ebe5d] opacity-100 translate-x-0 hover:-translate-y-0.5 active:scale-95'
          }`}
        >
          {/* Subtle peek handle indicator shown only while docked on the right screen edge */}
          <span
            aria-hidden="true"
            className={`inline-flex items-center overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isMinimized ? 'max-w-[16px] opacity-85 mr-0.5' : 'max-w-0 opacity-0 mr-0'
            }`}
          >
            <ChevronLeft size={14} strokeWidth={2.5} className="shrink-0" />
          </span>

          <WhatsAppBrandIcon
            size={isMinimized ? 19 : hasLabel ? 21 : 23}
            className="shrink-0 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6"
          />

          {hasLabel && (
            <span
              className={`hidden sm:inline-block overflow-hidden whitespace-nowrap text-xs sm:text-sm font-bold tracking-tight transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isMinimized ? 'max-w-0 opacity-0 ml-0' : 'max-w-[220px] opacity-100 ml-2.5'
              }`}
            >
              {label}
            </span>
          )}
        </a>
      </div>
    </div>
  );
};
