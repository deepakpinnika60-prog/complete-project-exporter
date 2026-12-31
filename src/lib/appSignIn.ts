/** Browser-side pieces of sign-in: starting Google, and the phone app's hand-over (see appHandoff.ts). */
import { Capacitor } from "@capacitor/core";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { parseConnectDone } from "@/lib/connectReturn";
import { appHome, appSignInUrl, isAppScheme, newHandoffKeys, openInApp, parseAppReturn } from "@/lib/appHandoff";

const KEY_STORE = "aura.handoffKey";

export const inPhoneApp = () => Capacitor.isNativePlatform();

/** Starts Google sign-in in this browser and comes back to `page` on this same site. */
export async function startGoogleSignIn(page: "/" | "/max" | "/app-signin" = "/"): Promise<void> {
  const origin = window.location.origin;
  const host = window.location.hostname;
  const onLovableHost = host.endsWith(".lovable.app") || host.endsWith(".lovableproject.com") || host === "localhost";
  if (onLovableHost) {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: page === "/" ? origin : `${origin}${page}` });
    if (result.error) throw result.error;
    return;
  }
  // Custom domain (auramax.space via Cloudflare) is not on the managed broker's list — go straight to the backend.
  // Every page of that address is on the backend's allowed list, so Google comes back to `page` itself:
  // a detour through the home page lost its way whenever the phone's browser dropped the tab's memory.
  const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: page === "/" ? origin : `${origin}${page}` } });
  if (error) throw error;
}

/** Phone app: open the phone's browser for Google, which hands the sign-in back to this app. */
export async function startAppGoogleSignIn(): Promise<void> {
  try {
    const [{ App }, { Browser }] = await Promise.all([import("@capacitor/app"), import("@capacitor/browser")]);
    const { id } = await App.getInfo();
    if (!isAppScheme(id)) throw new Error("unknown app");
    const keys = await newHandoffKeys();
    localStorage.setItem(KEY_STORE, JSON.stringify(keys.privateJwk));
    await Browser.open({ url: appSignInUrl(window.location.origin, id, keys.publicKey) });
  } catch {
    throw new Error("Google sign-in needs the latest version of this app. Update the app, or sign in with email and password.");
  }
}

/** Phone app: finish sign-in when the browser sends the person back. Safe to call on every start. */
export async function listenForAppReturn(): Promise<void> {
  if (!inPhoneApp()) return;
  const { App } = await import("@capacitor/app");
  const finish = async (url: string | undefined) => {
    // Back from connecting an app in the phone's browser: close that browser and let the open screen refresh.
    const done = parseConnectDone(url);
    if (done) {
      import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
      window.dispatchEvent(new Event("aura-apps-changed"));
      window.dispatchEvent(new CustomEvent("max-connect-done", { detail: done }));
      return;
    }
    const sealed = parseAppReturn(url);
    const saved = sealed ? localStorage.getItem(KEY_STORE) : null;
    if (!sealed || !saved) return;
    // One try per sign-in: the key is dropped before use, so a repeated link does nothing.
    localStorage.removeItem(KEY_STORE);
    try {
      const pass = await openInApp(JSON.parse(saved) as JsonWebKey, sealed);
      const { error } = await supabase.auth.verifyOtp({ token_hash: pass, type: "magiclink" });
      if (error) throw error;
    } catch {
      const { toast } = await import("sonner");
      toast.error("Sign-in did not finish. Please try again.");
      return;
    }
    import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
    const { id } = await App.getInfo();
    window.location.replace(isAppScheme(id) ? appHome(id) : "/");
  };
  await App.addListener("appUrlOpen", (event) => void finish(event.url));
  // The phone may have closed the app while the browser was open: the link then arrives as the launch link.
  void App.getLaunchUrl().then((launch) => finish(launch?.url)).catch(() => {});
}
