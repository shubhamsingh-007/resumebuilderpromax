ALTER POLICY "Allow anonymous and authenticated telemetry inserts"
  ON public.telemetry_events
  WITH CHECK (
    created_at >= now() - interval '5 minutes'
    AND created_at <= now() + interval '5 minutes'
    AND jsonb_typeof(props) = 'object'
  );