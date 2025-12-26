// ============================================
// Auth Context Provider
// Handles authentication state and session tracking
// ============================================

'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { User as FirebaseUser, onAuthStateChanged, Auth, UserCredential } from 'firebase/auth';
import { auth } from '../config';
import { authService } from '../services/auth';
import { userService } from '../services/user';
import type { User, UserSession, AuthProvider as AuthProviderType } from '@pet-clinic/types';

// Helper to safely get auth
function getAuthInstance(): Auth | null {
  return auth;
}

interface AuthContextType {
  // State
  firebaseUser: FirebaseUser | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  sessionId: string | null;
  
  // Auth methods
  sendOtp: (phoneNumber: string) => Promise<void>;
  verifyOtp: (otp: string) => Promise<FirebaseUser>;
  signInWithGoogle: () => Promise<UserCredential>;
  signOut: () => Promise<void>;
  
  // Profile methods
  createUserProfile: (data: Partial<User>) => Promise<void>;
  updateUserProfile: (data: Partial<User>) => Promise<void>;
  refreshUser: () => Promise<void>;
  
  // Session tracking
  getDeviceInfo: () => UserSession['deviceInfo'];
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Get client IP address (will be enriched server-side)
async function getClientIP(): Promise<string> {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip || 'unknown';
  } catch {
    return 'unknown';
  }
}

// Get device info from user agent
function getDeviceInfo(): UserSession['deviceInfo'] {
  if (typeof window === 'undefined') {
    return { userAgent: 'unknown', platform: 'unknown' };
  }
  
  const ua = navigator.userAgent;
  const platform = navigator.platform;
  
  // Parse browser
  let browser = 'unknown';
  if (ua.includes('Chrome')) browser = 'Chrome';
  else if (ua.includes('Firefox')) browser = 'Firefox';
  else if (ua.includes('Safari')) browser = 'Safari';
  else if (ua.includes('Edge')) browser = 'Edge';
  
  // Parse OS
  let os = 'unknown';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iOS') || ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  
  return { userAgent: ua, platform, browser, os };
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Fetch user profile from Firestore
  const fetchUserProfile = useCallback(async (uid: string) => {
    try {
      const userData = await userService.getUserById(uid);
      setUser(userData);
      return userData;
    } catch (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }
  }, []);

  // Start session tracking
  const startSession = useCallback(async (userId: string) => {
    try {
      const deviceInfo = getDeviceInfo();
      const ipAddress = await getClientIP();
      
      const newSessionId = await userService.logSessionStart(userId, deviceInfo, ipAddress);
      setSessionId(newSessionId);
      
      // Log login event
      await userService.logLoginEvent(
        userId,
        'login',
        ipAddress,
        deviceInfo.userAgent,
        { sessionId: newSessionId }
      );
      
      // Store session ID in localStorage for persistence
      if (typeof window !== 'undefined') {
        localStorage.setItem('currentSessionId', newSessionId);
      }
    } catch (error) {
      console.error('Error starting session:', error);
    }
  }, []);

  // End session tracking
  const endSession = useCallback(async (userId: string) => {
    try {
      const storedSessionId = sessionId || (typeof window !== 'undefined' ? localStorage.getItem('currentSessionId') : null);
      
      if (storedSessionId) {
        await userService.logSessionEnd(userId, storedSessionId);
        
        // Log logout event
        const deviceInfo = getDeviceInfo();
        const ipAddress = await getClientIP();
        await userService.logLoginEvent(
          userId,
          'logout',
          ipAddress,
          deviceInfo.userAgent,
          { sessionId: storedSessionId }
        );
        
        if (typeof window !== 'undefined') {
          localStorage.removeItem('currentSessionId');
        }
      }
    } catch (error) {
      console.error('Error ending session:', error);
    }
  }, [sessionId]);

  // Auth state listener
  useEffect(() => {
    const authInstance = getAuthInstance();
    if (!authInstance) {
      setIsLoading(false);
      return;
    }
    
    const unsubscribe = onAuthStateChanged(authInstance, async (fbUser) => {
      setFirebaseUser(fbUser);
      
      if (fbUser) {
        const userData = await fetchUserProfile(fbUser.uid);
        
        // Start session if user exists
        if (userData) {
          const existingSessionId = typeof window !== 'undefined' ? localStorage.getItem('currentSessionId') : null;
          if (!existingSessionId) {
            await startSession(fbUser.uid);
          } else {
            setSessionId(existingSessionId);
          }
        }
      } else {
        setUser(null);
        setSessionId(null);
      }
      
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [fetchUserProfile, startSession]);

  // Handle page unload to update session
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (firebaseUser && sessionId) {
        // Use navigator.sendBeacon for reliable delivery
        const data = JSON.stringify({ userId: firebaseUser.uid, sessionId });
        navigator.sendBeacon('/api/session/end', data);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
      return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }
  }, [firebaseUser, sessionId]);

  // Send OTP
  const sendOtp = useCallback(async (phoneNumber: string) => {
    await authService.sendOtp(phoneNumber);
    
    // Log OTP sent event (anonymous for now)
    if (user?.id) {
      const deviceInfo = getDeviceInfo();
      const ipAddress = await getClientIP();
      await userService.logLoginEvent(
        user.id,
        'otp_sent',
        ipAddress,
        deviceInfo.userAgent,
        { phoneNumber }
      );
    }
  }, [user]);

  // Verify OTP
  const verifyOtp = useCallback(async (otp: string): Promise<FirebaseUser> => {
    const result = await authService.verifyOtp(otp);
    return result.user;
  }, []);

  // Google Sign In
  const signInWithGoogle = useCallback(async (): Promise<UserCredential> => {
    const result = await authService.signInWithGoogle();
    return result;
  }, []);

  // Sign Out
  const signOut = useCallback(async () => {
    if (firebaseUser) {
      await endSession(firebaseUser.uid);
    }
    await authService.signOut();
    setUser(null);
    setSessionId(null);
  }, [firebaseUser, endSession]);

  // Create user profile
  const createUserProfile = useCallback(async (data: Partial<User>) => {
    if (!firebaseUser) throw new Error('Not authenticated');
    
    // Build user data, excluding any null/undefined values
    const userData: Partial<User> = {
      ...data,
      phoneVerified: !!firebaseUser.phoneNumber,
      emailVerified: firebaseUser.emailVerified,
    };
    
    // Only add email if it exists and is not empty
    if (firebaseUser.email && firebaseUser.email.trim() !== '') {
      userData.email = firebaseUser.email;
    }
    
    // Only add phone from firebaseUser if not already in data
    if (!data.phone && firebaseUser.phoneNumber) {
      userData.phone = firebaseUser.phoneNumber;
    }
    
    await userService.createUser(firebaseUser.uid, userData);
    
    await fetchUserProfile(firebaseUser.uid);
    await startSession(firebaseUser.uid);
  }, [firebaseUser, fetchUserProfile, startSession]);

  // Update user profile
  const updateUserProfile = useCallback(async (data: Partial<User>) => {
    if (!firebaseUser) throw new Error('Not authenticated');
    
    await userService.updateUser(firebaseUser.uid, data);
    await fetchUserProfile(firebaseUser.uid);
  }, [firebaseUser, fetchUserProfile]);

  // Refresh user
  const refreshUser = useCallback(async () => {
    if (firebaseUser) {
      await fetchUserProfile(firebaseUser.uid);
    }
  }, [firebaseUser, fetchUserProfile]);

  const value = useMemo(() => ({
    firebaseUser,
    user,
    isLoading,
    isAuthenticated: !!firebaseUser && !!user,
    sessionId,
    sendOtp,
    verifyOtp,
    signInWithGoogle,
    signOut,
    createUserProfile,
    updateUserProfile,
    refreshUser,
    getDeviceInfo,
  }), [
    firebaseUser,
    user,
    isLoading,
    sessionId,
    sendOtp,
    verifyOtp,
    signInWithGoogle,
    signOut,
    createUserProfile,
    updateUserProfile,
    refreshUser,
  ]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Hook for protected routes
export function useRequireAuth(redirectTo: string = '/login') {
  const { isAuthenticated, isLoading } = useAuth();
  
  useEffect(() => {
    if (!isLoading && !isAuthenticated && typeof window !== 'undefined') {
      window.location.href = redirectTo;
    }
  }, [isAuthenticated, isLoading, redirectTo]);
  
  return { isAuthenticated, isLoading };
}
