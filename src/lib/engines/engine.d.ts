import type { Cohort, CohortFilters, CohortMetrics, Concentration, DetectedIssue, MetricRow, Session, Study } from '../types';
export interface EngineCtx { studies: Record<string, Study>; med: Record<string, number | null>; issueMap: Record<string, Record<string, 1>> }
export interface FeedbackItem { sessionId: string; studyId: string; taskTitle: string; rating: number | null; text: string; device: string; experience: string }
export interface ReviewItem { session: Session; score: number; reasons: string[]; sec: number }
export const UsableEngine: {
  TYPES: Record<string, { label: string; impact: number; theme: string; hint: string }>;
  BUILTINS: Cohort[];
  METRICS: { key: string; label: string; kind: string; better: string; notable: number }[];
  DIMS: Record<string, { label: string }>;
  MIN_SESSIONS: number;
  buildCtx(studies: Study[], sessions: Session[]): EngineCtx;
  attrs(s: Session, ctx: EngineCtx): Record<string, unknown>;
  detectIssues(studies: Study[], sessions: Session[]): DetectedIssue[];
  issueSessionMap(issues: DetectedIssue[]): Record<string, Record<string, 1>>;
  matches(s: Session, f: CohortFilters, ctx: EngineCtx): boolean;
  describe(f: CohortFilters, issuesByKey?: Record<string, DetectedIssue>): string;
  metrics(list: Session[]): CohortMetrics;
  compare(a: CohortMetrics, b: CohortMetrics): MetricRow[];
  segmentValue(s: Session, dim: string, ctx: EngineCtx): string;
  reviewQueue(list: Session[], ctx: EngineCtx): ReviewItem[];
  feedback(list: Session[], studies: Record<string, Study>): FeedbackItem[];
  topTerms(items: { text: string }[], limit?: number): [string, number][];
  hasFriction(s: Session): boolean;
  exitPageOf(s: Session): string | null;
  median(a: number[]): number | null;
  mean(a: number[]): number | null;
  concentration(affected: Record<string, 1>, list: Session[]): Concentration[];
};
