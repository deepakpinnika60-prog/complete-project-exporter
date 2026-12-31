/** One background pass for MAX: timed reminders, repeats that are due, then the waiting tasks for `budgetMs`. */
export async function runMaxBackground(budgetMs: number): Promise<{ reminders: number; repeats: number; watched: number; briefs: number; picked: number; advanced: number; finished: number; more: boolean }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { settleMaxReminders } = await import("@/lib/auraMaxReminders.server");
  const { advanceMaxTask, startDueRepeats } = await import("@/lib/maxEngine.server");
  const { advanceForAWhile } = await import("@/lib/maxBackground");
  // A failed reminder check or repeat start must not hold back the tasks that are waiting.
  // A reminder that becomes due while the app is closed is also sent to the phone and Telegram.
  const tell = async (userId: string, title: string) => { await (await import("@/lib/maxAlerts.server")).notifyMax(userId, "Reminder", title, "/max?tab=feed", "reminder"); };
  const reminders = await settleMaxReminders(supabaseAdmin, undefined, Date.now(), tell).catch((e) => { console.error("[max] reminders failed", e instanceof Error ? e.message : e); return 0; });
  const repeats = await startDueRepeats(5, false).catch((e) => { console.error("[max] repeats failed", e instanceof Error ? e.message : e); return 0; });
  // Working without being asked: due morning briefings start as tasks (picked up just below), then mail, calendar and goals are looked at.
  const watch = await (await import("@/lib/maxWatch.server")).runWatches(Math.min(25_000, Math.round(budgetMs / 3))).catch((e) => { console.error("[max] watch failed", e instanceof Error ? e.message : e); return { checked: 0, briefs: 0, noticed: 0 }; });
  const waiting = async (limit: number) => {
    const now = new Date().toISOString();
    const { data } = await supabaseAdmin.from("max_tasks").select("id")
      .in("status", ["queued", "running"]).or(`lease_until.is.null,lease_until.lt.${now}`)
      .order("updated_at", { ascending: true }).limit(limit);
    return (data ?? []).map((r) => r.id);
  };
  const ids = await waiting(3);
  const work = ids.length ? await advanceForAWhile(ids, advanceMaxTask, budgetMs) : { steps: 0, finished: 0 };
  // Work left (or new work that arrived meanwhile) continues in a fresh run, so no step waits for the next wake-up.
  const more = work.steps > 0 && (await waiting(1)).length > 0;
  return { reminders, repeats, watched: watch.checked, briefs: watch.briefs, picked: ids.length, advanced: work.steps, finished: work.finished, more };
}
