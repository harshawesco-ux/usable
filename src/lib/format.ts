/** Small, pure formatting and number helpers shared by every screen. */
export const uid = (): string => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
export const fmt = (n: number): string => { n = Math.max(0, Math.round(n)); return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); };
export const fmtHMS = (n: number): string => { n = Math.max(0, Math.round(n)); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
export const dur = (n: number): string => Math.floor(n / 60) + 'm ' + Math.round(n % 60) + 's';
export const pct = (a: number, b: number): number => (b ? Math.round((a / b) * 100) : 0);
export const dash = (v: number | string | null | undefined, suffix = ''): string => (v == null ? '—' : v + suffix);
export const sum = <T,>(list: T[], fn: (x: T) => number): number => list.reduce((a, x) => a + fn(x), 0);
export const clamp = (n: unknown, lo: number, hi: number, d: number): number => { const v = Number(n); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
export const money = (v: number | null | undefined): string => (v == null ? '—' : '$' + (v < 1 ? v.toFixed(3) : v.toFixed(2)));
export const secs = (v: number | null | undefined): string => (v == null ? '—' : (v / 1000).toFixed(1) + 's');
export const pc1 = (v: number | null | undefined): string => (v == null ? '—' : Math.round(v * 100) + '%');
export const parseClock = (t: string): number | null => { const m = /^(\d{1,3}):([0-5]?\d)$/.exec(String(t || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const fmtWhen = (v: string): string => { if (!v) return 'Not scheduled'; const d = new Date(v); return isNaN(d.getTime()) ? v : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }); };
export const fmtDay = (v?: string | null): string => { if (!v) return '—'; const d = new Date(v); return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString(undefined, { dateStyle: 'medium' }); };
export const cx = (...c: (string | false | null | undefined)[]): string => c.filter(Boolean).join(' ');
export const stripArrow = (t: string): string => t.replace(/\s*[→↗]\s*$/, '').replace(/^\s*←\s*/, '');
export function fmtMetric(key: string, v: number | null): string {
  if (v == null) return '—';
  if (key === 'avgDur') return dur(v);
  if (key === 'ease') return v.toFixed(1);
  return Math.round(v * 100) + '%';
}
export function fmtDelta(def: { kind: string }, d: number | null, rel: number | null): string {
  if (d == null) return '—';
  const sign = d > 0 ? '+' : '−', a = Math.abs(d);
  if (def.kind === 'time') return sign + dur(a) + (rel != null ? ' (' + sign + Math.round(Math.abs(rel) * 100) + '%)' : '');
  if (def.kind === 'score') return sign + a.toFixed(1);
  return sign + Math.round(a * 100) + ' pts';
}
export const slug = (t: string): string => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'issue';
