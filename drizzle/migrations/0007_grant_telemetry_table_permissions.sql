grant insert on table public.telemetry_events to anon, authenticated;
grant usage, select on sequence public.telemetry_events_id_seq to anon, authenticated;
revoke select, update, delete on table public.telemetry_events from anon, authenticated;
grant select on table public.app_admins to authenticated;