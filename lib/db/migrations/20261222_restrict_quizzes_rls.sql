-- =================================================================
-- Migration: Restrict quizzes table to server-side / admin reads
-- =================================================================
-- Drops any existing policies (including UI-created public read policies)
-- so anonymous/non-admin clients cannot query raw question banks via anon key.
-- QuizFetcher reads quizzes server-side via service role (createAdminClient).

ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'quizzes'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.quizzes', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Admins can manage quizzes" ON public.quizzes FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
);

NOTIFY pgrst, 'reload schema';
