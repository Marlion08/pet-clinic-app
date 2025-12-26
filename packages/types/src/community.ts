// ============================================
// Community Types
// ============================================

import type { Timestamp, MediaFile } from './common';

export type PostType = 
  | 'moment'      // cute/fun moments
  | 'help_request'
  | 'help_offer'
  | 'adoption'
  | 'mating'
  | 'lost_pet'
  | 'found_pet'
  | 'rescue'
  | 'tip'
  | 'announcement' // admin only
  | 'featured';    // pet of the week

export type Post = {
  id: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  
  // Content
  type: PostType;
  title?: string;
  content: string;
  
  // Media
  photos: MediaFile[];
  videos: MediaFile[];
  
  // Pet Reference
  petId?: string;
  petName?: string;
  petPhoto?: string;
  
  // Location (for lost/found/rescue)
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  
  // Engagement
  likeCount: number;
  commentCount: number;
  shareCount: number;
  
  // For adoption/mating
  adoptionDetails?: AdoptionDetails;
  matingDetails?: MatingDetails;
  
  // For rescue fundraising
  fundraisingDetails?: FundraisingDetails;
  
  // Status
  isActive: boolean;
  isPinned: boolean;
  isFeatured: boolean;
  
  // Moderation
  isApproved: boolean;
  isFlagged: boolean;
  flagReason?: string;
  moderatedBy?: string;
  moderatedAt?: Timestamp;
  
  // Admin post
  isAdminPost: boolean;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type AdoptionDetails = {
  petCategory: string;
  breed?: string;
  age?: string;
  gender?: string;
  isVaccinated?: boolean;
  adoptionFee?: number;
  requirements?: string;
  status: 'available' | 'pending' | 'adopted' | 'cancelled';
};

export type MatingDetails = {
  petCategory: string;
  breed: string;
  gender: string;
  age: string;
  pedigree?: boolean;
  healthCertified?: boolean;
  requirements?: string;
  status: 'looking' | 'found' | 'cancelled';
};

export type FundraisingDetails = {
  targetAmount: number;
  raisedAmount: number;
  donorCount: number;
  
  // Rescue info
  rescueDescription: string;
  estimatedCosts: {
    item: string;
    amount: number;
  }[];
  
  // Clinic redemption only
  redeemableAtClinic: boolean;
  clinicRedemptionCode?: string;
  
  status: 'active' | 'goal_reached' | 'closed' | 'redeemed';
  
  expiresAt?: Timestamp;
};

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  
  content: string;
  
  // Reply
  parentCommentId?: string;
  replyCount: number;
  
  // Engagement
  likeCount: number;
  
  // Moderation
  isApproved: boolean;
  isFlagged: boolean;
  flagReason?: string;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type Like = {
  id: string;
  targetType: 'post' | 'comment';
  targetId: string;
  userId: string;
  createdAt: Timestamp;
};

export type CommunityReport = {
  id: string;
  
  targetType: 'post' | 'comment' | 'user';
  targetId: string;
  
  reporterId: string;
  reason: 'spam' | 'inappropriate' | 'harassment' | 'misinformation' | 'other';
  details?: string;
  
  status: 'pending' | 'reviewed' | 'action_taken' | 'dismissed';
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  actionTaken?: string;
  
  createdAt: Timestamp;
};

export type UserBan = {
  id: string;
  userId: string;
  
  reason: string;
  bannedBy: string;
  
  isPermanent: boolean;
  expiresAt?: Timestamp;
  
  createdAt: Timestamp;
  liftedAt?: Timestamp;
  liftedBy?: string;
};

export type LiveStream = {
  id: string;
  title: string;
  description?: string;
  
  streamUrl: string;
  thumbnailUrl?: string;
  
  type: 'hostel' | 'event' | 'other';
  
  isLive: boolean;
  viewerCount: number;
  
  scheduledAt?: Timestamp;
  startedAt?: Timestamp;
  endedAt?: Timestamp;
  
  createdBy: string;
  createdAt: Timestamp;
};

export type Donation = {
  id: string;
  
  fundraisingPostId: string;
  donorId: string;
  donorName: string;
  isAnonymous: boolean;
  
  amount: number;
  
  paymentId: string;
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  
  message?: string;
  
  createdAt: Timestamp;
};

export type PetMemorial = {
  id: string;
  petId: string;
  ownerId: string;
  
  petName: string;
  petPhoto?: MediaFile;
  
  birthDate?: Timestamp;
  deathDate: Timestamp;
  
  tribute: string;
  photos: MediaFile[];
  
  // Death certificate
  deathCertificateId?: string;
  deathCertificateUrl?: string;
  
  isPublic: boolean;
  
  // Tributes from others
  tributeCount: number;
  candleCount: number;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
