# Tracker — Job Application Tracking System

A lightweight, production-grade Job Application Tracking System (JATS) built as a full-stack showcase. Track applications, monitor statuses, and attach tailored PDFs — all on free-tier infrastructure.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Backend & DB | Supabase (Postgres, Auth, Storage) |
| UI | shadcn/ui + Tailwind CSS v4 |
| Forms | react-hook-form + zod |
| Tables | @tanstack/react-table |
| Testing | Vitest + Playwright |
| Deployment | Vercel |

## Getting Started

### Prerequisites

- Node.js 18+
- A free [Supabase](https://supabase.com) account

### Setup

```bash
# Install dependencies
npm install

# Copy environment variables and fill in your Supabase project values
# (see .env.local — values from Supabase Dashboard → Settings → API)
cp .env.local.example .env.local  # or edit .env.local directly

# Run the SQL schema from .context/ARCHITECTURAL_DESIGN.md §3–§4
# in your Supabase SQL Editor

# Create the job-documents storage bucket (private) in Supabase

# Start the dev server
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). The root route redirects to `/dashboard` (authenticated users) or `/login`.

### Available Scripts

| Command | Description |
|---------|------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest (metric tests) |
| `npx playwright test` | Run Playwright E2E tests |

## Environment Variables

| Variable | Scope | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + Server | Supabase anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Service role key for storage admin operations |
| `NEXT_PUBLIC_SITE_URL` | Browser + Server | OAuth redirect base URL |

## Project Structure

```
src/
├── app/
│   ├── (auth)/login/        # Login page
│   ├── (app)/dashboard/     # Main dashboard
│   ├── auth/callback/       # OAuth callback handler
│   ├── layout.tsx           # Root layout
│   └── page.tsx             # Root redirect → /dashboard
├── components/
│   ├── ui/                  # shadcn/ui primitives
│   ├── applications/        # Application table, form, etc.
│   └── metrics/             # Dashboard metric cards
├── lib/
│   ├── supabase/            # Client, server, admin clients
│   ├── actions/             # Server actions (CRUD, metrics, file access)
│   ├── storage.ts           # Upload helpers, orphan-clean
│   ├── validation.ts        # Zod schemas
│   └── utils.ts             # shadcn utility
├── proxy.ts                 # Auth guard → /dashboard protection
tests/
├── metrics.test.ts          # Vitest: 4 dashboard metric counts
└── e2e/
    └── app.spec.ts          # Playwright: login → create → delete
```

## Documentation

Full architecture, roadmap, and implementation contract live in `.context/`:

- `ARCHITECTURAL_DESIGN.md` — Data model, storage policies, security, route map
- `GOALS_AND_USE_CASES.md` — Feature requirements and metric definitions
- `UI_DESIGN_SYSTEM.md` — Visual language and page layouts
- `DEVELOPMENT_ROADMAP.md` — Phased implementation plan
- `IMPLEMENTATION_CONTRACT.md` — Pinned versions, server-action signatures, build checklist

## Deploy

This project is designed for [Vercel](https://vercel.com) free-tier deployment. Set the four environment variables in your Vercel project settings and connect your Supabase project.
