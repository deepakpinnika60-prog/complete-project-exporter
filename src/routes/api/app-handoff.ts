import { createFileRoute } from "@tanstack/react-router";
import { isHandoffKey, sealForApp } from "@/lib/appHandoff";

/**
 * Phone app sign-in: the signed-in browser asks for a one-time sign-in pass for its own account,
 * locked to the key the app sent. Only the caller's own account can be passed on, and the reply
 * is unreadable without the app's private key.
 */
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/app-handoff")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getRequestUser, signInRequired } = await import("@/lib/requestAuth.server");
        const user = await getRequestUser(request);
        if (!user) return signInRequired("Sign in first.");
        let body: { key?: unknown };
        try { body = await request.json(); } catch { return json({ error: "Invalid request" }, 400); }
        if (!body || !isHandoffKey(body.key) || !user.email) return json({ error: "Invalid request" }, 400);
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.auth.admin.generateLink({ type: "magiclink", email: user.email });
        const pass = data?.properties?.hashed_token;
        if (error || !pass || data.user?.id !== user.userId) {
          if (error) console.warn("[aura] app handoff failed", error.message);
          return json({ error: "Could not continue to the app. Try again." }, 502);
        }
        try {
          return json({ sealed: await sealForApp(body.key, pass) });
        } catch {
          return json({ error: "Invalid request" }, 400);
        }
      },
    },
  },
});
