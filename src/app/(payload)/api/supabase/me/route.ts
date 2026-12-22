import { fromSupabaseUrl, withSupabase } from '@supabase/server';

const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  if (!/^Bearer\s+\S+$/i.test(request.headers.get('authorization') ?? '')) {
    return Response.json({ error: 'A Supabase user access token is required.' }, {
      status: 401,
      headers: { ...headers, 'WWW-Authenticate': 'Bearer' },
    });
  }

  const url = process.env.SUPABASE_URL?.trim();
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) {
    return Response.json({ error: 'Supabase is not configured on this server.' }, { status: 503, headers });
  }

  const verify = withSupabase({
    auth: 'user',
    audience: 'authenticated',
    issuer: fromSupabaseUrl(url),
    cors: 'disabled',
  }, async (_request, { userClaims }) => {
    if (!userClaims?.id || userClaims.role !== 'authenticated') {
      return Response.json({ error: 'A Supabase user access token is required.' }, { status: 401, headers });
    }
    return Response.json({ id: userClaims.id }, { headers });
  });

  const response = await verify(request);
  if (response.ok) return response;
  if (response.status === 401 || response.status === 403) {
    return Response.json({ error: 'The Supabase user access token could not be verified.' }, {
      status: 401,
      headers: { ...headers, 'WWW-Authenticate': 'Bearer' },
    });
  }
  return Response.json({ error: 'Supabase verification is unavailable.' }, { status: 503, headers });
}
