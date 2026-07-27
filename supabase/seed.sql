-- Seed for E2E tests against Supabase local

-- 1. Create the storage bucket (normally done via dashboard; required for RLS policies)
insert into storage.buckets (id, name, public)
select 'job-documents', 'job-documents', false
where not exists (select 1 from storage.buckets where id = 'job-documents');

-- 2. Create a test user for E2E
--    email: e2e@tracker.test / password: e2e-password
--    GoTrue (Supabase Auth) scans confirmation_token as Go string — NULL → scan error.
--    All nullable varchar token columns must be set to '' to avoid the crash.
insert into auth.users (
  id,
  email,
  encrypted_password,
  email_confirmed_at,
  confirmation_token,
  confirmation_sent_at,
  recovery_token,
  recovery_sent_at,
  email_change_token_new,
  email_change,
  email_change_sent_at,
  email_change_token_current,
  phone_change_token,
  phone_change_sent_at,
  reauthentication_token,
  reauthentication_sent_at,
  role,
  aud,
  instance_id,
  created_at,
  updated_at,
  is_sso_user,
  is_anonymous,
  raw_app_meta_data,
  raw_user_meta_data
)
select
  '11111111-1111-1111-1111-111111111111',
  'e2e@tracker.test',
  crypt('e2e-password', gen_salt('bf')),
  now(),
  '',           -- confirmation_token (must be non-NULL for GoTrue)
  null,         -- confirmation_sent_at
  '',           -- recovery_token
  null,         -- recovery_sent_at
  '',           -- email_change_token_new
  '',           -- email_change
  null,         -- email_change_sent_at
  '',           -- email_change_token_current
  '',           -- phone_change_token
  null,         -- phone_change_sent_at
  '',           -- reauthentication_token
  null,         -- reauthentication_sent_at
  'authenticated',
  'authenticated',
  '00000000-0000-0000-0000-000000000000',
  now(),
  now(),
  false,        -- is_sso_user
  false,        -- is_anonymous
  '{}'::jsonb,  -- raw_app_meta_data
  '{}'::jsonb   -- raw_user_meta_data
where not exists (select 1 from auth.users where email = 'e2e@tracker.test');

-- 3. Seed a sample application for the test user (so the E2E spec can assert delete)
insert into public.applications (id, user_id, company, position_title, status, applied_date)
select
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111111',
  'Sample Corp',
  'Software Engineer',
  'Applied',
  current_date
where not exists (select 1 from public.applications where id = '22222222-2222-2222-2222-222222222222');
