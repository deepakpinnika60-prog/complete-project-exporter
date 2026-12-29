import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

/**
 * Every few minutes. Its caller hangs up after 5 seconds and the host then stops the request, so it does
 * one quick thing: asks the database to open a background run (/api/public/max-run), which does the
 * reminders, the due repeats and the waiting tasks on a call that stays open for minutes.
 */
export const Route = createFileRoute("/api/public/cron/max-tasks")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        const kick = await import("@/lib/maxKick.server");
        if (await kick.kickMaxRun(kick.runOrigin(request))) return Response.json({ started: true });
        // The database could not place the call: do what fits into this wake-up here.
        const { ensureVaultKeys } = await import("@/lib/vault.server");
        await ensureVaultKeys();
        const { runMaxBackground } = await import("@/lib/maxRun.server");
        return Response.json({ started: false, ...(await runMaxBackground(20_000)) });
      },
    },
  },
});
