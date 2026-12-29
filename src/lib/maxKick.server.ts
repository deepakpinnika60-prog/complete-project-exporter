/**
 * Keeps MAX working with the app closed. The scheduled wake-up hangs up after a few seconds, and the
 * host stops a request whose caller has gone, so real work is started here instead: the server asks
 * the database (`max_kick`) to call `/api/public/max-run` and stay on the line for minutes. Each call
 * carries a short-lived signed pass made from a server-only key, and re-starts itself while work is left.
 */
import { HOSTING_URL, SITE_URL } from "@/lib/siteUrl";

const PASS_MS = 10 * 60_000;
/** A chain of back-to-back runs ends here; the next scheduled wake-up starts a new one. */
export const MAX_HOPS = 40;

const hex = (u: Uint8Array) => Array.from(u, (b) => b.toString(16).padStart(2, "0")).join("");

async function sign(msg: string): Promise<string> {
  const base = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
  if (!base) throw new Error("run key missing");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`aura-max-run:${base}`));
  const key = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg))));
}

export async function makeRunPass(hop = 0, now = Date.now()): Promise<string> {
  const body = `${now + PASS_MS}.${Math.max(0, Math.floor(hop))}`;
  return `${body}.${await sign(body)}`;
}

/** The hop number of a valid pass; null when it is forged, malformed or expired. */
export async function readRunPass(pass: string, now = Date.now()): Promise<number | null> {
  const m = /^(\d{13})\.(\d{1,3})\.([0-9a-f]{64})$/.exec(pass);
  if (!m || Number(m[1]) < now) return null;
  const want = await sign(`${m[1]}.${m[2]}`);
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (m[3]?.charCodeAt(i) ?? 0);
  return diff === 0 ? Number(m[2]) : null;
}

/** Where the database calls back: the host this request came in on when it is the app's own hosting address, else the fixed one. */
export function runOrigin(request?: Request): string {
  const forced = process.env["MAX_RUN_ORIGIN"]?.trim();
  if (forced) return forced.replace(/\/+$/, "");
  if (request) {
    try {
      const u = new URL(request.url);
      if (u.protocol === "https:" && u.hostname.endsWith(".lovable.app")) return u.origin;
    } catch { /* fall through */ }
  }
  return HOSTING_URL;
}

/** True on the published app (not a test copy or local run), where background runs can be reached by the database. */
export function isLiveHost(request: Request): boolean {
  try {
    const h = new URL(request.url).hostname;
    if (h === "localhost" || h.startsWith("id-preview--") || request.headers.get("x-forwarded-host")?.startsWith("id-preview--")) return false;
    return h.endsWith(".lovable.app") || h === new URL(SITE_URL).hostname;
  } catch { return false; }
}

/** A task nobody is working on and that has sat still for a moment: the open app may start a background run for it. */
export function needsKick(t: { status: string; lease_until: string | null; updated_at: string }, now = Date.now()): boolean {
  if (t.status !== "queued" && t.status !== "running") return false;
  if (t.lease_until && new Date(t.lease_until).getTime() > now) return false;
  return now - new Date(t.updated_at).getTime() >= 8000;
}

/** Starts (or continues) a background run. False when it could not be started; the scheduled wake-up tries again. */
export async function kickMaxRun(origin: string = runOrigin(), hop = 0): Promise<boolean> {
  if (hop >= MAX_HOPS) return false;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("max_kick", { target: `${origin}/api/public/max-run`, token: await makeRunPass(hop) });
    if (error) console.error("[max] background start failed", error.message);
    return !error;
  } catch (e) {
    console.error("[max] background start error", e instanceof Error ? e.message : e);
    return false;
  }
}
