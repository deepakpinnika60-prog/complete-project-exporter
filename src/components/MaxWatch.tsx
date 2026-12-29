import { useCallback, useEffect, useState } from "react";
import { BellRing, CalendarClock, Globe, Loader2, Mail, Plug, Sparkles, Target } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { authHeaders } from "@/lib/authHeaders";
import { BRIEF_HOURS, localClock, type MaxNotice, type WatchView } from "@/lib/maxWatch";

async function maxApi(body: object) {
  return fetch("/api/max", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify(body) });
}

type Answer = { ok: boolean; status: number; error?: string };
type Patch = { watchOn?: boolean; autoOn?: boolean; briefOn?: boolean; briefHour?: number };

/** What MAX noticed for this person and their "work without being asked" settings. */
export function useMaxWatch(enabled: boolean) {
  const [view, setView] = useState<WatchView | null>(null);
  const [busy, setBusy] = useState(false);
  const call = useCallback(async (body: object): Promise<Answer> => {
    setBusy(true);
    try {
      const r = await maxApi({ action: "watch", ...body });
      const j = (await r.json().catch(() => null)) as (WatchView & { error?: string }) | null;
      if (!r.ok || !j) return { ok: false, status: r.status, error: j?.error ?? "MAX couldn't do that. Try again." };
      setView(j);
      return { ok: true, status: 200 };
    } catch {
      return { ok: false, status: 0, error: "No connection. Try again." };
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    if (enabled) void call({ op: "get" });
  }, [enabled, call]);
  return {
    view,
    busy,
    // The person's own clock decides when "7 AM" is.
    set: (patch: Patch) => call({ op: "set", tz: -new Date().getTimezoneOffset(), ...patch }),
    dismiss: (id?: string) => call({ op: "dismiss", ...(id ? { id } : {}) }),
    checkNow: () => call({ op: "now" }),
  };
}

const KIND: Record<MaxNotice["kind"], { label: string; Icon: typeof Mail }> = {
  mail: { label: "Mail", Icon: Mail },
  event: { label: "Calendar", Icon: CalendarClock },
  goal: { label: "Goal", Icon: Target },
  connect: { label: "Connection", Icon: Plug },
};

function ago(iso: string): string {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

/** Things MAX found by itself in the person's mail, calendar and goals, each with a way to hand it to MAX. */
export function MaxNoticed({ notices, onPick, onOpen, onDismiss }: { notices: MaxNotice[]; onPick: (goal: string) => void; onOpen: (taskId: string) => void; onDismiss: (id?: string) => void }) {
  if (!notices.length) return null;
  return (
    <section className="mx-panel-section" aria-label="MAX noticed">
      <div className="mx-noticed-head">
        <h2>Noticed for you</h2>
        {notices.length > 1 && (
          <Button variant="ghost" size="sm" onClick={() => onDismiss()}>
            Clear all
          </Button>
        )}
      </div>
      <div className="mx-found">
        {notices.map((n) => {
          const k = KIND[n.kind] ?? KIND.goal;
          return (
            <article key={n.id} className="mx-card mx-found-card mx-noticed">
              <small>
                <k.Icon size={13} strokeWidth={2} /> {k.label} · {ago(n.at)}
              </small>
              <h3>{n.title}</h3>
              <p>{n.text}</p>
              <div>
                {n.taskId ? (
                  <Button variant="outline" size="sm" onClick={() => onOpen(n.taskId ?? "")}>
                    See what MAX prepared
                  </Button>
                ) : n.goal ? (
                  <Button variant="outline" size="sm" onClick={() => onPick(n.goal ?? "")}>
                    <Sparkles size={14} />
                    Let's do it
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => onDismiss(n.id)}>
                  Dismiss
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

/** Settings page: watching mail, calendar and goals, preparing things alone, and the morning audio briefing. */
export function MaxProactive({ name, onUpgrade, onConnectors }: { name: string; onUpgrade: () => void; onConnectors: () => void }) {
  const w = useMaxWatch(true);
  const v = w.view;
  const change = async (patch: Patch) => {
    const r = await w.set(patch);
    if (r.ok) return;
    if (r.status === 403) onUpgrade();
    else toast.error(r.error ?? "MAX couldn't save this setting.");
  };
  if (!v)
    return (
      <p className="mx-set-note" role="status">
        <Loader2 size={14} className="mr-1 inline animate-spin" />
        Loading…
      </p>
    );
  const sources = [v.mail ? "Gmail" : "", v.calendar ? "Google Calendar" : "", "your goals"].filter(Boolean).join(", ");
  return (
    <>
      <div className="mx-set-card">
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            Watch for me
            <em>Every half hour {name} looks at {sources} and tells you what needs you.</em>
          </span>
          <Switch checked={v.watchOn} disabled={w.busy} onCheckedChange={(on) => void change({ watchOn: on })} aria-label="Watch for me" />
        </label>
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            Prepare things for me
            <em>For mail that needs you, {name} starts on a summary and a draft reply by itself (up to 2 a day). Nothing is sent without you.</em>
          </span>
          <Switch checked={v.autoOn} disabled={w.busy || !v.watchOn} onCheckedChange={(on) => void change({ autoOn: on })} aria-label="Prepare things for me" />
        </label>
      </div>
      {(!v.mail || !v.calendar) && (
        <>
          <p className="mx-set-note">
            {!v.mail && !v.calendar ? "Gmail and Google Calendar are not connected, so only your goals are watched." : !v.mail ? "Gmail is not connected, so mail is not watched." : "Google Calendar is not connected, so meetings are not announced."}
          </p>
          <div className="mx-set-card">
            <button type="button" className="mx-set-row" onClick={onConnectors}>
              <Plug size={21} strokeWidth={1.8} />
              <span>Connect {!v.mail && !v.calendar ? "Gmail and Calendar" : !v.mail ? "Gmail" : "Google Calendar"}</span>
            </button>
          </div>
        </>
      )}
      <span className="mx-set-caption">Morning audio briefing</span>
      <div className="mx-set-card">
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            Record it every morning
            <em>A short two-host episode about your day: calendar, mail that needs you, goals, reminders and the news. It waits in your Library.</em>
          </span>
          <Switch checked={v.briefOn} disabled={w.busy} onCheckedChange={(on) => void change({ briefOn: on })} aria-label="Morning audio briefing" />
        </label>
      </div>
      {v.briefOn && (
        <>
          <div className="mx-hours" role="radiogroup" aria-label="Briefing time">
            {BRIEF_HOURS.map((h) => (
              <button type="button" key={h} role="radio" aria-checked={v.briefHour === h} disabled={w.busy} onClick={() => void change({ briefHour: h })}>
                {hourLabel(h)}
              </button>
            ))}
          </div>
          {v.nextBriefAt && (
            <p className="mx-set-note">
              Next one: {new Date(v.nextBriefAt).toLocaleDateString(undefined, { weekday: "long" })} at {localClock(v.nextBriefAt, -new Date(v.nextBriefAt).getTimezoneOffset())}.
            </p>
          )}
        </>
      )}
      <div className="mx-set-card">
        <button
          type="button"
          className="mx-set-row"
          disabled={!v.watchOn || w.busy}
          onClick={() =>
            void w.checkNow().then((r) => {
              if (r.ok) toast.success("Checked. Anything new is in your Feed.");
              else if (r.status === 403) onUpgrade();
              else toast.error(r.error ?? "MAX couldn't check right now.");
            })
          }
        >
          <BellRing size={21} strokeWidth={1.8} />
          <span>Check now</span>
          {w.busy && <Loader2 size={18} className="animate-spin" />}
        </button>
      </div>
      <p className="mx-set-note">
        {v.watchOn ? (v.lastCheckAt ? `Last checked ${ago(v.lastCheckAt)}.` : "The first check runs within a few minutes.") : "Off: MAX only works when you ask."} What it finds
        appears at the top of your Feed and as a notification.
      </p>
    </>
  );
}

type KeptSite = { site: string; savedAt: string };

/** Permissions: whether MAX stays signed in on websites after the owner signed in, and the sites it holds. */
export function MaxSignins({ on, onToggle, name }: { on: boolean; onToggle: (on: boolean) => void; name: string }) {
  const [sites, setSites] = useState<KeptSite[]>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (body: object) => {
    setBusy(true);
    try {
      const r = await maxApi({ action: "sessions", ...body });
      const j = (await r.json().catch(() => null)) as { sites?: KeptSite[] } | null;
      if (r.ok && j?.sites) setSites(j.sites);
      else if (!r.ok) toast.error("MAX couldn't load your kept sign-ins.");
    } catch {
      toast.error("No connection. Try again.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void load({ op: "list" });
  }, [load]);
  return (
    <>
      <span className="mx-set-caption">Websites</span>
      <div className="mx-set-card">
        <label className="mx-set-row mx-set-toggle mx-set-account">
          <span>
            Stay signed in on websites
            <em>After you sign in yourself in {name}'s browser, {name} keeps that sign-in for the next task on that site.</em>
          </span>
          <Switch checked={on} onCheckedChange={onToggle} aria-label="Stay signed in on websites" />
        </label>
        {sites.map((s) => (
          <div className="mx-set-row mx-set-account mx-set-site" key={s.site}>
            <Globe size={21} strokeWidth={1.8} />
            <span>
              {s.site}
              {s.savedAt && <em>Kept since {new Date(s.savedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</em>}
            </span>
            <Button variant="ghost" size="sm" disabled={busy} aria-label={`Forget ${s.site}`} onClick={() => void load({ op: "forget", site: s.site })}>
              Forget
            </Button>
          </div>
        ))}
      </div>
      <p className="mx-set-note">
        Your password is never kept, only the site's sign-in, locked to your account for 30 days. Paying and final submissions still wait for you.
        {sites.length > 1 && (
          <>
            {" "}
            <button type="button" className="mx-link" disabled={busy} onClick={() => void load({ op: "forget" })}>
              Forget all
            </button>
          </>
        )}
      </p>
    </>
  );
}
