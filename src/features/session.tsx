'use client';
import Link from '@/components/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Heatmap } from '@/components/charts';
import { Actions, Btn, EmptyBox, Field, LinkButton, Metric, Notice, PageHead, Panel, QSelect, SelectField, Tabs, Synth } from '@/components/ui';
import { AI } from '@/lib/engines';
import { clamp, dur, fmt, fmtHMS, fmtWhen, parseClock, secs } from '@/lib/format';
import { FR, TAGS } from '@/lib/model';
import type { Interview, Session } from '@/lib/types';
import { useRoute } from '@/lib/useRoute';
import { useActions } from './actions';
import { NotFound, useM } from './common';
import { SPage } from './frame';
import { IssueRow } from './issues';
import { NoteItem } from './obs';
import { OutcomeChip } from './aiparts';

export function SessionPage() {
  const m = useM(), { project: p, study: st, params } = useRoute();
  const id = params.sessionId || '';
  const iv = m.ivById(id), s = m.sessionById(id);
  if (p && st && iv && iv.studyId === st.id) return <InterviewPage iv={iv} />;
  if (!p || !st || !s || s.studyId !== st.id) return <NotFound text="Session not found in this study" href={p && st ? `/p/${p.id}/s/${st.id}/sessions` : '/'} label="Back to sessions" />;
  return <TeleSession s={s} />;
}

/* ---------------------------------------------------------------- recorded (synthetic) session */
function TeleSession({ s }: { s: Session }) {
  const m = useM(), a = useActions(), { project: p, study: st, ph, q } = useRoute();
  const tab = ['replay', 'heatmap', 'path', 'findings', 'ai'].includes(q.tab) ? q.tab : 'replay';
  const [pos, setPos] = useState(() => clamp(q.t, 0, s.duration, 0));
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setPos(clamp(q.t, 0, s.duration, 0)); setPlaying(false); }, [q.t, s.id, s.duration]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((x) => { if (x + 1 >= s.duration) { setPlaying(false); return s.duration; } return x + 1; }), 1000);
    return () => clearInterval(t);
  }, [playing, s.duration]);
  if (!p || !st) return null;
  const base = 'sessions/' + s.id, fr = s.events.filter((e) => FR.includes(e.type)).length;
  const cur = s.events.reduce((c, e) => (e.sec <= pos ? e : c), s.events[0]);
  const tabs: [string, string, string][] = [['replay', 'Replay & audio', ph(p.id, base, { tab: 'replay' })], ['heatmap', 'Heatmap', ph(p.id, base, { tab: 'heatmap' })], ['path', 'Path', ph(p.id, base, { tab: 'path' })]];
  if (s.aiEnabled) tabs.push(['ai', 'AI interactions', ph(p.id, base, { tab: 'ai' })]);
  tabs.push(['findings', 'Notes & issues', ph(p.id, base, { tab: 'findings' })]);
  let body;
  if (tab === 'replay') {
    body = (
      <div className="session-layout">
        <Panel>
          <h2>Replay · UI simulation</h2>
          <div className="player">
            <div className="player-screen"><span className="badge" id="frameTime">DEMO FRAME · {fmt(pos)}</span><h3 id="framePage">{cur.page}</h3><div className="mockbar" /><div className="mockbar short" /><p id="frameLabel">{cur.label}</p></div>
            <div className="player-controls"><button type="button" id="playBtn" onClick={() => setPlaying((x) => !x)}>{playing ? 'Pause' : 'Play'}</button>
              <input type="range" id="scrub" min={0} max={s.duration} value={pos} aria-label="Replay position" onChange={(e) => setPos(Number(e.target.value))} /><span id="timeLabel">{fmt(pos)} / {fmt(s.duration)}</span></div>
          </div>
          <p className="muted" style={{ fontSize: 12 }}>Simulated frames, not footage. Real replay needs consented screen capture and private media storage.</p>
          <h3>Audio · mock waveform</h3>
          <div className="waveform" aria-label="Illustrative audio waveform">{Array.from({ length: 56 }, (_, i) => <i key={i} style={{ height: 10 + ((i * 17 + i * i * 7) % 50) }} />)}</div>
          <p className="muted" style={{ fontSize: 12 }}>Decorative only. No audio or transcript exists.</p>
        </Panel>
        <Panel>
          <h2>Event timeline</h2>
          <div className="timeline">
            {s.events.map((e, i) => (
              <div key={i} className={'event' + (FR.includes(e.type) ? ' friction' : '') + (e === cur ? ' now' : '')}>
                <time>{fmt(e.sec)}</time><b>{e.label}</b><small className="muted">{e.type} · {e.page}</small>
                <Actions className="agroup" items={[{ label: 'Jump here', onClick: () => { setPos(e.sec); window.scrollTo({ top: 0, behavior: 'smooth' }); }, act: 'jump', actId: String(e.sec) },
                  { label: 'Add note', onClick: () => a.obsDialog(s.studyId, null, { refKind: 'session', refId: s.id, sec: e.sec }), act: 'obs-from-event', actId: s.id + ':' + e.sec },
                  { label: 'Record issue', onClick: () => a.issueDialog({ pid: p.id, studyId: s.studyId, sessionId: s.id, sec: e.sec }), act: 'finding-from-event', actId: s.id + ':' + e.sec }]} />
              </div>
            ))}
          </div>
        </Panel>
      </div>
    );
  } else if (tab === 'heatmap') {
    const pages = s.events.filter((e) => Number.isFinite(e.x)).map((e) => e.page).filter((v, i, arr) => arr.indexOf(v) === i), pg = pages.includes(q.page) ? q.page : pages[0];
    body = pages.length ? <Panel><div className="toolbar"><h2>This session on one page</h2><QSelect id="pg" name="page" value={pg} options={pages.map((x): [string, string] => [x, x])} /></div><Heatmap events={s.events.filter((e) => e.page === pg)} page={pg} /></Panel> : <EmptyBox title="No positional interactions in this session">Clicks with coordinates appear here.</EmptyBox>;
  } else if (tab === 'path') {
    body = <Panel><h2>Path through {st.name}</h2><div className="flow">{s.steps.map((x, i) => <span key={i} style={{ display: 'contents' }}>{i ? <span className="arrow">→</span> : null}<div className="node">{x.page}<small>{fmt(x.sec)}</small></div></span>)}</div>
      <p className="muted">For path comparison across sessions see <Link href={ph(p.id, 'analytics', { study: st.id, view: 'journeys' })}>Analytics → Journeys</Link>.</p></Panel>;
  } else if (tab === 'ai') {
    const mine = AI.flatten([s]);
    body = <Panel><h2>AI interactions in this session</h2>{mine.length ? mine.map((i) => (
      <div className="row" key={i.id}><div><b><Link href={ph(p.id, 'ai/' + i.id)}>{i.id.toUpperCase()}</Link></b> · {i.feature} <OutcomeChip o={i.outcome} /><small>{fmt(i.sec)} · {i.outcome === 'error' ? i.error : secs(i.latencyMs)} · {i.model}{i.flags.length ? ' · reported: ' + i.flags.join(', ') : ''}</small></div>
        <LinkButton href={ph(p.id, base, { tab: 'replay', t: i.sec })}>Jump to moment</LinkButton></div>
    )) : <EmptyBox title="No AI interactions in this session">{s.aiReach ? 'The participant reached an AI feature but did not use it.' : 'This session did not reach an AI feature.'}</EmptyBox>}</Panel>;
  } else {
    const notes = m.data.observations.filter((o) => o.refKind === 'session' && o.refId === s.id).sort((x, y) => (x.sec || 0) - (y.sec || 0)), linked = m.data.findings.filter((f) => f.sessionId === s.id);
    body = (
      <>
        <Panel><div className="toolbar"><h2>Your notes on this session</h2><Btn kind="secondary" onClick={() => a.obsDialog(s.studyId, null, { refKind: 'session', refId: s.id, sec: 0 })} act="obs-from-event" actId={s.id + ':0'}>+ Add note</Btn></div>
          {notes.length ? notes.map((o) => <NoteItem key={o.id} o={o} />) : <p className="muted">No notes yet. Add one at any moment in the replay.</p>}</Panel>
        <div style={{ height: 16 }} />
        <Panel><div className="toolbar"><h2>Issues linked to this session</h2><Btn onClick={() => a.issueDialog({ pid: p.id, studyId: s.studyId, sessionId: s.id })} act="finding-from-event" actId={s.id + ':'}>+ Record issue</Btn></div>
          {linked.length ? linked.map((f) => <IssueRow key={f.id} f={f} />) : <EmptyBox title="No findings linked yet">Create a finding from a timeline event on the Replay tab.</EmptyBox>}</Panel>
      </>
    );
  }
  return (
    <SPage>
      <PageHead eyebrow="SESSION" title={'Session ' + s.id.toUpperCase()} desc={`${st.name} · ${s.device} · ${dur(s.duration)}`} />
      <Synth text="No video, audio or real participant behavior exists in this prototype." />
      <div className="metrics"><Metric label="Task outcomes" value={s.tasks.filter(Boolean).length + '/' + s.tasks.length} sub="Completed tasks" /><Metric label="Duration" value={dur(s.duration)} /><Metric label="Friction signals" value={fr} sub="Rage, dead, backtrack" /><Metric label="Ended on" value={s.path[s.path.length - 1]} /></div>
      <Tabs items={tabs} active={tab} />
      {body}
    </SPage>
  );
}

/* ---------------------------------------------------------------- interview workspace */
function InterviewPage({ iv }: { iv: Interview }) {
  const m = useM(), a = useActions(), { project: p, study: st, ph } = useRoute();
  const [cur, setCur] = useState(''), [, force] = useState(0), atRef = useRef<HTMLInputElement>(null), textRef = useRef<HTMLTextAreaElement>(null);
  const running = !!iv.timerStart;
  useEffect(() => { if (!running) return; const t = setInterval(() => { force((n) => n + 1); if (atRef.current && document.activeElement !== atRef.current) atRef.current.value = fmt(m.elapsed(iv)); }, 1000); return () => clearInterval(t); }, [running, iv, m]);
  if (!p || !st) return null;
  const pt = m.partOf(iv.participantId), done = iv.status === 'completed', el = m.elapsed(iv), gq = (st.guide || []).flatMap((g) => g.questions), curQ = gq.find((x) => x.id === cur);
  const notes = m.data.observations.filter((o) => o.refKind === 'interview' && o.refId === iv.id).sort((x, y) => (x.sec || 0) - (y.sec || 0));
  const onNote = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget), text = String(fd.get('text') || '').trim(); if (!text) return;
    a.ivNote(iv, { text, tag: String(fd.get('tag') || 'Pain point'), at: parseClock(String(fd.get('at') || '')), qid: cur || undefined });
    e.currentTarget.reset(); if (atRef.current) atRef.current.value = fmt(m.elapsed(iv)); setTimeout(() => textRef.current && textRef.current.focus(), 0);
  };
  const startLabel = iv.status === 'in-progress' ? 'Resume' : 'Start interview';
  const items = done ? [{ label: 'Reopen interview', onClick: () => a.ivReopen(iv), act: 'iv-reopen' }]
    : running ? [{ label: 'Pause', onClick: () => a.ivPause(iv), act: 'iv-pause' }, { label: 'End interview', onClick: () => a.ivEnd(iv), act: 'iv-end' }]
    : [{ label: startLabel, onClick: () => a.ivStart(iv), disabled: !iv.consent, act: 'iv-start' }, ...(iv.status === 'in-progress' ? [{ label: 'End interview', onClick: () => a.ivEnd(iv), act: 'iv-end' }] : [])];
  return (
    <SPage>
      <PageHead eyebrow="INTERVIEW" title={'Interview with ' + (pt ? pt.name : 'participant')} desc={(pt && pt.segment ? pt.segment + ' · ' : '') + fmtWhen(iv.scheduledFor)} actions={<LinkButton href={ph(p.id, 'sessions', { study: st.id })}>← All sessions</LinkButton>} />
      <section className="panel ivbar">
        <div className="ivrow">
          <div><span className={'chip ' + (done ? 'ok' : running ? 'new' : '')}>{done ? 'Completed' : running ? 'In progress' : iv.status === 'in-progress' ? 'Paused' : 'Scheduled'}</span> <span className="clock" id="ivClock">{fmtHMS(el)}</span>
            {iv.link ? <> <a href={iv.link} target="_blank" rel="noopener noreferrer">Open the meeting ↗</a></> : null}</div>
          <div className="ivbtns"><Actions variant="page" items={items} /></div>
        </div>
        {done ? null : <label className="choice"><input type="checkbox" data-iv-consent={iv.id} checked={iv.consent} onChange={(e) => a.ivConsent(iv, e.target.checked)} /> The participant has agreed to take part and to notes being taken. <span className="muted">(Read the consent text from the plan first.)</span></label>}
        <p className="muted" style={{ fontSize: 12, margin: '6px 0 0' }}>Usable does not run or record the call. Hold the interview in your meeting tool and take notes here; the clock stamps each note.</p>
      </section>
      <div className="ivgrid">
        <Panel>
          <h2>Interview guide</h2>
          {(st.guide || []).length ? (st.guide || []).map((g) => (
            <div key={g.id}><h3 className="guidehead">{g.title}</h3>
              <ul className="guide">{g.questions.map((qq) => (
                <li key={qq.id} className={cur === qq.id ? 'cur' : ''}><label className="choice"><input type="checkbox" data-iv-asked={iv.id + ':' + qq.id} checked={!!(iv.asked && iv.asked[qq.id])} onChange={(e) => a.ivAsked(iv, qq.id, e.target.checked)} /> <span>{qq.text}</span></label>
                  <button type="button" className="link" data-act="iv-q" onClick={() => { setCur(qq.id); setTimeout(() => textRef.current && textRef.current.focus(), 0); }}>Note on this</button></li>
              ))}</ul></div>
          )) : <EmptyBox title="No guide yet" actions={<LinkButton href={ph(p.id, 'plan', { study: st.id, step: 1 })}>Open the guide →</LinkButton>}>Write your questions in the plan.</EmptyBox>}
        </Panel>
        <Panel>
          <h2>Notes <span className="cnt">{notes.length}</span></h2>
          <form data-form="ivnote" id="ivnote" onSubmit={onNote}>
            {curQ ? <p className="muted">Linked to: <b>{curQ.text}</b> <button type="button" className="link" data-act="iv-q" onClick={() => setCur('')}>Clear</button></p> : null}
            <div className="field"><label htmlFor="f-text">What did you see or hear?</label><textarea id="f-text" name="text" ref={textRef} required maxLength={1000} placeholder="A fact, a quote, a pain point…" /></div>
            <div className="notebar"><SelectField label="Tag" name="tag" options={TAGS.map((t): [string, string] => [t, t])} defaultValue="Pain point" />
              <div className="field"><label htmlFor="f-at">Time (mm:ss)</label><input id="f-at" name="at" ref={atRef} defaultValue={fmt(el)} pattern="\d{1,3}:[0-5]?\d" inputMode="numeric" maxLength={7} /></div>
              <button className="primary" type="submit">Add note</button></div>
          </form>
          {notes.length ? notes.map((o) => <NoteItem key={o.id} o={o} q={gq.find((x) => x.id === o.qid) || null} />) : <p className="muted">No notes yet. Add one as you listen.</p>}
        </Panel>
      </div>
      <Panel style={{ marginTop: 18 }}>
        <h2>Wrap-up</h2>
        <form data-form="ivsummary" onSubmit={(e) => { e.preventDefault(); a.ivSummary(iv, String(new FormData(e.currentTarget).get('summary') || '').trim()); }}>
          <Field textarea label="Key takeaways from this person" name="summary" maxLength={1500} defaultValue={iv.summary || ''} key={iv.id} /><div className="actions"><button className="primary" type="submit">Save takeaways</button></div>
        </form>
      </Panel>
    </SPage>
  );
}
void Notice;
