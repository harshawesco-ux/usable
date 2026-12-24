'use client';
import { useState, type ReactNode } from 'react';
import { Field, Notice, Select, SelectField } from '@/components/ui';
import { useDialog } from '@/components/dialog';
import { useToast } from '@/components/toast';
import { E } from '@/lib/engines';
import { clamp, fmt, parseClock, slug, uid } from '@/lib/format';
import { CAUSES, ROLES, TAGS, elapsed, hasTele, hist, parseAiFeatures, parseGuide, roundsOf, setState, themeGroups, type Model } from '@/lib/model';
import { rm, up, type Change } from '@/lib/repository';
import { useModel, useStore } from '@/lib/store';
import { useRoute } from '@/lib/useRoute';
import { MAX_CHECKS } from '@/lib/install';
import type { Cause, Cohort, CohortFilters, Finding, InstallCheck, Insight, Interview, Observation, Participant, Project, Role, Study, Task } from '@/lib/types';

const v = (fd: FormData, k: string) => String(fd.get(k) == null ? '' : fd.get(k)).trim();

/* ------------------------------------------------------------------ forms shown inside the dialog */
export interface FindingCtx { pid: string; id?: string; studyId?: string; sessionId?: string; sec?: number | null; sourceKey?: string; observationIds?: string[]; insightId?: string; prefill?: Partial<Finding> }

function FindingForm({ m, ctx, f }: { m: Model; ctx: FindingCtx; f: Partial<Finding> }) {
  const [studyId, setStudyId] = useState(f.studyId || '');
  const studies = m.studiesOf(ctx.pid);
  const sessions = studyId ? m.sessionsFor([m.studyById(studyId)!].filter(Boolean), 'all') : [];
  const themes = themeGroups(m.data.findings.filter((x) => x.projectId === ctx.pid));
  return (
    <>
      {ctx.sourceKey ? <Notice>Pre-filled from a detected pattern. Review and edit it before saving.</Notice> : ctx.observationIds ? <Notice>Pre-filled from your observations. Review and edit it before saving.</Notice> : null}
      <Field label="What is the problem?" name="title" required minLength={2} maxLength={120} defaultValue={f.title || ''} />
      <Field textarea label="What did you observe?" name="detail" maxLength={1000} defaultValue={f.detail || ''} />
      <SelectField label="Severity" name="severity" options={[['Low', 'Low'], ['Medium', 'Medium'], ['High', 'High']]} defaultValue={f.severity || 'Medium'} />
      <SelectField label="Study" name="studyId" options={[['', 'Project-level (no study)'], ...studies.map((s): [string, string] => [s.id, s.name])]} value={studyId} onChange={setStudyId} />
      <SelectField label="Type of problem (optional)" name="cause" options={CAUSES as [string, string][]} defaultValue={f.cause || ''} />
      <details>
        <summary><b>More detail (optional)</b></summary>
        <div className="field"><label htmlFor="f-theme">Theme</label><input id="f-theme" name="theme" list="themes" defaultValue={f.theme || ''} maxLength={40} />
          <datalist id="themes">{themes.map((t) => <option key={t.theme} value={t.theme} />)}</datalist></div>
        <Field label="Impact (1–4)" name="impact" type="number" min={1} max={4} required defaultValue={f.impact ?? 2} />
        <Field label="Frequency (1–4)" name="frequency" type="number" min={1} max={4} required defaultValue={f.frequency ?? 2} />
        <Field label="Confidence (1–4)" name="confidence" type="number" min={1} max={4} required defaultValue={f.confidence ?? 2} />
        <div className="field"><label htmlFor="f-sessionId">Evidence session</label>
          <select className="filter" id="f-sessionId" name="sessionId" key={studyId} defaultValue={f.sessionId || ''}>
            <option value="">None</option>{sessions.map((s) => <option key={s.id} value={s.id}>Session {s.id.toUpperCase()}</option>)}
          </select></div>
        <Field label="Evidence time (seconds)" name="sec" type="number" min={0} defaultValue={f.sec == null ? '' : f.sec} />
      </details>
    </>
  );
}

function CohortForm({ m, pid, c }: { m: Model; pid: string; c: Partial<Cohort> }) {
  const f: CohortFilters = c.filters || {};
  const eng = m.engineFor(pid, 'all');
  const pages: Record<string, 1> = {}; eng.sessions.forEach((s) => s.path.forEach((pg) => { pages[pg] = 1; }));
  const names = Object.keys(pages).sort(), exits = names.filter((n) => n !== 'Exit' && n !== 'Complete');
  const pick = (id: string, name: string, opts: [string, string][], val?: string) => <Select id={id} name={name} options={[['', 'Any'], ...opts]} defaultValue={val || ''} />;
  return (
    <>
      <Field label="Cohort name" name="name" required minLength={2} maxLength={60} defaultValue={c.name || ''} />
      <Notice>Leave filters on “Any” to include every session. All filters you set must match.</Notice>
      <div className="field"><label>Device</label>{['Desktop', 'Tablet', 'Mobile'].map((d) => <label key={d} className="choice" style={{ margin: '4px 0' }}><input type="checkbox" name="devices" value={d} defaultChecked={(f.devices || []).includes(d)} /> {d}</label>)}</div>
      <div className="field"><label htmlFor="c-exp">Experience</label>{pick('c-exp', 'experience', [['First-time', 'First-time'], ['Experienced', 'Experienced']], f.experience)}</div>
      <div className="field"><label htmlFor="c-out">Outcome</label>{pick('c-out', 'outcome', [['completed', 'Completed the study'], ['abandoned', 'Did not complete']], f.outcome)}</div>
      <div className="field"><label htmlFor="c-fr">Friction</label>{pick('c-fr', 'friction', [['with', 'Hit friction signals'], ['without', 'No friction signals']], f.friction)}</div>
      <div className="field"><label htmlFor="c-sp">Speed (vs study median)</label>{pick('c-sp', 'speed', [['fast', 'At or under median'], ['slow', 'Over median']], f.speed)}</div>
      <div className="field"><label htmlFor="c-ea">Mean ease rating</label>{pick('c-ea', 'ease', [['low', '4 or lower'], ['high', 'Above 4']], f.ease)}</div>
      <Field label="Minimum duration (seconds)" name="minDur" type="number" min={0} defaultValue={f.minDur == null ? '' : f.minDur} />
      <Field label="Maximum duration (seconds)" name="maxDur" type="number" min={0} defaultValue={f.maxDur == null ? '' : f.maxDur} />
      <div className="field"><label htmlFor="c-re">Reached page</label>{pick('c-re', 'reached', names.map((n): [string, string] => [n, n]), f.reached)}</div>
      <div className="field"><label htmlFor="c-ex">Left the study at page</label>{pick('c-ex', 'exitedAt', exits.map((n): [string, string] => [n, n]), f.exitedAt)}</div>
      {m.projectHasAI(pid) ? <div className="field"><label htmlFor="c-ai">AI feature use</label>{pick('c-ai', 'ai', [['used', 'Used an AI feature'], ['none', 'Reached an AI feature, did not use it'], ['rejected', 'Rejected or regenerated AI output'], ['flagged', 'Received output with a reported problem'], ['error', 'Hit an AI error']], f.ai)}</div> : null}
      <div className="field"><label htmlFor="c-is">Affected by detected pattern</label>{pick('c-is', 'issue', eng.issues.map((i): [string, string] => [i.key, `${i.title} (${(m.studyById(i.studyId) || { name: '' }).name})`]), f.issue)}</div>
    </>
  );
}

/* ------------------------------------------------------------------ the actions */
export function useActions() {
  const { commit } = useStore();
  const m = useModel()!;
  const dialog = useDialog();
  const toast = useToast();
  const { ph, go, pathname, params, study: routeStudy } = useRoute();
  const data = m.data;
  const save = (...changes: Change[]) => commit(changes);
  const settings = (): Change => ({ op: 'settings', settings: { dismissed: data.dismissed, aiPrices: data.aiPrices } });

  const copyText = async (text: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy'); t.remove(); if (!ok) throw new Error('copy failed');
  };
  const download = (filename: string, text: string, type = 'text/markdown;charset=utf-8') => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type }));
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ---- projects, studies ---- */
  const newProject = () => dialog.open({
    title: 'New project',
    content: <><Field label="Project name" name="name" required minLength={2} maxLength={100} /><Field textarea label="Description" name="description" maxLength={500} /></>,
    onSubmit: (fd) => { const p: Project = { id: uid(), name: v(fd, 'name'), description: v(fd, 'description') }; data.projects.push(p); save(up('projects', p)); go('/p/' + p.id); },
  });
  const newStudy = (pid: string) => dialog.open({
    title: 'New study in ' + (m.projectById(pid) || { name: '' }).name,
    content: <>
      <Field label="Study name" name="name" required minLength={2} maxLength={100} />
      <SelectField label="How will you gather evidence?" name="method" defaultValue="interview" options={[['interview', 'Moderated interviews (you talk to participants)'], ['unmoderated', 'Unmoderated usability test (live app or Figma prototype)']]} />
      <SelectField label="Testing environment (unmoderated only)" name="environment" options={[['Live web application', 'Live web application'], ['Figma prototype', 'Figma prototype']]} defaultValue="Live web application" />
    </>,
    onSubmit: (fd) => {
      const iv = v(fd, 'method') === 'interview';
      const st: Study = { id: uid(), projectId: pid, method: iv ? 'interview' : 'unmoderated', name: v(fd, 'name'), environment: iv ? 'Interviews' : v(fd, 'environment'), target: '', targetN: iv ? 6 : 10, objective: '', questions: '', audience: '', duration: iv ? 45 : 20,
        welcome: '', consent: '', thanks: '', status: 'Planning', rounds: [{ id: 'r1', name: 'Round 1', build: iv ? '—' : 'v1.0' }], funnel: [], aiFeatures: [], tasks: [], guide: [] };
      data.studies.push(st); save(up('studies', st)); go(ph(pid, 'plan', { study: st.id }));
    },
  });

  /* ---- plan ---- */
  const savePlanSetup = (st: Study, fd: FormData) => {
    st.name = v(fd, 'name'); st.objective = v(fd, 'objective'); st.questions = v(fd, 'questions'); st.audience = v(fd, 'audience'); st.targetN = clamp(v(fd, 'targetN'), 1, 500, st.targetN || 6); st.duration = clamp(v(fd, 'duration'), 1, 240, 20);
    if (hasTele(st)) { st.environment = v(fd, 'environment'); st.target = v(fd, 'target'); st.aiFeatures = parseAiFeatures(v(fd, 'aiFeatures'), st.aiFeatures); }
    save(up('studies', st));
  };
  const saveGuide = (st: Study, text: string) => { st.guide = parseGuide(text, st.guide); save(up('studies', st)); };
  const saveMessages = (st: Study, fd: FormData) => { st.welcome = v(fd, 'welcome'); st.consent = v(fd, 'consent'); st.thanks = v(fd, 'thanks'); save(up('studies', st)); };
  const taskDialog = (st: Study, id?: string) => {
    const t = st.tasks.find((x) => x.id === id) || ({} as Partial<Task>);
    dialog.open({
      title: id ? 'Edit task' : 'Add task',
      content: <><Field label="Task title" name="title" required minLength={2} maxLength={100} defaultValue={t.title || ''} /><Field textarea label="Scenario" name="scenario" required maxLength={1000} defaultValue={t.scenario || ''} />
        <Field textarea label="Success criteria" name="success" required maxLength={1000} defaultValue={t.success || ''} /><Field label="Expected minutes" name="minutes" type="number" min={1} max={120} defaultValue={t.minutes || 5} /></>,
      onSubmit: (fd) => {
        const task: Task = { id: id || uid(), title: v(fd, 'title'), scenario: v(fd, 'scenario'), success: v(fd, 'success'), minutes: clamp(v(fd, 'minutes'), 1, 120, 5) };
        const i = st.tasks.findIndex((x) => x.id === id); if (i > -1) st.tasks[i] = task; else st.tasks.push(task); save(up('studies', st));
      },
    });
  };
  const removeTask = (st: Study, id: string) => { if (window.confirm('Remove this task?')) { st.tasks = st.tasks.filter((t) => t.id !== id); save(up('studies', st)); } };
  const roundDialog = (st: Study) => dialog.open({
    title: 'Plan a retest round',
    content: <><Field label="Name (optional)" name="name" maxLength={40} placeholder={'Round ' + (roundsOf(st).length + 1)} /><Field label="Build to test" name="build" required maxLength={30} placeholder="e.g. v1.2" /><Notice>A new round starts empty. Sessions appear when participants test this build.</Notice></>,
    onSubmit: (fd) => { const rr = (st.rounds = roundsOf(st).slice()); rr.push({ id: 'r' + (rr.length + 1), name: v(fd, 'name') || 'Round ' + (rr.length + 1), build: v(fd, 'build') }); save(up('studies', st)); },
  });

  /* ---- issues ---- */
  const issueDialog = (ctx: FindingCtx) => {
    const old = ctx.id ? m.findingById(ctx.id) : null;
    const f: Partial<Finding> = old || { title: '', detail: '', theme: '', severity: 'Medium', impact: 2, frequency: 2, confidence: 2, studyId: ctx.studyId || (routeStudy ? routeStudy.id : '') || '', sessionId: ctx.sessionId || '', sec: ctx.sec == null ? null : ctx.sec, cause: '' as Cause, ...ctx.prefill };
    dialog.open({
      title: old ? 'Edit issue' : 'Record an issue',
      content: <FindingForm m={m} ctx={ctx} f={f} />,
      onSubmit: (fd) => {
        const obj = { projectId: ctx.pid, studyId: v(fd, 'studyId') || null, sessionId: v(fd, 'sessionId') || null, sec: v(fd, 'sessionId') && v(fd, 'sec') !== '' ? clamp(v(fd, 'sec'), 0, 100000, 0) : null, theme: v(fd, 'theme'), severity: v(fd, 'severity') as Finding['severity'], cause: v(fd, 'cause') as Cause,
          impact: clamp(v(fd, 'impact'), 1, 4, 2), frequency: clamp(v(fd, 'frequency'), 1, 4, 2), confidence: clamp(v(fd, 'confidence'), 1, 4, 2), title: v(fd, 'title'), detail: v(fd, 'detail') };
        if (old) { Object.assign(old, obj); hist(old, 'Details edited'); save(up('findings', old)); return; }
        const nf = m.newCase({ ...obj, ...(ctx.sourceKey ? { sourceKey: ctx.sourceKey } : {}), ...(ctx.observationIds ? { observationIds: ctx.observationIds.slice() } : {}), ...(ctx.insightId ? { insightId: ctx.insightId } : {}) },
          (ctx.prefill && ctx.prefill.baselineRound) || (obj.studyId ? m.viewedRound(m.studyById(obj.studyId)!, 'latest') : undefined));
        data.findings.push(nf); save(up('findings', nf)); go(ph(ctx.pid, 'issues/' + nf.id, { tab: 'assign' }));
      },
    });
  };
  const acceptPattern = (pid: string, key: string, round: string) => {
    const iss = m.engineFor(pid, 'all').byKey[key] || m.engineFor(pid, round).byKey[key];
    if (!iss) return;
    const st = m.studyById(iss.studyId);
    issueDialog({ pid, sourceKey: iss.key, studyId: iss.studyId, prefill: { title: iss.title, detail: iss.detail, theme: iss.theme, severity: iss.severity, impact: iss.impact, frequency: iss.frequency, confidence: iss.confidence, studyId: iss.studyId, sessionId: iss.evidence[0] ? iss.evidence[0].sessionId : '', sec: iss.evidence[0] ? iss.evidence[0].sec : null, baselineRound: st ? m.viewedRound(st, round) : 'r1' } });
  };
  const setDismissed = (key: string, on: boolean) => { if (on) data.dismissed[key] = true; else delete data.dismissed[key]; save(settings()); };
  const assign = (f: Finding, fd: FormData) => {
    const prev = f.assigneeId, nu = v(fd, 'assigneeId') || null;
    f.cause = v(fd, 'cause') as Cause; f.due = v(fd, 'due'); f.assignNote = v(fd, 'note'); f.expected = v(fd, 'expected'); f.change = v(fd, 'change'); if (f.change) f.recommendation = f.change; f.target = clamp(v(fd, 'target'), 0, 100, 5); f.assigneeId = nu;
    if (nu && nu !== prev) { f.assignedAt = new Date().toISOString(); if (f.state === 'open') setState(f, 'assigned', 'Assigned to ' + m.ownerName(f)); else hist(f, 'Reassigned to ' + m.ownerName(f)); }
    else if (!nu && prev) { if (f.state === 'assigned') setState(f, 'open', 'Unassigned'); else hist(f, 'Unassigned'); }
    else hist(f, 'Brief updated');
    save(up('findings', f));
  };
  const recordFix = (f: Finding, fd: FormData) => {
    const build = v(fd, 'build'), cst = m.studyById(f.studyId); let rid: string | null = null; const changes: Change[] = [];
    if (cst && hasTele(cst)) {
      const rs = (cst.rounds = roundsOf(cst).slice()), bi = rs.findIndex((r) => r.id === (f.baselineRound || 'r1')), ex = rs.findIndex((r, i) => i > bi && String(r.build).toLowerCase() === build.toLowerCase());
      if (ex > -1) rid = rs[ex].id; else { rid = 'r' + (rs.length + 1); rs.push({ id: rid, name: 'Round ' + (rs.length + 1), build }); changes.push(up('studies', cst)); }
    }
    f.fixedIn = { build, roundId: rid, note: v(fd, 'note'), at: new Date().toISOString() };
    setState(f, 'fixed', 'Fix reported in build ' + build + (m.ownerName(f) ? ' by ' + m.ownerName(f) : ''));
    save(up('findings', f), ...changes); go(ph(f.projectId, 'issues/' + f.id, { tab: 'resolution' }));
  };
  const wontFix = (f: Finding, reason: string) => { f.resolution = reason; setState(f, 'wontfix', 'Won’t fix: ' + reason); save(up('findings', f)); };
  const verify = (f: Finding) => {
    const ms = m.measure(f), good = ms.mode === 'auto' && ms.v && (ms.v.verdict === 'met' || ms.v.verdict === 'improved');
    const label = ms.mode === 'auto' && ms.v ? ({ met: 'Meets target', improved: 'Improved', nochange: 'No clear change', worse: 'Worse', insufficient: 'Not enough sessions', nobaseline: 'No baseline occurrences' } as Record<string, string>)[ms.v.verdict] : ms.waiting ? 'no test round yet' : 'no automatic evidence';
    if (!good && !window.confirm(ms.mode === 'manual' ? 'There is no automatic evidence for this fix. Have you checked it by hand?' : `The evidence does not support closing this yet (${label}). Verify anyway?`)) return;
    f.resolution = good && ms.v ? `Verified: ${label.toLowerCase()} (${(ms.v.strength || '').toLowerCase()}).` : ms.mode === 'manual' ? 'Verified by hand.' : `Verified without supporting evidence (${label}).`;
    setState(f, 'verified', f.resolution); save(up('findings', f));
  };
  const reopen = (f: Finding) => { f.fixedIn = null; setState(f, f.assigneeId ? 'assigned' : 'open', 'Reopened' + (f.assigneeId ? ' and sent back to ' + m.ownerName(f) : '')); save(up('findings', f)); go(ph(f.projectId, 'issues/' + f.id, { tab: f.assigneeId ? 'resolution' : 'assign' })); };
  const deleteIssue = (f: Finding) => {
    if (!window.confirm('Delete this issue?')) return;
    data.findings = data.findings.filter((x) => x.id !== f.id); save(rm('findings', f.id));
    go(ph(f.projectId, 'issues', routeStudy ? { study: routeStudy.id } : {}));
  };
  const copyTicket = (f: Finding) => copyText(m.handoffMd(f, m.studyById(f.studyId))).then(() => toast('Ticket details copied'), () => toast('Copy failed. Open the Assign tab and select the text.'));
  const downloadTicket = (f: Finding) => download(slug(f.title) + '-ticket.md', m.handoffMd(f, m.studyById(f.studyId)));

  /* ---- observations & insights ---- */
  const obsDialog = (sid: string, o?: Observation | null, pre?: { refKind?: Observation['refKind']; refId?: string; sec?: number }) => {
    const cur = o ? o.refKind + ':' + (o.refId || '') : pre && pre.refKind ? pre.refKind + ':' + (pre.refId || '') : 'general:';
    const srcs: [string, string][] = [['general:', 'General note (no specific session)'], ...m.ivsOf(sid).map((x): [string, string] => ['interview:' + x.id, 'Interview · ' + m.ivName(x)]), ...data.sessions.filter((s) => s.studyId === sid).slice(0, 60).map((s): [string, string] => ['session:' + s.id, 'Session ' + s.id.toUpperCase()])];
    dialog.open({
      title: o ? 'Edit observation' : 'Add an observation',
      content: <><Field textarea label="What did you see or hear?" name="text" required maxLength={1000} defaultValue={o ? o.text : ''} /><SelectField label="Tag" name="tag" options={TAGS.map((t): [string, string] => [t, t])} defaultValue={o ? o.tag : 'Pain point'} />
        <SelectField label="Where did it happen?" name="src" options={srcs} defaultValue={cur} /><Field label="Time (mm:ss, optional)" name="at" pattern="\d{1,3}:[0-5]?\d" maxLength={7} defaultValue={o ? fmt(o.sec || 0) : pre && pre.sec != null ? fmt(pre.sec) : ''} /></>,
      onSubmit: (fd) => {
        const [kind, ref] = v(fd, 'src').split(':'), at = parseClock(v(fd, 'at'));
        const d = { studyId: sid, refKind: (kind || 'general') as Observation['refKind'], refId: ref || '', sec: at == null ? 0 : at, tag: TAGS.includes(v(fd, 'tag')) ? v(fd, 'tag') : 'Pain point', text: v(fd, 'text') };
        if (o) { Object.assign(o, d); save(up('observations', o)); } else { const n: Observation = { id: uid(), ...d }; data.observations.push(n); save(up('observations', n)); }
      },
    });
  };
  const deleteObs = (o: Observation) => {
    if (!window.confirm('Delete this observation?')) return;
    const ch: Change[] = [rm('observations', o.id)];
    data.observations = data.observations.filter((x) => x.id !== o.id);
    data.findings.forEach((f) => { if ((f.observationIds || []).includes(o.id)) { f.observationIds = f.observationIds.filter((x) => x !== o.id); ch.push(up('findings', f)); } });
    data.insights.forEach((i) => { if (i.observationIds.includes(o.id)) { i.observationIds = i.observationIds.filter((x) => x !== o.id); ch.push(up('insights', i)); } });
    commit(ch);
  };
  const issueFromObs = (pid: string, o: Observation) => issueDialog({ pid, studyId: o.studyId, observationIds: [o.id], prefill: { title: o.text.length > 80 ? o.text.slice(0, 80) + '…' : o.text, detail: o.text, studyId: o.studyId, sessionId: o.refKind === 'session' ? o.refId : '', sec: o.refKind === 'session' ? o.sec : null } });
  const insightDialog = (sid: string, ins?: Insight | null) => {
    const all = m.obsOf(sid).slice(0, 60);
    dialog.open({
      title: ins ? 'Edit insight' : 'Write an insight',
      content: <><Notice>An insight is one short statement that several observations support.</Notice><Field label="Insight" name="title" required minLength={3} maxLength={140} defaultValue={ins ? ins.title : ''} /><Field textarea label="What does it mean?" name="detail" maxLength={800} defaultValue={ins ? ins.detail : ''} />
        <SelectField label="Confidence" name="confidence" options={[['Low', 'Low'], ['Medium', 'Medium'], ['High', 'High']]} defaultValue={ins ? ins.confidence : 'Medium'} />
        <fieldset className="obsbox"><legend>Supporting observations</legend>{all.length ? all.map((o2) => <label key={o2.id} className="choice"><input type="checkbox" name="obs" value={o2.id} defaultChecked={!!ins && ins.observationIds.includes(o2.id)} /> <span><b>{o2.tag}</b> {o2.text.length > 90 ? o2.text.slice(0, 90) + '…' : o2.text}</span></label>) : <p className="muted">Add observations first.</p>}</fieldset></>,
      onSubmit: (fd) => {
        const d = { studyId: sid, title: v(fd, 'title'), detail: v(fd, 'detail'), confidence: (['Low', 'Medium', 'High'].includes(v(fd, 'confidence')) ? v(fd, 'confidence') : 'Medium') as Insight['confidence'], observationIds: fd.getAll('obs').map(String) };
        if (ins) { Object.assign(ins, d); save(up('insights', ins)); } else { const n: Insight = { id: uid(), ...d }; data.insights.push(n); save(up('insights', n)); }
      },
    });
  };
  const deleteInsight = (i: Insight) => { if (window.confirm('Delete this insight?')) { data.insights = data.insights.filter((x) => x.id !== i.id); save(rm('insights', i.id)); } };
  const issueFromInsight = (pid: string, i: Insight) => issueDialog({ pid, studyId: i.studyId, observationIds: i.observationIds, insightId: i.id, prefill: { title: i.title, detail: i.detail, studyId: i.studyId } });

  /* ---- participants & interviews ---- */
  const participantDialog = (sid: string, pt?: Participant | null) => dialog.open({
    title: pt ? 'Edit participant' : 'Add a participant',
    content: <><Field label="Code or first name" name="name" required minLength={1} maxLength={40} placeholder="e.g. P7" defaultValue={pt ? pt.name : ''} /><Field label="Who they are" name="segment" maxLength={100} placeholder="e.g. Inside sales · 2 years" defaultValue={pt ? pt.segment : ''} /><Field textarea label="Notes (optional)" name="notes" maxLength={500} defaultValue={pt ? pt.notes : ''} /></>,
    onSubmit: (fd) => {
      const d = { studyId: sid, name: v(fd, 'name'), segment: v(fd, 'segment'), notes: v(fd, 'notes') };
      if (pt) { Object.assign(pt, d); save(up('participants', pt)); } else { const n: Participant = { id: uid(), status: 'Invited', ...d }; data.participants.push(n); save(up('participants', n)); }
    },
  });
  const deleteParticipant = (pt: Participant) => {
    if (!window.confirm(`Remove ${pt.name} and any interviews and notes linked to them?`)) return;
    const gone = data.interviews.filter((x) => x.participantId === pt.id).map((x) => x.id), ch: Change[] = [rm('participants', pt.id)];
    gone.forEach((id) => ch.push(rm('interviews', id)));
    data.observations.filter((o) => o.refKind === 'interview' && gone.includes(o.refId)).forEach((o) => ch.push(rm('observations', o.id)));
    data.interviews = data.interviews.filter((x) => x.participantId !== pt.id);
    data.observations = data.observations.filter((o) => !(o.refKind === 'interview' && gone.includes(o.refId)));
    data.participants = data.participants.filter((x) => x.id !== pt.id); commit(ch);
  };
  const interviewDialog = (sid: string, participantId?: string) => {
    const parts = m.partsOf(sid);
    if (!parts.length) { dialog.open({ title: 'Schedule an interview', content: <Notice warn>Add a participant first, then schedule their interview.</Notice>, hideSubmit: true }); return; }
    const def = new Date(Date.now() + 86400000); def.setHours(10, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0'), dv = `${def.getFullYear()}-${pad(def.getMonth() + 1)}-${pad(def.getDate())}T10:00`;
    dialog.open({
      title: 'Schedule an interview',
      content: <><SelectField label="Participant" name="participantId" options={parts.map((x): [string, string] => [x.id, x.name + (x.segment ? ' · ' + x.segment : '')])} defaultValue={participantId || parts[0].id} /><Field label="Date and time" name="when" type="datetime-local" required defaultValue={dv} /><Field label="Meeting link (optional)" name="link" type="url" maxLength={300} placeholder="https://" /></>,
      onSubmit: (fd) => {
        const iv: Interview = { id: 'iv' + uid().slice(0, 8), studyId: sid, participantId: v(fd, 'participantId'), scheduledFor: v(fd, 'when'), link: v(fd, 'link'), status: 'scheduled', consent: false, elapsed: 0, timerStart: null, asked: {}, summary: '' };
        data.interviews.push(iv); const ch: Change[] = [up('interviews', iv)];
        const pt = m.partOf(iv.participantId); if (pt && pt.status !== 'Completed') { pt.status = 'Scheduled'; ch.push(up('participants', pt)); }
        commit(ch); go(ph((m.studyById(sid) || { projectId: '' }).projectId, 'sessions', { study: sid }));
      },
    });
  };
  const ivSave = (iv: Interview, ...extra: Change[]) => save(up('interviews', iv), ...extra);
  const ivStart = (iv: Interview) => { if (!iv.consent) return; iv.timerStart = Date.now(); iv.status = 'in-progress'; ivSave(iv); };
  const ivPause = (iv: Interview) => { iv.elapsed = elapsed(iv); iv.timerStart = null; ivSave(iv); };
  const ivEnd = (iv: Interview) => { iv.elapsed = elapsed(iv); iv.timerStart = null; iv.status = 'completed'; const pt = m.partOf(iv.participantId); if (pt) pt.status = 'Completed'; ivSave(iv, ...(pt ? [up('participants', pt)] : [])); };
  const ivReopen = (iv: Interview) => { iv.status = 'in-progress'; ivSave(iv); };
  const ivConsent = (iv: Interview, on: boolean) => { iv.consent = on; ivSave(iv); };
  const ivAsked = (iv: Interview, qid: string, on: boolean) => { iv.asked = iv.asked || {}; if (on) iv.asked[qid] = 1; else delete iv.asked[qid]; ivSave(iv); };
  const ivSummary = (iv: Interview, text: string) => { iv.summary = text; ivSave(iv); };
  const ivNote = (iv: Interview, n: { text: string; tag: string; at: number | null; qid?: string }) => {
    const o: Observation = { id: uid(), studyId: iv.studyId, refKind: 'interview', refId: iv.id, sec: n.at == null ? elapsed(iv) : n.at, tag: TAGS.includes(n.tag) ? n.tag : 'Pain point', text: n.text, ...(n.qid ? { qid: n.qid } : {}) };
    data.observations.push(o); save(up('observations', o));
  };

  /* ---- team, cohorts, prices ---- */
  const memberDialog = () => dialog.open({
    title: 'Add a team member',
    content: <><Field label="Name" name="name" required minLength={1} maxLength={40} /><SelectField label="Role" name="role" options={ROLES.map((r): [string, string] => [r, r])} defaultValue="Designer" /></>,
    onSubmit: (fd) => { const mem = { id: uid(), name: v(fd, 'name'), role: (ROLES.includes(v(fd, 'role') as Role) ? v(fd, 'role') : 'Designer') as Role }; data.team.push(mem); save(up('team', mem)); },
  });
  const deleteMember = (id: string) => {
    const mb = m.member(id); if (!mb || !window.confirm(`Remove ${mb.name}? Issues they own become unassigned.`)) return;
    const ch: Change[] = [rm('team', id)];
    data.findings.forEach((f) => { if (f.assigneeId === id) { f.assigneeId = null; if (f.state === 'assigned') setState(f, 'open', 'Unassigned because ' + mb.name + ' was removed'); ch.push(up('findings', f)); } });
    data.team = data.team.filter((x) => x.id !== id); commit(ch);
  };
  const cohortDialog = (pid: string, c?: Cohort | null) => dialog.open({
    title: c ? 'Edit cohort' : 'New cohort',
    content: <CohortForm m={m} pid={pid} c={c || {}} />,
    onSubmit: (fd) => {
      const filters: CohortFilters = {}; const devs = fd.getAll('devices').map(String); if (devs.length) filters.devices = devs;
      (['experience', 'outcome', 'friction', 'speed', 'ease', 'reached', 'exitedAt', 'issue', 'ai'] as const).forEach((k) => { if (v(fd, k)) (filters as Record<string, unknown>)[k] = v(fd, k); });
      (['minDur', 'maxDur'] as const).forEach((k) => { if (v(fd, k) !== '') filters[k] = clamp(v(fd, k), 0, 100000, 0); });
      const obj: Cohort = { id: c ? c.id : uid(), projectId: pid, name: v(fd, 'name'), filters };
      if (c) Object.assign(c, obj); else data.cohorts.push(obj);
      save(up('cohorts', obj)); go(ph(pid, 'cohorts', { view: 'compare', a: obj.id, b: 'b:all' }));
    },
  });
  const deleteCohort = (id: string) => { if (window.confirm('Delete this cohort?')) { data.cohorts = data.cohorts.filter((c) => c.id !== id); save(rm('cohorts', id)); } };
  /* ---- install script ---- */
  const saveScriptUrl = (p: Project, url: string) => { p.scriptUrl = url; save(up('projects', p)); }; // '' (not undefined) so a backend that ignores missing fields still clears it
  const recordInstallCheck = (p: Project, c: InstallCheck) => { p.checks = [c, ...(p.checks || [])].slice(0, MAX_CHECKS); save(up('projects', p)); };
  const clearInstallChecks = (p: Project) => { p.checks = []; save(up('projects', p)); };
  const savePrices = (pin: unknown, pout: unknown) => { data.aiPrices = { in: clamp(pin, 0, 1000, 2.5), out: clamp(pout, 0, 1000, 10) }; save(settings()); };

  return {
    copyText, download, newProject, newStudy, savePlanSetup, saveGuide, saveMessages, taskDialog, removeTask, roundDialog, issueDialog, acceptPattern, setDismissed, assign, recordFix, wontFix, verify, reopen, deleteIssue, copyTicket, downloadTicket,
    obsDialog, deleteObs, issueFromObs, insightDialog, deleteInsight, issueFromInsight, participantDialog, deleteParticipant, interviewDialog, ivStart, ivPause, ivEnd, ivReopen, ivConsent, ivAsked, ivSummary, ivNote,
    memberDialog, deleteMember, cohortDialog, deleteCohort, savePrices, saveScriptUrl, recordInstallCheck, clearInstallChecks, currentPath: pathname, params,
  };
}
export type Actions = ReturnType<typeof useActions>;
