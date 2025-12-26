// ============================================
// Appointment Service
// ============================================

import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  serverTimestamp,
  Firestore,
} from 'firebase/firestore';
import { db } from '../config';
import type { 
  Appointment, 
  ConsultationRecord, 
  AIConsultation,
  DoctorSchedule,
  ConsultationFeedback,
  SignedConsent,
} from '@pet-clinic/types';

// Helper to get db instance with null check
function getDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore not initialized. This function can only be called on the client side.');
  }
  return db;
}

const APPOINTMENTS_COLLECTION = 'appointments';
const CONSULTATIONS_COLLECTION = 'consultations';
const AI_CONSULTATIONS_COLLECTION = 'aiConsultations';
const SCHEDULES_COLLECTION = 'doctorSchedules';
const FEEDBACK_COLLECTION = 'feedback';
const CONSENTS_COLLECTION = 'signedConsents';

class AppointmentService {
  // Create appointment
  async createAppointment(data: Partial<Appointment>): Promise<string> {
    const appointmentRef = doc(collection(getDb(), APPOINTMENTS_COLLECTION));
    
    const appointmentData: Partial<Appointment> = {
      id: appointmentRef.id,
      status: 'pending_payment',
      paymentStatus: 'pending',
      symptomPhotos: [],
      isFollowUp: false,
      createdAt: Timestamp.now() as unknown as Appointment['createdAt'],
      updatedAt: Timestamp.now() as unknown as Appointment['updatedAt'],
      ...data,
    };

    await setDoc(appointmentRef, appointmentData);
    return appointmentRef.id;
  }

  // Get appointment by ID
  async getAppointmentById(appointmentId: string): Promise<Appointment | null> {
    const appointmentRef = doc(getDb(), APPOINTMENTS_COLLECTION, appointmentId);
    const snapshot = await getDoc(appointmentRef);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as Appointment;
  }

  // Get appointments for user
  async getAppointmentsByUser(userId: string): Promise<Appointment[]> {
    const q = query(
      collection(getDb(), APPOINTMENTS_COLLECTION),
      where('userId', '==', userId),
      orderBy('scheduledAt', 'desc')
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as Appointment);
  }

  // Get appointments for date range (admin calendar)
  async getAppointmentsByDateRange(
    startDate: Date,
    endDate: Date,
    doctorId?: string
  ): Promise<Appointment[]> {
    let q = query(
      collection(getDb(), APPOINTMENTS_COLLECTION),
      where('scheduledAt', '>=', Timestamp.fromDate(startDate)),
      where('scheduledAt', '<=', Timestamp.fromDate(endDate)),
      orderBy('scheduledAt', 'asc')
    );

    const snapshot = await getDocs(q);
    let appointments = snapshot.docs.map(doc => doc.data() as Appointment);

    if (doctorId) {
      appointments = appointments.filter(a => a.doctorId === doctorId);
    }

    return appointments;
  }

  // Update appointment status
  async updateAppointmentStatus(
    appointmentId: string, 
    status: Appointment['status']
  ): Promise<void> {
    const appointmentRef = doc(getDb(), APPOINTMENTS_COLLECTION, appointmentId);
    
    const updates: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };

    if (status === 'in_progress') {
      updates.startedAt = serverTimestamp();
    } else if (status === 'completed') {
      updates.completedAt = serverTimestamp();
    }

    await updateDoc(appointmentRef, updates);
  }

  // Create consultation record
  async createConsultationRecord(data: Partial<ConsultationRecord>): Promise<string> {
    const consultationRef = doc(collection(getDb(), CONSULTATIONS_COLLECTION));
    
    const consultationData: Partial<ConsultationRecord> = {
      id: consultationRef.id,
      testResults: [],
      consentSigned: false,
      createdAt: Timestamp.now() as unknown as ConsultationRecord['createdAt'],
      updatedAt: Timestamp.now() as unknown as ConsultationRecord['updatedAt'],
      ...data,
    };

    await setDoc(consultationRef, consultationData);
    return consultationRef.id;
  }

  // Update consultation record
  async updateConsultationRecord(
    consultationId: string, 
    data: Partial<ConsultationRecord>
  ): Promise<void> {
    const consultationRef = doc(getDb(), CONSULTATIONS_COLLECTION, consultationId);
    await updateDoc(consultationRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  // Create AI consultation session
  async createAIConsultation(userId: string, petId: string): Promise<string> {
    const aiConsultationRef = doc(collection(getDb(), AI_CONSULTATIONS_COLLECTION));
    
    const aiConsultationData: Partial<AIConsultation> = {
      id: aiConsultationRef.id,
      userId,
      petId,
      messages: [],
      messageCount: 0,
      limitReached: false,
      escalatedToHuman: false,
      sessionStartedAt: Timestamp.now() as unknown as AIConsultation['sessionStartedAt'],
      createdAt: Timestamp.now() as unknown as AIConsultation['createdAt'],
      updatedAt: Timestamp.now() as unknown as AIConsultation['updatedAt'],
    };

    await setDoc(aiConsultationRef, aiConsultationData);
    return aiConsultationRef.id;
  }

  // Add message to AI consultation
  async addAIConsultationMessage(
    consultationId: string,
    message: AIConsultation['messages'][0]
  ): Promise<void> {
    const consultationRef = doc(getDb(), AI_CONSULTATIONS_COLLECTION, consultationId);
    const snapshot = await getDoc(consultationRef);
    
    if (!snapshot.exists()) throw new Error('AI consultation not found');
    
    const consultation = snapshot.data() as AIConsultation;
    const messages = [...consultation.messages, message];
    const messageCount = messages.filter(m => m.role === 'user').length;
    
    // Rate limit: 10 messages per session
    const limitReached = messageCount >= 10;

    await updateDoc(consultationRef, {
      messages,
      messageCount,
      limitReached,
      updatedAt: serverTimestamp(),
    });
  }

  // Get doctor schedules
  async getDoctorSchedules(): Promise<DoctorSchedule[]> {
    const q = query(
      collection(getDb(), SCHEDULES_COLLECTION),
      where('isActive', '==', true)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as DoctorSchedule);
  }

  // Update doctor schedule
  async updateDoctorSchedule(
    scheduleId: string, 
    data: Partial<DoctorSchedule>
  ): Promise<void> {
    const scheduleRef = doc(getDb(), SCHEDULES_COLLECTION, scheduleId);
    await updateDoc(scheduleRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  // Submit feedback
  async submitFeedback(data: Partial<ConsultationFeedback>): Promise<string> {
    const feedbackRef = doc(collection(getDb(), FEEDBACK_COLLECTION));
    
    const feedbackData: Partial<ConsultationFeedback> = {
      id: feedbackRef.id,
      isTestimonial: false,
      hasConcerns: false,
      createdAt: Timestamp.now() as unknown as ConsultationFeedback['createdAt'],
      updatedAt: Timestamp.now() as unknown as ConsultationFeedback['updatedAt'],
      ...data,
    };

    await setDoc(feedbackRef, feedbackData);
    return feedbackRef.id;
  }

  // Sign consent form
  async signConsent(data: Partial<SignedConsent>): Promise<string> {
    const consentRef = doc(collection(getDb(), CONSENTS_COLLECTION));
    
    const consentData: Partial<SignedConsent> = {
      id: consentRef.id,
      signedAt: Timestamp.now() as unknown as SignedConsent['signedAt'],
      ...data,
    };

    await setDoc(consentRef, consentData);
    return consentRef.id;
  }
}

export const appointmentService = new AppointmentService();
