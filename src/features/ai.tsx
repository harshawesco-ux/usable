'use client';
import Link from '@/components/link';
import { Btn, Chip, DataTable, EmptyBox, LinkButton, Metric, Notice, PageHead, Panel, QSelect, Synth, Tabs } from '@/components/ui';
import { AI, E } from '@/lib/engines';
import { clamp, fmt, money, pc1, secs } from '@/lib/format';
import { hasTele } from '@/lib/model';
import type { AiRow } from '@/lib/engines';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { AI_DESC, AI_LABEL, AI_ORDER, OutcomeChip, StatusChip, aiScope } from './aiparts';
import { NoSessions, NoStudies, NotFound, ScopeBar, useM } from './common';
import { Frame } from './frame';
import { fmtMetric } from '@/lib/format';

const isRiskUsed = (t: AiRow) => AI.isUsed(t) && t.flags.some((f) => AI.RISK_FLAGS.includes(f));
const aiFmt = (kind: string, v: number | null) => (kind === 'ms' ? secs(v) : pc1(v));

export function AiPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const sc = m.scope(p.id, st ? st.id : q.study, round), views = ['overview', 'traces', 'quality', 'perf', 'setup'], view = views.includes(q.view) ? q.view : 'overview';
  const head = <PageHead eyebrow="PROJECT / AI OBSERVABILITY" title="AI observability" desc={`How participants use, trust and are affected by the AI features in ${p.name}.`} />;
  if (!sc.all.length) return <Frame>{head}<ScopeBar p={p} sc={sc} /><NoStudies p={p} /></Frame>;
  const tab = (v: string, label: string): [string, string, string] => [v, label, ph(p.id, 'ai', { ...(q.study ? { study: q.study } : {}), view: v })];
  const bar = <><ScopeBar p={p} sc={sc} /><Tabs items={[tab('overview', 'Overview'), tab('traces', 'Traces'), tab('quality', 'Quality & trust'), tab('perf', 'Performance & cost'), tab('setup', 'Instrumentation')]} active={view} /></>;
  const wrap = (x: React.ReactNode) => <Frame>{head}{bar}{x}</Frame>;
  if (view === 'setup') return wrap(<SetupTab sc={sc} />);
  if (!m.projectHasAI(p.id)) return wrap(<EmptyBox title="No AI features declared in this project" actions={<><LinkButton href={ph(p.id, '')}>Go to studies →</LinkButton><LinkButton href={ph(p.id, 'ai', { view: 'setup' })}>How instrumentation works →</LinkButton></>}>Declare the AI features each study tests (name, page, type) in the study’s plan, then capture their interactions. Nothing here is guessed from the product.</EmptyBox>);
  if (!sc.studies.some(m.hasAI)) return wrap(<EmptyBox title="This study has no AI features declared" actions={sc.study ? <LinkButton href={ph(p.id, 'plan', { study: sc.study.id })}>Open the plan →</LinkButton> : undefined}>Add AI features in the study’s plan to observe them here, or choose another study.</EmptyBox>);
  const ai = aiScope(sc.sessions, m.data.aiPrices);
  if (!sc.sessions.length) return wrap(<NoSessions p={p} sc={sc} />);
  if (!ai.sessions.length) return wrap(<EmptyBox title="No AI interactions captured in this scope" actions={<LinkButton href={ph(p.id, 'ai', { view: 'setup' })}>How instrumentation works →</LinkButton>}>AI features are declared, but none of the {sc.sessions.length} session{sc.sessions.length === 1 ? '' : 's'} here captured AI events. Sessions recorded before the features were declared, or a product that does not emit AI events, look like this. See Instrumentation for what capture needs.</EmptyBox>);
  const notice = <Notice warn><b>Synthetic demo evidence.</b> Interactions, prompts, responses, flags and ratings are invented for this prototype. “Flags” stand in for participant-reported problems and reviewer labels; an unflagged output is not proof of a correct one.</Notice>;
  if (!ai.ints.length) return wrap(<>{notice}<EmptyBox title="No AI interactions captured in this scope">Sessions exist, but none reached or used an AI feature.</EmptyBox></>);
  void a;
  return wrap(<>{notice}{view === 'overview' ? <Overview ai={ai} /> : view === 'traces' ? <Traces ai={ai} /> : view === 'quality' ? <Quality ai={ai} /> : <Perf ai={ai} />}</>);
}
type Ai = ReturnType<typeof aiScope>;

function Overview({ ai }: { ai: Ai }) {
  const m = useM(), { project: p, study: st, ph, q } = useRoute();
  if (!p) return null;
  const sm = ai.sm, hl = AI.health(sm), alerts = hl.filter((h) => h.status === 'alert').length, watch = hl.filter((h) => h.status === 'watch').length, feats = AI.byFeature(ai.ints);
  const names: Record<string, string> = { used: 'Accepted or edited AI output', tried: 'Tried AI but used none of it', none: 'Reached an AI feature, did not use it' };
  return (
    <>
      <div className="metrics"><Metric label="AI interactions" value={sm.n} sub={`${sm.sessionsUsed} of ${sm.sessionsReached} sessions`} /><Metric label="Adoption" value={pc1(sm.adoption)} sub="Of sessions that reached an AI feature" /><Metric label="Acceptance" value={pc1(sm.accept)} sub={`Used as-is ${pc1(sm.asIs)} · edited ${pc1(sm.edit)}`} /><Metric label="Response time p95" value={secs(sm.p95)} sub={'Median ' + secs(sm.p50)} /><Metric label="Est. cost per session" value={money(sm.costPerSession)} sub="Placeholder prices" /></div>
      <h2 style={{ marginTop: 26 }}>Health checks <small className="muted" style={{ fontWeight: 400 }}>{alerts ? alerts + ' alert' + (alerts > 1 ? 's' : '') : 'no alerts'}{watch ? ' · ' + watch + ' to watch' : ''}</small></h2>
      <DataTable head={['Check', 'Value', 'Status', 'Rule', 'Based on']}>{hl.map((h) => <tr key={h.key}><td>{h.label}</td><td><b>{aiFmt(h.fmt, h.value)}</b></td><td><StatusChip s={h.status} /></td><td className="muted">{h.rule}</td><td>{h.n}{h.key === 'down' ? ' ratings' : h.key === 'error' ? ' calls' : ' outputs'}</td></tr>)}</DataTable>
      <p className="muted" style={{ fontSize: 12 }}>Thresholds are prototyping heuristics, not industry standards. Checks need at least {AI.MIN_OUTPUTS} observations to show a status.</p>
      <h2 style={{ marginTop: 26 }}>What happened to AI output</h2>
      <Panel><div className="stack" role="img" aria-label={`Distribution of outcomes across ${sm.n} AI interactions`}>{AI_ORDER.map((k) => (sm.counts[k] ? <span key={k} className={'seg ' + k} style={{ width: (sm.counts[k] / sm.n) * 100 + '%' }} title={`${AI_LABEL[k]}: ${sm.counts[k]}`} /> : null))}</div>
        <ul className="legend">{AI_ORDER.map((k) => <li key={k}><span className={'dot ' + k} />{AI_LABEL[k]} <b>{sm.counts[k]}</b> <span className="muted">({pc1(sm.counts[k] / sm.n)})</span></li>)}</ul></Panel>
      <h2 style={{ marginTop: 26 }}>By feature</h2>
      <DataTable head={['Feature', ...(st ? [] : ['Study']), 'Page', 'Interactions', 'Acceptance', 'Regenerated', 'Errors', 'Median time', 'Problems reported', 'Thumbs down']}>
        {feats.map((f) => { const stu = m.studyById(f.studyId); return <tr key={f.key}><td><Link href={ph(p.id, 'ai', { ...(q.study ? { study: q.study } : {}), view: 'traces', aif: f.feature })}><b>{f.feature}</b></Link></td>{st ? null : <td>{stu ? stu.name : ''}</td>}<td>{f.page}</td><td>{f.n}</td><td>{pc1(f.accept)}</td><td>{pc1(f.regen)}</td><td>{pc1(f.errorRate)}</td><td>{secs(f.p50)}</td><td>{pc1(f.flagged)}</td><td>{pc1(f.downRate)}{f.ratedN ? <> <span className="muted">(n={f.ratedN})</span></> : null}</td></tr>; })}
      </DataTable>
      <h2 style={{ marginTop: 26 }}>Task outcomes by AI use</h2>
      <DataTable head={['Group', 'Sessions', 'Task success', 'Study completion', 'Avg duration', 'With friction']}>
        {(['used', 'tried', 'none'] as const).map((k) => { const l = ai.sessions.filter((s) => AI.sessionGroup(s) === k), mm = E.metrics(l); return <tr key={k}><td><b>{names[k]}</b></td><td>{l.length} {l.length && l.length < 5 ? <Chip cls="warn">directional</Chip> : null}</td><td>{l.length ? fmtMetric('success', mm.success) : '—'}</td><td>{l.length ? fmtMetric('completion', mm.completion) : '—'}</td><td>{l.length ? fmtMetric('avgDur', mm.avgDur) : '—'}</td><td>{l.length ? fmtMetric('friction', mm.friction) : '—'}</td></tr>; })}
      </DataTable>
      <Notice warn>This shows association, not cause: participants who use AI may differ in experience or task. Group sizes are small, so treat differences as directional. <LinkButton href={ph(p.id, 'cohorts', { view: 'compare', study: q.study, a: 'b:aiused', b: 'b:ainone' })}>Compare in Cohorts →</LinkButton> <LinkButton href={ph(p.id, 'patterns', q.study ? { study: q.study } : {})}>AI patterns are listed in Detected patterns →</LinkButton></Notice>
    </>
  );
}

function Traces({ ai }: { ai: Ai }) {
  const m = useM(), { project: p, study: st, ph, q } = useRoute();
  if (!p) return null;
  const fname = q.aif || 'All', outc = q.aio || 'All', flg = q.aifl || 'any', slow = q.ais || 'any', limit = clamp(q.ail, 20, 400, 40);
  const feats = ai.ints.map((i) => i.feature).filter((v, i, arr) => arr.indexOf(v) === i).sort();
  const list = ai.ints.filter((i) => (fname === 'All' || i.feature === fname) && (outc === 'All' || i.outcome === outc) && (flg === 'any' || (flg === 'flagged' ? i.flags.length > 0 : i.rating === 'down')) && (slow === 'any' || (i.outcome !== 'error' && i.latencyMs >= AI.SLOW_MS)))
    .sort((x, y) => x.sessionId.localeCompare(y.sessionId, undefined, { numeric: true }) || x.sec - y.sec);
  return (
    <>
      <div className="toolbar" style={{ margin: '6px 0 12px' }}>
        <div><QSelect id="af" name="aif" label="Feature" value={fname} options={[['All', 'All features'], ...feats.map((f): [string, string] => [f, f])]} />{' '}<QSelect id="ao" name="aio" label="Outcome" value={outc} options={[['All', 'All outcomes'], ...AI_ORDER.map((k): [string, string] => [k, AI_LABEL[k]])]} />{' '}
          <QSelect id="al" name="aifl" label="Feedback" value={flg} options={[['any', 'Any feedback'], ['flagged', 'Problem reported'], ['down', 'Thumbs down']]} />{' '}<QSelect id="as" name="ais" label="Speed" value={slow} options={[['any', 'Any speed'], ['slow', 'Slow (6s or more)']]} /></div>
        <span className="muted">{list.length} of {ai.ints.length} interactions</span>
      </div>
      {list.length ? (
        <>
          <DataTable head={['Trace', 'Session', ...(st ? [] : ['Study']), 'Feature', 'Outcome', 'Time', 'Tokens in / out', 'Feedback']}>
            {list.slice(0, limit).map((i) => { const stu = m.studyById(i.studyId); return (
              <tr key={i.id}><td><Link href={ph(p.id, 'ai/' + i.id)}>{i.id.toUpperCase()}</Link></td><td><Link href={ph(p.id, 'sessions/' + i.sessionId, { tab: 'replay', t: i.sec })}>{i.sessionId.toUpperCase()} · {fmt(i.sec)}</Link></td>{st ? null : <td>{stu ? stu.name : ''}</td>}<td>{i.feature}</td><td><OutcomeChip o={i.outcome} /></td><td>{i.outcome === 'error' ? i.error : secs(i.latencyMs)}</td><td>{i.tIn} / {i.tOut}</td>
                <td>{i.flags.map((f) => <span key={f}><Chip cls="warn">{f}</Chip> </span>)}{i.rating ? <Chip>{i.rating === 'up' ? 'Thumbs up' : 'Thumbs down'}</Chip> : null}</td></tr>); })}
          </DataTable>
          {list.length > limit ? <div className="actions"><Link className="btnlink sec" href={ph(p.id, 'ai', { ...q, view: 'traces', ail: limit + 40 })}>Show 40 more →</Link></div> : null}
        </>
      ) : <EmptyBox title="No interactions match">Change the filters to see more.</EmptyBox>}
    </>
  );
}

function Quality({ ai }: { ai: Ai }) {
  const { project: p, ph, q } = useRoute();
  if (!p) return null;
  const tr = AI.trust(ai.ints), sm = ai.sm, flags = AI.flagCounts(ai.ints), total = sm.outputs;
  const cell = (n: number, title: string, text: string, cls: string) => <div className={'trustcell ' + cls}><b>{n}</b><span>{title}</span><small>{text}</small></div>;
  const usedFlagged = ai.ints.filter((i) => AI.isUsed(i) && i.flags.length), risky = usedFlagged.filter(isRiskUsed), up = ai.ints.filter((i) => i.rating === 'up').length;
  return (
    <>
      <h2>Did use match quality?</h2>
      <p className="muted">Compares what participants did with whether a problem was reported for the output ({total} outputs; {tr.ignored} ignored outputs are excluded).</p>
      <div className="trustgrid"><div className="trusthead" /><div className="trusthead">Used the output</div><div className="trusthead">Rejected or regenerated</div>
        <div className="trusthead side">No problem reported</div>{cell(tr.usedClean, 'Appropriate use', 'Used, and nothing reported', 'good')}{cell(tr.rejectedClean, 'Possible trust gap', 'Rejected with no reported problem – or an unreported one', 'gap')}
        <div className="trusthead side">Problem reported</div>{cell(tr.usedFlagged, 'Over-reliance risk', 'Used despite a reported problem', 'risk')}{cell(tr.rejectedFlagged, 'Appropriate scepticism', 'Rejected a flagged output', 'good')}</div>
      {usedFlagged.length ? <Notice warn><b>{usedFlagged.length} output{usedFlagged.length > 1 ? 's' : ''} with a reported problem {usedFlagged.length > 1 ? 'were' : 'was'} used by participants{risky.length ? `, ${risky.length} of them reported as inaccurate or unsafe` : ''}.</b> {usedFlagged.map((i, k) => <span key={i.id}>{k ? ' · ' : ''}<Link href={ph(p.id, 'ai/' + i.id)}>{i.id.toUpperCase()}</Link> ({i.experience}, {i.flags.join(', ')})</span>)}. Consider verification cues or review steps for these features.</Notice> : null}
      {tr.rejectedClean && tr.rejectedClean > tr.usedClean * 0.5 ? <Notice warn><b>Many outputs with no reported problem were still rejected.</b> That can mean low trust, or problems participants did not report.</Notice> : null}
      <div className="two" style={{ marginTop: 22 }}>
        <Panel><h2>Reported problems</h2>{flags.length ? <>{flags.map((f) => <div className="barline" key={f.flag}><label style={{ width: 110 }}>{f.flag}</label><div className="track"><div className="fill" style={{ width: (f.n / total) * 100 + '%' }} /></div><b>{f.n}</b></div>)}<p className="muted" style={{ fontSize: 12 }}>{pc1(sm.flagged)} of outputs had at least one reported problem. Types: inaccurate, irrelevant, tone, unsafe.</p></> : <p className="muted">No problems were reported in this scope.</p>}</Panel>
        <Panel><h2>Ratings</h2><div className="barline"><label style={{ width: 110 }}>Thumbs up</label><div className="track"><div className="fill" style={{ width: (up / Math.max(1, sm.ratedN)) * 100 + '%' }} /></div><b>{sm.ratedN - sm.down}</b></div><div className="barline"><label style={{ width: 110 }}>Thumbs down</label><div className="track"><div className="fill alt" style={{ width: (sm.down / Math.max(1, sm.ratedN)) * 100 + '%' }} /></div><b>{sm.down}</b></div>
          <p className="muted" style={{ fontSize: 12 }}>{sm.ratedN} of {sm.outputs} outputs were rated ({pc1(sm.ratedN / sm.outputs)}). Ratings are optional, so they under-represent silent users.</p></Panel>
      </div>
      {(['device', 'experience'] as const).map((dim) => (
        <div key={dim}><h2 style={{ marginTop: 24 }}>Acceptance by {dim}</h2>
          <DataTable head={[dim === 'device' ? 'Device' : 'Experience', 'Interactions', 'Acceptance', 'Regenerated', 'Problems reported']}>{AI.bySegment(ai.ints, dim).map((r) => <tr key={r.value}><td><b>{r.value}</b></td><td>{r.n}{r.n < 8 ? <> <Chip cls="warn">directional</Chip></> : null}</td><td>{pc1(r.accept)}</td><td>{pc1(r.regen)}</td><td>{pc1(r.flagged)}</td></tr>)}</DataTable></div>
      ))}
      <Notice>Reliance categories depend on reported problems, which come from participants and reviewers. They are not an accuracy score for the AI, and small groups can mislead.</Notice>
      <span hidden>{q.study}</span>
    </>
  );
}

function Perf({ ai }: { ai: Ai }) {
  const a = useActions(), m = useM();
  const sm = ai.sm, b = AI.latencyBuckets(ai.ints), models = AI.byModel(ai.ints, m.data.aiPrices), errs = AI.errorsByType(ai.ints), prices = m.data.aiPrices;
  return (
    <>
      <div className="metrics"><Metric label="Median response" value={secs(sm.p50)} /><Metric label="p95 response" value={secs(sm.p95)} /><Metric label="Error rate" value={pc1(sm.errorRate)} sub={`${sm.counts.error} of ${sm.n} calls`} /><Metric label="Tokens in / out" value={`${sm.tokensIn.toLocaleString()} / ${sm.tokensOut.toLocaleString()}`} /></div>
      <div className="two" style={{ marginTop: 22 }}>
        <Panel><h2>Response time and acceptance</h2>{b.map((x) => <div className="barline" key={x.label}><label style={{ width: 92 }}>{x.label}</label><div className="track"><div className="fill" style={{ width: (x.share || 0) * 100 + '%' }} /></div><b>{x.n}</b><span className="muted" style={{ width: 96 }}>{x.n ? pc1(x.accept) + ' used' : '—'}</span></div>)}<p className="muted" style={{ fontSize: 12 }}>Bar = share of outputs in each time band. Acceptance in a band with only a few outputs is noisy.</p></Panel>
        <Panel><h2>Errors</h2>{errs.length ? errs.map((e) => <div className="row" key={e.type}><div><b>{e.type}</b></div><b>{e.n}</b></div>) : <p className="muted">No errors in this scope.</p>}</Panel>
      </div>
      <h2 style={{ marginTop: 24 }}>Model variants</h2>
      <DataTable head={['Variant', 'Interactions', 'Acceptance', 'Median time', 'p95', 'Problems reported', 'Est. cost', 'Cost per accepted output']}>{models.map((x) => <tr key={x.model}><td><b>{x.model}</b></td><td>{x.n}</td><td>{pc1(x.accept)}</td><td>{secs(x.p50)}</td><td>{secs(x.p95)}</td><td>{pc1(x.flagged)}</td><td>{money(x.cost)}</td><td>{money(x.costPerAccepted)}</td></tr>)}</DataTable>
      {models.length > 1 ? <Notice warn>Variants were assigned at random per session in this synthetic data. In a real study, compare variants only when assignment was randomised, and treat differences as directional with samples this small.</Notice> : null}
      <Panel style={{ marginTop: 22 }}>
        <h2>Cost estimate</h2>
        <form data-form="aiprices" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); a.savePrices(fd.get('pin'), fd.get('pout')); }} key={prices.in + '|' + prices.out}>
          <p className="muted">Prices below are <b>placeholders</b> in USD per 1 million tokens. Enter your model’s real prices to get meaningful figures.</p>
          <div className="priceform"><div className="field"><label htmlFor="f-pin">Input price</label><input id="f-pin" name="pin" type="number" min={0} max={1000} step={0.01} defaultValue={prices.in} required /></div><div className="field"><label htmlFor="f-pout">Output price</label><input id="f-pout" name="pout" type="number" min={0} max={1000} step={0.01} defaultValue={prices.out} required /></div><button className="primary" type="submit">Update estimate</button></div>
        </form>
        <div className="summary"><div><small>Total in scope</small><b>{money(sm.cost)}</b></div><div><small>Per session that used AI</small><b>{money(sm.costPerSession)}</b></div><div><small>Per accepted output</small><b>{money(sm.costPerAccepted)}</b></div><div><small>Per 100 interactions</small><b>{money(sm.n ? (sm.cost / sm.n) * 100 : null)}</b></div></div>
        <p className="muted" style={{ fontSize: 12 }}>Study-session cost only. It does not include production traffic, infrastructure or retries beyond the recorded calls.</p>
      </Panel>
    </>
  );
}

function SetupTab({ sc }: { sc: ReturnType<ReturnType<typeof useM>['scope']> }) {
  const { project: p, ph } = useRoute();
  if (!p) return null;
  const code = "usable.ai.trace({\n  feature: 'AI draft assistant',   // must match a declared feature\n  model: 'assistant-large',         // optional label for variant comparison\n  latencyMs: 3120,\n  tokens: { in: 640, out: 310 },\n  outcome: 'accepted',              // accepted | edited | rejected | regenerated | ignored | error\n  flags: [],                        // participant- or reviewer-reported problems\n  prompt: redact(promptText),       // optional – OFF by default\n  response: redact(responseText)    // optional – OFF by default\n});";
  const fields: [string, string, string][] = [['feature, page', 'Which AI feature, and where it appeared', 'Declared per study, never inferred'], ['outcome', 'Used, edited, dismissed, regenerated, ignored or failed', 'Reported by the product or captured by the SDK'], ['latencyMs, error', 'Response time and failure type', 'No content'], ['tokens in / out, model', 'Cost and variant comparison', 'No content'], ['flags, rating', 'Reported problems and thumbs up/down', 'Participant or reviewer input'], ['prompt, response', 'Trace detail for qualitative review', 'Off by default; redacted; needs explicit consent']];
  return (
    <>
      <div className="notice warning"><b>Planned interface, not built yet.</b> The Usable SDK does not exist in this prototype. This tab describes what AI observability would capture and the safeguards it needs. All data you see elsewhere is synthetic.</div>
      <h2>AI features under test</h2>
      <DataTable head={['Study', 'Declared AI features']}>{sc.all.map((s) => <tr key={s.id}><td><Link href={ph(p.id, 'plan', { study: s.id })}>{s.name}</Link></td><td>{hasTele(s) && s.aiFeatures.length ? s.aiFeatures.map((f) => <span key={f.id}><Chip>{f.name} · {f.page || 'any page'} · {f.kind}</Chip> </span>) : <span className="muted">None declared</span>}</td></tr>)}</DataTable>
      <p className="muted">Declare features in a study’s plan (one per line: name | page | type).</p>
      <h2 style={{ marginTop: 26 }}>What would be captured</h2>
      <DataTable head={['Field', 'Why', 'Privacy default']}>{fields.map((f) => <tr key={f[0]}><td><code>{f[0]}</code></td><td>{f[1]}</td><td>{f[2]}</td></tr>)}</DataTable>
      <h2 style={{ marginTop: 26 }}>Illustrative call</h2><pre className="code"><code>{code}</code></pre>
      <p className="muted" style={{ fontSize: 12 }}>The product under test must emit these events; the SDK cannot reliably infer AI behaviour from the page. Figma prototypes cannot run the SDK, so AI behaviour in prototypes would need separate capture.</p>
      <h2 style={{ marginTop: 26 }}>Safeguards required before real use</h2>
      <ul className="rules"><li>Consent must explicitly cover capturing AI interactions, and prompt/response text only if enabled.</li><li>Redact personal and confidential data in the browser, before anything is sent.</li><li>Restrict who can read traces; set retention and deletion for content fields.</li><li>Sample or truncate content rather than storing everything.</li><li>Label vendor pricing as configured by you, and re-check it when models change.</li></ul>
    </>
  );
}

/* ---------------------------------------------------------------- one AI trace */
export function AiTracePage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, params } = useRoute();
  const t = AI.findTrace(m.data.sessions, params.traceId || ''), stu = t ? m.studyById(t.studyId) : null;
  if (!p || !t || !stu || stu.projectId !== p.id || (st && st.id !== stu.id)) return <NotFound text="Trace not found in this project" href={p ? ph(p.id, 'ai', { view: 'traces' }) : '/'} label="Back to traces" />;
  const same = AI.flatten(m.data.sessions.filter((s) => s.id === t.sessionId)), idx = same.findIndex((i) => i.id === t.id), next = t.outcome === 'regenerated' ? same.slice(idx + 1).find((i) => i.feature === t.feature) : null;
  return (
    <Frame>
      <PageHead eyebrow="AI TRACE" title={'Trace ' + t.id.toUpperCase()} desc={`${stu.name} · ${t.feature} · ${t.page}`} />
      <Synth text="This trace is synthetic. The prompt and response are invented templates, not real model output or participant data." />
      <div className="metrics"><Metric label="Outcome" value={AI_LABEL[t.outcome]} /><Metric label="Response time" value={t.outcome === 'error' ? t.error : secs(t.latencyMs)} sub={t.outcome === 'error' ? 'Error type' : t.latencyMs >= AI.SLOW_MS ? 'Slow (6s or more)' : ''} /><Metric label="Tokens in / out" value={`${t.tIn} / ${t.tOut}`} /><Metric label="Est. cost" value={money(AI.cost(t, m.data.aiPrices))} sub="Placeholder prices" /><Metric label="Model variant" value={t.model} /></div>
      <div className="two" style={{ marginTop: 20 }}>
        <Panel><h2>Prompt</h2><pre className="trace">{t.prompt}</pre></Panel>
        <Panel><h2>Response</h2>{t.response ? <pre className={'trace' + (t.flags.length ? ' flagged' : '')}>{t.response}</pre> : <p className="muted">No output: the call failed ({t.error}).</p>}</Panel>
      </div>
      <Panel style={{ marginTop: 18 }}>
        <h2>What the participant did</h2>
        <p><OutcomeChip o={t.outcome} /> {AI_DESC[t.outcome]}{t.editRatio != null ? ` About ${Math.round(t.editRatio * 100)}% of the text was changed.` : ''}</p>
        <p>{t.flags.length ? t.flags.map((f) => <span key={f}><Chip cls="warn">Reported: {f}</Chip> </span>) : <Chip>No problem reported</Chip>} {t.rating ? <Chip>{t.rating === 'up' ? 'Thumbs up' : 'Thumbs down'}</Chip> : <Chip>No rating</Chip>}</p>
        {isRiskUsed(t) ? <Notice warn><b>Used despite a reported problem.</b> The participant accepted output that was reported as {t.flags.join(', ')}. This is the pattern to look for when judging whether people over-trust the AI.</Notice> : null}
        {next ? <p>They asked again: <Link href={ph(p.id, 'ai/' + next.id)}>next attempt, trace {next.id.toUpperCase()} →</Link></p> : null}
      </Panel>
      {same.length > 1 ? <Panel style={{ marginTop: 18 }}><h2>Other AI interactions in this session</h2>{same.filter((i) => i.id !== t.id).map((i) => <div className="row" key={i.id}><div><b><Link href={ph(p.id, 'ai/' + i.id)}>{i.id.toUpperCase()}</Link></b> · {i.feature}<small>{fmt(i.sec)} · {AI_LABEL[i.outcome]}</small></div></div>)}</Panel> : null}
      <div className="actions"><Link className="btnlink sec" href={ph(p.id, 'ai', { view: 'traces' })}>← All traces</Link><Link className="btnlink sec" href={ph(p.id, 'sessions/' + t.sessionId, { tab: 'replay', t: t.sec })}>Replay session at {fmt(t.sec)} →</Link>
        <Btn onClick={() => a.issueDialog({ pid: p.id, studyId: t.studyId, sessionId: t.sessionId, sec: t.sec, prefill: { title: 'AI ' + t.feature + ': ' + (AI_LABEL[t.outcome] || t.outcome).toLowerCase(), detail: `AI trace ${t.id.toUpperCase()} (synthetic): ${t.feature} on ${t.page} – ${AI_DESC[t.outcome]}${t.flags.length ? ' Reported: ' + t.flags.join(', ') + '.' : ''}`, theme: 'AI quality', studyId: t.studyId, sessionId: t.sessionId, sec: t.sec } })} act="finding-from-trace" actId={t.id}>Create issue from trace</Btn></div>
      <p className="muted" style={{ fontSize: 12 }}>In production, prompt and response text would be off by default. If enabled, it must be redacted before leaving the participant’s browser and covered by their consent.</p>
    </Frame>
  );
}
