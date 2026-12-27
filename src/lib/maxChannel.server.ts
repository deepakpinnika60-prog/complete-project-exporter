/**
 * Messaging channel: a linked Telegram chat can start a MAX task by sending it as a message.
 * The chat was tied to one account with a signed link, and the same limits as the app apply
 * (plan or daily free tasks, three at a time, apps connected first).
 */
import { MAX_ACTIVE_PER_USER, MAX_GOAL_MAX, MAX_GOAL_MIN, neededGoogleApps } from "@/lib/maxCore";

const HELP =
  "Send me a task in your own words and MAX starts on it. I reply here when it is finished.\n/stop unlinks this chat.";

/** The reply for a chat message, or null when the chat belongs to no MAX account (the bot stays silent). */
export async function taskFromChat(chatId: string, text: string): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: link } = await supabaseAdmin
    .from("max_telegram_links")
    .select("user_id")
    .eq("chat_id", chatId)
    .maybeSingle();
  const goal = text.trim();
  if (!link)
    return /^\/(start|help)\b/.test(goal)
      ? "To link this chat, open MAX → Settings → Messaging channels and tap Connect Telegram."
      : null;
  if (goal.startsWith("/")) return HELP;
  if (goal.length < MAX_GOAL_MIN) return "Tell me the task in a few more words.";
  if (goal.length > MAX_GOAL_MAX) return "That is too long for one task. Send a shorter version.";
  const userId = link.user_id;
  const paused = await (await import("@/lib/appSettings.server")).featurePaused("max_enabled");
  if (paused) return paused;
  const { count } = await supabaseAdmin
    .from("max_tasks")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("status", ["queued", "running"]);
  if ((count ?? 0) >= MAX_ACTIVE_PER_USER)
    return `MAX already has ${MAX_ACTIVE_PER_USER} tasks running. Wait for one to finish, then send this again.`;
  const g = await import("@/lib/appUserConnections.server");
  const ready = g.googleReady();
  const have = await g.connectedGoogleApps(userId);
  const missing = neededGoogleApps(goal).filter((id) => ready.includes(id) && !have.includes(id));
  if (missing.length)
    return "This task needs one of your Google apps. Open MAX → Connectors, connect it, then send this again.";
  const { isAdminEmail } = await import("@/lib/requestGuard.server");
  const { data: account } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (!account?.user) return "This chat's MAX account was not found. Link it again from MAX.";
  if (!isAdminEmail(account.user.email)) {
    const { data: sub } = await supabaseAdmin
      .from("aura_subscriptions")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "active")
      .in("plan", ["ultra", "flash"])
      .gt("current_period_end", new Date().toISOString())
      .limit(1)
      .maybeSingle();
    if (!sub) {
      const trial = await (await import("@/lib/usage.server")).consumeTrial(userId, "max");
      if (!trial.ok) return trial.error;
    }
  }
  const { data: task, error } = await supabaseAdmin
    .from("max_tasks")
    .insert({ user_id: userId, goal })
    .select("id")
    .single();
  if (error || !task) return "Couldn't start that task. Try again in a moment.";
  await (await import("@/lib/maxEngine.server")).sendMaxEvent(task.id);
  return "On it. I'll message you here when it's finished.";
}
