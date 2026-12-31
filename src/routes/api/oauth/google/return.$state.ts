import { createFileRoute } from "@tanstack/react-router";

/**
 * Google consent lands here (works from the web and from the phone app's browser, where there is no
 * opener window). The signed state names the AURA user who started; the one-time code is exchanged
 * on the server and only the encrypted connection key is stored.
 */
export const Route = createFileRoute("/api/oauth/google/return/$state")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const url = new URL(request.url);
        const { readReturnState, peekReturnFrom, saveConnectionKeyForUser, GATEWAY_BASE_URL } = await import("@/lib/appUserConnections.server");
        const { connectReturnResponse } = await import("@/lib/connectReturn");
        const { googleAppName } = await import("@/lib/googleApps");
        const st = await readReturnState(params.state);
        const from = st?.from ?? peekReturnFrom(params.state);
        const app = st?.connector ?? "google";
        const name = st ? googleAppName(st.connector) : "Google";
        const page = (ok: boolean, text: string) => connectReturnResponse({ ok, app, name, text, from, message: "auraGoogleConnected" });
        if (!st) return page(false, "This link expired. Tap Connect again.");
        if (url.searchParams.get("success") !== "true") return page(false, "Google sign-in was cancelled. You can try again.");
        const code = url.searchParams.get("code");
        if (!code) return page(true, "MAX can now work in this Google app for you.");
        try {
          const { exchangeAppUserOAuthCode } = await import("@/integrations/lovable/appUserConnector");
          const { connectionAPIKey, connectorId } = await exchangeAppUserOAuthCode(GATEWAY_BASE_URL, code);
          if (connectorId !== st.connector) return page(false, "Something didn't match. Please try again.");
          await saveConnectionKeyForUser(st.userId, connectorId, connectionAPIKey);
          return page(true, "MAX can now work in this Google app for you.");
        } catch (e) {
          console.error("[google] connect failed", e instanceof Error ? e.message : e);
          return page(false, "Google didn't finish the connection. Please try again.");
        }
      },
    },
  },
});
