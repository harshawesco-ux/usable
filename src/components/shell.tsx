'use client';
import Link from '@/components/link';
import { useEffect, type ReactNode } from 'react';
import { useActions } from '@/features/actions';
import { sum } from '@/lib/format';
import { causeLabel, type Model } from '@/lib/model';
import { useModel, useStore } from '@/lib/store';
import { useRoute } from '@/lib/useRoute';
import { Select } from './ui';

type Crumb = [string, string?];
const STUDY_LABEL: Record<string, string> = { plan: 'Plan', participants: 'Participants', sessions: 'Sessions', issues: 'Issues', resolutions: 'Resolutions' };
const INSIGHT_LABEL: Record<string, string> = { patterns: 'Patterns', feedback: 'Participant feedback', analytics: 'Analytics', cohorts: 'Cohorts', ai: 'AI observability' };

function crumbsFor(m: Model, parts: string[], ph: (pid: string, tab: string, q?: Record<string, string>) => string): Crumb[] {
  const home: Crumb = ['Projects', '/'];
  if (parts[0] !== 'p') return [['Projects']];
  const p = m.projectById(parts[1]); if (!p) return [home];
  const pc: Crumb = [p.name, '/p/' + p.id];
  const trunc = (t: string) => (t.length > 46 ? t.slice(0, 46) + '…' : t);
  if (parts[2] !== 's') {
    const tab = parts[2];
    if (!tab) return [home, [p.name]];
    if (tab === 'issues' && parts[3]) { const f = m.findingById(parts[3]), st = f && m.studyById(f.studyId); return [home, pc, ...(st ? [[st.name, ph(p.id, '', { study: st.id })] as Crumb] : []), ['Issues', ph(p.id, 'issues', st ? { study: st.id } : {})], [f ? trunc(f.title) : 'Issue']]; }
    return [home, pc, [({ issues: 'Issues', insights: 'Insights', reports: 'Reports', team: 'Team', install: 'Install script' } as Record<string, string>)[tab] || 'Overview']];
  }
  const st = m.studyById(parts[3]); if (!st) return [home, pc];
  const sc: Crumb = [st.name, ph(p.id, '', { study: st.id })];
  const tab = parts[4] || '', sub = parts[5], sub2 = parts[6];
  if (!tab) return [home, pc, [st.name]];
  if (tab === 'sessions' && sub) { const iv = m.ivById(sub); return [home, pc, sc, ['Sessions', ph(p.id, 'sessions', { study: st.id })], [iv ? 'Interview · ' + m.ivName(iv) : 'Session ' + sub.toUpperCase()]]; }
  if (tab === 'issues' && sub) { const f = m.findingById(sub); return [home, pc, sc, ['Issues', ph(p.id, 'issues', { study: st.id })], [f ? trunc(f.title) : 'Issue']]; }
  if (tab === 'insights') {
    if (!sub) return [home, pc, sc, ['Insights & observations']];
    if (sub === 'ai' && sub2) return [home, pc, sc, ['AI observability', ph(p.id, 'ai', { study: st.id })], ['Trace ' + sub2.toUpperCase()]];
    return [home, pc, sc, [INSIGHT_LABEL[sub] || 'Insights']];
  }
  return [home, pc, sc, [STUDY_LABEL[tab] || tab]];
}

function SideLink({ href, active, label, count, no }: { href: string; active: boolean; label: string; count?: number | null; no?: number }) {
  return (
    <Link href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
      <span>{no ? <i className="stepno">{no}</i> : null}{label}</span>{count ? <span className="cnt">{count}</span> : null}
    </Link>
  );
}
const Foot = ({ onReset, payloadEnabled }: { onReset?: () => void; payloadEnabled: boolean }) => (
  <p className="aside-note">{payloadEnabled ? <a href="/admin">Manage data in Payload</a> : onReset ? <>● Browser demo<br />Changes stay in this browser<br /><a href="/" onClick={(e) => { e.preventDefault(); if (window.confirm('Reset all demo changes?')) onReset(); }} style={{ color: '#007d13' }}>Reset demo data</a></> : 'Connected workspace'}</p>
);
const Brand = () => (
  <>
    <Link className="brand-logo" href="/" aria-label="Wesco, Usable home"><img src="/brand/Wesco_Horizontal_Logo_RGB.svg" alt="Wesco" width={120} height={39} /></Link>
    <div className="product"><span className="product-name">Usable</span><small>UX RESEARCH WORKSPACE</small></div>
  </>
);

function Sidebar({ m, payloadEnabled }: { m: Model; payloadEnabled: boolean }) {
  const { reset, kind } = useStore();
  const r = useRoute();
  const actions = useActions();
  const foot = <Foot onReset={kind === 'local' ? reset : undefined} payloadEnabled={payloadEnabled} />;
  const { project: p, study: st, ph, ctx, parts } = r;
  if (!p) return <><Brand /><nav aria-label="Primary"><Link className="active" href="/" aria-current="page"><span>Projects</span></Link></nav>{foot}</>;
  if (st) {
    const pr = m.progress(p, st, ph), cur = parts[4] || '', sid = { study: st.id };
    return (
      <>
        <Brand />
        <Link className="back" href={ph(p.id, '')}>← {p.name}</Link>
        <div className="sidestudy"><small>STUDY</small><b>{st.name}</b></div>
        <nav aria-label="Study steps">
          <SideLink href={ph(p.id, '', sid)} active={cur === ''} label="Overview" />
          <SideLink href={ph(p.id, 'plan', sid)} active={cur === 'plan'} label="Plan" no={1} />
          <SideLink href={ph(p.id, 'participants', sid)} active={cur === 'participants'} label="Participants" count={pr.parts || (pr.steps[1].count as number)} no={2} />
          <SideLink href={ph(p.id, 'sessions', sid)} active={cur === 'sessions'} label="Sessions" count={pr.sessions} no={3} />
          <SideLink href={ph(p.id, 'observations', sid)} active={cur === 'insights'} label="Insights & observations" count={pr.obs} no={4} />
          <SideLink href={ph(p.id, 'issues', sid)} active={cur === 'issues'} label="Issues" count={pr.open} no={5} />
          <SideLink href={ph(p.id, 'resolutions', sid)} active={cur === 'resolutions'} label="Resolutions" count={pr.toVerify} no={6} />
        </nav>
        {foot}
      </>
    );
  }
  const cur = parts[2] || '';
  const open = m.data.findings.filter((f) => f.projectId === p.id && f.state !== 'verified' && f.state !== 'wontfix').length;
  void ctx; void sum; void causeLabel;
  return (
    <>
      <Brand />
      <Link className="back" href="/">← All projects</Link>
      <div className="projbox"><label htmlFor="switch">PROJECT</label>
        <Select id="switch" name="switch" value={p.id} options={m.data.projects.map((x): [string, string] => [x.id, x.name])} onChange={(id) => r.go(ph(id, ''))} /></div>
      <nav aria-label="Project sections">
        <SideLink href={ph(p.id, '')} active={cur === ''} label="Overview" />
        <SideLink href={ph(p.id, 'issues')} active={cur === 'issues'} label="Issues" count={open} />
        <SideLink href={ph(p.id, 'insights')} active={cur === 'insights'} label="Insights across studies" />
        <SideLink href={ph(p.id, 'reports')} active={cur === 'reports'} label="Reports" />
        <SideLink href={ph(p.id, 'team')} active={cur === 'team'} label="Team" />
        <SideLink href={ph(p.id, 'install')} active={cur === 'install'} label="Install script" />
        <div className="navgroup">STUDIES</div>
        {m.studiesOf(p.id).map((x) => <SideLink key={x.id} href={ph(p.id, '', { study: x.id })} active={false} label={x.name} />)}
        <button type="button" className="navadd" onClick={() => actions.newStudy(p.id)}>+ New study</button>
      </nav>
      {foot}
    </>
  );
}

export function Shell({ children, payloadEnabled = false }: { children: ReactNode; payloadEnabled?: boolean }) {
  const { ready, error, kind } = useStore();
  const m = useModel();
  const r = useRoute();
  const crumbs = m ? crumbsFor(m, r.parts, r.ph) : [['Projects'] as Crumb];
  const last = crumbs[crumbs.length - 1][0];
  useEffect(() => { document.title = 'Usable | ' + last; }, [last]);
  return (
    <div className="app">
      <aside id="side">{m ? <Sidebar m={m} payloadEnabled={payloadEnabled} /> : <Brand />}</aside>
      <main>
        <header>
          <div className="crumbs" id="crumbs" role="navigation" aria-label="Breadcrumb">
            {crumbs.map((c, i) => <span key={i}>{i ? <span className="sep"> / </span> : null}{c[1] ? <Link href={c[1]}>{c[0]}</Link> : <span aria-current="page">{c[0]}</span>}</span>)}
          </div>
          <span className="pill">{payloadEnabled ? 'PAYLOAD WORKSPACE' : kind === 'local' ? 'DEMO · SYNTHETIC EVIDENCE' : 'CONNECTED WORKSPACE'}</span>
        </header>
        <section id="view" aria-live="polite">
          {ready ? children : error ? <div className="page"><div className="notice warning"><b>Could not load your workspace.</b> {error}</div>{payloadEnabled && <a className="btn" href="/admin">Open Payload admin</a>}</div> : <div className="page"><p className="muted">Loading…</p></div>}
        </section>
      </main>
    </div>
  );
}
