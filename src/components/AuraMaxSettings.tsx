import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  AudioLines,
  Bell,
  BellRing,
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Globe,
  Hand,
  CircleHelp,
  Gift,
  KeyRound,
  MessagesSquare,
  Trash2,
  Upload,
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
import { MAX_CALL_VIEWS } from "@/components/AuraMaxVoice";
import { MaxProactive, MaxSignins } from "@/components/MaxWatch";

/** The voices on offer, with the character each one has. */
const MAX_VOICES: [MaxPrefs["voice"], string][] = [
  ["Charon", "Calm and informative"],
  ["Puck", "Upbeat"],
  ["Kore", "Firm and clear"],
  ["Aoede", "Breezy"],
  ["Leda", "Youthful"],
  ["Fenrir", "Excitable"],
  ["Orus", "Steady"],
  ["Zephyr", "Bright"],
];
import type { MaxPrefs, MaxSecret, MaxTheme, WorkspaceRow } from "@/lib/auraMaxWorkspace";
import {
  MaxChannels,
  MaxCredentials,
  MaxReferral,
  type MaxWorkspaceCall,
} from "@/components/AuraMaxVault";

/** Chat colours people can pick: the bubble behind their own messages and the text on it. */
export const MAX_THEMES: { id: MaxTheme; label: string; bubble: string; ink: string }[] = [
  { id: "clay", label: "Ice blue", bubble: "#d9e8ff", ink: "#0f1d33" },
  { id: "sand", label: "Sand", bubble: "#e9dfcf", ink: "#221a12" },
  { id: "peach", label: "Peach", bubble: "#fbdcb8", ink: "#2a1a12" },
  { id: "blue", label: "Blue", bubble: "#cfe0fc", ink: "#101114" },
  { id: "sky", label: "Sky", bubble: "#d6ecff", ink: "#101114" },
  { id: "black", label: "Black", bubble: "#16171a", ink: "#ffffff" },
  { id: "periwinkle", label: "Periwinkle", bubble: "#c5d3ff", ink: "#101114" },
  { id: "lilac", label: "Lilac", bubble: "#dccdf5", ink: "#101114" },
  { id: "pink", label: "Pink", bubble: "#f7cbe6", ink: "#101114" },
];
/** The colour behind the agent's avatar. */
export const MAX_AVATAR_BG: { id: MaxPrefs["avatarBg"]; label: string; color: string }[] = [
  { id: "none", label: "None", color: "transparent" },
  { id: "blue", label: "Blue", color: "#d6e6ff" },
  { id: "mint", label: "Mint", color: "#d3f1e0" },
  { id: "peach", label: "Peach", color: "#ffe2c7" },
  { id: "lilac", label: "Lilac", color: "#e6dbfa" },
  { id: "sand", label: "Sand", color: "#ece4d6" },
];
export const maxAvatarBg = (id: MaxPrefs["avatarBg"]) =>
  MAX_AVATAR_BG.find((b) => b.id === id)?.color ?? "transparent";
/** Avatar width in the chat header for each size setting. */
export const MAX_AVATAR_PX: Record<MaxPrefs["avatarSize"], number> = { small: 50, medium: 62, large: 76 };
const HELP: [string, string][] = [
  ["Give it a task", "Type what you need in Main chat, like you would message a person. You can send the next message without waiting."],
  ["Keep topics apart", "Start a side chat from the menu. It stays separate from your main chat."],
  ["Connect your apps", "Open Connectors, tap Connect and sign in on the app's own page. You can disconnect any time."],
  ["Stay in control", "MAX asks before it sends, creates or changes anything. Approvals wait in MAX's profile."],
  ["Run it again later", "Open a finished task and set it to repeat daily or weekly. Scheduled tasks show in MAX's profile."],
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

type Page =
  | "main"
  | "proactive"
  | "wallet"
  | "devices"
  | "credentials"
  | "permissions"
  | "channels"
  | "notifications"
  | "appearance"
  | "voice"
  | "referral"
  | "data"
  | "help"
  | "legal";
const TITLES: Record<Page, string> = {
  main: "Settings",
  proactive: "Working without being asked",
  devices: "Devices",
  wallet: "Wallet",
  credentials: "Secure credentials store",
  channels: "Messaging channels",
  referral: "Redeem referral code",
  help: "Help and support",
  permissions: "Permissions",
  notifications: "Notifications",
  appearance: "Appearance",
  voice: "Voice and avatar",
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
  weekTasks,
  onInvite,
  onImport,
  onReset,
  secrets,
  call,
  onRecord,
  onDeleteRecord,
  alerts,
}: {
  secrets: MaxSecret[];
  call: MaxWorkspaceCall;
  onRecord: (record: WorkspaceRow) => void;
  onDeleteRecord: (id: string) => Promise<boolean>;
  alerts: (op: "status" | "link" | "off") => Promise<{ on?: boolean; url?: string; error?: string }>;
  weekTasks: number;
  onInvite: () => void;
  onImport: (text: string) => Promise<number>;
  onReset: () => Promise<boolean>;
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
  const [importText, setImportText] = useState("");
  const [working, setWorking] = useState(false);
  const [resetText, setResetText] = useState("");
  useEffect(() => {
    if (!open) {
      setPage("main");
      setImportText("");
      setResetText("");
    }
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
                <p className="mx-set-usage">
                  {weekTasks} {weekTasks === 1 ? "task" : "tasks"} in the last 7 days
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
                <Row
                  Icon={KeyRound}
                  label="Secure credentials store"
                  onClick={() => setPage("credentials")}
                />
              </div>
              <div className="mx-set-card">
                <Row Icon={BellRing} label="Working without being asked" onClick={() => setPage("proactive")} />
                <Row Icon={Hand} label="Permissions" onClick={() => setPage("permissions")} />
                <Row
                  Icon={MessagesSquare}
                  label="Messaging channels"
                  onClick={() => setPage("channels")}
                />
                <Row
                  Icon={Bell}
                  label="Notifications"
                  note={prefs.notify ? "On" : "Off"}
                  onClick={() => setPage("notifications")}
                />
                <Row Icon={Brush} label="Appearance" onClick={() => setPage("appearance")} />
                <Row
                  Icon={AudioLines}
                  label="Voice and avatar"
                  note={prefs.voice}
                  onClick={() => setPage("voice")}
                />
                <Row Icon={Globe} label="Browser" onClick={leave(onBrowser)} />
                <Row
                  Icon={Clock}
                  label="Alarms"
                  note={reminders ? String(reminders) : undefined}
                  onClick={leave(onReminders)}
                />
              </div>
              <div className="mx-set-card">
                <Row Icon={Gift} label="Redeem referral code" onClick={() => setPage("referral")} />
                <Row Icon={Lock} label="Data controls" onClick={() => setPage("data")} />
                <Row Icon={CircleHelp} label="Help and support" onClick={() => setPage("help")} />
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
          {page === "credentials" && (
            <MaxCredentials
              name={prefs.agentName}
              secrets={secrets}
              call={call}
              onSaved={onRecord}
              onDelete={onDeleteRecord}
            />
          )}
          {page === "channels" && <MaxChannels name={prefs.agentName} alerts={alerts} />}
          {page === "referral" && <MaxReferral call={call} onInvite={leave(onInvite)} />}
          {page === "help" && (
            <>
              <div className="mx-set-card">
                {HELP.map(([title, text]) => (
                  <div className="mx-set-row mx-set-account" key={title}>
                    <span>
                      {title}
                      <em>{text}</em>
                    </span>
                  </div>
                ))}
              </div>
              <p className="mx-set-note">
                Replies come from AI and can be wrong. Check anything important before you rely on
                it.
              </p>
            </>
          )}
          {page === "permissions" && (
            <>
              <span className="mx-set-caption">Default permissions</span>
              <div className="mx-set-card" role="radiogroup" aria-label="Default permissions">
                {(
                  [
                    [
                      false,
                      "Ask for some actions",
                      `${prefs.agentName} reads your connected apps during tasks, and asks before every action that sends, creates or changes something.`,
                    ],
                    [
                      true,
                      "Always ask",
                      `${prefs.agentName} doesn't open your connected apps on its own during tasks. Nothing in them is read or changed without you.`,
                    ],
                  ] as const
                ).map(([value, label, note]) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={prefs.askAlways === value}
                    className="mx-set-row mx-set-account"
                    key={label}
                    onClick={() => void onPrefs({ askAlways: value })}
                  >
                    <span>
                      {label}
                      <em>{note}</em>
                    </span>
                    {prefs.askAlways === value && <Check size={20} />}
                  </button>
                ))}
              </div>
              <p className="mx-set-note">
                Payments, final submissions and sign-ins always stay in your hands.
              </p>
              <MaxSignins on={prefs.keepSignins} onToggle={(v) => void onPrefs({ keepSignins: v })} name={prefs.agentName} />
              <span className="mx-set-caption">Manage permissions</span>
              <div className="mx-set-card">
                <Row
                  label="Connectors"
                  note={String(Object.keys(prefs.appPerms).length)}
                  onClick={leave(onConnectors)}
                />
                <Row label="Scheduled tasks" note={String(scheduled)} onClick={leave(onReminders)} />
                <Row label="Alarms" note={String(reminders)} onClick={leave(onReminders)} />
              </div>
              <div className="mx-set-card">
                <Row
                  label="Reset approvals"
                  danger
                  onClick={() =>
                    void onPrefs({ askAlways: false, appPerms: {} }).then(
                      (ok) => ok && toast.success("Permissions are back to the default."),
                    )
                  }
                />
              </div>
            </>
          )}
          {page === "proactive" && (
            <MaxProactive name={prefs.agentName} onUpgrade={leave(onUpgrade)} onConnectors={leave(onConnectors)} />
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
          {page === "voice" && (
            <>
              <span className="mx-set-caption">Voice</span>
              <div className="mx-set-card" role="radiogroup" aria-label="Voice">
                {MAX_VOICES.map(([voice, note]) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={prefs.voice === voice}
                    className="mx-set-row mx-set-account"
                    key={voice}
                    onClick={() => void onPrefs({ voice })}
                  >
                    <span>
                      {voice}
                      <em>{note}</em>
                    </span>
                    {prefs.voice === voice && <Check size={20} />}
                  </button>
                ))}
              </div>
              <p className="mx-set-note">
                {prefs.agentName} uses the new voice from your next call.
              </p>
              <span className="mx-set-caption">During a call</span>
              <div className="mx-set-card">
                <div className="mx-set-row">
                  <span>Live avatar</span>
                  <Switch
                    aria-label="Live avatar"
                    checked={prefs.liveAvatar}
                    onCheckedChange={(on) => void onPrefs({ liveAvatar: on })}
                  />
                </div>
              </div>
              <div className="mx-set-card" role="radiogroup" aria-label="Call view">
                {MAX_CALL_VIEWS.map(({ id, label }) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={prefs.callView === id}
                    className="mx-set-row"
                    key={id}
                    onClick={() => void onPrefs({ callView: id })}
                  >
                    <span>{label}</span>
                    {prefs.callView === id && <Check size={20} />}
                  </button>
                ))}
              </div>
              <p className="mx-set-note">
                With Live avatar on, {prefs.agentName}'s face moves as it listens and talks. Tap
                the phone at the top of the chat to start a call.
              </p>
            </>
          )}
          {page === "appearance" && (
            <>
              <div
                className="mx-set-preview"
                aria-hidden="true"
                style={{ borderColor: maxTheme(prefs.theme).bubble }}
              >
                <span className="mx-avatar-bg" style={{ background: maxAvatarBg(prefs.avatarBg) }}>
                  <AuraMaxBrand size={MAX_AVATAR_PX[prefs.avatarSize] - 14} />
                </span>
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
              <span className="mx-set-caption">Avatar size</span>
              <div className="mx-segment mx-set-segment" role="group" aria-label="Avatar size">
                {(["small", "medium", "large"] as const).map((size) => (
                  <button
                    type="button"
                    key={size}
                    aria-pressed={prefs.avatarSize === size}
                    onClick={() => void onPrefs({ avatarSize: size })}
                  >
                    {size}
                  </button>
                ))}
              </div>
              <span className="mx-set-caption">Background colour</span>
              <div className="mx-set-card mx-set-swatches" role="group" aria-label="Background colour">
                {MAX_AVATAR_BG.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-label={`${b.label} avatar background`}
                    aria-pressed={prefs.avatarBg === b.id}
                    className={b.id === "none" ? "mx-set-nobg" : ""}
                    style={{ background: b.color }}
                    onClick={() => void onPrefs({ avatarBg: b.id })}
                  />
                ))}
              </div>
              <span className="mx-set-caption">Mode</span>
              <div className="mx-set-card" role="radiogroup" aria-label="Mode">
                {(
                  [
                    ["system", "System", "Follows this device's light or dark setting"],
                    ["light", "Light", "Always uses the light look"],
                    ["dark", "Dark", "Always uses the dark look"],
                  ] as const
                ).map(([mode, label, note]) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={prefs.mode === mode}
                    className="mx-set-row mx-set-account"
                    key={mode}
                    onClick={() => void onPrefs({ mode })}
                  >
                    <span>
                      {label}
                      <em>{note}</em>
                    </span>
                    {prefs.mode === mode && <Check size={20} />}
                  </button>
                ))}
              </div>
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
              <span className="mx-set-caption">Import memory</span>
              <div className="mx-set-card mx-set-form">
                <textarea
                  aria-label="Memory to import"
                  rows={4}
                  maxLength={6000}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste what another AI knows about you, one fact or preference per line."
                />
                <button
                  type="button"
                  disabled={working || !importText.trim()}
                  onClick={async () => {
                    setWorking(true);
                    try {
                      const saved = await onImport(importText);
                      if (saved) {
                        setImportText("");
                        toast.success(`${saved} ${saved === 1 ? "line" : "lines"} added to memory.`);
                      }
                    } finally {
                      setWorking(false);
                    }
                  }}
                >
                  {working ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  Import
                </button>
              </div>
              <p className="mx-set-note">
                In your other AI app, ask "List everything you know about me, one item per line",
                then paste the answer. Up to 20 lines are saved; you can edit them in MEMORY.md.
              </p>
              <span className="mx-set-caption">Reset {prefs.agentName}</span>
              <div className="mx-set-card mx-set-form">
                <input
                  aria-label="Type RESET to confirm"
                  value={resetText}
                  onChange={(e) => setResetText(e.target.value)}
                  placeholder="Type RESET to confirm"
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="mx-set-destroy"
                  disabled={working || resetText !== "RESET"}
                  onClick={async () => {
                    setWorking(true);
                    try {
                      if (await onReset()) {
                        setResetText("");
                        onClose();
                      }
                    } finally {
                      setWorking(false);
                    }
                  }}
                >
                  <Trash2 size={16} />
                  Delete all MAX data
                </button>
              </div>
              <p className="mx-set-note">
                Deletes your MAX tasks, results, files, goals, side chats, alarms, memory and
                settings for good. Your AURA account and its chats stay.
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
