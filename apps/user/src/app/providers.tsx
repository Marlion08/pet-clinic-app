'use client';

import { AuthProvider } from '@pet-clinic/firebase';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}
