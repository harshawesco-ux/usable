import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/providers';
import { API_BASE_URL } from '@/lib/config';
import { isPayloadConfigured } from '@/lib/payload-env';
import './globals.css';

export const metadata: Metadata = { title: 'Usable | Research workspace', description: 'Plan studies, run interviews, find usability issues and follow each fix to a verified resolution.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body><Providers apiBaseUrl={API_BASE_URL || (isPayloadConfigured() ? '/api/usable' : '')}>{children}</Providers></body>
    </html>
  );
}
