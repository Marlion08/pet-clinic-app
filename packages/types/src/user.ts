// ============================================
// User Types
// ============================================

import type { Timestamp, GeoLocation, MediaFile, Language } from './common';

export type UserTag = 'guest' | 'online' | 'regular';

export type AuthProvider = 'phone' | 'google' | 'magic_link';

export type User = {
  id: string;
  // Basic Info
  name: string;
  email?: string;
  phone: string;
  photoUrl?: string;
  location?: GeoLocation;
  preferredLanguage: Language;
  
  // Initial pet info from registration
  petName?: string;
  
  // Tags & Status
  tag: UserTag;
  isActive: boolean;
  isBlocked: boolean;
  blockReason?: string;
  
  // Auth Info
  authProvider: AuthProvider;
  emailVerified: boolean;
  phoneVerified: boolean;
  
  // Referral
  referralCode: string;
  referredBy?: string;
  referralCount: number;
  
  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
  
  // Admin created (for walk-ins)
  createdByAdmin?: boolean;
  adminCreatorId?: string;
};

export type UserSession = {
  id: string;
  userId: string;
  deviceInfo: {
    userAgent: string;
    platform: string;
    browser?: string;
    os?: string;
  };
  ipAddress: string;
  startedAt: Timestamp;
  endedAt?: Timestamp;
  isActive: boolean;
  duration?: number; // in seconds
};

export type UserLoginLog = {
  id: string;
  userId: string;
  event: 'login' | 'logout' | 'password_reset' | 'magic_link_sent' | 'otp_sent' | 'failed_login';
  authProvider?: AuthProvider;
  ipAddress: string;
  userAgent: string;
  timestamp: Timestamp;
  metadata?: Record<string, unknown>;
};

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  permissions: AdminPermission[];
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
};

export type AdminRole = 'super_admin' | 'admin' | 'doctor' | 'staff' | 'receptionist';

export type AdminPermission = 
  | 'users:read' | 'users:write' | 'users:delete'
  | 'pets:read' | 'pets:write' | 'pets:delete'
  | 'appointments:read' | 'appointments:write' | 'appointments:delete'
  | 'consultations:read' | 'consultations:write'
  | 'store:read' | 'store:write' | 'store:delete'
  | 'inventory:read' | 'inventory:write'
  | 'orders:read' | 'orders:write' | 'orders:fulfill'
  | 'community:read' | 'community:moderate'
  | 'reports:read' | 'reports:generate'
  | 'settings:read' | 'settings:write'
  | 'staff:read' | 'staff:write';

export type UserEngagement = {
  userId: string;
  weeklyActiveMinutes: number;
  totalSessions: number;
  lastActiveAt: Timestamp;
  journalCount: number;
  consultationCount: number;
  purchaseCount: number;
  communityPostCount: number;
  badges: UserBadge[];
};

export type UserBadge = {
  id: string;
  type: BadgeType;
  awardedAt: Timestamp;
  metadata?: Record<string, unknown>;
};

export type BadgeType = 
  | 'super_pet_parent'
  | 'vaccination_champion'
  | 'journal_master'
  | 'community_helper'
  | 'loyal_customer'
  | 'early_adopter'
  | 'referral_star';
