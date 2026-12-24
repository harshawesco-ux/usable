'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Btn, EmptyBox, LinkButton, QSelect } from '@/components/ui';
import { roundsOf, type Model, type Scope } from '@/lib/model';
import { useActions } from './actions';
import { useRoute } from '@/lib/useRoute';
import { useModel } from '@/lib/store';
import type { Project } from '@/lib/types';

/** The loaded read model. Screens render inside the shell, which only shows them once data is ready. */
export function useM(): Model { return useModel() as Model; }

export function NoStudies({ p }: { p: Project }) {
  const a = useActions();
  return <EmptyBox title="No studies in this project yet" actions={<Btn onClick={() => a.newStudy(p.id)}>+ Create the first study</Btn>}>Create a study first. Sessions, analytics, findings and insights are collected per study and rolled up here.</EmptyBox>;
}
export function NoSessions({ p, sc }: { p: Project; sc: Scope }) {
  const { ph } = useRoute();
  return (
    <EmptyBox title="No sessions yet for this scope" actions={sc.study ? <LinkButton href={ph(p.id, 'plan', { study: sc.study.id })}>Open study setup →</LinkButton> : <LinkButton href={ph(p.id, '')}>Go to studies →</LinkButton>}>
      Sessions appear after participants complete a published study. This prototype only contains synthetic sessions for the seeded studies.
    </EmptyBox>
  );
}

/** Scope selector for project-level pages: all studies, or one. Inside a study it becomes the round selector. */
export function ScopeBar({ p, sc }: { p: Project; sc: Scope }) {
  const { study } = useRoute();
  if (study) return <RoundBar sc={sc} />;
  return (
    <div className="ctx">
      <label htmlFor="scope">SCOPE</label>
      <QSelect id="scope" name="study" value={sc.study ? sc.study.id : ''} options={[['', 'All studies in ' + p.name], ...sc.all.map((s): [string, string] => [s.id, s.name])]} />
      <span className="muted">{sc.study ? <>Showing <b>{sc.study.name}</b> only. Page-based views (journeys, funnel, heatmaps) are available.</> : <>Rolled up across {sc.all.length} stud{sc.all.length === 1 ? 'y' : 'ies'} in this project.</>}</span>
    </div>
  );
}
export function RoundBar({ sc }: { sc: Scope }) {
  const { round } = useRoute();
  const st = sc.study, n = st ? roundsOf(st).length : 1;
  if (!st || n < 2) return null;
  const opts: [string, string][] = [['latest', 'Latest round'], ['all', 'All rounds']];
  for (let i = 1; i <= n; i++) opts.push(['r' + i, 'Round ' + i]);
  return <div className="ctx"><label htmlFor="roundsel">ROUND</label><QSelect id="roundsel" name="round" value={round} options={opts} /><span className="muted">Sessions are grouped by test round. Compare rounds to check whether a fix worked.</span></div>;
}
export function NotFound({ text, href, label }: { text: string; href: string; label: string }) {
  return <div className="page"><EmptyBox title={text} actions={<LinkButton href={href}>{label} →</LinkButton>}>{''}</EmptyBox></div>;
}
export const Row = ({ children }: { children: ReactNode }) => <div className="row">{children}</div>;

/** A search box that writes into the URL (?q=) after a short pause. */
export function QSearch({ id, placeholder }: { id: string; placeholder?: string }) {
  const { q, setQ } = useRoute();
  const [v, setV] = useState(q.q || '');
  useEffect(() => { setV(q.q || ''); }, [q.q]);
  useEffect(() => { if (v === (q.q || '')) return; const t = setTimeout(() => setQ({ q: v }), 250); return () => clearTimeout(t); }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return <input className="filter" type="search" id={id} name="q" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} />;
}
