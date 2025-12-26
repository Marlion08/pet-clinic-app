'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { isSignInWithEmailLink, authService, userService } from '@pet-clinic/firebase';

function MagicLinkContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error' | 'set-password'>('verifying');
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const userId = searchParams.get('userId');

  useEffect(() => {
    const handleMagicLink = async () => {
      try {
        // Check if this is a valid sign-in link
        if (!isSignInWithEmailLink(window.location.href)) {
          setError('Invalid or expired magic link. Please request a new one.');
          setStatus('error');
          return;
        }

        // Complete sign-in
        const result = await authService.completeSignInWithMagicLink(window.location.href);
        
        if (!result) {
          setError('Could not complete sign-in. Please try again.');
          setStatus('error');
          return;
        }

        // Check if this is an admin-created user who needs to set password
        if (userId) {
          const user = await userService.getUserById(userId);
          if (user?.createdByAdmin) {
            setStatus('set-password');
            return;
          }
        }

        setStatus('success');
        
        // Redirect to dashboard after success
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);
      } catch (err) {
        console.error('Magic link error:', err);
        setError('Failed to verify magic link. Please request a new one.');
        setStatus('error');
      }
    };

    handleMagicLink();
  }, [router, userId]);

  // Handle password setup for admin-created users
  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      // In a real app, you'd update the password via Firebase Auth
      // For now, we mark the user as having completed setup
      if (userId) {
        await userService.updateUser(userId, {
          phoneVerified: true,
          emailVerified: true,
        });
      }

      setStatus('success');
      setTimeout(() => {
        router.push('/dashboard');
      }, 2000);
    } catch (err) {
      console.error('Password setup error:', err);
      setError('Failed to set password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-white flex flex-col">
      {/* Header */}
      <header className="p-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl">🐾</span>
          <span className="font-bold text-gray-900">S.S Pet Clinic</span>
        </Link>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
            {status === 'verifying' && (
              <>
                <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary mx-auto mb-6"></div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Verifying Magic Link
                </h1>
                <p className="text-gray-600">
                  Please wait while we verify your sign-in link...
                </p>
              </>
            )}

            {status === 'success' && (
              <>
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-4xl">✓</span>
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Sign In Successful!
                </h1>
                <p className="text-gray-600">
                  Redirecting you to your dashboard...
                </p>
              </>
            )}

            {status === 'error' && (
              <>
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-4xl">✗</span>
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Verification Failed
                </h1>
                <p className="text-red-600 mb-6">{error}</p>
                <Link
                  href="/login"
                  className="inline-block bg-primary text-white px-6 py-3 rounded-lg font-medium hover:bg-primary/90 transition"
                >
                  Back to Login
                </Link>
              </>
            )}

            {status === 'set-password' && (
              <>
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <span className="text-4xl">🔐</span>
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Set Your Password
                </h1>
                <p className="text-gray-600 mb-6">
                  Welcome! Please set a password for your account.
                </p>

                <form onSubmit={handleSetPassword} className="space-y-4 text-left">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="At least 8 characters"
                      required
                      minLength={8}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                      placeholder="Enter password again"
                      required
                    />
                  </div>

                  {error && (
                    <p className="text-red-600 text-sm">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-primary text-white py-3 rounded-lg font-medium hover:bg-primary/90 transition disabled:opacity-50"
                  >
                    {loading ? 'Setting Password...' : 'Set Password & Continue'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default function MagicLinkPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    }>
      <MagicLinkContent />
    </Suspense>
  );
}
