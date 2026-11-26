# Database Backup Notes

## Backup of 2026-11-24 (safety net)

Manual snapshot of the production Supabase project, taken before further changes.

- **Location:** `~/tracker-backup/` (outside the repo on purpose; contains personal data and auth hashes, never commit it)
- **Files:**
  - `schema.sql`: `public.applications`, `public.cvs`, 2 RLS policies
  - `data.sql`: row data via `COPY` (applications: 96, cvs: 6, auth.users: 2, storage.objects metadata: 123)
- **Command used** (run from outside the repo, because the repo's `supabase/config.toml` makes CLI v3.4.0 fail on the unsupported `inbucket` key):
  ```bash
  npx supabase db dump --remote "<connection string>" -f schema.sql
  npx supabase db dump --remote "<connection string>" -f data.sql --data-only --use-copy
  ```
- **Not included:**
  - The actual files in Supabase Storage (CV PDFs/LaTeX). Only their metadata rows are in `data.sql`. Download the bucket separately (dashboard -> Storage, or a script using the service-role key).
  - RLS policies on `storage.objects` (the storage schema is dumped data-only). Check `supabase/migrations/`.

## How the app connects

The app only uses the Supabase API keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`). It never uses the Postgres password, so resetting the DB password does not affect the live Vercel site.

## Restoring

These steps have **not been tested** against this backup. Loading the `storage.objects` metadata rows may conflict with re-uploading the same files.

Restore into a fresh Supabase project (it creates the `auth`/`storage` tables itself):

1. Apply `schema.sql` (or `supabase/migrations/`) to the new database.
2. Load `data.sql` with `psql "<connection string>" -f data.sql`.
3. Re-upload the Storage files and confirm bucket policies.

## Where to keep the DB password

Not in this repo. Store it in a password manager. If lost, reset it in Supabase -> Project Settings -> Database.
