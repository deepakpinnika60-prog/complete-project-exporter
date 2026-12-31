/**
 * The owner's private podcast feed. Off until they turn it on; turning it on writes a random salt
 * (server-only file) and the link is derived from it, so turning it off kills the old link and
 * turning it on again gives a new one. The feed never carries storage addresses: each episode is
 * downloaded through this app, which checks the link again and hands out a short-lived address.
 */
import { EPISODE_KEY, episodeTitle, feedXml, isAudio, uidOfToken, type FeedEpisode } from "@/lib/maxPodcastFeed";
import { HOSTING_URL, SITE_URL } from "@/lib/siteUrl";
import type { MaxArtifact } from "@/lib/maxCore";

const BUCKET = "max-artifacts";
const file = (uid: string) => `_system/podcast/${uid}.json`;

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");

async function sign(uid: string, salt: string): Promise<string> {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("server key missing");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(`max-podcast-feed:${base}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${uid}.${salt}`))).slice(0, 32);
}
async function saltOf(uid: string): Promise<string | null> {
  const { data } = await (await admin()).storage.from(BUCKET).download(file(uid));
  if (!data) return null;
  try {
    const salt = (JSON.parse(await data.text()) as { salt?: unknown }).salt;
    return typeof salt === "string" && /^[0-9a-f]{32}$/.test(salt) ? salt : null;
  } catch { return null; }
}
const linkOf = async (uid: string, salt: string) => `${SITE_URL}/api/public/max-podcast/${uid.replace(/-/g, "")}${await sign(uid, salt)}`;

/** What the settings screen shows: whether the feed is on and its link. */
export async function feedState(uid: string): Promise<{ on: boolean; url: string | null }> {
  const salt = await saltOf(uid);
  return salt ? { on: true, url: await linkOf(uid, salt) } : { on: false, url: null };
}
export async function setFeed(uid: string, on: boolean): Promise<{ on: boolean; url: string | null }> {
  const bucket = (await admin()).storage.from(BUCKET);
  if (!on) {
    await bucket.remove([file(uid)]);
    return { on: false, url: null };
  }
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const { error } = await bucket.upload(file(uid), new TextEncoder().encode(JSON.stringify({ salt })), { contentType: "application/json", upsert: true });
  if (error) throw new Error("couldn't turn the feed on");
  return { on: true, url: await linkOf(uid, salt) };
}

/** The owner behind a feed link, or null when the link is wrong or was turned off. */
export async function feedOwner(token: string): Promise<string | null> {
  const uid = uidOfToken(token);
  if (!uid) return null;
  const salt = await saltOf(uid);
  if (!salt) return null;
  const want = `${uid.replace(/-/g, "")}${await sign(uid, salt)}`;
  // Same length always; compare without stopping early.
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ token.charCodeAt(i);
  return diff === 0 ? uid : null;
}

type TaskRow = { id: string; goal: string; result: string | null; updated_at: string; artifacts: MaxArtifact[] | null };
async function audioTasks(uid: string): Promise<TaskRow[]> {
  const { data } = await (await admin()).from("max_tasks").select("id,goal,result,updated_at,artifacts").eq("user_id", uid).eq("status", "done").order("updated_at", { ascending: false }).limit(80);
  return ((data ?? []) as unknown as TaskRow[]).filter((t) => (t.artifacts ?? []).some((a) => isAudio(a.mime)));
}

export async function feedFor(uid: string, token: string): Promise<string> {
  const { headline } = await import("@/lib/maxCore");
  const self = `${SITE_URL}/api/public/max-podcast/${token}`;
  const episodes: FeedEpisode[] = [];
  for (const t of await audioTasks(uid)) {
    for (const a of (t.artifacts ?? []).filter((x) => isAudio(x.mime))) {
      const key = a.path.startsWith(`${uid}/`) ? a.path.slice(uid.length + 1) : "";
      if (!EPISODE_KEY.test(key)) continue;
      episodes.push({ guid: `max-${key}`, title: episodeTitle(t.goal, t.updated_at), summary: headline(t.result ?? "", 300), url: `${self}?ep=${encodeURIComponent(key)}`, bytes: a.size, mime: a.mime, date: t.updated_at });
    }
  }
  return feedXml({ title: "MAX — my briefings", description: "Episodes MAX recorded for you. This feed is private to its link.", link: `${SITE_URL}/max`, self, image: `${HOSTING_URL}/max-icon-512.png`, episodes: episodes.slice(0, 50) });
}

/** A short-lived address for one episode of this owner; null when the file is not one of their recorded episodes. */
export async function episodeUrl(uid: string, key: string): Promise<string | null> {
  if (!EPISODE_KEY.test(key)) return null;
  const path = `${uid}/${key}`;
  const taskId = key.slice(0, 36);
  const { data } = await (await admin()).from("max_tasks").select("artifacts").eq("id", taskId).eq("user_id", uid).maybeSingle();
  const found = ((data?.artifacts ?? []) as unknown as MaxArtifact[]).find((a) => a.path === path && isAudio(a.mime));
  if (!found) return null;
  const { data: signed } = await (await admin()).storage.from(BUCKET).createSignedUrl(path, 3600);
  return signed?.signedUrl ?? null;
}
