import { Chip } from '@/components/ui';
export const AI_LABEL: Record<string, string> = { accepted: 'Used as-is', edited: 'Used after edits', rejected: 'Dismissed', regenerated: 'Regenerated', ignored: 'Ignored', error: 'Error' };
export const AI_DESC: Record<string, string> = { accepted: 'The participant used the output as it was.', edited: 'The participant used the output after changing it.', rejected: 'The participant dismissed the output.', regenerated: 'The participant asked the AI to try again.', ignored: 'The participant did not act on the output.', error: 'The AI call failed, so no output was shown.' };
export const AI_ORDER = ['accepted', 'edited', 'rejected', 'regenerated', 'ignored', 'error'];
export const OutcomeChip = ({ o }: { o: string }) => <Chip cls={'out-' + o}>{AI_LABEL[o] || o}</Chip>;
export const StatusChip = ({ s }: { s: string }) => <Chip cls={'st-' + s}>{({ ok: 'OK', watch: 'Watch', alert: 'Alert', insufficient: 'Not enough data' } as Record<string, string>)[s]}</Chip>;

import { AI } from '@/lib/engines';
import type { Session } from '@/lib/types';
/** AI interactions inside a set of sessions (only studies that declare AI features). */
export function aiScope(sessions: Session[], prices: { in: number; out: number }) {
  const ss = sessions.filter((s) => s.aiEnabled), ints = AI.flatten(ss);
  return { sessions: ss, ints, sm: AI.summary(ints, ss, prices) };
}
