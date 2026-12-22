import { generatePageMetadata, RootPage } from '@payloadcms/next/views';
import config from '@/payload.config';
import { isPayloadConfigured } from '@/lib/payload-env';
import { importMap } from '../importMap';

type Props = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | string[]>>;
};

export function generateMetadata({ params, searchParams }: Props) {
  if (!isPayloadConfigured()) return { title: 'Payload setup | Usable' };
  return generatePageMetadata({ config, params, searchParams });
}

export default function AdminPage({ params, searchParams }: Props) {
  if (!isPayloadConfigured()) return null;
  return RootPage({ config, params, searchParams, importMap });
}
