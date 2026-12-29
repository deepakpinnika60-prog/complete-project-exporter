/** Pure helpers for what MAX makes besides documents: podcast audio, pictures and small working apps. */

export const PODCAST_HOSTS = ["Maya", "Arjun"] as const;
export const PODCAST_MAX_WORDS = 520;

export type PodcastLine = { host: (typeof PODCAST_HOSTS)[number]; text: string };

/** Reads "MAYA: ..." / "ARJUN: ..." lines; anything else is dropped. Stops at the word budget. */
export function parseScript(raw: string, maxWords = PODCAST_MAX_WORDS): PodcastLine[] {
  const out: PodcastLine[] = [];
  let words = 0;
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:[-*]\s*)?\**\s*(maya|arjun)\s*\**\s*[:：]\s*\**\s*(.+)$/i);
    if (!m) continue;
    const text = (m[2] ?? "").replace(/[*_`#]/g, "").trim();
    if (!text) continue;
    const n = text.split(/\s+/).length;
    if (words + n > maxWords && out.length >= 2) break;
    words += n;
    out.push({ host: (m[1] ?? "").toLowerCase() === "maya" ? "Maya" : "Arjun", text });
  }
  return out;
}

export const scriptText = (lines: PodcastLine[]) => lines.map((l) => `${l.host}: ${l.text}`).join("\n");

/** Wraps raw 16-bit mono PCM in a WAV header so every browser can play it. */
export function pcmToWav(pcm: Uint8Array, rate = 24000): Uint8Array {
  const out = new Uint8Array(44 + pcm.length);
  const v = new DataView(out.buffer);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); str(8, "WAVE"); str(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

export const wavSeconds = (bytes: number, rate = 24000) => Math.max(0, Math.round((bytes - 44) / (rate * 2)));
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A short safe file name from a title. */
export function fileSlug(title: string, fallback = "max"): string {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return s || fallback;
}

/** Up to three picture descriptions from a step brief (one per line, or the whole brief). */
export function picturePrompts(brief: string, limit = 3): string[] {
  const lines = brief.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter((l) => l.length > 3);
  const list = lines.length > 1 ? lines : [brief.trim()];
  return list.map((l) => l.replace(/^(please\s+)?(generate|create|make|draw|design)\s+(me\s+)?/i, "").slice(0, 600)).filter(Boolean).slice(0, limit);
}

/** Pulls the single HTML page out of a model reply; null when it is not a real page. */
export function htmlFromReply(raw: string): string | null {
  const fenced = raw.match(/```(?:html)?\s*\n([\s\S]*?)```/i);
  const html = (fenced?.[1] ?? raw).trim();
  if (html.length < 300 || !/<(?:!doctype|html|body|div|main)\b/i.test(html) || !/<script\b/i.test(html)) return null;
  return html;
}

/** Locks a MAX-made app inside its frame: no network, plus the saved-data bridge to MAX. */
/** Last line of defence for phones: a page MAX built never scrolls sideways. */
const APP_FIT = `<style>html,body{max-width:100%;overflow-x:hidden}</style>`;
const APP_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:">`;
const APP_BRIDGE = `<script>(function(){var w={},n=0;window.addEventListener("message",function(e){var d=e.data;if(d&&d.t==="max-store-r"&&w[d.id]){w[d.id](d.value);delete w[d.id];}});function ask(op,key,value){return new Promise(function(res){var id=++n;w[id]=res;parent.postMessage({t:"max-store",op:op,key:String(key),value:value,id:id},"*");setTimeout(function(){if(w[id]){delete w[id];res(null);}},4000);});}window.maxStore={get:function(k){return ask("get",k);},set:function(k,v){return ask("set",k,v);}};
var S=__MAX_STATE__,mem={};for(var k in S){if(k.indexOf("ls:")===0&&typeof S[k]==="string")mem[k.slice(3)]=S[k];}
var ls={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(mem,k)?mem[k]:null;},setItem:function(k,v){k=String(k);mem[k]=String(v);ask("set","ls:"+k,mem[k]);},removeItem:function(k){k=String(k);delete mem[k];ask("set","ls:"+k,null);},clear:function(){Object.keys(mem).forEach(function(k){ls.removeItem(k);});},key:function(i){return Object.keys(mem)[i]||null;}};
Object.defineProperty(ls,"length",{get:function(){return Object.keys(mem).length;}});
try{Object.defineProperty(window,"localStorage",{value:ls,configurable:true});}catch(e){}
window.addEventListener("error",function(e){parent.postMessage({t:"max-app-error",msg:String(e.message||"error").slice(0,200)},"*");});})();</script>`;
/** Names of saved values that belong to the app's device storage (kept with the owner's account instead). */
export const APP_LS_PREFIX = "ls:";
/**
 * The page as it runs inside MAX: locked to no network, with the saved-data bridge, a device-storage
 * stand-in seeded from `state` (so apps and the App Kit that save with localStorage keep their data in
 * the owner's account), and the App Kit when `kit` is given.
 */
export function framedApp(html: string, opts: { state?: Record<string, unknown>; kit?: string } = {}): string {
  const seed: Record<string, string> = {};
  for (const [k, v] of Object.entries(opts.state ?? {})) if (k.startsWith(APP_LS_PREFIX) && typeof v === "string") seed[k] = v;
  // "<" is escaped so saved text can never close the script tag.
  const head = APP_CSP + APP_FIT + APP_BRIDGE.replace("__MAX_STATE__", () => JSON.stringify(seed).replace(/</g, "\\u003c")) + (opts.kit ?? "");
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + head) : head + html;
}

/** Where one mini app's saved data lives for its owner. */
export function appDataPath(userId: string, artifactPath: string): string | null {
  if (!artifactPath.startsWith(`${userId}/`) || artifactPath.includes("..") || !/\.html$/i.test(artifactPath)) return null;
  let h = 5381;
  for (let i = 0; i < artifactPath.length; i++) h = ((h * 33) ^ artifactPath.charCodeAt(i)) >>> 0;
  return `${userId}/appdata/${h.toString(36)}.json`;
}
export const APP_DATA_MAX = 200_000;

export type MaxIdea = { title: string; goal: string; why: string };
export type MaxFound = { title: string; url: string; site: string; snippet: string };
export type MaxDiscover = { day: string; prompt: string; ideas: MaxIdea[]; posts: MaxFound[] };

/** Reads the planner's JSON for the personal Ideas and Feed: up to 4 ideas and 2 web searches. */
export function parseDiscover(raw: string): { ideas: MaxIdea[]; queries: string[] } {
  const m = raw.match(/\{[\s\S]*\}/);
  let v: { ideas?: unknown; queries?: unknown } = {};
  if (m) { try { v = JSON.parse(m[0]) as typeof v; } catch { v = {}; } }
  const str = (x: unknown, max: number) => String(x ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const ideas = (Array.isArray(v.ideas) ? v.ideas : []).map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return { title: str(o["title"], 60), goal: str(o["goal"], 400), why: str(o["why"], 140) };
  }).filter((i) => i.title.length > 2 && i.goal.length >= 8).slice(0, 4);
  const queries = (Array.isArray(v.queries) ? v.queries : []).map((q) => str(q, 120)).filter((q) => q.length > 3).slice(0, 2);
  return { ideas, queries };
}

export const siteOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
/** The calendar day in India, which is when "today's" ideas and feed roll over. */
export const indiaDay = (at = new Date()) => at.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
