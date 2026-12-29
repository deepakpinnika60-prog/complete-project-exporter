/** Pure rules for the sign-ins MAX keeps for a website after the owner signed in themselves. */
export type SiteCookie = { name: string; value: string; domain?: string; path?: string; secure?: boolean; httpOnly?: boolean; sameSite?: string; expires?: number };
export const SESSION_DAYS = 30;
export const SESSION_COOKIES = 60;

/** The site a page belongs to ("www." dropped); null for anything that is not a normal https site. */
export function siteKey(url: string): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const h = u.hostname.toLowerCase().replace(/^www\./, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h) && h.length <= 80 && !/^\d+(\.\d+){3}$/.test(h) ? h : null;
}

/** The cookies that belong to one site (its own name, its parent or its sub-sites), without expired ones. */
export function cookiesFor(jar: SiteCookie[], site: string, now = Date.now()): SiteCookie[] {
  return jar.filter((c) => {
    const d = String(c?.domain ?? "").toLowerCase().replace(/^\./, "").replace(/^www\./, "");
    if (!c?.name || !d || !d.includes(".") || String(c.value ?? "").length >= 4000) return false;
    if (typeof c.expires === "number" && c.expires > 0 && c.expires * 1000 < now) return false;
    return d === site || site.endsWith(`.${d}`) || d.endsWith(`.${site}`);
  }).slice(0, SESSION_COOKIES);
}

/** A set of cookies worth keeping: at least one that looks like a sign-in (not only consent or tracking). */
export function looksSignedIn(cookies: SiteCookie[]): boolean {
  return cookies.some((c) => c.httpOnly === true || /sess|auth|token|sid|login|user|account|jwt|remember/i.test(c.name));
}

export const sessionFresh = (savedAt: string, now = Date.now()) => now - Date.parse(savedAt) < SESSION_DAYS * 86_400_000;
