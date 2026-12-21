'use client';
import { Suspense, type ReactNode } from 'react';
import { StoreProvider } from '@/lib/store';
import { DialogProvider } from './dialog';
import { Shell } from './shell';
import { ToastProvider } from './toast';

/** Order matters: toasts and dialogs are available to the store and to every screen. The Suspense boundary is required by useSearchParams. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <StoreProvider>
        <DialogProvider>
          <Suspense fallback={null}><Shell>{children}</Shell></Suspense>
        </DialogProvider>
      </StoreProvider>
    </ToastProvider>
  );
}
