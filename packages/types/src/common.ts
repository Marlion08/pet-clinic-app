// ============================================
// Common Types
// ============================================

export type Timestamp = {
  seconds: number;
  nanoseconds: number;
};

export type GeoLocation = {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
};

export type Language = 'en' | 'ta';

export type MediaFile = {
  id: string;
  url: string;
  thumbnailUrl?: string;
  type: 'image' | 'video' | 'document';
  mimeType: string;
  size: number;
  uploadedAt: Timestamp;
};

export type AuditLog = {
  action: string;
  performedBy: string;
  performedAt: Timestamp;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
};

export type PaginatedResponse<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  cursor?: string;
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};

export type RiskLevel = 'low' | 'mild' | 'moderate' | 'high' | 'critical';

export type RiskColorRing = 'green' | 'yellow' | 'orange' | 'red';
