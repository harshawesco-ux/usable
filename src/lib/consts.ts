import { E, AI } from './engines';
import type { IssueState } from './types';

export const FR = ['rage', 'dead', 'backtrack'];
export const ALLTYPES: Record<string, { label: string; impact: number; theme: string; hint: string }> = { ...E.TYPES, ...AI.TYPES };
export const STATES: [IssueState, string][] = [['open', 'Open'], ['assigned', 'Assigned'], ['fixed', 'Fixed – to verify'], ['verified', 'Verified'], ['wontfix', 'Won’t fix']];
export const TAGS = ['Pain point', 'Need', 'Positive', 'Quote', 'Question', 'Idea', 'Behaviour'];
export const CAUSES: [string, string][] = [['', 'Not set'], ['design', 'Design problem'], ['defect', 'Defect (bug)'], ['content', 'Content or copy'], ['unclear', 'Unclear – needs more research']];
export const ROLES = ['Designer', 'Developer'] as const;
export const VERDICT: Record<string, [string, 'ok' | 'watch' | 'alert' | 'insufficient']> = {
  met: ['Meets target', 'ok'], improved: ['Improved', 'ok'], nochange: ['No clear change', 'watch'], worse: ['Worse', 'alert'], insufficient: ['Not enough sessions', 'insufficient'], nobaseline: ['No baseline occurrences', 'insufficient'],
};
