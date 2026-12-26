-- ResearchIQ Migration 002: Favorite Reports & Custom Report Titles
alter table public.research_reports
  add column if not exists is_favorite boolean not null default false;

create index if not exists idx_research_reports_is_favorite
  on public.research_reports (user_id, is_favorite);
