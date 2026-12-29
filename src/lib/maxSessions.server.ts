/**
 * Sign-ins MAX keeps for a website. After the owner signs in themselves in MAX's browser, the site's
 * cookies (never the password) are sealed for that owner and stored where only the server can read them;
 * the next job on that site starts already signed in. Only used while the owner has the setting on.
 */
import type { Jar } from "@/lib/cloudBrowser.server";
import { cookiesFor, looksSignedIn, sessionFresh, siteKey, type SiteCookie } from "@/lib/maxSessions";

const BUCKET = "max-artifacts";
const dir = (uid: string) => `_system/sessions/${uid}`;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The owner's choice in Settings → Permissions. Off unless they turned it on. */
export async function keepsSignins(uid: string): Promise<boolean> {
  try {
    const { maxPrefsFor } = await import("@/lib/auraMaxPreferences.server");
    return (await maxPrefsFor(await admin(), uid)).keepSignins === true;
  } catch { return false; }
}

/** Seals and stores the site's cookies. Null when the page is not a normal site or nothing looks like a sign-in. */
export async function storeSiteSession(uid: string, url: string, jar: Jar): Promise<string | null> {
  const site = siteKey(url);
  if (!site) return null;
  const cookies = cookiesFor(jar as SiteCookie[], site);
  if (!looksSignedIn(cookies)) return null;
  const { sealText } = await import("@/lib/maxSeal.server");
  const sealed = await sealText(JSON.stringify({ site, savedAt: new Date().toISOString(), cookies }), uid);
  const { error } = await (await admin()).storage.from(BUCKET).upload(`${dir(uid)}/${site}.bin`, new TextEncoder().encode(sealed), { contentType: "application/octet-stream", upsert: true });
  if (error) console.error("[max] kept sign-in not saved", error.message);
  return error ? null : site;
}

export async function saveSiteSession(uid: string, url: string, jar: Jar): Promise<string | null> {
  if (!jar.length || !(await keepsSignins(uid))) return null;
  return storeSiteSession(uid, url, jar);
}

export type KeptSite = { site: string; savedAt: string };
export async function listSiteSessions(uid: string): Promise<KeptSite[]> {
  const { data } = await (await admin()).storage.from(BUCKET).list(dir(uid), { limit: 100 });
  return (data ?? []).filter((f) => f.name.endsWith(".bin")).map((f) => ({ site: f.name.slice(0, -4), savedAt: String(f.updated_at ?? f.created_at ?? "") }))
    .sort((a, b) => a.site.localeCompare(b.site));
}

/** The kept cookies for the page's site (or its parent / sub-site), opened only for their owner. */
export async function openSiteSession(uid: string, url: string): Promise<Jar | null> {
  const site = siteKey(url);
  if (!site) return null;
  const sb = await admin();
  const names = (await listSiteSessions(uid)).map((k) => k.site);
  const hit = names.find((s) => s === site) ?? names.find((s) => site.endsWith(`.${s}`) || s.endsWith(`.${site}`));
  if (!hit) return null;
  const { data } = await sb.storage.from(BUCKET).download(`${dir(uid)}/${hit}.bin`);
  if (!data) return null;
  const { openText } = await import("@/lib/maxSeal.server");
  const plain = await openText(await data.text(), uid);
  if (!plain) return null;
  try {
    const o = JSON.parse(plain) as { site?: unknown; savedAt?: unknown; cookies?: unknown };
    if (o.site !== hit || typeof o.savedAt !== "string" || !Array.isArray(o.cookies)) return null;
    if (!sessionFresh(o.savedAt)) { await sb.storage.from(BUCKET).remove([`${dir(uid)}/${hit}.bin`]); return null; }
    const cookies = cookiesFor(o.cookies as SiteCookie[], hit);
    return cookies.length ? (cookies as Jar) : null;
  } catch { return null; }
}

export async function loadSiteSession(uid: string, url: string): Promise<Jar | null> {
  if (!(await keepsSignins(uid))) return null;
  return openSiteSession(uid, url);
}

/** Forgets one site, or every kept sign-in when no site is given. */
export async function forgetSiteSession(uid: string, site?: string): Promise<number> {
  const sb = await admin();
  const all = (await listSiteSessions(uid)).map((k) => k.site);
  const gone = site ? all.filter((s) => s === siteKey(`https://${site}`)) : all;
  if (!gone.length) return 0;
  const { error } = await sb.storage.from(BUCKET).remove(gone.map((s) => `${dir(uid)}/${s}.bin`));
  return error ? 0 : gone.length;
}
