'use client';
import { Actions, Badge, DataTable, EmptyBox, LinkButton, Metric, Page, PageHead, Notice } from '@/components/ui';
import { methodLabel, type Model } from '@/lib/model';
import { useRoute } from '@/lib/useRoute';
import type { Project, Study } from '@/lib/types';
import { useActions } from './actions';
import { NoStudies, NotFound, useM } from './common';
import { Btn } from '@/components/ui';
import Link from '@/components/link';

export function StepperMini({ pr }: { pr: ReturnType<Model['progress']> }) {
  return (
    <ol className="mini" aria-label="Progress">
      {pr.steps.map((s, i) => <li key={s.key} className={s.done ? 'done' : i === pr.current ? 'now' : ''} title={s.label + ': ' + s.sub}><span /><small>{s.label.split(' ')[0]}</small></li>)}
    </ol>
  );
}

export function HomePage() {
  const m = useM(), a = useActions(), { ph } = useRoute();
  return (
    <Page>
      <PageHead eyebrow="USABLE / PROJECTS" title="Projects" desc="Every study, session, analysis, finding and insight belongs to a project." actions={<Actions variant="page" items={[{ label: '+ New project', onClick: a.newProject, act: 'new-project' }]} />} />
      {m.data.projects.length ? (
        <div className="cards">
          {m.data.projects.map((p) => {
            const ss = m.studiesOf(p.id), ids = ss.map((s) => s.id), open = m.data.findings.filter((f) => f.projectId === p.id && f.status !== 'Resolved').length;
            return (
              <article className="card" key={p.id}>
                <Badge>{ss.length} stud{ss.length === 1 ? 'y' : 'ies'}</Badge><h3>{p.name}</h3><p>{p.description}</p>
                <div className="stat-line"><span>{m.data.sessions.filter((s) => ids.includes(s.studyId)).length} sessions</span><span>{open} open findings</span></div>
                <div className="linkrow"><LinkButton href={ph(p.id, '')}>Open project →</LinkButton></div>
              </article>
            );
          })}
        </div>
      ) : <EmptyBox title="No projects yet" actions={<Btn onClick={a.newProject}>+ New project</Btn>}>Create a project to start planning research.</EmptyBox>}
    </Page>
  );
}

export function StudyCard({ p, st }: { p: Project; st: Study }) {
  const m = useM(), { ph } = useRoute(), pr = m.progress(p, st, ph);
  return (
    <article className="card studycard">
      <Badge>{methodLabel(st)}</Badge>
      <h3><Link href={ph(p.id, '', { study: st.id })}>{st.name}</Link></h3>
      <p>{st.objective || 'No objective yet.'}</p>
      <StepperMini pr={pr} />
      <p className="nextline"><b>Next:</b> {pr.next.text}</p>
      <Actions className="linkrow" items={[{ label: pr.next.label, href: pr.next.href }, { label: 'Open study overview', href: ph(p.id, '', { study: st.id }) }, { label: 'Plan', href: ph(p.id, 'plan', { study: st.id }) }, { label: 'Sessions', href: ph(p.id, 'sessions', { study: st.id }) }, { label: 'Issues', href: ph(p.id, 'issues', { study: st.id }) }]} />
    </article>
  );
}

export function ProjectOverview() {
  const m = useM(), a = useActions(), { project: p, ph } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const ss = m.studiesOf(p.id), iss = m.data.findings.filter((f) => f.projectId === p.id);
  const open = iss.filter((f) => f.state !== 'verified' && f.state !== 'wontfix'), un = iss.filter((f) => f.state === 'open'), fx = iss.filter((f) => f.state === 'fixed');
  return (
    <Page>
      <PageHead eyebrow="PROJECT" title={p.name} desc={p.description} actions={<Actions variant="page" items={[{ label: '+ New study', onClick: () => a.newStudy(p.id), act: 'new-study', actId: p.id }]} />} />
      <div className="metrics"><Metric label="Studies" value={ss.length} sub="In this project" /><Metric label="Open issues" value={open.length} sub={iss.length + ' recorded'} /><Metric label="Not assigned" value={un.length} sub="Need an owner" /><Metric label="Fixes to verify" value={fx.length} sub="Reported fixed" /></div>
      <h2 style={{ marginTop: 28 }}>Studies</h2>
      {ss.length ? <div className="cards">{ss.map((st) => <StudyCard key={st.id} p={p} st={st} />)}</div> : <NoStudies p={p} />}
      <Actions className="linkrow" items={[{ label: 'All issues in this project →', href: ph(p.id, 'issues') }, { label: 'Insights across studies', href: ph(p.id, 'insights') }, { label: 'Reports', href: ph(p.id, 'reports') }, { label: 'Team', href: ph(p.id, 'team') }]} />
    </Page>
  );
}

export function TeamPage() {
  const m = useM(), a = useActions(), { project: p } = useRoute();
  if (!p) return <NotFound text="Project not found" href="/" label="Back to projects" />;
  const team = m.data.team;
  return (
    <Page>
      <PageHead eyebrow="PROJECT / TEAM" title="Team" desc="The designers and developers you can assign issues to." actions={<Actions variant="page" items={[{ label: '+ Add person', onClick: a.memberDialog, act: 'new-member' }]} />} />
      <Notice warn>This is a demo team. Replace it with your own. Usable records who owns each issue; it does not send notifications or sign anyone in.</Notice>
      {team.length ? (
        <DataTable head={['Name', 'Role', 'Issues owned', 'Fixes to verify', 'Actions']}>
          {team.map((t) => { const mine = m.data.findings.filter((f) => f.assigneeId === t.id); return (
            <tr key={t.id}><td><b>{t.name}</b></td><td>{t.role}</td><td>{mine.filter((f) => f.state === 'assigned' || f.state === 'fixed').length}</td><td>{mine.filter((f) => f.state === 'fixed').length}</td>
              <td><Actions menuOnly items={[{ label: 'Remove person', onClick: () => a.deleteMember(t.id), danger: true }]} /></td></tr>); })}
        </DataTable>
      ) : <EmptyBox title="No team members yet" actions={<Btn onClick={a.memberDialog}>+ Add person</Btn>}>Add a designer or a developer so you can assign issues.</EmptyBox>}
    </Page>
  );
}
