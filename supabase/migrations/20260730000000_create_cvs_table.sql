-- ============================================================================
-- CV Library: reusable CV table
-- ============================================================================

CREATE TYPE cv_format AS ENUM ('pdf', 'latex');

CREATE TABLE public.cvs (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title       TEXT NOT NULL,
  format      cv_format NOT NULL,
  file_path   TEXT NOT NULL,           -- storage object path under user_id/
  source      TEXT,                     -- LaTeX source text (NULL for pdf-format rows)
  created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_cvs_user ON public.cvs (user_id);

ALTER TABLE public.cvs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users access own cvs"
  ON public.cvs FOR ALL
  USING (auth.uid() = user_id);

-- updated_at trigger reuses the existing public.set_updated_at() function
CREATE TRIGGER cvs_set_updated_at
  BEFORE UPDATE ON public.cvs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
