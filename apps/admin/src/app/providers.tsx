'use client';

import { AdminAuthProvider } from '@pet-clinic/firebase';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AdminAuthProvider>
      {children}
    </AdminAuthProvider>
  );
}
