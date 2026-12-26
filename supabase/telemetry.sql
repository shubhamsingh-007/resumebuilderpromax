-- One-time setup for Resume Typeset's 100% In-House Founder Telemetry & /admin/analytics Dashboard.
-- Paste this into your Supabase SQL Editor (or Lovable Cloud SQL prompt) and run it once.
--
-- Privacy & Security design:
-- 1. Zero PII: only anonymous visitor_id, session_id, coarse event_name, route, device, active_seconds, and tiny sanitized props.
-- 2. Write-only from browsers: anon + authenticated can INSERT into telemetry_events, but CANNOT SELECT/UPDATE/DELETE raw rows.
-- 3. Admin-only reads: public.app_admins stores ONLY internal auth.users UUIDs (no email in git or frontend).
-- 4. Pre-aggregated dashboard RPC: get_telemetry_dashboard() checks public.app_admins via auth.uid() before returning JSON.

-- 1. Admin allowlist table (stores opaque Supabase user UUIDs only)
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

drop policy if exists "Users can check own admin status" on public.app_admins;
create policy "Users can check own admin status"
  on public.app_admins
  for select
  to authenticated
  using (user_id = auth.uid());

grant select on table public.app_admins to authenticated;

-- 2. Zero-PII telemetry events table
create table if not exists public.telemetry_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  visitor_id text not null check (char_length(visitor_id) between 8 and 64),
  session_id text not null check (char_length(session_id) between 8 and 64),
  event_name text not null check (event_name in (
    'session_start',
    'session_end',
    'session_heartbeat',
    'landing_cta_clicked',
    'resume_started',
    'section_edited',
    'customize_used',
    'export_completed',
    'download_gate_shown',
    'auth_completed',
    'ai_tool_run',
    'ai_fallback_used',
    'ai_rate_limit_hit',
    'job_added',
    'job_stage_moved',
    'app_accent_changed'
  )),
  is_signed_in boolean not null default false,
  route text not null default '/' check (char_length(route) <= 120),
  device text not null default 'desktop' check (device in ('mobile', 'desktop')),
  active_seconds integer not null default 0 check (active_seconds between 0 and 86400),
  props jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 1024)
);

create index if not exists idx_telemetry_events_created_at
  on public.telemetry_events (created_at desc);

create index if not exists idx_telemetry_events_event_created
  on public.telemetry_events (event_name, created_at desc);

create index if not exists idx_telemetry_events_session
  on public.telemetry_events (session_id);

alter table public.telemetry_events enable row level security;

-- Write-only insert policy for both anonymous guests and signed-in users
drop policy if exists "Allow anonymous and authenticated telemetry inserts" on public.telemetry_events;
create policy "Allow anonymous and authenticated telemetry inserts"
  on public.telemetry_events
  for insert
  to anon, authenticated
  with check (true);

-- Explicitly ensure no client SELECT/UPDATE/DELETE policies exist on raw telemetry_events
drop policy if exists "No client reads on telemetry_events" on public.telemetry_events;

grant insert on table public.telemetry_events to anon, authenticated;
grant usage, select on sequence public.telemetry_events_id_seq to anon, authenticated;
revoke select, update, delete on table public.telemetry_events from anon, authenticated;

-- 3. Fast boolean RPC for UI to check whether the signed-in user is an admin
create or replace function public.is_telemetry_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_admins
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_telemetry_admin() from public;
grant execute on function public.is_telemetry_admin() to authenticated;

-- 4. Pre-aggregated Founder Pulse Dashboard RPC (admin-only)
create or replace function public.get_telemetry_dashboard(
  p_days integer default 30,
  p_audience text default 'all'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_days integer := greatest(1, least(coalesce(p_days, 30), 365));
  v_audience text := case
    when p_audience in ('guest', 'signed_in') then p_audience
    else 'all'
  end;
  v_since timestamptz := date_trunc('day', now() at time zone 'utc') - make_interval(days => v_days - 1);
  v_result jsonb;
begin
  if not exists (
    select 1 from public.app_admins where user_id = auth.uid()
  ) then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  with filtered as (
    select *
    from public.telemetry_events
    where created_at >= v_since
      and (
        v_audience = 'all'
        or (v_audience = 'guest' and is_signed_in = false)
        or (v_audience = 'signed_in' and is_signed_in = true)
      )
  ),
  session_stats as (
    select
      session_id,
      max(active_seconds) as max_active_seconds,
      bool_or(is_signed_in) as session_signed_in
    from filtered
    group by session_id
  ),
  visitor_stats as (
    select
      visitor_id,
      bool_or(is_signed_in) as ever_signed_in
    from filtered
    group by visitor_id
  ),
  summary_agg as (
    select
      (select count(*) from visitor_stats) as unique_visitors,
      (select count(*) from visitor_stats where not ever_signed_in) as guest_visitors,
      (select count(*) from visitor_stats where ever_signed_in) as signed_in_visitors,
      (select count(*) from session_stats) as total_sessions,
      coalesce((select round(avg(max_active_seconds))::integer from session_stats where max_active_seconds > 0), 0) as avg_active_seconds,
      coalesce((select round(percentile_cont(0.5) within group (order by max_active_seconds))::integer from session_stats where max_active_seconds > 0), 0) as median_active_seconds,
      count(*) filter (where event_name = 'export_completed') as total_exports,
      count(*) filter (where event_name = 'export_completed' and props->>'format' = 'pdf') as pdf_exports,
      count(*) filter (where event_name = 'export_completed' and props->>'format' = 'docx') as docx_exports,
      count(*) filter (where event_name = 'export_completed' and props->>'format' = 'json') as json_exports,
      count(*) filter (where event_name = 'ai_tool_run') as ai_tool_runs,
      count(*) filter (where event_name = 'ai_tool_run' and props->>'status' = 'success') as ai_tool_success,
      count(*) filter (where event_name = 'ai_fallback_used') as ai_fallback_recoveries,
      count(*) filter (where event_name = 'ai_rate_limit_hit') as ai_rate_limit_hits,
      count(*) filter (where event_name = 'ai_rate_limit_hit' and coalesce((props->>'likely_free_tier')::boolean, false) = true) as ai_rate_limit_free_tier_hits,
      count(*) filter (where event_name = 'ai_rate_limit_hit' and coalesce((props->>'likely_free_tier')::boolean, false) = false) as ai_rate_limit_paid_tier_hits,
      count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'outcome' in ('recovered_same_key_model', 'recovered_fallback_key')) as ai_rate_limit_recovered,
      count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'outcome' = 'shown_to_user') as ai_rate_limit_shown_to_user
    from filtered
  ),
  days_series as (
    select generate_series(
      (v_since at time zone 'utc')::date,
      (now() at time zone 'utc')::date,
      interval '1 day'
    )::date as day
  ),
  daily_agg as (
    select
      d.day,
      count(distinct f.visitor_id) filter (where f.is_signed_in = false) as guest_visitors,
      count(distinct f.visitor_id) filter (where f.is_signed_in = true) as signed_in_visitors,
      count(distinct f.visitor_id) as total_visitors,
      count(*) filter (where f.event_name = 'export_completed') as exports,
      count(*) filter (where f.event_name = 'ai_tool_run') as ai_runs,
      count(*) filter (where f.event_name = 'ai_rate_limit_hit') as rate_limit_hits
    from days_series d
    left join filtered f
      on (f.created_at at time zone 'utc')::date = d.day
    group by d.day
    order by d.day asc
  ),
  feature_events as (
    select
      visitor_id,
      case
        when event_name = 'section_edited' then 'section:' || coalesce(props->>'section_type', 'other')
        when event_name = 'customize_used' then 'customize:' || coalesce(props->>'panel', 'other')
        when event_name = 'ai_tool_run' then 'ai:' || coalesce(props->>'tool', 'other')
        when event_name = 'export_completed' then 'export:' || coalesce(props->>'format', 'other')
        when event_name = 'job_added' then 'jobs:add_job'
        when event_name = 'job_stage_moved' then 'jobs:move_stage'
        when event_name = 'app_accent_changed' then 'settings:app_accent'
        when event_name = 'resume_started' then 'resume:start_' || coalesce(props->>'method', 'other')
        else null
      end as feature_key
    from filtered
  ),
  top_features_agg as (
    select
      feature_key,
      count(*) as events,
      count(distinct visitor_id) as unique_visitors
    from feature_events
    where feature_key is not null
    group by feature_key
    order by events desc, unique_visitors desc
    limit 10
  ),
  funnel_agg as (
    select
      count(distinct visitor_id) as visited,
      count(distinct visitor_id) filter (where event_name in ('resume_started', 'section_edited')) as started_resume,
      count(distinct visitor_id) filter (where event_name = 'download_gate_shown') as hit_download_gate,
      count(distinct visitor_id) filter (where event_name = 'auth_completed') as signed_up,
      count(distinct visitor_id) filter (where event_name = 'export_completed' and props->>'format' in ('pdf', 'docx')) as exported
    from filtered
  ),
  provider_agg as (
    select
      coalesce(props->>'provider', 'unknown') as provider,
      count(*) filter (where event_name = 'ai_tool_run') as runs,
      count(*) filter (where event_name = 'ai_tool_run' and props->>'status' = 'success') as successes,
      count(*) filter (where event_name = 'ai_rate_limit_hit') as rate_limit_hits
    from filtered
    where event_name in ('ai_tool_run', 'ai_rate_limit_hit')
    group by 1
    order by runs desc, rate_limit_hits desc
    limit 8
  ),
  rate_limited_models_agg as (
    select
      coalesce(props->>'provider', 'unknown') as provider,
      coalesce(props->>'model', 'unknown') as model,
      count(*) as hits,
      count(*) filter (where coalesce((props->>'likely_free_tier')::boolean, false) = true) as free_tier_hits,
      count(*) filter (where props->>'outcome' in ('recovered_same_key_model', 'recovered_fallback_key')) as recovered_hits,
      count(*) filter (where props->>'outcome' = 'shown_to_user') as shown_to_user_hits
    from filtered
    where event_name = 'ai_rate_limit_hit'
    group by 1, 2
    order by hits desc
    limit 6
  ),
  templates_agg as (
    select
      coalesce(props->>'template_id', 'unknown') as template_id,
      count(*) as starts
    from filtered
    where event_name = 'resume_started'
      and props ? 'template_id'
      and coalesce(props->>'template_id', '') <> ''
    group by 1
    order by starts desc
    limit 6
  ),
  devices_agg as (
    select
      count(distinct visitor_id) filter (where device = 'desktop') as desktop,
      count(distinct visitor_id) filter (where device = 'mobile') as mobile
    from filtered
  )
  select jsonb_build_object(
    'window_days', v_days,
    'audience', v_audience,
    'generated_at', now(),
    'summary', (select to_jsonb(summary_agg) from summary_agg),
    'daily', coalesce((select jsonb_agg(to_jsonb(daily_agg)) from daily_agg), '[]'::jsonb),
    'top_features', coalesce((select jsonb_agg(to_jsonb(top_features_agg)) from top_features_agg), '[]'::jsonb),
    'funnel', (select to_jsonb(funnel_agg) from funnel_agg),
    'ai_health', jsonb_build_object(
      'providers', coalesce((select jsonb_agg(to_jsonb(provider_agg)) from provider_agg), '[]'::jsonb),
      'rate_limited_models', coalesce((select jsonb_agg(to_jsonb(rate_limited_models_agg)) from rate_limited_models_agg), '[]'::jsonb),
      'error_types', (
        select jsonb_build_object(
          'rate_limit_429', count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'error_type' = 'rate_limit_429'),
          'high_demand_503', count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'error_type' = 'high_demand_503'),
          'quota_402', count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'error_type' = 'quota_402'),
          'timeout', count(*) filter (where event_name = 'ai_rate_limit_hit' and props->>'error_type' = 'timeout')
        )
        from filtered
      ),
      'fallback_kinds', (
        select jsonb_build_object(
          'model', count(*) filter (where event_name = 'ai_fallback_used' and props->>'kind' = 'model'),
          'key', count(*) filter (where event_name = 'ai_fallback_used' and props->>'kind' = 'key'),
          'deprecated', count(*) filter (where event_name = 'ai_fallback_used' and props->>'kind' = 'deprecated')
        )
        from filtered
      )
    ),
    'top_templates', coalesce((select jsonb_agg(to_jsonb(templates_agg)) from templates_agg), '[]'::jsonb),
    'devices', (select to_jsonb(devices_agg) from devices_agg)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_telemetry_dashboard(integer, text) from public;
grant execute on function public.get_telemetry_dashboard(integer, text) to authenticated;

-- 5. Optional 90-day retention cleanup helper (run manually or on a schedule)
create or replace function public.prune_old_telemetry_events(p_retain_days integer default 90)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.app_admins where user_id = auth.uid()
  ) then
    raise exception 'Forbidden: admin access required' using errcode = '42501';
  end if;

  delete from public.telemetry_events
  where created_at < now() - make_interval(days => greatest(7, coalesce(p_retain_days, 90)));

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.prune_old_telemetry_events(integer) from public;
grant execute on function public.prune_old_telemetry_events(integer) to authenticated;

-- 6. Grant founder admin access (replace YOUR_EMAIL_HERE when running in Supabase / Lovable SQL):
-- insert into public.app_admins (user_id)
-- select id from auth.users where lower(email) = lower('YOUR_EMAIL_HERE')
-- on conflict (user_id) do nothing;
