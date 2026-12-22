'use client';
import Link from '@/components/link';
import { useEffect, useState, type FormEvent } from 'react';
import { RateBar } from '@/components/charts';
import { Heatmap } from '@/components/charts';
import { Actions, Btn, Chip, DataTable, EmptyBox, Field, LinkButton, Notice, PageHead, Panel, QSelect, Select, Severity, Tabs, Synth, VerdictChip } from '@/components/ui';
import { JIRA_CREATE_TICKET_URL, JIRA_TITLE } from '@/lib/config';
import { E, FL } from '@/lib/engines';
import { fmt, fmtDay, fmtWhen, pct } from '@/lib/format';
import { ALLTYPES, CAUSES, ROLES, STATES, VERDICT, causeLabel, hasTele, momentOf, priority, stateLabel } from '@/lib/model';
import type { Finding } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NotFound, RoundBar, ScopeBar, useM } from './common';
import { Frame } from './frame';
import { ObsLink } from './obs';

export const jiraItem = { label: 'Create Jira ticket', href: JIRA_CREATE_TICKET_URL, external: true, title: JIRA_TITLE, act: 'jira' } as const;

function OwnerChip({ f }: { f: Finding }) {
  const m = useM(), o = m.ownerName(f);
  if (f.state === 'wontfix' || f.state === 'verified') return o ? <small className="hold">{o}</small> : null;
  return o ? <small className="hold">{o}{f.due ? ' · due ' + fmtDay(f.due) : ''}</small> : <small className="hold warn">Not assigned</small>;
}

/** A compact issue row (used on session and resolution pages). */
export function IssueRow({ f }: { f: Finding }) {
  const { project: p, ph } = useRoute();
  if (!p) return null;
  return (
    <div className="row"><div><Severity level={f.severity} /> <Chip>{stateLabel(f.state)}</Chip><h3 style={{ margin: '8px 0 2px' }}><Link href={ph(p.id, 'issues/' + f.id)}>{f.title}</Link></h3><OwnerChip f={f} /></div>
      <Actions items={[{ label: 'Open', href: ph(p.id, 'issues/' + f.id) }, jiraItem]} /></div>
  );
}

function KCard({ f, showStudy }: { f: Finding; showStudy: boolean }) {
  const m = useM(), { project: p, ph } = useRoute();
  if (!p) return null;
  const st = m.studyById(f.studyId), ms = f.state === 'fixed' ? m.measure(f) : null;
  return (
    <Link className="kcard" href={ph(p.id, 'issues/' + f.id)}>
      <div><Severity level={f.severity} />{f.cause ? <> <Chip>{causeLabel(f.cause)}</Chip></> : null}{ms && ms.v ? <> <VerdictChip v={ms.v} /></> : null}</div>
      <b>{f.title}</b>{showStudy ? <small>{st ? st.name : 'Project-level'}</small> : null}<OwnerChip f={f} />
      {f.state === 'fixed' && f.fixedIn ? <small>Fixed in build {f.fixedIn.build}</small> : null}
    </Link>
  );
}

/* ---------------------------------------------------------------- issues board / list */
export function IssuesPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, st ? st.id : q.study, round), view = q.view === 'list' ? 'list' : 'board';
  const list = m.filterIssues(sc.findings, q.as || 'All', q.sev || 'All');
  const pend = sc.studies.some(hasTele) ? m.scopedIssues(m.engineFor(p.id, 'latest'), sc).filter((i) => m.issueStatus(i) === 'new').length : 0;
  const un = sc.findings.filter((f) => f.state === 'open').length;
  const ownerOpts: [string, string][] = [['All', 'Anyone'], ['none', 'Unassigned'], ['role:Designer', 'All designers'], ['role:Developer', 'All developers'], ...m.data.team.map((t): [string, string] => [t.id, `${t.name} (${t.role})`])];
  void ROLES;
  return (
    <Frame>
      <PageHead eyebrow="PROJECT / ISSUES" title="Issues" desc="Record problems, give each an owner (a designer or a developer), and follow it to a verified fix." actions={<Actions variant="page" items={[{ label: '+ Record issue', onClick: () => a.issueDialog({ pid: p.id, studyId: st ? st.id : q.study }), act: 'new-finding', actId: p.id }]} />} />
      {st ? <RoundBar sc={sc} /> : <ScopeBar p={p} sc={sc} />}
      {pend ? <Notice warn><b>{pend} detected pattern{pend === 1 ? '' : 's'} not yet recorded as issues.</b> <LinkButton href={st ? ph(p.id, 'patterns', { study: st.id }) : ph(p.id, 'insights')}>Review them →</LinkButton></Notice> : null}
      <div className="toolbar" style={{ margin: '14px 0' }}>
        <div><QSelect id="ia" name="as" label="Owner" value={q.as || 'All'} options={ownerOpts} /> <QSelect id="isv" name="sev" label="Severity" value={q.sev || 'All'} options={[['All', 'Any severity'], ['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low']]} /></div>
        <div className="viewtoggle"><Link className={view === 'board' ? 'on' : ''} href={ph(p.id, 'issues', { ...q, view: 'board' })}>Board</Link><Link className={view === 'list' ? 'on' : ''} href={ph(p.id, 'issues', { ...q, view: 'list' })}>List</Link></div>
      </div>
      {!sc.findings.length ? <EmptyBox title="No issues recorded yet" actions={<Btn onClick={() => a.issueDialog({ pid: p.id, studyId: st ? st.id : q.study })}>+ Record the first issue</Btn>}>Record a problem you found. You can start from an observation, a detected pattern, or by hand.</EmptyBox>
        : view === 'list' ? (
          list.length ? (
            <DataTable head={['Issue', ...(st ? [] : ['Study']), 'Status', 'Owner', 'Severity', 'Due', 'Priority', 'Actions']}>
              {list.slice().sort((x, y) => priority(y) - priority(x)).map((f) => { const s2 = m.studyById(f.studyId); return (
                <tr key={f.id}><td><Link href={ph(p.id, 'issues/' + f.id)}><b>{f.title}</b></Link></td>{st ? null : <td>{s2 ? s2.name : 'Project-level'}</td>}<td>{stateLabel(f.state)}</td>
                  <td>{m.ownerName(f) || <span className="warnText">Not assigned</span>}</td><td><Severity level={f.severity} /></td><td>{fmtDay(f.due)}</td><td>{priority(f)}/64</td>
                  <td><Actions items={[{ label: 'Open', href: ph(p.id, 'issues/' + f.id) }, jiraItem, { label: 'Assign in Usable', href: ph(p.id, 'issues/' + f.id, { tab: 'assign' }) }]} /></td></tr>); })}
            </DataTable>
          ) : <EmptyBox title="No issues match">Change the filters.</EmptyBox>
        ) : (
          <>
            <div className="board">
              {STATES.map((s) => {
                const items = list.filter((f) => f.state === s[0]), hint = ({ open: 'Recorded, no owner yet', assigned: 'With a designer or developer', fixed: 'Reported fixed, check it', verified: 'Checked and closed', wontfix: 'Decided not to fix' } as Record<string, string>)[s[0]];
                return <section className="kcol" aria-label={s[1]} key={s[0]}><h3>{s[1]} <span className="cnt">{items.length}</span></h3><p className="khint">{hint}</p>{items.length ? items.map((f) => <KCard key={f.id} f={f} showStudy={!st} />) : <p className="muted kempty">Nothing here</p>}</section>;
              })}
            </div>
            {un ? <p className="muted" style={{ fontSize: 12 }}>{un} issue{un === 1 ? ' has' : 's have'} no owner. Open one and use the Assign tab.</p> : null}
          </>
        )}
    </Frame>
  );
}

/* ---------------------------------------------------------------- one issue */
function Evidence({ f }: { f: Finding }) {
  const m = useM(), { project: p, ph } = useRoute();
  if (!p) return null;
  const st = m.studyById(f.studyId), base = st ? m.roundSessions(st, f.baselineRound || 'r1') : [], rate = st && f.sourceKey ? FL.rate(f.sourceKey, base, st, base) : null;
  const type = f.sourceKey ? f.sourceKey.split('|')[0] : null, hint = type && ALLTYPES[type] ? ALLTYPES[type].hint : '';
  const aff: Record<string, 1> = {}; (rate && rate.supported ? rate.ids : []).forEach((id) => { aff[id] = 1; });
  const conc = rate && rate.supported ? E.concentration(aff, base) : [];
  const evs = type === 'rage' || type === 'dead' ? base.filter((s) => aff[s.id]).flatMap((s) => s.events.filter((e) => e.type === type && e.page === (f.sourceKey as string).split('|')[2] && Number.isFinite(e.x))) : [];
  const obs = (f.observationIds || []).map((id) => m.data.observations.find((o) => o.id === id)).filter(Boolean) as NonNullable<ReturnType<typeof m.data.observations.find>>[];
  const ids = rate && rate.supported ? rate.ids : f.sessionId ? [f.sessionId] : [];
  const fbs = st && rate && rate.supported ? E.feedback(base.filter((s) => rate.ids.includes(s.id)), { [st.id]: st }).slice(0, 3) : [];
  return (
    <div className="two">
      <Panel>
        <h2>What was found</h2><p>{f.detail || 'No description yet.'}</p><p className="muted">Theme: {f.theme || '—'} · Priority {priority(f)}/64 (impact × frequency × confidence)</p>
        {rate && rate.supported ? <p className="muted">Seen in <b>{rate.k} of {rate.n}</b> sessions ({pct(rate.k, rate.n)}%) in {m.roundLabel(st, f.baselineRound)}.</p> : null}
        {conc.map((x) => <span key={x.dim + x.value}><Chip cls="cohort">Concentrated in {x.value} · {Math.round(x.rateIn * 100)}% vs {Math.round(x.rateOut * 100)}% elsewhere</Chip> </span>)}
        {evs.length ? <><h3 style={{ marginTop: 18 }}>Where they clicked</h3><Heatmap events={evs} page={(f.sourceKey as string).split('|')[2]} /></> : null}
        {hint ? <div className="recommendation"><b>Where to look</b><p style={{ margin: '4px 0 0' }}>{hint}</p></div> : null}
      </Panel>
      <Panel>
        <h2>Evidence</h2>
        {obs.length ? <><h3>Your observations</h3>{obs.map((o) => <blockquote className="quote" key={o.id}><Chip cls="tagchip">{o.tag}</Chip> {o.text} <small>— <ObsLink o={o} /></small></blockquote>)}</> : null}
        {ids.length ? <><h3>Replay these moments</h3>{ids.slice(0, 6).map((id) => { const s = m.sessionById(id); if (!s) return null; const t = f.sourceKey ? momentOf(f.sourceKey, s) : f.sec || 0; return <div className="row" key={id}><div><b>Session {id.toUpperCase()}</b><small>{s.device} · {s.experience}</small></div><LinkButton href={ph(p.id, 'sessions/' + id, { tab: 'replay', t })}>Replay at {fmt(t)} →</LinkButton></div>; })}{ids.length > 6 ? <p className="muted">+ {ids.length - 6} more sessions</p> : null}</> : null}
        {fbs.length ? <><h3>What participants said <small className="muted">(synthetic)</small></h3>{fbs.map((x, i) => <blockquote className="quote" key={i}>“{x.text}” <small>— {x.sessionId.toUpperCase()}{x.rating != null ? `, ease ${x.rating}/7` : ''}</small></blockquote>)}</> : null}
        {!obs.length && !ids.length ? <p className="muted">No linked evidence. Link observations or a session by editing the issue.</p> : null}
      </Panel>
    </div>
  );
}

function AssignTab({ f }: { f: Finding }) {
  const m = useM(), a = useActions();
  const [cause, setCause] = useState(f.cause || '');
  const hints: Record<string, string> = { '': 'Pick a type to get a suggestion.', design: 'Design problems usually go to a designer.', defect: 'Defects usually go to a developer.', content: 'Copy changes can go to a designer or a content owner.', unclear: 'Consider more research before assigning.' };
  const md = m.handoffMd(f, m.studyById(f.studyId)), missing: string[] = [];
  if (!f.cause) missing.push('type'); if (!(f.expected || '').trim()) missing.push('expected behaviour'); if (!(f.change || '').trim()) missing.push('proposed change');
  const onSubmit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); a.assign(f, new FormData(e.currentTarget)); };
  return (
    <div className="two">
      <Panel>
        <h2>Brief and owner</h2><p className="muted">Say what should change and what “fixed” looks like. The owner gets this as the handoff packet.</p>
        <form data-form="assign" onSubmit={onSubmit}>
          <div className="field"><label htmlFor="f-cause">Type of problem</label><Select id="f-cause" name="cause" value={cause} onChange={setCause} options={CAUSES} /><span className="muted causehint" style={{ fontSize: 12 }}>{hints[cause] || hints['']}</span></div>
          <div className="field"><label htmlFor="f-assigneeId">Owner</label>
            <Select id="f-assigneeId" name="assigneeId" defaultValue={f.assigneeId || ''} options={[['', 'Unassigned'], ...ROLES.map((r) => ({ group: r + 's', options: m.data.team.filter((t) => t.role === r).map((t): [string, string] => [t.id, t.name]) }))]} /></div>
          <Field label="Due date (optional)" name="due" type="date" defaultValue={f.due || ''} />
          <Field textarea label="Note to the owner" name="note" maxLength={800} defaultValue={f.assignNote || ''} />
          <Field textarea label="Expected behaviour: what should happen instead?" name="expected" maxLength={800} defaultValue={f.expected || ''} />
          <Field textarea label="Proposed change" name="change" maxLength={800} defaultValue={f.change || ''} />
          <Field label={f.sourceKey ? 'Done when the problem affects at most this % of sessions in a later round' : 'Target (%), only used for detected patterns'} name="target" type="number" min={0} max={100} step={1} required defaultValue={f.target == null ? 5 : f.target} />
          <div className="actions"><button className="primary" type="submit">{f.state === 'open' ? 'Save and assign' : 'Save changes'}</button></div>
        </form>
        <Notice warn>Usable does not notify anyone. Use <b>Create Jira ticket</b> (top right) and paste the ticket details. The Jira link is a placeholder for now.</Notice>
      </Panel>
      <Panel>
        <div className="toolbar"><h2>Handoff packet</h2><div className="agroup"><Btn kind="secondary" act="copy-packet" onClick={() => a.copyTicket(f)}>Copy ticket details</Btn> <Btn kind="secondary" act="download-packet" actId={f.id} onClick={() => a.downloadTicket(f)}>Download .md</Btn></div></div>
        {missing.length ? <Notice warn><b>Still empty:</b> {missing.join(', ')}.</Notice> : null}
        <pre className="code packet" id="packet" tabIndex={0}>{md}</pre>
      </Panel>
    </div>
  );
}

function VerifyPanel({ f }: { f: Finding }) {
  const m = useM(), { project: p, ph } = useRoute();
  if (!p) return null;
  const ms = m.measure(f);
  if (ms.mode === 'manual') return <Panel><h2>Verification</h2><Notice warn>{ms.why}</Notice></Panel>;
  const st = ms.st!;
  if (ms.waiting) return <Panel><h2>Waiting for a test round</h2><p>Build <b>{f.fixedIn ? f.fixedIn.build : '—'}</b> is reported as fixed, but no sessions have been recorded on it yet.</p><p className="muted">Run sessions on that build, then come back. A verdict needs at least {FL.MIN_N} sessions in each round.</p><div className="linkrow"><LinkButton href={ph(p.id, 'resolutions', { study: st.id })}>Open the test rounds →</LinkButton></div></Panel>;
  const v = ms.v!, a = ms.a!, rb = m.roundLabel(st, f.baselineRound), ra = m.roundLabel(st, f.fixedIn ? f.fixedIn.roundId || '' : ''), t = Number(f.target) / 100;
  const why: Record<string, string> = {
    met: `The problem now affects ${pct(v.k2, v.n2)}% of sessions, at or under your target of ${Number(f.target)}%.`, improved: `Down from ${pct(v.k1, v.n1)}% to ${pct(v.k2, v.n2)}%, but still above your target of ${Number(f.target)}%.`,
    nochange: `Only ${Math.abs(Math.round((v.change || 0) * 100))} points of difference (${pct(v.k1, v.n1)}% before, ${pct(v.k2, v.n2)}% after). The fix has not clearly helped.`, worse: `Up from ${pct(v.k1, v.n1)}% to ${pct(v.k2, v.n2)}%. The change may have made this worse.`,
    insufficient: `Not enough sessions: ${v.n1} in the baseline and ${v.n2} after. At least ${FL.MIN_N} are needed in each.`, nobaseline: 'The problem did not occur in the baseline round, so there is nothing to compare.',
  };
  const still = (a.ids || []).slice(0, 4);
  return (
    <Panel>
      <div className="toolbar"><h2>Did the fix work?</h2><div><VerdictChip v={v} /></div></div><p>{why[v.verdict]}</p>
      {v.verdict !== 'insufficient' && v.verdict !== 'nobaseline' ? <p className="muted" style={{ fontSize: 13 }}>{v.strength === 'Clear' ? 'The 95% intervals do not overlap, so this is unlikely to be chance.' : 'The 95% intervals overlap, so treat this as a direction, not proof. With samples this small that is normal.'}</p> : null}
      <RateBar label={'Before · ' + rb} k={v.k1} n={v.n1} ci={v.ci1} target={t} /><RateBar label={'After · ' + ra} k={v.k2} n={v.n2} ci={v.ci2} target={t} />
      <p className="muted" style={{ fontSize: 12 }}>Bars show the share of sessions with the problem. The thin range is the 95% interval; the red line is your target ({Number(f.target)}%). A change under {Math.round(FL.CHANGE * 100)} points counts as “no clear change”.</p>
      {still.length ? <><h3>Still affected after the fix</h3>{still.map((id) => { const s = m.sessionById(id); return <div className="row" key={id}><div><b>Session {id.toUpperCase()}</b><small>{s ? s.device + ' · ' + s.experience : ''}</small></div><LinkButton href={ph(p.id, 'sessions/' + id, { tab: 'replay', t: s && f.sourceKey ? momentOf(f.sourceKey, s) : 0 })}>Replay →</LinkButton></div>; })}</> : null}
    </Panel>
  );
}

function ResolutionTab({ f }: { f: Finding }) {
  const m = useM(), a = useActions(), { project: p, ph } = useRoute();
  if (!p) return null;
  const o = m.ownerName(f);
  if (f.state === 'open') return <EmptyBox title="Assign this issue first" actions={<LinkButton href={ph(p.id, 'issues/' + f.id, { tab: 'assign' })}>Go to the Assign tab →</LinkButton>}>Give it an owner and a brief. When they report a fix, record it here.</EmptyBox>;
  if (f.state === 'assigned') {
    const st = m.studyById(f.studyId);
    return (
      <>
        <Panel>
          <h2>Record the fix</h2><p className="muted">When {o || 'the owner'} tells you the fix is in, record what changed and which build contains it. {st && hasTele(st) ? 'Usable then checks it in the next test round.' : 'You will check it by hand.'}</p>
          <form data-form="fixed" onSubmit={(e) => { e.preventDefault(); a.recordFix(f, new FormData(e.currentTarget)); }}>
            <Field textarea label="What changed?" name="note" required maxLength={800} /><Field label="Build or version containing the fix" name="build" required maxLength={30} placeholder="e.g. v1.2" />
            <div className="actions"><button className="primary" type="submit">Mark as fixed</button></div>
          </form>
        </Panel>
        <details className="panel" style={{ marginTop: 16 }}><summary><b>Won’t fix instead</b></summary>
          <form data-form="wontfix" onSubmit={(e) => { e.preventDefault(); a.wontFix(f, String(new FormData(e.currentTarget).get('reason') || '').trim()); }}>
            <Field textarea label="Why not?" name="reason" required maxLength={600} /><div className="actions"><button className="secondary" type="submit">Mark as won’t fix</button></div>
          </form></details>
      </>
    );
  }
  if (f.state === 'fixed') return (
    <>
      <Panel><h2>Reported fix</h2><p><b>{o || 'Owner'}</b> reported this fixed in build <b>{f.fixedIn ? f.fixedIn.build : '—'}</b> on {fmtDay(f.fixedIn && f.fixedIn.at)}.</p><blockquote className="quote">{f.fixedIn ? f.fixedIn.note : ''}</blockquote>
        <Actions className="actions agroup" items={[{ label: 'Verify and close', onClick: () => a.verify(f), act: 'verify', actId: f.id }, { label: 'Send back to ' + (o ? o.split(' ')[0] : 'the owner'), onClick: () => a.reopen(f), act: 'reopen-issue', actId: f.id }]} /></Panel>
      <div style={{ marginTop: 16 }}><VerifyPanel f={f} /></div>
    </>
  );
  if (f.state === 'verified') return (
    <>
      <Notice><b>Verified.</b> {f.resolution || 'No note.'}</Notice>
      {f.fixedIn ? <Panel><h2>What changed</h2><p>Build <b>{f.fixedIn.build}</b>: {f.fixedIn.note}</p></Panel> : null}
      {f.sourceKey ? <div style={{ marginTop: 16 }}><VerifyPanel f={f} /></div> : null}
      <div className="actions"><Btn kind="secondary" onClick={() => a.reopen(f)} act="reopen-issue" actId={f.id}>Reopen</Btn></div>
    </>
  );
  return <><Notice warn><b>Won’t fix.</b> {f.resolution || 'No reason recorded.'}</Notice><div className="actions"><Btn kind="secondary" onClick={() => a.reopen(f)} act="reopen-issue" actId={f.id}>Reopen</Btn></div></>;
}

export function IssuePage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, params, router } = useRoute();
  const f = m.findingById(params.issueId);
  const bad = !p || !f || f.projectId !== p.id || (!!st && f.studyId !== st.id);
  // A project-level link to an issue that belongs to a study moves into that study, so the sidebar and breadcrumbs match.
  useEffect(() => { if (!bad && !st && f!.studyId) router.replace(ph(p!.id, 'issues/' + f!.id, q.tab ? { tab: q.tab } : {})); }, [bad, st, f, p, ph, q.tab, router]);
  if (bad) return <NotFound text="Issue not found in this project" href={p ? ph(p.id, 'issues', st ? { study: st.id } : {}) : '/'} label="Back to issues" />;
  const ff = f as Finding, pp = p!, o = m.ownerName(ff);
  const tab = ['evidence', 'assign', 'resolution'].includes(q.tab) ? q.tab : 'evidence';
  const link = (t: string) => ph(pp.id, 'issues/' + ff.id, { tab: t });
  const steps: [string, string][] = [['open', 'Recorded'], ['assigned', 'Assigned'], ['fixed', 'Fixed'], ['verified', 'Verified']], idx = ff.state === 'wontfix' ? -1 : steps.findIndex((s) => s[0] === ff.state);
  const ms = ff.state === 'fixed' ? m.measure(ff) : null;
  let next: [string, string];
  if (ff.state === 'open') next = ['Next: give it an owner', 'Choose a designer or a developer and write the brief.'];
  else if (ff.state === 'assigned') next = ['With ' + (o || 'its owner') + (ff.due ? ' · due ' + fmtDay(ff.due) : ''), 'Next: when they report the fix, record it.'];
  else if (ff.state === 'fixed') next = ['Fixed in build ' + (ff.fixedIn ? ff.fixedIn.build : '—') + ' · waiting for you to verify', ms && ms.v ? 'Evidence: ' + VERDICT[ms.v.verdict][0] + (ms.v.strength ? ' (' + ms.v.strength.toLowerCase() + ')' : '') + '.' : ms && ms.waiting ? 'No sessions recorded on that build yet.' : 'Check it by hand.'];
  else if (ff.state === 'verified') next = ['Verified and closed', ff.resolution || ''];
  else next = ['Won’t fix', ff.resolution || ''];
  const extras = [{ label: 'Copy ticket details', onClick: () => a.copyTicket(ff), act: 'copy-ticket', actId: ff.id }, { label: 'Download ticket details (.md)', onClick: () => a.downloadTicket(ff), act: 'download-ticket', actId: ff.id },
    { label: 'Edit details', onClick: () => a.issueDialog({ pid: pp.id, id: ff.id }), act: 'edit-finding', actId: ff.id }, { label: 'Delete issue', onClick: () => a.deleteIssue(ff), danger: true, act: 'delete-finding', actId: ff.id }];
  const lead = ({
    open: [jiraItem, { label: 'Assign in Usable', href: link('assign') }],
    assigned: [{ label: 'Record the fix', href: link('resolution') }, jiraItem, { label: 'Change owner or brief', href: link('assign') }],
    fixed: [{ label: 'Verify and close', onClick: () => a.verify(ff), act: 'verify', actId: ff.id }, { label: 'Send back to ' + (o ? o.split(' ')[0] : 'the owner'), onClick: () => a.reopen(ff), act: 'reopen-issue', actId: ff.id }, jiraItem],
    verified: [{ label: 'Reopen', onClick: () => a.reopen(ff), act: 'reopen-issue', actId: ff.id }, jiraItem],
    wontfix: [{ label: 'Reopen', onClick: () => a.reopen(ff), act: 'reopen-issue', actId: ff.id }, jiraItem],
  } as Record<string, Parameters<typeof Actions>[0]['items']>)[ff.state] || [jiraItem];
  const sst = m.studyById(ff.studyId);
  return (
    <Frame>
      <PageHead eyebrow="ISSUE" title={ff.title} desc={`${sst ? sst.name + ' · ' : 'Project-level · '}${ff.severity} severity · priority ${priority(ff)}/64`} actions={<Actions variant="page" items={[...lead, ...extras]} />} />
      <ol className="stepper" aria-label="Progress">
        {steps.map((s, i) => <li key={s[0]} className={i < idx ? 'done' : i === idx ? 'now' : ''} aria-current={i === idx ? 'step' : undefined}><span>{i < idx ? '✓' : i + 1}</span>{s[1]}</li>)}
        {ff.state === 'wontfix' ? <li className="now"><span>!</span>Won’t fix</li> : null}
      </ol>
      <div className="nextbox"><div><b className="nexttext">{next[0]}</b><p className="muted" style={{ margin: '4px 0 0' }}>{next[1]}</p></div></div>
      <Tabs active={tab} items={[['evidence', 'Evidence', link('evidence')], ['assign', 'Assign', link('assign')], ['resolution', 'Resolution', link('resolution')]]} />
      <Synth text="Evidence, rounds and verdicts in this prototype are synthetic. Round 2 is staged for the demo." />
      {tab === 'evidence' ? <Evidence f={ff} /> : tab === 'assign' ? <AssignTab key={ff.id} f={ff} /> : <ResolutionTab f={ff} />}
      <Panel style={{ marginTop: 18 }}>
        <h2>Activity</h2>
        {(ff.history || []).length ? <ul className="activity">{(ff.history || []).slice().reverse().map((h, i) => <li key={i}><time>{fmtWhen(h.at)}</time> {h.text}</li>)}</ul> : <p className="muted">No activity yet.</p>}
      </Panel>
      <p className="muted" style={{ fontSize: 12 }}>Evidence in this prototype is synthetic. Owners and dates are what you record here.</p>
    </Frame>
  );
}
void Chip; void DataTable;
