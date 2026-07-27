<!-- PRIMARY DESIGN SOURCE: prototype/job-tracker-dashboard.html -->
<!-- The prototype HTML is the authoritative UI reference. All UI work MUST match its layout, -->
<!-- spacing, typography, and component structure. UI_DESIGN_SYSTEM.md supplements, never overrides. -->
# Step-by-Step Implementation Roadmap

## Phase 0: Scaffold & Environment (~2 hours)

1. `git init` (repo is currently not versioned) and create the file tree from `IMPLEMENTATION_CONTRACT.md` §4 (folder tree) as empty files.
2. `npx create-next-app@latest tracker --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"`
3. `npx shadcn@latest init` and add components: `button input label select table dialog sheet dropdown-menu badge card sonner form`.
4. `npm i @supabase/supabase-js @supabase/ssr @tanstack/react-table zod react-hook-form @hookform/resolvers`
5. `npm i -D vitest @playwright/test`
6. Populate `lib/supabase/{client,server,admin}.ts` per `IMPLEMENTATION_CONTRACT.md` §3; `proxy.ts` protects `/dashboard`.
7. Write `.env.local` from `IMPLEMENTATION_CONTRACT.md` §2 (empty values until Supabase project exists).

## Phase 1: Supabase Setup (1-2 hours)

1. Create a free **Supabase** account and project.
2. Run the SQL in `ARCHITECTURAL_DESIGN.md` §3 + §4 (Storage policies) in the Supabase SQL Editor.
3. Create the `job-documents` **private** bucket in Supabase Storage.
4. **Enable the Google OAuth provider** in Supabase Dashboard → Auth → Providers (UC-1.1).

## Phase 2: Authentication & Layout (1 hour)

1. Build `/login` per `UI_DESIGN_SYSTEM.md` §2-A.
2. Build `/auth/callback/route.ts` (exchanges OAuth code for session → redirects `/dashboard`).
3. Build the dashboard shell (`/dashboard`) with navigation and theme setup per `UI_DESIGN_SYSTEM.md` §2-B.

## Phase 3: Core CRUD Implementation (2-3 hours)

1. Implement the server actions in `IMPLEMENTATION_CONTRACT.md` §5.
2. Integrate the data table with `@tanstack/react-table`.
3. Wire the shadcn `sheet` (right drawer) for the create/edit form per `UI_DESIGN_SYSTEM.md` §2-C.

## Phase 4: File Storage Integration (1-2 hours)

1. Add file upload inputs to the application form.
2. Implement PDF upload to Supabase Storage on submit.
3. Implement signed-URL download per `ARCHITECTURAL_DESIGN.md` §8.
4. Implement orphan-clean in delete per `IMPLEMENTATION_CONTRACT.md` §6.

## Phase 5: Testing, Polish & Deployment (1-2 hours)

1. Run the `IMPLEMENTATION_CONTRACT.md` §7 build checklist.
2. Write and run `tests/metrics.test.ts` (Vitest, 4 metric tests).
3. Write and run `tests/e2e/app.spec.ts` (Playwright happy-path E2E).
4. Deploy to Vercel free tier; set the four env vars (only `NEXT_PUBLIC_*` + `SUPABASE_SERVICE_ROLE_KEY` for server runtime) in Vercel project settings.
