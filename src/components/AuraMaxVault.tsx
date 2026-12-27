import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import type { MaxSecret, WorkspaceRow } from "@/lib/auraMaxWorkspace";

/** Talks to the owner's MAX workspace; it shows its own error message and then throws. */
export type MaxWorkspaceCall = (body: object) => Promise<Record<string, unknown>>;

const SECRET_TYPES: { id: MaxSecret["type"]; label: string; value: string }[] = [
  { id: "login", label: "Login", value: "Password" },
  { id: "traveller", label: "Traveller detail", value: "Detail (passport number, frequent-flyer number…)" },
  { id: "note", label: "Other", value: "Value" },
];
async function copy(text: string, done: string) {
  await navigator.clipboard.writeText(text).then(
    () => toast.success(done),
    () => toast.error("Couldn't copy. Select the text and copy it yourself."),
  );
}

/** Secure credentials store: values are encrypted on the server and shown again only when the owner asks. */
export function MaxCredentials({
  name,
  secrets,
  call,
  onSaved,
  onDelete,
}: {
  name: string;
  secrets: MaxSecret[];
  call: MaxWorkspaceCall;
  onSaved: (record: WorkspaceRow) => void;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState<MaxSecret["type"]>("login");
  const [label, setLabel] = useState("");
  const [site, setSite] = useState("");
  const [username, setUsername] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<Record<string, string>>({});
  async function save() {
    setBusy("save");
    try {
      const j = await call({ op: "secret_save", type, label, site, username, secret });
      if (j["record"]) {
        onSaved(j["record"] as WorkspaceRow);
        setAdding(false);
        setLabel("");
        setSite("");
        setUsername("");
        setSecret("");
        toast.success("Saved and encrypted.");
      }
    } catch {
      /* The request already showed its error. The form keeps what was typed. */
    } finally {
      setBusy(null);
    }
  }
  async function reveal(id: string) {
    if (shown[id] !== undefined) {
      setShown(({ [id]: _hidden, ...rest }) => rest);
      return;
    }
    setBusy(id);
    try {
      const j = await call({ op: "secret_reveal", id });
      if (typeof j["secret"] === "string") setShown((s) => ({ ...s, [id]: j["secret"] as string }));
    } catch {
      /* shown by the request */
    } finally {
      setBusy(null);
    }
  }
  const valueLabel = SECRET_TYPES.find((t) => t.id === type)?.value ?? "Value";
  return (
    <>
      <div className="mx-set-hero">
        <span>
          <KeyRound size={26} strokeWidth={1.8} />
        </span>
        <strong>Secure credentials store</strong>
        <p>Passwords and traveller details kept encrypted, ready when a website asks for them.</p>
      </div>
      <span className="mx-set-caption">Saved info</span>
      <div className="mx-set-card">
        {!secrets.length && (
          <div className="mx-set-row mx-set-account">
            <Lock size={21} strokeWidth={1.8} />
            <span>
              Nothing saved
              <em>Add a login or a traveller detail below.</em>
            </span>
          </div>
        )}
        {secrets.map((s) => (
          <div className="mx-vault-item" key={s.id}>
            <div className="mx-set-row mx-set-account">
              <Lock size={21} strokeWidth={1.8} />
              <span>
                {s.label}
                <em>{[s.site, s.username].filter(Boolean).join(" · ") || "Encrypted"}</em>
              </span>
              <button
                type="button"
                className="mx-vault-btn"
                aria-label={`${shown[s.id] !== undefined ? "Hide" : "Show"} ${s.label}`}
                disabled={busy === s.id}
                onClick={() => void reveal(s.id)}
              >
                {busy === s.id ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : shown[s.id] !== undefined ? (
                  <EyeOff size={18} />
                ) : (
                  <Eye size={18} />
                )}
              </button>
              <button
                type="button"
                className="mx-vault-btn"
                aria-label={`Delete ${s.label}`}
                onClick={async () => {
                  if (window.confirm(`Delete "${s.label}" for good?`)) await onDelete(s.id);
                }}
              >
                <Trash2 size={18} />
              </button>
            </div>
            {shown[s.id] !== undefined && (
              <div className="mx-vault-value">
                <code>{shown[s.id]}</code>
                <button
                  type="button"
                  className="mx-vault-btn"
                  aria-label={`Copy ${s.label}`}
                  onClick={() => void copy(shown[s.id] ?? "", "Copied.")}
                >
                  <Copy size={17} />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
      {adding ? (
        <div className="mx-set-card mx-set-form">
          <div className="mx-segment" aria-label="What to save">
            {SECRET_TYPES.map((t) => (
              <button type="button" key={t.id} aria-pressed={type === t.id} onClick={() => setType(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
          <input
            aria-label="Name"
            value={label}
            maxLength={80}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={type === "login" ? "Name (for example IRCTC)" : "Name (for example Passport)"}
          />
          {type === "login" && (
            <>
              <input
                aria-label="Website"
                value={site}
                maxLength={200}
                onChange={(e) => setSite(e.target.value)}
                placeholder="Website"
                autoComplete="off"
              />
              <input
                aria-label="Username or email"
                value={username}
                maxLength={200}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username or email"
                autoComplete="off"
              />
            </>
          )}
          <input
            aria-label={type === "login" ? "Password" : "Value"}
            type={type === "login" ? "password" : "text"}
            value={secret}
            maxLength={500}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={valueLabel}
            autoComplete="new-password"
          />
          <button type="button" disabled={busy === "save" || !label.trim() || !secret} onClick={() => void save()}>
            {busy === "save" ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            Save
          </button>
          <button type="button" className="mx-set-quiet" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="mx-set-card">
          <button type="button" className="mx-set-row" onClick={() => setAdding(true)}>
            <Plus size={21} strokeWidth={1.8} />
            <span>Add a login or detail</span>
          </button>
        </div>
      )}
      <p className="mx-set-note">
        Saved items are encrypted and only you can show them. {name} does not type them into
        websites on its own: when a site needs a sign-in, a code or a card, you take over the
        browser and enter it yourself.
      </p>
    </>
  );
}

type AlertAnswer = { on?: boolean; url?: string; error?: string };
/** Messaging channels: link a Telegram chat to send tasks and get the results there. */
export function MaxChannels({
  name,
  alerts,
}: {
  name: string;
  alerts: (op: "status" | "link" | "off") => Promise<AlertAnswer>;
}) {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState("");
  async function refresh() {
    const j = await alerts("status").catch((): AlertAnswer => ({}));
    setOn(typeof j.on === "boolean" ? j.on : null);
    if (j.on) setLink("");
  }
  useEffect(() => {
    void refresh();
    // The link is finished inside Telegram, so check again when the owner comes back.
    const back = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  async function connect() {
    setBusy(true);
    try {
      const j = await alerts("link").catch((): AlertAnswer => ({}));
      if (!j.url) {
        toast.error(j.error ?? "Telegram isn't available right now. Try again later.");
        return;
      }
      setLink(j.url);
      window.open(j.url, "_blank", "noopener");
    } finally {
      setBusy(false);
    }
  }
  async function disconnect() {
    setBusy(true);
    try {
      const j = await alerts("off").catch((): AlertAnswer => ({ error: "x" }));
      if (j.error) toast.error("Couldn't unlink Telegram. Try again.");
      else {
        setOn(false);
        toast.success("Telegram unlinked.");
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="mx-set-card">
        <div className="mx-set-row mx-set-account">
          <Send size={21} strokeWidth={1.8} />
          <span>
            Telegram
            <em>
              {on === null ? "Checking…" : on ? (
                <>
                  <i className="mx-set-dot" />
                  Linked
                </>
              ) : (
                "Not linked"
              )}
            </em>
          </span>
          {on ? (
            <button type="button" className="mx-set-pill" disabled={busy} onClick={() => void disconnect()}>
              Unlink
            </button>
          ) : (
            <button type="button" className="mx-set-pill mx-set-pill-on" disabled={busy} onClick={() => void connect()}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : "Connect"}
            </button>
          )}
        </div>
        <div className="mx-set-row mx-set-account">
          <MessageCircle size={21} strokeWidth={1.8} />
          <span>
            WhatsApp
            <em>Needs a WhatsApp Business number for MAX. Not set up yet.</em>
          </span>
        </div>
      </div>
      {link && !on && (
        <p className="mx-set-note">
          Telegram opened in a new tab. Tap <b>Start</b> there, then come back here. The link works
          for 30 minutes.{" "}
          <a href={link} target="_blank" rel="noopener noreferrer">
            Open it again
          </a>
        </p>
      )}
      <p className="mx-set-note">
        Once linked, send {name} a task from Telegram in your own words. {name} starts it, and
        messages you there when it is finished, even when this app is closed. Your plan's task
        limits apply there too.
      </p>
    </>
  );
}

/** Invitation codes: the owner's own code to share, and a friend's code to redeem once. */
export function MaxReferral({ call, onInvite }: { call: MaxWorkspaceCall; onInvite: () => void }) {
  const [state, setState] = useState<{ code: string; joined: number; redeemed: string | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    call({ op: "invite" }).then(
      (j) => {
        if (live && typeof j["code"] === "string")
          setState({
            code: j["code"],
            joined: Number(j["joined"] ?? 0),
            redeemed: typeof j["redeemed"] === "string" ? j["redeemed"] : null,
          });
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [call]);
  async function redeem() {
    setBusy(true);
    try {
      const j = await call({ op: "redeem", code: code.trim().toUpperCase() });
      if (typeof j["redeemed"] === "string") {
        const redeemed = j["redeemed"];
        setState((s) => (s ? { ...s, redeemed } : s));
        setCode("");
        toast.success("Code accepted. Welcome!");
      }
    } catch {
      /* shown by the request */
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="mx-set-hero">
        <span>
          <Gift size={26} strokeWidth={1.8} />
        </span>
        <strong>Invitation codes</strong>
        <p>Share your code with a friend, or enter the code of the friend who invited you.</p>
      </div>
      <span className="mx-set-caption">Your code</span>
      <div className="mx-set-card">
        <div className="mx-set-row mx-set-account">
          <span>
            <b className="mx-code">{state?.code ?? (failed ? "Unavailable" : "Loading…")}</b>
            <em>
              {state
                ? `${state.joined} ${state.joined === 1 ? "friend has" : "friends have"} joined with your code`
                : failed
                  ? "Couldn't load your code. Close this page and open it again."
                  : " "}
            </em>
          </span>
          {state && (
            <button
              type="button"
              className="mx-vault-btn"
              aria-label="Copy your code"
              onClick={() => void copy(state.code, "Code copied.")}
            >
              <Copy size={18} />
            </button>
          )}
        </div>
        <button type="button" className="mx-set-row" onClick={onInvite}>
          <span>Invite a friend with your link</span>
        </button>
      </div>
      <span className="mx-set-caption">Redeem a code</span>
      {state?.redeemed ? (
        <div className="mx-set-card">
          <div className="mx-set-row mx-set-account">
            <Check size={21} strokeWidth={1.8} />
            <span>
              Code {state.redeemed} redeemed
              <em>One invitation code per account.</em>
            </span>
          </div>
        </div>
      ) : (
        <div className="mx-set-card mx-set-form">
          <input
            aria-label="Invitation code"
            value={code}
            maxLength={8}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="8-character code"
            autoComplete="off"
            autoCapitalize="characters"
          />
          <button type="button" disabled={busy || !state || code.trim().length !== 8} onClick={() => void redeem()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
            Redeem
          </button>
        </div>
      )}
      <p className="mx-set-note">
        A code records who invited you. It does not add tasks, credits or money to either account.
      </p>
    </>
  );
}
