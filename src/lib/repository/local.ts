import { SEED, SESSIONS } from '../seed/seed';
import { STORAGE_KEY } from '../config';
import type { Finding, Snapshot, Study } from '../types';
import type { Repository } from './types';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

export function defaultSnapshot(): Snapshot {
  return {
    projects: clone(SEED.projects), studies: clone(SEED.studies), sessions: SESSIONS, findings: clone(SEED.findings), observations: clone(SEED.observations),
    insights: clone(SEED.insights), participants: clone(SEED.participants), interviews: clone(SEED.interviews), team: clone(SEED.team), cohorts: [],
    dismissed: {}, aiPrices: { in: 2.5, out: 10 },
  };
}

const statusFor = (s: string) => (s === 'verified' || s === 'wontfix' ? 'Resolved' : s === 'assigned' || s === 'fixed' ? 'In progress' : 'Open');

/** Fills anything an older or partial save is missing, so the UI never meets an unexpected shape. */
export function normalize(raw: Partial<Snapshot> | null): Snapshot {
  const d = defaultSnapshot();
  if (!raw || !Array.isArray(raw.projects) || !Array.isArray(raw.studies) || !Array.isArray(raw.findings)) return d;
  const out: Snapshot = { ...d, ...raw, sessions: raw.sessions && raw.sessions.length ? raw.sessions : SESSIONS };
  for (const k of ['observations', 'insights', 'participants', 'interviews', 'cohorts', 'team'] as const) (out as any)[k] = Array.isArray((raw as any)[k]) ? (raw as any)[k] : (d as any)[k];
  out.dismissed = raw.dismissed && typeof raw.dismissed === 'object' ? raw.dismissed : {};
  out.aiPrices = raw.aiPrices && Number.isFinite(Number(raw.aiPrices.in)) && Number.isFinite(Number(raw.aiPrices.out)) ? raw.aiPrices : d.aiPrices;
  out.studies.forEach((st: Study) => {
    const ss = SEED.studies.find((x) => x.id === st.id);
    if (!st.method) st.method = ss ? ss.method : 'unmoderated';
    if (!Array.isArray(st.rounds) || !st.rounds.length) st.rounds = ss ? clone(ss.rounds) : [{ id: 'r1', name: 'Round 1', build: 'v1.0' }];
    if (st.questions == null) st.questions = ss ? ss.questions : '';
    if (st.targetN == null) st.targetN = ss ? ss.targetN : 10;
    if (!Array.isArray(st.guide)) st.guide = ss && ss.guide ? clone(ss.guide) : [];
    if (!Array.isArray(st.aiFeatures)) st.aiFeatures = [];
    if (!Array.isArray(st.tasks)) st.tasks = [];
  });
  out.findings.forEach((f: Finding) => {
    if (!f.state) f.state = f.status === 'Resolved' ? 'verified' : f.status === 'In progress' ? 'assigned' : 'open';
    f.status = statusFor(f.state);
    if (f.assigneeId === undefined) f.assigneeId = null;
    if (!Array.isArray(f.observationIds)) f.observationIds = [];
    if (!Array.isArray(f.history)) f.history = [{ at: new Date().toISOString(), text: 'Imported from an earlier version' }];
    (['cause', 'due', 'assignNote', 'expected', 'change'] as const).forEach((k) => { if ((f as any)[k] == null) (f as any)[k] = ''; });
    if (f.target == null) f.target = 5;
    if (!f.baselineRound) f.baselineRound = 'r1';
    if (f.fixedIn === undefined) f.fixedIn = null;
  });
  return out;
}

/** Demo storage: edits live in this browser (localStorage). Sessions are code, not saved. */
export function createLocalRepository(): Repository {
  const read = (): Snapshot => {
    try { return normalize(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')); } catch { return defaultSnapshot(); }
  };
  const write = (s: Snapshot) => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...s, sessions: undefined })); } catch { /* storage full or unavailable */ }
  };
  return {
    kind: 'local',
    async load() { return read(); },
    async apply(_changes, snapshot) { write(snapshot); },
    async reset() { try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ } return defaultSnapshot(); },
  };
}
