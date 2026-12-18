CREATE TABLE public.resumes (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  id text NOT NULL,
  name text NOT NULL DEFAULT 'Untitled resume',
  data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX resumes_user_updated_idx ON public.resumes (user_id, updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.resumes TO authenticated;
GRANT ALL ON public.resumes TO service_role;

ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read their resumes" ON public.resumes
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners add their resumes" ON public.resumes
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners change their resumes" ON public.resumes
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners delete their resumes" ON public.resumes
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));