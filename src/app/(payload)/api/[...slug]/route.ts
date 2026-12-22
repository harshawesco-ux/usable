import { REST_DELETE, REST_GET, REST_OPTIONS, REST_PATCH, REST_POST, REST_PUT } from '@payloadcms/next/routes';
import config from '@/payload.config';
import { isPayloadConfigured } from '@/lib/payload-env';

function enabled(handler: ReturnType<typeof REST_GET>) {
  return (...args: Parameters<typeof handler>) => isPayloadConfigured()
    ? handler(...args)
    : Response.json({ error: 'Payload is not configured on this server.' }, { status: 503 });
}

export const GET = enabled(REST_GET(config));
export const POST = enabled(REST_POST(config));
export const DELETE = enabled(REST_DELETE(config));
export const PATCH = enabled(REST_PATCH(config));
export const PUT = enabled(REST_PUT(config));
export const OPTIONS = enabled(REST_OPTIONS(config));
