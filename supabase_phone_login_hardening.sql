-- Apply after the project's complete schema migrations.
-- Phone sign-in uses a server-side Edge Function; never return profile emails
-- to unauthenticated mobile clients.

DROP FUNCTION IF EXISTS public.email_for_phone(TEXT);

CREATE TABLE IF NOT EXISTS public.phone_login_rate_limits (
  bucket_type TEXT NOT NULL CHECK (bucket_type IN ('phone', 'ip')),
  bucket_hash TEXT NOT NULL CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
  window_started_at TIMESTAMPTZ NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts > 0),
  PRIMARY KEY (bucket_type, bucket_hash)
);

CREATE INDEX IF NOT EXISTS phone_login_rate_limits_window_idx
  ON public.phone_login_rate_limits (window_started_at);

ALTER TABLE public.phone_login_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.phone_login_rate_limits FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.consume_phone_login_rate_limit(
  p_phone_hash TEXT,
  p_ip_hash TEXT
) RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_now TIMESTAMPTZ := pg_catalog.clock_timestamp();
  v_phone_attempts INTEGER;
  v_ip_attempts INTEGER;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Service role required';
  END IF;

  IF p_phone_hash !~ '^[0-9a-f]{64}$'
    OR (p_ip_hash IS NOT NULL AND p_ip_hash !~ '^[0-9a-f]{64}$') THEN
    RAISE EXCEPTION 'Invalid rate-limit key';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('phone:' || p_phone_hash, 0)
  );
  IF p_ip_hash IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('ip:' || p_ip_hash, 0)
    );
  END IF;

  INSERT INTO public.phone_login_rate_limits AS limits
    (bucket_type, bucket_hash, window_started_at, attempts)
  VALUES ('phone', p_phone_hash, v_now, 1)
  ON CONFLICT (bucket_type, bucket_hash) DO UPDATE
    SET window_started_at = CASE
          WHEN limits.window_started_at <= v_now - INTERVAL '15 minutes' THEN v_now
          ELSE limits.window_started_at
        END,
        attempts = CASE
          WHEN limits.window_started_at <= v_now - INTERVAL '15 minutes' THEN 1
          ELSE limits.attempts + 1
        END
  RETURNING attempts INTO v_phone_attempts;

  IF p_ip_hash IS NOT NULL THEN
    INSERT INTO public.phone_login_rate_limits AS limits
      (bucket_type, bucket_hash, window_started_at, attempts)
    VALUES ('ip', p_ip_hash, v_now, 1)
    ON CONFLICT (bucket_type, bucket_hash) DO UPDATE
      SET window_started_at = CASE
            WHEN limits.window_started_at <= v_now - INTERVAL '15 minutes' THEN v_now
            ELSE limits.window_started_at
          END,
          attempts = CASE
            WHEN limits.window_started_at <= v_now - INTERVAL '15 minutes' THEN 1
            ELSE limits.attempts + 1
          END
    RETURNING attempts INTO v_ip_attempts;
  END IF;

  DELETE FROM public.phone_login_rate_limits
  WHERE window_started_at < v_now - INTERVAL '1 day';

  RETURN v_phone_attempts <= 10 AND (p_ip_hash IS NULL OR v_ip_attempts <= 60);
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_phone_login_rate_limit(TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_phone_login_rate_limit(TEXT, TEXT)
  TO service_role;

DO $block$
DECLARE
  v_function pg_catalog.regprocedure;
BEGIN
  FOR v_function IN
    SELECT p.oid::pg_catalog.regprocedure
    FROM pg_catalog.pg_proc AS p
    JOIN pg_catalog.pg_namespace AS n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.proname <> 'consume_phone_login_rate_limit'
  LOOP
    EXECUTE pg_catalog.format(
      'ALTER FUNCTION %s SET search_path = public, pg_temp',
      v_function
    );
  END LOOP;
END;
$block$;
