-- ResearchIQ Supabase PostgreSQL Schema & Row Level Security Policies
-- Run this in your Supabase SQL Editor to provision all required tables.

create extension if not exists "pgcrypto";

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  default_depth text not null default 'standard' check (default_depth in ('quick', 'standard', 'deep')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- 2. Research Sessions
create table if not exists public.research_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  client_key text,
  query text not null,
  depth text not null check (depth in ('quick', 'standard', 'deep')),
  status text not null default 'completed' check (status in ('completed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_research_sessions_user_id on public.research_sessions (user_id);
create index if not exists idx_research_sessions_created_at on public.research_sessions (created_at desc);

alter table public.research_sessions enable row level security;

create policy "Users can view own research sessions"
  on public.research_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own research sessions"
  on public.research_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own research sessions"
  on public.research_sessions for delete
  using (auth.uid() = user_id);

-- 3. Research Reports
create table if not exists public.research_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.research_sessions (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  title text not null,
  sections jsonb not null default '[]'::jsonb,
  follow_up_questions jsonb not null default '[]'::jsonb,
  raw_markdown text,
  is_public boolean not null default false,
  share_token text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_reports_session_id on public.research_reports (session_id);
create index if not exists idx_research_reports_share_token on public.research_reports (share_token);

alter table public.research_reports enable row level security;

create policy "Users can view own reports or public shared reports"
  on public.research_reports for select
  using (auth.uid() = user_id or is_public = true);

create policy "Users can insert own reports"
  on public.research_reports for insert
  with check (auth.uid() = user_id);

create policy "Users can update own reports"
  on public.research_reports for update
  using (auth.uid() = user_id);

create policy "Users can delete own reports"
  on public.research_reports for delete
  using (auth.uid() = user_id);

-- 4. Research Sources
create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.research_reports (id) on delete cascade,
  user_id uuid references auth.users (id) on delete cascade,
  position integer not null,
  title text not null,
  domain text not null,
  url text not null,
  excerpt text,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_sources_report_id on public.research_sources (report_id);

alter table public.research_sources enable row level security;

create policy "Users can view sources for own or public reports"
  on public.research_sources for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.research_reports r
      where r.id = report_id and r.is_public = true
    )
  );

create policy "Users can insert own sources"
  on public.research_sources for insert
  with check (auth.uid() = user_id);

-- 5. Saved Reports
create table if not exists public.saved_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  report_id uuid not null references public.research_reports (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, report_id)
);

create index if not exists idx_saved_reports_user_id on public.saved_reports (user_id);

alter table public.saved_reports enable row level security;

create policy "Users can view own saved reports"
  on public.saved_reports for select
  using (auth.uid() = user_id);

create policy "Users can insert own saved reports"
  on public.saved_reports for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own saved reports"
  on public.saved_reports for delete
  using (auth.uid() = user_id);
