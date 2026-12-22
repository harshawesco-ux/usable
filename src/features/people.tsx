'use client';
import { Actions, Badge, Chip, DataTable, EmptyBox, LinkButton, Metric, Notice, PageHead, QSelect, Synth } from '@/components/ui';
import { E } from '@/lib/engines';
import { dur, fmtWhen, pct } from '@/lib/format';
import { FR, hasTele, isInterview } from '@/lib/model';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NoSessions, NotFound, RoundBar, useM } from './common';
import { SPage } from './frame';
import type { Participant, Study } from '@/lib/types';

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------------------------------------------------------- participants */
export function ParticipantsPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const status = (pt: Participant) => {
    const ivs = m.data.interviews.filter((i) => i.participantId === pt.id);
    if (ivs.some((i) => i.status === 'completed')) return 'Completed';
    if (ivs.some((i) => i.status === 'in-progress')) return 'In interview';
    if (ivs.some((i) => i.status === 'scheduled')) return 'Scheduled';
    return pt.status === 'Completed' || pt.status === 'Scheduled' ? 'Invited' : pt.status;
  };
  if (isInterview(st)) {
    const parts = m.partsOf(st.id), target = Number(st.targetN) || 0;
    return (
      <SPage>
        <PageHead eyebrow="STUDY / PARTICIPANTS" title="Participants" desc="The people you interview. Use short codes instead of full names where you can." actions={<Actions variant="page" items={[{ label: '+ Add participant', onClick: () => a.participantDialog(st.id), act: 'new-participant', actId: st.id }]} />} />
        <Notice warn>Participant details are saved in this browser only. Avoid entering sensitive personal information.</Notice>
        {target ? <><p className="muted">{parts.length} of {target} recruited · {parts.filter((x) => status(x) === 'Completed').length} interviewed</p><div className="progress"><span style={{ width: Math.min(100, pct(parts.length, target)) + '%' }} /></div></> : null}
        {parts.length ? (
          <DataTable head={['Participant', 'Who they are', 'Status', 'Interview', 'Actions']}>
            {parts.map((x) => {
              const iv = m.ivsOf(st.id).filter((i) => i.participantId === x.id).sort((p1, p2) => String(p2.scheduledFor).localeCompare(String(p1.scheduledFor)))[0];
              return (
                <tr key={x.id}><td><b>{x.name}</b></td><td>{x.segment || '—'}</td><td><Chip>{status(x)}</Chip></td><td>{iv ? fmtWhen(iv.scheduledFor) : <span className="muted">Not scheduled</span>}</td>
                  <td><Actions items={[iv ? { label: iv.status === 'completed' ? 'Open notes' : 'Open interview', href: ph(p.id, 'sessions/' + iv.id) } : { label: 'Schedule interview', onClick: () => a.interviewDialog(st.id, x.id), act: 'new-interview', actId: st.id },
                    { label: 'Edit participant', onClick: () => a.participantDialog(st.id, x), act: 'edit-participant', actId: x.id }, { label: 'Remove', onClick: () => a.deleteParticipant(x), danger: true, act: 'delete-participant', actId: x.id }]} /></td></tr>
              );
            })}
          </DataTable>
        ) : <EmptyBox title="No participants yet" actions={<button className="primary" onClick={() => a.participantDialog(st.id)}>+ Add the first participant</button>}>Add the people you plan to interview, then schedule a session with each.</EmptyBox>}
      </SPage>
    );
  }
  const tele = m.data.sessions.filter((s) => s.studyId === st.id);
  const by = (fn: (s: (typeof tele)[number]) => string) => { const g: Record<string, number> = {}; tele.forEach((s) => { const k = fn(s); g[k] = (g[k] || 0) + 1; }); return Object.keys(g).sort().map((k) => <tr key={k}><td>{k}</td><td>{g[k]}</td><td>{pct(g[k], tele.length)}%</td></tr>); };
  return (
    <SPage>
      <PageHead eyebrow="STUDY / PARTICIPANTS" title="Participants" desc="Who has taken part in this unmoderated study." />
      <Notice warn>Participant invitations and recruitment are not built in this prototype. The sessions below are synthetic demo data.</Notice>
      {tele.length ? (
        <>
          <div className="metrics"><Metric label="Sessions" value={tele.length} sub="Across all rounds" /><Metric label="Target" value={Number(st.targetN) || '—'} sub="Participants planned" /><Metric label="Rounds" value={m.roundsOf(st).length} sub={'Latest: ' + m.latestRound(st).name} /></div>
          <div className="two" style={{ marginTop: 20 }}>
            <section className="panel"><h2>By device</h2><table className="tbl"><thead><tr><th>Device</th><th>Sessions</th><th>Share</th></tr></thead><tbody>{by((s) => s.device)}</tbody></table></section>
            <section className="panel"><h2>By experience</h2><table className="tbl"><thead><tr><th>Experience</th><th>Sessions</th><th>Share</th></tr></thead><tbody>{by((s) => s.experience)}</tbody></table></section>
          </div>
        </>
      ) : <EmptyBox title="Nobody has taken part yet">Sessions appear here once participants complete the study.</EmptyBox>}
    </SPage>
  );
}

/* ---------------------------------------------------------------- sessions list */
export function SessionsPage() {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q, round } = useRoute();
  if (!p || !st) return <NotFound text="Study not found in this project" href="/" label="Back to projects" />;
  const iv = isInterview(st), ivs = m.ivsOf(st.id);
  return (
    <SPage>
      <PageHead eyebrow="STUDY / SESSIONS" title="Sessions" desc={iv ? 'Your interviews: schedule them, run them, and keep the notes.' : 'Participant sessions recorded in this study.'} actions={iv ? <Actions variant="page" items={[{ label: '+ Schedule interview', onClick: () => a.interviewDialog(st.id), act: 'new-interview', actId: st.id }]} /> : undefined} />
      {iv || ivs.length ? (
        <>
          <h2>Interviews</h2>
          {ivs.length ? (
            <DataTable head={['Participant', 'When', 'Status', 'Length', 'Notes', '']}>
              {ivs.slice().sort((x, y) => String(x.scheduledFor).localeCompare(String(y.scheduledFor))).map((v) => {
                const n = m.data.observations.filter((o) => o.refKind === 'interview' && o.refId === v.id).length;
                return <tr key={v.id}><td><b>{m.ivName(v)}</b></td><td>{fmtWhen(v.scheduledFor)}</td><td><Chip>{v.status === 'in-progress' ? 'In progress' : cap(v.status)}</Chip></td><td>{m.elapsed(v) ? dur(m.elapsed(v)) : '—'}</td><td>{n}</td>
                  <td><LinkButton href={ph(p.id, 'sessions/' + v.id)}>{v.status === 'completed' ? 'Open notes →' : v.status === 'scheduled' ? 'Start →' : 'Continue →'}</LinkButton></td></tr>;
              })}
            </DataTable>
          ) : <EmptyBox title="No interviews scheduled" actions={<LinkButton href={ph(p.id, 'participants', { study: st.id })}>Go to participants →</LinkButton>}>Add participants first, then schedule an interview with each.</EmptyBox>}
        </>
      ) : null}
      {hasTele(st) ? <>{iv ? <h2 style={{ marginTop: 28 }}>Recorded sessions</h2> : null}<RecordedSessions p={p} st={st} round={round} filter={q.f || 'all'} /></> : null}
    </SPage>
  );
}
function RecordedSessions({ p, st, round, filter }: { p: { id: string }; st: Study; round: string; filter: string }) {
  const m = useM(), { ph } = useRoute();
  const sc = m.scope(p.id, st.id, round);
  if (!sc.sessions.length) return <NoSessions p={p as never} sc={sc} />;
  const ctx = E.buildCtx([st], sc.sessions), stt = m.stats(sc.sessions), queue = E.reviewQueue(sc.sessions, ctx).slice(0, 3);
  const list = sc.sessions.filter((s) => filter === 'all' || (filter === 'friction' && m.hasFriction(s)) || (filter === 'incomplete' && s.tasks.some((t) => !t)));
  return (
    <>
      <RoundBar sc={sc} />
      <Synth text="Recorded sessions in this prototype are synthetic. Replay is a simulated player with no video or audio." />
      <div className="metrics"><Metric label="Sessions" value={stt.n} sub="In this view" /><Metric label="Task success" value={stt.rate == null ? '—' : stt.rate + '%'} sub={`${stt.ok} of ${stt.att} tasks`} /><Metric label="Avg duration" value={stt.avg == null ? '—' : dur(stt.avg)} /><Metric label="With friction" value={stt.fr} sub={pct(stt.fr, stt.n) + '% of sessions'} /></div>
      {queue.length ? <><h2 style={{ marginTop: 24 }}>Worth watching first</h2><p className="muted">Sessions with the most failed tasks, friction or very low ratings.</p>
        {queue.map((x) => <div className="row" key={x.session.id}><div><b>Session {x.session.id.toUpperCase()}</b><small>{x.reasons.join(' · ')}</small></div><LinkButton href={ph(p.id, 'sessions/' + x.session.id, { tab: 'replay', t: x.sec })}>Replay at first problem →</LinkButton></div>)}</> : null}
      <div className="toolbar" style={{ margin: '22px 0 12px' }}><h2 style={{ margin: 0 }}>All sessions</h2><div><QSelect id="sf" name="f" label="Filter" value={filter} options={[['all', 'All sessions'], ['friction', 'With friction signals'], ['incomplete', 'With failed tasks']]} /></div></div>
      {list.length ? (
        <DataTable head={['Session', 'Round', 'Device', 'Duration', 'Tasks', 'Friction', '']}>
          {list.map((s) => { const fr = s.events.filter((e) => FR.includes(e.type)).length; return (
            <tr key={s.id}><td><b>Session {s.id.toUpperCase()}</b></td><td>{(m.roundOf(st, s.round || 'r1') || { name: 'Round 1' }).name}</td><td>{s.device}</td><td>{dur(s.duration)}</td><td>{s.tasks.filter(Boolean).length}/{s.tasks.length}</td><td>{fr}</td>
              <td><LinkButton href={ph(p.id, 'sessions/' + s.id, { tab: 'replay' })}>Inspect →</LinkButton></td></tr>); })}
        </DataTable>
      ) : <EmptyBox title="No sessions match this filter">Change the filter.</EmptyBox>}
    </>
  );
}
void Badge;
