import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

/** The scheduled wake-up has 5 seconds in total and needs no vault key: it must not wait for the vault. */
const NO_VAULT_WAIT = "/api/public/cron/max-tasks";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    try {
      const { ensureVaultKeys } = await import("./lib/vault.server");
      if (new URL(request.url).pathname !== NO_VAULT_WAIT) await ensureVaultKeys();
    } catch (vaultError) {
      // A vault problem must never take the page down; project secrets still work.
      console.warn("[vault] skipped", vaultError);
    }
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Defining src/start.ts opts out of Start's automatic CSRF protection, so keep it explicit
// for server functions.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
