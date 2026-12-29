CREATE OR REPLACE FUNCTION public.max_kick(target text, token text)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  rid bigint;
BEGIN
  IF target !~ '^https://[a-z0-9.-]+/api/public/max-run$' OR length(token) > 300 THEN
    RAISE EXCEPTION 'bad target';
  END IF;
  SELECT net.http_post(
    url := target,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || token),
    timeout_milliseconds := 280000
  ) INTO rid;
  RETURN rid;
END;
$$;

REVOKE ALL ON FUNCTION public.max_kick(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.max_kick(text, text) TO service_role;