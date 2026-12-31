/**
 * Where a person lands after connecting an app (Google apps, plugin apps). The connect page runs in a
 * popup on the web, in the phone's browser for the phone apps, or in the same tab when popups are
 * blocked. Every case must end back inside the app by itself, never on a "go back" page.
 */
import { isAppScheme, type AppScheme } from "@/lib/appHandoff";

/** Who started the connect: one of the phone apps, or the MAX / AURA web screens. */
export type ConnectFrom = AppScheme | "max" | "aura";
export const isConnectFrom = (v: unknown): v is ConnectFrom => v === "max" || v === "aura" || isAppScheme(v);

const CODES: Record<ConnectFrom, string> = { "com.neuron.max": "m", "com.jarvis.voiceassistant": "j", max: "w", aura: "a" };
/** One letter for the signed return state. */
export const fromCode = (from: ConnectFrom | undefined) => (from ? CODES[from] : "");
export function codeFrom(code: string | undefined): ConnectFrom | undefined {
  return (Object.keys(CODES) as ConnectFrom[]).find((k) => CODES[k] === code);
}

const APP_ID = /^[a-z0-9_-]{1,40}$/i;
/** The link that brings the person back into the phone app after connecting. Uses the app's existing `auth` link. */
export function connectDoneUrl(scheme: AppScheme, app: string, ok: boolean): string {
  return `${scheme}://auth?done=${encodeURIComponent(APP_ID.test(app) ? app : "app")}&ok=${ok ? 1 : 0}`;
}
/** Reads a connect return out of a link that opened the app; null for any other link (sign-in passes included). */
export function parseConnectDone(url: string | null | undefined): { app: string; ok: boolean } | null {
  if (!url) return null;
  const m = /^([a-z0-9.]+):\/\/auth\/?\?(.*)$/i.exec(url.trim());
  if (!m || !isAppScheme(m[1]?.toLowerCase())) return null;
  const q = new URLSearchParams(m[2] ?? "");
  const app = q.get("done");
  return app && APP_ID.test(app) ? { app, ok: q.get("ok") === "1" } : null;
}

/** Browser storage key the same-tab return leaves for the MAX screen to show its confirmation. */
export const CONNECT_NOTE = "max.connectDone";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type ConnectResult = {
  ok: boolean;
  /** Short id of what was connected (google_mail, a plugin name). */
  app: string;
  /** Name shown to the person. */
  name: string;
  text: string;
  from?: ConnectFrom | undefined;
  /** postMessage type the opener listens for. */
  message: "auraGoogleConnected" | "aura-mcp";
};

/** The page shown for a moment after the provider sends the person back. It hands over to the app by itself. */
export function connectReturnPage(r: ConnectResult): string {
  const scheme = isAppScheme(r.from) ? r.from : null;
  const home = r.from === "aura" || r.from === "com.jarvis.voiceassistant" ? "/" : "/max";
  const product = home === "/" ? "AURA" : "MAX";
  const appLink = scheme ? connectDoneUrl(scheme, r.app, r.ok) : "";
  const data = JSON.stringify({ type: r.message, ok: r.ok, status: r.ok ? "connected" : "error", app: r.app, name: r.name, appLink, home, note: CONNECT_NOTE }).replace(/<\//g, "<\\/");
  const title = r.ok ? `${r.name} connected` : `${r.name} not connected`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>
:root{color-scheme:light dark;--bg:#f6f9fc;--card:#fff;--ink:#142033;--soft:#5b6b80;--line:#dce6f2;--blue:#3b78d8;--on:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#0d1420;--card:#141e2e;--ink:#eef4fc;--soft:#93a3b8;--line:#243347;--blue:#6ba6ff;--on:#0d1420}}
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;background:var(--bg);color:var(--ink);font:16px/1.5 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,system-ui,sans-serif}
main{width:100%;max-width:360px;padding:30px 24px 24px;border-radius:26px;background:var(--card);border:1px solid var(--line);text-align:center;box-shadow:0 10px 40px #1320331a}
.mark{width:64px;height:64px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;background:${r.ok ? "color-mix(in oklab,var(--blue) 14%,transparent)" : "#b3261e1f"};color:${r.ok ? "var(--blue)" : "#d2483f"}}
h1{margin:0 0 6px;font-size:21px;font-weight:700;letter-spacing:-.02em}p{margin:0;color:var(--soft);font-size:15px}
a{display:flex;align-items:center;justify-content:center;height:50px;margin-top:22px;border-radius:999px;background:var(--blue);color:var(--on);font-weight:600;text-decoration:none}
small{display:block;margin-top:12px;color:var(--soft);font-size:13px}
</style></head><body><main>
<div class="mark"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${r.ok ? '<path d="M20 6 9 17l-5-5"/>' : '<path d="M18 6 6 18M6 6l12 12"/>'}</svg></div>
<h1>${esc(title)}</h1><p>${esc(r.text)}</p>
<a id="back" href="${esc(appLink || home)}">${scheme ? `Open ${product}` : `Back to ${product}`}</a>
<small id="hint">Taking you back to ${product}…</small>
</main><script>
(function(){var d=${data};
try{if(window.opener&&window.opener!==window){window.opener.postMessage(d,window.location.origin);setTimeout(function(){window.close()},700);return}}catch(e){}
if(d.appLink){setTimeout(function(){window.location.href=d.appLink},350);setTimeout(function(){var h=document.getElementById("hint");if(h)h.textContent="If ${product} did not open, tap the button."},2500);return}
try{sessionStorage.setItem(d.note,JSON.stringify({name:d.name,ok:d.ok}))}catch(e){}
setTimeout(function(){window.location.replace(d.home)},900);
})();
</script></body></html>`;
}

export const connectReturnResponse = (r: ConnectResult) =>
  new Response(connectReturnPage(r), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
