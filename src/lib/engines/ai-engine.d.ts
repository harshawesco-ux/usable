import type { AiInteraction, DetectedIssue, Session, Study } from '../types';
export type AiRow = AiInteraction & { sessionId: string; studyId: string; device: string; experience: string };
export interface AiSummary {
  n: number; outputs: number; counts: Record<string, number>; accept: number | null; asIs: number | null; edit: number | null; reject: number | null; regen: number | null; ignore: number | null;
  errorRate: number | null; p50: number | null; p95: number | null; flagged: number | null; flaggedN: number; ratedN: number; down: number; downRate: number | null;
  cost: number; costPerSession: number | null; costPerAccepted: number | null; tokensIn: number; tokensOut: number; sessionsReached: number; sessionsUsed: number; adoption: number | null;
}
export interface AiHealth { key: string; label: string; value: number | null; fmt: 'pct' | 'ms'; n: number; rule: string; status: 'ok' | 'watch' | 'alert' | 'insufficient' }
export const UsableAI: {
  OUTCOMES: string[]; USED: string[]; NOT_USED: string[]; RISK_FLAGS: string[]; SLOW_MS: number; DEFAULT_PRICES: { in: number; out: number };
  TYPES: Record<string, { label: string; impact: number; theme: string; hint: string }>; MIN_OUTPUTS: number;
  flatten(sessions: Session[]): AiRow[];
  findTrace(sessions: Session[], id: string): AiRow | null;
  cost(i: { tIn: number; tOut: number }, prices?: { in: number; out: number } | null): number;
  summary(list: AiRow[], sessions: Session[], prices?: { in: number; out: number } | null): AiSummary;
  health(sm: AiSummary): AiHealth[];
  byFeature(list: AiRow[]): { key: string; studyId: string; feature: string; page: string; n: number; outputs: number; accept: number | null; regen: number | null; errorRate: number | null; p50: number | null; flagged: number | null; downRate: number | null; ratedN: number }[];
  byModel(list: AiRow[], prices?: { in: number; out: number } | null): { model: string; n: number; outputs: number; accept: number | null; p50: number | null; p95: number | null; flagged: number | null; errorRate: number | null; cost: number; costPerAccepted: number | null }[];
  bySegment(list: AiRow[], dim: string): { value: string; n: number; outputs: number; accept: number | null; regen: number | null; flagged: number | null }[];
  latencyBuckets(list: AiRow[]): { label: string; n: number; share: number | null; accept: number | null }[];
  errorsByType(list: AiRow[]): { type: string; n: number }[];
  flagCounts(list: AiRow[]): { flag: string; n: number }[];
  trust(list: AiRow[]): { usedClean: number; usedFlagged: number; rejectedClean: number; rejectedFlagged: number; ignored: number };
  sessionHas(s: Session, kind: string): boolean;
  sessionGroup(s: Session): 'used' | 'tried' | 'none' | null;
  detectIssues(studies: Study[], sessions: Session[]): DetectedIssue[];
  pctile(vals: number[], p: number): number | null;
  isUsed(i: { outcome: string }): boolean;
};
