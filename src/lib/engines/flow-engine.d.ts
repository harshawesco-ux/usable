import type { RateResult, Session, Study, VerifyResult } from '../types';
export const UsableFlow: {
  MIN_N: number; CHANGE: number;
  wilson(k: number, n: number): [number, number];
  rate(key: string, sessions: Session[], study: Study | null, baseSessions?: Session[]): RateResult;
  verify(before: { k: number; n: number }, after: { k: number; n: number }, target: number | null): VerifyResult;
  exitPage(s: Session): string | null;
};
