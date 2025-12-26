#!/usr/bin/env node

/**
 * Seed Initial Admin Users in Firebase Auth & Firestore
 * Run with: pnpm seed:admin
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

if (!privateKey || !process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_CLIENT_EMAIL) {
  console.error('❌ Firebase Admin SDK credentials not configured');
  console.error('Required: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY');
  process.exit(1);
}

// Initialize Admin SDK
const app = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey,
  }),
});

const auth = getAuth(app);
const db = getFirestore(app);

// Admin users to create
const adminUsers = [
  {
    email: 'admin@sspetclinic.com',
    password: 'admin123',
    displayName: 'Super Admin',
    role: 'super_admin',
    permissions: [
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
  },
  {
    email: 'doctor@sspetclinic.com',
    password: 'doctor123',
    displayName: 'Dr. Veterinarian',
    role: 'doctor',
    permissions: [
      'users:read',
      'pets:read', 'pets:write',
      'appointments:read', 'appointments:write',
      'consultations:read', 'consultations:write',
      'reports:read',
    ],
  },
  {
    email: 'staff@sspetclinic.com',
    password: 'staff123',
    displayName: 'Staff Member',
    role: 'staff',
    permissions: [
      'users:read',
      'pets:read',
      'appointments:read', 'appointments:write',
      'orders:read', 'orders:write',
      'inventory:read',
    ],
  },
];

async function createOrUpdateAuthUser(userData: typeof adminUsers[0]): Promise<string> {
  try {
    // Try to get existing user
    const existingUser = await auth.getUserByEmail(userData.email);
    console.log(`   ℹ️ User ${userData.email} already exists, updating...`);
    
    await auth.updateUser(existingUser.uid, {
      displayName: userData.displayName,
      password: userData.password,
    });
    
    return existingUser.uid;
  } catch (error: any) {
    if (error.code === 'auth/user-not-found') {
      // Create new user
      const newUser = await auth.createUser({
        email: userData.email,
        password: userData.password,
        displayName: userData.displayName,
        emailVerified: true,
      });
      console.log(`   ✅ Created new user: ${userData.email}`);
      return newUser.uid;
    }
    throw error;
  }
}

async function seedAdminUsers() {
  console.log('\n👤 Seeding Admin Users...\n');

  for (const userData of adminUsers) {
    try {
      console.log(`\n📝 Processing: ${userData.email}`);
      
      // Create or update Firebase Auth user
      const uid = await createOrUpdateAuthUser(userData);
      
      // Create Firestore admin document
      const adminData = {
        id: uid,
        email: userData.email,
        name: userData.displayName,
        role: userData.role,
        permissions: userData.permissions,
        isActive: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      
      await db.collection('adminUsers').doc(uid).set(adminData, { merge: true });
      console.log(`   ✅ Firestore document created/updated`);
      console.log(`   📧 Email: ${userData.email}`);
      console.log(`   🔑 Password: ${userData.password}`);
      console.log(`   👤 Role: ${userData.role}`);
      
    } catch (error) {
      console.error(`   ❌ Failed to create ${userData.email}:`, error);
    }
  }

  // Seed clinic settings
  console.log('\n⚙️ Seeding Clinic Settings...\n');
  
  const clinicSettings = {
    id: 'clinic-settings',
    name: 'S.S Pet Clinic',
    tagline: 'Your Pet\'s Health, Our Priority',
    location: {
      address: 'Madurai, Tamil Nadu, India',
      city: 'Madurai',
      state: 'Tamil Nadu',
      country: 'India',
    },
    contact: {
      phone: '+91 XXXXXXXXXX', // To be updated
      email: 'contact@sspetclinic.com',
      whatsapp: '+91 XXXXXXXXXX', // To be updated
    },
    workingHours: {
      monday: { open: '09:00', close: '20:00' },
      tuesday: { open: '09:00', close: '20:00' },
      wednesday: { open: '09:00', close: '20:00' },
      thursday: { open: '09:00', close: '20:00' },
      friday: { open: '09:00', close: '20:00' },
      saturday: { open: '09:00', close: '18:00' },
      sunday: { open: '10:00', close: '14:00' },
    },
    features: {
      aiConsultation: true,
      onlineConsultation: true,
      offlineBooking: true,
      onlineStore: true,
      community: true,
      petJournal: true,
      petOfWeek: true,
    },
    delivery: {
      sameDayAvailable: true,
      sameDayRadius: 10, // km
      standardDeliveryDays: 2,
    },
    updatedAt: Timestamp.now(),
  };

  try {
    await db.collection('settings').doc('clinic-settings').set(clinicSettings, { merge: true });
    console.log('✅ Clinic settings created/updated');
  } catch (error) {
    console.error('❌ Failed to create clinic settings:', error);
  }

  console.log('\n🎉 Seeding completed!\n');
  console.log('Admin Login Credentials:');
  console.log('========================');
  adminUsers.forEach(u => {
    console.log(`${u.role}: ${u.email} / ${u.password}`);
  });
  console.log('');
  
  process.exit(0);
}

seedAdminUsers();
