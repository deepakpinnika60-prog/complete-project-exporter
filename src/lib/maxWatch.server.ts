/**
 * MAX working without being asked. For owners who turned it on (AURA Ultra / admin), the background run
 * looks at their mail, calendar and goals every half hour, tells them what needs them, may start a task
 * to prepare it (a small daily number, research and drafts only), and starts the morning audio briefing
 * at their hour. The settings row is written only here; a screen can read it but not change it.
 */
import { appendLog, MAX_ACTIVE_PER_USER, parsePlan, type MaxStep } from "@/lib/maxCore";
import {
  briefingGoal, briefingSteps, countAuto, eventNotice, goalNotices, localDay, MAIL_TRIAGE, mayAuto, mergeNotices, nextHourAt, noticeAlert,
  ownFacts, parseEventLines, parseMailLines, parseTriage, rememberSeen, soonEvents, WATCH_EVERY_MS,
  type MaxNotice, type WatchGoal, type WatchState, type WatchView,
} from "@/lib/maxWatch";

type Row = {
  user_id: string; watch_on: boolean; auto_on: boolean; brief_on: boolean; brief_hour: number; tz_min: number;
  next_check_at: string | null; next_brief_at: string | null; last_check_at: string | null; state: unknown; notices: unknown;
};
const COLS = "user_id,watch_on,auto_on,brief_on,brief_hour,tz_min,next_check_at,next_brief_at,last_check_at,state,notices";
/** A briefing that could not start within this long of its hour waits for the next morning. */
const BRIEF_LATE_MS = 3 * 60 * 60_000;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

async function rowFor(userId: string): Promise<Row | null> {
  const { data } = await (await admin()).from("max_watch").select(COLS).eq("user_id", userId).maybeSingle();
  return (data as Row | null) ?? null;
}

async function googleApps(userId: string): Promise<string[]> {
  try { return await (await import("@/lib/maxApps.server")).googleReadable(userId); } catch { return []; }
}

export async function watchView(userId: string): Promise<WatchView> {
  const [row, google] = await Promise.all([rowFor(userId), googleApps(userId)]);
  return {
    watchOn: row?.watch_on ?? false, autoOn: row?.auto_on ?? false, briefOn: row?.brief_on ?? false, briefHour: row?.brief_hour ?? 7,
    notices: arr<MaxNotice>(row?.notices), lastCheckAt: row?.last_check_at ?? null, nextBriefAt: row?.brief_on ? row.next_brief_at : null,
    mail: google.includes("google_mail"), calendar: google.includes("google_calendar"),
  };
}

export type WatchPatch = { watchOn?: boolean; autoOn?: boolean; briefOn?: boolean; briefHour?: number; tzMin?: number };
export async function saveWatch(userId: string, patch: WatchPatch): Promise<WatchView> {
  const cur = await rowFor(userId);
  const watch_on = patch.watchOn ?? cur?.watch_on ?? false;
  const brief_on = patch.briefOn ?? cur?.brief_on ?? false;
  const brief_hour = patch.briefHour ?? cur?.brief_hour ?? 7;
  const tz_min = patch.tzMin ?? cur?.tz_min ?? 330;
  const now = new Date().toISOString();
  const { error } = await (await admin()).from("max_watch").upsert({
    user_id: userId, watch_on, brief_on, brief_hour, tz_min,
    // Preparing things alone only makes sense while MAX is watching.
    auto_on: watch_on && (patch.autoOn ?? cur?.auto_on ?? false),
    // Turning the watch on looks straight away; an already running watch keeps its time.
    next_check_at: watch_on ? (cur?.watch_on && cur.next_check_at ? cur.next_check_at : now) : null,
    next_brief_at: brief_on ? nextHourAt(brief_hour, tz_min) : null,
    updated_at: now,
  });
  if (error) throw new Error("MAX couldn't save this setting.");
  return watchView(userId);
}

export async function dismissNotice(userId: string, id?: string): Promise<WatchView> {
  const row = await rowFor(userId);
  if (row) {
    const notices = id ? arr<MaxNotice>(row.notices).filter((n) => n.id !== id) : [];
    await (await admin()).from("max_watch").update({ notices: notices as never }).eq("user_id", userId);
  }
  return watchView(userId);
}

/** The owner's goals and reminders (kept as workspace records). */
async function ownRecords(userId: string): Promise<{ goals: WatchGoal[]; reminders: { title: string; dueAt: string; status: string }[] }> {
  const sb = await admin();
  const { decodeWorkspace, MAX_WORKSPACE_PREFIX } = await import("@/lib/auraMaxWorkspace");
  const pick = (kind: string) => sb.from("memories").select("id,content,created_at").eq("user_id", userId).like("content", `${MAX_WORKSPACE_PREFIX}%"kind":"${kind}"%`).order("created_at", { ascending: false }).limit(60);
  const [g, r] = await Promise.all([pick("goal"), pick("reminder")]);
  const goals: WatchGoal[] = []; const reminders: { title: string; dueAt: string; status: string }[] = [];
  for (const row of g.data ?? []) { const w = decodeWorkspace(row); if (w?.kind === "goal") goals.push({ id: w.id, title: w.title, target: w.target, status: w.status }); }
  for (const row of r.data ?? []) { const w = decodeWorkspace(row); if (w?.kind === "reminder") reminders.push({ title: w.title, dueAt: w.dueAt, status: w.status }); }
  return { goals, reminders };
}

/** One look at one owner's mail, calendar and goals. Returns what is new. */
export async function checkOwner(row: Row): Promise<MaxNotice[]> {
  const sb = await admin();
  const uid = row.user_id; const now = Date.now();
  const state = (row.state && typeof row.state === "object" ? row.state : {}) as WatchState;
  const seen = arr<string>(state.seen);
  const fresh: MaxNotice[] = []; const seenAdd: string[] = [];
  const day = localDay(row.tz_min, now);
  const add = (n: MaxNotice) => { if (!seen.includes(n.id) && !fresh.some((f) => f.id === n.id)) { fresh.push(n); seenAdd.push(n.id); } };
  const lost = (e: unknown, app: string) => {
    const m = e instanceof Error ? e.message : "";
    if (m === "reconnect_required") add({ id: `connect:${app}:${day}`, at: new Date(now).toISOString(), kind: "connect", title: `Reconnect ${app}`, text: `MAX can't read your ${app} any more. Open Connectors and connect it again.` });
    else console.error(`[max] watch ${app} failed`, m.slice(0, 160));
  };
  const google = await googleApps(uid);
  if (google.length) {
    const { GOOGLE_TOOLS, runGoogleTool } = await import("@/lib/googleTools.server");
    const tool = (name: string) => GOOGLE_TOOLS.find((t) => t.name === name);
    const cal = tool("calendar_events"); const mail = tool("gmail_search");
    if (cal && google.includes("google_calendar")) {
      try { for (const e of soonEvents(parseEventLines(await runGoogleTool(uid, cal, { days: 1 })), now)) add(eventNotice(e, row.tz_min, now)); }
      catch (e) { lost(e, "Google Calendar"); }
    }
    if (mail && google.includes("google_mail")) {
      try {
        const mails = parseMailLines(await runGoogleTool(uid, mail, { query: "is:unread in:inbox newer_than:2d -category:promotions -category:social", max: 10 })).filter((m) => !seen.includes(`m:${m.id}`));
        if (mails.length) {
          const { operatorLLM } = await import("@/lib/operatorBrain.server");
          const raw = await operatorLLM("plan", MAIL_TRIAGE, mails.map((m) => `[${m.id}] ${m.date} | ${m.from} | ${m.subject} — ${m.snippet}`).join("\n"), { maxWaitMs: 15_000, maxTokens: 700 });
          for (const n of parseTriage(raw, mails, now)) add(n);
          // Every listed mail has now been judged once; a mail the model could not judge is looked at again next time.
          seenAdd.push(...mails.map((m) => `m:${m.id}`));
        }
      } catch (e) { lost(e, "Gmail"); }
    }
  }
  try { for (const n of goalNotices((await ownRecords(uid)).goals, row.tz_min, now)) add(n); }
  catch (e) { console.error("[max] watch goals failed", e instanceof Error ? e.message : e); }

  let next: WatchState = { ...state, seen: rememberSeen(seen, seenAdd) };
  // "Prepare things for me": at most a couple of tasks a day, never past the usual three at a time.
  const pick = row.auto_on ? fresh.find((n) => n.kind === "mail" && n.goal) : undefined;
  if (pick?.goal) {
    const { count } = await sb.from("max_tasks").select("id", { count: "exact", head: true }).eq("user_id", uid).in("status", ["queued", "running"]);
    if (mayAuto(next, day, count ?? 0, MAX_ACTIVE_PER_USER)) {
      const { data: task } = await sb.from("max_tasks").insert({ user_id: uid, goal: pick.goal, log: appendLog([], "lead", "Started by MAX after it noticed this in your mail.") as never }).select("id").single();
      if (task) { pick.taskId = task.id; pick.text = `${pick.text} · MAX is preparing it.`; next = countAuto(next, day); }
    }
  }
  await sb.from("max_watch").update({ notices: mergeNotices(arr<MaxNotice>(row.notices), fresh) as never, state: next as never, last_check_at: new Date(now).toISOString() }).eq("user_id", uid);
  const alert = noticeAlert(fresh);
  if (alert) await (await import("@/lib/maxAlerts.server")).notifyMax(uid, alert.title, alert.body).catch(() => {});
  return fresh;
}

/** "Check now" from the app: at most once a minute. */
export async function checkNow(userId: string): Promise<WatchView> {
  const row = await rowFor(userId);
  if (row?.watch_on && (!row.last_check_at || Date.now() - Date.parse(row.last_check_at) > 60_000)) {
    await (await admin()).from("max_watch").update({ next_check_at: new Date(Date.now() + WATCH_EVERY_MS).toISOString() }).eq("user_id", userId);
    await checkOwner(row).catch((e) => console.error("[max] check now failed", e instanceof Error ? e.message : e));
  }
  return watchView(userId);
}

/** Starts today's morning briefing as an ordinary MAX task with a fixed plan. Returns the task id. */
export async function startBriefing(row: Pick<Row, "user_id" | "tz_min">): Promise<string | null> {
  const sb = await admin();
  const uid = row.user_id; const now = Date.now();
  const { count } = await sb.from("max_tasks").select("id", { count: "exact", head: true }).eq("user_id", uid).in("status", ["queued", "running"]);
  if ((count ?? 0) >= MAX_ACTIVE_PER_USER) return null;
  const apps = await (await import("@/lib/maxApps.server")).maxApps(uid).catch(() => ({ names: [] as string[], brief: "" }));
  const { googleAppName } = await import("@/lib/googleApps");
  const has = (id: string) => { const n = googleAppName(id); return apps.names.includes(n) ? n : undefined; };
  const { DEFAULT_FEED_PROMPT, DEFAULT_MAX_PREFS } = await import("@/lib/auraMaxWorkspace");
  const prefs = await (await import("@/lib/auraMaxPreferences.server")).maxPrefsFor(sb, uid).catch(() => DEFAULT_MAX_PREFS);
  const interest = prefs.feedPrompt.trim() && prefs.feedPrompt.trim() !== DEFAULT_FEED_PROMPT ? prefs.feedPrompt.trim() : "";
  const local = new Date(now + row.tz_min * 60_000);
  const goal = briefingGoal(local.toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }));
  const mailApp = has("google_mail"); const calendarApp = has("google_calendar");
  let plan: MaxStep[] = parsePlan(JSON.stringify(briefingSteps({
    ...(mailApp ? { mailApp } : {}), ...(calendarApp ? { calendarApp } : {}), ...(interest ? { interest } : {}),
    monthYear: local.toLocaleDateString("en-IN", { timeZone: "UTC", month: "long", year: "numeric" }),
  })), goal, { computer: false, apps: apps.names });
  const own = await ownRecords(uid).catch(() => ({ goals: [], reminders: [] }));
  const facts = ownFacts(own.goals, own.reminders, row.tz_min, now);
  if (facts) plan = [{ id: "s0", role: "analyst", title: "Your goals and reminders", brief: "What MAX already holds for you.", status: "done", attempts: 1, output: facts }, ...plan];
  const { data: task } = await sb.from("max_tasks").insert({ user_id: uid, goal, plan: plan as never, log: appendLog([], "lead", "Morning briefing started at your hour.") as never }).select("id").single();
  return task?.id ?? null;
}

/** The background pass: briefings that are due, then the owners whose half hour is up. Each is claimed first so two runs never do it twice. */
export async function runWatches(budgetMs = 25_000): Promise<{ checked: number; briefs: number; noticed: number }> {
  const sb = await admin();
  const started = Date.now(); const nowIso = new Date(started).toISOString();
  const { isUltra } = await import("@/lib/maxEngine.server");
  let checked = 0; let briefs = 0; let noticed = 0;
  const { data: dueBrief } = await sb.from("max_watch").select(COLS).eq("brief_on", true).lte("next_brief_at", nowIso).limit(5);
  for (const r of (dueBrief ?? []) as Row[]) {
    if (!r.next_brief_at) continue;
    const { data: mine } = await sb.from("max_watch").update({ next_brief_at: nextHourAt(r.brief_hour, r.tz_min, started) }).eq("user_id", r.user_id).eq("next_brief_at", r.next_brief_at).select("user_id").maybeSingle();
    if (!mine || started - Date.parse(r.next_brief_at) > BRIEF_LATE_MS || !(await isUltra(r.user_id))) continue;
    if (await startBriefing(r).catch((e) => { console.error("[max] briefing failed", e instanceof Error ? e.message : e); return null; })) briefs++;
  }
  const { data: dueCheck } = await sb.from("max_watch").select(COLS).eq("watch_on", true).lte("next_check_at", nowIso).order("next_check_at", { ascending: true }).limit(5);
  for (const r of (dueCheck ?? []) as Row[]) {
    if (Date.now() - started > budgetMs || !r.next_check_at) break;
    const { data: mine } = await sb.from("max_watch").update({ next_check_at: new Date(Date.now() + WATCH_EVERY_MS).toISOString() }).eq("user_id", r.user_id).eq("next_check_at", r.next_check_at).select("user_id").maybeSingle();
    if (!mine || !(await isUltra(r.user_id))) continue;
    noticed += (await checkOwner(r).catch((e) => { console.error("[max] watch failed", e instanceof Error ? e.message : e); return []; })).length;
    checked++;
  }
  return { checked, briefs, noticed };
}
