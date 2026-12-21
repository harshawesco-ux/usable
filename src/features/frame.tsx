'use client';
import Link from '@/components/link';
import type { ReactNode } from 'react';
import { Chip, Page, Tabs } from '@/components/ui';
import { hasTele, latestRound, methodLabel } from '@/lib/model';
import { useRoute } from '@/lib/useRoute';
import { useM } from './common';

/** The study banner, plus the Insights sub-navigation when you are inside the Insights step. */
export function StudyChrome() {
  const m = useM(), { project: p, study: st, ph, parts } = useRoute();
  if (!p || !st) return null;
  const tab = parts[4] || '', sub = parts[5] || '', r = latestRound(st);
  const items: [string, string, string][] = [['', 'Observations & insights', ph(p.id, 'observations', { study: st.id })]];
  if (hasTele(st)) {
    items.push(['patterns', 'Detected patterns', ph(p.id, 'patterns', { study: st.id })], ['feedback', 'Participant feedback', ph(p.id, 'feedback', { study: st.id })], ['analytics', 'Analytics', ph(p.id, 'analytics', { study: st.id })], ['cohorts', 'Cohorts', ph(p.id, 'cohorts', { study: st.id })]);
    if (m.hasAI(st)) items.push(['ai', 'AI observability', ph(p.id, 'ai', { study: st.id })]);
  }
  return (
    <>
      <div className="studybar"><Chip cls="study">{methodLabel(st)}</Chip> <b>{st.name}</b>{hasTele(st) ? <span className="muted"> · {r.name} · build {r.build}</span> : null}</div>
      {tab === 'insights' ? <Tabs items={items} active={sub} /> : null}
    </>
  );
}
export const SPage = ({ children }: { children: ReactNode }) => <Page><StudyChrome />{children}</Page>;
/** A page that lives both at project level and inside a study. */
export function Frame({ children }: { children: ReactNode }) {
  const { study } = useRoute();
  return study ? <SPage>{children}</SPage> : <Page>{children}</Page>;
}
export { Link };
