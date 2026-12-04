const FALLBACK_QR_REDIRECT_URL = 'https://cek.sumas.id/';

/**
 * Resolves the single-source-of-truth default QR verification URL.
 * Priority:
 * 1. Runtime `<meta name="sumas-default-qr-url">` injected by Laravel `config('app.qr_default_redirect_url')`
 * 2. Build-time `VITE_QR_DEFAULT_REDIRECT_URL`
 * 3. Safe fallback `https://cek.sumas.id/`
 */
export function getDefaultQrRedirectUrl(): string {
  if (typeof document !== 'undefined') {
    const metaVal = document
      .querySelector('meta[name="sumas-default-qr-url"]')
      ?.getAttribute('content')
      ?.trim();
    if (metaVal && /^https?:\/\//i.test(metaVal)) {
      return metaVal;
    }
  }

  const envVal =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_QR_DEFAULT_REDIRECT_URL
      ? String((import.meta as any).env.VITE_QR_DEFAULT_REDIRECT_URL).trim()
      : '';
  if (envVal && /^https?:\/\//i.test(envVal)) {
    return envVal;
  }

  return FALLBACK_QR_REDIRECT_URL;
}

export const DEFAULT_QR_REDIRECT_URL = getDefaultQrRedirectUrl();
