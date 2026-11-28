-- Aggregated operational counters only; no student or school data is exposed.
CREATE OR REPLACE FUNCTION public.publication_queue_health()
RETURNS TABLE(stale_items bigint, failed_items bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    count(*) FILTER (WHERE (item.status = 'QUEUED' AND item.next_attempt_at < now() - interval '15 minutes')
      OR (item.status = 'PROCESSING' AND item.locked_until < now()))::bigint,
    count(*) FILTER (WHERE item.status = 'FAILED' AND item.updated_at > now() - interval '24 hours')::bigint
  FROM public.report_publication_job_items item;
$$;
REVOKE ALL ON FUNCTION public.publication_queue_health() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publication_queue_health() TO ramu_app;
