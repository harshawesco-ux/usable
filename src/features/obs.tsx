'use client';
import Link from '@/components/link';
import { Actions, Chip } from '@/components/ui';
import { fmt } from '@/lib/format';
import type { GuideQuestion, Observation } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { useM } from './common';

/** Where an observation came from, linked to the moment when it points at a session. */
export function ObsLink({ o }: { o: Observation }) {
  const m = useM(), { project: p, ph } = useRoute();
  if (!p) return null;
  const label = m.refLabel(o) + (o.refKind !== 'general' ? ' · ' + fmt(o.sec || 0) : '');
  if (o.refKind === 'interview') return <Link href={ph(p.id, 'sessions/' + o.refId)}>{label}</Link>;
  if (o.refKind === 'session') return <Link href={ph(p.id, 'sessions/' + o.refId, { tab: 'replay', t: o.sec })}>{label}</Link>;
  return <>{label}</>;
}

/** One note: tag, text, and its actions (record as issue, edit, delete). */
export function NoteItem({ o, q, showTime = true, showSource = false }: { o: Observation; q?: GuideQuestion | null; showTime?: boolean; showSource?: boolean }) {
  const m = useM(), a = useActions(), { project: p, ph } = useRoute();
  if (!p) return null;
  const linked = m.obsIssues(o);
  return (
    <div className="noteitem">
      <div className="notehead">
        {showTime ? <time>{fmt(o.sec || 0)}</time> : null}<Chip cls="tagchip">{o.tag}</Chip>
        {q ? <Chip>{q.text.length > 46 ? q.text.slice(0, 46) + '…' : q.text}</Chip> : null}
        {showSource ? <span className="muted"><ObsLink o={o} /></span> : null}
      </div>
      <p>{o.text}</p>
      <Actions className="noteact agroup" items={[
        linked.length ? { label: 'Issue recorded', href: ph(p.id, 'issues/' + linked[0].id) } : { label: 'Record as issue', onClick: () => a.issueFromObs(p.id, o), act: 'issue-from-obs', actId: o.id },
        { label: 'Edit', onClick: () => a.obsDialog(o.studyId, o), act: 'edit-obs', actId: o.id },
        { label: 'Delete', onClick: () => a.deleteObs(o), danger: true, act: 'delete-obs', actId: o.id },
      ]} />
    </div>
  );
}
