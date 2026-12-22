/* Run with:  npm run test:repository   (no browser, no backend needed) */
import assert from 'node:assert/strict';
import { createHttpRepository } from '../src/lib/repository/http';
import { createLocalRepository, defaultSnapshot, normalize } from '../src/lib/repository/local';
import { rm, up } from '../src/lib/repository/types';
import { STORAGE_KEY } from '../src/lib/config';

let passed = 0, failed = 0;
const test = async (name: string, fn: () => Promise<void> | void) => { try { await fn(); passed++; console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n  ' + (e as Error).message); } };

type Call = { url: string; method: string; body?: string; credentials?: string; headers: Record<string, string> };
function mockFetch(handler: (c: Call) => { status?: number; json?: unknown }) {
  const calls: Call[] = [];
  (globalThis as any).fetch = async (url: string, init: RequestInit = {}) => {
    const c: Call = { url, method: (init.method as string) || 'GET', body: init.body as string | undefined, credentials: init.credentials as string, headers: init.headers as Record<string, string> };
    calls.push(c); const r = handler(c);
    return { ok: (r.status || 200) < 400, status: r.status || 200, json: async () => r.json ?? {} } as Response;
  };
  return calls;
}
const snap = defaultSnapshot();

(async () => {
  await test('HTTP load: GET /v1/workspace with cookies and JSON headers', async () => {
    const calls = mockFetch(() => ({ json: { projects: [{ id: 'p9', name: 'P', description: '' }], studies: [], findings: [] } }));
    const s = await createHttpRepository({ baseUrl: 'https://api.test/x' }).load();
    assert.equal(calls[0].url, 'https://api.test/x/v1/workspace'); assert.equal(calls[0].method, 'GET'); assert.equal(calls[0].credentials, 'include');
    assert.equal(calls[0].headers['Content-Type'], 'application/json'); assert.equal(s.projects[0].id, 'p9');
  });
  await test('HTTP load fills anything the backend leaves out (sessions, team, settings)', async () => {
    mockFetch(() => ({ json: { projects: [], studies: [], findings: [] } }));
    const s = await createHttpRepository({ baseUrl: 'https://api.test' }).load();
    assert.ok(s.sessions.length > 0 && Array.isArray(s.team) && s.aiPrices.in === 2.5 && typeof s.dismissed === 'object');
  });
  await test('Payload mode keeps an empty workspace empty and prompts for staff sign-in', async () => {
    const json = Object.fromEntries(['projects', 'studies', 'sessions', 'findings', 'observations', 'insights', 'participants', 'interviews', 'team', 'cohorts'].map((key) => [key, []]));
    const repo = createHttpRepository({ baseUrl: '/api/usable', useDemoSessions: false });
    mockFetch(() => ({ json }));
    assert.deepEqual((await repo.load()).sessions, []);
    mockFetch(() => ({ json: { projects: [] } }));
    await assert.rejects(() => repo.load(), /incomplete workspace/);
    mockFetch(() => ({ status: 401 }));
    await assert.rejects(() => repo.load(), /Sign in to Payload/);
  });
  await test('HTTP load repairs old/partial studies and findings', async () => {
    mockFetch(() => ({ json: { projects: [], studies: [{ id: 's1', projectId: 'p1', name: 'S', environment: 'Live web application', tasks: null }], findings: [{ id: 'f1', projectId: 'p1', title: 'T', severity: 'Low', status: 'In progress', impact: 1, frequency: 1, confidence: 1 }] } }));
    const s = await createHttpRepository({ baseUrl: 'https://api.test' }).load();
    assert.ok(Array.isArray(s.studies[0].rounds) && s.studies[0].rounds.length >= 1 && Array.isArray(s.studies[0].tasks));
    assert.equal(s.findings[0].state, 'assigned'); assert.equal(s.findings[0].assigneeId, null); assert.ok(Array.isArray(s.findings[0].history));
  });
  await test('HTTP apply: upsert is PUT /v1/{collection}/{id} with the entity as JSON', async () => {
    const calls = mockFetch(() => ({}));
    await createHttpRepository({ baseUrl: 'https://api.test' }).apply([up('findings', { id: 'f 1', title: 'x' } as any)], snap);
    assert.equal(calls[0].url, 'https://api.test/v1/findings/f%201'); assert.equal(calls[0].method, 'PUT'); assert.deepEqual(JSON.parse(calls[0].body!), { id: 'f 1', title: 'x' });
  });
  await test('HTTP apply: remove is DELETE; settings is PUT /v1/settings', async () => {
    const calls = mockFetch(() => ({}));
    await createHttpRepository({ baseUrl: 'https://api.test' }).apply([rm('observations', 'o1'), { op: 'settings', settings: { dismissed: { k: true }, aiPrices: { in: 1, out: 2 } } }], snap);
    assert.equal(calls[0].method, 'DELETE'); assert.equal(calls[0].url, 'https://api.test/v1/observations/o1');
    assert.equal(calls[1].url, 'https://api.test/v1/settings'); assert.deepEqual(JSON.parse(calls[1].body!), { dismissed: { k: true }, aiPrices: { in: 1, out: 2 } });
  });
  await test('HTTP apply: several changes are sent in order', async () => {
    const calls = mockFetch(() => ({}));
    await createHttpRepository({ baseUrl: 'https://api.test' }).apply([up('findings', { id: 'a' }), up('studies', { id: 'b' }), rm('findings', 'c')], snap);
    assert.deepEqual(calls.map((c) => c.method + ' ' + c.url.split('/v1/')[1]), ['PUT findings/a', 'PUT studies/b', 'DELETE findings/c']);
  });
  await test('HTTP errors reject with a readable message (the app shows a toast)', async () => {
    mockFetch(() => ({ status: 500 }));
    await assert.rejects(() => createHttpRepository({ baseUrl: 'https://api.test' }).apply([up('findings', { id: 'z' })], snap), /PUT \/v1\/findings\/z failed \(500\)/);
    mockFetch(() => ({ status: 401 }));
    await assert.rejects(() => createHttpRepository({ baseUrl: 'https://api.test' }).load(), /401/);
  });
  await test('HTTP: custom headers (for tokens) are added to every call', async () => {
    const calls = mockFetch(() => ({ json: { projects: [], studies: [], findings: [] } }));
    const repo = createHttpRepository({ baseUrl: 'https://api.test', headers: async () => ({ Authorization: 'Bearer abc' }) });
    await repo.load(); await repo.apply([rm('team', 't1')], snap);
    assert.ok(calls.every((c) => c.headers.Authorization === 'Bearer abc'));
  });
  await test('HTTP repository kind is "http"; has no reset (backend data is never wiped by the UI)', () => { const r = createHttpRepository({ baseUrl: 'x' }); assert.equal(r.kind, 'http'); assert.equal(r.reset, undefined); });

  // ---- local demo storage
  const store: Record<string, string> = {};
  (globalThis as any).localStorage = { getItem: (k: string) => (k in store ? store[k] : null), setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
  await test('Local: first load is the demo data', async () => { const s = await createLocalRepository().load(); assert.ok(s.projects.length === 3 && s.studies.length === 4 && s.sessions.length > 50); });
  await test('Local: apply saves, reload returns the edit, sessions are not stored', async () => {
    const r = createLocalRepository(), s = await r.load(); s.projects.push({ id: 'new', name: 'Mine', description: '' }); await r.apply([up('projects', s.projects[3])], s);
    assert.ok(!('sessions' in JSON.parse(store[STORAGE_KEY])) || JSON.parse(store[STORAGE_KEY]).sessions === undefined);
    const again = await createLocalRepository().load(); assert.ok(again.projects.some((p) => p.id === 'new')); assert.ok(again.sessions.length > 50);
  });
  await test('Local: corrupt storage falls back to the demo instead of crashing', async () => { store[STORAGE_KEY] = '{broken'; const s = await createLocalRepository().load(); assert.equal(s.projects.length, 3); });
  await test('Local: reset removes saved edits', async () => { const r = createLocalRepository(); const s0 = await r.load(); s0.projects.push({ id: 'x', name: 'x', description: '' }); await r.apply([], s0); const s = await r.reset!(); assert.equal(s.projects.length, 3); assert.equal(store[STORAGE_KEY], undefined); });
  await test('normalize: null / non-object input gives the demo', () => { assert.equal(normalize(null).projects.length, 3); assert.equal(normalize({} as any).projects.length, 3); });
  await test('normalize does not mutate and fills settings when they are malformed', () => { const s = normalize({ projects: [], studies: [], findings: [], aiPrices: { in: 'x', out: null } as any, dismissed: 5 as any }); assert.deepEqual(s.aiPrices, { in: 2.5, out: 10 }); assert.deepEqual(s.dismissed, {}); });

  console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
})();
