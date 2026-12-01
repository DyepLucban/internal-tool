-- Client Project Tracker — demo schema.
-- Source of truth: docs/data-contract.md
--
-- Every table uses an integer identity primary key (`id`) and a separate,
-- unique public `uuid` column. Foreign keys and RPCs use the integer id.

-- ------------------------------------------------------------------ enum

create type project_status as enum (
  'planning',
  'in_progress',
  'on_hold',
  'completed'
);

-- ------------------------------------------------------------------ projects

create table if not exists projects (
  id          integer generated always as identity primary key,
  uuid        uuid not null unique default gen_random_uuid(),
  name        text not null,
  client      text not null,
  description text,
  deadline    date,
  status      project_status not null default 'planning',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ milestones

create table if not exists milestones (
  id integer generated always as identity primary key,
  uuid uuid not null unique default gen_random_uuid(),
  project_id integer not null references projects(id) on delete cascade,
  title text not null,
  due_date date,
  completed_at timestamptz
);

create index if not exists milestones_project_id_idx on milestones (project_id);

-- ------------------------------------------------------------------ status_events

create table if not exists status_events (
  id integer generated always as identity primary key,
  uuid uuid not null unique default gen_random_uuid(),
  project_id integer not null references projects(id),
  from_status text not null,
  to_status text not null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists status_events_project_id_idx on status_events (project_id);

-- ------------------------------------------------------------------ RLS (demo)

alter table projects enable row level security;
alter table milestones enable row level security;
alter table status_events enable row level security;

drop policy if exists "projects anon select" on projects;
create policy "projects anon select"
  on projects for select to anon
  using (true);

drop policy if exists "projects anon insert" on projects;
create policy "projects anon insert"
  on projects for insert to anon
  with check (true);

drop policy if exists "projects anon update" on projects;
create policy "projects anon update"
  on projects for update to anon
  using (true)
  with check (true);

drop policy if exists "milestones anon select" on milestones;
create policy "milestones anon select"
  on milestones for select to anon
  using (true);

drop policy if exists "milestones anon insert" on milestones;
create policy "milestones anon insert"
  on milestones for insert to anon
  with check (true);

drop policy if exists "milestones anon update" on milestones;
create policy "milestones anon update"
  on milestones for update to anon
  using (true)
  with check (true);

-- status_events is append-only: no UPDATE / DELETE policy is created, so the
-- anon role cannot modify or remove history once written.
drop policy if exists "status_events anon select" on status_events;
create policy "status_events anon select"
  on status_events for select to anon
  using (true);

drop policy if exists "status_events anon insert" on status_events;
create policy "status_events anon insert"
  on status_events for insert to anon
  with check (true);

-- ------------------------------------------------------------------ RPC

-- The previous (uuid-keyed) signature is dropped so re-running the migration
-- replaces it instead of creating an overload.
drop function if exists change_project_status(uuid, text, text);

create or replace function change_project_status(
  p_project_id integer,
  p_to_status text,
  p_note text
)
returns setof status_events
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from_status text;
  v_event status_events;
begin
  if p_to_status not in ('planning', 'in_progress', 'on_hold', 'completed') then
    raise exception 'Invalid status: %', p_to_status;
  end if;

  select p.status::text into v_from_status
  from projects p
  where p.id = p_project_id;

  if not found then
    raise exception 'Project not found: %', p_project_id::text;
  end if;

  if v_from_status = p_to_status then
    raise exception 'No status change: % -> %', v_from_status, p_to_status;
  end if;

  update projects
     set status = p_to_status::project_status,
         updated_at = now()
   where projects.id = p_project_id;

  insert into status_events (project_id, from_status, to_status, note, created_at)
  values (p_project_id, v_from_status, p_to_status, p_note, now())
  returning * into v_event;

  return next v_event;
  return;
end;
$$;
