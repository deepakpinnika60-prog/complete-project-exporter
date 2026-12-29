/**
 * Personal Ideas and Feed for MAX: once a day MAX looks at what it knows about the owner
 * (memory, recent work, goals, the feed prompt) and prepares ideas it can do plus fresh reading.
 * The day's result is kept in the owner's private folder so opening the app again costs nothing.
 */
import { indiaDay, parseDiscover, siteOf, type MaxDiscover, type MaxFound } from "./maxMakes";

const PROMPT = `You are MAX, a personal agent that suggests useful work before being asked. From what you know about this person, propose things MAX can do for them today and what they would enjoy reading.
Return ONLY JSON: {"ideas":[{"title":"3-5 words","goal":"the exact instruction the person would send MAX, complete and specific","why":"one short line tying it to something you know about them"}],"queries":["web search for fresh content they would like","a second, different one"]}
Rules: exactly 4 ideas, each different in kind — mix research, a follow-up on their recent work or goals, something MAX makes (a two-host podcast briefing, a tracker or dashboard mini app, a document or spreadsheet), and one money- or time-saving check. Build only on the facts given; never invent facts about the person. When little is known, give broadly useful ideas and say "A good first task" as the why. Queries: 3-8 keywords, about their interests or the FEED PROMPT, for this month. Use the language their recent tasks are written in.`;

const day = () => indiaDay();

export async function discover(userId: string, prompt: string, fresh = false): Promise<MaxDiscover> {
  const { supabaseAdmin: sb } = await import("@/integrations/supabase/client.server");
  const path = `${userId}/appdata/discover.json`;
  const today = day();
  let stale: MaxDiscover | null = null;
  try {
    const { data } = await sb.storage.from("max-artifacts").download(path);
    if (data) stale = JSON.parse(await data.text()) as MaxDiscover;
  } catch { stale = null; }
  // One preparation a day (a changed feed prompt earns one more).
  if (stale && stale.day === today && (stale.prompt === prompt || !fresh)) return stale;

  const [mem, tasks] = await Promise.all([
    sb.from("memories").select("content").eq("user_id", userId).not("content", "like", "[%").order("created_at", { ascending: false }).limit(40),
    sb.from("max_tasks").select("goal,status").eq("user_id", userId).order("created_at", { ascending: false }).limit(12),
  ]);
  const facts = (mem.data ?? []).map((m) => `- ${m.content.slice(0, 200)}`).join("\n").slice(0, 3000);
  const recent = (tasks.data ?? []).map((t) => `- (${t.status}) ${t.goal.replace(/^\[[^\]]*\]\s*/, "").slice(0, 160)}`).join("\n");
  const ask = `TODAY: ${new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full" })}\nFEED PROMPT: ${prompt || "(none)"}\nWHAT MAX KNOWS:\n${facts || "(nothing yet)"}\nRECENT TASKS:\n${recent || "(none yet)"}`;
  let found = parseDiscover("");
  // The free models are sometimes busy for a moment: one more try before giving up for now.
  for (let attempt = 0; attempt < 2 && !found.ideas.length; attempt++) {
    try {
      const { operatorLLM } = await import("@/lib/operatorBrain.server");
      found = parseDiscover(await operatorLLM("compose", PROMPT, ask, { maxWaitMs: 20_000, maxTokens: 1500 }));
    } catch { /* try once more */ }
  }
  const ideas = found.ideas;
  // The owner's own feed prompt is always searched, even when no searches were suggested.
  const queries = found.queries.length ? found.queries : prompt ? [prompt.slice(0, 120)] : [];
  if (!ideas.length && stale) return stale;
  const posts: MaxFound[] = [];
  if (queries.length) {
    const { tavilySearch } = await import("@/lib/tavily.server");
    const { rankSources } = await import("@/lib/maxCore");
    const hits = (await Promise.all(queries.map((q) => tavilySearch(q, 4, AbortSignal.timeout(12_000)).catch(() => [])))).flat();
    for (const h of rankSources(hits.map(({ raw: _r, pictures: _p, ...h }) => h), 6)) {
      if (!/^https:\/\//.test(h.url)) continue;
      posts.push({ title: h.title.slice(0, 140), url: h.url, site: siteOf(h.url), snippet: (h.snippet ?? "").replace(/[#|*_`>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 220) });
    }
  }
  const out: MaxDiscover = { day: today, prompt, ideas, posts };
  if (ideas.length) await sb.storage.from("max-artifacts").upload(path, new TextEncoder().encode(JSON.stringify(out)), { contentType: "application/json", upsert: true }).catch(() => null);
  return out;
}
