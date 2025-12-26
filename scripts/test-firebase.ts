#!/usr/bin/env node

/**
 * Test Firebase Connection
 * Run with: pnpm test:firebase
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

async function testFirebase() {
  console.log('\n🔥 Testing Firebase Connection...\n');

  // Check config
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    console.error('❌ Firebase configuration missing. Check your .env.local file.');
    process.exit(1);
  }

  console.log(`📋 Project ID: ${firebaseConfig.projectId}`);
  console.log(`📋 Auth Domain: ${firebaseConfig.authDomain}`);

  try {
    // Initialize Firebase
    const app = initializeApp(firebaseConfig);
    console.log('✅ Firebase initialized successfully');

    // Test Auth
    const auth = getAuth(app);
    console.log('✅ Firebase Auth initialized');

    // Test Firestore connection (read-only test)
    const db = getFirestore(app);
    console.log('✅ Firestore initialized');

    // Test read from products (public collection)
    console.log('\n📖 Testing Firestore read (products collection)...');
    try {
      const snapshot = await getDocs(collection(db, 'products'));
      console.log(`✅ Connected to Firestore - ${snapshot.size} product(s) found`);
    } catch (readError: any) {
      if (readError.code === 'permission-denied') {
        console.log('ℹ️  Products collection empty or rules not deployed (expected for new project)');
      } else {
        throw readError;
      }
    }

    // Test settings read
    console.log('\n📖 Testing Firestore read (settings collection)...');
    try {
      const settingsSnapshot = await getDocs(collection(db, 'settings'));
      console.log(`✅ Connected to Firestore - ${settingsSnapshot.size} settings doc(s) found`);
    } catch (readError: any) {
      if (readError.code === 'permission-denied') {
        console.log('ℹ️  Settings collection requires admin access (expected)');
      } else {
        throw readError;
      }
    }

    console.log('\n🎉 Firebase connection tests passed!\n');
    console.log('💡 Run "pnpm seed:admin" to initialize admin data\n');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ Firebase test failed:', error);
    process.exit(1);
  }
}

testFirebase();
