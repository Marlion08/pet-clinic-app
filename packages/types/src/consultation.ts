// ============================================
// Consultation & Appointment Types
// ============================================

import type { Timestamp, MediaFile, RiskLevel } from './common';
import type { Pet } from './pet';

export type ConsultationType = 'ai' | 'online_video' | 'online_voice' | 'offline_booking' | 'offline_walkin';

export type AppointmentStatus = 
  | 'pending_payment'
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show'
  | 'rescheduled';

export type Appointment = {
  id: string;
  userId: string;
  petId: string;
  
  // Type & Status
  type: ConsultationType;
  status: AppointmentStatus;
  
  // Scheduling
  scheduledAt: Timestamp;
  duration: number; // in minutes
  slotId?: string;
  
  // Doctor Assignment
  doctorId?: string;
  doctorName?: string;
  
  // Problem Description
  chiefComplaint: string;
  symptoms?: string[];
  symptomPhotos: MediaFile[];
  additionalNotes?: string;
  
  // AI Pre-analysis
  aiPreAnalysis?: {
    possibleConditions: string[];
    urgencyLevel: RiskLevel;
    suggestedQuestions: string[];
  };
  
  // Video Call
  videoCallRoomId?: string;
  videoCallJoinUrl?: string;
  
  // Payment
  paymentStatus: 'pending' | 'paid' | 'refunded' | 'waived';
  paymentId?: string;
  amount?: number;
  
  // Follow-up
  isFollowUp: boolean;
  parentAppointmentId?: string;
  followUpRecommended?: boolean;
  followUpDate?: Timestamp;
  
  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
  startedAt?: Timestamp;
  completedAt?: Timestamp;
};

export type ConsultationRecord = {
  id: string;
  appointmentId: string;
  userId: string;
  petId: string;
  doctorId?: string;
  
  // Clinical Notes
  chiefComplaint: string;
  history: string;
  examination?: string;
  diagnosis?: string;
  differentialDiagnosis?: string[];
  
  // Vitals
  vitals?: {
    weight?: number;
    temperature?: number;
    heartRate?: number;
    respiratoryRate?: number;
  };
  
  // Prescription
  prescription?: Prescription;
  
  // Test Results
  testResults: TestResult[];
  
  // Advice
  dietAdvice?: string;
  medicineAdvice?: string;
  generalAdvice?: string;
  
  // AI Generated (doctor approves)
  aiGeneratedAdvice?: {
    diet: string;
    medicine: string;
    general: string;
    approved: boolean;
    approvedBy?: string;
    approvedAt?: Timestamp;
  };
  
  // Digital Consent
  consentFormId?: string;
  consentSigned: boolean;
  
  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type Prescription = {
  id: string;
  consultationId: string;
  
  medications: PrescriptionMedication[];
  
  // Validity
  validFrom: Timestamp;
  validUntil: Timestamp;
  
  // Doctor Info
  prescribedBy: string;
  doctorSignature?: string;
  
  // Store Integration
  storeLinks: string[];
  oneClickPurchaseEnabled: boolean;
  
  createdAt: Timestamp;
};

export type PrescriptionMedication = {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string; // oral, topical, injection, etc.
  instructions?: string;
  reminderEnabled: boolean;
};

export type TestResult = {
  id: string;
  consultationId: string;
  
  testName: string;
  testType: string;
  
  // Results
  resultFile?: MediaFile;
  resultText?: string;
  values?: TestResultValue[];
  
  // AI Interpretation
  aiInterpretation?: string;
  
  // Status
  status: 'pending' | 'completed' | 'reviewed';
  reviewedBy?: string;
  reviewedAt?: Timestamp;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type TestResultValue = {
  parameter: string;
  value: string;
  unit: string;
  normalRange: string;
  isAbnormal: boolean;
};

export type AIConsultation = {
  id: string;
  userId: string;
  petId: string;
  
  // Conversation
  messages: AIConsultationMessage[];
  
  // Rate Limiting
  messageCount: number;
  limitReached: boolean;
  
  // Escalation
  escalatedToHuman: boolean;
  escalationReason?: string;
  
  // Session
  sessionStartedAt: Timestamp;
  sessionEndedAt?: Timestamp;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type AIConsultationMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  contentType: 'text' | 'voice' | 'image';
  audioUrl?: string;
  imageUrls?: string[];
  timestamp: Timestamp;
};

export type DoctorSchedule = {
  id: string;
  doctorId: string;
  doctorName: string;
  
  // Working Hours
  workingDays: number[]; // 0-6, Sunday = 0
  slots: TimeSlot[];
  
  // Breaks & Holidays
  breaks: TimeSlot[];
  holidays: Timestamp[];
  
  // Consultation Types
  availableFor: ConsultationType[];
  
  isActive: boolean;
  updatedAt: Timestamp;
};

export type TimeSlot = {
  id: string;
  startTime: string; // HH:mm format
  endTime: string;
  maxBookings: number;
  currentBookings: number;
  isAvailable: boolean;
};

export type ClinicHoliday = {
  id: string;
  date: Timestamp;
  reason: string;
  isFullDay: boolean;
  affectedSlots?: string[];
  createdBy: string;
  createdAt: Timestamp;
};

export type ConsentForm = {
  id: string;
  type: 'procedure' | 'surgery' | 'anesthesia' | 'euthanasia' | 'general';
  title: string;
  content: string;
  version: string;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

export type SignedConsent = {
  id: string;
  formId: string;
  userId: string;
  petId: string;
  appointmentId?: string;
  
  signedAt: Timestamp;
  signatureData: string; // base64 signature image
  ipAddress: string;
  
  // Form snapshot at time of signing
  formSnapshot: {
    title: string;
    content: string;
    version: string;
  };
};

export type ConsultationFeedback = {
  id: string;
  consultationId: string;
  userId: string;
  
  // Ratings
  overallRating: number; // 1-5
  doctorRating?: number;
  staffRating?: number;
  facilityRating?: number;
  
  // Feedback
  comments?: string;
  
  // Testimonial
  isTestimonial: boolean;
  testimonialApproved?: boolean;
  testimonialVideo?: MediaFile;
  testimonialPhotos?: MediaFile[];
  
  // Concerns
  hasConcerns: boolean;
  concernDetails?: string;
  concernResolved?: boolean;
  
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
