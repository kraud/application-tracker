# Implementation Contract

## 1. Pinned Major Versions

| Package | Version |
| :--- | :--- |
| `next` | `14.2.x` |
| `react` | `18.3.x` |
| `tailwindcss` | `3.4.x` |
| `@supabase/supabase-js` | `^2.45` |
| `@supabase/ssr` | `^0.5` |
| `@tanstack/react-table` | `^8.20` |
| `zod` | `^3.23` |
| `react-hook-form` | `^7.53` |
| `vitest` | `^2.1` |
| `@playwright/test` | `^1.49` |
| `shadcn/ui` | via `npx shadcn@latest init` |

Pin exact patch only when a lockfile exists; otherwise let npm resolve within these majors.

## 2. `.env.local` Literal Block

```env
# Supabase project URL (from Supabase Dashboard → Settings → API)
NEXT_PUBLIC_SUPABASE_URL=

# Supabase anon public key (browser-safe; from Supabase Dashboard → Settings → API)
NEXT_PUBLIC_SUPABASE_ANON_KEY=

# Supabase service role key (SERVER-ONLY — NEVER prefix NEXT_PUBLIC_ and NEVER import in a Client Component)
SUPABASE_SERVICE_ROLE_KEY=

# OAuth redirect base URL (used as `${NEXT_PUBLIC_SITE_URL}/auth/callback`)
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

## 3. Client / Server / Admin Split

| File | Client | Import |
| :--- | :--- | :--- |
| `lib/supabase/client.ts` | Browser | `createBrowserClient` from `@supabase/ssr` |
| `lib/supabase/server.ts` | Server Components / Server Actions | `createServerClient` from `@supabase/ssr`, reads `cookies()` |
| `lib/supabase/admin.ts` | Server-only (service-role) | `createClient` from `@supabase/supabase-js` with `SUPABASE_SERVICE_ROLE_KEY` |

**Rule:** A Client Component imports **only** `client.ts`. The admin client is used exclusively for storage orphan-clean in the delete server action; it is never exposed to the browser.

## 4. Folder Tree

```
src/app/(auth)/login/page.tsx
src/app/(app)/dashboard/page.tsx
src/app/(app)/layout.tsx          # auth guard + metrics + table shell
src/middleware.ts
src/app/auth/callback/route.ts     # exchanges code for session, redirects /dashboard
src/lib/supabase/client.ts
src/lib/supabase/server.ts
src/lib/supabase/admin.ts
src/lib/actions/applications.ts    # create / update / delete / getSignedUrl / metrics
src/lib/storage.ts                 # upload helpers, orphan-clean
src/lib/validation.ts              # zod schema mirroring ARCH §3 + status enum
src/components/applications/...
src/components/metrics/...
src/components/ui/                 # shadcn primitives
tests/metrics.test.ts
tests/e2e/app.spec.ts
```

## 5. Server-Action Signatures

### `createApplication(input: ApplicationInput): Promise<{ id: string }>`

Creates a row in `public.applications`, uploads any attached PDFs to `job-documents/{user_id}/{new_id}/`.

### `updateApplication(id: string, input: Partial<ApplicationInput>): Promise<void>`

Updates an existing row. The `updated_at` trigger fires automatically (ARCH §3).

### `deleteApplication(id: string): Promise<void>`

Orphan-cleans storage under `{user_id}/{id}/*` via the admin client, then deletes the DB row. Tolerates missing files. See §6 for the exact pseudo-code.

### `getSignedApplicationFile(id: string, kind: 'cv' | 'cover_letter'): Promise<{ url: string }>`

Returns a 60s signed URL for the PDF stored at `{user_id}/{id}/{kind}.pdf`. Client opens the returned URL via `<a download>` or `<iframe>` for preview.

### `getApplicationMetrics(): Promise<{ total: number; interviewing: number; offer: number; pendingFollowups: number }>`

Returns the four dashboard counts per GOALS UC-4.1 SQL definitions.

### `ApplicationInput` (zod-validated)

| Field | Type | Required | Notes |
| :--- | :--- | :--- | :--- |
| `company` | `string` | Yes | |
| `positionTitle` | `string` | Yes | |
| `jobUrl` | `string` | No | URL |
| `status` | `ApplicationStatus` | Yes | Enum: Wishlist, Applied, Interviewing, Offer, Rejected |
| `appliedDate` | `string` | No | YYYY-MM-DD; defaults to today |
| `followUpDate` | `string` | No | YYYY-MM-DD |
| `contactName` | `string` | No | |
| `contactEmail` | `string` | No | email format |
| `notes` | `string` | No | |
| `cvFile` | `File` | No | PDF ≤ 5MB |
| `coverLetterFile` | `File` | No | PDF ≤ 5MB |

## 6. Storage Orphan-Clean Spec

Pseudo-code for `deleteApplication`:

```ts
// 1. Remove storage files for this application
const { data } = await admin.storage.from('job-documents').list(`${userId}/${id}`);
if (data?.length) {
  await admin.storage.from('job-documents').remove(
    data.map(f => `${userId}/${id}/${f.name}`)
  );
}

// 2. Delete the DB row (RLS on the user's own authed server client)
await supabaseServer.from('applications').delete().eq('id', id);
```

- The `admin` client (service-role key) is used **only** for storage removal because Storage RLS cannot take an auth uid inside a server action when files must be removed regardless of any single caller.
- The admin client is never exposed to the browser.

The DB delete uses the user's own authed server client so DB-level RLS still applies.

## 7. Build & Done Checklist

- [ ] `npm run build` passes with zero TypeScript errors.
- [ ] `npm run test` (Vitest) — 4 metric tests pass.
- [ ] `npx playwright test` — single happy-path spec passes against a running `next dev` (or preview build).
- [ ] `/dashboard` shows 4 stat cards; counts match the SQL in GOALS UC-4.
- [ ] Sign up → create app with a ≤5MB PDF → row appears → reopen sees the PDF via signed URL → delete app → Supabase Storage folder for that `app_id` is now empty.
- [ ] Edit a row; `updated_at` advances (per ARCH §3 trigger).

## 8. Test Skeleton Contract

### `tests/metrics.test.ts` (Vitest)

Assert the four metric counts against an in-memory fixture set:

- **Total Applications** — all rows counted.
- **Active Interviews** — only `status = 'Interviewing'`.
- **Offers Received** — only `status = 'Offer'`.
- **Pending Follow-ups** — `follow_up_date <= today AND status NOT IN ('Offer','Rejected')`; verify that Offer and Rejected rows are excluded even when `follow_up_date` is set.

### `tests/e2e/app.spec.ts` (Playwright)

Single happy-path spec:

1. Login via seeded test user (`E2E_USER_EMAIL` / `E2E_USER_PASSWORD`).
2. Click "New Application" → fill the form → submit.
3. Assert the new row appears in the table.
4. Click Delete on the row → confirm → assert the row is gone.

**E2E environment:** Use Supabase **local** (`supabase start`) with a seeded test user. No Google OAuth (provider flows cannot be scripted headlessly on free tier). Playwright `webServer` config runs `next build && next start`.
