CREATE TABLE public.max_watch (
  user_id uuid PRIMARY KEY,
  watch_on boolean NOT NULL DEFAULT false,
  auto_on boolean NOT NULL DEFAULT false,
  brief_on boolean NOT NULL DEFAULT false,
  brief_hour integer NOT NULL DEFAULT 7 CHECK (brief_hour BETWEEN 0 AND 23),
  tz_min integer NOT NULL DEFAULT 330 CHECK (tz_min BETWEEN -720 AND 840),
  next_check_at timestamptz,
  next_brief_at timestamptz,
  last_check_at timestamptz,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  notices jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.max_watch TO authenticated;
GRANT ALL ON public.max_watch TO service_role;
ALTER TABLE public.max_watch ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their own watch settings" ON public.max_watch FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX max_watch_check_idx ON public.max_watch (next_check_at) WHERE watch_on;
CREATE INDEX max_watch_brief_idx ON public.max_watch (next_brief_at) WHERE brief_on;