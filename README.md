# ResearchIQ — AI-Powered Research Intelligence Platform

ResearchIQ investigates complex questions using the **You.com Research API**, synthesizes structured multi-section reports, surfaces conflicting evidence, and links every inline citation to its verified source in the **Source Explorer**.

## Features

- **Research Dashboard (`/dashboard`)**: Query input, `Quick` / `Standard` / `Deep` depth selector, suggested topics, research statistics, and recent history.
- **Research Workspace (`/workspace`)**: 5-stage pipeline indicator, structured report sections with evidence badges (`Confirmed Findings`, `Conflicting Claims`, `Unverified / Limitations`), clickable `[[1, 2]]` / `[1]` citations, **Source Explorer**, follow-up questions, report regeneration, and **Copy / Export .md / Export PDF**.
- **History & Saved Reports (`/history`, `/saved`)**: Searchable history, bookmarking, deletion, and shareable links (`/share/[token]`).
- **Settings (`/settings`)**: Default depth, export preferences, and live server-side API/database status.
- **Security**: Server-side `POST /api/research` route with input validation, 16 KB payload limit, rate limiting, and zero client exposure of `YDC_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY`.

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set `YDC_API_KEY` (and optionally Supabase variables):
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open [http://localhost:3000](http://localhost:3000).

## Supabase Auth & Database Setup

1. Create a Supabase project and run [supabase/migrations/001_auth_and_research_tables.sql](supabase/migrations/001_auth_and_research_tables.sql) in the Supabase SQL Editor to create `profiles`, `research_sessions`, `research_reports`, `research_sources`, and `research_conversations` with Row Level Security policies and auto-profile creation trigger.
2. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to `.env.local` or Vercel Environment Variables.
3. Session refresh and protected-route redirects (`/dashboard`, `/workspace`, `/history`, `/saved`, `/settings`) are handled by [src/proxy.ts](src/proxy.ts) (Next.js 16), and connectivity can be checked via `GET /api/supabase/health`.

## Vercel Deployment Checklist

1. Push the repository to GitHub/GitLab/Bitbucket (ensure `.env.local` is ignored by `.gitignore`).
2. Import the project into Vercel.
3. Configure Environment Variables in Vercel Project Settings (`YDC_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and optional `SUPABASE_SERVICE_ROLE_KEY`).
4. Deploy (`vercel.json` configures `maxDuration: 60` for `src/app/api/research/route.ts`).
