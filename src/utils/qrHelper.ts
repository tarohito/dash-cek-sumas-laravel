import { DEFAULT_QR_REDIRECT_URL } from '../config/appConfig';

export interface TagItem {
  id: string;
  batchId: string;
  tagNumber: string;
  pin: string;
  status?: string;
  project?: string | null;
}

export interface BatchItem {
  id: string;
  batchId: string;
  date: string;
  sku: string;
  brand: string;
  qty: number;
  qrType?: string;
  redirectUrl?: string;
}

export function getQrCodePayload(batch: BatchItem, tag: TagItem): string {
  const base = (batch.redirectUrl || DEFAULT_QR_REDIRECT_URL).trim();
  if (batch.qrType === 'static') {
    return base;
  }
  const cleanBase = base.replace(/\/+$/, '');
  const separator = cleanBase.includes('?') ? '&' : '/?';
  return `${cleanBase}${separator}id=${encodeURIComponent(tag.tagNumber)}&pin=${encodeURIComponent(tag.pin)}`;
}

export async function createQrCodeDataUrl(
  payload: string,
  options?: {
    width?: number;
    darkColor?: string;
    lightColor?: string;
    margin?: number;
    errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
  }
): Promise<string> {
  try {
    const { default: QRCode } = await import('qrcode');
    return await QRCode.toDataURL(payload, {
      width: options?.width ?? 400,
      margin: options?.margin ?? 2,
      errorCorrectionLevel: options?.errorCorrectionLevel ?? 'M',
      color: {
        dark: options?.darkColor || '#000000',
        light: options?.lightColor || '#ffffff',
      },
    });
  } catch (err) {
    console.error('Gagal generate QR Code:', err);
    return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  }
}
