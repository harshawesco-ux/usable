import type { ReactNode } from 'react';
import { handleServerFunctions, RootLayout } from '@payloadcms/next/layouts';
import '@payloadcms/next/css';
import type { ServerFunctionClient } from 'payload';
import config from '@/payload.config';
import { isPayloadConfigured } from '@/lib/payload-env';
import { importMap } from './admin/importMap';

const serverFunction: ServerFunctionClient = async (args) => {
  'use server';
  if (!isPayloadConfigured()) throw new Error('Payload is not configured on this server.');
  return handleServerFunctions({ ...args, config, importMap });
};

export default function PayloadLayout({ children }: { children: ReactNode }) {
  if (!isPayloadConfigured()) {
    return <html lang="en"><body><main><h1>Payload setup required</h1><p>Configure DATABASE_URI and PAYLOAD_SECRET on the server to open the admin panel.</p><a href="/">Return to Usable</a></main></body></html>;
  }
  return <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>{children}</RootLayout>;
}
