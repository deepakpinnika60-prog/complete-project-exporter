import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Bell,
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Globe,
  Hand,
  Loader2,
  Lock,
  MessageCircle,
  MonitorSmartphone,
  Plug,
  Reply,
  Share,
  ShieldCheck,
  Smartphone,
  TextSelect,
  UserRound,
  Wallet,
  ShoppingBag,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { AuraMaxBrand } from "@/components/AuraMaxBrand";
import { shareUrl } from "@/lib/siteUrl";
import type { MaxPrefs, MaxTheme } from "@/lib/auraMaxWorkspace";

/** Chat colours people can pick: the bubble behind their own messages and the text on it. */
export const MAX_THEMES: { id: MaxTheme; label: string; bubble: string; ink: string }[] = [
  { id: "blue", label: "Blue", bubble: "#cfe0fc", ink: "#101114" },
  { id: "sky", label: "Sky", bubble: "#d6ecff", ink: "#101114" },
  { id: "black", label: "Black", bubble: "#16171a", ink: "#ffffff" },
  { id: "sand", label: "Sand", bubble: "#e6ddd0", ink: "#101114" },
  { id: "periwinkle", label: "Periwinkle", bubble: "#c5d3ff", ink: "#101114" },
  { id: "lilac", label: "Lilac", bubble: "#dccdf5", ink: "#101114" },
  { id: "pink", label: "Pink", bubble: "#f7cbe6", ink: "#101114" },
  { id: "peach", label: "Peach", bubble: "#fbd9b5", ink: "#101114" },
];
export const maxTheme = (id: MaxTheme) => MAX_THEMES.find((t) => t.id === id) ?? MAX_THEMES[0]!;
export const MAX_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉"];

/** A plain name for the device MAX is open on, from what the browser reports. */
export function maxDeviceName(ua: string): { name: string; kind: string } {
  if (/iPhone/.test(ua)) return { name: "iPhone", kind: "iOS" };
  if (/iPad/.test(ua)) return { name: "iPad", kind: "iPadOS" };
  if (/Android/.test(ua))
    return { name: /Mobile/.test(ua) ? "Android phone" : "Android tablet", kind: "Android" };
  if (/Windows/.test(ua)) return { name: "Windows computer", kind: "Windows" };
  if (/Macintosh|Mac OS X/.test(ua)) return { name: "Mac", kind: "macOS" };
  if (/CrOS/.test(ua)) return { name: "Chromebook", kind: "ChromeOS" };
  if (/Linux/.test(ua)) return { name: "Linux computer", kind: "Linux" };
  return { name: "This browser", kind: "Web" };
}

type Page = "main" | "wallet" | "devices" | "permissions" | "notifications" | "appearance" | "data" | "legal";
const TITLES: Record<Page, string> = {
  main: "Settings",
  devices: "Devices",
  wallet: "Wallet",
  permissions: "Permissions",
  notifications: "Notifications",
  appearance: "Appearance",
  data: "Data controls",
  legal: "Legal info",
};

function Row({
  Icon,
  label,
  note,
  onClick,
  danger,
}: {
  Icon?: typeof Bell;
  label: string;
  note?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button type="button" className={`mx-set-row ${danger ? "mx-set-danger" : ""}`} onClick={onClick}>
      {Icon && <Icon size={21} strokeWidth={1.8} />}
      <span>{label}</span>
      {note && <small>{note}</small>}
      {!danger && <ChevronRight size={18} />}
    </button>
  );
}

export function MaxSettings({
  open,
  onClose,
  prefs,
  onPrefs,
  ultra,
  email,
  scheduled,
  reminders,
  onUpgrade,
  onConnectors,
  onBrowser,
  onReminders,
  onInstall,
  onExport,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  prefs: MaxPrefs;
  onPrefs: (patch: Partial<MaxPrefs>) => Promise<boolean>;
  ultra: boolean;
  email: string;
  scheduled: number;
  reminders: number;
  onUpgrade: () => void;
  onConnectors: () => void;
  onBrowser: () => void;
  onReminders: () => void;
  onInstall: () => void;
  onExport: () => Promise<void>;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<Page>("main");
  const [exporting, setExporting] = useState(false);
  useEffect(() => {
    if (!open) setPage("main");
  }, [open]);
  const leave = (action: () => void) => () => {
    onClose();
    action();
  };
  const device = maxDeviceName(typeof navigator === "undefined" ? "" : navigator.userAgent);
  const canNotify = typeof window !== "undefined" && "Notification" in window;
  async function toggleNotify(on: boolean) {
    if (on) {
      if (!canNotify) return;
      const answer =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission().catch(() => "denied" as const);
      if (answer !== "granted") {
        toast.error("Notifications are blocked for this site. Allow them in your browser settings.");
        return;
      }
    }
    await onPrefs({ notify: on });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-workspace mx-dialog mx-hub mx-settings">
        <DialogTitle className={page === "main" ? "mx-set-title" : "mx-set-title mx-set-sub"}>
          {TITLES[page]}
        </DialogTitle>
        <DialogDescription className="sr-only">Settings for your MAX agent.</DialogDescription>
        {page !== "main" && (
          <button
            type="button"
            className="mx-circle mx-set-back"
            aria-label="Back to settings"
            onClick={() => setPage("main")}
          >
            <ChevronLeft />
          </button>
        )}
        <div className="mx-hub-scroll mx-set-scroll">
          {page === "main" && (
            <>
              <div className="mx-set-card mx-set-plan">
                <strong>{ultra ? "AURA Ultra" : "Free plan"}</strong>
                <p>
                  {ultra
                    ? "MAX, the web operator and routines are included in your plan."
                    : "A few MAX tasks a day. Ultra removes the daily limit."}
                </p>
                {!ultra && (
                  <button type="button" onClick={leave(onUpgrade)}>
                    Upgrade
                  </button>
                )}
              </div>
              <div className="mx-set-card">
                <Row Icon={Plug} label="Connectors" onClick={leave(onConnectors)} />
                <Row Icon={MonitorSmartphone} label="Devices" onClick={() => setPage("devices")} />
                <Row Icon={Wallet} label="Wallet" onClick={() => setPage("wallet")} />
                <Row Icon={Hand} label="Permissions" onClick={() => setPage("permissions")} />
              </div>
              <div className="mx-set-card">
                <Row
                  Icon={Bell}
                  label="Notifications"
                  note={prefs.notify ? "On" : "Off"}
                  onClick={() => setPage("notifications")}
                />
                <Row Icon={Brush} label="Appearance" onClick={() => setPage("appearance")} />
                <Row Icon={Globe} label="Browser" onClick={leave(onBrowser)} />
                <Row
                  Icon={Clock}
                  label="Alarms"
                  note={reminders ? String(reminders) : undefined}
                  onClick={leave(onReminders)}
                />
              </div>
              <div className="mx-set-card">
                <Row Icon={Lock} label="Data controls" onClick={() => setPage("data")} />
                <Row Icon={ShieldCheck} label="Legal info" onClick={() => setPage("legal")} />
              </div>
              <span className="mx-set-caption">Your account</span>
              <div className="mx-set-card">
                <Link to="/" className="mx-set-row mx-set-account" onClick={onClose}>
                  <UserRound size={21} strokeWidth={1.8} />
                  <span>
                    AURA account
                    {email && <em>{email}</em>}
                  </span>
                  <ChevronRight size={18} />
                </Link>
              </div>
              <div className="mx-set-card">
                <Row label="Log out" danger onClick={leave(onSignOut)} />
              </div>
            </>
          )}
          {page === "devices" && (
            <>
              <span className="mx-set-caption">This device</span>
              <div className="mx-set-card">
                <div className="mx-set-row mx-set-account">
                  <Smartphone size={21} strokeWidth={1.8} />
                  <span>
                    {device.name}
                    <em>
                      <i className="mx-set-dot" />
                      Active · {device.kind}
                    </em>
                  </span>
                </div>
              </div>
              <div className="mx-set-card">
                <Row Icon={Download} label="Install MAX on this device" onClick={leave(onInstall)} />
              </div>
              <p className="mx-set-note">
                MAX works on any phone or computer you sign in on with your AURA account. Your
                tasks follow your account, not the device.
              </p>
            </>
          )}
          {page === "wallet" && (
            <>
              <div className="mx-set-hero">
                <span>
                  <Wallet size={26} strokeWidth={1.8} />
                </span>
                <strong>Wallet</strong>
                <p>
                  Securely save payment methods for {prefs.agentName} to use when making purchases
                  for you.
                </p>
              </div>
              <span className="mx-set-caption">Purchase history</span>
              <div className="mx-set-card">
                <div className="mx-set-row mx-set-account">
                  <ShoppingBag size={21} strokeWidth={1.8} />
                  <span>
                    Pre-approved purchases
                    <em>None yet</em>
                  </span>
                </div>
              </div>
              <p className="mx-set-note">Payment methods aren't available on this account yet.</p>
            </>
          )}
          {page === "permissions" && (
            <>
              <span className="mx-set-caption">Connector defaults</span>
              <div className="mx-set-card">
                <div className="mx-set-row mx-set-account">
                  <span>
                    Ask before every change
                    <em>MAX reads freely, and asks before it sends, creates or changes anything</em>
                  </span>
                  <Check size={20} />
                </div>
              </div>
              <p className="mx-set-note">
                This is always on. Payments, final submissions and sign-ins stay in your hands.
              </p>
              <span className="mx-set-caption">Manage permissions</span>
              <div className="mx-set-card">
                <Row label="Connectors" onClick={leave(onConnectors)} />
                <Row label="Scheduled tasks" note={String(scheduled)} onClick={leave(onReminders)} />
                <Row label="Alarms" note={String(reminders)} onClick={leave(onReminders)} />
              </div>
            </>
          )}
          {page === "notifications" && (
            <>
              <div className="mx-set-card">
                <label className="mx-set-row mx-set-toggle">
                  <span>Allow notifications</span>
                  <Switch
                    checked={prefs.notify && canNotify}
                    disabled={!canNotify}
                    onCheckedChange={(v) => void toggleNotify(v)}
                    aria-label="Allow notifications"
                  />
                </label>
              </div>
              <p className="mx-set-note">
                {canNotify
                  ? `Be notified on this device when ${prefs.agentName} finishes a task while MAX is open in the background.`
                  : "This device's browser can't show notifications."}
              </p>
            </>
          )}
          {page === "appearance" && (
            <>
              <div className="mx-set-preview" aria-hidden="true">
                <AuraMaxBrand size={44} />
                <b>{prefs.agentName}</b>
                <i />
                <i className="mx-set-mine" style={{ background: maxTheme(prefs.theme).bubble }} />
                <i />
              </div>
              <span className="mx-set-caption">Chat theme</span>
              <div className="mx-set-card mx-set-swatches" role="group" aria-label="Chat theme">
                {MAX_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={`${t.label} chat theme`}
                    aria-pressed={prefs.theme === t.id}
                    style={{ background: t.bubble }}
                    onClick={() => void onPrefs({ theme: t.id })}
                  />
                ))}
              </div>
              <p className="mx-set-note">The colour behind your own messages, on every device.</p>
            </>
          )}
          {page === "data" && (
            <>
              <div className="mx-set-card">
                <div className="mx-set-row mx-set-account">
                  <ShieldCheck size={21} strokeWidth={1.8} />
                  <span>
                    Your work is private
                    <em>Tasks, files and memory are saved to your account only.</em>
                  </span>
                </div>
              </div>
              <div className="mx-set-card">
                <button
                  type="button"
                  className="mx-set-row"
                  disabled={exporting}
                  onClick={async () => {
                    setExporting(true);
                    try {
                      await onExport();
                    } finally {
                      setExporting(false);
                    }
                  }}
                >
                  <span>Download your agent data</span>
                  {exporting ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                </button>
              </div>
              <p className="mx-set-note">
                One file with all your MAX tasks, results, goals, side chats, alarms and saved
                preferences.
              </p>
            </>
          )}
          {page === "legal" && (
            <>
              <div className="mx-set-card">
                <div className="mx-set-row mx-set-account">
                  <MessageCircle size={21} strokeWidth={1.8} />
                  <span>
                    About AI messages
                    <em>Responses are generated by AI. Some may be inaccurate or inappropriate.</em>
                  </span>
                </div>
              </div>
              <div className="mx-set-card">
                <Link to="/privacy" className="mx-set-row" onClick={onClose}>
                  <span>Privacy Policy</span>
                  <ChevronRight size={18} />
                </Link>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MaxInvite({ open, onClose, name }: { open: boolean; onClose: () => void; name: string }) {
  const url = shareUrl("/max");
  const text = `I use ${name}, my own AI agent for research and getting things done. Try it:`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      toast.error("Couldn't copy. Press and hold the link to copy it.");
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-workspace mx-dialog mx-invite">
        <AuraMaxBrand size={88} />
        <DialogTitle>Invite friends</DialogTitle>
        <DialogDescription>
          Share MAX with a friend. They sign up with their own account and get their own agent.
        </DialogDescription>
        <p className="mx-invite-link">{url}</p>
        <div className="mx-invite-actions">
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button
              type="button"
              className="mx-invite-main"
              onClick={() => void navigator.share({ title: "MAX", text, url }).catch(() => undefined)}
            >
              <Share size={17} />
              Share
            </button>
          )}
          <button type="button" onClick={() => void copy()}>
            <Copy size={17} />
            Copy link
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A chat bubble that opens reactions and Reply / Copy / Select / Share on long-press or right-click. */
export function MaxBubble({
  className,
  text,
  reaction,
  onReact,
  onReply,
  onOpen,
  label,
  children,
}: {
  className: string;
  text: string;
  reaction?: string;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onOpen?: () => void;
  label: string;
  children: ReactNode;
}) {
  const [menu, setMenu] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, []);
  const act = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied.");
    } catch {
      toast.error("Couldn't copy this message.");
    }
  }
  async function share() {
    if ("share" in navigator) await navigator.share({ text }).catch(() => undefined);
    else await copy();
  }
  function select() {
    if (!body.current) return;
    const range = document.createRange();
    range.selectNodeContents(body.current);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
  return (
    <div className={`mx-msg ${className.includes("mx-bubble-user") ? "mx-msg-mine" : ""}`}>
      <div
        ref={body}
        role={onOpen ? "button" : "group"}
        tabIndex={0}
        aria-label={label}
        aria-haspopup="menu"
        className={className}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu(true);
        }}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse") return;
          held.current = false;
          cancel();
          timer.current = window.setTimeout(() => {
            held.current = true;
            setMenu(true);
          }, 480);
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onClick={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          onOpen?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            setMenu(true);
          } else if (onOpen && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        {children}
      </div>
      {reaction && (
        <button
          type="button"
          className="mx-msg-reaction"
          aria-label={`Remove reaction ${reaction}`}
          onClick={() => onReact(reaction)}
        >
          {reaction}
        </button>
      )}
      {menu && (
        <>
          <button
            type="button"
            className="mx-msg-shade"
            aria-label="Close message options"
            onClick={() => setMenu(false)}
          />
          <div className="mx-msg-menu" role="menu" aria-label="Message options">
            <div className="mx-msg-emojis">
              {MAX_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  role="menuitem"
                  aria-label={`React ${emoji}`}
                  aria-pressed={reaction === emoji}
                  onClick={act(() => onReact(emoji))}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <div className="mx-msg-actions">
              <button type="button" role="menuitem" onClick={act(onReply)}>
                <Reply size={18} />
                Reply
              </button>
              <button type="button" role="menuitem" onClick={act(() => void copy())}>
                <Copy size={18} />
                Copy
              </button>
              <button type="button" role="menuitem" onClick={act(select)}>
                <TextSelect size={18} />
                Select
              </button>
              <button type="button" role="menuitem" onClick={act(() => void share())}>
                <Share size={18} />
                Share
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
