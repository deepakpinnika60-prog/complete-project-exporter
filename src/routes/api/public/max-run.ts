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
        const { runMaxBackground } = await import("@/lib/maxRun.server");
        const work = await runMaxBackground(RUN_MS);
        const next = work.more ? await kick.kickMaxRun(kick.runOrigin(request), hop + 1) : false;
        return Response.json({ ...work, next });
      },
    },
  },
});
