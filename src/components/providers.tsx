'use client';
import { Suspense, type ReactNode } from 'react';
import { StoreProvider } from '@/lib/store';
import { DialogProvider } from './dialog';
import { Shell } from './shell';
import { ToastProvider } from './toast';

/** Order matters: toasts and dialogs are available to the store and to every screen. The Suspense boundary is required by useSearchParams. */
export function Providers({ children, apiBaseUrl }: { children: ReactNode; apiBaseUrl: string }) {
  return (
    <ToastProvider>
      <StoreProvider apiBaseUrl={apiBaseUrl}>
        <DialogProvider>
          <Suspense fallback={null}><Shell payloadEnabled={apiBaseUrl === '/api/usable'}>{children}</Shell></Suspense>
        </DialogProvider>
      </StoreProvider>
    </ToastProvider>
  );
}
