// ============================================
// User Service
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
  startAfter,
  Timestamp,
  serverTimestamp,
  DocumentSnapshot,
  writeBatch,
  Firestore,
} from 'firebase/firestore';
import { sendSignInLinkToEmail, Auth } from 'firebase/auth';
import { db, auth } from '../config';
import type { User, UserTag, UserSession, UserLoginLog, UserEngagement, AuthProvider } from '@pet-clinic/types';

const USERS_COLLECTION = 'users';
const SESSIONS_COLLECTION = 'sessions';
const LOGIN_LOGS_COLLECTION = 'loginLogs';
const ENGAGEMENT_COLLECTION = 'engagement';

// Helper to get db instance with null check
function getDb(): Firestore {
  if (!db) {
    throw new Error('Firebase Firestore not initialized. This function can only be called on the client side.');
  }
  return db;
}

// Helper to get auth instance with null check  
function getAuth(): Auth {
  if (!auth) {
    throw new Error('Firebase Auth not initialized. This function can only be called on the client side.');
  }
  return auth;
}

class UserService {
  // Helper to remove undefined values from object (Firestore doesn't accept undefined)
  private removeUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
    return Object.fromEntries(
      Object.entries(obj).filter(([, value]) => value !== undefined)
    ) as Partial<T>;
  }

  // Create new user
  async createUser(userId: string, data: Partial<User>): Promise<void> {
    const userRef = doc(getDb(), USERS_COLLECTION, userId);
    
    // Remove undefined values from incoming data
    const cleanData = this.removeUndefined(data as Record<string, unknown>) as Partial<User>;
    
    const userData: Partial<User> = {
      id: userId,
      tag: 'guest',
      isActive: true,
      isBlocked: false,
      emailVerified: false,
      phoneVerified: !!cleanData.phone,
      referralCode: this.generateReferralCode(),
      referralCount: 0,
      preferredLanguage: 'en',
      createdAt: Timestamp.now() as unknown as User['createdAt'],
      updatedAt: Timestamp.now() as unknown as User['updatedAt'],
      ...cleanData,
    };

    // Final cleanup to ensure no undefined values
    const finalData = this.removeUndefined(userData as Record<string, unknown>);
    await setDoc(userRef, finalData);
  }

  // Get user by ID
  async getUserById(userId: string): Promise<User | null> {
    const userRef = doc(getDb(), USERS_COLLECTION, userId);
    const snapshot = await getDoc(userRef);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as User;
  }

  // Get user by phone
  async getUserByPhone(phone: string): Promise<User | null> {
    // Normalize phone number
    const normalizedPhone = phone.startsWith('+') ? phone : `+91${phone.replace(/\D/g, '')}`;
    
    const q = query(
      collection(getDb(), USERS_COLLECTION),
      where('phone', '==', normalizedPhone),
      limit(1)
    );
    
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return doc ? doc.data() as User : null;
  }

  // Get user by email
  async getUserByEmail(email: string): Promise<User | null> {
    if (!email || email.trim() === '') return null;
    
    const q = query(
      collection(getDb(), USERS_COLLECTION),
      where('email', '==', email.toLowerCase().trim()),
      limit(1)
    );
    
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return doc ? doc.data() as User : null;
  }

  // Check if user exists by phone or email
  async checkUserExists(phone?: string, email?: string): Promise<{
    exists: boolean;
    existingUser?: User;
    matchedOn?: 'phone' | 'email' | 'both';
  }> {
    let phoneMatch: User | null = null;
    let emailMatch: User | null = null;

    if (phone) {
      phoneMatch = await this.getUserByPhone(phone);
    }

    if (email) {
      emailMatch = await this.getUserByEmail(email);
    }

    if (phoneMatch && emailMatch) {
      return {
        exists: true,
        existingUser: phoneMatch, // Phone takes precedence
        matchedOn: phoneMatch.id === emailMatch.id ? 'both' : 'phone',
      };
    }

    if (phoneMatch) {
      return { exists: true, existingUser: phoneMatch, matchedOn: 'phone' };
    }

    if (emailMatch) {
      return { exists: true, existingUser: emailMatch, matchedOn: 'email' };
    }

    return { exists: false };
  }

  // Update user
  async updateUser(userId: string, data: Partial<User>): Promise<void> {
    const userRef = doc(getDb(), USERS_COLLECTION, userId);
    // Remove undefined values before updating
    const cleanData = this.removeUndefined(data as Record<string, unknown>);
    await updateDoc(userRef, {
      ...cleanData,
      updatedAt: serverTimestamp(),
    });
  }

  // Update user tag
  async updateUserTag(userId: string, tag: UserTag): Promise<void> {
    await this.updateUser(userId, { tag });
  }

  // Log session start
  async logSessionStart(userId: string, deviceInfo: UserSession['deviceInfo'], ipAddress: string): Promise<string> {
    const sessionRef = doc(collection(getDb(), USERS_COLLECTION, userId, SESSIONS_COLLECTION));
    
    const session: Partial<UserSession> = {
      id: sessionRef.id,
      userId,
      deviceInfo,
      ipAddress,
      startedAt: Timestamp.now() as unknown as UserSession['startedAt'],
      isActive: true,
    };

    await setDoc(sessionRef, session);
    return sessionRef.id;
  }

  // Log session end
  async logSessionEnd(userId: string, sessionId: string): Promise<void> {
    const sessionRef = doc(getDb(), USERS_COLLECTION, userId, SESSIONS_COLLECTION, sessionId);
    const snapshot = await getDoc(sessionRef);
    
    if (snapshot.exists()) {
      const session = snapshot.data() as UserSession;
      const startTime = (session.startedAt as unknown as Timestamp).toMillis();
      const duration = Math.floor((Date.now() - startTime) / 1000);
      
      await updateDoc(sessionRef, {
        endedAt: serverTimestamp(),
        isActive: false,
        duration,
      });
    }
  }

  // Log login event
  async logLoginEvent(
    userId: string,
    event: UserLoginLog['event'],
    ipAddress: string,
    userAgent: string,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    const logRef = doc(collection(getDb(), USERS_COLLECTION, userId, LOGIN_LOGS_COLLECTION));
    
    const log: Partial<UserLoginLog> = {
      id: logRef.id,
      userId,
      event,
      ipAddress,
      userAgent,
      timestamp: Timestamp.now() as unknown as UserLoginLog['timestamp'],
      metadata,
    };

    await setDoc(logRef, log);

    // Update last login if it's a login event
    if (event === 'login') {
      await this.updateUser(userId, {
        lastLoginAt: Timestamp.now() as unknown as User['lastLoginAt'],
      });
    }
  }

  // Get users by tag (for admin)
  async getUsersByTag(
    tag: UserTag,
    pageSize: number = 20,
    lastDoc?: DocumentSnapshot
  ): Promise<{ users: User[]; lastDoc: DocumentSnapshot | null }> {
    let q = query(
      collection(getDb(), USERS_COLLECTION),
      where('tag', '==', tag),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }

    const snapshot = await getDocs(q);
    const users = snapshot.docs.map(doc => doc.data() as User);
    const newLastDoc = snapshot.docs[snapshot.docs.length - 1] || null;

    return { users, lastDoc: newLastDoc };
  }

  // Get user engagement
  async getUserEngagement(userId: string): Promise<UserEngagement | null> {
    const ref = doc(getDb(), USERS_COLLECTION, userId, ENGAGEMENT_COLLECTION, 'stats');
    const snapshot = await getDoc(ref);
    
    if (!snapshot.exists()) return null;
    return snapshot.data() as UserEngagement;
  }

  // ============================================
  // Admin Operations
  // ============================================

  // Get all users with pagination (for admin)
  async getAllUsers(
    pageSize: number = 20,
    lastDoc?: DocumentSnapshot,
    filters?: {
      tag?: UserTag;
      isActive?: boolean;
      createdByAdmin?: boolean;
      searchTerm?: string;
    }
  ): Promise<{ users: User[]; lastDoc: DocumentSnapshot | null; total: number }> {
    let q = query(
      collection(getDb(), USERS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(pageSize)
    );

    if (filters?.tag) {
      q = query(q, where('tag', '==', filters.tag));
    }

    if (filters?.isActive !== undefined) {
      q = query(q, where('isActive', '==', filters.isActive));
    }

    if (filters?.createdByAdmin !== undefined) {
      q = query(q, where('createdByAdmin', '==', filters.createdByAdmin));
    }

    if (lastDoc) {
      q = query(q, startAfter(lastDoc));
    }

    const snapshot = await getDocs(q);
    const users = snapshot.docs.map(doc => doc.data() as User);
    const newLastDoc = snapshot.docs[snapshot.docs.length - 1] || null;

    // Get total count (simplified - in production use aggregation)
    const totalSnapshot = await getDocs(collection(getDb(), USERS_COLLECTION));
    const total = totalSnapshot.size;

    return { users, lastDoc: newLastDoc, total };
  }

  // Create user by admin (for walk-ins)
  async createUserByAdmin(
    data: {
      name: string;
      phone: string;
      email?: string;
      location?: User['location'];
      petName?: string; // Will be used to create initial pet
    },
    adminId: string
  ): Promise<{ userId: string; magicLinkSent: boolean; isExisting?: boolean }> {
    // Check for existing user with same phone or email
    const existingCheck = await this.checkUserExists(data.phone, data.email);
    
    if (existingCheck.exists) {
      const matchedOn = existingCheck.matchedOn;
      const identifier = matchedOn === 'email' ? data.email : data.phone;
      throw new Error(
        `User already exists with this ${matchedOn}${matchedOn === 'both' ? ' (phone & email)' : ''}: ${identifier}. ` +
        `User ID: ${existingCheck.existingUser?.id?.slice(0, 8)}...`
      );
    }

    // Generate a unique user ID
    const userId = `admin_created_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const userRef = doc(getDb(), USERS_COLLECTION, userId);
    
    const userData: Record<string, unknown> = {
      id: userId,
      name: data.name,
      phone: data.phone.startsWith('+') ? data.phone : `+91${data.phone}`,
      tag: 'regular', // Admin-created users are regular clients
      isActive: true,
      isBlocked: false,
      phoneVerified: false,
      emailVerified: false,
      authProvider: 'magic_link' as AuthProvider,
      referralCode: this.generateReferralCode(),
      referralCount: 0,
      preferredLanguage: 'en',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      createdByAdmin: true,
      adminCreatorId: adminId,
    };

    // Only add optional fields if they have values
    if (data.email && data.email.trim() !== '') {
      userData.email = data.email.trim();
    }
    if (data.location) {
      userData.location = data.location;
    }

    await setDoc(userRef, userData);

    // Send magic link if email provided
    let magicLinkSent = false;
    if (data.email && data.email.trim() !== '') {
      try {
        await this.sendMagicLinkToUser(data.email.trim(), userId);
        magicLinkSent = true;
        console.log('Magic link sent successfully to:', data.email);
      } catch (error) {
        console.error('Error sending magic link:', error);
        // Don't throw - user is still created, just magic link failed
        // This typically happens when domain is not authorized in Firebase
      }
    }

    return { userId, magicLinkSent };
  }

  // Send magic link to user
  async sendMagicLinkToUser(email: string, userId?: string): Promise<void> {
    const baseUrl = process.env.NEXT_PUBLIC_USER_APP_URL || 'http://localhost:3000';
    const redirectUrl = userId 
      ? `${baseUrl}/magic-link?userId=${userId}`
      : `${baseUrl}/magic-link`;

    const actionCodeSettings = {
      url: redirectUrl,
      handleCodeInApp: true,
    };

    await sendSignInLinkToEmail(getAuth(), email, actionCodeSettings);
  }

  // Update user tag (for upgrading guests to online/regular)
  async upgradeUserTag(userId: string, newTag: UserTag, reason?: string): Promise<void> {
    const userRef = doc(getDb(), USERS_COLLECTION, userId);
    
    await updateDoc(userRef, {
      tag: newTag,
      updatedAt: serverTimestamp(),
      tagUpgradeHistory: {
        previousTag: (await getDoc(userRef)).data()?.tag,
        newTag,
        reason,
        upgradedAt: Timestamp.now(),
      },
    });
  }

  // Block/Unblock user
  async setUserBlockStatus(userId: string, isBlocked: boolean, reason?: string): Promise<void> {
    await this.updateUser(userId, {
      isBlocked,
      blockReason: isBlocked ? reason : undefined,
    });
  }

  // Delete user (soft delete by deactivating)
  async deactivateUser(userId: string): Promise<void> {
    await this.updateUser(userId, { isActive: false });
  }

  // Get user login logs (for admin)
  async getUserLoginLogs(
    userId: string,
    pageSize: number = 50
  ): Promise<UserLoginLog[]> {
    const q = query(
      collection(getDb(), USERS_COLLECTION, userId, LOGIN_LOGS_COLLECTION),
      orderBy('timestamp', 'desc'),
      limit(pageSize)
    );

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as UserLoginLog);
  }

  // Get user sessions (for admin)
  async getUserSessions(
    userId: string,
    activeOnly: boolean = false,
    pageSize: number = 50
  ): Promise<UserSession[]> {
    let q = query(
      collection(getDb(), USERS_COLLECTION, userId, SESSIONS_COLLECTION),
      orderBy('startedAt', 'desc'),
      limit(pageSize)
    );

    if (activeOnly) {
      q = query(q, where('isActive', '==', true));
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data() as UserSession);
  }

  // Get users stats for dashboard
  async getUserStats(): Promise<{
    total: number;
    guests: number;
    online: number;
    regular: number;
    adminCreated: number;
    activeToday: number;
  }> {
    const allUsersSnapshot = await getDocs(collection(getDb(), USERS_COLLECTION));
    const users = allUsersSnapshot.docs.map(doc => doc.data() as User);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayTimestamp = Timestamp.fromDate(today);

    return {
      total: users.length,
      guests: users.filter(u => u.tag === 'guest').length,
      online: users.filter(u => u.tag === 'online').length,
      regular: users.filter(u => u.tag === 'regular').length,
      adminCreated: users.filter(u => u.createdByAdmin).length,
      activeToday: users.filter(u => {
        if (!u.lastLoginAt) return false;
        const loginTime = u.lastLoginAt as unknown as Timestamp;
        return loginTime.seconds >= todayTimestamp.seconds;
      }).length,
    };
  }

  // Bulk operations
  async bulkUpdateUserTags(userIds: string[], newTag: UserTag): Promise<void> {
    const batch = writeBatch(getDb());
    
    for (const userId of userIds) {
      const userRef = doc(getDb(), USERS_COLLECTION, userId);
      batch.update(userRef, {
        tag: newTag,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  }

  // Search users by various fields
  async searchUsers(searchTerm: string, limit_count: number = 20): Promise<User[]> {
    // Search by phone
    const phoneQuery = query(
      collection(getDb(), USERS_COLLECTION),
      where('phone', '>=', searchTerm),
      where('phone', '<=', searchTerm + '\uf8ff'),
      limit(limit_count)
    );

    const phoneResults = await getDocs(phoneQuery);
    
    // Search by email
    const emailQuery = query(
      collection(getDb(), USERS_COLLECTION),
      where('email', '>=', searchTerm.toLowerCase()),
      where('email', '<=', searchTerm.toLowerCase() + '\uf8ff'),
      limit(limit_count)
    );

    const emailResults = await getDocs(emailQuery);

    // Combine and deduplicate
    const userMap = new Map<string, User>();
    phoneResults.docs.forEach(doc => userMap.set(doc.id, doc.data() as User));
    emailResults.docs.forEach(doc => userMap.set(doc.id, doc.data() as User));

    return Array.from(userMap.values());
  }

  // Generate referral code
  private generateReferralCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = 'SS';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
}

export const userService = new UserService();
