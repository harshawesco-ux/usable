import { AI, E, FL } from './engines';
import { FR } from './consts';
import { handoffMd as handoffText, newCase as makeCase } from './domain';
import { pct, sum } from './format';
import type { Q } from './route';
import type { Cohort, Finding as FindingT, DetectedIssue, Finding, Interview, Insight, Observation, Participant, Project, Round, Session, Snapshot, Study, TeamMember, VerifyResult, RateResult, IssueState } from './types';

/** The result of checking whether a reported fix worked. Flat on purpose: screens test `mode`, `waiting` and `v`. */
export interface Measure { mode: 'manual' | 'auto'; why?: string; waiting?: boolean; b?: RateResult; a?: RateResult; v?: VerifyResult; base?: Session[]; aft?: Session[]; st?: Study }
export interface Scope { study: Study | null; studies: Study[]; all: Study[]; sessions: Session[]; findings: Finding[] }
export interface Engine { studies: Study[]; sessions: Session[]; issues: DetectedIssue[]; ctx: ReturnType<typeof E.buildCtx>; byKey: Record<string, DetectedIssue> }
export interface Step { key: string; label: string; done: boolean; count: number | string; sub: string; href: string }
export interface Progress { steps: Step[]; next: { text: string; why: string; href: string; label: string }; current: number; plan: { ready: boolean; missing: string[] }; un: number; toVerify: number; open: number; obs: number; pat: number; sessions: number; parts: number }


// ----- pure helpers, also exported so screens can use them without a model -----
export const roundsOf = (st?: Study | null): Round[] => (st && st.rounds && st.rounds.length ? st.rounds : [{ id: 'r1', name: 'Round 1', build: 'v1.0' }]);
export const latestRound = (st: Study): Round => { const r = roundsOf(st); return r[r.length - 1]; };
export const isInterview = (st?: Study | null): boolean => !!st && st.method === 'interview';
export const hasTele = (st?: Study | null): boolean => !!st && st.method !== 'interview';
export const methodLabel = (st: Study): string => (isInterview(st) ? 'Moderated interviews' : st.environment || 'Unmoderated test');
export const guideQs = (st: Study) => (st.guide || []).flatMap((g) => g.questions);
export const elapsed = (iv: Interview): number => (iv.elapsed || 0) + (iv.timerStart ? Math.max(0, Math.floor((Date.now() - iv.timerStart) / 1000)) : 0);
export const priority = (f: { impact: number; frequency: number; confidence: number }): number => Number(f.impact) * Number(f.frequency) * Number(f.confidence);
export const hasFriction = (s: Session): boolean => s.events.some((e) => FR.includes(e.type));
export function themeGroups(fs: FindingT[]) {
  const g: Record<string, { theme: string; items: FindingT[]; studies: Record<string, 1>; max: number; n: number }> = {};
  fs.forEach((f) => { const t = f.theme || 'Untagged'; const x = (g[t] = g[t] || { theme: t, items: [], studies: {}, max: 0, n: 0 }); x.items.push(f); if (f.studyId) x.studies[f.studyId] = 1; });
  return Object.keys(g).map((k) => { const x = g[k]; x.max = Math.max(...x.items.map(priority)); x.n = Object.keys(x.studies).length; return x; }).sort((a, b) => b.max - a.max);
}
export { CAUSES, ROLES, TAGS, VERDICT, STATES, FR, ALLTYPES } from './consts';
export { causeLabel, stateLabel, statusFor, hist, setState, momentOf, pageRows, pageStat, lockedMetrics, guideText, parseGuide, aiFeaturesText, parseAiFeatures, sankeyLayout } from './domain';
export type { SankeyNode, SankeyPath } from './domain';
export type Ph = (pid: string, tab: string, q?: import('./route').Q) => string;

const sigOf = (st: Study) => st.id + '|' + st.rounds.map((r) => r.id).join(',') + '|' + st.aiFeatures.map((a) => a.name).join(',') + '|' + st.tasks.map((t) => t.id).join(',');

/** The read model: selectors over one snapshot. Rebuilt after every edit; cheap because it only wraps the arrays. */
export function makeModel(d: Snapshot) {
  const cache = new Map<string, Engine>();
  const P = (id: string) => d.projects.find((p) => p.id === id) || null;
  const studiesOf = (pid: string) => d.studies.filter((s) => s.projectId === pid);
  const studyById = (id?: string | null) => (id ? d.studies.find((s) => s.id === id) || null : null);
  const findingById = (id?: string | null) => (id ? d.findings.find((f) => f.id === id) || null : null);
  const member = (id?: string | null): TeamMember | null => (id ? d.team.find((m) => m.id === id) || null : null);
  const ownerName = (f: Finding) => { const m = member(f.assigneeId); return m ? m.name + ' (' + m.role + ')' : null; };
  const partsOf = (sid: string) => d.participants.filter((x) => x.studyId === sid);
  const partOf = (id: string): Participant | null => d.participants.find((x) => x.id === id) || null;
  const ivsOf = (sid: string) => d.interviews.filter((x) => x.studyId === sid);
  const ivById = (id: string): Interview | null => d.interviews.find((x) => x.id === id) || null;
  const obsOf = (sid: string) => d.observations.filter((x) => x.studyId === sid);
  const insOf = (sid: string) => d.insights.filter((x) => x.studyId === sid);
  const sessionById = (id: string) => d.sessions.find((s) => s.id === id) || null;
  const obsIssues = (o: Observation) => d.findings.filter((f) => (f.observationIds || []).includes(o.id));
  const ivName = (iv?: Interview | null) => { const pt = iv ? partOf(iv.participantId) : null; return pt ? pt.name : 'Participant'; };
  const refLabel = (o: Observation) => (o.refKind === 'interview' ? 'Interview · ' + ivName(ivById(o.refId)) : o.refKind === 'session' ? 'Session ' + String(o.refId).toUpperCase() : 'General note');

  // ----- rounds -----
  const roundOf = (st: Study | null, id: string) => roundsOf(st).find((r) => r.id === id) || null;
  const roundSessions = (st: Study, id: string) => d.sessions.filter((s) => s.studyId === st.id && (s.round || 'r1') === id);
  const sessionsFor = (studies: Study[], sel: string): Session[] => {
    const out: Session[] = [];
    studies.forEach((st) => {
      const rs = roundsOf(st), pick = sel === 'all' ? null : sel === 'latest' ? rs[rs.length - 1].id : sel;
      d.sessions.forEach((s) => { if (s.studyId === st.id && (pick === null || (s.round || 'r1') === pick)) out.push(s); });
    });
    return out;
  };
  const viewedRound = (st: Study, sel: string) => (sel === 'latest' || sel === 'all' || !roundOf(st, sel) ? latestRound(st).id : sel);
  const roundLabel = (st: Study | null, id: string) => { const r = st && roundOf(st, id); return r ? r.name + ' (build ' + r.build + ')' : '—'; };

  function stats(list: Session[]) {
    const n = list.length, ok = sum(list, (s) => s.tasks.filter(Boolean).length), att = sum(list, (s) => s.tasks.length);
    return { n, ok, att, rate: att ? pct(ok, att) : null, avg: n ? Math.round(sum(list, (s) => s.duration) / n) : null, fr: list.filter(hasFriction).length, comp: list.filter((s) => s.path[s.path.length - 1] === 'Complete').length };
  }
  function scope(pid: string, studyId: string | undefined, roundSel: string): Scope {
    const all = studiesOf(pid), study = all.find((s) => s.id === studyId) || null, studies = study ? [study] : all;
    return { study, studies, all, sessions: sessionsFor(studies, roundSel), findings: d.findings.filter((f) => f.projectId === pid && (!study || f.studyId === study.id)) };
  }

  // ----- detection -----
  function engineFor(pid: string, sel: string): Engine {
    const key = pid + '|' + sel;
    const hit = cache.get(key); if (hit) return hit;
    const studies = studiesOf(pid), sessions = sessionsFor(studies, sel);
    const issues = E.detectIssues(studies, sessions).concat(AI.detectIssues(studies, sessions)).sort((a, b) => b.score - a.score || b.confidence - a.confidence || b.rate - a.rate);
    const ctx = E.buildCtx(studies, sessions); ctx.issueMap = E.issueSessionMap(issues);
    const byKey: Record<string, DetectedIssue> = {}; issues.forEach((i) => { byKey[i.key] = i; });
    const eng = { studies, sessions, issues, ctx, byKey }; cache.set(key, eng); return eng;
  }
  const issueFinding = (i: DetectedIssue) => d.findings.find((f) => f.sourceKey === i.key) || null;
  const issueStatus = (i: DetectedIssue): 'dismissed' | 'tracked' | 'new' => (d.dismissed[i.key] ? 'dismissed' : issueFinding(i) ? 'tracked' : 'new');
  const scopedIssues = (eng: Engine, sc: Scope) => eng.issues.filter((i) => !sc.study || i.studyId === sc.study.id);

  // ----- AI -----
  const hasAI = (st: Study) => !!(st.aiFeatures && st.aiFeatures.length);
  const projectHasAI = (pid: string) => studiesOf(pid).some(hasAI);
  const builtinsFor = (pid: string): Cohort[] => E.BUILTINS.filter((c) => !c.ai || projectHasAI(pid));
  const cohortList = (pid: string): Cohort[] => builtinsFor(pid).concat(d.cohorts.filter((c) => c.projectId === pid));

  // ----- issues -----
  function measure(f: Finding): Measure {
    const st = studyById(f.studyId);
    if (!st) return { mode: 'manual', why: 'This issue is not linked to a study, so there is no automatic metric. Check it by hand.' };
    if (!f.sourceKey) return { mode: 'manual', why: 'This issue was recorded by hand or from interview observations, not from a detected pattern, so there is no automatic metric. Check it by hand, for example with a short walkthrough or a follow-up conversation.' };
    const base = roundSessions(st, f.baselineRound || 'r1'), b = FL.rate(f.sourceKey, base, st, base);
    if (!b.supported) return { mode: 'manual', why: 'Automatic verification is not available for this type of pattern yet (for example AI patterns). Check it by hand.' };
    const aft = f.fixedIn && f.fixedIn.roundId ? roundSessions(st, f.fixedIn.roundId) : null;
    if (!aft || !aft.length) return { mode: 'auto', waiting: true, b, base, st };
    const a = FL.rate(f.sourceKey, aft, st, base);
    return { mode: 'auto', b, a, v: FL.verify(b, a, Number(f.target) / 100), base, aft, st };
  }
  function filterIssues(list: Finding[], as: string, sev: string) {
    return list.filter((f) => {
      const okA = as === 'All' || (as === 'none' ? !f.assigneeId : as.startsWith('role:') ? (member(f.assigneeId) || { role: '' }).role === as.slice(5) : f.assigneeId === as);
      return okA && (sev === 'All' || f.severity === sev);
    });
  }
  const openIssues = (list: Finding[]) => list.filter((f) => f.state !== 'verified' && f.state !== 'wontfix');

  // ----- study progress: where is the researcher, and what next -----
  function planStatus(st: Study) {
    const miss: string[] = [];
    if (!st.objective || !st.objective.trim()) miss.push('Research objective');
    if (isInterview(st)) { if (!guideQs(st).length) miss.push('Interview guide'); }
    else {
      if (!st.tasks.length) miss.push('At least one task');
      let ok = false; try { ok = ['http:', 'https:'].includes(new URL(st.target).protocol); } catch { ok = false; }
      if (!ok) miss.push('Target URL');
    }
    if (!(st.consent || '').trim()) miss.push('Consent text');
    return { ready: !miss.length, missing: miss };
  }
  function progress(p: Project, st: Study, ph: Ph): Progress {
    const to = (tab: string, q?: Record<string, string>) => ph(p.id, tab, { ...(q || {}), study: st.id });
    const pl = planStatus(st), parts = partsOf(st.id), ivs = ivsOf(st.id);
    const done = ivs.filter((i) => i.status === 'completed'), sched = ivs.filter((i) => i.status !== 'completed' && i.status !== 'cancelled');
    const tele = hasTele(st) ? d.sessions.filter((s) => s.studyId === st.id) : [], obs = obsOf(st.id), ins = insOf(st.id);
    const eng = engineFor(p.id, 'latest'), pat = hasTele(st) ? eng.issues.filter((i) => i.studyId === st.id && issueStatus(i) === 'new') : [];
    const iss = d.findings.filter((f) => f.studyId === st.id), open = openIssues(iss);
    const un = iss.filter((f) => f.state === 'open'), toVerify = iss.filter((f) => f.state === 'fixed'), ver = iss.filter((f) => f.state === 'verified');
    const nSessions = done.length + tele.length, target = Number(st.targetN) || 0, iv = isInterview(st);
    const steps: Step[] = [
      { key: 'plan', label: 'Plan', done: pl.ready, count: pl.ready ? 'Ready' : '!', sub: pl.ready ? 'Ready to run' : 'Missing: ' + pl.missing[0] + (pl.missing.length > 1 ? ' +' + (pl.missing.length - 1) : ''), href: to('plan') },
      { key: 'participants', label: 'Participants', done: iv ? parts.length > 0 : tele.length > 0, count: iv ? parts.length : tele.length, sub: iv ? parts.length + (target ? ' of ' + target : '') + ' recruited' : tele.length + ' took part', href: to('participants') },
      { key: 'sessions', label: 'Sessions', done: nSessions > 0, count: nSessions, sub: iv ? done.length + ' interview' + (done.length === 1 ? '' : 's') + ' done' + (sched.length ? ' · ' + sched.length + ' to go' : '') : tele.length + ' recorded', href: to('sessions') },
      { key: 'insights', label: 'Insights & observations', done: obs.length > 0 || ins.length > 0, count: obs.length, sub: obs.length + ' note' + (obs.length === 1 ? '' : 's') + (hasTele(st) ? ' · ' + pat.length + ' pattern' + (pat.length === 1 ? '' : 's') + ' to review' : ''), href: to('observations') },
      { key: 'issues', label: 'Issues', done: iss.length > 0, count: open.length, sub: iss.length + ' recorded · ' + un.length + ' unassigned', href: to('issues') },
      { key: 'resolutions', label: 'Resolutions', done: iss.length > 0 && !open.length, count: toVerify.length, sub: toVerify.length + ' to verify · ' + ver.length + ' verified', href: to('resolutions') },
    ];
    let next: Progress['next'];
    if (!pl.ready) next = { text: 'Finish your plan', why: 'Missing: ' + pl.missing.join(', ') + '.', href: to('plan'), label: 'Open the plan' };
    else if (iv && !parts.length) next = { text: 'Add the people you want to interview', why: 'Add each participant, then schedule their interview.', href: to('participants'), label: 'Add participants' };
    else if (iv && sched.length) { const nx = sched.slice().sort((a, b) => String(a.scheduledFor).localeCompare(String(b.scheduledFor)))[0]; next = { text: 'Run your next interview: ' + ivName(nx), why: new Date(nx.scheduledFor).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) + '. Open the interview to take notes against your guide.', href: to('sessions/' + nx.id), label: 'Open the interview' }; }
    else if (iv && target && parts.length < target) next = { text: 'Recruit ' + (target - parts.length) + ' more participant' + (target - parts.length === 1 ? '' : 's'), why: 'You have ' + parts.length + ' of ' + target + '. Add them and schedule interviews.', href: to('participants'), label: 'Add participants' };
    else if (iv && done.length < parts.length && !sched.length) next = { text: 'Schedule interviews for the remaining participants', why: parts.length - done.length + ' participant' + (parts.length - done.length === 1 ? ' has' : 's have') + ' no interview yet.', href: to('participants'), label: 'Schedule interviews' };
    else if (!nSessions) next = { text: 'No sessions yet', why: 'Sessions appear once participants complete the study.', href: to('sessions'), label: 'Open sessions' };
    else if (pat.length) next = { text: 'Review ' + pat.length + ' detected pattern' + (pat.length === 1 ? '' : 's'), why: 'Patterns found automatically in the latest sessions. Record the ones that matter as issues.', href: to('patterns'), label: 'Review patterns' };
    else if (!obs.length && !iss.length) next = { text: 'Review the sessions and write down what you see', why: 'Add observations as you watch or read, then group them into insights.', href: to('sessions'), label: 'Open sessions' };
    else if (!iss.length) next = { text: 'Turn your observations into issues', why: 'Record the problems worth fixing so they can be assigned.', href: to('observations'), label: 'Review observations' };
    else if (un.length) next = { text: 'Assign ' + un.length + ' issue' + (un.length === 1 ? '' : 's') + ' to a designer or developer', why: 'Recorded issues have no owner yet.', href: to('issues', { as: 'none' }), label: 'Open unassigned issues' };
    else if (toVerify.length) next = { text: 'Verify ' + toVerify.length + ' reported fix' + (toVerify.length === 1 ? '' : 'es'), why: 'Owners say these are fixed. Check the evidence before closing them.', href: to('resolutions'), label: 'Verify fixes' };
    else next = { text: 'Everything is up to date', why: open.length ? open.length + ' issue' + (open.length === 1 ? ' is' : 's are') + ' with their owners.' : 'All recorded issues are resolved. Share what you learned.', href: to('reports'), label: 'Build a report' };
    const cur = steps.findIndex((s) => !s.done);
    return { steps, next, current: cur < 0 ? steps.length - 1 : cur, plan: pl, un: un.length, toVerify: toVerify.length, open: open.length, obs: obs.length, pat: pat.length, sessions: nSessions, parts: parts.length };
  }

  function roundDiff(st: Study) {
    const rs = roundsOf(st); if (rs.length < 2) return null;
    const cur = rs[rs.length - 1], prev = rs[rs.length - 2], cs = roundSessions(st, cur.id), ps = roundSessions(st, prev.id);
    const det = (l: Session[]) => E.detectIssues([st], l).concat(AI.detectIssues([st], l));
    const a = det(cs), b = det(ps), ak = new Set(a.map((i) => i.key)), bk = new Set(b.map((i) => i.key));
    return { cur, prev, added: a.filter((i) => !bk.has(i.key)), gone: b.filter((i) => !ak.has(i.key)), small: cs.length < E.MIN_SESSIONS || ps.length < E.MIN_SESSIONS };
  }
  const studyOfSession = (id: string) => { const iv = ivById(id); if (iv) return iv.studyId; const s = sessionById(id); return s ? s.studyId : ''; };
  const studyOfTrace = (id: string) => { const t = AI.findTrace(d.sessions, id); return t ? t.studyId : ''; };
  const studyOfFinding = (id: string) => { const f = findingById(id); return (f && f.studyId) || ''; };

  const handoffMd = (f: Finding, _st?: Study | null) => handoffText(model, f);
  const newCase = (o: Partial<Finding> & { projectId: string; title: string }, baselineRound?: string) => makeCase(o, baselineRound);
  const model = {
    data: d, P, projectById: P, handoffMd, newCase, studiesOf, studyById, findingById, member, ownerName, partsOf, partOf, ivsOf, ivById, obsOf, insOf, sessionById, obsIssues, isInterview, hasTele, methodLabel, guideQs, ivName, elapsed, refLabel,
    roundsOf, latestRound, roundOf, roundSessions, sessionsFor, viewedRound, roundLabel, priority, hasFriction, stats, scope, engineFor, issueFinding, issueStatus, scopedIssues, hasAI, projectHasAI, builtinsFor, cohortList,
    measure, filterIssues, openIssues, planStatus, progress, roundDiff, themeGroups, studyOfSession, studyOfTrace, studyOfFinding, sigOf,
  };
  return model;
}
export type Model = ReturnType<typeof makeModel>;
