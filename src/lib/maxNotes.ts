/** MAX's in-app notification list (the bell): shapes and small rules shared by the screen and its tests. */
export type MaxAlertKind = "done" | "failed" | "noticed" | "reminder" | "info";
export type MaxAlert = {
  id: string;
  kind: MaxAlertKind;
  title: string;
  body: string;
  path: string;
  task_id: string | null;
  read_at: string | null;
  created_at: string;
};

export const unreadCount = (notes: readonly MaxAlert[]) => notes.filter((n) => !n.read_at).length;

/** Unread notifications that were not in the list the last time it was read: these are announced once. */
export function freshNotes(seen: ReadonlySet<string>, next: readonly MaxAlert[]): MaxAlert[] {
  return next.filter((n) => !n.read_at && !seen.has(n.id));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS = ["chat", "feed", "ideas", "goals", "library"] as const;
export type NoteTarget = { task?: string; tab?: (typeof TABS)[number] };
/** Where a notification opens inside MAX. Anything else than a MAX task or tab opens the Feed. */
export function noteTarget(path: string): NoteTarget {
  if (!path.startsWith("/max")) return { tab: "feed" };
  const q = new URLSearchParams(path.split("?")[1] ?? "");
  const task = q.get("task");
  if (task && UUID.test(task)) return { task };
  const tab = TABS.find((t) => t === q.get("tab"));
  return { tab: tab ?? "feed" };
}

/** "now", "5 min", "3 h", "2 d", then the date. */
export function noteAge(iso: string, now = Date.now()): string {
  const ms = now - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 60_000) return "now";
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
