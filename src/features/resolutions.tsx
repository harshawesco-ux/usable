'use client';
import Link from '@/components/link';
import { Actions, Btn, Chip, DataTable, EmptyBox, LinkButton, Metric, Notice, PageHead, Panel, VerdictChip } from '@/components/ui';
import { TITILLIUM_BOLD_DATA_URI, TITILLIUM_SEMIBOLD_DATA_URI, WESCO_LOGO_DATA_URI } from '@/lib/brand';
import { AI } from '@/lib/engines';
import { dur, money, pc1, pct, secs } from '@/lib/format';
import { STATES, VERDICT, hasTele, isInterview, latestRound, priority, roundsOf, stateLabel } from '@/lib/model';
import type { Finding, Project, Study } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NoStudies, NotFound, ScopeBar, useM } from './common';
import { Frame, SPage } from './frame';
import { IssueRow } from './issues';
import { aiScope } from './aiparts';

/* ---------------------------------------------------------------- test rounds */
function Rounds({ p, st }: { p: Project; st: Study }) {
  const m = useM(), a = useActions(), { ph } = useRoute();
  const d = m.roundDiff(st);
  return (
    <>
      <Panel>
        <div className="toolbar"><h2>Test rounds</h2><Btn onClick={() => a.roundDialog(st)} act="new-round" actId={st.id}>+ Plan a retest round</Btn></div>
        <p className="muted">A round is one batch of test sessions on one build. A fix is verified by comparing a later round with the round where the problem was found.</p>
        <DataTable head={['Round', 'Build', 'Sessions', 'Task success', 'Completion', 'With friction', 'Open']}>
          {roundsOf(st).map((r) => { const t = m.stats(m.roundSessions(st, r.id)); return (
            <tr key={r.id}><td><b>{r.name}</b></td><td><code>{r.build}</code></td><td>{t.n}</td><td>{t.rate == null ? '—' : t.rate + '%'}</td><td>{t.n ? pct(t.comp, t.n) + '%' : '—'}</td><td>{t.n ? pct(t.fr, t.n) + '%' : '—'}</td>
              <td><Actions items={[{ label: 'Analytics', href: ph(p.id, 'analytics', { study: st.id, round: r.id }) }, { label: 'Sessions', href: ph(p.id, 'sessions', { study: st.id, round: r.id }) }]} /></td></tr>); })}
        </DataTable>
      </Panel>
      {d ? (
        <Panel style={{ marginTop: 18 }}>
          <h2>What changed: {d.cur.name} vs {d.prev.name}</h2>
          {d.small ? <Notice warn>A round has fewer than 3 sessions, so patterns are not detected for it.</Notice> : null}
          <div className="two">
            <div><h3>New in {d.cur.name} <span className="cnt">{d.added.length}</span></h3>
              {d.added.length ? d.added.map((i) => <div className="row" key={i.key}><div><Chip cls="regress">New</Chip> <b>{i.title}</b><small>{i.n} of {i.total} sessions · possible regression from the changes</small></div></div>) : <p className="muted">No new patterns.</p>}</div>
            <div><h3>No longer detected <span className="cnt">{d.gone.length}</span></h3>
              {d.gone.length ? d.gone.map((i) => <div className="row" key={i.key}><div><b>{i.title}</b><small>Fixed, or fell below the detection threshold</small></div></div>) : <p className="muted">Nothing disappeared.</p>}</div>
          </div>
        </Panel>
      ) : null}
    </>
  );
}

/* ---------------------------------------------------------------- resolutions */
export function ResolutionsPage() {
  const m = useM(), { project: p, study: st, ph } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const iss = m.data.findings.filter((f) => f.studyId === st.id), by = (k: string) => iss.filter((f) => f.state === k);
  const fx = by('fixed'), as = by('assigned'), un = by('open'), closed = iss.filter((f) => f.state === 'verified' || f.state === 'wontfix');
  return (
    <SPage>
      <PageHead eyebrow="STUDY / RESOLUTIONS" title="Resolutions" desc="Follow each issue from assignment to a verified fix, and check the fixes that owners report." />
      <div className="metrics">{STATES.map((s) => <Metric key={s[0]} label={s[1]} value={by(s[0]).length} />)}</div>
      {!iss.length ? <EmptyBox title="No issues to resolve yet" actions={<LinkButton href={ph(p.id, 'issues', { study: st.id })}>Go to issues →</LinkButton>}>Record issues from your observations or detected patterns first.</EmptyBox> : (
        <>
          <h2 style={{ marginTop: 26 }}>Waiting for you to verify <span className="cnt">{fx.length}</span></h2>
          {fx.length ? (
            <DataTable head={['Issue', 'Owner', 'Fixed in', 'Evidence', '']}>
              {fx.map((f) => { const ms = m.measure(f); return (
                <tr key={f.id}><td><Link href={ph(p.id, 'issues/' + f.id, { tab: 'resolution' })}><b>{f.title}</b></Link></td><td>{m.ownerName(f) || '—'}</td><td>{f.fixedIn ? f.fixedIn.build : '—'}</td>
                  <td>{ms.mode === 'manual' ? 'Check by hand' : ms.waiting ? 'Waiting for sessions' : ms.v ? <VerdictChip v={ms.v} /> : null}</td><td><LinkButton href={ph(p.id, 'issues/' + f.id, { tab: 'resolution' })}>Verify →</LinkButton></td></tr>); })}
            </DataTable>
          ) : <p className="muted">No reported fixes are waiting.</p>}
          <h2 style={{ marginTop: 26 }}>With owners <span className="cnt">{as.length}</span></h2>
          {as.length ? as.map((f) => <IssueRow key={f.id} f={f} />) : <p className="muted">Nothing is with an owner right now.</p>}
          {un.length ? <><h2 style={{ marginTop: 26 }}>Not assigned <span className="cnt">{un.length}</span></h2>{un.map((f) => <IssueRow key={f.id} f={f} />)}</> : null}
          <h2 style={{ marginTop: 26 }}>Resolution log <span className="cnt">{closed.length}</span></h2>
          {closed.length ? (
            <DataTable head={['Issue', 'Outcome', 'Owner', 'What changed', 'Build']}>
              {closed.map((f) => <tr key={f.id}><td><Link href={ph(p.id, 'issues/' + f.id, { tab: 'resolution' })}><b>{f.title}</b></Link></td><td>{stateLabel(f.state)}</td><td>{m.ownerName(f) || '—'}</td><td>{f.fixedIn ? f.fixedIn.note : f.resolution || '—'}</td><td>{f.fixedIn ? f.fixedIn.build : '—'}</td></tr>)}
            </DataTable>
          ) : <p className="muted">Nothing has been closed yet.</p>}
        </>
      )}
      {hasTele(st) ? <div style={{ marginTop: 28 }}><Rounds p={p} st={st} /></div> : <Notice>Interview studies have no automatic test rounds. Verify each fix by hand, for example with a follow-up conversation or a short walkthrough.</Notice>}
    </SPage>
  );
}

/* ---------------------------------------------------------------- reports */
function ReportBody({ p, studies, findings, sessions, scopeName, round }: { p: Project; studies: Study[]; findings: Finding[]; sessions: ReturnType<ReturnType<typeof useM>['scope']>['sessions']; scopeName: string; round: string }) {
  const m = useM();
  const st = m.stats(sessions), ranked = findings.slice().sort((x, y) => priority(y) - priority(x));
  const detected = m.scopedIssues(m.engineFor(p.id, round), { study: studies.length === 1 && m.studiesOf(p.id).length > 1 ? studies[0] : null, studies, all: studies, sessions, findings }).filter((i) => m.issueStatus(i) !== 'dismissed').slice(0, 6);
  const ai = aiScope(sessions, m.data.aiPrices), hl = AI.health(ai.sm).filter((h) => h.status === 'alert' || h.status === 'watch');
  const risky = ai.ints.filter((i) => AI.isUsed(i) && i.flags.some((f) => AI.RISK_FLAGS.includes(f))).length;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="report-logo" src={WESCO_LOGO_DATA_URI} alt="Wesco" height={36} />
      <p className="eyebrow">Wesco UX Research · Usable</p><h1>Usability research summary</h1><p className="muted">Project: {p.name} · Scope: {scopeName}</p>
      <h2>Studies covered</h2><ul>{studies.map((s) => <li key={s.id}><b>{s.name}</b> ({s.environment}) – {s.objective || 'No objective recorded'}</li>)}</ul>
      <h2>Evidence summary</h2><p>{st.n ? `${st.n} synthetic sessions · task success ${st.rate}% (${st.ok}/${st.att}) · average session ${dur(st.avg || 0)} · ${st.fr} sessions with friction.` : 'No sessions in this scope.'}</p>
      <h2>Findings and recommendations</h2>
      {ranked.length ? ranked.map((f, i) => { const s2 = m.studyById(f.studyId); return <div key={f.id}><h3>{i + 1}. {f.title} ({f.severity}, priority {priority(f)}/64)</h3><p>{f.detail}</p><p><b>Study:</b> {s2 ? s2.name : 'Project-level'} · <b>Status:</b> {f.status}</p><p><b>Recommendation:</b> {f.recommendation || 'Not defined'}</p></div>; }) : <p>No findings in this scope.</p>}
      {studies.filter(isInterview).length ? <><h2>Interviews</h2>{studies.filter(isInterview).map((s) => {
        const ivs = m.ivsOf(s.id).filter((i) => i.status === 'completed'), obs = m.obsOf(s.id), ins = m.insOf(s.id), counts: Record<string, number> = {}; obs.forEach((o) => { counts[o.tag] = (counts[o.tag] || 0) + 1; });
        return <div key={s.id}><h3>{s.name}</h3><p>{ivs.length} interview{ivs.length === 1 ? '' : 's'} completed · {obs.length} observations ({Object.keys(counts).map((t) => counts[t] + ' ' + t.toLowerCase()).join(', ')}).</p>
          {ins.length ? <ul>{ins.map((i) => <li key={i.id}><b>{i.title}</b> ({i.confidence} confidence): {i.detail}</li>)}</ul> : <p>No insights written yet.</p>}</div>; })}</> : null}
      {findings.length ? <><h2>Issues and resolutions</h2><table><thead><tr><th align="left">Issue</th><th align="left">Status</th><th align="left">Owner</th><th align="left">Evidence</th></tr></thead><tbody>
        {findings.map((c) => { const ms = c.state === 'fixed' || c.state === 'verified' ? m.measure(c) : null; return <tr key={c.id}><td>{c.title}</td><td>{stateLabel(c.state)}</td><td>{m.ownerName(c) || '—'}</td><td>{ms && ms.v ? VERDICT[ms.v.verdict][0] + (ms.v.strength ? ` (${ms.v.strength.toLowerCase()})` : '') : c.state === 'verified' ? 'Verified by hand' : '—'}</td></tr>; })}</tbody></table></> : null}
      {detected.length ? <><h2>Automatically detected issues</h2><p className="muted">Heuristic detection on synthetic sessions; each item names the rule that flagged it.</p><ul>{detected.map((i) => <li key={i.key}><b>{i.title}</b> ({i.severity} · {i.typeLabel}) – {i.detail} <i>{m.issueFinding(i) ? 'Tracked as a finding.' : 'Not yet tracked.'}</i></li>)}</ul></> : null}
      {studies.some(m.hasAI) && ai.ints.length ? <><h2>AI feature observability</h2><p>{ai.sm.n} synthetic AI interactions across {ai.sm.sessionsUsed} sessions · acceptance {pc1(ai.sm.accept)} · median response {secs(ai.sm.p50)} · errors {pc1(ai.sm.errorRate)} · estimated cost per session {money(ai.sm.costPerSession)} (placeholder prices).</p>
        {hl.length ? <ul>{hl.map((h) => <li key={h.key}>{h.label}: {h.fmt === 'ms' ? secs(h.value) : pc1(h.value)} ({h.status})</li>)}</ul> : <p>No health checks need attention.</p>}{risky ? <p><b>{risky}</b> output{risky > 1 ? 's' : ''} reported as problematic {risky > 1 ? 'were' : 'was'} still used by participants.</p> : null}</> : null}
      <h2>Limitations</h2><p>All sessions, metrics and seeded findings are synthetic demonstration content. This report must not be presented as real user research.</p>
    </>
  );
}

export function ReportsPage() {
  const m = useM(), a = useActions(), { project: p, study, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, study ? study.id : q.study, round);
  const exportReport = () => {
    const el = document.getElementById('reportContent'); if (!el) return;
    const css = `@font-face{font-family:"Titillium Web";font-weight:700;src:url(${TITILLIUM_BOLD_DATA_URI}) format("woff2")}@font-face{font-family:"Titillium Web";font-weight:600;src:url(${TITILLIUM_SEMIBOLD_DATA_URI}) format("woff2")}body{font:16px/1.6 Arial,sans-serif;max-width:850px;margin:40px auto;color:#1d252d;padding:0 20px}h1,h2,h3{font-family:"Titillium Web",Arial,sans-serif;color:#1d252d}h1{font-weight:700}h2,h3{font-weight:600}h2{border-bottom:1px solid #d5dde1;padding-bottom:8px}.eyebrow{color:#3D4B59;font-weight:700;font-size:12px;letter-spacing:1.5px}.muted{color:#647d89}.report-logo{display:block;margin:0 0 18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d5dde1;padding:8px 10px;text-align:left}th{background:#f3f6f8}`;
    a.download('usable-report.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Usable report</title><style>${css}</style></head><body>${el.innerHTML}</body></html>`, 'text/html;charset=utf-8');
  };
  return (
    <Frame>
      <PageHead eyebrow="PROJECT / REPORTS" title="Reports" desc={`Assemble a report for ${p.name} or a single study.`} actions={<Actions variant="page" items={[{ label: 'Export HTML', onClick: exportReport, act: 'export-report' }, { label: 'Print / Save PDF', onClick: () => window.print(), act: 'print-report' }]} />} />
      <ScopeBar p={p} sc={sc} />
      {sc.all.length ? <article className="report" id="reportContent"><ReportBody p={p} studies={sc.studies} findings={sc.findings} sessions={sc.sessions} scopeName={sc.study ? sc.study.name : 'All studies'} round={round} /></article> : <NoStudies p={p} />}
    </Frame>
  );
}
void latestRound;
