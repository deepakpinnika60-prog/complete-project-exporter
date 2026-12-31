import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { ConnectionRow } from "@/lib/mcpServer.server";

import { connectReturnResponse, isConnectFrom, type ConnectFrom } from "@/lib/connectReturn";

/** `name` is the app the person was connecting; `from` is where they started, kept on the pending row. */
function page(title: string, body: string, ok: boolean, name = "App", from?: ConnectFrom) {
  void title;
  return connectReturnResponse({ ok, app: "plugin", name, text: body, from, message: "aura-mcp" });
}
const backOf = (conn: ConnectionRow | null): ConnectFrom | undefined => {
  const back = (conn?.auth_meta as { back?: unknown } | null | undefined)?.back;
  return isConnectFrom(back) ? back : undefined;
};

export const Route = createFileRoute("/api/mcp/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const u = new URL(request.url);
        const code = u.searchParams.get("code");
        const state = u.searchParams.get("state");
        const oauthError = u.searchParams.get("error");
        
        if (!state) return page("Invalid callback", "Missing sign-in details. Try connecting again.", false);

        const { data: row } = await supabaseAdmin
          .from("mcp_connections")
          .select("*")
          .eq("oauth_state", state)
          .maybeSingle();
        const conn = row as ConnectionRow | null;
        const from = backOf(conn);
        const name = conn?.name ?? "App";
        if (!code && !oauthError) return page("Invalid callback", "Missing sign-in details. Try connecting again.", false, name, from);
        if (oauthError || !code) return page("Sign-in cancelled", "Sign-in was cancelled. You can try again.", false, name, from);
        const created = conn ? Date.parse(conn.created_at) : NaN;
        if (!conn || conn.status !== "pending" || !Number.isFinite(created) || Date.now() - created > 10 * 60 * 1000) return page("Connection not found", "This sign-in link has expired. Try connecting again.", false, name, from);

        // Atomically consume state before exchanging the code to prevent replay.
        const { data: claimed, error: claimError } = await supabaseAdmin
          .from("mcp_connections")
          .update({ oauth_state: null })
          .eq("id", conn.id)
          .eq("oauth_state", state)
          .eq("status", "pending")
          .select("id")
          .maybeSingle();
        if (claimError || !claimed) return page("Sign-in expired", "This sign-in link has expired. Try connecting again.", false, name, from);

        try {
          const { exchangeCode, openSecret, sealSecret, withSession, listToolsCall } = await import("@/lib/mcpClient.server");
          const secret = await openSecret(conn.secret_ciphertext);
          const meta = (conn.auth_meta ?? {}) as Parameters<typeof exchangeCode>[0];
          const tokens = await exchangeCode(meta, secret, code);
          const { value: tools } = await withSession(conn.url, meta, tokens, listToolsCall);
          const { error: saveError } = await supabaseAdmin
            .from("mcp_connections")
            .update({
              status: "connected",
              tools: JSON.parse(JSON.stringify(tools)) as never,
              secret_ciphertext: await sealSecret(tokens),
              oauth_state: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", conn.id);
          if (saveError) throw new Error("Could not save the connection. Try connecting again.");
          return page("App connected", `${conn.name} is ready to use.`, true, name, from);
        } catch (e) {
          await supabaseAdmin
            .from("mcp_connections")
            .update({ status: "error", oauth_state: null, updated_at: new Date().toISOString() })
            .eq("id", conn.id);
          return page(
            "Connection failed",
            e instanceof Error ? e.message : "The app could not be connected. Please try again.",
            false,
            name,
            from,
          );
        }
      },
    },
  },
});
