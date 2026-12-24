'use client';
import Link from '@/components/link';
import { useState, type FormEvent } from 'react';
import { Btn, Chip, DataTable, EmptyBox, Field, LinkButton, Notice, PageHead, Panel, SelectField } from '@/components/ui';
import { aiFeaturesText, guideQs, guideText, hasTele, isInterview, latestRound, methodLabel } from '@/lib/model';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NotFound, useM } from './common';
import { SPage } from './frame';
import { ScriptStatusLine } from './install';

/* ---------------------------------------------------------------- study overview */
export function StudyOverview() {
  const m = useM(), { project: p, study: st, ph } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const pr = m.progress(p, st, ph), qs2 = String(st.questions || '').split('\n').map((x) => x.trim()).filter(Boolean);
  return (
    <SPage>
      <PageHead eyebrow="STUDY" title={st.name} desc={st.objective || 'Add a research objective in the plan.'} />
      <section className="nextcard">
        <span className="eyebrow">YOUR NEXT STEP</span><h2>{pr.next.text}</h2><p className="muted">{pr.next.why}</p>
        <Link className="btnlink" href={pr.next.href}>{pr.next.label} →</Link>
      </section>
      <ol className="journey">
        {pr.steps.map((s, i) => (
          <li key={s.key} className={s.done ? 'done' : i === pr.current ? 'now' : ''}>
            <Link href={s.href}><span className="num">{s.done ? '✓' : i + 1}</span><b>{s.label}</b><small>{s.sub}</small></Link>
          </li>
        ))}
      </ol>
      <div className="two" style={{ marginTop: 22 }}>
        <Panel>
          <h2>Research questions</h2>
          {qs2.length ? <ul className="rules">{qs2.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="muted">None written yet. Add them in the plan so every observation can be tied back to what you set out to learn.</p>}
          <div className="linkrow"><LinkButton href={ph(p.id, 'plan', { study: st.id })}>Edit the plan →</LinkButton></div>
        </Panel>
        <Panel>
          <h2>At a glance</h2>
          <div className="summary">
            <div><small>Method</small><b>{methodLabel(st)}</b></div><div><small>Who</small><b>{st.audience || '—'}</b></div>
            <div><small>Target participants</small><b>{Number(st.targetN) || '—'}</b></div>
            <div><small>{isInterview(st) ? 'Interview length' : 'Latest round'}</small><b>{isInterview(st) ? (Number(st.duration) || 45) + ' min' : latestRound(st).name + ' · ' + latestRound(st).build}</b></div>
          </div>
        </Panel>
      </div>
    </SPage>
  );
}

/* ---------------------------------------------------------------- plan */
export function PlanPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, go } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const iv = isInterview(st), step = Math.min(3, Math.max(0, Number(q.step) || 0)), here = (n: number) => ph(p.id, 'plan', { study: st.id, step: n });
  const names = iv ? ['Setup', 'Interview guide', 'Consent & script', 'Review'] : ['Setup', 'Tasks', 'Participant messages', 'Review'];
  const onSetup = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); a.savePlanSetup(st, new FormData(e.currentTarget)); go(here(1)); };
  const onGuide = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); a.saveGuide(st, String(new FormData(e.currentTarget).get('guide') || '')); };
  const onMsgs = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); a.saveMessages(st, new FormData(e.currentTarget)); go(here(3)); };
  const gq = guideQs(st).length, pl = m.planStatus(st);
  let body;
  if (step === 0) {
    body = (
      <><h2>Study setup</h2>
        <form data-form="setup" onSubmit={onSetup} key={st.id + st.name}>
          <Field label="Study name" name="name" required minLength={2} maxLength={100} defaultValue={st.name} />
          <Field textarea label="Research objective" name="objective" maxLength={1000} defaultValue={st.objective} />
          <Field textarea label="Research questions (one per line)" name="questions" maxLength={1000} defaultValue={st.questions || ''} />
          <Field label="Who should take part" name="audience" defaultValue={st.audience} />
          <Field label="Target number of participants" name="targetN" type="number" min={1} max={500} defaultValue={st.targetN || ''} />
          <Field label={iv ? 'Interview length (minutes)' : 'Estimated duration (minutes)'} name="duration" type="number" min={1} max={240} defaultValue={st.duration} />
          {!iv ? <>
            <SelectField label="Testing environment" name="environment" options={[['Live web application', 'Live web application'], ['Figma prototype', 'Figma prototype']]} defaultValue={st.environment} />
            <Field label="Application or prototype URL" name="target" type="url" defaultValue={st.target} />
            {st.environment === 'Live web application' && st.target ? <ScriptStatusLine project={p} url={st.target} /> : null}
            <Field textarea label="AI features under test (optional)" name="aiFeatures" placeholder="Name | Page | Type, one per line" maxLength={600} defaultValue={aiFeaturesText(st)} />
            <p className="muted" style={{ marginTop: -8, fontSize: 12 }}>Example: AI draft assistant | Proposal builder | Generated content. Declared features appear in AI observability once sessions capture their interactions.</p>
            {st.environment === 'Figma prototype' ? <Notice warn>Figma prototypes cannot run the application SDK. Interaction capture for prototypes needs a separate mechanism, shown here as simulated data only.</Notice> : null}
          </> : null}
          <div className="actions"><button className="primary" type="submit">Save and continue →</button></div>
        </form></>
    );
  } else if (step === 1 && iv) {
    body = (
      <><h2>Interview guide</h2>
        <p className="muted">Start a line with <code>#</code> for a section heading; every other line is a question. You will tick questions off and attach notes to them during the interview.</p>
        <form data-form="guide" onSubmit={onGuide}>
          <div className="field"><label htmlFor="f-guide">Guide</label><textarea id="f-guide" name="guide" rows={14} maxLength={6000} style={{ minHeight: 280 }} defaultValue={guideText(st)} key={guideText(st)} /></div>
          <div className="actions"><button className="primary" type="submit">Save guide</button></div>
        </form>
        <p className="muted">{gq ? `${(st.guide || []).length} section${(st.guide || []).length === 1 ? '' : 's'}, ${gq} question${gq === 1 ? '' : 's'}.` : 'No questions yet.'}</p>
        <div className="actions"><Link className="btnlink sec" href={here(2)}>Continue →</Link></div></>
    );
  } else if (step === 1) {
    body = (
      <><h2>Research tasks</h2>
        {st.tasks.length ? st.tasks.map((t, i) => (
          <div className="row" key={t.id}><div><b>{i + 1}. {t.title}</b><small>{t.scenario}</small><small>Success: {t.success} · {Number(t.minutes)} min</small></div>
            <div><Btn kind="secondary" onClick={() => a.taskDialog(st, t.id)} act="edit-task" actId={t.id}>Edit</Btn> <Btn kind="link" onClick={() => a.removeTask(st, t.id)} act="remove-task" actId={t.id}>Remove</Btn></div></div>
        )) : <EmptyBox title="No tasks yet">Add the first realistic task participants will attempt.</EmptyBox>}
        <div className="actions"><Btn onClick={() => a.taskDialog(st)} act="add-task">+ Add task</Btn><Link className="btnlink sec" href={here(2)}>Continue →</Link></div></>
    );
  } else if (step === 2) {
    body = (
      <><h2>{iv ? 'Consent and opening script' : 'What participants see'}</h2>
        <form data-form="participants" onSubmit={onMsgs}>
          <Field textarea label={iv ? 'Opening script' : 'Welcome message'} name="welcome" defaultValue={st.welcome} />
          <Field textarea label="Consent explanation" name="consent" defaultValue={st.consent} />
          <Field textarea label="Thank-you message" name="thanks" defaultValue={st.thanks} />
          <Notice warn>{iv ? 'You read this aloud and confirm consent in the interview screen. Usable does not record audio or video.' : 'Copy only. Real consent capture and recording are not part of this static prototype.'}</Notice>
          <div className="actions"><button className="primary" type="submit">Save and continue →</button></div>
        </form></>
    );
  } else {
    const checks: [string, boolean][] = [['Research objective', !!(st.objective || '').trim()], [iv ? 'Interview guide with questions' : 'At least one task', iv ? gq > 0 : st.tasks.length > 0]];
    if (!iv) checks.push(['Valid target URL', !pl.missing.includes('Target URL')]);
    checks.push(['Consent text', !!(st.consent || '').trim()]);
    body = (
      <><h2>Is the plan ready?</h2>
        <ul className="check">{checks.map((c) => <li key={c[0]} className={c[1] ? 'ok' : ''}><span aria-hidden="true">{c[1] ? '✓' : '○'}</span> {c[0]}<span className="sr"> {c[1] ? '(done)' : '(missing)'}</span></li>)}</ul>
        {pl.ready ? <Notice><b>The plan is ready.</b> Next: {iv ? 'add participants and schedule interviews.' : 'run sessions with participants.'}</Notice> : <Notice warn><b>Still missing:</b> {pl.missing.join(', ')}.</Notice>}
        <div className="actions">{iv ? null : <Link className="btnlink sec" href={ph(p.id, 'plan/preview', { study: st.id })}>Preview the participant experience</Link>}<Link className="btnlink" href={ph(p.id, 'participants', { study: st.id })}>Next: participants →</Link></div></>
    );
  }
  return (
    <SPage>
      <PageHead eyebrow="STUDY / PLAN" title="Plan" desc="Decide what you want to learn, who to learn it from, and how." />
      <div className="builder">
        <div className="steps">{names.map((n, i) => <Link key={n} href={here(i)} className={i === step ? 'active' : ''} style={{ textDecoration: 'none', padding: 12, borderRadius: 8, fontWeight: 700, ...(i === step ? { background: '#e7f6e9', color: '#007e13' } : { color: '#627983' }) }}>{i + 1}. {n}</Link>)}</div>
        <div className="panel">{body}</div>
      </div>
    </SPage>
  );
}

/* ---------------------------------------------------------------- participant preview (unmoderated) */
export function PreviewPage() {
  const { project: p, study: st, ph } = useRoute();
  const [phase, setPhase] = useState<'welcome' | 'task' | 'done'>('welcome');
  const [i, setI] = useState(0), [consent, setConsent] = useState(false), [answers, setAnswers] = useState<boolean[]>([]);
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const back = <p><Link href={ph(p.id, 'plan', { study: st.id })}>← Back to the plan</Link></p>;
  if (isInterview(st)) return <SPage>{back}<EmptyBox title="No participant preview for interviews">Interviews are run by you in your meeting tool. Use the consent text and guide in the plan.</EmptyBox></SPage>;
  const done = (ok: boolean) => { const next = [...answers, ok]; setAnswers(next); if (i + 1 >= st.tasks.length) setPhase('done'); else setI(i + 1); };
  let body;
  if (phase === 'welcome') body = (
    <><p className="eyebrow">PARTICIPANT PREVIEW</p><h1>Welcome to this usability study</h1><p>{st.welcome}</p><p>{st.consent}</p>
      <label className="choice"><input type="checkbox" id="consent-box" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I agree to this simulated walkthrough.</label>
      <Notice warn>No consent record, screen capture or tracking occurs.</Notice>
      <div className="actions"><button className="primary" data-act="run-begin" disabled={!(consent && st.tasks.length)} onClick={() => setPhase('task')}>Begin →</button></div>
      {st.tasks.length ? null : <p className="muted">Add at least one task to run the preview.</p>}</>
  );
  else if (phase === 'task') { const t = st.tasks[i]; body = (
    <><p className="eyebrow">TASK {i + 1} OF {st.tasks.length}</p><div className="progress"><span style={{ width: (100 * i) / st.tasks.length + '%' }} /></div><h1>{t.title}</h1><p>{t.scenario}</p>
      <Notice>{st.environment} · {st.target || 'URL not set'}</Notice><p className="muted">The target is not opened or tracked. Choose a simulated outcome.</p>
      <div className="actions"><button className="secondary" data-act="run-fail" onClick={() => done(false)}>Could not complete</button><button className="primary" data-act="run-done" onClick={() => done(true)}>Completed task</button></div></>
  ); } else body = (
    <><p className="eyebrow">COMPLETE</p><h1>Thank you for participating.</h1><p>{st.thanks}</p><p>{answers.filter(Boolean).length} of {answers.length} tasks marked complete.</p>
      <Notice>Temporary walkthrough only. It is not added to this study’s sessions or analytics.</Notice>
      <div className="actions"><button className="secondary" data-act="run-restart" onClick={() => { setPhase('welcome'); setI(0); setConsent(false); setAnswers([]); }}>Restart</button></div></>
  );
  return <SPage>{back}<div className="participant" style={{ padding: '20px 0' }}><div className="panel">{body}</div></div></SPage>;
}
void Chip; void DataTable; void hasTele;
