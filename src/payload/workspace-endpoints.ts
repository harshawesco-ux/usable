import { APIError, type Endpoint, type PayloadRequest } from 'payload';
import { usableCollections, WRITABLE } from '../../db/payload/collections';

const privateHeaders = { 'Cache-Control': 'private, no-store' };
const json = (data: unknown) => Response.json(data, { headers: privateHeaders });
const settingsSlug = 'usable-settings';
const defaultPrices = { in: 2.5, out: 10 };

function access(req: PayloadRequest) {
  if (req.user?.collection !== 'users') throw new APIError('Sign in to the staff workspace at /admin.', 401);
  return { req, user: req.user, overrideAccess: false as const };
}

function recordPath(req: PayloadRequest) {
  const { collection, id } = req.routeParams ?? {};
  const writable = WRITABLE.find((slug) => slug === collection);
  if (!writable || typeof id !== 'string' || !id || id.length > 255) {
    throw new APIError('Unknown collection or invalid record ID.', 400);
  }
  return { collection: writable, id };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

async function body(req: PayloadRequest) {
  const data: unknown = await req.json?.().catch(() => null);
  if (!isRecord(data)) throw new APIError('Expected a JSON object.', 400);
  return data;
}

export const workspaceEndpoints: Endpoint[] = [
  {
    path: '/usable/v1/workspace',
    method: 'get',
    handler: async (req) => {
      const options = access(req);
      const collections = await Promise.all(usableCollections.map(async ({ slug }) => {
        const { docs } = await req.payload.find({ ...options, collection: slug as never, depth: 0, pagination: false });
        return [slug, docs.map((doc) => {
          const { createdAt, updatedAt, ...record } = doc as Record<string, unknown>;
          void createdAt; void updatedAt;
          return record;
        })] as const;
      }));
      const settings = await req.payload.findGlobal({ ...options, slug: settingsSlug, depth: 0 });
      return json({ ...Object.fromEntries(collections), dismissed: settings.dismissed ?? {}, aiPrices: settings.aiPrices ?? defaultPrices });
    },
  },
  {
    path: '/usable/v1/settings',
    method: 'put',
    handler: async (req) => {
      const options = access(req);
      const { dismissed, aiPrices } = await body(req);
      if (!isRecord(dismissed) || !isRecord(aiPrices) || ![aiPrices.in, aiPrices.out].every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) {
        throw new APIError('Invalid workspace settings.', 400);
      }
      await req.payload.updateGlobal({ ...options, slug: settingsSlug, data: { dismissed, aiPrices } as never });
      return json({ ok: true });
    },
  },
  {
    path: '/usable/v1/:collection/:id',
    method: 'put',
    handler: async (req) => {
      const options = access(req);
      const { collection, id } = recordPath(req);
      const data: Record<string, unknown> = { ...await body(req), id };
      const existing = await req.payload.findByID({ ...options, collection, id, depth: 0, disableErrors: true });
      if (existing) {
        // PUT replaces the record; Payload updates only the fields it receives.
        const fields = usableCollections.find(({ slug }) => slug === collection)?.fields ?? [];
        for (const field of fields) {
          if (!('name' in field) || ['id', 'createdAt', 'updatedAt'].includes(field.name)) continue;
          if (!Object.hasOwn(data, field.name)) data[field.name] = null;
        }
        await req.payload.update({ ...options, collection, id, data: data as never });
      } else await req.payload.create({ ...options, collection, data: data as never });
      return json({ ok: true });
    },
  },
  {
    path: '/usable/v1/:collection/:id',
    method: 'delete',
    handler: async (req) => {
      const options = access(req);
      const { collection, id } = recordPath(req);
      await req.payload.delete({ ...options, collection, where: { id: { equals: id } } });
      return json({ ok: true });
    },
  },
];
