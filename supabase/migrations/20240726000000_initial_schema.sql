-- ============================================================================
-- Tracker: Full Schema Migration
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New Query)
-- ============================================================================

-- 1. Application Status Enum
CREATE TYPE application_status AS ENUM (
  'Wishlist',
  'Applied',
  'Interviewing',
  'Offer',
  'Rejected'
);

-- 2. Applications Table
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

-- 3. Indexes
CREATE INDEX idx_applications_user_status ON public.applications (user_id, status);
CREATE INDEX idx_applications_user_follow_up ON public.applications (user_id, follow_up_date)
  WHERE follow_up_date IS NOT NULL;

-- 4. Row Level Security
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users access own applications"
  ON public.applications
  FOR ALL
  USING (auth.uid() = user_id);

-- 5. updated_at Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 6. Storage Bucket RLS Policies
-- Run this AFTER creating the 'job-documents' bucket (private) in the dashboard
-- ============================================================================

-- Upload own files
CREATE POLICY "users write own docs" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'job-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Read own files
CREATE POLICY "users read own docs" ON storage.objects
  FOR SELECT TO authenticated USING (
    bucket_id = 'job-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Delete own files
CREATE POLICY "users delete own docs" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'job-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
