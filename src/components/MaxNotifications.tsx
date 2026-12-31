import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, BellRing, CalendarClock, CheckCheck, CircleCheck, Copy, Eye, Loader2, Podcast, Send } from "lucide-react";
import { toast } from "sonner";
import { Capacitor } from "@capacitor/core";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { authHeaders } from "@/lib/authHeaders";
import { enablePush, pushState, type PushState } from "@/lib/maxPush";
import { freshNotes, noteAge, unreadCount, type MaxAlert } from "@/lib/maxNotes";

async function maxApi(body: object) {
  return fetch("/api/max", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify(body) });
}

const KIND: Record<MaxAlert["kind"], typeof Bell> = { done: CircleCheck, failed: AlertTriangle, noticed: Eye, reminder: CalendarClock, info: Bell };
/** Ask the list to reload now (a task just finished on this screen). */
export const refreshMaxNotes = () => window.dispatchEvent(new Event("max-notes-refresh"));

/**
 * The owner's notification list. Loaded when MAX opens, again when the screen comes back to the front,
 * and once a minute while it is open. Anything new is announced once: a toast, and a device
 * notification when MAX is in the background and the person allowed them.
 */
export function useMaxNotes(enabled: boolean, deviceAlerts: boolean, onOpen: (n: MaxAlert) => void) {
  const [notes, setNotes] = useState<MaxAlert[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const alertsRef = useRef(deviceAlerts);
  alertsRef.current = deviceAlerts;

  const take = useCallback((list: MaxAlert[]) => {
    setNotes(list);
    // The first read only remembers what is there: old notifications are not announced again.
    if (seen.current) {
      for (const n of freshNotes(seen.current, list).slice(0, 3)) {
        toast(n.title, { description: n.body || undefined, action: { label: "Open", onClick: () => openRef.current(n) } });
        try {
          if (alertsRef.current && document.hidden && !Capacitor.isNativePlatform() && "Notification" in window && Notification.permission === "granted")
            new Notification(n.title, { body: n.body, tag: n.task_id ?? n.id });
        } catch {
          /* this browser cannot show one */
        }
      }
    }
    seen.current = new Set(list.map((n) => n.id));
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await maxApi({ action: "notes", op: "list" });
      if (!r.ok) return;
      const j = (await r.json()) as { notes?: MaxAlert[] };
      take(j.notes ?? []);
    } catch {
      /* offline: the next round tries again */
    }
  }, [take]);

  useEffect(() => {
    if (!enabled) return;
    void load();
    const soon = () => window.setTimeout(() => void load(), 1500);
    const front = () => {
      if (!document.hidden) void load();
    };
    const timer = window.setInterval(front, 60_000);
    window.addEventListener("max-notes-refresh", soon);
    window.addEventListener("focus", front);
    document.addEventListener("visibilitychange", front);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("max-notes-refresh", soon);
      window.removeEventListener("focus", front);
      document.removeEventListener("visibilitychange", front);
    };
  }, [enabled, load]);

  const read = useCallback(
    async (id?: string) => {
      const at = new Date().toISOString();
      setNotes((list) => list.map((n) => (!n.read_at && (!id || n.id === id) ? { ...n, read_at: at } : n)));
      try {
        const r = await maxApi({ action: "notes", op: "read", ...(id ? { id } : {}) });
        if (r.ok) take(((await r.json()) as { notes?: MaxAlert[] }).notes ?? []);
      } catch {
        /* stays marked on this screen; the next load corrects it */
      }
    },
    [take],
  );

  return { notes, unread: unreadCount(notes), read, reload: load };
}

/** The bell in MAX's top bar. */
export function MaxBell({ unread, onClick }: { unread: number; onClick: () => void }) {
  return (
    <button type="button" className="mx-circle mx-bell" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"} onClick={onClick}>
      <Bell />
      {unread > 0 && <b aria-hidden="true">{unread > 9 ? "9+" : unread}</b>}
    </button>
  );
}

export function MaxNotesSheet({
  open,
  notes,
  onClose,
  onOpen,
  onReadAll,
  onSettings,
}: {
  open: boolean;
  notes: MaxAlert[];
  onClose: () => void;
  onOpen: (n: MaxAlert) => void;
  onReadAll: () => void;
  onSettings: () => void;
}) {
  const unread = unreadCount(notes);
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-workspace mx-dialog mx-notes">
        <div className="mx-notes-head">
          <DialogTitle>Notifications</DialogTitle>
          <DialogDescription>{unread ? `${unread} new` : "You're all caught up"}</DialogDescription>
          {unread > 0 && (
            <button type="button" className="mx-notes-all" onClick={onReadAll}>
              <CheckCheck size={16} />
              Mark all read
            </button>
          )}
        </div>
        {notes.length === 0 ? (
          <div className="mx-notes-empty">
            <span>
              <BellRing size={26} />
            </span>
            <strong>Nothing yet</strong>
            <p>When a task finishes, a reminder is due or MAX notices something for you, it shows up here.</p>
          </div>
        ) : (
          <ul className="mx-notes-list">
            {notes.map((n) => {
              const Icon = KIND[n.kind] ?? Bell;
              return (
                <li key={n.id}>
                  <button type="button" data-kind={n.kind} data-new={n.read_at ? undefined : "true"} onClick={() => onOpen(n)}>
                    <span className="mx-notes-icon">
                      <Icon size={19} />
                    </span>
                    <span className="mx-notes-text">
                      <strong>{n.title}</strong>
                      {n.body && <small>{n.body}</small>}
                    </span>
                    <time dateTime={n.created_at}>{noteAge(n.created_at)}</time>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <button type="button" className="mx-notes-settings" onClick={onSettings}>
          Notification settings
        </button>
      </DialogContent>
    </Dialog>
  );
}

/** Settings → Notifications: where MAX may reach the person. */
export function MaxNotifySettings({ name, notify, onNotify }: { name: string; notify: boolean; onNotify: (on: boolean) => Promise<unknown> | void }) {
  const native = Capacitor.isNativePlatform();
  const [phone, setPhone] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [tg, setTg] = useState<boolean | null>(null);
  const canWeb = typeof window !== "undefined" && "Notification" in window;

  const checkTg = useCallback(() => {
    void maxApi({ action: "alerts", op: "status" })
      .then(async (r) => (r.ok ? setTg(!!((await r.json()) as { on?: boolean }).on) : undefined))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (native) void pushState().then(setPhone).catch(() => setPhone("unsupported"));
    checkTg();
    const front = () => {
      if (!document.hidden) checkTg();
    };
    document.addEventListener("visibilitychange", front);
    return () => document.removeEventListener("visibilitychange", front);
  }, [native, checkTg]);

  async function device(on: boolean) {
    setBusy(true);
    try {
      if (native) {
        if (!on) {
          toast.info("To stop them, turn off notifications for MAX in your phone's Settings.");
          return;
        }
        const s = await enablePush().catch(() => "denied" as PushState);
        setPhone(s);
        if (s === "on") {
          await onNotify(true);
          toast.success(`Notifications on. ${name} will reach you even when the app is closed.`);
        } else if (s === "denied") toast.error("Notifications are blocked. Allow them for MAX in your phone's Settings, Apps, MAX, Notifications.");
        return;
      }
      if (on) {
        if (!canWeb) return;
        if (window.top !== window.self) {
          toast.error("Open MAX in its own tab to turn on notifications.");
          return;
        }
        const answer = Notification.permission === "granted" ? "granted" : await Notification.requestPermission().catch(() => "denied" as const);
        if (answer !== "granted") {
          toast.error("Notifications are blocked for this site. Allow them in your browser settings.");
          return;
        }
      }
      await onNotify(on);
    } finally {
      setBusy(false);
    }
  }

  async function telegram(on: boolean) {
    setBusy(true);
    try {
      const r = await maxApi({ action: "alerts", op: on ? "link" : "off" });
      const j = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!on) {
        setTg(false);
        return;
      }
      if (!r.ok || !j.url) {
        toast.error(j.error ?? "Telegram alerts aren't available right now.");
        return;
      }
      if (native) {
        const { Browser } = await import("@capacitor/browser");
        await Browser.open({ url: j.url });
      } else window.open(j.url, "_blank", "noopener");
      toast.info("Tap Start in Telegram, then come back.");
    } finally {
      setBusy(false);
    }
  }

  const [feed, setFeed] = useState<{ on: boolean; url: string | null } | null>(null);
  useEffect(() => {
    void maxApi({ action: "podcast", op: "get" })
      .then(async (r) => (r.ok ? setFeed((await r.json()) as { on: boolean; url: string | null }) : undefined))
      .catch(() => {});
  }, []);
  async function podcast(on: boolean) {
    setBusy(true);
    try {
      const r = await maxApi({ action: "podcast", op: on ? "on" : "off" });
      const j = (await r.json().catch(() => ({}))) as { on?: boolean; url?: string | null; error?: string };
      if (!r.ok) {
        toast.error(j.error ?? "The podcast feed couldn't be changed. Try again.");
        return;
      }
      setFeed({ on: !!j.on, url: j.url ?? null });
      if (j.on) toast.success("Podcast feed is on. Copy the link into your podcast app.");
      else toast.success("Podcast feed is off. The old link no longer works.");
    } finally {
      setBusy(false);
    }
  }
  const copyFeed = () => {
    if (!feed?.url) return;
    void navigator.clipboard?.writeText(feed.url).then(
      () => toast.success("Feed link copied"),
      () => toast.error("Couldn't copy. Press and hold the link to copy it."),
    );
  };

  const deviceOn = native ? phone === "on" : notify && canWeb && Notification.permission === "granted";
  const deviceNote = native
    ? phone === null
      ? "Checking this phone…"
      : phone === "unsupported"
        ? "This version of the MAX app can't receive notifications while it is closed yet. Notifications inside MAX and on Telegram still work."
        : phone === "denied"
          ? "Blocked. Allow notifications for MAX in your phone's Settings."
          : `${name} reaches this phone even when the app is closed.`
    : canWeb
      ? `Shown on this device while MAX is open in the background.`
      : "This browser can't show notifications.";

  return (
    <>
      <span className="mx-set-caption">In MAX</span>
      <div className="mx-set-card">
        <div className="mx-set-row mx-set-account">
          <span>
            Notification list
            <em>Finished tasks, due reminders and what {name} noticed are always kept under the bell.</em>
          </span>
          <CircleCheck size={20} />
        </div>
      </div>
      <span className="mx-set-caption">On this device</span>
      <div className="mx-set-card">
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            Allow notifications
            <em>{deviceNote}</em>
          </span>
          {busy ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <Switch
              checked={deviceOn}
              disabled={native ? phone === null || phone === "unsupported" : !canWeb}
              onCheckedChange={(v) => void device(v)}
              aria-label="Allow notifications"
            />
          )}
        </label>
      </div>
      <span className="mx-set-caption">Anywhere</span>
      <div className="mx-set-card">
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            <Send size={15} className="mr-1.5 inline" />
            Telegram
            <em>{tg ? `Linked. ${name} messages you there, and you can send tasks from the chat.` : "Get every alert as a Telegram message, even with MAX closed."}</em>
          </span>
          <Switch checked={!!tg} disabled={busy || tg === null} onCheckedChange={(v) => void telegram(v)} aria-label="Telegram alerts" />
        </label>
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            <Podcast size={15} className="mr-1.5 inline" />
            Podcast app
            <em>
              {feed?.on
                ? `Every episode ${name} records shows up in your podcast app. Anyone with the link can listen, so keep it to yourself.`
                : `Follow ${name}'s recorded episodes and morning briefings in any podcast app with a private link.`}
            </em>
          </span>
          <Switch checked={!!feed?.on} disabled={busy || feed === null} onCheckedChange={(v) => void podcast(v)} aria-label="Podcast feed" />
        </label>
        {feed?.on && feed.url && (
          <button type="button" className="mx-set-row mx-set-account mx-feed-link" onClick={copyFeed} aria-label="Copy podcast feed link">
            <span>
              Copy feed link
              <em>{feed.url}</em>
            </span>
            <Copy size={18} />
          </button>
        )}
      </div>
    </>
  );
}
