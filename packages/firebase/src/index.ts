// ============================================
// Firebase Client SDK Configuration & Services
// ============================================

export { app, auth, db, storage, getDb, getAuthInstance } from './config';
export { authService, isSignInWithEmailLink } from './services/auth';
export { userService } from './services/user';
export { petService } from './services/pet';
export { appointmentService } from './services/appointment';
export { storeService } from './services/store';
export { communityService } from './services/community';

// Storage exports
export { ref, uploadBytes, getDownloadURL } from 'firebase/storage';

// Contexts and Hooks
export { 
  AuthProvider, 
  useAuth, 
  useRequireAuth,
  AdminAuthProvider,
  useAdminAuth,
  useRequireAdminAuth,
} from './contexts';

// Re-export types for convenience
export type { User as FirebaseUser } from 'firebase/auth';

// Re-export Firestore functions for convenience
export {
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  addDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
export type {
  QueryDocumentSnapshot,
  DocumentData,
  Firestore,
} from 'firebase/firestore';
