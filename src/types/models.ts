import type { NotificationCategoryFilter, NotificationCounts, NotificationRoleScope } from '../components/NotificationPanel';
import type { RbacMatrix } from '../utils/rbac';
import type { TagLayoutTemplate } from '../utils/tagLayoutTemplate';
import type { WarrantyAttributeOption } from '../utils/warranty';

export type { ScanSecurityStatus, ScanHistoryItem, ScanPoint } from './telemetry';
export type { NotificationCategoryFilter, NotificationCounts, NotificationRoleScope };

export interface UserItem {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone?: string;
  role: string;
  avatar?: string | null;
  status?: 'Aktif' | 'Nonaktif';
  createdAt?: string;
}

export interface BrandItem {
  id: string;
  name: string;
  logo: string | null;
  ownerId: string;
  ownerName: string;
  ownerEmail?: string | null;
  ownerRole?: string | null;
  description: string;
  businessType?: 'B2B' | 'Retail';
  status: 'Aktif' | 'Nonaktif';
  createdAt: string;
}

export interface ProductItem {
  id: string;
  brandId: string;
  brandName: string;
  sku: string;
  skuCode?: string;
  category: string;
  description?: string;
  image?: string;
  isB2B?: number | boolean;
  createdAt?: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  level: number;
  parentId?: string | null;
  createdAt?: string;
  specSchema?: string | null;
}

export interface BatchSampleTag {
  tagNumber: string;
  pin: string;
}

export interface BatchTagRecord {
  id: string;
  batchId: string;
  tagNumber: string;
  pin: string;
  status: 'Tersedia' | 'Telah Digunakan' | string;
  project?: string | null;
  specs?: string | null;
  codeType?: string | null;
  warranty?: string | null;
  warrantyStartDate?: string | null;
  warrantyEndDate?: string | null;
  prodCode?: string | null;
  note?: string | null;
  allocatedAt?: string | null;
}

export interface BatchRecord {
  id: string;
  batchId: string;
  date: string;
  createdAt?: string;
  project?: string | null;
  sku: string;
  brand: string;
  qty: number;
  specs?: string | null;
  pinLength: number;
  pinFormat?: 'alphanumeric' | 'numeric' | string;
  status: 'Aktif' | 'Disuspend' | string;
  isB2B?: boolean | number;
  redirectUrl?: string;
  qrType?: 'dynamic' | 'static' | string;
  requirePin?: boolean;
  enableGps?: boolean;
  actualTagCount?: number;
  availableCount?: number;
  usedCount?: number;
  sampleTag?: BatchSampleTag | null;
  tags?: BatchTagRecord[] | null;
}

export interface BatchProjectSummary {
  name: string;
  count: number;
  specs?: string;
  codeType?: string;
  warranty?: string;
  warrantyStartDate?: string;
  warrantyEndDate?: string;
  prodCode?: string;
  note?: string;
  allocatedAt?: string;
  tagNumbers?: string[];
  tagIds?: string[];
  tags?: BatchTagRecord[];
}

export interface AuditLogChange {
  field: string;
  old: string;
  new: string;
}

export interface AuditLogItem {
  id: number | string;
  batchId: string;
  timestamp: string;
  user: string;
  reason: string;
  changes: AuditLogChange[];
}

export interface DashboardBrandStat {
  brand: string;
  batchCount: number;
  totalQty: number;
}

export interface DashboardStats {
  totalBatches: number;
  activeBatches: number;
  suspendedBatches: number;
  totalTags: number;
  b2bBatches?: number;
  retailBatches?: number;
  totalLogs?: number;
  totalProducts: number;
  totalBrands: number;
  activeBrands: number;
  totalScans: number;
  todayScans: number;
  distinctCities: number;
  totalScanPoints: number;
  validScans: number;
  brandStats?: DashboardBrandStat[];
  recentLogs?: AuditLogItem[];
  recentBatches?: BatchRecord[];
  timestamp?: string;
}

export interface ScanStats {
  totalLocations: number;
  totalScans: number;
  todayScans: number;
  valid: number;
  repeated: number;
  suspicious: number;
}

export interface NotificationItem {
  id: string;
  sourceId?: string;
  category: string;
  severity?: 'info' | 'warning' | 'critical' | string;
  audience?: string;
  brandName?: string | null;
  title: string;
  subtitle?: string;
  description?: string;
  timestamp?: string;
  timeAgo?: string;
  createdAtTs?: number;
  status?: string;
  isRead?: boolean;
  user?: {
    id?: string;
    name?: string;
    email?: string;
    username?: string;
    role?: string;
    avatar?: string | null;
  } | null;
  emailSent?: boolean | null;
  tempPassword?: string | null;
  batchId?: string | null;
  brand?: string | null;
  city?: string | null;
  province?: string | null;
  totalScans?: number | null;
  todayScans?: number | null;
  deviceInfo?: string | null;
  changes?: AuditLogChange[];
}

export interface NotificationsResponse {
  unreadCount: number;
  pendingResetCount?: number;
  importantCount?: number;
  counts: NotificationCounts;
  hasMore: boolean;
  roleScope?: NotificationRoleScope;
  notifications: NotificationItem[];
}

export interface ProjectAttributesResponse {
  materialSpecs: string[];
  warranties: WarrantyAttributeOption[];
}

export interface AuthMeResponse {
  authenticated?: boolean;
  user?: UserItem | null;
  csrfToken?: string;
  rbac?: RbacMatrix;
  matrix?: RbacMatrix;
  permissions?: string[];
  managedBrands?: string[];
}

export interface TagLayoutsResponse {
  templates?: TagLayoutTemplate[];
  activeTemplateId?: string | null;
}

export interface BatchTagsPageResponse {
  tags: BatchTagRecord[];
  total: number;
  availableCount?: number;
  usedCount?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

export interface BatchSummaryResponse {
  total?: number;
  totalTags?: number;
  available?: number;
  availableCount?: number;
  used?: number;
  usedCount?: number;
  batch?: BatchRecord;
  projects?: BatchProjectSummary[];
}

export interface SkuRelationalData {
  product?: ProductItem;
  brand?: BrandItem | null;
  owner?: UserItem | null;
  batches?: BatchRecord[];
  stats?: {
    totalBatches?: number;
    totalTags?: number;
    availableTags?: number;
    usedTags?: number;
    totalScans?: number;
  };
  [key: string]: unknown;
}
