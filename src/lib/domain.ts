import { E, FL } from './engines';
import { fmt, fmtDay, pct, uid } from './format';
import { CAUSES, FR, STATES } from './consts';
import type { Model } from './model';
import type { AiFeature, CohortFilters, Finding, GuideSection, IssueState, Session, Study } from './types';

export const stateLabel = (k: string) => (STATES.find((s) => s[0] === k) || [k, k])[1];
export const causeLabel = (v?: string) => (CAUSES.find((c) => c[0] === (v || '')) || ['', 'Not set'])[1];
export const statusFor = (s: IssueState) => (s === 'verified' || s === 'wontfix' ? 'Resolved' : s === 'assigned' || s === 'fixed' ? 'In progress' : 'Open');
export const hist = (f: Finding, text: string) => { (f.history = f.history || []).push({ at: new Date().toISOString(), text }); };
export function setState(f: Finding, state: IssueState, text?: string) { f.state = state; f.status = statusFor(state); if (text) hist(f, text); }

/** A new issue with safe defaults. `baselineRound` should be the round being looked at when it was found. */
export function newCase(o: Partial<Finding> & { projectId: string; title: string }, baselineRound = 'r1'): Finding {
  return {
    id: uid(), state: 'open', status: 'Open', cause: '', assigneeId: null, assignedAt: null, due: '', assignNote: '', expected: '', change: '', recommendation: '', detail: '', theme: '', severity: 'Medium',
    impact: 2, frequency: 2, confidence: 2, target: 5, fixedIn: null, resolution: '', studyId: null, sessionId: null, sec: null, observationIds: [], baselineRound,
    history: [{ at: new Date().toISOString(), text: o.sourceKey ? 'Recorded from a detected pattern' : o.observationIds && o.observationIds.length ? 'Recorded from observations' : 'Recorded by hand' }], ...o,
  } as Finding;
}

/** Where in a session a detected pattern happens (used for "Replay at ..." links). */
export function momentOf(key: string, s: Session): number {
  const p = String(key).split('|'), t = p[0], pg = p[2], lb = p[3] || '';
  const e = s.events.find((x) => x.type === t && x.page === pg && (t === 'backtrack' || x.label === lb));
  if (e) return e.sec;
  if (t === 'slow') { const stp = s.steps.find((x) => x.page === pg); return stp ? stp.sec : 0; }
  return s.steps[s.steps.length - 1].sec;
}

export function pageRows(list: Session[]) {
  const pages: Record<string, { page: string; visits: number; sessions: number; dwell: number; exits: number; fr: number }> = {};
  list.forEach((s) => {
    const seen: Record<string, 1> = {};
    s.steps.forEach((st, i) => {
      if (st.page === 'Complete' || st.page === 'Exit') return;
      const r = (pages[st.page] = pages[st.page] || { page: st.page, visits: 0, sessions: 0, dwell: 0, exits: 0, fr: 0 });
      const next = s.steps[i + 1]; r.visits++; if (!seen[st.page]) { r.sessions++; seen[st.page] = 1; }
      if (next) r.dwell += next.sec - st.sec;
      if (next && next.page === 'Exit') r.exits++;
    });
    s.events.forEach((e) => { if (FR.includes(e.type) && pages[e.page]) pages[e.page].fr++; });
  });
  return Object.keys(pages).map((k) => pages[k]);
}
export function pageStat(list: Session[], page: string) {
  const n = list.length; let reached = 0, fr = 0; const dw: number[] = [];
  list.forEach((s) => {
    if (s.path.includes(page)) reached++;
    s.steps.forEach((st, i) => { const nx = s.steps[i + 1]; if (st.page === page && nx) dw.push(nx.sec - st.sec); });
    s.events.forEach((e) => { if (FR.includes(e.type) && e.page === page) fr++; });
  });
  return { reached: n ? reached / n : 0, avg: E.mean(dw), fr: n ? fr / n : 0 };
}
/** Metrics that are true by construction for a cohort (for example completion for a cohort defined by outcome). */
export function lockedMetrics(f: CohortFilters | undefined, byKey: Record<string, { type: string }>) {
  const out: Record<string, 1> = {}; f = f || {};
  if (f.outcome) { out.success = 1; out.completion = 1; }
  if (f.friction) out.friction = 1;
  if (f.speed) out.avgDur = 1;
  if (f.ease) out.ease = 1;
  if (f.issue) {
    const t = byKey[f.issue]?.type;
    if (t === 'rage' || t === 'dead' || t === 'backtrack') out.friction = 1;
    else if (t === 'exit' || t === 'taskfail') { out.success = 1; out.completion = 1; }
    else if (t === 'slow') out.avgDur = 1;
    else if (t === 'ease') out.ease = 1;
  }
  if (f.exitedAt) { out.success = 1; out.completion = 1; }
  return out;
}

// ----- text <-> structure -----
export const guideText = (st: Study) => (st.guide || []).map((g) => '# ' + g.title + '\n' + g.questions.map((q) => q.text).join('\n')).join('\n\n');
export function parseGuide(text: string, prior?: GuideSection[]): GuideSection[] {
  const old: Record<string, string> = {}; (prior || []).forEach((g) => g.questions.forEach((q) => { old[q.text] = q.id; }));
  const out: GuideSection[] = []; let cur: GuideSection | null = null, nq = 0;
  String(text || '').split('\n').forEach((raw) => {
    const line = raw.trim(); if (!line) return;
    if (line.charAt(0) === '#') { if (out.length < 12) { cur = { id: 'g' + uid().slice(0, 6), title: line.replace(/^#+\s*/, '').slice(0, 80) || 'Section', questions: [] }; out.push(cur); } return; }
    if (nq >= 40) return;
    if (!cur) { cur = { id: 'g' + uid().slice(0, 6), title: 'Questions', questions: [] }; out.push(cur); }
    cur.questions.push({ id: old[line.slice(0, 300)] || 'q' + uid().slice(0, 6), text: line.slice(0, 300) }); nq++;
  });
  return out;
}
export const aiFeaturesText = (st: Study) => (st.aiFeatures || []).map((f) => [f.name, f.page || '', f.kind || ''].join(' | ')).join('\n');
export function parseAiFeatures(text: string, prior?: AiFeature[]): AiFeature[] {
  const out: AiFeature[] = [], seen: Record<string, 1> = {};
  String(text || '').split('\n').slice(0, 8).forEach((line) => {
    const parts = line.split('|').map((x) => x.trim()), name = parts[0];
    if (!name || name.length > 60 || seen[name.toLowerCase()]) return;
    seen[name.toLowerCase()] = 1;
    const old = (prior || []).find((f) => f.name === name);
    out.push({ id: old ? old.id : 'ai-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + out.length, name, page: parts[1] || '', kind: parts[2] || 'AI feature' });
  });
  return out;
}

/** The ticket text: everything an owner needs, built from the issue. */
export function handoffMd(m: Model, f: Finding): string {
  const st = m.studyById(f.studyId), base = st ? m.roundSessions(st, f.baselineRound || 'r1') : [];
  const rate = st && f.sourceKey ? FL.rate(f.sourceKey, base, st, base) : null;
  const s = f.sessionId ? m.sessionById(f.sessionId) : null;
  const L: string[] = ['# ' + f.title, '', '**Severity:** ' + f.severity + ' · **Type:** ' + causeLabel(f.cause) + ' · **Priority:** ' + m.priority(f) + '/64', '',
    '**Study:** ' + (st ? st.name : 'Project-level') + ' · **Owner:** ' + (m.ownerName(f) || 'Not assigned yet') + (f.due ? ' · **Due:** ' + fmtDay(f.due) : ''), '', '## What was found', f.detail || '_Not written yet._'];
  if (rate && rate.supported) L.push('Seen in ' + rate.k + ' of ' + rate.n + ' sessions (' + pct(rate.k, rate.n) + '%).');
  const obs = (f.observationIds || []).map((id) => m.data.observations.find((o) => o.id === id)).filter(Boolean) as NonNullable<ReturnType<typeof m.data.observations.find>>[];
  if (obs.length) { L.push('', '## What participants said and did'); obs.forEach((o) => L.push('- [' + o.tag + '] ' + o.text + ' (' + m.refLabel(o) + ')')); }
  if (s) {
    L.push('', '## Steps to reproduce'); const sec = f.sec == null ? s.duration : f.sec; let n = 0;
    s.steps.filter((x) => x.sec <= sec).forEach((x) => { n++; L.push(n + '. Open **' + x.page + '** (' + fmt(x.sec) + ')'); });
    const ev = s.events.find((e) => e.sec === f.sec); L.push(n + 1 + '. Observe: ' + (ev ? ev.label : 'the behaviour described above') + ' (' + fmt(sec) + ', session ' + s.id.toUpperCase() + ')');
  }
  L.push('', '## Expected behaviour', f.expected || '_Not written yet._', '', '## Proposed change', f.change || '_Not written yet._', '', '## Done when');
  if (rate && rate.supported) L.push('The problem affects at most **' + Number(f.target) + '%** of sessions in a later test round (at least ' + FL.MIN_N + ' sessions). Baseline: ' + rate.k + '/' + rate.n + ' (' + pct(rate.k, rate.n) + '%). The researcher re-measures this.');
  else L.push('The researcher checks it by hand once you report it fixed.');
  if (f.assignNote) L.push('', '## Note from the researcher', f.assignNote);
  L.push('', '_Generated by Usable. Evidence in this prototype is synthetic._');
  return L.join('\n');
}

/** Sankey geometry: pure numbers, drawn by <Sankey/>. */
export interface SankeyPath { d: string; stroke: string; w: number; title: string }
export interface SankeyNode { x: number; y: number; h: number; fill: string; label: string; lx: number; ly: number; anchor: 'start' | 'end' }
export function sankeyLayout(list: Session[]): { W: number; H: number; paths: SankeyPath[]; nodes: SankeyNode[]; label: string } {
  const W = 940, H = 400, padX = 30, nw = 16, gap = 22, top = 24, inner = H - top - 24;
  const L = Math.max(...list.map((s) => s.path.length));
  type N = { l: number; pg: string; c: number; out: any[]; inn: any[]; x: number; y: number; h: number };
  const nodes: Record<string, N> = {}, links: Record<string, any> = {};
  list.forEach((s) => s.path.forEach((pg, l) => {
    const k = l + '|' + pg; nodes[k] = nodes[k] || { l, pg, c: 0, out: [], inn: [], x: 0, y: 0, h: 0 }; nodes[k].c++;
    if (l > 0) { const pk = l - 1 + '|' + s.path[l - 1], lk = pk + '>' + k; links[lk] = links[lk] || { a: pk, b: k, c: 0 }; links[lk].c++; }
  }));
  const layers: N[][] = []; Object.keys(nodes).forEach((k) => { const n = nodes[k]; (layers[n.l] = layers[n.l] || []).push(n); });
  const maxSum = Math.max(...layers.map((ly) => sum2(ly.map((n) => n.c)))), maxNodes = Math.max(...layers.map((ly) => ly.length));
  const K = Math.min(46, (inner - (maxNodes - 1) * gap) / maxSum), colW = L > 1 ? (W - 2 * padX - nw) / (L - 1) : 0;
  layers.forEach((ly, l) => {
    ly.sort((a, b) => b.c - a.c || a.pg.localeCompare(b.pg));
    const h = sum2(ly.map((n) => n.c * K)) + (ly.length - 1) * gap; let y = top + (inner - h) / 2;
    ly.forEach((n) => { n.x = padX + l * colW; n.y = y; n.h = n.c * K; y += n.h + gap; });
  });
  const arr = Object.keys(links).map((k) => { const e = links[k]; e.A = nodes[e.a]; e.B = nodes[e.b]; e.w = e.c * K; e.A.out.push(e); e.B.inn.push(e); return e; });
  Object.keys(nodes).forEach((k) => {
    const n = nodes[k]; let o = 0, i = 0;
    n.out.sort((a, b) => a.B.y - b.B.y).forEach((e) => { e.sy = n.y + o + e.w / 2; o += e.w; });
    n.inn.sort((a, b) => a.A.y - b.A.y).forEach((e) => { e.ty = n.y + i + e.w / 2; i += e.w; });
  });
  const paths = arr.map((e) => {
    const x1 = e.A.x + nw, x2 = e.B.x, xm = (x1 + x2) / 2, col = e.B.pg === 'Exit' ? '#d9534f' : e.B.pg === 'Complete' ? '#00aa13' : '#64ccc9';
    return { d: `M${x1} ${e.sy} C${xm} ${e.sy},${xm} ${e.ty},${x2} ${e.ty}`, stroke: col, w: Math.max(2, e.w), title: `${e.A.pg} → ${e.B.pg}: ${e.c} of ${list.length} sessions` };
  });
  const out = Object.keys(nodes).map((k) => {
    const n = nodes[k], last = n.l === L - 1, hh = Math.max(4, n.h);
    return { x: n.x, y: n.y, h: hh, fill: n.pg === 'Exit' ? '#a53c32' : n.pg === 'Complete' ? '#008b16' : '#00573f', label: `${n.pg} (${n.c})`, lx: last ? n.x - 6 : n.x + nw + 6, ly: n.y + hh / 2 + 4, anchor: (last ? 'end' : 'start') as 'end' | 'start' };
  });
  return { W, H, paths, nodes: out, label: `Sankey diagram of user paths across ${list.length} sessions` };
}
const sum2 = (a: number[]) => a.reduce((x, y) => x + y, 0);
