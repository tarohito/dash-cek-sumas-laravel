import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppSupportUrl,
  extractIndonesianLocalDigits,
  parseIndonesianWhatsappNumber,
} from '../components/FloatingWhatsAppButton';

describe('Indonesian WhatsApp Number Normalization & URL Builder', () => {
  it('auto-corrects layperson 08... input to +62 format', () => {
    const local = extractIndonesianLocalDigits('08952175677');
    expect(local).toEqual({ localDigits: '8952175677', autoCorrected: true });

    const parsed = parseIndonesianWhatsappNumber('08952175677');
    expect(parsed.valid).toBe(true);
    expect(parsed.normalized).toBe('628952175677');
    expect(parsed.formatted).toBe('+628952175677');
    expect(parsed.autoCorrected).toBe(true);
  });

  it('auto-corrects double prefix +62 08... and 00628... formats', () => {
    expect(parseIndonesianWhatsappNumber('+62 0895-2175-677')).toMatchObject({
      valid: true,
      normalized: '628952175677',
      formatted: '+628952175677',
      autoCorrected: true,
    });

    expect(parseIndonesianWhatsappNumber('00628952175677')).toMatchObject({
      valid: true,
      normalized: '628952175677',
      formatted: '+628952175677',
      autoCorrected: true,
    });
  });

  it('accepts clean +62 and 62 formats without marking autoCorrected', () => {
    expect(parseIndonesianWhatsappNumber('+628952175677')).toMatchObject({
      valid: true,
      normalized: '628952175677',
      formatted: '+628952175677',
      autoCorrected: false,
    });
  });

  it('rejects empty, non-numeric, too short, and too long numbers', () => {
    expect(parseIndonesianWhatsappNumber('').valid).toBe(false);
    expect(parseIndonesianWhatsappNumber('abc').valid).toBe(false);
    expect(parseIndonesianWhatsappNumber('081234').valid).toBe(false);
    expect(parseIndonesianWhatsappNumber('0812345678901234').valid).toBe(false);
  });

  it('builds encoded wa.me URL with account and brand metadata', () => {
    const url = buildWhatsAppSupportUrl({
      whatsappNumber: '08952175677',
      defaultMessage: 'Halo support',
      userName: 'Budi Santoso',
      brandName: 'SUMAS',
    });

    expect(url).not.toBeNull();
    expect(url).toContain('https://wa.me/628952175677?text=');
    expect(decodeURIComponent(url!.split('?text=')[1])).toBe(
      'Halo support\n\nAkun: Budi Santoso\nBrand: SUMAS'
    );
  });
});
