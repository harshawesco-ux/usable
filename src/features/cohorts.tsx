'use client';
import Link from '@/components/link';
import { Sankey } from '@/components/charts';
import { Actions, Chip, DataTable, EmptyBox, LinkButton, Metric, Notice, PageHead, Panel, QSelect, Synth, Tabs, type OptionGroup } from '@/components/ui';
import { E } from '@/lib/engines';
import { dur, fmtDelta, fmtMetric } from '@/lib/format';
import { lockedMetrics, pageStat } from '@/lib/model';
import type { Cohort, Session } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NoSessions, NoStudies, NotFound, ScopeBar, useM } from './common';
import { Frame } from './frame';

const Reliability = ({ n }: { n: number }) => (n < 5 ? <Chip cls="warn">n = {n} · directional only</Chip> : n < 10 ? <Chip>n = {n} · small sample</Chip> : <Chip cls="ok">n = {n}</Chip>);

export function CohortsPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, st ? st.id : q.study, round), eng = m.engineFor(p.id, round), view = ['compare', 'segments', 'library'].includes(q.view) ? q.view : 'compare';
  const head = <PageHead eyebrow="PROJECT / COHORTS" title="Cohorts" desc="Compare groups of sessions to see who struggles, where behaviour diverges, and which issues affect whom." actions={<Actions variant="page" items={[{ label: '+ New cohort', onClick: () => a.cohortDialog(p.id), act: 'new-cohort', actId: p.id }]} />} />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  const synth = <Synth text="Cohorts are built from the synthetic sessions in this scope, including their device, experience and ease-rating attributes." />;
  if (!sc.sessions.length) return <Frame>{head}<ScopeBar p={p} sc={sc} />{synth}<NoSessions p={p} sc={sc} /></Frame>;
  const t = (v: string, label: string): [string, string, string] => [v, label, ph(p.id, 'cohorts', { ...q, view: v })];
  const byId = (id?: string): Cohort | null => {
    if (!id) return null;
    const dyn = id.startsWith('issue:') ? 'in' : id.startsWith('noissue:') ? 'out' : '';
    if (dyn) { const key = id.slice(id.indexOf(':') + 1), is = eng.byKey[key]; return { id, name: (dyn === 'in' ? 'Affected: ' : 'Not affected: ') + (is ? is.title : 'detected pattern'), filters: { issue: key, issueNot: dyn === 'out' } }; }
    return m.cohortList(p.id).find((c) => c.id === id) || null;
  };
  const inCohort = (c: Cohort, list: Session[]) => list.filter((s) => E.matches(s, c.filters, eng.ctx));
  const select = (id: string, name: string, selected: string, dynamic: Cohort | null) => {
    const opt = (c: Cohort): [string, string] => [c.id, `${c.name} (${inCohort(c, sc.sessions).length})`], custom = m.data.cohorts.filter((c) => c.projectId === p.id);
    const groups: OptionGroup[] = [];
    if (dynamic) groups.push({ group: 'From a detected pattern', options: [opt(dynamic)] });
    groups.push({ group: 'Built-in', options: m.builtinsFor(p.id).map(opt) }); if (custom.length) groups.push({ group: 'Your cohorts', options: custom.map(opt) });
    return <QSelect id={id} name={name} value={selected} options={groups} style={{ minWidth: 230 }} />;
  };

  let body;
  if (view === 'compare') {
    const A = byId(q.a) || E.BUILTINS.find((c) => c.id === 'b:experienced')!, B = byId(q.b) || E.BUILTINS.find((c) => c.id === 'b:first')!;
    const la = inCohort(A, sc.sessions), lb = inCohort(B, sc.sessions), both = la.filter((s) => lb.includes(s)).length;
    const head2 = (
      <>
        <div className="ctx" style={{ gap: 16 }}><label htmlFor="ca">COHORT A</label>{select('ca', 'a', A.id, q.a && q.a.includes('issue:') ? A : null)}<Link className="btnlink sec" href={ph(p.id, 'cohorts', { ...q, view: 'compare', a: B.id, b: A.id })}>⇄ Swap</Link><label htmlFor="cb">COHORT B</label>{select('cb', 'b', B.id, q.b && q.b.includes('issue:') ? B : null)}</div>
        <div className="two">{[[A, la, 'A'], [B, lb, 'B']].map(([c, l, k]) => <div className="panel cohortcard" key={k as string}><span className="badge">{k as string}</span> <Reliability n={(l as Session[]).length} /><h3 style={{ margin: '10px 0 4px' }}>{(c as Cohort).name}</h3><p className="muted" style={{ margin: 0 }}>{E.describe((c as Cohort).filters, eng.byKey)}</p></div>)}</div>
      </>
    );
    if (!la.length || !lb.length) body = <>{head2}<EmptyBox title="A cohort has no sessions in this scope">Cohort {!la.length ? 'A' : 'B'} matches no sessions here. Change the cohort or the scope.</EmptyBox></>;
    else {
      const ma = E.metrics(la), mb = E.metrics(lb), rows = E.compare(ma, mb), locked = { ...lockedMetrics(A.filters, eng.byKey), ...lockedMetrics(B.filters, eng.byKey) };
      rows.forEach((r) => { if (locked[r.def.key]) { r.locked = true; r.notable = false; r.winner = null; } });
      const notable = rows.filter((r) => r.notable);
      const diffs = m.scopedIssues(eng, sc).filter((i) => !m.data.dismissed[i.key]).map((i) => {
        const sa = la.filter((s) => s.studyId === i.studyId), sb = lb.filter((s) => s.studyId === i.studyId); if (!sa.length || !sb.length) return null;
        const set = eng.ctx.issueMap[i.key] || {}, ra = sa.filter((s) => set[s.id]).length / sa.length, rb = sb.filter((s) => set[s.id]).length / sb.length;
        return Math.abs(rb - ra) >= 0.15 ? { i, ra, rb, na: sa.length, nb: sb.length } : null;
      }).filter(Boolean) as { i: ReturnType<typeof m.scopedIssues>[number]; ra: number; rb: number; na: number; nb: number }[];
      diffs.sort((x, y) => Math.abs(y.rb - y.ra) - Math.abs(x.rb - x.ra));
      const pages = sc.study && sc.study.funnel ? sc.study.funnel : [];
      body = (
        <>
          {head2}
          {both ? <Notice warn><b>{both} session{both === 1 ? ' is' : 's are'} in both cohorts.</b> Overlap makes differences harder to interpret; consider cohorts that do not overlap.</Notice> : null}
          {Object.keys(locked).length ? <Notice><b>Some metrics are true by construction.</b> A cohort defined by outcome, friction, speed, ease or a detected pattern will differ on the matching measure automatically, so those rows are marked “by definition” and left out of the notable differences.</Notice> : null}
          <h2 style={{ marginTop: 24 }}>Metric comparison</h2>
          <DataTable head={['Metric', 'A · ' + A.name, 'B · ' + B.name, 'B vs A']}>
            {rows.map((r) => <tr key={r.def.key}><td>{r.def.label}</td><td>{fmtMetric(r.def.key, r.a)}</td><td>{fmtMetric(r.def.key, r.b)}</td>
              <td className={'delta ' + (r.notable ? (r.winner === 'b' ? 'pos' : 'neg') : '')}>{fmtDelta(r.def, r.delta, r.rel)}{r.locked ? <> <span className="chip" title="This cohort is defined by this measure, so the difference is expected">by definition</span></> : null}{r.notable ? <> <span className={'chip ' + (r.winner === 'b' ? 'ok' : 'warn')}>{r.winner === 'b' ? 'B better' : 'A better'}</span></> : null}</td></tr>)}
            <tr><td>Most common exit page</td><td>{ma.topExit ? `${ma.topExit.page} (${ma.topExit.count})` : '—'}</td><td>{mb.topExit ? `${mb.topExit.page} (${mb.topExit.count})` : '—'}</td><td className="delta">—</td></tr>
          </DataTable>
          <div className={'notice' + (notable.length ? '' : ' warning')}><b>{notable.length ? 'Notable differences' : 'No notable difference'}</b>
            {notable.length ? <ul>{notable.map((r) => <li key={r.def.key}>{r.def.label} is {fmtDelta(r.def, Math.abs(r.delta || 0), r.rel != null ? Math.abs(r.rel) : null).replace(/\+/g, '')}{(r.delta || 0) > 0 ? ' higher' : ' lower'} in B ({fmtMetric(r.def.key, r.b)} vs {fmtMetric(r.def.key, r.a)}).</li>)}</ul> : <><br />No metric crosses the “notable” thresholds (20 pts for rates, 25% for time, 1.0 for ease rating).</>}</div>
          <h2 style={{ marginTop: 24 }}>Issues that differ most between A and B</h2>
          {diffs.length ? <Panel>{diffs.slice(0, 8).map((d) => <div className="diffrow" key={d.i.key}><div className="difftitle"><Link href={ph(p.id, 'issues', { study: d.i.studyId })}>{d.i.title}</Link><small className="muted"> · {(m.studyById(d.i.studyId) || { name: '' }).name}</small></div>
            <div className="barline"><label>A</label><div className="track"><div className="fill" style={{ width: Math.round(d.ra * 100) + '%' }} /></div><b>{Math.round(d.ra * 100)}%</b><span className="muted">n={d.na}</span></div>
            <div className="barline"><label>B</label><div className="track"><div className="fill alt" style={{ width: Math.round(d.rb * 100) + '%' }} /></div><b>{Math.round(d.rb * 100)}%</b><span className="muted">n={d.nb}</span></div></div>)}</Panel>
            : <EmptyBox title="No issue differs by 15 points or more">The detected patterns affect both cohorts about equally, or neither cohort has enough sessions in the same study.</EmptyBox>}
          {!sc.study ? <><h2 style={{ marginTop: 24 }}>Page-level comparison</h2><EmptyBox title="Choose a study for page-level cohort comparison" actions={<>{sc.all.map((s) => <Link key={s.id} className="sbtn" href={ph(p.id, 'cohorts', { ...q, study: s.id })}>{s.name} →</Link>)}</>}>Pages and steps differ between studies, so page-level cohort comparison are calculated per study rather than blended together.</EmptyBox></> : (
            <>
              <h2 style={{ marginTop: 24 }}>Page-level comparison · {sc.study.name}</h2>
              {pages.length ? <DataTable head={['Page', 'Reached A', 'Reached B', 'Avg time A', 'Avg time B', 'Friction / session A', 'Friction / session B']}>
                {pages.map((pg) => { const x = pageStat(la, pg), y = pageStat(lb, pg); return <tr key={pg}><td>{pg}</td><td>{Math.round(x.reached * 100)}%</td><td>{Math.round(y.reached * 100)}%</td><td>{x.avg == null ? '—' : dur(x.avg)}</td><td>{y.avg == null ? '—' : dur(y.avg)}</td><td>{x.fr.toFixed(2)}</td><td>{y.fr.toFixed(2)}</td></tr>; })}</DataTable> : <p className="muted">No funnel is defined for this study.</p>}
              <h2 style={{ marginTop: 24 }}>Journeys</h2>
              {[[A, la, 'A'], [B, lb, 'B']].map(([c, l, k]) => <Panel key={k as string} style={{ marginBottom: 16 }}><h3>{k as string} · {(c as Cohort).name} ({(l as Session[]).length} sessions)</h3><div className="sankey-wrap"><Sankey sessions={l as Session[]} /></div></Panel>)}
            </>
          )}
        </>
      );
    }
  } else if (view === 'segments') {
    const dims = Object.keys(E.DIMS).filter((d) => d !== 'ai' || m.projectHasAI(p.id)), row = dims.includes(q.row) ? q.row : 'device', col = dims.includes(q.col) && q.col !== row ? q.col : '', mk = E.METRICS.some((x) => x.key === q.metric) ? q.metric : 'success';
    const def = E.METRICS.find((x) => x.key === mk)!, dimOpts: [string, string][] = dims.map((d) => [d, E.DIMS[d].label]);
    const groupBy = (dim: string) => { const g: Record<string, Session[]> = {}; sc.sessions.forEach((s) => { const v = E.segmentValue(s, dim, eng.ctx); (g[v] = g[v] || []).push(s); }); return g; };
    const g = groupBy(row), keys = Object.keys(g).sort();
    const line = (label: string, list: Session[], base = false) => { const mm = E.metrics(list); return <tr key={label} className={base ? 'baseline' : ''}><td><b>{label}</b></td><td>{mm.n} {mm.n < 5 && !base ? <Chip cls="warn">directional</Chip> : null}</td><td>{fmtMetric('success', mm.success)}</td><td>{fmtMetric('completion', mm.completion)}</td><td>{fmtMetric('friction', mm.friction)}</td><td>{fmtMetric('avgDur', mm.avgDur)}</td><td>{fmtMetric('ease', mm.ease)}</td><td>{mm.topExit ? `${mm.topExit.page} (${mm.topExit.count})` : '—'}</td></tr>; };
    const big = keys.map((k) => ({ k, m: E.metrics(g[k]) })).filter((x) => x.m.n >= 3 && x.m.success != null).sort((x, y) => (x.m.success as number) - (y.m.success as number));
    let matrix = null;
    if (col) {
      const gc = groupBy(col), ck = Object.keys(gc).sort(), cells: { rk: string; ck: string; n: number; v: number | null }[] = [], vals: number[] = [];
      keys.forEach((rk) => ck.forEach((c2) => { const l = g[rk].filter((s) => gc[c2].includes(s)), mm = E.metrics(l) as unknown as Record<string, number | null>, v = l.length >= 2 ? mm[def.key] : null; cells.push({ rk, ck: c2, n: l.length, v }); if (v != null) vals.push(v); }));
      const lo = Math.min(...vals), hi = Math.max(...vals);
      matrix = (
        <>
          <h2 style={{ marginTop: 26 }}>Matrix · {def.label} by {E.DIMS[row].label.toLowerCase()} × {E.DIMS[col].label.toLowerCase()}</h2>
          <div className="tblwrap"><table className="tbl matrix"><thead><tr><th>{E.DIMS[row].label} \ {E.DIMS[col].label}</th>{ck.map((c2) => <th key={c2}>{c2}</th>)}</tr></thead><tbody>
            {keys.map((rk) => <tr key={rk}><td><b>{rk}</b></td>{ck.map((c2) => {
              const c = cells.find((x) => x.rk === rk && x.ck === c2)!;
              if (!c.n) return <td key={c2} className="cell empty">—</td>;
              if (c.v == null) return <td key={c2} className="cell lown">n={c.n}<small>too few</small></td>;
              const tt = hi === lo ? 0.5 : (c.v - lo) / (hi - lo), good = def.better === 'up' ? tt : 1 - tt, hue = Math.round(good * 120);
              return <td key={c2} className="cell" style={{ background: `hsl(${hue},55%,${92 - Math.round(good * 6)}%)` }}><b>{fmtMetric(def.key, c.v)}</b><small>n={c.n}</small></td>;
            })}</tr>)}
          </tbody></table></div>
          <p className="muted" style={{ fontSize: 12 }}>Greener = better for this metric. Cells with fewer than 2 sessions are not coloured. Cells are small; treat as directional.</p>
        </>
      );
    }
    body = (
      <>
        <div className="ctx" style={{ gap: 14 }}><label htmlFor="sr">ROWS</label><QSelect id="sr" name="row" value={row} options={dimOpts} /><label htmlFor="sc">COLUMNS</label><QSelect id="sc" name="col" value={col} options={[['', 'None'], ...dimOpts.filter((o) => o[0] !== row)]} /><label htmlFor="sm">MATRIX METRIC</label><QSelect id="sm" name="metric" value={mk} options={E.METRICS.map((x): [string, string] => [x.key, x.label])} /></div>
        <h2>Breakdown by {E.DIMS[row].label.toLowerCase()}</h2>
        <DataTable head={['Segment', 'Sessions', 'Task success', 'Completion', 'Friction', 'Avg duration', 'Ease', 'Top exit']}>{keys.map((k) => line(k, g[k]))}{line('All sessions in scope', sc.sessions, true)}</DataTable>
        {big.length >= 2 && (big[big.length - 1].m.success as number) - (big[0].m.success as number) >= 0.2 ? <div className="notice"><b>Largest gap in task success:</b> {big[0].k} ({fmtMetric('success', big[0].m.success)}, n={big[0].m.n}) vs {big[big.length - 1].k} ({fmtMetric('success', big[big.length - 1].m.success)}, n={big[big.length - 1].m.n}). <LinkButton href={ph(p.id, 'cohorts', { view: 'compare', study: q.study })}>Open the cohort comparison →</LinkButton></div> : null}
        {matrix}
      </>
    );
  } else {
    body = (
      <>
        <p className="muted">Built-in cohorts are always available. Create your own from device, experience, outcome, friction, speed, ease rating, duration, pages reached or left, or a detected pattern.</p>
        <DataTable head={['Cohort', 'Definition', 'Sessions in scope', 'Actions']}>
          {m.cohortList(p.id).map((c) => { const custom = !c.id.startsWith('b:'); return (
            <tr key={c.id}><td><b>{c.name}</b>{custom ? <> <Chip cls="theme">Yours</Chip></> : null}</td><td className="muted">{E.describe(c.filters, eng.byKey)}</td><td>{inCohort(c, sc.sessions).length}</td>
              <td><Actions items={[{ label: 'Compare with all', href: ph(p.id, 'cohorts', { view: 'compare', study: q.study, a: c.id, b: 'b:all' }) }, ...(custom ? [{ label: 'Edit', onClick: () => a.cohortDialog(p.id, c), act: 'edit-cohort', actId: c.id }, { label: 'Delete', onClick: () => a.deleteCohort(c.id), danger: true, act: 'delete-cohort', actId: c.id }] : [])]} /></td></tr>); })}
        </DataTable>
      </>
    );
  }
  return (
    <Frame>
      {head}<ScopeBar p={p} sc={sc} />{synth}
      <Tabs items={[t('compare', 'Compare'), t('segments', 'Segments'), t('library', 'Library')]} active={view} />
      <Notice warn>Cohort differences show association, not cause. Cohorts overlap in ways that can mislead (for example, first-time users may also be on tablets). No significance tests are run; with fewer than 5 sessions in a cohort, treat results as directional only.</Notice>
      {body}
    </Frame>
  );
}
void Metric;
