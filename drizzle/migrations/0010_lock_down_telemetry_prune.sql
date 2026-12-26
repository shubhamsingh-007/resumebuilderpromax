CREATE OR REPLACE FUNCTION public.prune_old_telemetry_events(p_retain_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  v_deleted integer;
  v_role text := auth.role();
begin
  -- Trusted backend callers (direct SQL, scheduled jobs, service role) carry no API role
  -- or the service role; every API caller must be a signed-in admin.
  if v_role is not null and v_role <> 'service_role' and (
    auth.uid() is null
    or not exists (select 1 from public.app_admins where user_id = auth.uid())
  ) then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  delete from public.telemetry_events
  where created_at < now() - make_interval(days => greatest(7, coalesce(p_retain_days, 90)));

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

REVOKE ALL ON FUNCTION public.prune_old_telemetry_events(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prune_old_telemetry_events(integer) TO authenticated, service_role;