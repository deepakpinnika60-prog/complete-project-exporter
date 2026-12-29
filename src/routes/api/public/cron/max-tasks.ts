import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/** Every few minutes: starts due daily/weekly repeats, then starts a background run for any MAX task no other runner is holding. */
export const Route = createFileRoute("/api/public/cron/max-tasks")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { settleMaxReminders } = await import("@/lib/auraMaxReminders.server");
        let reminders = 0;
        try { reminders = await settleMaxReminders(supabaseAdmin); }
        catch { return Response.json({ error: "Reminder check unavailable." }, { status: 503 }); }
        const { advanceMaxTask, startDueRepeats } = await import("@/lib/maxEngine.server");
        const repeats = await startDueRepeats().catch((e) => { console.error("[max] repeats failed", e); return 0; });
        const now = new Date().toISOString();
        const { data: rows } = await supabaseAdmin.from("max_tasks").select("id")
          .in("status", ["queued", "running"]).or(`lease_until.is.null,lease_until.lt.${now}`)
          .order("updated_at", { ascending: true }).limit(3);
        // This wake-up's caller hangs up after a few seconds, so the work itself runs in a call the database keeps open.
        const kick = await import("@/lib/maxKick.server");
        const started = rows?.length ? await kick.kickMaxRun(kick.runOrigin(request)) : false;
        if (started || !rows?.length) return Response.json({ reminders, repeats, picked: rows?.length ?? 0, started });
        const { advanceForAWhile } = await import("@/lib/maxBackground");
        const work = await advanceForAWhile(rows.map((r) => r.id), advanceMaxTask, 25_000);
        return Response.json({ reminders, repeats, picked: rows.length, started, advanced: work.steps, finished: work.finished });
      },
    },
  },
});
