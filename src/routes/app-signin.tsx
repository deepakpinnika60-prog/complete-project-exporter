import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AuraLogo } from "@/components/AuraMark";
import { MaxAuthStage, WelcomeSky } from "@/components/AuraMaxWelcome";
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
/** Set once this page has restarted Google by itself, so a sign-in that keeps failing ends in a button, not a loop. */
const RETRIED = "aura.appSignIn.retried";
const ASK_TTL_MS = 15 * 60_000;
type Ask = { app: AppScheme; key: string };
type View = { step: "loading" } | { step: "invalid" } | { step: "google"; ask: Ask } | { step: "ready"; ask: Ask; link: string; email: string } | { step: "failed"; ask: Ask; message: string };

/** The app's request outlives the trip to Google even when the phone's browser forgets the tab: it is kept for a few minutes in both stores. It holds only the app's public key. */
function saveAsk(ask: Ask | null) {
  for (const store of [() => sessionStorage, () => localStorage]) {
    try {
      if (ask) store().setItem(STORE, JSON.stringify({ ...ask, at: Date.now() }));
      else store().removeItem(STORE);
    } catch { /* storage blocked */ }
  }
}
function savedAsk(): Ask | null {
  for (const store of [() => sessionStorage, () => localStorage]) {
    try {
      const saved = JSON.parse(store().getItem(STORE) ?? "null") as (Partial<Ask> & { at?: number }) | null;
      const fresh = typeof saved?.at !== "number" || Date.now() - saved.at < ASK_TTL_MS;
      if (saved && fresh && isAppScheme(saved.app) && isHandoffKey(saved.key)) return { app: saved.app, key: saved.key };
    } catch { /* nothing saved */ }
  }
  return null;
}

function readAsk(): { ask: Ask | null; fresh: boolean } {
  const url = new URL(window.location.href);
  const app = url.searchParams.get("app");
  const key = url.searchParams.get("k");
  if (isAppScheme(app) && isHandoffKey(key)) {
    saveAsk({ app, key });
    try { sessionStorage.removeItem(RETRIED); } catch { /* storage blocked */ }
    window.history.replaceState(null, "", url.pathname);
    return { ask: { app, key }, fresh: true };
  }
  return { ask: savedAsk(), fresh: false };
}

const askPass = (key: string, token: string) =>
  fetch("/api/app-handoff", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ key }),
  });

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
        let email = data.session.user.email ?? "";
        let res = await askPass(ask.key, data.session.access_token);
        if (res.status === 401) {
          // An old sign-in left in this browser: renew it once before giving up on it.
          const renewed = await supabase.auth.refreshSession();
          if (renewed.data.session) {
            email = renewed.data.session.user.email ?? email;
            res = await askPass(ask.key, renewed.data.session.access_token);
          }
        }
        if (!alive) return;
        if (res.status === 401) {
          // The old sign-in is dead: forget it here and go to Google again instead of showing an error.
          await supabase.auth.signOut({ scope: "local" }).catch(() => {});
          if (!alive) return;
          setView({ step: "google", ask });
          let retried = false;
          try { retried = sessionStorage.getItem(RETRIED) === "1"; sessionStorage.setItem(RETRIED, "1"); } catch { retried = true; }
          if (!retried) void google(ask);
          return;
        }
        const body = (await res.json().catch(() => ({}))) as { sealed?: string; error?: string };
        if (!alive) return;
        if (!res.ok || !body.sealed) throw new Error(body.error || "Could not continue to the app. Try again.");
        saveAsk(null);
        try { sessionStorage.removeItem(RETRIED); } catch { /* storage blocked */ }
        const link = appReturnUrl(ask.app, body.sealed);
        setView({ step: "ready", ask, link, email });
        window.location.href = link;
      } catch (e) {
        if (alive) setView({ step: "failed", ask, message: e instanceof Error ? e.message : "Could not continue to the app. Try again." });
      }
    })();
    return () => { alive = false; };
    // Runs once: the page reads its request from the address and continues from there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const name = "ask" in view ? appName(view.ask.app) : "the app";
  const max = "ask" in view && view.ask.app === MAX_APP;
  const button = max ? "mx-welcome-go" : "mt-8 flex w-full items-center justify-center rounded-xl bg-foreground py-3 text-[15px] font-medium text-background transition hover:opacity-90 disabled:opacity-50";
  const title = max ? "mx-auth-title" : "mt-8 font-serif text-3xl leading-tight";
  const text = max ? "mx-auth-sub" : "mt-2 break-words text-base text-muted-foreground";

  const steps = (
    <>
      {view.step === "loading" && <p role="status" className={max ? text : "mt-8 text-base text-muted-foreground"}>Signing you in…</p>}
      {view.step === "invalid" && (
        <>
          <h1 className={title}>Open this from the app</h1>
          <p className={text}>Go back to the AURA or MAX app and tap “Sign in with Google” there.</p>
        </>
      )}
      {view.step === "google" && (
        <>
          <h1 className={title}>Sign in to {name}</h1>
          <p className={text}>Sign in with Google here, then you go straight back to the app.</p>
          <button type="button" disabled={busy} onClick={() => void google(view.ask)} className={button}>
            {busy ? "Opening Google…" : "Continue with Google"}
          </button>
        </>
      )}
      {view.step === "ready" && (
        <>
          <h1 className={title}>You’re signed in</h1>
          <p className={text}>{view.email ? `${view.email} — ` : ""}tap below if {name} did not open by itself.</p>
          <a href={view.link} className={`${button} ${max ? "grid place-items-center no-underline" : ""}`}>Open {name}</a>
        </>
      )}
      {view.step === "failed" && (
        <>
          <h1 className={title}>That didn’t work</h1>
          <p role="alert" className={text}>{view.message}</p>
          <button type="button" onClick={() => window.location.reload()} className={button}>Try again</button>
        </>
      )}
    </>
  );

  if (max) {
    const pose = view.step === "ready" ? "done" : view.step === "failed" ? "error" : view.step === "google" && !busy ? "idle" : "busy";
    return (
      <main className="max-workspace mx-signin mx-welcome mx-auth">
        <WelcomeSky />
        <div className="mx-auth-grid">
          <div className="mx-auth-panel mx-rise">
            <MaxAuthStage pose={pose} say={view.step === "ready" ? "All set!" : view.step === "google" && !busy ? "Almost there!" : undefined} />
            <div className="mx-welcome-card">{steps}</div>
          </div>
        </div>
      </main>
    );
  }
  return (
    <main className="auth-light flex min-h-screen w-full flex-col items-center justify-center bg-background px-5 py-10 text-center text-foreground">
      <div className="w-full max-w-[380px]">
        <div className="flex justify-center"><AuraLogo size={44} /></div>
        {steps}
      </div>
    </main>
  );
}
