-- Job Tracking Board schema, RLS policies, indexes, and private attachment storage bucket.

CREATE TABLE public.job_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#6366F1',
  position integer NOT NULL DEFAULT 0,
  is_applied_stage boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_stages_user_pos_idx ON public.job_stages (user_id, position ASC);

CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  stage_id uuid NOT NULL REFERENCES public.job_stages(id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  title text NOT NULL,
  company text NOT NULL,
  location text NOT NULL DEFAULT '',
  work_mode text NOT NULL DEFAULT 'unspecified' CHECK (work_mode IN ('unspecified', 'remote', 'hybrid', 'onsite')),
  job_type text NOT NULL DEFAULT 'full_time' CHECK (job_type IN ('full_time', 'part_time', 'contract', 'internship', 'freelance', 'other')),
  source_url text NOT NULL DEFAULT '',
  source_name text NOT NULL DEFAULT '',
  date_posted date,
  date_applied date,
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  description text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  archived_at timestamptz,
  -- Reserved for future reminder features without building them now.
  next_follow_up_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX jobs_user_stage_pos_idx ON public.jobs (user_id, stage_id, position ASC) WHERE archived_at IS NULL;
CREATE INDEX jobs_user_archived_idx ON public.jobs (user_id, archived_at DESC) WHERE archived_at IS NOT NULL;
CREATE INDEX jobs_user_company_title_idx ON public.jobs (user_id, lower(company), lower(title));

CREATE TABLE public.job_resume_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  resume_id text NOT NULL,
  resume_name text NOT NULL,
  resume_revision integer NOT NULL DEFAULT 1,
  snapshot_data jsonb NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_resume_snapshots_job_idx ON public.job_resume_snapshots (job_id, captured_at DESC);
CREATE INDEX job_resume_snapshots_user_resume_idx ON public.job_resume_snapshots (user_id, resume_id);

CREATE TABLE public.job_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  linkedin_url text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  last_contacted_at date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_contacts_job_idx ON public.job_contacts (job_id, created_at ASC);

CREATE TABLE public.job_interview_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  round_type text NOT NULL,
  scheduled_at timestamptz,
  interviewer text NOT NULL DEFAULT '',
  format_or_link text NOT NULL DEFAULT '',
  prep_notes text NOT NULL DEFAULT '',
  questions_asked text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending', 'passed', 'rejected', 'cancelled', 'rescheduled')),
  follow_up_notes text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_interview_rounds_job_idx ON public.job_interview_rounds (job_id, position ASC, scheduled_at ASC);

CREATE TABLE public.job_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL UNIQUE REFERENCES public.jobs(id) ON DELETE CASCADE,
  posted_salary_min numeric,
  posted_salary_max numeric,
  expected_salary numeric,
  offered_base numeric,
  offered_bonus numeric,
  offered_equity text NOT NULL DEFAULT '',
  offered_benefits text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'USD',
  response_deadline date,
  negotiation_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.job_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  storage_path text NOT NULL UNIQUE,
  category text NOT NULL DEFAULT 'other' CHECK (category IN ('cover_letter', 'offer_letter', 'portfolio', 'assignment', 'other')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_attachments_job_idx ON public.job_attachments (job_id, created_at DESC);
CREATE INDEX job_attachments_user_idx ON public.job_attachments (user_id);

CREATE TABLE public.job_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  summary text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_activity_events_job_idx ON public.job_activity_events (job_id, created_at DESC);

CREATE TABLE public.job_url_fetch_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX job_url_fetch_logs_user_created_idx ON public.job_url_fetch_logs (user_id, created_at DESC);

-- Grants & Row-Level Security
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'job_stages',
    'jobs',
    'job_resume_snapshots',
    'job_contacts',
    'job_interview_rounds',
    'job_offers',
    'job_attachments',
    'job_activity_events',
    'job_url_fetch_logs'
  ]
  LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);
    EXECUTE format('GRANT ALL ON public.%I TO service_role;', tbl);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    EXECUTE format(
      'CREATE POLICY "Owners read %I" ON public.%I FOR SELECT TO authenticated USING (user_id = (select auth.uid()));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "Owners insert %I" ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "Owners update %I" ON public.%I FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));',
      tbl, tbl
    );
    EXECUTE format(
      'CREATE POLICY "Owners delete %I" ON public.%I FOR DELETE TO authenticated USING (user_id = (select auth.uid()));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Private Supabase Storage bucket for job attachments (10 MB max per file)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'job-attachments',
  'job-attachments',
  false,
  10485760,
  ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/webp'
  ]
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Owners read job attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'job-attachments' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Owners upload job attachments" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'job-attachments' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Owners delete job attachments" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'job-attachments' AND (storage.foldername(name))[1] = (select auth.uid())::text);
