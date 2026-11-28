CREATE TABLE public.request_rate_limit_buckets (
  key_hash text PRIMARY KEY CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  request_count integer NOT NULL CHECK (request_count > 0),
  expires_at timestamptz NOT NULL
);

CREATE INDEX request_rate_limit_buckets_expires_at_idx
  ON public.request_rate_limit_buckets (expires_at);

REVOKE ALL ON TABLE public.request_rate_limit_buckets FROM PUBLIC, ramu_app;

CREATE OR REPLACE FUNCTION public.consume_request_rate_limit(
  p_key_hash text,
  p_limit integer,
  p_window_ms integer
)
RETURNS TABLE (allowed boolean, retry_after_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_request_count integer;
  v_expires_at timestamptz;
  v_inserted_count integer;
  v_now timestamptz;
BEGIN
  IF p_key_hash IS NULL OR p_key_hash !~ '^[0-9a-f]{64}$'
    OR p_limit IS NULL OR p_limit < 1 OR p_limit > 1000000
    OR p_window_ms IS NULL OR p_window_ms < 1 OR p_window_ms > 604800000 THEN
    RAISE EXCEPTION 'Invalid rate limit parameters'
      USING ERRCODE = '22023';
  END IF;

  LOOP
    INSERT INTO public.request_rate_limit_buckets (
      key_hash,
      request_count,
      expires_at
    )
    VALUES (
      p_key_hash,
      1,
      clock_timestamp() + (p_window_ms * interval '1 millisecond')
    )
    ON CONFLICT (key_hash) DO NOTHING;

    GET DIAGNOSTICS v_inserted_count = ROW_COUNT;
    IF v_inserted_count = 1 THEN
      RETURN QUERY SELECT true, 0;
      RETURN;
    END IF;

    SELECT bucket.request_count, bucket.expires_at
    INTO v_request_count, v_expires_at
    FROM public.request_rate_limit_buckets AS bucket
    WHERE bucket.key_hash = p_key_hash
    FOR UPDATE;

    IF FOUND THEN
      EXIT;
    END IF;
  END LOOP;

  v_now := clock_timestamp();
  IF v_expires_at <= v_now THEN
    v_request_count := 1;
    v_expires_at := v_now + (p_window_ms * interval '1 millisecond');
  ELSE
    v_request_count := v_request_count + 1;
  END IF;

  UPDATE public.request_rate_limit_buckets
  SET request_count = v_request_count,
      expires_at = v_expires_at
  WHERE key_hash = p_key_hash;

  RETURN QUERY
  SELECT
    v_request_count <= p_limit,
    CASE
      WHEN v_request_count <= p_limit THEN 0
      ELSE GREATEST(
        1,
        CEIL(EXTRACT(EPOCH FROM (v_expires_at - v_now)))::integer
      )
    END;
END;
$$;

CREATE OR REPLACE FUNCTION public.prune_expired_request_rate_limit_buckets(
  p_batch_size integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
DECLARE
  v_deleted_count integer;
BEGIN
  IF p_batch_size IS NULL OR p_batch_size < 1 OR p_batch_size > 10000 THEN
    RAISE EXCEPTION 'Rate limit cleanup batch size must be between 1 and 10000'
      USING ERRCODE = '22023';
  END IF;

  WITH expired AS (
    SELECT bucket.key_hash
    FROM public.request_rate_limit_buckets AS bucket
    WHERE bucket.expires_at <= clock_timestamp()
    ORDER BY bucket.expires_at
    LIMIT p_batch_size
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM public.request_rate_limit_buckets AS bucket
  USING expired
  WHERE bucket.key_hash = expired.key_hash;

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_request_rate_limit(text, integer, integer)
  FROM PUBLIC, ramu_app;
REVOKE ALL ON FUNCTION public.prune_expired_request_rate_limit_buckets(integer)
  FROM PUBLIC, ramu_app;
GRANT EXECUTE ON FUNCTION public.consume_request_rate_limit(text, integer, integer)
  TO ramu_app;
GRANT EXECUTE ON FUNCTION public.prune_expired_request_rate_limit_buckets(integer)
  TO ramu_app;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'ramu_runtime_permissions') THEN
    REVOKE ALL ON TABLE public.request_rate_limit_buckets FROM ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.consume_request_rate_limit(text, integer, integer)
      TO ramu_runtime_permissions;
    GRANT EXECUTE ON FUNCTION public.prune_expired_request_rate_limit_buckets(integer)
      TO ramu_runtime_permissions;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'ramu_runtime') THEN
    REVOKE ALL ON TABLE public.request_rate_limit_buckets FROM ramu_runtime;
    GRANT EXECUTE ON FUNCTION public.consume_request_rate_limit(text, integer, integer)
      TO ramu_runtime;
    GRANT EXECUTE ON FUNCTION public.prune_expired_request_rate_limit_buckets(integer)
      TO ramu_runtime;
  END IF;
END;
$$;
