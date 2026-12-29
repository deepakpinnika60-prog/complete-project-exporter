import { createFileRoute } from "@tanstack/react-router";

/** How long one background run keeps picking up steps before it hands over to the next run. */
const RUN_MS = 70_000;

/**
 * The background runner for MAX. The database calls it and waits, so tasks move step after step with
 * no app open. Only a pass signed by this server gets in; nothing private is returned.
 */
export const Route = createFileRoute("/api/public/max-run")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const kick = await import("@/lib/maxKick.server");
        const pass = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim() ?? "";
        const hop = await kick.readRunPass(pass).catch(() => null);
        if (hop === null) return Response.json({ error: "Not allowed." }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { advanceMaxTask } = await import("@/lib/maxEngine.server");
        const { advanceForAWhile } = await import("@/lib/maxBackground");
        const waiting = async (limit: number) => {
          const now = new Date().toISOString();
          const { data } = await supabaseAdmin.from("max_tasks").select("id")
            .in("status", ["queued", "running"]).or(`lease_until.is.null,lease_until.lt.${now}`)
            .order("updated_at", { ascending: true }).limit(limit);
          return (data ?? []).map((r) => r.id);
        };
        const ids = await waiting(3);
        const work = ids.length ? await advanceForAWhile(ids, advanceMaxTask, RUN_MS) : { steps: 0, finished: 0 };
        // Work left (or new work that arrived meanwhile) continues in a fresh run, so no step waits for the next wake-up.
        const more = work.steps > 0 && (await waiting(1)).length > 0;
        const next = more ? await kick.kickMaxRun(kick.runOrigin(request), hop + 1) : false;
        return Response.json({ picked: ids.length, advanced: work.steps, finished: work.finished, next });
      },
    },
  },
});
