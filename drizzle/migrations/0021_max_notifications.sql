CREATE TABLE public.max_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'info' CHECK (kind IN ('done','failed','noticed','reminder','info')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 600),
  path text NOT NULL DEFAULT '/max' CHECK (path LIKE '/max%' AND char_length(path) <= 200),
  task_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX max_notifications_owner_idx ON public.max_notifications (user_id, created_at DESC);

GRANT SELECT, UPDATE (read_at) ON public.max_notifications TO authenticated;
GRANT ALL ON public.max_notifications TO service_role;
ALTER TABLE public.max_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read their notifications" ON public.max_notifications
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "Owners mark their notifications read" ON public.max_notifications
  FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);