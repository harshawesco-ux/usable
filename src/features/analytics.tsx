'use client';
import Link from '@/components/link';
import { Heatmap, Sankey } from '@/components/charts';
import { DataTable, EmptyBox, Metric, Panel, QSelect, Synth, Tabs, Notice } from '@/components/ui';
import { dur, pct } from '@/lib/format';
import { FR, pageRows } from '@/lib/model';
import type { Project, Study } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { NoSessions, NoStudies, NotFound, ScopeBar, useM } from './common';
import { Frame } from './frame';
import { PageHead } from '@/components/ui';

/** One row per study: how each is doing, side by side. */
export function ComparisonTable({ p, studies }: { p: Project; studies: Study[] }) {
  const m = useM(), { ph } = useRoute();
  return (
    <DataTable head={['Study', 'Environment', 'Sessions', 'Task success', 'Avg time', 'With friction', 'Top exit page', 'Open issues']}>
      {studies.map((s) => {
        const l = m.sessionsFor([s], 'all'), t = m.stats(l), open = m.data.findings.filter((f) => f.studyId === s.id && f.state !== 'verified' && f.state !== 'wontfix').length;
        const worst = pageRows(l).sort((x, y) => y.exits - x.exits)[0];
        return <tr key={s.id}><td><Link href={ph(p.id, 'analytics', { study: s.id })}>{s.name}</Link></td><td>{s.environment}</td><td>{t.n}</td><td>{t.rate == null ? '—' : t.rate + '%'}</td><td>{t.avg == null ? '—' : dur(t.avg)}</td><td>{t.n ? pct(t.fr, t.n) + '%' : '—'}</td><td>{worst && worst.exits ? `${worst.page} (${worst.exits})` : '—'}</td><td>{open}</td></tr>;
      })}
    </DataTable>
  );
}

function NeedStudy({ p, what, tab }: { p: Project; what: string; tab: string }) {
  const m = useM(), { ph, q } = useRoute();
  return <EmptyBox title={'Choose a study for ' + what} actions={<>{m.studiesOf(p.id).map((s) => <Link key={s.id} className="sbtn" href={ph(p.id, tab, { ...q, study: s.id })}>{s.name} →</Link>)}</>}>Pages and steps differ between studies, so {what} are calculated per study rather than blended together.</EmptyBox>;
}

export function AnalyticsPage() {
  const m = useM(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, st ? st.id : q.study, round), views = ['performance', 'journeys', 'dropoffs', 'heatmaps', 'friction'], view = views.includes(q.view) ? q.view : 'performance';
  const head = <PageHead eyebrow="PROJECT / ANALYTICS" title="Analytics" desc={`Behavioral analysis for ${p.name}.`} />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  const synth = <Synth text="All numbers are calculated from the synthetic sessions that belong to the selected scope." />;
  if (!sc.sessions.length) return <Frame>{head}<ScopeBar p={p} sc={sc} />{synth}<NoSessions p={p} sc={sc} /></Frame>;
  const t = (v: string): [string, string, string] => [v, ({ performance: 'Performance', journeys: 'Journeys', dropoffs: 'Page performance & drop-offs', heatmaps: 'Heatmaps', friction: 'Friction' } as Record<string, string>)[v], ph(p.id, 'analytics', { ...q, view: v })];
  const stt = m.stats(sc.sessions);
  let body;
  if (view === 'performance') {
    body = (
      <>
        <div className="metrics"><Metric label="Sessions" value={stt.n} /><Metric label="Task success" value={stt.rate == null ? '—' : stt.rate + '%'} sub={`${stt.ok} of ${stt.att} tasks`} /><Metric label="Study completion" value={pct(stt.comp, stt.n) + '%'} sub={`${stt.comp} of ${stt.n} sessions`} /><Metric label="Avg duration" value={dur(stt.avg || 0)} /><Metric label="With friction" value={pct(stt.fr, stt.n) + '%'} sub={stt.fr + ' sessions'} /></div>
        {sc.study ? (
          <Panel style={{ marginTop: 20 }}><h2>Task completion</h2>
            {sc.study.tasks.map((tk, i) => { const ap = sc.sessions.filter((s) => s.tasks.length > i), ok = ap.filter((s) => s.tasks[i]).length, v = pct(ok, ap.length); return <div className="barline" key={tk.id}><label style={{ width: 200 }}>{tk.title}</label><div className="track"><div className="fill" style={{ width: v + '%' }} /></div><b>{v}%</b><span className="muted">{ok}/{ap.length}</span></div>; })}
          </Panel>
        ) : <><h2 style={{ marginTop: 26 }}>Study comparison</h2><ComparisonTable p={p} studies={sc.studies} /></>}
      </>
    );
  } else if (view === 'journeys') {
    body = sc.study ? <Panel><h2>Journey Sankey · {sc.study.name}</h2><p className="muted">Band width = number of sessions. Red bands lead to an exit before completion; green bands to completion.</p><div className="sankey-wrap"><Sankey sessions={sc.sessions} /></div></Panel> : <NeedStudy p={p} what="journeys" tab="analytics" />;
  } else if (view === 'dropoffs') {
    const rowsFor = (study: Study) => pageRows(m.sessionsFor([study], round)).sort((x, y) => y.exits - x.exits || y.fr - x.fr);
    const table = (study: Study) => (
      <DataTable head={['Page', 'Visits', 'Avg time on page', 'Exits here', 'Exit rate', 'Friction signals']}>
        {rowsFor(study).map((r) => <tr key={r.page}><td>{r.page}</td><td>{r.visits}</td><td>{r.visits ? dur(r.dwell / r.visits) : '—'}</td><td>{r.exits}</td><td>{pct(r.exits, r.sessions)}%</td><td>{r.fr}</td></tr>)}
      </DataTable>
    );
    if (sc.study) {
      const order = sc.study.funnel || [], n0 = sc.sessions.length;
      body = (
        <div className="two">
          <section><h2>Pages</h2>{table(sc.study)}<p className="muted" style={{ fontSize: 12 }}>Exit = the page a participant was on when they left without completing.</p></section>
          <Panel><h2>Funnel</h2>
            {order.length ? order.map((pg, i) => { const reached = sc.sessions.filter((s) => s.path.includes(pg)).length, prev = i ? sc.sessions.filter((s) => s.path.includes(order[i - 1])).length : n0; return <div className="barline" key={pg}><label style={{ width: 150 }}>{pg}</label><div className="track"><div className="fill" style={{ width: pct(reached, n0) + '%' }} /></div><b>{reached}/{n0}</b>{i && prev > reached ? <span className="severity High">−{prev - reached}</span> : null}</div>; }) : <p className="muted">No funnel defined for this study.</p>}
          </Panel>
        </div>
      );
    } else body = <>{sc.studies.filter((s) => m.sessionsFor([s], round).length).map((s) => <div key={s.id}><h2 style={{ marginTop: 22 }}>{s.name}</h2>{table(s)}</div>)}<Notice>Funnels need a single study because steps differ. Select a study in Scope to see its funnel.</Notice></>;
  } else if (view === 'heatmaps') {
    if (!sc.study) body = <NeedStudy p={p} what="heatmaps" tab="analytics" />;
    else {
      const evs = sc.sessions.flatMap((s) => s.events.filter((e) => Number.isFinite(e.x))), pgs = evs.map((e) => e.page).filter((v, i, a) => a.indexOf(v) === i), pg = pgs.includes(q.page) ? q.page : pgs[0], ty = ['all', 'click', 'rage', 'dead'].includes(q.type) ? q.type : 'all';
      body = (
        <Panel><div className="toolbar"><h2>Heatmap · {sc.study.name}</h2><div><QSelect id="hp" name="page" value={pg || ''} options={pgs.map((x): [string, string] => [x, x])} />{' '}<QSelect id="ht" name="type" value={ty} options={[['all', 'All interactions'], ['click', 'Clicks'], ['rage', 'Rage clicks'], ['dead', 'Dead clicks']]} /></div></div>
          {pg ? <Heatmap events={evs.filter((e) => e.page === pg)} page={pg} type={ty} /> : <EmptyBox title="No positional data">No interactions with coordinates in this study.</EmptyBox>}
          {sc.study.environment === 'Figma prototype' ? <Notice warn>Figma prototypes need a different capture mechanism than the application SDK; this view is simulated.</Notice> : null}</Panel>
      );
    }
  } else {
    const kinds: [string, string][] = [['rage', 'Rage clicks'], ['dead', 'Dead clicks'], ['backtrack', 'Backtracks']];
    const rows: { s: Study; pg: string; r: Record<string, number> }[] = [];
    sc.studies.forEach((s) => {
      const map: Record<string, Record<string, number>> = {};
      sc.sessions.filter((x) => x.studyId === s.id).forEach((x) => x.events.forEach((e) => { if (FR.includes(e.type)) { const r = (map[e.page] = map[e.page] || { rage: 0, dead: 0, backtrack: 0 }); r[e.type]++; } }));
      Object.keys(map).forEach((pg) => rows.push({ s, pg, r: map[pg] }));
    });
    rows.sort((x, y) => y.r.rage + y.r.dead + y.r.backtrack - (x.r.rage + x.r.dead + x.r.backtrack));
    body = <DataTable head={['Study', 'Page', ...kinds.map((k) => k[1]), 'Total']}>{rows.length ? rows.map((x) => <tr key={x.s.id + x.pg}><td>{x.s.name}</td><td>{x.pg}</td>{kinds.map((k) => <td key={k[0]}>{x.r[k[0]]}</td>)}<td><b>{x.r.rage + x.r.dead + x.r.backtrack}</b></td></tr>) : <tr><td colSpan={6}>No friction signals in this scope.</td></tr>}</DataTable>;
  }
  return (
    <Frame>
      {head}<ScopeBar p={p} sc={sc} />{synth}
      <Tabs items={views.map(t)} active={view} />
      {body}
    </Frame>
  );
}
