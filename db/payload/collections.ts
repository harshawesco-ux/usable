import type { Access, CollectionConfig, Field, GlobalConfig } from 'payload';

/**
 * Payload collections that mirror src/lib/types.ts one-to-one, so the app's records go in and out unchanged.
 *  - Every collection uses the app's own string id as a custom `id` text field.
 *  - Links between records are plain text ids (studyId, projectId…), exactly as the app stores them.
 *  - Nested structures (rounds, tasks, guide, history…) are JSON fields: the app reads and writes them whole.
 * Access is "signed-in users only" by default. Log in once at /admin; the app then works with your session cookie.
 */
const signedIn: Access = ({ req }) => req.user?.collection === 'users';
const access = { read: signedIn, create: signedIn, update: signedIn, delete: signedIn };

const id: Field = { name: 'id', type: 'text', required: true, unique: true, index: true };
const t = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'text', ...extra }) as Field;
const area = (name: string): Field => ({ name, type: 'textarea' });
const num = (name: string, extra: Partial<Field> = {}): Field => ({ name, type: 'number', ...extra }) as Field;
const json = (name: string): Field => ({ name, type: 'json' });
const bool = (name: string): Field => ({ name, type: 'checkbox', defaultValue: false });
const pick = (name: string, options: string[], required = true): Field => ({ name, type: 'select', required, options });

export const Projects: CollectionConfig = { slug: 'projects', admin: { useAsTitle: 'name' }, access, fields: [id, t('name', { required: true }), area('description'), t('scriptUrl'), json('checks')] };
export const Team: CollectionConfig = { slug: 'team', admin: { useAsTitle: 'name' }, access, fields: [id, t('name', { required: true }), pick('role', ['Designer', 'Developer'])] };
export const Studies: CollectionConfig = {
  slug: 'studies', admin: { useAsTitle: 'name' }, access,
  fields: [id, t('projectId', { required: true, index: true }), pick('method', ['interview', 'unmoderated']), t('name', { required: true }), t('environment'), t('target'), num('targetN'), area('objective'), area('questions'), t('audience'), num('duration'),
    area('welcome'), area('consent'), area('thanks'), t('status'), json('rounds'), json('funnel'), json('aiFeatures'), json('tasks'), json('guide')],
};
export const Participants: CollectionConfig = { slug: 'participants', admin: { useAsTitle: 'name' }, access, fields: [id, t('studyId', { required: true, index: true }), t('name', { required: true }), t('segment'), t('status'), area('notes')] };
export const Interviews: CollectionConfig = {
  slug: 'interviews', access,
  fields: [id, t('studyId', { required: true, index: true }), t('participantId', { required: true }), pick('status', ['scheduled', 'in-progress', 'completed', 'cancelled']), t('scheduledFor'), t('link'), bool('consent'), num('elapsed'), num('timerStart'), json('asked'), area('summary')],
};
export const Observations: CollectionConfig = {
  slug: 'observations', access,
  fields: [id, t('studyId', { required: true, index: true }), pick('refKind', ['interview', 'session', 'general']), t('refId'), num('sec'), t('tag', { required: true }), area('text'), t('qid')],
};
export const Insights: CollectionConfig = { slug: 'insights', admin: { useAsTitle: 'title' }, access, fields: [id, t('studyId', { required: true, index: true }), t('title', { required: true }), area('detail'), pick('confidence', ['Low', 'Medium', 'High']), json('observationIds')] };
export const Findings: CollectionConfig = {
  slug: 'findings', admin: { useAsTitle: 'title' }, access,
  fields: [id, t('projectId', { required: true, index: true }), t('studyId', { index: true }), t('sessionId'), num('sec'), t('sourceKey'), t('theme'), pick('severity', ['Low', 'Medium', 'High']), t('status'), pick('state', ['open', 'assigned', 'fixed', 'verified', 'wontfix']),
    num('impact'), num('frequency'), num('confidence'), t('title', { required: true }), area('detail'), area('recommendation'), t('cause'), t('assigneeId'), t('assignedAt'), t('due'), area('assignNote'), t('baselineRound'), num('target'),
    area('expected'), area('change'), json('fixedIn'), area('resolution'), json('observationIds'), t('insightId'), json('history')],
};
export const Cohorts: CollectionConfig = { slug: 'cohorts', admin: { useAsTitle: 'name' }, access, fields: [id, t('projectId', { required: true, index: true }), t('name', { required: true }), json('filters')] };
/** Recorded sessions: evidence the app only reads. */
export const Sessions: CollectionConfig = {
  slug: 'sessions', access,
  fields: [id, t('studyId', { required: true, index: true }), t('round'), t('device'), t('experience'), num('duration'), json('tasks'), json('seq'), json('comment'), json('steps'), json('path'), json('events'), json('ai'), bool('aiEnabled'), bool('aiReach')],
};
export const Settings: GlobalConfig = { slug: 'usable-settings', access: { read: signedIn, update: signedIn }, fields: [json('dismissed'), json('aiPrices')] };

export const usableCollections: CollectionConfig[] = [Projects, Team, Studies, Participants, Interviews, Observations, Insights, Findings, Cohorts, Sessions];
/** The collection slugs the app is allowed to write through the adapter (sessions are read-only). */
export const WRITABLE = ['projects', 'studies', 'findings', 'observations', 'insights', 'participants', 'interviews', 'team', 'cohorts'] as const;
