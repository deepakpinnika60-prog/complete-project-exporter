import { createFileRoute } from "@tanstack/react-router";

/** Google sends users back here after consent (direct sign-in with the project's own Google client). */
export const Route = createFileRoute("/api/oauth/google/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const g = await import("@/lib/appUserConnections.server");
        const { connectReturnResponse } = await import("@/lib/connectReturn");
        const { googleAppName } = await import("@/lib/googleApps");
        const raw = url.searchParams.get("state") ?? "";
        const st = await g.readReturnState(raw);
        const from = st?.from ?? g.peekReturnFrom(raw);
        const app = st?.connector ?? "google";
        const name = st ? googleAppName(st.connector) : "Google";
        const page = (ok: boolean, text: string) => connectReturnResponse({ ok, app, name, text, from, message: "auraGoogleConnected" });
        if (!st) return page(false, "This link expired. Tap Connect again.");
        const code = url.searchParams.get("code");
        if (!code) return page(false, "Google sign-in was cancelled. You can try again.");
        try {
          const refresh = await g.exchangeGoogleCode(code);
          await g.saveConnectionKeyForUser(st.userId, st.connector, g.DIRECT_PREFIX + refresh);
          return page(true, "MAX can now work in this Google app for you.");
        } catch (e) {
          console.error("[google] direct connect failed", e instanceof Error ? e.message : e);
          return page(false, "Google didn't finish the connection. Please try again.");
        }
      },
    },
  },
});
