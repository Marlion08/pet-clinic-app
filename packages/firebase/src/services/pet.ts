// ============================================
// Pet Service
// ============================================

import {
  doc,
  collection,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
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
  Pet, 
  PetJournal, 
  PetVaccination, 
  WeightEntry,
  LostPetAlert,
  PetOfTheWeek 
} from '@pet-clinic/types';

// Helper to get db instance with null check
function getDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore not initialized. This function can only be called on the client side.');
  }
  return db;
}

const PETS_COLLECTION = 'pets';
const JOURNALS_COLLECTION = 'journals';

// Helper to remove undefined values
function removeUndefinedValues<T extends Record<string, unknown>>(obj: T): T {
  const result = {} as T;
  for (const key in obj) {
    const value = obj[key];
    if (value !== undefined) {
      if (Array.isArray(value)) {
        result[key] = value.filter(item => item !== undefined) as T[Extract<keyof T, string>];
      } else if (typeof value === 'object' && value !== null && !(value instanceof Timestamp)) {
        result[key] = removeUndefinedValues(value as Record<string, unknown>) as T[Extract<keyof T, string>];
      } else {
        result[key] = value;
      }
    }
  }
  return result;
}

class PetService {
  // Create pet
  async createPet(ownerId: string, data: Partial<Pet>): Promise<string> {
    const petRef = doc(collection(getDb(), PETS_COLLECTION));
    
    // Filter out undefined values from input data
    const cleanData = removeUndefinedValues(data as Record<string, unknown>);
    
    const petData: Partial<Pet> = {
      id: petRef.id,
      ownerId,
      photos: [],
      vaccinations: [],
      ailments: [],
      temperament: [],
      identificationPhotos: [],
      weightHistory: [],
      currentMedications: [],
      riskLevel: 'low',
      riskColorRing: 'green',
      isActive: true,
      isDeceased: false,
      isProfileComplete: false,
      sanitizedByAdmin: false,
      createdByAdmin: false,
      createdAt: Timestamp.now() as unknown as Pet['createdAt'],
      updatedAt: Timestamp.now() as unknown as Pet['updatedAt'],
      ...cleanData,
    };

    // Final cleanup to ensure no undefined values
    const finalData = removeUndefinedValues(petData as Record<string, unknown>);

    await setDoc(petRef, finalData);
    return petRef.id;
  }

  // Get pet by ID
  async getPetById(petId: string): Promise<Pet | null> {
    const petRef = doc(getDb(), PETS_COLLECTION, petId);
    const snapshot = await getDoc(petRef);
    
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, ...snapshot.data() } as Pet;
  }

  // Get pets by owner
  async getPetsByOwner(ownerId: string): Promise<Pet[]> {
    // Use simple where queries to avoid composite index requirement
    const q = query(
      collection(getDb(), PETS_COLLECTION),
      where('ownerId', '==', ownerId),
      where('isActive', '==', true)
    );

    const snapshot = await getDocs(q);
    const pets = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Pet));
    
    // Sort client-side to avoid composite index requirement
    return pets.sort((a, b) => {
      const aTime = (a.createdAt as any)?.toMillis?.() || 0;
      const bTime = (b.createdAt as any)?.toMillis?.() || 0;
      return bTime - aTime;
    });
  }

  // Update pet
  async updatePet(petId: string, data: Partial<Pet>): Promise<void> {
    const petRef = doc(getDb(), PETS_COLLECTION, petId);
    await updateDoc(petRef, {
      ...data,
      updatedAt: serverTimestamp(),
    });
  }

  // Add vaccination
  async addVaccination(petId: string, vaccination: PetVaccination): Promise<void> {
    const pet = await this.getPetById(petId);
    if (!pet) throw new Error('Pet not found');

    const vaccinations = [...pet.vaccinations, vaccination];
    await this.updatePet(petId, { 
      vaccinations,
      isVaccinated: true,
    });
  }

  // Add weight entry
  async addWeightEntry(petId: string, entry: WeightEntry): Promise<void> {
    const pet = await this.getPetById(petId);
    if (!pet) throw new Error('Pet not found');

    const weightHistory = [...pet.weightHistory, entry];
    await this.updatePet(petId, {
      weightHistory,
      currentWeight: entry.weight,
    });
  }

  // Update health score and risk
  async updateHealthStatus(
    petId: string, 
    healthScore: number, 
    riskLevel: Pet['riskLevel'],
    riskColorRing: Pet['riskColorRing']
  ): Promise<void> {
    await this.updatePet(petId, {
      healthScore,
      riskLevel,
      riskColorRing,
    });
  }

  // Mark profile complete
  async markProfileComplete(petId: string): Promise<void> {
    await this.updatePet(petId, {
      isProfileComplete: true,
      onboardingCompletedAt: Timestamp.now() as unknown as Pet['onboardingCompletedAt'],
    });
  }

  // Sanitize pet (admin verified)
  async sanitizePet(petId: string, adminId: string): Promise<void> {
    await this.updatePet(petId, {
      sanitizedByAdmin: true,
      sanitizedAt: Timestamp.now() as unknown as Pet['sanitizedAt'],
      sanitizedBy: adminId,
    });
  }

  // Create journal entry
  async createJournal(petId: string, ownerId: string, data: Partial<PetJournal>): Promise<string> {
    const journalRef = doc(collection(getDb(), PETS_COLLECTION, petId, JOURNALS_COLLECTION));
    
    const journalData: Partial<PetJournal> = {
      id: journalRef.id,
      petId,
      ownerId,
      photos: [],
      videos: [],
      createdAt: Timestamp.now() as unknown as PetJournal['createdAt'],
      updatedAt: Timestamp.now() as unknown as PetJournal['updatedAt'],
      ...data,
    };

    await setDoc(journalRef, journalData);
    return journalRef.id;
  }

  // Get journals for pet
  async getJournals(petId: string, limitCount: number = 20): Promise<PetJournal[]> {
    const q = query(
      collection(getDb(), PETS_COLLECTION, petId, JOURNALS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as PetJournal);
  }

  // Update journal with AI response
  async updateJournalWithAIResponse(
    petId: string, 
    journalId: string, 
    aiResponse: string,
    riskAssessment?: PetJournal['riskAssessment']
  ): Promise<void> {
    const journalRef = doc(getDb(), PETS_COLLECTION, petId, JOURNALS_COLLECTION, journalId);
    await updateDoc(journalRef, {
      aiResponse,
      riskAssessment,
      updatedAt: serverTimestamp(),
    });
  }

  // Create lost pet alert
  async createLostPetAlert(data: Partial<LostPetAlert>): Promise<string> {
    const alertRef = doc(collection(getDb(), 'lostPetAlerts'));
    
    const alertData: Partial<LostPetAlert> = {
      id: alertRef.id,
      status: 'active',
      photos: [],
      createdAt: Timestamp.now() as unknown as LostPetAlert['createdAt'],
      updatedAt: Timestamp.now() as unknown as LostPetAlert['updatedAt'],
      ...data,
    };

    await setDoc(alertRef, alertData);
    return alertRef.id;
  }

  // Get incomplete profiles (for admin reminders)
  async getIncompletePetProfiles(): Promise<Pet[]> {
    // Use simple where queries to avoid composite index requirement
    const q = query(
      collection(getDb(), PETS_COLLECTION),
      where('isProfileComplete', '==', false),
      where('isActive', '==', true)
    );

    const snapshot = await getDocs(q);
    const pets = snapshot.docs.map(doc => doc.data() as Pet);
    
    // Sort client-side
    return pets.sort((a, b) => {
      const aTime = (a.createdAt as any)?.toMillis?.() || 0;
      const bTime = (b.createdAt as any)?.toMillis?.() || 0;
      return bTime - aTime;
    });
  }

  // Mark pet as deceased
  async markDeceased(petId: string): Promise<void> {
    await this.updatePet(petId, {
      isDeceased: true,
      isActive: false,
      deceasedAt: Timestamp.now() as unknown as Pet['deceasedAt'],
    });
  }
}

export const petService = new PetService();
