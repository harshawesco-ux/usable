/**
 * Copy this file to  app/api/usable/v1/[...path]/route.ts  in the Next.js app that hosts Payload.
 * It translates the app's contract (docs/BACKEND.md) into Payload's Local API. Nothing else knows about Payload.
 *   GET    /api/usable/v1/workspace            -> every collection + settings
 *   PUT    /api/usable/v1/<collection>/<id>    -> upsert one record
 *   DELETE /api/usable/v1/<collection>/<id>    -> delete one record
 *   PUT    /api/usable/v1/settings             -> { dismissed, aiPrices }
 * Access control from the collections applies (signed-in Payload users only), because every call passes the caller's user.
 */
import config from '@payload-config';
import { getPayload } from 'payload';
import { NextResponse, type NextRequest } from 'next/server';
import { WRITABLE, usableCollections } from './collections';

type Ctx = { params: Promise<{ path: string[] }> };
const SYSTEM_FIELDS = ['createdAt', 'updatedAt', '_status'];
const clean = (doc: Record<string, unknown>) => { const o: Record<string, unknown> = {}; for (const k of Object.keys(doc)) if (!SYSTEM_FIELDS.includes(k)) o[k] = doc[k] === null ? undefined : doc[k]; return o; };
const fail = (status: number, message: string) => NextResponse.json({ error: message }, { status });

async function who(req: NextRequest) {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: req.headers });
  return { payload, user };
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  if (path.join('/') !== 'workspace') return fail(404, 'Not found');
  const { payload, user } = await who(req);
  if (!user) return fail(401, 'Sign in at /admin first');
  const out: Record<string, unknown> = {};
  for (const c of usableCollections) {
    const res = await payload.find({ collection: c.slug as never, limit: 0, pagination: false, depth: 0, user, overrideAccess: false });
    out[c.slug] = res.docs.map((d) => clean(d as unknown as Record<string, unknown>));
  }
  const s = (await payload.findGlobal({ slug: 'usable-settings' as never, user, overrideAccess: false })) as unknown as Record<string, unknown>;
  out.dismissed = s.dismissed || {}; out.aiPrices = s.aiPrices || { in: 2.5, out: 10 };
  return NextResponse.json(out);
}

export async function PUT(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const { payload, user } = await who(req);
  if (!user) return fail(401, 'Sign in at /admin first');
  const body = (await req.json()) as Record<string, unknown>;
  if (path[0] === 'settings' && path.length === 1) {
    await payload.updateGlobal({ slug: 'usable-settings' as never, data: { dismissed: body.dismissed || {}, aiPrices: body.aiPrices || { in: 2.5, out: 10 } } as never, user, overrideAccess: false });
    return NextResponse.json({ ok: true });
  }
  const [collection, rawId] = path;
  if (!collection || !rawId || !(WRITABLE as readonly string[]).includes(collection)) return fail(400, 'Unknown or read-only collection');
  const id = decodeURIComponent(rawId);
  const found = await payload.find({ collection: collection as never, where: { id: { equals: id } }, limit: 1, depth: 0, user, overrideAccess: false });
  // A save from the app replaces the whole record. Payload's update only touches the fields it is given, so fields the app left out
  // (cleared optional values) are set to null explicitly, otherwise the old value would come back on the next load.
  const def = usableCollections.find((c) => c.slug === collection);
  const merged: Record<string, unknown> = { ...body, id };
  for (const f of (def ? def.fields : []) as { name?: string }[]) if (f.name && f.name !== 'id' && !SYSTEM_FIELDS.includes(f.name) && !(f.name in merged)) merged[f.name] = null; // Payload adds createdAt/updatedAt to the config at start-up
  const data = merged as never;
  if (found.docs.length) await payload.update({ collection: collection as never, id: (found.docs[0] as { id: string }).id, data, user, overrideAccess: false });
  else await payload.create({ collection: collection as never, data, user, overrideAccess: false });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const { payload, user } = await who(req);
  if (!user) return fail(401, 'Sign in at /admin first');
  const [collection, rawId] = path;
  if (!collection || !rawId || !(WRITABLE as readonly string[]).includes(collection)) return fail(400, 'Unknown or read-only collection');
  await payload.delete({ collection: collection as never, where: { id: { equals: decodeURIComponent(rawId) } }, user, overrideAccess: false });
  return NextResponse.json({ ok: true });
}
