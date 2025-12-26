'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@pet-clinic/firebase';
import { authService } from '@pet-clinic/firebase';

export default function LoginPage() {
  const router = useRouter();
  const { firebaseUser, user, signInWithGoogle, isLoading } = useAuth();
  
  const [method, setMethod] = useState<'phone' | 'google'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [step, setStep] = useState<'input' | 'otp'>('input');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const recaptchaRef = useRef<HTMLDivElement>(null);

  // Initialize reCAPTCHA
  useEffect(() => {
    if (recaptchaRef.current && method === 'phone') {
      authService.initRecaptcha('recaptcha-container');
    }
    return () => {
      authService.cleanup();
    };
  }, [method]);

  // Countdown timer
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // Redirect if already authenticated
  useEffect(() => {
    if (!isLoading && firebaseUser && user) {
      router.push('/dashboard');
    } else if (!isLoading && firebaseUser && !user) {
      // User authenticated but no profile - redirect to complete profile
      router.push('/register?step=profile');
    }
  }, [isLoading, firebaseUser, user, router]);

  // Handle phone submission
  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '')}`;
      await authService.sendOtp(formattedPhone);
      setStep('otp');
      setCountdown(30);
    } catch (err: unknown) {
      console.error('OTP send error:', err);
      setError('Failed to send OTP. Please try again.');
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

  // Handle OTP keydown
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
      // Auth state listener will handle redirect
    } catch (err: unknown) {
      console.error('OTP verification error:', err);
      setError('Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Google Sign In
  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);

    try {
      await signInWithGoogle();
      // Auth state listener will handle redirect
    } catch (err: unknown) {
      console.error('Google sign in error:', err);
      setError('Google sign-in failed. Please try again.');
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
      const formattedPhone = phone.startsWith('+91') ? phone : `+91${phone.replace(/\D/g, '')}`;
      await authService.sendOtp(formattedPhone);
      setCountdown(30);
      setOtp(['', '', '', '', '', '']);
    } catch (err: unknown) {
      console.error('OTP resend error:', err);
      setError('Failed to resend OTP. Please try again.');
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
        <Link href="/register" className="text-primary font-medium">
          New here? Register
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-lg p-6">
            {step === 'input' ? (
              <>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Welcome Back
                </h1>
                <p className="text-gray-600 mb-6">
                  Sign in to continue to S.S Pet Clinic
                </p>

                {/* Method Toggle */}
                <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
                  <button
                    onClick={() => setMethod('phone')}
                    className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
                      method === 'phone'
                        ? 'bg-white shadow text-gray-900'
                        : 'text-gray-500'
                    }`}
                  >
                    📱 Phone
                  </button>
                  <button
                    onClick={() => setMethod('google')}
                    className={`flex-1 py-2 rounded-md text-sm font-medium transition ${
                      method === 'google'
                        ? 'bg-white shadow text-gray-900'
                        : 'text-gray-500'
                    }`}
                  >
                    🔵 Google
                  </button>
                </div>

                {method === 'phone' ? (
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

                    {error && (
                      <p className="text-red-600 text-sm">{error}</p>
                    )}

                    <button
                      type="submit"
                      disabled={loading || phone.length !== 10}
                      className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {loading ? 'Sending OTP...' : 'Get OTP'}
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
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
                      {loading ? 'Signing in...' : 'Continue with Google'}
                    </button>

                    {error && (
                      <p className="text-red-600 text-sm text-center">{error}</p>
                    )}
                  </div>
                )}

                <div className="mt-6 pt-6 border-t border-gray-200">
                  <Link
                    href="/forgot-password"
                    className="text-sm text-primary hover:underline block text-center"
                  >
                    Forgot your password? Get a magic link
                  </Link>
                </div>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setStep('input');
                    setOtp(['', '', '', '', '', '']);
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
                    {loading ? 'Verifying...' : 'Verify & Login'}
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
          </div>

          <p className="text-xs text-gray-500 text-center mt-4">
            Protected by reCAPTCHA and subject to the{' '}
            <Link href="/privacy" className="text-primary">Privacy Policy</Link>
          </p>
        </div>
      </main>
      
      {/* reCAPTCHA container - must be visible in DOM for Firebase to work */}
      <div 
        id="recaptcha-container" 
        ref={recaptchaRef} 
        style={{ 
          position: 'fixed', 
          bottom: 0, 
          left: 0, 
          zIndex: 9999,
          opacity: 0.01,
          pointerEvents: 'none'
        }}
      ></div>
    </div>
  );
}
