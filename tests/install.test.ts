/* Run with:  npm run test:install */
import assert from 'node:assert/strict';
import { buildCheckUrl, buildNextSnippet, checkWindowName, pageKey, buildSnippet, interpretReply, latestCheck, newToken, originOf, parseScriptUrl, parseSiteUrl, scriptSrc } from '../src/lib/install';
import type { InstallCheck } from '../src/lib/types';

let passed = 0, failed = 0;
const test = (name: string, fn: () => void) => { try { fn(); passed++; console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n  ' + (e as Error).message); } };

test('snippet is exactly one line with the project key and an async src', () => {
  const s = buildSnippet('p1', 'https://usable.example.com/usable.js');
  assert.equal(s, '<script async src="https://usable.example.com/usable.js" data-project="p1"></script>'); assert.ok(!s.includes('\n'));
});
test('snippet escapes quotes and angle brackets in the key and address', () => {
  const s = buildSnippet('a"><img src=x onerror=1>', 'https://x.test/usable.js?"><script>');
  assert.ok(!/"><img/.test(s) && !s.includes('<script>alert') && (s.match(/<script/g) || []).length === 1, s);
  assert.ok(s.includes('&quot;') && s.includes('&lt;img'));
});
test('Next.js snippet carries the same key and address and strips quotes', () => {
  const s = buildNextSnippet('p"1', 'https://u.test/usable.js'); assert.ok(s.includes('data-project="p1"') && s.includes('src="https://u.test/usable.js"') && s.includes("next/script"));
});
test('scriptSrc: default is this app + /usable.js; override wins; trailing slash ignored', () => {
  assert.equal(scriptSrc({}, 'https://app.test'), 'https://app.test/usable.js'); assert.equal(scriptSrc({}, 'https://app.test/'), 'https://app.test/usable.js');
  assert.equal(scriptSrc({ scriptUrl: 'https://cdn.test/usable.js' }, 'https://app.test'), 'https://cdn.test/usable.js'); assert.equal(scriptSrc({ scriptUrl: '   ' }, 'https://app.test'), 'https://app.test/usable.js');
});
test('parseSiteUrl accepts http(s) and adds https:// when the scheme is missing', () => {
  const a = parseSiteUrl('example.com/page'); assert.ok(a.ok && a.url.href === 'https://example.com/page');
  const b = parseSiteUrl('  http://localhost:4000/x?y=1#h '); assert.ok(b.ok && b.url.origin === 'http://localhost:4000');
});
test('parseSiteUrl rejects empty input and dangerous or unsupported schemes', () => {
  for (const bad of ['', '   ', 'javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd', 'ftp://x.test', 'http://', 'https://']) { const r = parseSiteUrl(bad); assert.ok(!r.ok, 'should reject ' + bad); }
});
test('parseScriptUrl: empty is allowed (use this app); must end in /usable.js; query and hash are dropped', () => {
  const e = parseScriptUrl(''); assert.ok(e.ok && e.url === null);
  assert.ok(!parseScriptUrl('https://x.test/other.js').ok); assert.ok(!parseScriptUrl('javascript:alert(1)').ok);
  const g = parseScriptUrl('https://x.test/a/usable.js?v=1#z'); assert.ok(g.ok && g.url && g.url.href === 'https://x.test/a/usable.js');
});
test('buildCheckUrl replaces any existing hash and carries the token and the app origin', () => {
  const u = new URL(buildCheckUrl(new URL('https://site.test/p?x=1#old'), 'abc123def456', 'https://app.test'));
  assert.equal(u.origin + u.pathname + u.search, 'https://site.test/p?x=1'); assert.equal(u.hash, '#usable-check=abc123def456&usable-origin=https%3A%2F%2Fapp.test');
});
test('tokens are 24 hex characters and differ each time', () => { const a = newToken(), b = newToken(); assert.match(a, /^[0-9a-f]{24}$/); assert.notEqual(a, b); });
test('interpretReply: matching token and project means installed', () => {
  const r = interpretReply({ usable: 'installed', token: 't1', project: 'p1', version: '0.1.0', url: 'https://s.test/x' }, 't1', 'p1'); assert.deepEqual(r, { status: 'installed', version: '0.1.0', foundProject: 'p1', url: 'https://s.test/x' });
});
test('interpretReply: a different project key is reported as wrong-project', () => { const r = interpretReply({ usable: 'installed', token: 't1', project: 'other', version: '0.1.0', url: '' }, 't1', 'p1'); assert.equal(r && r.status, 'wrong-project'); assert.equal(r && r.foundProject, 'other'); });
test('interpretReply ignores anything that is not a reply to this check', () => {
  const ok = { usable: 'installed', token: 't1', project: 'p1', version: '0.1.0', url: '' };
  for (const bad of [null, undefined, 'x', 5, {}, { ...ok, token: 'other' }, { ...ok, usable: 'hello' }, { ...ok, project: 5 }, { ...ok, version: null }]) assert.equal(interpretReply(bad, 't1', 'p1'), null);
});
test('interpretReply strips control characters and caps lengths', () => {
  const r = interpretReply({ usable: 'installed', token: 't', project: 'a\u0000b\nc' + 'x'.repeat(200), version: '9'.repeat(50), url: 'u'.repeat(1000) }, 't', 'p1')!;
  assert.ok(r.foundProject.length <= 64 && !/[\u0000-\u001f]/.test(r.foundProject) && r.version.length <= 20 && r.url.length <= 300);
});
test('originOf handles bad input', () => { assert.equal(originOf('https://a.test/x?y#z'), 'https://a.test'); assert.equal(originOf('nope'), ''); assert.equal(originOf(''), ''); });
test('pageKey ignores query, hash and a trailing slash but keeps the path', () => {
  assert.equal(pageKey('https://a.test/x/?y=1#z'), 'https://a.test/x'); assert.equal(pageKey('https://a.test'), 'https://a.test/'); assert.equal(pageKey('https://a.test/'), 'https://a.test/'); assert.notEqual(pageKey('https://a.test/x'), pageKey('https://a.test/y')); assert.equal(pageKey('nope'), '');
});
test('window name carries the same token and origin as the hash', () => {
  const n = checkWindowName('abc123def456', 'https://app.test'); assert.equal(n, 'usable-check=abc123def456&usable-origin=https%3A%2F%2Fapp.test'); assert.ok(!n.startsWith('_'));
});
test('latestCheck is per page: another page on the same site does not count; cancelled and blocked are skipped', () => {
  const c = (id: string, status: InstallCheck['status'], url: string): InstallCheck => ({ id, at: '2026-01-01', url, origin: new URL(url).origin, status });
  const checks = [c('1', 'cancelled', 'https://a.test/p'), c('2', 'popup-blocked', 'https://a.test/p'), c('3', 'not-detected', 'https://a.test/p'), c('4', 'installed', 'https://a.test/p'), c('5', 'installed', 'https://a.test/other'), c('6', 'installed', 'https://b.test/')];
  assert.equal(latestCheck({ checks }, 'https://a.test/p?utm=1#x')!.id, '3'); assert.equal(latestCheck({ checks }, 'https://a.test/other')!.id, '5'); assert.equal(latestCheck({ checks }, 'https://a.test/third'), null); assert.equal(latestCheck({ checks }, 'https://b.test')!.id, '6'); assert.equal(latestCheck({}, 'https://a.test/p'), null); assert.equal(latestCheck({ checks }, 'garbage'), null);
});
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
