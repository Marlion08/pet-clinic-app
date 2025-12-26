// ============================================
// Admin Auth Context Provider
// Handles admin authentication with hardcoded credentials
// and Firestore-backed admin user management
// ============================================

'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { doc, getDoc, setDoc, updateDoc, Timestamp, Firestore } from 'firebase/firestore';
import { db } from '../config';
import type { AdminUser, AdminRole, AdminPermission } from '@pet-clinic/types';

// Helper to safely get db
function getDbInstance(): Firestore | null {
  return db;
}

// Hardcoded admin credentials (as per requirements)
const ADMIN_CREDENTIALS = {
  'admin@sspetclinic.com': {
    password: 'admin123',
    role: 'super_admin' as AdminRole,
    name: 'Super Admin',
  },
  'doctor@sspetclinic.com': {
    password: 'doctor123',
    role: 'doctor' as AdminRole,
    name: 'Dr. Veterinarian',
  },
  'staff@sspetclinic.com': {
    password: 'staff123',
    role: 'staff' as AdminRole,
    name: 'Staff Member',
  },
  'receptionist@sspetclinic.com': {
    password: 'reception123',
    role: 'receptionist' as AdminRole,
    name: 'Receptionist',
  },
};

// Role-based permissions
const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    'users:read', 'users:write', 'users:delete',
    'pets:read', 'pets:write', 'pets:delete',
    'appointments:read', 'appointments:write', 'appointments:delete',
    'consultations:read', 'consultations:write',
    'store:read', 'store:write', 'store:delete',
    'inventory:read', 'inventory:write',
    'orders:read', 'orders:write', 'orders:fulfill',
    'community:read', 'community:moderate',
    'reports:read', 'reports:generate',
    'settings:read', 'settings:write',
    'staff:read', 'staff:write',
  ],
  admin: [
    'users:read', 'users:write',
    'pets:read', 'pets:write',
    'appointments:read', 'appointments:write',
    'consultations:read', 'consultations:write',
    'store:read', 'store:write',
    'inventory:read', 'inventory:write',
    'orders:read', 'orders:write', 'orders:fulfill',
    'community:read', 'community:moderate',
    'reports:read', 'reports:generate',
    'settings:read',
    'staff:read',
  ],
  doctor: [
    'users:read',
    'pets:read', 'pets:write',
    'appointments:read', 'appointments:write',
    'consultations:read', 'consultations:write',
    'community:read',
    'reports:read',
  ],
  staff: [
    'users:read',
    'pets:read',
    'appointments:read', 'appointments:write',
    'store:read',
    'inventory:read',
    'orders:read', 'orders:write', 'orders:fulfill',
    'community:read',
  ],
  receptionist: [
    'users:read', 'users:write',
    'pets:read', 'pets:write',
    'appointments:read', 'appointments:write',
    'orders:read',
  ],
};

interface AdminAuthContextType {
  admin: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  hasPermission: (permission: AdminPermission) => boolean;
  hasAnyPermission: (permissions: AdminPermission[]) => boolean;
}

const AdminAuthContext = createContext<AdminAuthContextType | undefined>(undefined);

interface AdminAuthProviderProps {
  children: React.ReactNode;
}

export function AdminAuthProvider({ children }: AdminAuthProviderProps) {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for existing session on mount
  useEffect(() => {
    const checkSession = async () => {
      try {
        const dbInstance = getDbInstance();
        if (typeof window !== 'undefined' && dbInstance) {
          const storedAdminId = localStorage.getItem('adminSessionId');
          if (storedAdminId) {
            const adminDoc = await getDoc(doc(dbInstance, 'adminUsers', storedAdminId));
            if (adminDoc.exists()) {
              const adminData = adminDoc.data() as AdminUser;
              if (adminData.isActive) {
                setAdmin(adminData);
              } else {
                localStorage.removeItem('adminSessionId');
              }
            }
          }
        }
      } catch (error) {
        console.error('Error checking admin session:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkSession();
  }, []);

  // Login
  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    const credentials = ADMIN_CREDENTIALS[email as keyof typeof ADMIN_CREDENTIALS];
    
    if (!credentials || credentials.password !== password) {
      return false;
    }

    const dbInstance = getDbInstance();
    if (!dbInstance) {
      console.error('Firestore not initialized');
      return false;
    }

    try {
      // Generate a unique admin ID from email
      const adminId = email.replace(/[^a-zA-Z0-9]/g, '_');
      const adminRef = doc(dbInstance, 'adminUsers', adminId);
      
      // Check if admin exists in Firestore
      const existingAdmin = await getDoc(adminRef);
      
      const now = Timestamp.now();
      let adminData: AdminUser;

      if (existingAdmin.exists()) {
        // Update last login
        await updateDoc(adminRef, {
          lastLoginAt: now,
          updatedAt: now,
        });
        adminData = {
          ...existingAdmin.data() as AdminUser,
          lastLoginAt: now as unknown as AdminUser['lastLoginAt'],
        };
      } else {
        // Create admin record
        adminData = {
          id: adminId,
          name: credentials.name,
          email,
          role: credentials.role,
          permissions: ROLE_PERMISSIONS[credentials.role],
          isActive: true,
          createdAt: now as unknown as AdminUser['createdAt'],
          updatedAt: now as unknown as AdminUser['updatedAt'],
          lastLoginAt: now as unknown as AdminUser['lastLoginAt'],
        };
        await setDoc(adminRef, adminData);
      }

      setAdmin(adminData);
      
      if (typeof window !== 'undefined') {
        localStorage.setItem('adminSessionId', adminId);
      }

      return true;
    } catch (error) {
      console.error('Error during admin login:', error);
      return false;
    }
  }, []);

  // Logout
  const logout = useCallback(() => {
    setAdmin(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('adminSessionId');
    }
  }, []);

  // Check permission
  const hasPermission = useCallback((permission: AdminPermission): boolean => {
    if (!admin) return false;
    return admin.permissions.includes(permission);
  }, [admin]);

  // Check any permission
  const hasAnyPermission = useCallback((permissions: AdminPermission[]): boolean => {
    if (!admin) return false;
    return permissions.some(p => admin.permissions.includes(p));
  }, [admin]);

  const value = useMemo(() => ({
    admin,
    isLoading,
    isAuthenticated: !!admin,
    login,
    logout,
    hasPermission,
    hasAnyPermission,
  }), [admin, isLoading, login, logout, hasPermission, hasAnyPermission]);

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (context === undefined) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
}

// Hook for protected admin routes
export function useRequireAdminAuth(requiredPermission?: AdminPermission) {
  const { isAuthenticated, isLoading, hasPermission } = useAdminAuth();
  
  const hasAccess = useMemo(() => {
    if (!isAuthenticated) return false;
    if (requiredPermission) return hasPermission(requiredPermission);
    return true;
  }, [isAuthenticated, requiredPermission, hasPermission]);

  return { isAuthenticated, isLoading, hasAccess };
}
