-- ============================================================
-- GitHub Repository Finder — Database Schema
-- ============================================================
-- This file documents the exact SQL used to create this
-- project's database structure in Supabase (PostgreSQL).
--
-- It is meant to be run ONCE, on a fresh/empty Supabase project,
-- to reproduce the full schema from scratch. Running it again on
-- a project that already has these tables will raise "already
-- exists" errors — that's expected and not a bug.
-- ============================================================


-- ------------------------------------------------------------
-- Table: search_history
-- Stores every repo search a user performs, so it can be shown
-- back to them and used for the stats dashboard.
-- ------------------------------------------------------------

create table search_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  language text not null,
  project_type text,
  repo_name text not null,
  repo_url text not null,
  repo_description text,
  repo_stars integer,
  viewed_at timestamptz default now()
);

-- Speeds up "get my history" queries, which always filter by user_id
create index search_history_user_id_idx on search_history(user_id);

-- Row Level Security: without this, anyone with the anon key could
-- read or write every user's history, not just their own.
alter table search_history enable row level security;

create policy "Users can view their own history"
  on search_history for select
  using (auth.uid() = user_id);

create policy "Users can insert their own history"
  on search_history for insert
  with check (auth.uid() = user_id);


-- ------------------------------------------------------------
-- Table: favorites
-- Stores repos a user has explicitly chosen to save.
-- ------------------------------------------------------------

create table favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  repo_name text not null,
  repo_url text not null,
  repo_description text,
  repo_stars integer,
  language text not null,
  project_type text not null,
  created_at timestamptz default now(),
  -- Prevents the same user from saving the same repo twice
  unique (user_id, repo_name)
);

create index favorites_user_id_idx on favorites(user_id);

alter table favorites enable row level security;

create policy "Users can view their own favorites"
  on favorites for select
  using (auth.uid() = user_id);

create policy "Users can insert their own favorites"
  on favorites for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own favorites"
  on favorites for delete
  using (auth.uid() = user_id);


-- ============================================================
-- End of schema
-- ============================================================