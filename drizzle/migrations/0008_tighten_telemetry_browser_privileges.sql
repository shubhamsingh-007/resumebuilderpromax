revoke all privileges on table public.telemetry_events from anon, authenticated;
grant insert on table public.telemetry_events to anon, authenticated;
revoke all privileges on sequence public.telemetry_events_id_seq from anon, authenticated;
grant usage, select on sequence public.telemetry_events_id_seq to anon, authenticated;
revoke all privileges on table public.app_admins from anon, authenticated;
grant select on table public.app_admins to authenticated;