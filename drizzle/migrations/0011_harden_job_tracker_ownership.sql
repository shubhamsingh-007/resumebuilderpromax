-- 1. Jobs may only sit in a stage owned by the same person.
ALTER POLICY "Owners insert jobs" ON public.jobs
  WITH CHECK (
    user_id = (select auth.uid())
    AND stage_id IN (select s.id from public.job_stages s where s.user_id = (select auth.uid()))
  );
ALTER POLICY "Owners update jobs" ON public.jobs
  WITH CHECK (
    user_id = (select auth.uid())
    AND stage_id IN (select s.id from public.job_stages s where s.user_id = (select auth.uid()))
  );

-- 2. Child records may only be attached to a job owned by the same person.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'job_resume_snapshots',
    'job_contacts',
    'job_interview_rounds',
    'job_offers',
    'job_activity_events'
  ]
  LOOP
    EXECUTE format(
      'ALTER POLICY "Owners insert %I" ON public.%I WITH CHECK (user_id = (select auth.uid()) AND job_id IN (select j.id from public.jobs j where j.user_id = (select auth.uid())));',
      tbl, tbl
    );
    EXECUTE format(
      'ALTER POLICY "Owners update %I" ON public.%I WITH CHECK (user_id = (select auth.uid()) AND job_id IN (select j.id from public.jobs j where j.user_id = (select auth.uid())));',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 3. Attachment records: own job, own storage folder, a real stored file, and no later edits.
ALTER POLICY "Owners insert job_attachments" ON public.job_attachments
  WITH CHECK (
    user_id = (select auth.uid())
    AND job_id IN (select j.id from public.jobs j where j.user_id = (select auth.uid()))
    AND (storage.foldername(storage_path))[1] = (select auth.uid())::text
    AND EXISTS (
      select 1 from storage.objects o
      where o.bucket_id = 'job-attachments' and o.name = storage_path
    )
  );

DROP POLICY "Owners update job_attachments" ON public.job_attachments;
REVOKE UPDATE ON public.job_attachments FROM authenticated;

-- The recorded size always comes from the stored file, never from the caller.
CREATE OR REPLACE FUNCTION public.set_job_attachment_size_from_storage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_size bigint;
begin
  select (o.metadata->>'size')::bigint into v_size
  from storage.objects o
  where o.bucket_id = 'job-attachments' and o.name = NEW.storage_path;
  if v_size is not null then
    NEW.size_bytes := v_size;
  end if;
  return NEW;
end;
$$;

REVOKE ALL ON FUNCTION public.set_job_attachment_size_from_storage() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER job_attachments_size_from_storage
  BEFORE INSERT ON public.job_attachments
  FOR EACH ROW EXECUTE FUNCTION public.set_job_attachment_size_from_storage();

-- 4. Import-limit log: people can add and read their own entries, never edit or delete them.
DROP POLICY "Owners update job_url_fetch_logs" ON public.job_url_fetch_logs;
DROP POLICY "Owners delete job_url_fetch_logs" ON public.job_url_fetch_logs;
REVOKE UPDATE, DELETE ON public.job_url_fetch_logs FROM authenticated;