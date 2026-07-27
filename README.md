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
- A free [Supabase](https://supabase.com) account (for production)
- **E2E testing only:** [Docker](https://docs.docker.com/desktop/) + [Supabase CLI](https://supabase.com/docs/guides/local-development/cli) for local Supabase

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
| `npm start` | Start production server (`next start -p 3001`) |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |
| `npm run test:watch` | Vitest in watch mode |
| `npm run test:e2e` | Run Playwright E2E tests |

## Testing

### Unit Tests (Vitest)

`tests/metrics.test.ts` exercises `computeMetrics()` — the pure function extracted to `src/lib/metrics.ts`. It runs with zero external dependencies (no Supabase, no DOM):

- **Total** — verifies `rows.length`
- **Active Interviews** — counts `status === "Interviewing"`
- **Offers** — counts `status === "Offer"`
- **Pending Follow-ups** — counts rows with a past/current follow-up date where status is neither Offer nor Rejected; asserts exclusions for empty-string dates, future dates, null dates, and Offer/Rejected status rows.

```bash
npm test
```

### End-to-End Tests (Playwright)

`tests/e2e/app.spec.ts` runs a single happy-path spec against a local Supabase instance: **login → create application → delete application**. It uses a seeded test user (`e2e@tracker.test` / `e2e-password`) and drives a real Chromium browser against the production build.

**Prerequisites (one-time):**

- [Docker](https://docs.docker.com/desktop/) running
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli) installed (`brew install supabase/tap/supabase` or `npm i -g supabase`)
- Playwright browsers installed: `npx playwright install chromium`

**Running E2E:**

```bash
# 1. Start Supabase local (Docker containers)
supabase start

# 2. Apply migrations and seed data (creates bucket, test user, sample row)
supabase db reset

# 3. Grab the local API keys
supabase status

# 4. Write them into .env.playwright (edit the two <KEY> placeholders)
#    Template: .env.playwright in repo root

# 5. Point Next.js at local Supabase for the E2E run
cp .env.playwright .env.production.local

# 6. Run the suite (builds + starts Next, then executes the spec)
npm run test:e2e

# 7. Clean up so .env.local (cloud) is the active config again
rm .env.production.local
```

The `playwright.config.ts` webServer auto-builds and starts the Next production server on `:3001`. The `.env.production.local` file (temporary) overrides `.env.local` so the build inlines the local Supabase URL into the client bundle. **Delete it after the run** — otherwise all subsequent `npm run dev` / `npm start` calls will target local instead of cloud Supabase.

**Seed data:** `supabase/seed.sql` creates the `job-documents` storage bucket, the E2E test user, and a sample application row. It runs automatically on `supabase db reset`.

**Gotcha — GoTrue NULL varchar:** The Supabase local auth schema has several nullable `varchar` columns (`confirmation_token`, `recovery_token`, etc.) that GoTrue scans as Go `string` — a NULL value crashes the auth endpoint with a 500. The seed explicitly sets these to `''` (empty string). If you edit the seed, keep all token columns non-NULL.

## Environment Variables

### Production / Development (`.env.local`)

| Variable | Scope | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + Server | Supabase anon public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Service role key for storage admin operations |
| `NEXT_PUBLIC_SITE_URL` | Browser + Server | OAuth redirect base URL |

### E2E Testing (`.env.playwright`)

| Variable | Scope | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser + Server | Local Supabase API (`http://127.0.0.1:54321`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser + Server | Local anon key from `supabase status` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Local service role key from `supabase status` |
| `NEXT_PUBLIC_SITE_URL` | Browser + Server | `http://localhost:3001` |
| `E2E_USER_EMAIL` | Playwright spec | `e2e@tracker.test` |
| `E2E_USER_PASSWORD` | Playwright spec | `e2e-password` |

The `.env.playwright` file is **not** loaded automatically by Next.js. For E2E runs, copy it to `.env.production.local` (which Next reads in production mode), run the suite, then delete it.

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
│   ├── metrics.ts           # Pure computeMetrics() — unit-testable metric counting
│   ├── storage.ts           # Upload helpers, orphan-clean
│   ├── validation.ts        # Zod schemas + shared types
│   └── utils.ts             # shadcn utility
├── proxy.ts                 # Auth guard → /dashboard protection
tests/
├── metrics.test.ts          # Vitest: 4 dashboard metric assertions
└── e2e/
    └── app.spec.ts          # Playwright: login → create → delete
vitest.config.ts             # Vitest config with @ alias
playwright.config.ts         # Playwright config (Chromium, webServer)
supabase/
├── config.toml              # Local Supabase project config
├── migrations/              # DB schema migrations
└── seed.sql                 # E2E seed: bucket, test user, sample row
.env.playwright              # E2E env template (local Supabase keys)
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
