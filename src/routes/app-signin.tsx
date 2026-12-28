import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuraLogo } from "@/components/AuraMark";
import { AuraMaxBrand } from "@/components/AuraMaxBrand";
import { MAX_APP, appName, appReturnUrl, isAppScheme, isHandoffKey, type AppScheme } from "@/lib/appHandoff";
import { startGoogleSignIn } from "@/lib/appSignIn";

export const Route = createFileRoute("/app-signin")({
  head: () => ({
    meta: [
      { title: "Sign in to the app — AURA" },
      { name: "description", content: "Finish signing in to the AURA or MAX phone app with Google." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Sign in to the app — AURA" },
      { property: "og:description", content: "Finish signing in to the AURA or MAX phone app with Google." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppSignIn,
});

const STORE = "aura.appSignIn";
type Ask = { app: AppScheme; key: string };
type View = { step: "loading" } | { step: "invalid" } | { step: "google"; ask: Ask } | { step: "ready"; ask: Ask; link: string; email: string } | { step: "failed"; ask: Ask; message: string };

function readAsk(): { ask: Ask | null; fresh: boolean } {
  const url = new URL(window.location.href);
  const app = url.searchParams.get("app");
  const key = url.searchParams.get("k");
  if (isAppScheme(app) && isHandoffKey(key)) {
    try { sessionStorage.setItem(STORE, JSON.stringify({ app, key })); } catch { /* storage blocked */ }
    window.history.replaceState(null, "", url.pathname);
    return { ask: { app, key }, fresh: true };
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as Partial<Ask> | null;
    if (saved && isAppScheme(saved.app) && isHandoffKey(saved.key)) return { ask: { app: saved.app, key: saved.key }, fresh: false };
  } catch { /* nothing saved */ }
  return { ask: null, fresh: false };
}

function AppSignIn() {
  const [view, setView] = useState<View>({ step: "loading" });
  const [busy, setBusy] = useState(false);

  const google = async (ask: Ask) => {
    setBusy(true);
    try {
      await startGoogleSignIn("/app-signin");
    } catch (e) {
      setView({ step: "failed", ask, message: e instanceof Error ? e.message : "Google sign-in failed. Try again." });
    }
    setBusy(false);
  };

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { ask, fresh } = readAsk();
      if (!ask) return setView({ step: "invalid" });
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        setView({ step: "google", ask });
        if (fresh) void google(ask);
        return;
      }
      try {
        const res = await fetch("/api/app-handoff", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify({ key: ask.key }),
        });
        const body = (await res.json().catch(() => ({}))) as { sealed?: string; error?: string };
        if (!alive) return;
        if (!res.ok || !body.sealed) throw new Error(body.error || "Could not continue to the app. Try again.");
        try { sessionStorage.removeItem(STORE); } catch { /* storage blocked */ }
        const link = appReturnUrl(ask.app, body.sealed);
        setView({ step: "ready", ask, link, email: data.session.user.email ?? "" });
        window.location.href = link;
      } catch (e) {
        if (alive) setView({ step: "failed", ask, message: e instanceof Error ? e.message : "Could not continue to the app. Try again." });
      }
    })();
    return () => { alive = false; };
    // Runs once: the page reads its request from the address and continues from there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const button = "flex w-full items-center justify-center rounded-xl bg-foreground py-3 text-[15px] font-medium text-background transition hover:opacity-90 disabled:opacity-50";
  const name = "ask" in view ? appName(view.ask.app) : "the app";

  return (
    <main className="auth-light flex min-h-screen w-full flex-col items-center justify-center bg-background px-5 py-10 text-center text-foreground">
      <div className="w-full max-w-[380px]">
        <div className="flex justify-center">{"ask" in view && view.ask.app === MAX_APP ? <AuraMaxBrand size={120} /> : <AuraLogo size={44} />}</div>
        {view.step === "loading" && <p role="status" className="mt-8 text-base text-muted-foreground">Signing you in…</p>}
        {view.step === "invalid" && (
          <>
            <h1 className="mt-8 font-serif text-3xl leading-tight">Open this from the app</h1>
            <p className="mt-2 text-base text-muted-foreground">Go back to the AURA or MAX app and tap “Sign in with Google” there.</p>
          </>
        )}
        {view.step === "google" && (
          <>
            <h1 className="mt-8 font-serif text-3xl leading-tight">Sign in to {name}</h1>
            <p className="mt-2 text-base text-muted-foreground">Sign in with Google here, then you go straight back to the app.</p>
            <button type="button" disabled={busy} onClick={() => void google(view.ask)} className={`${button} mt-8`}>
              {busy ? "Opening Google…" : "Continue with Google"}
            </button>
          </>
        )}
        {view.step === "ready" && (
          <>
            <h1 className="mt-8 font-serif text-3xl leading-tight">You’re signed in</h1>
            <p className="mt-2 break-words text-base text-muted-foreground">{view.email ? `${view.email} — ` : ""}tap below if {name} did not open by itself.</p>
            <a href={view.link} className={`${button} mt-8`}>Open {name}</a>
          </>
        )}
        {view.step === "failed" && (
          <>
            <h1 className="mt-8 font-serif text-3xl leading-tight">That didn’t work</h1>
            <p role="alert" className="mt-2 text-base text-muted-foreground">{view.message}</p>
            <button type="button" onClick={() => window.location.reload()} className={`${button} mt-8`}>Try again</button>
          </>
        )}
      </div>
    </main>
  );
}
