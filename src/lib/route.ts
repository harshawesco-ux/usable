import type { Model } from './model';

/** Query values for links. Empty values are dropped. */
export type Q = Record<string, string | number | null | undefined>;
export function qs(o?: Q | null): string {
  const u = new URLSearchParams();
  Object.keys(o || {}).forEach((k) => { const v = (o as Q)[k]; if (v !== undefined && v !== null && v !== '') u.set(k, String(v)); });
  const s = u.toString();
  return s ? '?' + s : '';
}

const STUDY_ONLY = new Set(['sessions', 'analytics', 'cohorts', 'ai', 'plan', 'participants', 'resolutions', 'observations', 'patterns', 'feedback']);
const MAP: Record<string, string> = { analytics: 'insights/analytics', cohorts: 'insights/cohorts', ai: 'insights/ai', observations: 'insights', patterns: 'insights/patterns', feedback: 'insights/feedback' };

/**
 * One place that decides every address in the app.
 *   ph(projectId, 'issues')                         -> /p/<project>/issues
 *   ph(projectId, 'plan', { study })                -> /p/<project>/s/<study>/plan
 *   ph(projectId, 'analytics', { study, view: ... }) -> /p/<project>/s/<study>/insights/analytics?view=...
 * Section names that only make sense inside a study are placed under that study automatically
 * (using the study you are in, or the one that owns the session / trace / issue being linked).
 */
export function makePh(m: Model | null, currentStudy: string | null) {
  return function ph(pid: string, tab: string, qIn?: Q | null): string {
    const q: Q = { ...(qIn || {}) };
    const seg = String(tab || '').split('/').filter(Boolean);
    let head = seg[0] || '';
    const rest = seg.slice(1);
    let sid = String(q.study || '');
    delete q.study;
    if (head === 'findings') head = 'issues';
    if (!sid && m) {
      if (head === 'sessions' && rest[0]) sid = m.studyOfSession(rest[0]);
      else if (head === 'ai' && rest[0]) sid = m.studyOfTrace(rest[0]);
      else if (head === 'issues' && rest[0]) sid = m.studyOfFinding(rest[0]);
    }
    if (!sid && currentStudy && STUDY_ONLY.has(head)) sid = currentStudy;
    const base = '/p/' + pid;
    if (head === 'reports' || head === 'team' || head === 'install') { if (sid && head === 'reports') q.study = sid; return base + '/' + head + qs(q); }
    if (!head) return (sid ? base + '/s/' + sid : base) + qs(q);
    if (!sid) {
      if (head === 'issues' || head === 'insights') return base + '/' + head + (rest.length ? '/' + rest.join('/') : '') + qs(q);
      return base + qs(q);
    }
    return base + '/s/' + sid + '/' + (MAP[head] || head) + (rest.length ? '/' + rest.join('/') : '') + qs(q);
  };
}
export type PhFn = ReturnType<typeof makePh>;
