import type { Snapshot } from '../types';
import { normalize } from './local';
import type { Repository } from './types';

export interface HttpOptions { baseUrl: string; headers?: () => Record<string, string> | Promise<Record<string, string>>; useDemoSessions?: boolean }

/**
 * Talks to your backend over HTTPS. Contract (see docs/BACKEND.md):
 *   GET    {base}/v1/workspace            -> Snapshot (all collections + sessions)
 *   PUT    {base}/v1/{collection}/{id}    -> upsert one entity (JSON body)
 *   DELETE {base}/v1/{collection}/{id}    -> remove one entity
 *   PUT    {base}/v1/settings             -> { dismissed, aiPrices }
 * Cookies are sent (credentials: 'include'), so cookie sessions work; your API must allow this origin (CORS).
 */
export function createHttpRepository({ baseUrl, headers, useDemoSessions = true }: HttpOptions): Repository {
  const call = async (path: string, init: RequestInit = {}) => {
    const extra = headers ? await headers() : {};
    const res = await fetch(`${baseUrl}${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...extra, ...(init.headers as Record<string, string> | undefined) } });
    if (baseUrl === '/api/usable' && res.status === 401) throw new Error('Sign in to Payload to access this workspace.');
    if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} failed (${res.status})`);
    return res;
  };
  return {
    kind: 'http',
    async load() {
      const res = await call('/v1/workspace');
      const raw = (await res.json()) as Partial<Snapshot>;
      if (!useDemoSessions && (!raw || !['projects', 'studies', 'sessions', 'findings', 'observations', 'insights', 'participants', 'interviews', 'team', 'cohorts'].every((key) => Array.isArray(raw[key as keyof Snapshot])))) {
        throw new Error('Payload returned an incomplete workspace.');
      }
      const snapshot = normalize(raw);
      if (!useDemoSessions) snapshot.sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
      return snapshot;
    },
    async apply(changes) {
      for (const c of changes) {
        if (c.op === 'upsert') await call(`/v1/${c.collection}/${encodeURIComponent(c.entity.id)}`, { method: 'PUT', body: JSON.stringify(c.entity) });
        else if (c.op === 'remove') await call(`/v1/${c.collection}/${encodeURIComponent(c.id)}`, { method: 'DELETE' });
        else await call('/v1/settings', { method: 'PUT', body: JSON.stringify(c.settings) });
      }
    },
  };
}
