/** Domain model. These shapes are the contract with your backend (see docs/BACKEND.md and db/schema.sql). */

export type Method = 'interview' | 'unmoderated';
export type Severity = 'Low' | 'Medium' | 'High';
export type IssueState = 'open' | 'assigned' | 'fixed' | 'verified' | 'wontfix';
export type Cause = '' | 'design' | 'defect' | 'content' | 'unclear';
export type Role = 'Designer' | 'Developer';

/** One run of the install check: did the Usable script answer from this site? */
export interface InstallCheck { id: string; at: string; url: string; origin: string; status: 'installed' | 'wrong-project' | 'not-detected' | 'popup-blocked' | 'cancelled'; version?: string; foundProject?: string }
/** `scriptUrl` overrides where usable.js is served from (empty = this app). `checks` is the last few install checks. */
export interface Project { id: string; name: string; description: string; scriptUrl?: string; checks?: InstallCheck[] }
export interface Round { id: string; name: string; build: string }
export interface Task { id: string; title: string; scenario: string; success: string; minutes: number }
export interface GuideQuestion { id: string; text: string }
export interface GuideSection { id: string; title: string; questions: GuideQuestion[] }
export interface AiFeature { id: string; name: string; page: string; kind: string }

export interface Study {
  id: string; projectId: string; method: Method; name: string; environment: string; target: string; targetN: number;
  objective: string; questions: string; audience: string; duration: number; welcome: string; consent: string; thanks: string;
  status: string; rounds: Round[]; funnel: string[]; aiFeatures: AiFeature[]; tasks: Task[]; guide?: GuideSection[];
}

export interface SessionEvent { sec: number; type: string; page: string; label: string; x?: number; y?: number }
export interface AiInteraction {
  id: string; sec: number; feature: string; page: string; model: string; prompt: string; response: string;
  tIn: number; tOut: number; latencyMs: number; outcome: string; flags: string[]; rating: 'up' | 'down' | null;
  error: string | null; editRatio: number | null;
}
/** A recorded usability-test session. Read-only evidence. */
export interface Session {
  id: string; studyId: string; round: string; device: string; experience: string; duration: number;
  tasks: boolean[]; seq: number[]; comment: { task: number; text: string } | null;
  steps: { sec: number; page: string }[]; path: string[]; events: SessionEvent[];
  ai: AiInteraction[]; aiEnabled: boolean; aiReach: boolean;
}

export interface HistoryEntry { at: string; text: string }
export interface FixedIn { build: string; roundId: string | null; note: string; at: string }
export interface Finding {
  id: string; projectId: string; studyId: string | null; sessionId: string | null; sec: number | null; sourceKey?: string;
  theme: string; severity: Severity; status: string; state: IssueState; impact: number; frequency: number; confidence: number;
  title: string; detail: string; recommendation: string; cause: Cause; assigneeId: string | null; assignedAt?: string | null;
  due: string; assignNote: string; baselineRound: string; target: number; expected: string; change: string;
  fixedIn: FixedIn | null; resolution?: string; observationIds: string[]; insightId?: string; history: HistoryEntry[];
}
export interface Observation { id: string; studyId: string; refKind: 'interview' | 'session' | 'general'; refId: string; sec: number; tag: string; text: string; qid?: string }
export interface Insight { id: string; studyId: string; title: string; detail: string; confidence: 'Low' | 'Medium' | 'High'; observationIds: string[] }
export interface Participant { id: string; studyId: string; name: string; segment: string; status: string; notes: string }
export interface Interview {
  id: string; studyId: string; participantId: string; status: 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
  scheduledFor: string; link: string; consent: boolean; elapsed: number; timerStart: number | null; asked: Record<string, 1>; summary: string;
}
export interface TeamMember { id: string; name: string; role: Role }
export interface CohortFilters {
  devices?: string[]; experience?: string; outcome?: string; friction?: string; speed?: string; ease?: string; ai?: string;
  minDur?: number | string; maxDur?: number | string; reached?: string; exitedAt?: string; issue?: string; issueNot?: boolean;
}
export interface Cohort { id: string; projectId?: string; name: string; filters: CohortFilters; ai?: boolean }

export interface Settings { dismissed: Record<string, boolean>; aiPrices: { in: number; out: number } }
/** Everything the UI needs, loaded once from the repository. */
export interface Snapshot extends Settings {
  projects: Project[]; studies: Study[]; sessions: Session[]; findings: Finding[]; observations: Observation[];
  insights: Insight[]; participants: Participant[]; interviews: Interview[]; team: TeamMember[]; cohorts: Cohort[];
}
export type Collection = 'projects' | 'studies' | 'findings' | 'observations' | 'insights' | 'participants' | 'interviews' | 'team' | 'cohorts';

/** A pattern found automatically in session data (usability or AI). */
export interface DetectedIssue {
  key: string; type: string; typeLabel: string; theme: string; hint: string; studyId: string; page: string | null; taskTitle: string | null; label: string | null;
  title: string; affected: string[]; n: number; total: number; rate: number; evidence: { sessionId: string; sec: number; label: string }[];
  quotes: { sessionId: string; text: string; rating: number }[]; rule: string; impact: number; frequency: number; confidence: number; score: number;
  priority: number; severity: Severity; confLabel: string; concentrated: Concentration[]; detail: string;
}
export interface Concentration { dim: string; value: string; rateIn: number; rateOut: number; nIn: number; nOut: number }
export interface CohortMetrics { n: number; ok: number; att: number; comp: number; fr: number; success: number | null; completion: number | null; avgDur: number | null; friction: number | null; ease: number | null; topExit: { page: string; count: number } | null }
export interface MetricRow { def: { key: string; label: string; kind: string; better: string; notable: number }; a: number | null; b: number | null; delta: number | null; rel: number | null; notable: boolean; winner: 'a' | 'b' | null; locked?: boolean }
export interface RateResult { supported: boolean; k: number; n: number; ids: string[]; threshold?: number }
export interface VerifyResult { r1: number | null; r2: number | null; ci1: [number, number]; ci2: [number, number]; n1: number; n2: number; k1: number; k2: number; target: number | null; verdict: 'met' | 'improved' | 'nochange' | 'worse' | 'insufficient' | 'nobaseline'; strength: 'Clear' | 'Directional' | null; change: number | null }
