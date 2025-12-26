'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth, userService } from '@pet-clinic/firebase';
import { authService } from '@pet-clinic/firebase';

type Step = 'phone' | 'otp' | 'profile';

export default function RegisterPage() {
  const router = useRouter();
  const { firebaseUser, user, createUserProfile, signInWithGoogle, isLoading } = useAuth();
  
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [name, setName] = useState('');
  const [petName, setPetName] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  const [recaptchaReady, setRecaptchaReady] = useState(false);
  const [recaptchaError, setRecaptchaError] = useState('');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const initAttempted = useRef(false);

  // Initialize reCAPTCHA with better DOM readiness check
  const initRecaptcha = useCallback(async () => {
    if (initAttempted.current || recaptchaReady) return;
    initAttempted.current = true;
    
    try {
      setRecaptchaError('');
      // Wait for DOM to be fully ready
      await new Promise<void>(resolve => {
        if (document.readyState === 'complete') {
          resolve();
        } else {
          window.addEventListener('load', () => resolve(), { once: true });
          // Fallback timeout
          setTimeout(resolve, 500);
        }
      });
      // Additional wait for React to finish rendering
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Ensure container exists in body (not React-managed)
      let container = document.getElementById('recaptcha-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'recaptcha-container';
        container.style.cssText = 'position: fixed; bottom: 0; left: 0; z-index: 9999; opacity: 0.01; pointer-events: none; width: 1px; height: 1px; overflow: hidden;';
        document.body.appendChild(container);
      }
      
      await authService.initRecaptcha('recaptcha-container');
      setRecaptchaReady(true);
      console.log('reCAPTCHA ready');
    } catch (err) {
      console.error('Failed to initialize reCAPTCHA:', err);
      setRecaptchaError('Failed to load verification. Please refresh the page.');
      initAttempted.current = false; // Allow retry
    }
  }, [recaptchaReady]);

  useEffect(() => {
    if (step === 'phone' && !recaptchaReady) {
      initRecaptcha();
    }
    
    return () => {
      // Only cleanup when leaving phone step
      if (step !== 'phone') {
        // Don't cleanup - keep reCAPTCHA for potential resend
      }
    };
  }, [step, recaptchaReady, initRecaptcha]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      authService.cleanup();
    };
  }, []);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // Redirect if already authenticated with profile
  useEffect(() => {
    if (!isLoading && firebaseUser && user) {
      router.push('/dashboard');
    }
  }, [isLoading, firebaseUser, user, router]);

  // Handle phone submission
  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '')}`;
      
      // Check if user already exists with this phone number
      const existingCheck = await userService.checkUserExists(formattedPhone);
      if (existingCheck.exists) {
        setError(`An account already exists with this phone number. Please login instead.`);
        setLoading(false);
        return;
      }

      // Ensure reCAPTCHA is initialized
      if (!authService.isReady()) {
        console.log('reCAPTCHA not ready, initializing...');
        await authService.initRecaptcha('recaptcha-container');
        setRecaptchaReady(true);
      }
      
      await authService.sendOtp(formattedPhone);
      setStep('otp');
      setCountdown(30);
    } catch (err: unknown) {
      console.error('OTP send error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to send OTP. Please try again.';
      setError(errorMessage);
      // Reset reCAPTCHA state for retry
      setRecaptchaReady(false);
      initAttempted.current = false;
    } finally {
      setLoading(false);
    }
  };

  // Handle OTP input
  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) {
      value = value.slice(-1);
    }
    
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  // Handle OTP paste
  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').slice(0, 6);
    const newOtp = pastedData.split('').concat(Array(6 - pastedData.length).fill(''));
    setOtp(newOtp);
  };

  // Handle OTP keydown for backspace
  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  // Verify OTP
  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const otpString = otp.join('');
      if (otpString.length !== 6) {
        throw new Error('Please enter complete OTP');
      }

      await authService.verifyOtp(otpString);
      setStep('profile');
    } catch (err: unknown) {
      console.error('OTP verification error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Invalid OTP. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Handle Google Sign In
  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);

    try {
      const result = await signInWithGoogle();
      
      // Check if a user profile already exists with this Google email
      if (result?.user?.email) {
        const existingCheck = await userService.checkUserExists(undefined, result.user.email);
        if (existingCheck.exists) {
          // User exists - redirect to login instead
          setError(`An account already exists with email ${result.user.email}. Redirecting to login...`);
          setTimeout(() => router.push('/login'), 2000);
          return;
        }
      }
      
      setStep('profile');
    } catch (err: unknown) {
      console.error('Google sign in error:', err);
      setError('Google sign-in failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Complete profile
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '')}`;
      
      // Check if phone number already exists (for Google sign-in users who provide phone)
      if (firebaseUser?.providerData[0]?.providerId === 'google.com') {
        const existingCheck = await userService.checkUserExists(formattedPhone);
        if (existingCheck.exists) {
          setError(`This phone number is already registered with another account. Please use a different number or login with that account.`);
          setLoading(false);
          return;
        }
      }

      await createUserProfile({
        name,
        phone: formattedPhone,
        location: city ? { city, latitude: 0, longitude: 0 } : undefined,
        authProvider: firebaseUser?.providerData[0]?.providerId === 'google.com' ? 'google' : 'phone',
      });

      // Redirect to pet profile creation or dashboard
      router.push('/pets/add?name=' + encodeURIComponent(petName));
    } catch (err: unknown) {
      console.error('Profile creation error:', err);
      setError('Failed to create profile. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (countdown > 0) return;
    setError('');
    setLoading(true);

    try {
      // Reset reCAPTCHA state
      setRecaptchaReady(false);
      initAttempted.current = false;
      authService.cleanup();
      
      // Re-initialize reCAPTCHA
      await new Promise(resolve => setTimeout(resolve, 300));
      await authService.initRecaptcha('recaptcha-container');
      setRecaptchaReady(true);
      
      const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '')}`;
      await authService.sendOtp(formattedPhone);
      setCountdown(30);
      setOtp(['', '', '', '', '', '']);
    } catch (err: unknown) {
      console.error('OTP resend error:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to resend OTP. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-white flex flex-col">
      {/* Header */}
      <header className="p-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl">🐾</span>
          <span className="font-bold text-gray-900">S.S Pet Clinic</span>
        </Link>
        <Link href="/login" className="text-primary font-medium">
          Already have an account?
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Progress Steps */}
          <div className="flex items-center justify-center mb-8">
            {['phone', 'otp', 'profile'].map((s, i) => (
              <div key={s} className="flex items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step === s
                      ? 'bg-primary text-white'
                      : ['otp', 'profile'].indexOf(step) > i - 1 && s !== step
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {['otp', 'profile'].indexOf(step) > i ? '✓' : i + 1}
                </div>
                {i < 2 && (
                  <div
                    className={`w-16 h-1 ${
                      ['otp', 'profile'].indexOf(step) > i ? 'bg-green-500' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-6">
            {/* Step 1: Phone Number */}
            {step === 'phone' && (
              <>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Create Account
                </h1>
                <p className="text-gray-600 mb-6">
                  Enter your mobile number to get started
                </p>

                <form onSubmit={handlePhoneSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Mobile Number
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500">
                        +91
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        className="flex-1 px-4 py-3 border border-gray-300 rounded-r-lg focus:ring-2 focus:ring-primary focus:border-primary"
                        placeholder="9876543210"
                        required
                        maxLength={10}
                        pattern="[0-9]{10}"
                      />
                    </div>
                  </div>

                  {(error || recaptchaError) && (
                    <div className="text-sm">
                      <p className="text-red-600">{error || recaptchaError}</p>
                      {error?.includes('already exists') && (
                        <Link href="/login" className="text-primary font-medium hover:underline mt-1 inline-block">
                          Go to Login →
                        </Link>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || phone.length !== 10}
                    className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Sending OTP...' : 'Get OTP'}
                  </button>
                </form>

                <div className="my-6 flex items-center">
                  <div className="flex-1 border-t border-gray-200"></div>
                  <span className="px-4 text-sm text-gray-500">or</span>
                  <div className="flex-1 border-t border-gray-200"></div>
                </div>

                <button
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-3 border border-gray-300 py-3 rounded-lg font-medium hover:bg-gray-50 transition disabled:opacity-50"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </>
            )}

            {/* Step 2: OTP Verification */}
            {step === 'otp' && (
              <>
                <button
                  onClick={() => {
                    setStep('phone');
                    setRecaptchaReady(false);
                    initAttempted.current = false;
                  }}
                  className="text-gray-500 mb-4 flex items-center gap-1 hover:text-gray-700"
                >
                  ← Back
                </button>
                
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Verify OTP
                </h1>
                <p className="text-gray-600 mb-6">
                  Enter the 6-digit code sent to +91 {phone}
                </p>

                <form onSubmit={handleOtpSubmit} className="space-y-4">
                  <div className="flex justify-center gap-2">
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        ref={(el) => { otpRefs.current[index] = el; }}
                        type="text"
                        inputMode="numeric"
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={handleOtpPaste}
                        className="w-12 h-14 text-center text-xl font-bold border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                        maxLength={1}
                        required
                      />
                    ))}
                  </div>

                  {error && (
                    <p className="text-red-600 text-sm text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={loading || otp.some(d => !d)}
                    className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Verifying...' : 'Verify OTP'}
                  </button>
                </form>

                <div className="mt-4 text-center">
                  <button
                    onClick={handleResendOtp}
                    disabled={countdown > 0 || loading}
                    className="text-primary font-medium disabled:text-gray-400"
                  >
                    {countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
                  </button>
                </div>
              </>
            )}

            {/* Step 3: Profile Completion */}
            {step === 'profile' && (
              <>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Complete Your Profile
                </h1>
                <p className="text-gray-600 mb-6">
                  Tell us about yourself and your pet
                </p>

                <form onSubmit={handleProfileSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="Enter your name"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pet's Name *
                    </label>
                    <input
                      type="text"
                      value={petName}
                      onChange={(e) => setPetName(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="What's your pet's name?"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      City
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="e.g., Madurai"
                    />
                  </div>

                  {/* Show phone input if signed in with Google */}
                  {firebaseUser?.providerData[0]?.providerId === 'google.com' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Mobile Number *
                      </label>
                      <div className="flex">
                        <span className="inline-flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg text-gray-500">
                          +91
                        </span>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          className="flex-1 px-4 py-3 border border-gray-300 rounded-r-lg focus:ring-2 focus:ring-primary focus:border-primary"
                          placeholder="9876543210"
                          required
                          maxLength={10}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        We need your number for appointment reminders
                      </p>
                    </div>
                  )}

                  {error && (
                    <p className="text-red-600 text-sm">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !name || !petName || (firebaseUser?.providerData[0]?.providerId === 'google.com' && phone.length !== 10)}
                    className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? 'Creating Profile...' : 'Continue to Pet Profile'}
                  </button>
                </form>
              </>
            )}
          </div>

          <p className="text-xs text-gray-500 text-center mt-4">
            By continuing, you agree to our{' '}
            <Link href="/terms" className="text-primary">Terms of Service</Link>
            {' '}and{' '}
            <Link href="/privacy" className="text-primary">Privacy Policy</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
