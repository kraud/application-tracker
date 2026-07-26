# Architectural Design Document (ADD)

## 1. System Architecture Overview

The system uses a decoupled, full-stack architecture leveraging a **BaaS (Backend as a Service)** approach to minimize infrastructure overhead while demonstrating industry-standard concepts (JWT auth, RLS security, object storage, serverless API routes).

[ Next.js Frontend App ]  <--->  [ Supabase BaaS (Free Tier) ]

UI / Components                 - Postgres Database

Server Actions / API            - Supabase Auth (JWT)

Tailwind / shadcn/ui            - S3 Object Storage


## 2. Tech Stack Rationale

| Layer | Technology Selected | Market Relevance & Rationale |
| :--- | :--- | :--- |
| **Framework** | **Next.js 14+ (App Router)** | Top market demand for React full-stack architectures. |
| **Language** | **TypeScript** | Standard for modern front-end / full-stack development. |
| **Backend & DB** | **Supabase** | Free tier includes Postgres, Auth, and 1GB Storage. Demonstrates BaaS mastery. |
| **UI Library** | **shadcn/ui + Tailwind CSS** | Leading ecosystem for quick, modern UI building; highly compatible with AI generation tools. |
| **Deployment** | **Vercel** | Free-tier hosting with seamless Next.js deployment. |

---

## 3. Data Model & Schema (PostgreSQL)

```sql
-- Create ENUM for Application Status
CREATE TYPE application_status AS ENUM (
  'Wishlist', 
  'Applied', 
  'Interviewing', 
  'Offer', 
  'Rejected'
);

-- Applications Table
CREATE TABLE public.applications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  company TEXT NOT NULL,
  position_title TEXT NOT NULL,
  job_url TEXT,
  applied_date DATE DEFAULT CURRENT_DATE NOT NULL,
  status application_status DEFAULT 'Applied' NOT NULL,
  follow_up_date DATE,
  contact_name TEXT,
  contact_email TEXT,
  notes TEXT,
  cv_file_path TEXT,
  cover_letter_file_path TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Indexes for common query patterns
CREATE INDEX idx_applications_user_status ON public.applications (user_id, status);
CREATE INDEX idx_applications_user_follow_up ON public.applications (user_id, follow_up_date) WHERE follow_up_date IS NOT NULL;

-- Enable Row Level Security
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only access their own records
CREATE POLICY "Users access own applications" 
ON public.applications 
FOR ALL 
USING (auth.uid() = user_id);

-- updated_at trigger: automatically refreshes on every row update
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
```

## 4. Storage Architecture (Supabase Storage)

Bucket Name: `job-documents` (Private)

File Limits: MIME type `application/pdf`, max size 5MB.

Folder Pattern: `{user_id}/{application_id}/{document_type}.pdf`

Security: Supabase Storage RLS policies control access per-user at the bucket level.

```sql
-- Upload / overwrite own files (path top-level folder = user id)
CREATE POLICY "users write own docs" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'job-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Read own files
CREATE POLICY "users read own docs" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'job-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Delete own files
CREATE POLICY "users delete own docs" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'job-documents' AND (storage.foldername(name))[1] = auth.uid()::text
  );
```

**Orphan-clean cascade rule:** Supabase Storage has no built-in DB cascade. When an application is deleted, the delete server action performs orphan-clean by listing and removing all files under `{user_id}/{app_id}/` via the service-role admin client, then deletes the DB row. The user's own authed client can perform this removal because Storage RLS allows deletion of files under their own user-id folder; the service-role key is only needed when the server action must bulk-remove before the DB row is gone. Missing files are tolerated (idempotent delete).

## 5. Security & Auth Flow
Auth Engine: Supabase Auth using JWT tokens stored in HTTP-only cookies (via @supabase/ssr).

Access Control: PostgreSQL Row Level Security (RLS) protects database records and storage buckets directly at the database engine level.

---

## 6. Route Map

| Route | Visibility | Purpose |
| :--- | :--- | :--- |
| `/login` | Public | Root redirect target when unauthenticated. Sign-in / sign-up forms. |
| `/dashboard` | Auth-required | Canonical application root. Renders Metrics bar + Applications table + Form drawer. |
| `/auth/callback` | Public (route handler) | Exchanges OAuth code for session, then redirects to `/dashboard`. |

`middleware.ts` protects `/dashboard` (and any future `/dashboard/*` routes) and redirects unauthenticated users to `/login`.

---

## 7. Environment Variables

- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL (from Dashboard → Settings → API).
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon public key; safe in the browser.
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key; **server-only**. Used by the delete-orphan-clean server action to bulk-remove storage objects under a user's folder. **Never** prefixed `NEXT_PUBLIC_` and **never** imported in a Client Component.
- `NEXT_PUBLIC_SITE_URL` — OAuth redirect base URL, used as `${NEXT_PUBLIC_SITE_URL}/auth/callback`.

---

## 8. File-Access Contract

PDFs stored in the `job-documents` bucket are **private** — no public URLs. File access is mediated by a server action:

```ts
// lib/actions/applications.ts
export async function getSignedApplicationFile(
  id: string,
  kind: 'cv' | 'cover_letter'
): Promise<{ url: string }> {
  const supabase = createServerClient(/* ... */);
  const path = `${userId}/${id}/${kind}.pdf`;
  const { data } = await supabase.storage
    .from('job-documents')
    .createSignedUrl(path, 60); // 60-second TTL
  return { url: data.signedUrl };
}
```

The client opens the returned URL via `<a download>` for download or `<iframe>` for inline PDF preview. The 60s TTL is short enough that a leaked URL has minimal exposure but long enough for a single fetch.
