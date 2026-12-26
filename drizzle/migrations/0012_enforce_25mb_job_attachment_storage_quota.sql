CREATE OR REPLACE FUNCTION public.job_attachment_storage_used()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, storage
AS $$
  SELECT COALESCE(SUM((o.metadata->>'size')::bigint), 0)::bigint
  FROM storage.objects AS o
  WHERE o.bucket_id = 'job-attachments'
    AND (storage.foldername(o.name))[1] = (SELECT auth.uid())::text;
$$;

REVOKE ALL ON FUNCTION public.job_attachment_storage_used() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.job_attachment_storage_used() TO authenticated;

COMMENT ON FUNCTION public.job_attachment_storage_used() IS
  'Returns the signed-in user''s total job-attachment storage in bytes; enforces the 25 MB quota.';

ALTER POLICY "Owners upload job attachments" ON storage.objects
  WITH CHECK (
    bucket_id = 'job-attachments'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND (metadata->>'size')::bigint >= 0
    AND public.job_attachment_storage_used() + (metadata->>'size')::bigint <= 25 * 1024 * 1024
  );