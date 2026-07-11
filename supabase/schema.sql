-- ============================================================================
-- Marion Hollins Invitational — Supabase schema
-- Run this in your Supabase project: SQL Editor → paste → Run.
-- ============================================================================

-- Teams (a foursome). All columns except id are optional so you can add data
-- incrementally as pairings firm up.
create table if not exists public.teams (
  id                uuid primary key default gen_random_uuid(),
  name              text,          -- optional team name / captain's name
  flight            int,           -- tournament flight: 1, 2, or 3
  horse_race_flight text,          -- 'green1' | 'green2' | 'combo'
  sort              int default 0, -- display order within a flight
  created_at        timestamptz default now()
);

-- Players on each team.
create table if not exists public.team_players (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid references public.teams(id) on delete cascade,
  name       text not null,
  is_member  boolean default false, -- true = Pasatiempo member, false = guest
  sort       int default 0
);

create index if not exists team_players_team_id_idx on public.team_players(team_id);

-- Security: the website reads this data server-side with the service_role key,
-- which BYPASSES Row Level Security. We enable RLS and add NO public policies,
-- so the anon/public key cannot read or write these tables. Manage rows via the
-- Supabase Table Editor or the SQL editor (both use the service role).
alter table public.teams enable row level security;
alter table public.team_players enable row level security;

-- ---------------------------------------------------------------------------
-- Example data (optional). Uncomment to see the Flights tab populate.
-- ---------------------------------------------------------------------------
-- with t as (
--   insert into public.teams (name, flight, horse_race_flight, sort)
--   values ('Team Hollins', 1, 'green1', 1)
--   returning id
-- )
-- insert into public.team_players (team_id, name, is_member, sort)
-- select id, x.name, x.is_member, x.sort from t, (values
--   ('Ann Campbell', true, 1),
--   ('Guest One', false, 2),
--   ('Guest Two', false, 3),
--   ('Guest Three', false, 4)
-- ) as x(name, is_member, sort);
