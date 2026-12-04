import { apiFetch } from '../utils/authSession';
import type { ProfileUpdatePayload } from '../components/ProfileAccountPage';
import type { TagLayoutTemplate } from '../utils/tagLayoutTemplate';
import type { UsernameAvailabilityResponse } from '../components/UsernameField';
import type { WarrantyAttributeOption } from '../utils/warranty';
import type {
  AuditLogItem,
  AuthMeResponse,
  BatchRecord,
  BatchSummaryResponse,
  BatchTagRecord,
  BatchTagsPageResponse,
  BrandItem,
  CategoryItem,
  DashboardStats,
  NotificationCategoryFilter,
  NotificationsResponse,
  ProductItem,
  ProjectAttributesResponse,
  ScanPoint,
  ScanStats,
  TagLayoutsResponse,
  UserItem,
} from '../types/models';

const inFlightAuditLogs = new Map<string, Promise<unknown>>();

export async function parseApiResponse<T = any>(res: Response, fallbackError: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const serverMsg =
      (data && typeof data.error === 'string' && data.error) ||
      (data && typeof data.message === 'string' && data.message) ||
      fallbackError;
    throw new Error(serverMsg);
  }
  return data as T;
}

/**
 * Centralized typed API client for the Sumas dashboard.
 * Uses HttpOnly cookie + CSRF authentication via `apiFetch`.
 */
export const api = {
  async getAuthMe(): Promise<AuthMeResponse> {
    const res = await apiFetch('/api/auth/me');
    return parseApiResponse<AuthMeResponse>(res, 'Gagal memeriksa sesi aktif');
  },

  async login(identifier: string, password: string): Promise<AuthMeResponse & { token?: string; success?: boolean }> {
    const res = await apiFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
    });
    return parseApiResponse(res, 'Email/username atau kata sandi tidak valid.');
  },

  async logout(): Promise<{ success?: boolean }> {
    const res = await apiFetch('/api/auth/logout', { method: 'POST' });
    return parseApiResponse(res, 'Gagal keluar dari sesi');
  },

  async getBatches(): Promise<BatchRecord[]> {
    const res = await apiFetch('/api/batches');
    return parseApiResponse<BatchRecord[]>(res, 'Gagal memuat batch');
  },

  async createBatch(batch: Partial<BatchRecord> & Record<string, any>): Promise<BatchRecord> {
    const res = await apiFetch('/api/batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(batch),
    });
    return parseApiResponse<BatchRecord>(res, 'Gagal membuat batch');
  },

  async updateBatch(id: string, updates: Partial<BatchRecord> & Record<string, any>): Promise<BatchRecord> {
    const res = await apiFetch(`/api/batches/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    return parseApiResponse<BatchRecord>(res, 'Gagal memperbarui batch');
  },

  async updateBatchRedirectUrl(
    id: string,
    payload: { redirectUrl: string; qrType?: string; requirePin?: boolean; enableGps?: boolean }
  ): Promise<BatchRecord & { success?: boolean }> {
    const res = await apiFetch(`/api/batches/${id}/redirect-url`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal memperbarui URL Pengalihan QR');
  },

  async deleteBatch(id: string): Promise<{ success?: boolean }> {
    const res = await apiFetch(`/api/batches/${id}`, { method: 'DELETE' });
    return parseApiResponse(res, 'Gagal menghapus batch');
  },

  async getBatchTags(
    batchId: string,
    page = 1,
    limit = 96,
    search = '',
    status = 'all',
    project = 'all'
  ): Promise<BatchTagsPageResponse> {
    const q = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      search,
      status,
      project,
    });
    const res = await apiFetch(`/api/batches/${batchId}/tags?${q.toString()}`);
    return parseApiResponse<BatchTagsPageResponse>(res, 'Gagal memuat tags');
  },

  async getAllBatchTags(batchId: string): Promise<{ tags: BatchTagRecord[] }> {
    const res = await apiFetch(`/api/batches/${batchId}/all-tags`);
    return parseApiResponse(res, 'Gagal memuat seluruh data tag batch');
  },

  async getBatchSummary(batchId: string): Promise<BatchSummaryResponse> {
    const res = await apiFetch(`/api/batches/${batchId}/summary`);
    return parseApiResponse<BatchSummaryResponse>(res, 'Gagal memuat ringkasan batch');
  },

  async allocateTags(batchId: string, payload: Record<string, unknown>): Promise<any> {
    const res = await apiFetch(`/api/batches/${batchId}/allocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal mengalokasikan tag');
  },

  async deallocateProject(batchId: string, project: string): Promise<any> {
    const res = await apiFetch(`/api/batches/${batchId}/deallocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project }),
    });
    return parseApiResponse(res, 'Gagal membatalkan alokasi');
  },

  async deleteBatchTags(
    batchId: string,
    payload: { tagIds: string[]; reason?: string; allowAllocatedRelease?: boolean }
  ): Promise<any> {
    const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/tags/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal menghapus PIN terpilih');
  },

  async deallocateBatchTags(
    batchId: string,
    payload: { tagIds: string[]; reason?: string }
  ): Promise<any> {
    const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/tags/deallocate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal melepas alokasi PIN terpilih');
  },

  async reassignBatchTags(
    batchId: string,
    payload: {
      tagIds: string[];
      targetProject: string;
      specs?: string;
      codeType?: string;
      warranty?: string;
      warrantyStartDate?: string | null;
      warrantyDurationValue?: number | null;
      warrantyDurationUnit?: string | null;
      prodCode?: string;
      note?: string;
      reason?: string;
    }
  ): Promise<any> {
    const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/tags/reassign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal memindahkan proyek PIN terpilih');
  },

  async updateProject(batchId: string, payload: Record<string, unknown>): Promise<any> {
    const res = await apiFetch(`/api/batches/${encodeURIComponent(batchId)}/projects`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal memperbarui data proyek');
  },

  async getProjectAttributes(): Promise<ProjectAttributesResponse> {
    const res = await apiFetch('/api/project-attributes');
    return parseApiResponse<ProjectAttributesResponse>(res, 'Gagal memuat daftar atribut proyek');
  },

  async updateProjectAttributes(payload: {
    materialSpecs?: string[];
    warranties?: WarrantyAttributeOption[];
  }): Promise<ProjectAttributesResponse & { success?: boolean }> {
    const res = await apiFetch('/api/project-attributes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal memperbarui daftar atribut proyek');
  },

  async getAuditLogs(): Promise<AuditLogItem[]> {
    const res = await apiFetch('/api/audit-logs');
    return parseApiResponse<AuditLogItem[]>(res, 'Gagal memuat audit log');
  },

  async createAuditLog(log: Record<string, unknown>): Promise<any> {
    const dedupeKey = `${log?.batchId || ''}|${log?.reason || ''}|${JSON.stringify(log?.changes || [])}`;
    const existing = inFlightAuditLogs.get(dedupeKey);
    if (existing) {
      return existing;
    }
    const reqPromise = (async () => {
      try {
        const res = await apiFetch('/api/audit-logs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(log),
        });
        return await parseApiResponse(res, 'Gagal menyimpan log');
      } finally {
        inFlightAuditLogs.delete(dedupeKey);
      }
    })();
    inFlightAuditLogs.set(dedupeKey, reqPromise);
    return reqPromise;
  },

  async getDashboardStats(): Promise<DashboardStats> {
    const res = await apiFetch('/api/dashboard/stats');
    return parseApiResponse<DashboardStats>(res, 'Gagal memuat stats');
  },

  async getScanLocations(): Promise<ScanPoint[]> {
    const res = await apiFetch('/api/scans/locations');
    return parseApiResponse<ScanPoint[]>(res, 'Gagal memuat lokasi scan');
  },

  async getScanStats(): Promise<ScanStats> {
    const res = await apiFetch('/api/scans/stats');
    return parseApiResponse<ScanStats>(res, 'Gagal memuat statistik scan');
  },

  async getBrands(): Promise<BrandItem[]> {
    const res = await apiFetch('/api/brands');
    return parseApiResponse<BrandItem[]>(res, 'Gagal memuat brands');
  },

  async createBrand(brand: Partial<BrandItem>): Promise<BrandItem> {
    const res = await apiFetch('/api/brands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(brand),
    });
    return parseApiResponse<BrandItem>(res, 'Gagal membuat brand');
  },

  async updateBrand(id: string, updates: Partial<BrandItem>): Promise<BrandItem> {
    const res = await apiFetch(`/api/brands/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    return parseApiResponse<BrandItem>(res, 'Gagal memperbarui brand');
  },

  async deleteBrand(id: string): Promise<{ success?: boolean }> {
    const res = await apiFetch(`/api/brands/${id}`, { method: 'DELETE' });
    return parseApiResponse(res, 'Gagal menghapus brand');
  },

  async getUsers(): Promise<UserItem[]> {
    const res = await apiFetch('/api/users');
    return parseApiResponse<UserItem[]>(res, 'Gagal memuat users');
  },

  async createUser(user: Partial<UserItem> & { password?: string }): Promise<UserItem> {
    const res = await apiFetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    return parseApiResponse<UserItem>(res, 'Gagal membuat user');
  },

  async updateUser(id: string, updates: Partial<UserItem> & { password?: string }): Promise<UserItem> {
    const res = await apiFetch(`/api/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    return parseApiResponse<UserItem>(res, 'Gagal memperbarui user');
  },

  async deleteUser(id: string): Promise<{ success?: boolean }> {
    const res = await apiFetch(`/api/users/${id}`, { method: 'DELETE' });
    return parseApiResponse(res, 'Gagal menghapus user');
  },

  async checkUsername(
    username: string,
    excludeUserId?: string
  ): Promise<UsernameAvailabilityResponse> {
    const q = new URLSearchParams({ username });
    if (excludeUserId) q.set('excludeUserId', excludeUserId);
    const res = await apiFetch(`/api/auth/check-username?${q.toString()}`);
    return parseApiResponse<UsernameAvailabilityResponse>(res, 'Gagal memeriksa ketersediaan username');
  },

  async updateOwnProfile(
    payload: ProfileUpdatePayload
  ): Promise<{ success?: boolean; user: UserItem; passwordUpdated?: boolean; csrfToken?: string }> {
    const res = await apiFetch('/api/auth/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseApiResponse(res, 'Gagal memperbarui profil akun');
  },

  async getCategories(): Promise<CategoryItem[]> {
    const res = await apiFetch('/api/categories');
    return parseApiResponse<CategoryItem[]>(res, 'Gagal memuat categories');
  },

  async getProducts(): Promise<ProductItem[]> {
    const res = await apiFetch('/api/products');
    return parseApiResponse<ProductItem[]>(res, 'Gagal memuat products');
  },

  async createProduct(product: Partial<ProductItem>): Promise<ProductItem> {
    const res = await apiFetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product),
    });
    return parseApiResponse<ProductItem>(res, 'Gagal membuat product');
  },

  async updateProduct(id: string, product: Partial<ProductItem>): Promise<ProductItem> {
    const res = await apiFetch(`/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(product),
    });
    return parseApiResponse<ProductItem>(res, 'Gagal memperbarui product');
  },

  async deleteProduct(id: string): Promise<{ success?: boolean }> {
    const res = await apiFetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return parseApiResponse(res, 'Gagal menghapus product');
  },

  async getNotifications(
    userId?: string,
    opts?: { category?: NotificationCategoryFilter; limit?: number; offset?: number }
  ): Promise<NotificationsResponse> {
    const cacheUserId = userId || 'guest';
    const category = opts?.category || 'all';
    const limit = opts?.limit ?? 20;
    const offset = opts?.offset ?? 0;
    const cacheKey = `sumas_notifications_cache_${cacheUserId}_${category}`;
    const params = new URLSearchParams({
      category,
      limit: String(limit),
      offset: String(offset),
    });
    try {
      const res = await apiFetch(`/api/notifications?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as NotificationsResponse;
      if (offset === 0) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch (_) {}
      }
      return data;
    } catch (err) {
      console.warn('Gagal memuat notifikasi dari server, menggunakan cache lokal:', err);
      if (offset === 0) {
        try {
          const cached = localStorage.getItem(cacheKey);
          if (cached) return JSON.parse(cached) as NotificationsResponse;
        } catch (_) {}
      }
      return {
        unreadCount: 0,
        pendingResetCount: 0,
        importantCount: 0,
        counts: { all: 0, important: 0, scan: 0, edit: 0, reset: 0 },
        hasMore: false,
        notifications: [],
      };
    }
  },

  async markNotificationsRead(payload?: { id?: string; all?: boolean; ids?: string[] }): Promise<{ success?: boolean }> {
    const res = await apiFetch('/api/notifications/mark-read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || { all: true }),
    });
    return parseApiResponse(res, 'Gagal menandai notifikasi');
  },

  async respondPasswordReset(
    id: string,
    action: 'approve' | 'reject',
    actionNote?: string
  ): Promise<any> {
    const res = await apiFetch(`/api/password-resets/${id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, actionNote }),
    });
    return parseApiResponse(res, 'Gagal memproses permohonan reset sandi');
  },

  async getTagLayouts(): Promise<TagLayoutsResponse> {
    const res = await apiFetch('/api/tag-layouts');
    return parseApiResponse<TagLayoutsResponse>(res, 'Gagal memuat template layout tag');
  },

  async saveTagLayout(template: TagLayoutTemplate): Promise<any> {
    const res = await apiFetch('/api/tag-layouts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template }),
    });
    return parseApiResponse(res, 'Gagal menyimpan template layout tag');
  },

  async setActiveTagLayout(templateId: string): Promise<{ success?: boolean }> {
    const res = await apiFetch('/api/tag-layouts/active', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId }),
    });
    return parseApiResponse(res, 'Gagal mengatur template aktif');
  },

  async deleteTagLayout(id: string): Promise<TagLayoutsResponse & { success?: boolean }> {
    const res = await apiFetch(`/api/tag-layouts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return parseApiResponse(res, 'Gagal menghapus template layout tag');
  },

  async getTrashCount(): Promise<{ count?: number }> {
    const res = await apiFetch('/api/trash/count');
    return parseApiResponse(res, 'Gagal memuat jumlah Tempat Sampah');
  },
};
