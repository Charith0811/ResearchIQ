-- ResearchIQ Migration 001: Auth Profiles, User-Owned Research Tables, and RLS Policies
-- Run this migration in the Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  default_depth text not null default 'standard' check (default_depth in ('quick', 'standard', 'deep')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Auto-create profile row on user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Research Sessions
create table if not exists public.research_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  query text not null,
  depth text not null check (depth in ('quick', 'standard', 'deep')),
  status text not null default 'completed' check (status in ('completed', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_research_sessions_user_id on public.research_sessions (user_id);
create index if not exists idx_research_sessions_created_at on public.research_sessions (created_at desc);

alter table public.research_sessions enable row level security;

drop policy if exists "Users can view own research sessions" on public.research_sessions;
create policy "Users can view own research sessions"
  on public.research_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own research sessions" on public.research_sessions;
create policy "Users can insert own research sessions"
  on public.research_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own research sessions" on public.research_sessions;
create policy "Users can update own research sessions"
  on public.research_sessions for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own research sessions" on public.research_sessions;
create policy "Users can delete own research sessions"
  on public.research_sessions for delete
  using (auth.uid() = user_id);

-- 3. Research Reports
create table if not exists public.research_reports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.research_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  sections jsonb not null default '[]'::jsonb,
  follow_up_questions jsonb not null default '[]'::jsonb,
  raw_markdown text,
  intelligence jsonb,
  is_saved boolean not null default false,
  is_public boolean not null default false,
  share_token text unique,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_reports_user_id on public.research_reports (user_id);
create index if not exists idx_research_reports_session_id on public.research_reports (session_id);
create index if not exists idx_research_reports_share_token on public.research_reports (share_token);

alter table public.research_reports enable row level security;

drop policy if exists "Users can view own reports or public shared reports" on public.research_reports;
create policy "Users can view own reports or public shared reports"
  on public.research_reports for select
  using (auth.uid() = user_id or is_public = true);

drop policy if exists "Users can insert own reports" on public.research_reports;
create policy "Users can insert own reports"
  on public.research_reports for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own reports" on public.research_reports;
create policy "Users can update own reports"
  on public.research_reports for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own reports" on public.research_reports;
create policy "Users can delete own reports"
  on public.research_reports for delete
  using (auth.uid() = user_id);

-- 4. Research Sources
create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.research_reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position integer not null,
  title text not null,
  domain text not null,
  url text not null,
  excerpt text,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_sources_report_id on public.research_sources (report_id);
create index if not exists idx_research_sources_user_id on public.research_sources (user_id);

alter table public.research_sources enable row level security;

drop policy if exists "Users can view sources for own or public reports" on public.research_sources;
create policy "Users can view sources for own or public reports"
  on public.research_sources for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.research_reports r
      where r.id = report_id and r.is_public = true
    )
  );

drop policy if exists "Users can insert own sources" on public.research_sources;
create policy "Users can insert own sources"
  on public.research_sources for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own sources" on public.research_sources;
create policy "Users can delete own sources"
  on public.research_sources for delete
  using (auth.uid() = user_id);

-- 5. Research Conversations (Follow-Up Assistant threads)
create table if not exists public.research_conversations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.research_reports (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  mode text check (mode in ('clarify', 'compare', 'deepen')),
  content text not null,
  evidence_origin text check (evidence_origin in ('newly_retrieved', 'session_context')),
  new_sources jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_research_conversations_report_id on public.research_conversations (report_id);
create index if not exists idx_research_conversations_user_id on public.research_conversations (user_id);

alter table public.research_conversations enable row level security;

drop policy if exists "Users can view own research conversations" on public.research_conversations;
create policy "Users can view own research conversations"
  on public.research_conversations for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own research conversations" on public.research_conversations;
create policy "Users can insert own research conversations"
  on public.research_conversations for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own research conversations" on public.research_conversations;
create policy "Users can delete own research conversations"
  on public.research_conversations for delete
  using (auth.uid() = user_id);
