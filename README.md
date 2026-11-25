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

### Unit and component tests (Vitest)

No Supabase or running server needed.

```bash
npm test
```

| File | Covers |
|------|--------|
| `metrics.test.ts` | Dashboard metric counting |
| `companies.test.ts` | Unique company list |
| `cv-suggestions.test.ts` | Applying LaTeX CV suggestions |
| `save-application.test.ts` | Saving an application and its files, including partial failures |
| `use-status-change.test.tsx` | Pending status while a status change is saved |
| `data-table.test.tsx` | Opening the read-only view; saving indicator |
| `application-details-dialog.test.tsx` | Read-only view |
| `application-sheet.test.tsx` | Form while saving, after a failure, and with pre-filled values |

Component tests start with `// @vitest-environment jsdom`.

### End-to-end tests (Playwright)

`tests/e2e/` drives a real Chromium against the production build and a **local** Supabase. The suite refuses to start if the Supabase URL is not on this machine, because it deletes data.

| Spec | Covers |
|------|--------|
| `auth.setup.ts`, `auth.spec.ts` | Sign in; signed-out redirect |
| `applications.spec.ts` | Create with files, open file, edit, delete; filters and search |
| `details.spec.ts` | Read-only view and switching to edit |
| `saving.spec.ts` | Saving indicators and failed saves |
| `layout.spec.ts` | Long names, column and page width, form layout |
| `cvs.spec.ts` | CV library; custom CV wizard (mock suggestions) |

**One-time setup:** [Docker](https://docs.docker.com/desktop/), the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli), `npx playwright install chromium`, and a `.env.playwright` file in the repo root (see below).

```bash
supabase start               # local Supabase in Docker
supabase migration up --local # apply any new migrations
supabase status              # local API keys for .env.playwright

npm run test:e2e             # builds, starts the app on :3101, runs the specs
npx playwright show-report   # report of the last run
```

- The test run passes the local settings to the app itself, so `.env.local` stays untouched and `npm run dev` can keep running on `:3001`.
- The run builds into `.next` with the local settings. Run `npm run build` again before using `npm start`.
- Before each test, the rows and files of the test user are deleted. Other local users are not touched. The test user and storage bucket are created if missing.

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

Only the Playwright run reads `.env.playwright`; Next.js does not load it on its own.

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
├── *.test.ts(x)             # Vitest: unit and component tests
└── e2e/                     # Playwright specs and their support code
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
