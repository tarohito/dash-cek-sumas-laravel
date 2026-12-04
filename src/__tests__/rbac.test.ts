import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSIONS,
  canAccessMenu,
  DEFAULT_ROLE_PERMISSIONS,
  hasPermission,
  mergeRbacMatrix,
  normalizeRole,
} from '../utils/rbac';

describe('RBAC Matrix & Permission Helpers', () => {
  it('normalizes Super Admin aliases and defaults unknown roles safely to Admin Brand', () => {
    expect(normalizeRole('Super Admin')).toBe('Super Admin');
    expect(normalizeRole('administrator')).toBe('Super Admin');
    expect(normalizeRole('Admin Brand')).toBe('Admin Brand');
    expect(normalizeRole('unknown-role')).toBe('Admin Brand');
  });

  it('always grants Super Admin full permissions regardless of stored matrix', () => {
    const custom = mergeRbacMatrix({ 'Admin Brand': ['dashboard.view'] });
    for (const perm of ALL_PERMISSIONS) {
      expect(hasPermission('Super Admin', perm, custom)).toBe(true);
    }
    expect(canAccessMenu('Super Admin', 'settings', custom)).toBe(true);
  });

  it('restricts Admin Brand to assigned matrix permissions and strips invalid keys', () => {
    const merged = mergeRbacMatrix({
      'Admin Brand': ['dashboard.view', 'batches.view', 'invalid.perm' as any],
    });
    expect(merged['Admin Brand']).toEqual(['dashboard.view', 'batches.view']);
    expect(hasPermission('Admin Brand', 'batches.view', merged)).toBe(true);
    expect(hasPermission('Admin Brand', 'settings.manage', merged)).toBe(false);
    expect(canAccessMenu('Admin Brand', 'settings', merged)).toBe(false);
    expect(canAccessMenu('Admin Brand', 'tag-qr', merged)).toBe(true);
    expect(DEFAULT_ROLE_PERMISSIONS['Admin Brand']).not.toContain('settings.manage');
  });
});
