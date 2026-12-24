import type { InstallCheck, Project } from './types';

/** Version of public/usable.js. Keep in sync with the file's header. */
export const SCRIPT_VERSION = '0.1.1';
export const SCRIPT_PATH = '/usable.js';
export const CHECK_WAIT_MS = 15000;
export const MAX_CHECKS = 10;

const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export type Parsed = { ok: true; url: URL } | { ok: false; error: string };

/** A page address typed by the researcher. A missing scheme becomes https://. Only http(s) is accepted. */
export function parseSiteUrl(input: string): Parsed {
  let s = String(input || '').trim();
  if (!s) return { ok: false, error: 'Enter the address of the page to check.' };
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https?:\/\//i.test(s)) return { ok: false, error: 'Only http:// and https:// addresses can be checked.' };
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try { const u = new URL(s); if (!u.hostname) throw new Error('x'); return { ok: true, url: u }; } catch { return { ok: false, error: 'That does not look like a valid address.' }; }
}
/** The address where usable.js is served. Empty means "this app". */
export function parseScriptUrl(input: string): Parsed | { ok: true; url: null } {
  const s = String(input || '').trim();
  if (!s) return { ok: true, url: null };
  const p = parseSiteUrl(s);
  if (!p.ok) return p;
  if (!/\/usable\.js$/i.test(p.url.pathname)) return { ok: false, error: 'The script address must end with /usable.js.' };
  p.url.hash = ''; p.url.search = '';
  return p;
}
export const scriptSrc = (p: Pick<Project, 'scriptUrl'>, appOrigin: string): string => (p.scriptUrl && p.scriptUrl.trim()) || appOrigin.replace(/\/+$/, '') + SCRIPT_PATH;
export const originOf = (u: string): string => { try { return new URL(u).origin; } catch { return ''; } };
/** The one-line snippet for a project. */
export const buildSnippet = (projectId: string, src: string): string => `<script async src="${escAttr(src)}" data-project="${escAttr(projectId)}"></script>`;
export const buildNextSnippet = (projectId: string, src: string): string =>
  `import Script from 'next/script';\n\n// in app/layout.tsx, inside <body>:\n<Script src="${src.replace(/"/g, '')}" data-project="${projectId.replace(/"/g, '')}" strategy="afterInteractive" />`;

export function newToken(): string {
  const a = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(a); else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}
/** The address opened for a check: the page plus a hash the script recognises. Any existing hash is replaced. */
export function buildCheckUrl(site: URL, token: string, appOrigin: string): string {
  const u = new URL(site.href); u.hash = 'usable-check=' + encodeURIComponent(token) + '&usable-origin=' + encodeURIComponent(appOrigin); return u.href;
}
export type Reply = { status: 'installed' | 'wrong-project'; version: string; foundProject: string; url: string };
/** Validates one message from the opened page. Returns null for anything that is not a reply to THIS check. */
export function interpretReply(data: unknown, token: string, expectedProject: string): Reply | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.usable !== 'installed' || d.token !== token || typeof d.project !== 'string' || typeof d.version !== 'string') return null;
  const clean = (v: unknown, n: number) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, n);
  return { status: d.project === expectedProject ? 'installed' : 'wrong-project', version: clean(d.version, 20), foundProject: clean(d.project, 64), url: clean(d.url, 300) };
}
export const STATUS_LABEL: Record<InstallCheck['status'], string> = { installed: 'Installed', 'wrong-project': 'Installed for another project', 'not-detected': 'Not detected', 'popup-blocked': 'Window blocked', cancelled: 'Window closed' };
export const STATUS_CLASS: Record<InstallCheck['status'], string> = { installed: 'st-ok', 'wrong-project': 'st-watch', 'not-detected': 'st-alert', 'popup-blocked': 'st-insufficient', cancelled: 'st-insufficient' };
/** A page, ignoring query, hash and a trailing slash: the unit an install check is about. */
export function pageKey(u: string): string { try { const x = new URL(u); return x.origin + (x.pathname.replace(/\/+$/, '') || '/'); } catch { return ''; } }
/** The window name that carries the check data (see public/usable.js). */
export const checkWindowName = (token: string, appOrigin: string): string => 'usable-check=' + encodeURIComponent(token) + '&usable-origin=' + encodeURIComponent(appOrigin);
/** Most recent finished check for exactly this page, newest first. Cancelled and blocked windows say nothing about the page, so they are skipped. */
export function latestCheck(p: Pick<Project, 'checks'>, url: string): InstallCheck | null {
  const k = pageKey(url); if (!k) return null;
  return (p.checks || []).find((c) => pageKey(c.url) === k && c.status !== 'cancelled' && c.status !== 'popup-blocked') || null;
}
