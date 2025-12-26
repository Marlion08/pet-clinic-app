// ============================================
// Firebase Admin SDK Configuration
// For server-side operations (API routes, Cloud Functions)
// ============================================

import { initializeApp, getApps, cert, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';

let adminApp: App | undefined;
let adminAuth: Auth | undefined;
let adminDb: Firestore | undefined;
let adminStorage: Storage | undefined;

const initializeAdminApp = (): App => {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }

  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
    throw new Error('Firebase Admin SDK credentials not configured');
  }

  return initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey,
    }),
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });
};

export const getAdminApp = (): App => {
  if (!adminApp) {
    adminApp = initializeAdminApp();
  }
  return adminApp;
};

export const getAdminAuth = (): Auth => {
  if (!adminAuth) {
    adminAuth = getAuth(getAdminApp());
  }
  return adminAuth;
};

export const getAdminDb = (): Firestore => {
  if (!adminDb) {
    adminDb = getFirestore(getAdminApp());
  }
  return adminDb;
};

export const getAdminStorage = (): Storage => {
  if (!adminStorage) {
    adminStorage = getStorage(getAdminApp());
  }
  return adminStorage;
};

// Admin-specific operations
export const adminOperations = {
  // Create custom token for magic link sign-in
  async createCustomToken(uid: string, claims?: Record<string, unknown>): Promise<string> {
    return getAdminAuth().createCustomToken(uid, claims);
  },

  // Verify ID token from client
  async verifyIdToken(idToken: string) {
    return getAdminAuth().verifyIdToken(idToken);
  },

  // Get user by phone number
  async getUserByPhone(phoneNumber: string) {
    try {
      return await getAdminAuth().getUserByPhoneNumber(phoneNumber);
    } catch {
      return null;
    }
  },

  // Get user by email
  async getUserByEmail(email: string) {
    try {
      return await getAdminAuth().getUserByEmail(email);
    } catch {
      return null;
    }
  },

  // Create a new user (for admin-created users)
  async createUser(data: {
    email?: string;
    phoneNumber?: string;
    displayName?: string;
    password?: string;
  }) {
    return getAdminAuth().createUser(data);
  },

  // Update user
  async updateUser(uid: string, data: {
    email?: string;
    phoneNumber?: string;
    displayName?: string;
    disabled?: boolean;
  }) {
    return getAdminAuth().updateUser(uid, data);
  },

  // Set custom claims (for admin roles)
  async setCustomClaims(uid: string, claims: Record<string, unknown>) {
    return getAdminAuth().setCustomUserClaims(uid, claims);
  },

  // Generate email verification link
  async generateEmailVerificationLink(email: string) {
    return getAdminAuth().generateEmailVerificationLink(email);
  },

  // Generate password reset link
  async generatePasswordResetLink(email: string) {
    return getAdminAuth().generatePasswordResetLink(email);
  },

  // Generate sign-in with email link (magic link)
  async generateSignInWithEmailLink(email: string, actionCodeSettings: {
    url: string;
    handleCodeInApp: boolean;
  }) {
    return getAdminAuth().generateSignInWithEmailLink(email, actionCodeSettings);
  },
};

// Firestore admin operations
export const firestoreAdmin = {
  // Batch write
  async batchWrite(operations: Array<{
    type: 'set' | 'update' | 'delete';
    collection: string;
    docId: string;
    data?: Record<string, unknown>;
  }>) {
    const db = getAdminDb();
    const batch = db.batch();

    for (const op of operations) {
      const ref = db.collection(op.collection).doc(op.docId);
      switch (op.type) {
        case 'set':
          batch.set(ref, op.data!);
          break;
        case 'update':
          batch.update(ref, op.data!);
          break;
        case 'delete':
          batch.delete(ref);
          break;
      }
    }

    return batch.commit();
  },

  // Run transaction
  async runTransaction<T>(
    updateFunction: (transaction: FirebaseFirestore.Transaction) => Promise<T>
  ): Promise<T> {
    return getAdminDb().runTransaction(updateFunction);
  },
};
