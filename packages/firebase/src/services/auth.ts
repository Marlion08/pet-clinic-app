// ============================================
// Authentication Service
// ============================================

import {
  signInWithPhoneNumber,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailLink,
  sendSignInLinkToEmail,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  RecaptchaVerifier,
  ConfirmationResult,
  User,
  UserCredential,
  isSignInWithEmailLink as firebaseIsSignInWithEmailLink,
  Auth,
} from 'firebase/auth';
import { auth } from '../config';

// Helper to get auth instance with null check
function getAuth(): Auth {
  if (!auth) {
    throw new Error('Firebase Auth not initialized. This function can only be called on the client side.');
  }
  return auth;
}

// Re-export for external use
export const isSignInWithEmailLink = (url: string) => {
  return firebaseIsSignInWithEmailLink(getAuth(), url);
};

class AuthService {
  private recaptchaVerifier: RecaptchaVerifier | null = null;
  private confirmationResult: ConfirmationResult | null = null;
  private recaptchaWidgetId: number | null = null;
  private isRecaptchaRendered = false;
  private initializationPromise: Promise<void> | null = null;
  private containerId: string = 'recaptcha-container';

  // Initialize reCAPTCHA for phone auth
  async initRecaptcha(containerId: string): Promise<void> {
    if (typeof window === 'undefined') return;
    
    this.containerId = containerId;
    
    // If already initializing, wait for that
    if (this.initializationPromise) {
      return this.initializationPromise;
    }
    
    // Check if already initialized and the container still exists
    if (this.recaptchaVerifier && this.isRecaptchaRendered) {
      const container = document.getElementById(containerId);
      if (container && container.children.length > 0) {
        console.log('reCAPTCHA already initialized and container valid');
        return;
      }
      // Container was removed, need to reinitialize
      console.log('reCAPTCHA container was removed, reinitializing...');
      this.cleanup();
    }
    
    this.initializationPromise = this._doInitRecaptcha(containerId);
    
    try {
      await this.initializationPromise;
    } finally {
      this.initializationPromise = null;
    }
  }

  private async _doInitRecaptcha(containerId: string): Promise<void> {
    // Clean up existing verifier first (but don't clear if trying to recover)
    if (this.recaptchaVerifier) {
      try {
        this.recaptchaVerifier.clear();
      } catch {
        // Ignore cleanup errors
      }
      this.recaptchaVerifier = null;
      this.isRecaptchaRendered = false;
    }
    
    // Wait for container to be in DOM with retries
    let container: HTMLElement | null = null;
    let retries = 0;
    const maxRetries = 20;
    
    while (!container && retries < maxRetries) {
      await new Promise(resolve => setTimeout(resolve, 100));
      container = document.getElementById(containerId);
      retries++;
    }
    
    if (!container) {
      // Create a persistent container in body
      console.log(`Container #${containerId} not found, creating one...`);
      container = document.createElement('div');
      container.id = containerId;
      container.style.cssText = 'position: fixed; bottom: 0; left: 0; z-index: 9999; opacity: 0.01; pointer-events: none; width: 1px; height: 1px; overflow: hidden;';
      document.body.appendChild(container);
    }
    
    // Clear any existing content
    container.innerHTML = '';
    
    try {
      this.recaptchaVerifier = new RecaptchaVerifier(getAuth(), containerId, {
        size: 'invisible',
        callback: () => {
          console.log('reCAPTCHA solved');
        },
        'expired-callback': () => {
          console.log('reCAPTCHA expired, will reinitialize on next use');
          this.isRecaptchaRendered = false;
        },
        'error-callback': (error: unknown) => {
          console.error('reCAPTCHA error:', error);
          this.isRecaptchaRendered = false;
        }
      });
      
      // Pre-render the reCAPTCHA widget
      this.recaptchaWidgetId = await this.recaptchaVerifier.render();
      this.isRecaptchaRendered = true;
      console.log('reCAPTCHA initialized successfully, widget ID:', this.recaptchaWidgetId);
    } catch (error) {
      console.error('reCAPTCHA initialization error:', error);
      // Reset state on error
      this.recaptchaVerifier = null;
      this.isRecaptchaRendered = false;
      throw error;
    }
  }

  // Check if reCAPTCHA is ready
  isReady(): boolean {
    if (!this.isRecaptchaRendered || !this.recaptchaVerifier) {
      return false;
    }
    // Also check if the container still exists
    const container = document.getElementById(this.containerId);
    if (!container || container.children.length === 0) {
      this.isRecaptchaRendered = false;
      return false;
    }
    return true;
  }

  // Send OTP to phone number
  async sendOtp(phoneNumber: string): Promise<void> {
    // Ensure phone number has country code
    const formattedPhone = phoneNumber.startsWith('+') 
      ? phoneNumber 
      : `+91${phoneNumber}`;

    // Check if reCAPTCHA is ready (including container check)
    if (!this.isReady()) {
      console.log('reCAPTCHA not ready, attempting to initialize...');
      await this.initRecaptcha(this.containerId);
    }

    if (!this.recaptchaVerifier) {
      throw new Error('reCAPTCHA not initialized. Please refresh the page and try again.');
    }

    try {
      console.log('Sending OTP to:', formattedPhone);
      this.confirmationResult = await signInWithPhoneNumber(
        getAuth(),
        formattedPhone,
        this.recaptchaVerifier
      );
      console.log('OTP sent successfully');
    } catch (error: unknown) {
      console.error('signInWithPhoneNumber error:', error);
      
      // Check if it's a reCAPTCHA element removed error
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (errorMessage.includes('has been removed') || errorMessage.includes('client element')) {
        console.log('reCAPTCHA element was removed, reinitializing...');
        this.cleanup();
        // Try one more time with fresh reCAPTCHA
        await this.initRecaptcha(this.containerId);
        if (this.recaptchaVerifier) {
          try {
            this.confirmationResult = await signInWithPhoneNumber(
              getAuth(),
              formattedPhone,
              this.recaptchaVerifier
            );
            console.log('OTP sent successfully on retry');
            return;
          } catch (retryError) {
            console.error('Retry also failed:', retryError);
          }
        }
      }
      
      // Reset reCAPTCHA on error
      this.isRecaptchaRendered = false;
      this.recaptchaVerifier = null;
      
      // Handle specific Firebase errors
      if (error && typeof error === 'object' && 'code' in error) {
        const firebaseError = error as { code: string; message: string };
        switch (firebaseError.code) {
          case 'auth/invalid-phone-number':
            throw new Error('Invalid phone number format. Please enter a valid 10-digit number.');
          case 'auth/too-many-requests':
            throw new Error('Too many attempts. Please try again later.');
          case 'auth/quota-exceeded':
            throw new Error('SMS quota exceeded. Please try again later.');
          case 'auth/captcha-check-failed':
            throw new Error('reCAPTCHA verification failed. Please refresh and try again.');
          case 'auth/network-request-failed':
            throw new Error('Network error. Please check your internet connection.');
          case 'auth/operation-not-allowed':
            throw new Error('Phone authentication is not enabled. Please contact support.');
          default:
            throw new Error(firebaseError.message || 'Failed to send OTP. Please try again.');
        }
      }
      throw error;
    }
  }

  // Verify OTP
  async verifyOtp(otp: string): Promise<UserCredential> {
    if (!this.confirmationResult) {
      throw new Error('No OTP sent. Please request OTP first.');
    }
    
    try {
      return await this.confirmationResult.confirm(otp);
    } catch (error: unknown) {
      if (error && typeof error === 'object' && 'code' in error) {
        const firebaseError = error as { code: string; message: string };
        switch (firebaseError.code) {
          case 'auth/invalid-verification-code':
            throw new Error('Invalid OTP. Please check and try again.');
          case 'auth/code-expired':
            throw new Error('OTP has expired. Please request a new one.');
          default:
            throw new Error(firebaseError.message || 'Verification failed. Please try again.');
        }
      }
      throw error;
    }
  }

  // Google Sign In
  async signInWithGoogle(): Promise<UserCredential> {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    return signInWithPopup(getAuth(), provider);
  }

  // Send Magic Link
  async sendMagicLink(email: string, redirectUrl: string): Promise<void> {
    const actionCodeSettings = {
      url: redirectUrl,
      handleCodeInApp: true,
    };

    await sendSignInLinkToEmail(getAuth(), email, actionCodeSettings);
    
    // Save email for verification
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('emailForSignIn', email);
    }
  }

  // Complete Magic Link Sign In
  async completeSignInWithMagicLink(url: string): Promise<UserCredential | null> {
    if (typeof window === 'undefined') return null;
    
    const email = window.localStorage.getItem('emailForSignIn');
    if (!email) {
      throw new Error('Email not found. Please request a new magic link.');
    }

    const result = await signInWithEmailLink(getAuth(), email, url);
    window.localStorage.removeItem('emailForSignIn');
    return result;
  }

  // Sign Out
  async signOut(): Promise<void> {
    await firebaseSignOut(getAuth());
  }

  // Get Current User
  getCurrentUser(): User | null {
    return getAuth().currentUser;
  }

  // Auth State Observer
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    return onAuthStateChanged(getAuth(), callback);
  }

  // Clean up
  cleanup(): void {
    if (this.recaptchaVerifier) {
      try {
        this.recaptchaVerifier.clear();
      } catch {
        // Ignore cleanup errors
      }
      this.recaptchaVerifier = null;
    }
    this.confirmationResult = null;
    this.recaptchaWidgetId = null;
    this.isRecaptchaRendered = false;
  }
}

export const authService = new AuthService();
