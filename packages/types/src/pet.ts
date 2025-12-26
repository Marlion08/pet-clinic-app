// ============================================
// Pet Types
// ============================================

import type { Timestamp, MediaFile, RiskLevel, RiskColorRing } from './common';

export type PetCategory = 'dog' | 'cat' | 'bird' | 'rabbit' | 'hamster' | 'fish' | 'reptile' | 'other';

export type PetGender = 'male' | 'female';

export type NeuteringStatus = 'neutered' | 'not_neutered' | 'unknown';

export type AgeAccuracy = 'exact' | 'approximate';

export type Pet = {
  id: string;
  ownerId: string;
  
  // Basic Info (Points 1-6 from onboarding)
  name: string;
  category: PetCategory;
  breed: string;
  isMixedBreed: boolean;
  mixedBreedDetails?: string;
  
  // Photos
  photos: MediaFile[];
  profilePhoto?: MediaFile;
  
  // Age & DOB
  dateOfBirth?: Timestamp;
  ageInMonths?: number;
  ageAccuracy: AgeAccuracy;
  
  // Gender & Reproduction
  gender: PetGender;
  neuteringStatus: NeuteringStatus;
  pregnancyCount?: number; // for females
  
  // Vaccination
  isVaccinated: boolean;
  vaccinations: PetVaccination[];
  vaccineType?: string;          // Quick access to primary vaccine type
  nextVaccineDate?: Timestamp;   // Quick access to next due date
  
  // AI-Driven Onboarding Data
  medicalHistory?: string;
  medicalHistoryAudio?: MediaFile;
  ailments: string[];
  temperament: string[];
  
  // Identification
  identificationMarks?: string;
  identificationPhotos: MediaFile[];
  microchipId?: string;
  
  // Diet & Health
  currentWeight?: number; // in kg
  weightHistory: WeightEntry[];
  diet: PetDiet;
  currentMedications: PetMedication[];
  
  // Health Score & Risk
  healthScore?: number; // 0-100, AI generated
  riskLevel: RiskLevel;
  riskColorRing: RiskColorRing;
  
  // Status
  isActive: boolean;
  isDeceased: boolean;
  deceasedAt?: Timestamp;
  
  // Admin Data
  isProfileComplete: boolean;
  onboardingCompletedAt?: Timestamp;
  sanitizedByAdmin: boolean;
  sanitizedAt?: Timestamp;
  sanitizedBy?: string;
  
  // Created Info
  createdByAdmin: boolean;
  adminCreatorId?: string;
  
  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type PetVaccination = {
  id: string;
  vaccineName: string;
  vaccineType: string;
  administeredAt: Timestamp;
  nextDueDate?: Timestamp;
  administeredBy?: string;
  batchNumber?: string;
  notes?: string;
};

export type WeightEntry = {
  weight: number; // in kg
  recordedAt: Timestamp;
  recordedBy?: string;
  notes?: string;
};

export type PetDiet = {
  foodType: 'dry' | 'wet' | 'raw' | 'homemade' | 'mixed';
  brands: string[];
  feedingFrequency: number; // times per day
  portionSize?: string;
  supplements: string[];
  restrictions?: string[];
  aiRecommendations?: DietRecommendation;
};

export type DietRecommendation = {
  idealPortionSize: string;
  recommendedFoods: string[];
  recommendedSupplements: string[];
  storeProductLinks: string[];
  generatedAt: Timestamp;
};

export type PetMedication = {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  startDate: Timestamp;
  endDate?: Timestamp;
  prescribedBy?: string;
  notes?: string;
  reminderEnabled: boolean;
};

export type PetJournal = {
  id: string;
  petId: string;
  ownerId: string;
  
  // Content
  content: string;
  contentAudio?: MediaFile;
  photos: MediaFile[];
  videos: MediaFile[];
  
  // AI Analysis
  aiResponse?: string;
  riskAssessment?: {
    level: RiskLevel;
    concerns: string[];
    recommendations: string[];
  };
  
  // Metadata
  mood?: 'happy' | 'normal' | 'sad' | 'sick' | 'playful';
  activityLevel?: 'low' | 'normal' | 'high';
  
  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type PetOfTheWeek = {
  id: string;
  petId: string;
  ownerId: string;
  weekStartDate: Timestamp;
  weekEndDate: Timestamp;
  featuredPhoto: MediaFile;
  avatar3dUrl?: string;
  prize?: string;
  isActive: boolean;
};

export type LostPetAlert = {
  id: string;
  petId: string;
  ownerId: string;
  
  status: 'active' | 'found' | 'cancelled';
  
  lastSeenLocation: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  lastSeenAt: Timestamp;
  
  description: string;
  contactPhone: string;
  reward?: string;
  
  photos: MediaFile[];
  identificationMarks?: string;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
  resolvedAt?: Timestamp;
};

export type BreedHealthAlert = {
  id: string;
  breed: string;
  category: PetCategory;
  condition: string;
  description: string;
  riskLevel: RiskLevel;
  ageRange?: { min: number; max: number }; // in months
  preventionTips: string[];
  isActive: boolean;
};
