import { describe, expect, it } from 'vitest';
import {
  computeSheetGrid,
  getBuiltInTemplates,
  resolveDynamicText,
} from '../utils/tagLayoutTemplate';

describe('Tag Layout Template & Sheet Grid Calculation', () => {
  it('computes positive sticker grid counts for all built-in templates', () => {
    const templates = getBuiltInTemplates();
    expect(templates.length).toBeGreaterThan(0);

    for (const tpl of templates) {
      const grid = computeSheetGrid(tpl);
      expect(grid.cols).toBeGreaterThanOrEqual(1);
      expect(grid.rows).toBeGreaterThanOrEqual(1);
      expect(grid.perPage).toBe(grid.cols * grid.rows);
    }
  });

  it('resolves dynamic tokens for batch and tag metadata', () => {
    const resolved = resolveDynamicText('{brand} - {tagNumber} ({pin})', {
      brand: 'SUMAS',
      batchId: 'BATCH-01',
      sku: 'Panel 12mm',
      tagNumber: 'TAG12345',
      pin: 'AB12CD34',
    });
    expect(resolved).toBe('SUMAS - TAG12345 (AB12CD34)');
  });
});
