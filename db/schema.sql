-- PostgreSQL schema mirroring src/lib/types.ts. Ids are text so the app's own ids keep working.
-- Nested structures (rounds, tasks, guide, history, filters…) stay JSONB: the app reads and writes them whole.
create table if not exists projects      (id text primary key, name text not null, description text not null default '');
create table if not exists team          (id text primary key, name text not null, role text not null check (role in ('Designer','Developer')));
create table if not exists studies (
  id text primary key, project_id text not null references projects(id) on delete cascade,
  method text not null check (method in ('interview','unmoderated')), name text not null, environment text not null default '', target text not null default '', target_n int not null default 10,
  objective text not null default '', questions text not null default '', audience text not null default '', duration int not null default 20,
  welcome text not null default '', consent text not null default '', thanks text not null default '', status text not null default 'Planning',
  rounds jsonb not null default '[]', funnel jsonb not null default '[]', ai_features jsonb not null default '[]', tasks jsonb not null default '[]', guide jsonb not null default '[]');
create index if not exists studies_project_idx on studies(project_id);
create table if not exists participants (id text primary key, study_id text not null references studies(id) on delete cascade, name text not null, segment text not null default '', status text not null default 'Invited', notes text not null default '');
create table if not exists interviews (
  id text primary key, study_id text not null references studies(id) on delete cascade, participant_id text not null references participants(id) on delete cascade,
  status text not null check (status in ('scheduled','in-progress','completed','cancelled')), scheduled_for text not null default '', link text not null default '',
  consent boolean not null default false, elapsed int not null default 0, timer_start bigint, asked jsonb not null default '{}', summary text not null default '');
create table if not exists observations (id text primary key, study_id text not null references studies(id) on delete cascade, ref_kind text not null check (ref_kind in ('interview','session','general')), ref_id text not null default '', sec int not null default 0, tag text not null, text text not null, qid text);
create table if not exists insights (id text primary key, study_id text not null references studies(id) on delete cascade, title text not null, detail text not null default '', confidence text not null check (confidence in ('Low','Medium','High')), observation_ids jsonb not null default '[]');
create table if not exists findings (
  id text primary key, project_id text not null references projects(id) on delete cascade, study_id text references studies(id) on delete set null, session_id text, sec int, source_key text,
  theme text not null default '', severity text not null check (severity in ('Low','Medium','High')), status text not null default 'Open',
  state text not null check (state in ('open','assigned','fixed','verified','wontfix')), impact int not null default 2, frequency int not null default 2, confidence int not null default 2,
  title text not null, detail text not null default '', recommendation text not null default '', cause text not null default '', assignee_id text references team(id) on delete set null, assigned_at text,
  due text not null default '', assign_note text not null default '', baseline_round text not null default 'r1', target int not null default 5, expected text not null default '', change text not null default '',
  fixed_in jsonb, resolution text, observation_ids jsonb not null default '[]', insight_id text, history jsonb not null default '[]');
create index if not exists findings_project_idx on findings(project_id); create index if not exists findings_study_idx on findings(study_id);
create table if not exists cohorts (id text primary key, project_id text not null references projects(id) on delete cascade, name text not null, filters jsonb not null default '{}');
-- Read-only evidence. Interaction events and AI interactions are nested JSON (one session = one row).
create table if not exists sessions (
  id text primary key, study_id text not null references studies(id) on delete cascade, round text not null default 'r1', device text not null, experience text not null, duration int not null,
  tasks jsonb not null default '[]', seq jsonb not null default '[]', comment jsonb, steps jsonb not null default '[]', path jsonb not null default '[]', events jsonb not null default '[]',
  ai jsonb not null default '[]', ai_enabled boolean not null default false, ai_reach boolean not null default false);
create index if not exists sessions_study_idx on sessions(study_id);
-- Single-row settings
create table if not exists settings (id int primary key default 1 check (id = 1), dismissed jsonb not null default '{}', ai_prices jsonb not null default '{"in":2.5,"out":10}');
insert into settings (id) values (1) on conflict do nothing;

-- Raw event batches from the website snippet (public/usable.js). One row per POST /v1/events.
create table if not exists events (
  id bigserial primary key, received_at timestamptz not null default now(),
  project_key text not null, study_id text, session_id text, vw int, vh int, origin text, batch jsonb not null);
create index if not exists events_project_idx on events(project_key, received_at desc);
