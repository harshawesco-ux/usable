'use client';
import Link from '@/components/link';
import { Actions, Btn, Chip, DataTable, EmptyBox, LinkButton, Metric, Notice, PageHead, Panel, QSelect, Severity, Synth, Tabs } from '@/components/ui';
import { E } from '@/lib/engines';
import { fmt, pct } from '@/lib/format';
import { ALLTYPES, TAGS, hasTele, isInterview, priority, themeGroups } from '@/lib/model';
import type { DetectedIssue } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { ComparisonTable } from './analytics';
import { NoSessions, NoStudies, NotFound, QSearch, ScopeBar, useM } from './common';
import { Frame, SPage } from './frame';
import { NoteItem, ObsLink } from './obs';

/* ---------------------------------------------------------------- observations and key insights */
export function ObservationsPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const all = m.obsOf(st.id), tag = q.tag || 'All', src = q.src || 'All', kw = (q.q || '').trim().toLowerCase(), ins = m.insOf(st.id);
  const list = all.filter((o) => (tag === 'All' || o.tag === tag) && (src === 'All' || o.refId === src) && (!kw || o.text.toLowerCase().includes(kw))).sort((x, y) => String(x.refId).localeCompare(String(y.refId)) || (x.sec || 0) - (y.sec || 0));
  const counts: Record<string, number> = {}; all.forEach((o) => { counts[o.tag] = (counts[o.tag] || 0) + 1; });
  const sources: [string, string][] = []; all.forEach((o) => { if (!sources.some((x) => x[0] === o.refId)) sources.push([o.refId, m.refLabel(o)]); });
  return (
    <SPage>
      <PageHead eyebrow="STUDY / INSIGHTS" title="Insights & observations" desc="What you saw and heard, grouped into what it means. Record the problems worth fixing as issues."
        actions={<Actions variant="page" items={[{ label: '+ Add observation', onClick: () => a.obsDialog(st.id), act: 'new-obs', actId: st.id }, { label: 'Write an insight', onClick: () => a.insightDialog(st.id), act: 'new-insight', actId: st.id }]} />} />
      <h2>Key insights <span className="cnt">{ins.length}</span></h2>
      {ins.length ? (
        <div className="cards">
          {ins.map((i) => {
            const obs = i.observationIds.map((id) => m.data.observations.find((o) => o.id === id)).filter(Boolean) as typeof all, linked = m.data.findings.filter((f) => f.insightId === i.id);
            return (
              <article className="card themecard" key={i.id}>
                <Chip cls={i.confidence === 'High' ? 'ok' : i.confidence === 'Low' ? 'warn' : ''}>{i.confidence} confidence</Chip><h3>{i.title}</h3><p>{i.detail}</p>
                <p className="muted" style={{ fontSize: 12 }}>Based on {obs.length} observation{obs.length === 1 ? '' : 's'}: {obs.slice(0, 3).map((o, k) => <span key={o.id}>{k ? ' · ' : ''}<ObsLink o={o} /></span>)}{obs.length > 3 ? ' +' + (obs.length - 3) : ''}</p>
                <Actions className="linkrow" items={[linked.length ? { label: 'Issue recorded', href: ph(p.id, 'issues/' + linked[0].id) } : { label: 'Record as issue', onClick: () => a.issueFromInsight(p.id, i), act: 'issue-from-insight', actId: i.id },
                  { label: 'Edit', onClick: () => a.insightDialog(st.id, i), act: 'edit-insight', actId: i.id }, { label: 'Delete', onClick: () => a.deleteInsight(i), danger: true, act: 'delete-insight', actId: i.id }]} />
              </article>
            );
          })}
        </div>
      ) : <EmptyBox title="No insights yet" actions={all.length ? <Btn onClick={() => a.insightDialog(st.id)}>Write an insight</Btn> : undefined}>An insight is a short statement that several observations support. Write one when you see a pattern.</EmptyBox>}
      <h2 style={{ marginTop: 28 }}>Observations <span className="cnt">{all.length}</span></h2>
      {!all.length ? <EmptyBox title="No observations yet" actions={<Btn onClick={() => a.obsDialog(st.id)}>+ Add observation</Btn>}>{isInterview(st) ? 'Take notes during an interview, or add one here.' : 'Add a note while you watch a replay, or add one here.'}</EmptyBox> : (
        <>
          <div className="tagbar">{TAGS.filter((t) => counts[t]).map((t) => <Link key={t} className={'chip tagchip' + (tag === t ? ' on' : '')} href={ph(p.id, 'observations', { study: st.id, tag: tag === t ? '' : t, src: src === 'All' ? '' : src, q: kw })}>{t} · {counts[t]}</Link>)}</div>
          <div className="toolbar" style={{ margin: '12px 0' }}><div><label htmlFor="oq" className="muted">Search </label><QSearch id="oq" placeholder="e.g. summary" /> <QSelect id="os" name="src" label="Source" value={src} options={[['All', 'All sources'], ...sources]} /></div><span className="muted">{list.length} of {all.length}</span></div>
          {list.length ? list.map((o) => <NoteItem key={o.id} o={o} showTime={false} showSource />) : <EmptyBox title="Nothing matches">Clear the filters.</EmptyBox>}
          {!isInterview(st) ? <Synth text="Observations on recorded sessions are synthetic examples. Notes you add are your own." /> : null}
        </>
      )}
    </SPage>
  );
}

/* ---------------------------------------------------------------- detected patterns */
function PatternCard({ i }: { i: DetectedIssue }) {
  const m = useM(), a = useActions(), { project: p, ph, round } = useRoute();
  if (!p) return null;
  const st = m.issueStatus(i), stu = m.studyById(i.studyId), fnd = m.issueFinding(i), more = i.affected.length - i.evidence.length;
  return (
    <article className={'issue' + (st === 'dismissed' ? ' dismissed' : '')}>
      <div><Severity level={i.severity} /> <Chip>{i.typeLabel}</Chip> <Chip cls="theme">{i.confLabel}</Chip> <Chip cls="study">{stu ? stu.name : ''}</Chip> {st === 'tracked' ? <Chip cls="tracked">Recorded as issue</Chip> : st === 'dismissed' ? <Chip>Dismissed</Chip> : <Chip cls="new">New</Chip>}</div>
      <h3>{i.title}</h3>
      <p className="muted" style={{ margin: '0 0 6px' }}>{i.page ? 'Page: ' + i.page : i.taskTitle ? 'Task: ' + i.taskTitle : ''} · seen in <b>{i.n} of {i.total}</b> {i.type === 'taskfail' || i.type === 'ease' ? 'attempts' : 'sessions'} ({Math.round(i.rate * 100)}%) · priority {i.priority}/64</p>
      <p style={{ margin: '0 0 8px' }}>{i.detail}</p>
      {i.concentrated.map((c) => <span key={c.dim + c.value}><Chip cls="cohort">Concentrated in {c.value} · {Math.round(c.rateIn * 100)}% vs {Math.round(c.rateOut * 100)}% elsewhere</Chip> </span>)}
      {i.quotes.map((qq, k) => <blockquote key={k}>“{qq.text}” <small>— {qq.sessionId.toUpperCase()}, rated {qq.rating}/7 (synthetic)</small></blockquote>)}
      <p className="why"><b>Why flagged:</b> {i.rule}</p>
      <p className="muted" style={{ fontSize: 12, margin: '6px 0' }}>Evidence: {i.evidence.slice(0, 4).map((e, k) => <span key={k}>{k ? ' · ' : ''}<Link href={ph(p.id, 'sessions/' + e.sessionId, { tab: 'replay', t: e.sec })}>{e.sessionId.toUpperCase()} · {fmt(e.sec)}</Link></span>)}{more > 0 || i.evidence.length > 4 ? ' · +' + (i.affected.length - Math.min(4, i.evidence.length)) + ' more' : ''}</p>
      <Actions className="issue-actions" items={[
        st === 'new' ? { label: 'Record as issue', onClick: () => a.acceptPattern(p.id, i.key, round), act: 'issue-to-finding', actId: i.key } : st === 'tracked' && fnd ? { label: 'Open issue: ' + (fnd.title.length > 40 ? fnd.title.slice(0, 40) + '…' : fnd.title), href: ph(p.id, 'issues/' + fnd.id) } : { label: 'Restore', onClick: () => a.setDismissed(i.key, false), act: 'restore-issue', actId: i.key },
        st === 'new' ? { label: 'Dismiss', onClick: () => a.setDismissed(i.key, true), act: 'dismiss-issue', actId: i.key } : null,
        { label: 'Compare affected vs unaffected', href: ph(p.id, 'cohorts', { view: 'compare', a: 'issue:' + i.key, b: 'noissue:' + i.key, study: i.studyId }) },
      ]} />
    </article>
  );
}

export function PatternsPage() {
  const m = useM(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  if (st && !hasTele(st)) return <SPage><EmptyBox title="Not available for interview studies">Patterns, analytics and cohorts are calculated from recorded interaction sessions. Interview studies use observations and insights instead.</EmptyBox></SPage>;
  const sc = m.scope(p.id, st ? st.id : q.study, round), eng = m.engineFor(p.id, round), view = q.view === 'review' ? 'review' : 'issues';
  const head = <PageHead eyebrow="PROJECT / PATTERNS" title="Detected patterns" desc={`Patterns found automatically in the sessions of ${p.name}. Each one explains why it was flagged. Record the ones that matter as issues.`} />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  if (!sc.sessions.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><Synth text="Detection runs on the synthetic sessions in this scope. Thresholds are prototyping heuristics, not validated standards." /><NoSessions p={p} sc={sc} /></Frame>;
  const all = m.scopedIssues(eng, sc), type = q.itype || 'All', sev = q.isev || 'All', status = q.istatus || 'active';
  const cnt = { n: all.filter((i) => m.issueStatus(i) === 'new').length, t: all.filter((i) => m.issueStatus(i) === 'tracked').length, d: all.filter((i) => m.issueStatus(i) === 'dismissed').length };
  const live = all.filter((i) => m.issueStatus(i) !== 'dismissed'), small = sc.all.filter((s) => m.sessionsFor([s], 'all').length < E.MIN_SESSIONS);
  const list = all.filter((i) => { const s = m.issueStatus(i); return (type === 'All' || i.type === type) && (sev === 'All' || i.severity === sev) && (status === 'all' || (status === 'active' ? s !== 'dismissed' : s === status)); });
  const queue = E.reviewQueue(sc.sessions, eng.ctx).slice(0, 12);
  return (
    <Frame>
      {head}<ScopeBar p={p} sc={sc} />
      <Synth text="Detection runs on the synthetic sessions in this scope. Thresholds are prototyping heuristics, not validated standards." />
      <Tabs items={[['issues', 'Detected patterns', ph(p.id, 'patterns', { study: q.study, view: 'issues' })], ['review', 'Sessions to review', ph(p.id, 'patterns', { study: q.study, view: 'review' })]]} active={view} />
      {view === 'issues' ? (
        <>
          <div className="metrics"><Metric label="Detected" value={all.length} sub={`Across ${sc.studies.length} stud${sc.studies.length === 1 ? 'y' : 'ies'}`} /><Metric label="New · to triage" value={cnt.n} sub="Not yet an issue" /><Metric label="High severity" value={live.filter((i) => i.severity === 'High').length} sub="Excluding dismissed" /><Metric label="Recorded" value={cnt.t} sub="Linked to an issue" /><Metric label="Dismissed" value={cnt.d} sub="Marked not an issue" /></div>
          <div className="toolbar" style={{ margin: '22px 0 12px' }}><div>
            <QSelect id="it" name="itype" label="Issue type" value={type} options={[['All', 'All types'], ...Object.keys(ALLTYPES).map((k): [string, string] => [k, ALLTYPES[k].label])]} />{' '}
            <QSelect id="is" name="isev" label="Severity" value={sev} options={[['All', 'All severities'], ['High', 'High'], ['Medium', 'Medium'], ['Low', 'Low']]} />{' '}
            <QSelect id="ist" name="istatus" label="Status" value={status} options={[['active', 'New + recorded'], ['new', 'New only'], ['tracked', 'Recorded'], ['dismissed', 'Dismissed'], ['all', 'Everything']]} /></div><span className="muted">{list.length} shown</span></div>
          {small.length ? <Notice>Skipped for having fewer than {E.MIN_SESSIONS} sessions: {small.map((s) => s.name).join(', ')}.</Notice> : null}
          {list.length ? list.map((i) => <PatternCard key={i.key} i={i} />) : <EmptyBox title="No issues match">{all.length ? 'Change the filters to see more.' : 'No thresholds were crossed in this scope. That does not prove the design is free of problems.'}</EmptyBox>}
          <details className="panel" style={{ marginTop: 22 }}><summary><b>How issues are detected</b></summary>
            <ul className="rules">
              <li><b>Rage clicks</b> – the same control clicked repeatedly in quick succession (1+ session).</li><li><b>Dead clicks</b> – clicks on elements that did not respond (2+ sessions).</li><li><b>Backtracking</b> – returning to a page after moving on (2+ sessions).</li>
              <li><b>Drop-off</b> – sessions that end on a page without completing (2+ sessions and at least 15% of the study).</li><li><b>Time sink</b> – average page time at least 1.6× the study’s typical page time and at least 45s.</li>
              <li><b>Task failure</b> – fewer than 70% of at least 4 attempts succeed.</li><li><b>Low perceived ease</b> – mean post-task ease rating below 5 of 7 across at least 4 ratings.</li>
              {m.projectHasAI(p.id) ? <><li><b>AI: low acceptance</b> – under 50% of at least 5 outputs accepted or edited.</li><li><b>AI: regeneration</b> – 15%+ of outputs regenerated in 2+ sessions.</li><li><b>AI: slow responses</b> – outputs taking 6s or more accepted 20+ points less often.</li><li><b>AI: flagged output used</b> – output reported inaccurate or unsafe was used.</li><li><b>AI: errors</b> – 2+ failed calls and 5%+ of calls.</li></> : null}
            </ul>
            <p className="muted">Severity = impact × frequency (each 1–4): 12+ High, 6+ Medium, otherwise Low. Priority also multiplies by confidence, which rises with the number of affected sessions. A study needs at least {E.MIN_SESSIONS} sessions. These are heuristics: they find places to look, not proof of a problem.</p></details>
        </>
      ) : (
        <>
          <p className="muted">Sessions with the strongest combination of failed tasks, friction, low ratings and unusual length. Start here when you have limited time to watch replays.</p>
          {queue.length ? (
            <DataTable head={['Session', ...(sc.study ? [] : ['Study']), 'Who', 'Attention score', 'Why', '']}>
              {queue.map((x) => { const s = x.session, stu = m.studyById(s.studyId); return (
                <tr key={s.id}><td><b>Session {s.id.toUpperCase()}</b></td>{sc.study ? null : <td>{stu ? stu.name : ''}</td>}<td>{s.device} · {s.experience}</td><td><b>{x.score}</b></td><td>{x.reasons.map((r) => <span key={r}><Chip>{r}</Chip> </span>)}</td>
                  <td><LinkButton href={ph(p.id, 'sessions/' + s.id, { tab: 'replay', t: x.sec })}>Replay at first problem →</LinkButton></td></tr>); })}
            </DataTable>
          ) : <EmptyBox title="Nothing stands out">No session in this scope has failed tasks, friction or very low ratings.</EmptyBox>}
          <p className="muted" style={{ fontSize: 12 }}>Attention score = 3 × failed tasks + 3 × rage clicks + 1 × dead clicks + 1 × backtracks + 2 for a very low ease rating (≤ 3.5) + 2 for a session over 1.5× the study median.</p>
        </>
      )}
    </Frame>
  );
}

/* ---------------------------------------------------------------- participant feedback */
export function FeedbackPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  if (st && !hasTele(st)) return <SPage><EmptyBox title="Not available for interview studies">Patterns, analytics and cohorts are calculated from recorded interaction sessions. Interview studies use observations and insights instead.</EmptyBox></SPage>;
  const sc = m.scope(p.id, st ? st.id : q.study, round), eng = m.engineFor(p.id, round);
  const head = <PageHead eyebrow="PROJECT / PATTERNS" title="Participant feedback" desc="Post-task comments and ease ratings." />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  if (!sc.sessions.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoSessions p={p} sc={sc} /></Frame>;
  const items = E.feedback(sc.sessions, eng.ctx.studies), kw = (q.q || '').trim().toLowerCase(), maxr = q.maxr || 'all', terms = E.topTerms(items, 10);
  const shown = items.filter((it) => (!kw || it.text.toLowerCase().includes(kw)) && (maxr === 'all' || (it.rating != null && it.rating <= Number(maxr))));
  return (
    <Frame>
      {head}<ScopeBar p={p} sc={sc} /><Synth text="Detection runs on the synthetic sessions in this scope. Thresholds are prototyping heuristics, not validated standards." />
      <p className="muted">Post-task comments and ease ratings (1 = very difficult, 7 = very easy). Search for a word, or start from the most common terms.</p>
      <div className="toolbar" style={{ margin: '12px 0' }}><div><label htmlFor="fq" className="muted">Search </label><QSearch id="fq" placeholder="e.g. clickable" /> <QSelect id="fr" name="maxr" label="Rating filter" value={maxr} options={[['all', 'Any rating'], ['3', 'Rated 3 or lower'], ['4', 'Rated 4 or lower']]} /></div><span className="muted">{shown.length} of {items.length} comments</span></div>
      {terms.length ? <div className="linkrow nocollapse" style={{ margin: '0 0 14px' }}><span className="muted">Common terms:</span>{terms.map((t) => <Link key={t[0]} className="sbtn" href={ph(p.id, 'feedback', { study: q.study, q: t[0] })}>{t[0]} ({t[1]})</Link>)}</div> : null}
      {shown.length ? shown.map((it, k) => { const stu = m.studyById(it.studyId); return (
        <div className="row" style={{ alignItems: 'flex-start' }} key={k}><div><Chip cls={it.rating != null && it.rating <= 3 ? 'warn' : ''}>Ease {it.rating == null ? '—' : it.rating + '/7'}</Chip> <Chip cls="study">{stu ? stu.name : ''}</Chip> <Chip>{it.taskTitle}</Chip>
          <p style={{ margin: '8px 0 4px' }}>“{it.text}”</p><small>{it.device} · {it.experience} · <Link href={ph(p.id, 'sessions/' + it.sessionId, { tab: 'replay' })}>Session {it.sessionId.toUpperCase()} →</Link> · synthetic comment</small></div>
          <div><Btn onClick={() => a.issueDialog({ pid: p.id, studyId: it.studyId, sessionId: it.sessionId, prefill: { title: 'Participant feedback: ' + it.text.slice(0, 60), detail: 'Participant comment (synthetic): “' + it.text + '”', theme: 'Perceived ease', studyId: it.studyId, sessionId: it.sessionId } })} act="finding-from-comment" actId={it.sessionId}>Record as issue</Btn></div></div>); })
        : <EmptyBox title="No comments match">Clear the search or change the rating filter.</EmptyBox>}
    </Frame>
  );
}

/* ---------------------------------------------------------------- project-level insights across studies */
export function InsightsPage() {
  const m = useM(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, st ? st.id : q.study, round), open = sc.findings.filter((f) => f.state !== 'verified' && f.state !== 'wontfix').sort((x, y) => priority(y) - priority(x));
  const head = <PageHead eyebrow="PROJECT / INSIGHTS" title="Insights" desc={`What matters most in ${p.name}, and why.`} />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  const linked = sc.findings.filter((f) => f.sessionId).length, stt = m.stats(sc.sessions), themes = themeGroups(sc.findings);
  const untracked = m.scopedIssues(m.engineFor(p.id, 'latest'), sc).filter((i) => m.issueStatus(i) === 'new' && i.severity === 'High');
  return (
    <Frame>
      {head}<ScopeBar p={p} sc={sc} />
      <Notice warn><b>Prototype synthesis.</b> Insights are derived only from the issues and synthetic sessions in this scope. They are not AI-generated and not validated research conclusions.</Notice>
      <div className="metrics"><Metric label="Open issues" value={open.length} sub={sc.findings.length + ' total'} /><Metric label="High severity open" value={open.filter((f) => f.severity === 'High').length} />
        <Metric label="Evidence coverage" value={sc.findings.length ? pct(linked, sc.findings.length) + '%' : '—'} sub={`${linked} of ${sc.findings.length} linked to a session`} /><Metric label="Task success" value={stt.rate == null ? '—' : stt.rate + '%'} sub={stt.n + ' sessions'} /></div>
      {untracked.length ? <Notice warn><b>{untracked.length} high-severity detected pattern{untracked.length === 1 ? ' is' : 's are'} not yet recorded as an issue.</b> <LinkButton href={ph(p.id, 'patterns', { study: q.study })}>Triage them →</LinkButton></Notice> : null}
      <h2 style={{ marginTop: 26 }}>Patterns</h2>
      {themes.length ? <div className="cards">{themes.map((t) => <article className="card themecard" key={t.theme}><Chip cls="theme">{t.theme}</Chip><h3>{t.items.length} issue{t.items.length === 1 ? '' : 's'}{t.n > 1 ? ` across ${t.n} studies` : ''}</h3><p>{t.items.map((f, k) => <span key={f.id}>{k ? <br /> : null}{f.title}</span>)}</p><small>Top priority {t.max}/64</small></article>)}</div> : <EmptyBox title="No patterns yet">Tag issues with a theme to see recurring problems.</EmptyBox>}
      {!sc.study && sc.studies.length > 1 ? <><h2 style={{ marginTop: 26 }}>Study comparison</h2><ComparisonTable p={p} studies={sc.studies} /></> : null}
      <div className="two" style={{ marginTop: 26 }}>
        <Panel><h2>Priority queue</h2>{open.length ? open.map((f, i) => <div className="row" key={f.id}><div><b>{i + 1}. {f.title}</b><small>{f.severity} · {f.status}</small></div><b>{priority(f)}/64</b></div>) : <p className="muted">No open issues.</p>}</Panel>
        <Panel><h2>Recommended next actions</h2>{open.length ? open.slice(0, 5).map((f) => <div className="recommendation" key={f.id}><b>{f.title}</b><p style={{ margin: '4px 0 0' }}>{f.recommendation || 'Define a recommendation.'}</p></div>) : <p className="muted">Nothing to act on.</p>}</Panel>
      </div>
      <div className="actions"><Link className="btnlink" href={ph(p.id, 'reports', q.study ? { study: q.study } : {})}>Build report for this scope →</Link></div>
    </Frame>
  );
}
