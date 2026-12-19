-- Run in Supabase SQL Editor on a new development project.
create extension if not exists pgcrypto;
create table if not exists public.organizations (id uuid primary key default gen_random_uuid(),name text not null check(char_length(name) between 2 and 80),created_at timestamptz not null default now());
create table if not exists public.memberships (organization_id uuid not null references public.organizations(id) on delete cascade,user_id uuid not null references auth.users(id) on delete cascade,role text not null default 'owner' check(role in ('owner','admin','researcher','viewer')),primary key(organization_id,user_id));
create table if not exists public.projects (id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,name text not null check(char_length(name) between 2 and 100),description text check(char_length(description)<=1000),created_at timestamptz not null default now());
create index if not exists projects_organization_idx on public.projects(organization_id);
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.projects enable row level security;
create policy "members view organizations" on public.organizations for select to authenticated using(exists(select 1 from public.memberships m where m.organization_id=id and m.user_id=(select auth.uid())));
create policy "members view memberships" on public.memberships for select to authenticated using(user_id=(select auth.uid()));
create policy "members view projects" on public.projects for select to authenticated using(exists(select 1 from public.memberships m where m.organization_id=projects.organization_id and m.user_id=(select auth.uid())));
create policy "editors create projects" on public.projects for insert to authenticated with check(exists(select 1 from public.memberships m where m.organization_id=projects.organization_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin','researcher')));
create or replace function public.create_organization(organization_name text) returns uuid language plpgsql security definer set search_path = '' as $$ declare new_id uuid; begin if auth.uid() is null then raise exception 'Not authenticated'; end if; if char_length(trim(organization_name)) not between 2 and 80 then raise exception 'Invalid organization name'; end if; insert into public.organizations(name) values(trim(organization_name)) returning id into new_id; insert into public.memberships(organization_id,user_id,role) values(new_id,auth.uid(),'owner'); return new_id; end; $$;
revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;
