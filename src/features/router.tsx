'use client';
import { Fragment, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AiPage, AiTracePage } from './ai';
import { AnalyticsPage } from './analytics';
import { NotFound } from './common';
import { CohortsPage } from './cohorts';
import { FeedbackPage, InsightsPage, ObservationsPage, PatternsPage } from './insights';
import { InstallPage } from './install';
import { IssuePage, IssuesPage } from './issues';
import { ParticipantsPage, SessionsPage } from './people';
import { HomePage, ProjectOverview, TeamPage } from './projects';
import { ReportsPage, ResolutionsPage } from './resolutions';
import { SessionPage } from './session';
import { PlanPage, PreviewPage, StudyOverview } from './study';

/**
 * The one place that decides which screen an address shows. Every address is served by a single Next.js route, so moving
 * between screens never waits on the server: only this component changes what it renders.
 *   /                                  projects
 *   /p/:project[/issues[/:id]|/insights|/reports|/team|/install]
 *   /p/:project/s/:study[/plan[/preview]|/participants|/sessions[/:id]|/issues[/:id]|/resolutions|/insights[/...]]
 */
function resolve(parts: string[]): ReactNode {
  const none = <NotFound text="Page not found" href="/" label="Back to projects" />;
  if (!parts.length) return <HomePage />;
  if (parts[0] !== 'p' || !parts[1]) return none;
  if (parts[2] !== 's') {
    const [, , tab, id, extra] = parts;
    if (!tab) return <ProjectOverview />;
    if (extra) return none;
    if (tab === 'issues') return id ? <IssuePage /> : <IssuesPage />;
    if (id) return none;
    if (tab === 'insights') return <InsightsPage />;
    if (tab === 'reports') return <ReportsPage />;
    if (tab === 'team') return <TeamPage />;
    if (tab === 'install') return <InstallPage />;
    return none;
  }
  if (!parts[3]) return none;
  const [, , , , tab, sub, sub2, more] = parts;
  if (more) return none;
  if (!tab) return <StudyOverview />;
  if (tab === 'plan') return !sub ? <PlanPage /> : sub === 'preview' && !sub2 ? <PreviewPage /> : none;
  if (sub2 && !(tab === 'insights' && sub === 'ai')) return none;
  if (tab === 'participants') return sub ? none : <ParticipantsPage />;
  if (tab === 'sessions') return sub ? <SessionPage /> : <SessionsPage />;
  if (tab === 'issues') return sub ? <IssuePage /> : <IssuesPage />;
  if (tab === 'resolutions') return sub ? none : <ResolutionsPage />;
  if (tab === 'insights') {
    if (!sub) return <ObservationsPage />;
    if (sub === 'patterns') return <PatternsPage />;
    if (sub === 'feedback') return <FeedbackPage />;
    if (sub === 'analytics') return <AnalyticsPage />;
    if (sub === 'cohorts') return <CohortsPage />;
    if (sub === 'ai') return sub2 ? <AiTracePage /> : <AiPage />;
  }
  return none;
}

export function AppRouter() {
  const pathname = usePathname() || '/';
  const parts = pathname.split('/').filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  // keyed by path: moving to another screen starts it fresh; changing only the filters (?query) keeps its state
  return <Fragment key={pathname}>{resolve(parts)}</Fragment>;
}
