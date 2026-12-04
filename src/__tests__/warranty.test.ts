import { describe, expect, it } from 'vitest';
import {
  calculateWarrantyEndDate,
  evaluateWarrantyStatus,
  formatDurationBadge,
  normalizeWarrantyAttribute,
} from '../utils/warranty';

describe('Warranty Date & Status Utilities', () => {
  it('calculates exact end dates with end-of-month clamping and leap years', () => {
    expect(calculateWarrantyEndDate('2026-01-31', 1, 'months')).toBe('2026-02-28');
    expect(calculateWarrantyEndDate('2028-02-29', 1, 'years')).toBe('2029-02-28');
    expect(calculateWarrantyEndDate('2026-05-10', 30, 'days')).toBe('2026-06-09');
    expect(calculateWarrantyEndDate('2026-05-10', 2, 'years')).toBe('2028-05-10');
    expect(calculateWarrantyEndDate('2026-05-10', 0, 'none')).toBeNull();
  });

  it('evaluates active, expiring, expired, and none warranty states deterministically', () => {
    expect(evaluateWarrantyStatus('2026-12-31', '2026-06-01').status).toBe('active');
    expect(evaluateWarrantyStatus('2026-06-15', '2026-06-01').status).toBe('expiring');
    expect(evaluateWarrantyStatus('2026-06-01', '2026-06-01')).toMatchObject({
      status: 'expiring',
      daysRemaining: 0,
    });
    expect(evaluateWarrantyStatus('2026-05-20', '2026-06-01')).toMatchObject({
      status: 'expired',
      daysRemaining: -12,
    });
    expect(evaluateWarrantyStatus(null, '2026-06-01').status).toBe('none');
  });

  it('normalizes legacy string and structured warranty options cleanly', () => {
    expect(normalizeWarrantyAttribute('Garansi 1 Tahun')).toEqual({
      label: 'Garansi 1 Tahun',
      durationValue: 0,
      durationUnit: 'none',
    });
    expect(
      normalizeWarrantyAttribute({ label: 'Garansi 2 Tahun', durationValue: 2, durationUnit: 'years' })
    ).toEqual({
      label: 'Garansi 2 Tahun',
      durationValue: 2,
      durationUnit: 'years',
    });
    expect(normalizeWarrantyAttribute('-')).toBeNull();
    expect(formatDurationBadge(12, 'months')).toBe('12 Bulan');
  });
});
