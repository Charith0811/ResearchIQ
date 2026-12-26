# ResearchIQ — Hackathon Demonstration Guide (3-Minute Live Demo)

## 1. The Pitch (30 Seconds)
> "Standard AI chat tools often hallucinate citations or flatten complex debates into a single opinion. **ResearchIQ** is an AI-powered research intelligence platform built on the **You.com Research API** that investigates live web sources, separates confirmed findings from conflicting evidence and limitations, and links every inline citation directly to its original source."

---

## 2. Pre-Demo Checklist
1. Ensure the dev server is running (`npm run dev` at `http://localhost:3000`).
2. Confirm `YDC_API_KEY` is active by visiting `http://localhost:3000/settings` (shows **Configured** for You.com Research API).
3. Have one **Quick** query ready for fast live execution during the demo (e.g., *"What are the latest breakthroughs in fusion energy in 2026?"*).

---

## 3. Live Demo Walkthrough (2 Minutes)

### Step 1: Landing Page (`http://localhost:3000/`)
- Briefly highlight the problem & value proposition: **Multi-Source Web Synthesis**, **Conflicting Evidence Detection**, **Clickable Source Explorer**, and **Transparent Limitations**.
- Click **Start Researching** to enter the Dashboard.

### Step 2: Research Dashboard (`http://localhost:3000/dashboard`)
- Point out the **Research Statistics**, **Research Depth** selector (`Quick`, `Standard`, `Deep`), **Suggested Topics**, and **Recent Research History**.
- Click a suggested topic (or paste your live query), select **Quick** (for fast live demo turnaround), and click **Run Research**.

### Step 3: Research Workspace (`http://localhost:3000/workspace`)
- Show the **5-stage pipeline** tracking progress while `POST /api/research` queries You.com securely from the server.
- Once the report loads:
  1. Point out the **Live You.com Research** badge and domain/source metrics (`unique domains`, `total sources`, `cited in synthesis`).
  2. Scroll through the structured sections (*Executive Summary*, *Detailed Analysis*, *Conflicting Evidence & Nuances*, *Limitations & Evidence Scope*, *References*).
  3. **Click an inline citation** (e.g., `[1]` or `[2]`) and show it scroll to and highlight the exact source card in the **Source Explorer** on the right, complete with domain, excerpt, and external **Open** link.
  4. Show **Export PDF**, **Export .md**, and **Copy** (preserving source references), plus **Follow-Up Research Questions**.

### Step 4: History, Saved Reports & Settings (`/history`, `/saved`, `/settings`)
- Click **Save** on the report, open **Saved Reports** (`/saved`) to show it bookmarked, and open **Settings** (`/settings`) to show server-side API & Supabase status (no keys ever exposed to the browser).

---

## 4. Technical Highlights for Judges (30 Seconds)
- **Zero-Hallucination Citation Pipeline**: Server-side `POST /api/research` calls `https://api.you.com/v1/research` (`lite` / `standard` / `deep`), preserves exact returned `sources`, and never fabricates URLs or dates.
- **Security**: Input & payload-size validation (`16 KB` max), sliding-window rate limiting (`429` with `Retry-After`), `AbortController` timeouts, and strict server-only secrets (`YDC_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- **Modern Stack**: Next.js 16 (App Router + `proxy.ts`), TypeScript, Tailwind CSS v4, `@supabase/ssr`, and Vercel deployment readiness (`vercel.json`).
