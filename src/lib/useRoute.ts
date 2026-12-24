'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import { navigate } from './navigate';
import { makePh, qs, type Q } from './route';
import { useModel } from './store';

/** Everything a screen needs to know about where it is: ids, the current study, query values, URL builders. */
export function useRoute() {
  const search = useSearchParams();
  const pathname = usePathname() || '/';
  const m = useModel();
  // Ids come from the URL path (/p/:project/s/:study/:tab/:sub/:sub2) so this also works inside layouts.
  const parts = pathname.split('/').filter(Boolean);
  const inStudy = parts[0] === 'p' && parts[2] === 's';
  const off = inStudy ? 4 : 2;
  const tab = parts[0] === 'p' ? parts[off] || '' : '';
  const sub = parts[0] === 'p' ? parts[off + 1] : undefined;
  const sub2 = parts[0] === 'p' ? parts[off + 2] : undefined;
  const params = { projectId: parts[0] === 'p' ? parts[1] : undefined, studyId: inStudy ? parts[3] : undefined, tab, sub, sub2,
    sessionId: inStudy && tab === 'sessions' ? sub : undefined, issueId: tab === 'issues' ? sub : undefined, traceId: inStudy && tab === 'insights' && sub === 'ai' ? sub2 : undefined };
  const q = useMemo(() => { const o: Record<string, string> = {}; if (search) search.forEach((v, k) => { o[k] = v; }); return o; }, [search]);
  const pid = params.projectId || '';
  const project = m ? m.projectById(pid) : null;
  const found = m && params.studyId ? m.studyById(params.studyId) : null;
  /** A study only counts when it belongs to the project in the address (otherwise the pages show "not found"). */
  const study = found && found.projectId === pid ? found : null;
  const ph = useMemo(() => makePh(m, params.studyId || null), [m, params.studyId]);
  const setQ = useCallback((patch: Q) => { const next: Q = { ...q, ...patch }; navigate(pathname + qs(next)); }, [q, pathname]);
  const go = useCallback((href: string) => navigate(href), []);
  const replace = useCallback((href: string) => navigate(href, { replace: true }), []);
  const round = q.round || 'latest';
  /** Scope for selectors: a study from the URL path, or a ?study= filter on project-level pages. */
  const ctx = { study: study ? study.id : q.study, round };
  return { pid, project, study, q, round, ph, setQ, go, params, pathname, replace, ctx, parts, tab, sub, sub2, inStudy };
}
export type RouteInfo = ReturnType<typeof useRoute>;
