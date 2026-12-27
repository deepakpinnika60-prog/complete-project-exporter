import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  Eye,
  Link2,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import {
  MAX_CONNECTOR_CATALOG,
  MAX_CONNECTOR_SECTIONS,
  maxCustomConnection,
  maxCatalogConnection,
  type MaxCatalogApp,
} from "@/lib/auraMaxCatalog";
import { AuraMaxAppIcon } from "./AuraMaxAppIcon";
import { authHeaders } from "@/lib/authHeaders";
import {
  maxConnectionState,
  parseMaxConnections,
  type MaxConnection,
} from "@/lib/auraMaxConnections";
import { DEFAULT_APP_PERM, type MaxAppPerm, type MaxPrefs } from "@/lib/auraMaxWorkspace";

type Google = { ready: string[]; connected: string[] };
type Linked = { key: string; name: string; id: string; color?: string; app?: MaxCatalogApp; conn?: MaxConnection };

/** Connectors, laid out like a phone's app list: search, Available and Connected, a sheet that says
 * what MAX will see before anything is linked, and a permissions page for each connected app. */
export function AuraMaxConnectors({
  onBrowse,
  perms = {},
  askAlways = false,
  onPerm,
  agentName = "MAX",
}: {
  onBrowse?: (goal: string) => void;
  perms?: MaxPrefs["appPerms"];
  askAlways?: boolean;
  onPerm?: (key: string, perm: MaxAppPerm) => Promise<boolean>;
  agentName?: string;
}) {
  const [connections, setConnections] = useState<MaxConnection[]>([]);
  const [google, setGoogle] = useState<Google>({ ready: [], connected: [] });
  const [state, setState] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"available" | "connected">("available");
  const [expanded, setExpanded] = useState<string>();
  const [sheet, setSheet] = useState<string>();
  const [manage, setManage] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [custom, setCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [customError, setCustomError] = useState("");

  const googleStatus = useCallback(async (headers: Record<string, string>): Promise<Google> => {
    const res = await fetch("/api/max", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "google", op: "status" }),
    });
    if (!res.ok) throw new Error();
    const data = (await res.json()) as Partial<Google>;
    const next = {
      ready: Array.isArray(data.ready) ? data.ready : [],
      connected: Array.isArray(data.connected) ? data.connected : [],
    };
    setGoogle(next);
    return next;
  }, []);
  const load = useCallback(async () => {
    setError("");
    try {
      const headers = await authHeaders();
      if (!headers.Authorization) {
        setConnections([]);
        setState("signed-out");
        return;
      }
      const res = await fetch("/api/mcp/list", { headers });
      if (!res.ok) throw new Error("Your connections could not be loaded. Try again in a moment.");
      setConnections(parseMaxConnections(await res.json()));
      setState("ready");
      await googleStatus(headers).catch(() => setGoogle({ ready: [], connected: [] }));
    } catch (e) {
      setConnections([]);
      setState("error");
      setError(e instanceof Error ? e.message : "Connections are unavailable.");
    }
  }, [googleStatus]);
  useEffect(() => {
    void load();
    const refresh = () => void load();
    const message = (ev: MessageEvent) => {
      if (ev.origin === window.location.origin && ev.data?.type === "aura-mcp") refresh();
    };
    window.addEventListener("aura-apps-changed", refresh);
    window.addEventListener("message", message);
    return () => {
      window.removeEventListener("aura-apps-changed", refresh);
      window.removeEventListener("message", message);
    };
  }, [load]);

  const connOf = (a: MaxCatalogApp) => maxCatalogConnection(a, connections);
  const isOn = (a: MaxCatalogApp) =>
    a.mode === "google"
      ? !!a.googleId && google.connected.includes(a.googleId)
      : connOf(a)?.status === "connected";
  const linked: Linked[] = [
    ...MAX_CONNECTOR_CATALOG.filter(isOn).map((a) => ({
      key: a.mode === "google" ? `google:${a.googleId}` : (connOf(a)?.id ?? a.id),
      id: a.id,
      name: a.name,
      color: a.color,
      app: a,
      ...(connOf(a) ? { conn: connOf(a)! } : {}),
    })),
    ...connections
      .filter((c) => !MAX_CONNECTOR_CATALOG.some((a) => connOf(a)?.id === c.id))
      .map((c) => ({ key: c.id, id: "custom", name: c.name, conn: c })),
  ];

  async function connectLink(name: string, url: string, connection?: MaxConnection) {
    if (state !== "ready") return;
    const popup = connection
      ? null
      : window.open("", "max-app-signin", "width=520,height=720,popup=yes");
    if (!connection && !popup) {
      toast.error("Allow the sign-in popup, then connect again.");
      return;
    }
    setBusy(name);
    try {
      const headers = await authHeaders();
      if (!headers.Authorization) throw new Error("Sign in to connect apps.");
      const res = await fetch(connection ? "/api/mcp/disconnect" : "/api/mcp/connect", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(connection ? { id: connection.id } : { name, url }),
      });
      const data = (await res.json()) as { error?: string; status?: string; authorizationUrl?: string };
      if (!res.ok) throw new Error(data.error || "The app could not complete this request.");
      if (connection) {
        toast.success(`${name} disconnected`);
        setManage(undefined);
      } else if (data.status === "oauth" && data.authorizationUrl && popup) {
        popup.location.href = data.authorizationUrl;
        toast.info(`Finish ${name} sign-in in the popup.`);
      } else {
        popup?.close();
        if (data.status === "api_key_required")
          throw new Error(`${name} can't be connected from here yet.`);
        toast.info(`${name} connection requested.`);
      }
      setSheet(undefined);
      window.dispatchEvent(new Event("aura-apps-changed"));
    } catch (e) {
      popup?.close();
      toast.error(e instanceof Error ? e.message : "Could not update this connection.");
    } finally {
      setBusy(undefined);
    }
  }
  async function connectGoogle(app: MaxCatalogApp) {
    const id = app.googleId;
    if (!id) return;
    const native = Capacitor.isNativePlatform();
    const popup = native ? null : window.open("", "aura-google", "width=520,height=700");
    setBusy(app.name);
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/max", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "google", op: "start", app: id }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Couldn't open Google.");
      if (popup) popup.location.href = data.url;
      else window.open(data.url, "_blank");
      setSheet(undefined);
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const now = await googleStatus(headers).catch(() => null);
        if (now?.connected.includes(id)) {
          toast.success(`${app.name} connected.`);
          return;
        }
        if (popup?.closed && i > 2) break;
      }
    } catch (e) {
      popup?.close();
      toast.error(e instanceof Error ? e.message : "Couldn't open Google.");
    } finally {
      setBusy(undefined);
    }
  }
  async function disconnectGoogle(app: MaxCatalogApp) {
    setBusy(app.name);
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/max", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "google", op: "off", app: app.googleId }),
      });
      if (!res.ok) throw new Error();
      await googleStatus(headers);
      toast.success(`${app.name} disconnected.`);
      setManage(undefined);
    } catch {
      toast.error(`${app.name} couldn't be disconnected. Try again.`);
    } finally {
      setBusy(undefined);
    }
  }

  const q = query.toLowerCase().trim();
  const found = MAX_CONNECTOR_CATALOG.filter((a) => `${a.name} ${a.tagline}`.toLowerCase().includes(q));
  const row = (a: MaxCatalogApp) => {
    const on = isOn(a);
    const label = on ? "Manage" : a.mode === "website" ? "View" : "Connect";
    return (
      <div className="mx-conn-row" key={a.id}>
        <AuraMaxAppIcon id={a.id} name={a.name} color={a.color} />
        <span>
          <strong>{a.name}</strong>
          <small>{a.tagline}</small>
        </span>
        <button
          type="button"
          aria-label={`${label} ${a.name}`}
          onClick={() =>
            on
              ? setManage(a.mode === "google" ? `google:${a.googleId}` : (connOf(a)?.id ?? a.id))
              : setSheet(a.id)
          }
        >
          {label}
        </button>
      </div>
    );
  };
  const sheetApp = MAX_CONNECTOR_CATALOG.find((a) => a.id === sheet);
  const target = linked.find((l) => l.key === manage);
  const perm = (manage && perms[manage]) || DEFAULT_APP_PERM;
  const googleMissing =
    sheetApp?.mode === "google" && !!sheetApp.googleId && !google.ready.includes(sheetApp.googleId);
  const blocked = sheetApp?.setup ?? (googleMissing ? "Google sign-in isn't set up for MAX yet" : "");

  if (target) {
    const tools = target.conn?.tools ?? [];
    const reads = tools.filter((t) => t.readOnly);
    const writes = tools.filter((t) => !t.readOnly);
    const choice = (
      label: string,
      note: string,
      options: { value: string; text: string }[],
      value: string,
      set: (v: string) => void,
    ) => (
      <div className="mx-perm-row">
        <span>
          <strong>{label}</strong>
          <small>{note}</small>
        </span>
        <div className="mx-segment" role="group" aria-label={label}>
          {options.map((o) => (
            <button
              type="button"
              key={o.value}
              aria-pressed={value === o.value}
              disabled={!onPerm}
              onClick={() => set(o.value)}
            >
              {o.text}
            </button>
          ))}
        </div>
      </div>
    );
    return (
      <section className="mx-connectors">
        <button type="button" className="mx-conn-back" onClick={() => setManage(undefined)}>
          <ArrowLeft size={18} /> Connectors
        </button>
        <div className="mx-conn-hero">
          <AuraMaxAppIcon id={target.id} name={target.name} color={target.color} />
          <h3>{target.name}</h3>
          <p>
            <i className="mx-set-dot" /> Connected
          </p>
        </div>
        <span className="mx-set-caption">Permissions</span>
        <div className="mx-conn-card">
          {choice(
            "Read",
            reads.length
              ? `What ${agentName} can look at: ${reads
                  .slice(0, 4)
                  .map((t) => t.title ?? t.name)
                  .join(", ")}${reads.length > 4 ? ` and ${reads.length - 4} more` : ""}`
              : `What ${agentName} can look at in this app during a task`,
            [
              { value: "allow", text: "Allow" },
              { value: "deny", text: "Deny" },
            ],
            perm.read,
            (v) => void onPerm?.(target.key, { ...perm, read: v === "deny" ? "deny" : "allow" }),
          )}
          {choice(
            "Make changes",
            writes.length
              ? `Sending, creating or editing: ${writes
                  .slice(0, 4)
                  .map((t) => t.title ?? t.name)
                  .join(", ")}${writes.length > 4 ? ` and ${writes.length - 4} more` : ""}`
              : "Sending, creating or editing anything in this app",
            [
              { value: "ask", text: "Ask" },
              { value: "deny", text: "Deny" },
            ],
            perm.write,
            (v) => void onPerm?.(target.key, { ...perm, write: v === "deny" ? "deny" : "ask" }),
          )}
        </div>
        <p className="mx-set-note">
          {askAlways
            ? `Always ask is on in Settings, so ${agentName} doesn't read your apps on its own during tasks. `
            : ""}
          {agentName} never changes anything without asking you first, so there is no Allow for
          changes.
        </p>
        <div className="mx-conn-card">
          <button
            type="button"
            className="mx-set-row mx-set-danger"
            disabled={!!busy}
            onClick={() =>
              target.app?.mode === "google"
                ? void disconnectGoogle(target.app)
                : target.conn && void connectLink(target.name, target.conn.url, target.conn)
            }
          >
            <span>{busy ? "Disconnecting…" : `Disconnect ${target.name}`}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-connectors">
      <div className="mx-connect-heading">
        <h3>Connectors</h3>
      </div>
      <label className="mx-connector-search">
        <Search size={16} />
        <input
          aria-label="Search connectors"
          placeholder="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="mx-segment mx-conn-tabs" role="group" aria-label="Connectors shown">
        <button type="button" aria-pressed={tab === "available"} onClick={() => setTab("available")}>
          Available
        </button>
        <button type="button" aria-pressed={tab === "connected"} onClick={() => setTab("connected")}>
          Connected{linked.length ? ` (${linked.length})` : ""}
        </button>
      </div>
      {state === "signed-out" && (
        <p role="status" className="mx-connector-notice">
          Sign in to connect your apps.
        </p>
      )}
      {error && (
        <p role="alert" className="mx-error-banner">
          {error}
        </p>
      )}
      {custom ? (
        <form
          className="mx-connector-detail"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              const value = maxCustomConnection(customName, customUrl);
              setCustomError("");
              void connectLink(value.name, value.url);
            } catch (e) {
              setCustomError(e instanceof Error ? e.message : "Check the connection details.");
            }
          }}
        >
          <Button type="button" variant="ghost" onClick={() => setCustom(false)}>
            <ArrowLeft size={15} />
            All connectors
          </Button>
          <h3>Custom connector</h3>
          <p className="mx-footnote">
            Use the connection link the app publishes. You review its sign-in permissions before
            access is granted. Never paste a private key here.
          </p>
          <label className="mx-field">
            App name
            <input
              aria-label="Custom app name"
              maxLength={60}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
          </label>
          <label className="mx-field">
            Official connection link
            <input
              aria-label="Custom connection link"
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://service.example/mcp"
            />
          </label>
          {customError && (
            <p role="alert" className="mx-connector-notice">
              {customError}
            </p>
          )}
          <Button
            type="submit"
            disabled={state !== "ready" || !!busy || !customName.trim() || !customUrl.trim()}
          >
            <Link2 size={15} />
            Continue
          </Button>
        </form>
      ) : tab === "connected" ? (
        linked.length ? (
          <div className="mx-conn-card">
            {linked
              .filter((l) => l.name.toLowerCase().includes(q))
              .map((l) => (
                <button
                  type="button"
                  className="mx-conn-row mx-conn-linked"
                  key={`${l.key}:${l.name}`}
                  aria-label={`Open ${l.name} permissions`}
                  onClick={() => setManage(l.key)}
                >
                  <AuraMaxAppIcon id={l.id} name={l.name} color={l.color} />
                  <span>
                    <strong>{l.name}</strong>
                    <small>{l.conn ? maxConnectionState(l.conn) : "Connected"}</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))}
          </div>
        ) : (
          <p className="mx-conn-empty">
            {state === "loading"
              ? "Checking your connections…"
              : `No apps connected yet. Apps you connect show here, with what ${agentName} can do in each.`}
          </p>
        )
      ) : q ? (
        found.length ? (
          <div className="mx-conn-card">{found.map(row)}</div>
        ) : (
          <p className="mx-conn-empty">No connector with that name.</p>
        )
      ) : (
        <>
          {MAX_CONNECTOR_SECTIONS.map((section) => {
            const apps = MAX_CONNECTOR_CATALOG.filter((a) => a.category === section);
            if (!apps.length) return null;
            const open = expanded === section || apps.length <= 3;
            return (
              <section key={section} aria-label={section} className="mx-conn-section">
                <header>
                  <h4>{section}</h4>
                  {apps.length > 3 && (
                    <button
                      type="button"
                      aria-label={open ? `Show fewer ${section}` : `See all ${section}`}
                      onClick={() => setExpanded(open ? undefined : section)}
                    >
                      {open ? "Show less" : "See all"}
                    </button>
                  )}
                </header>
                <div className="mx-conn-card">{(open ? apps : apps.slice(0, 3)).map(row)}</div>
              </section>
            );
          })}
          <div className="mx-conn-card">
            <button type="button" className="mx-conn-row mx-conn-linked" onClick={() => setCustom(true)}>
              <span className="mx-app-mark">
                <Plus size={20} />
              </span>
              <span>
                <strong>Custom connector</strong>
                <small>Add an app that isn't in this list</small>
              </span>
              <ChevronRight size={18} />
            </button>
          </div>
        </>
      )}
      <Dialog
        open={!!sheetApp}
        onOpenChange={(v) => {
          if (!v) setSheet(undefined);
        }}
      >
        <DialogContent className="max-workspace mx-dialog mx-conn-sheet">
          {sheetApp && (
            <>
              <AuraMaxAppIcon id={sheetApp.id} name={sheetApp.name} color={sheetApp.color} />
              <DialogTitle>Connect {sheetApp.name}</DialogTitle>
              <DialogDescription className="sr-only">
                What {agentName} can access in {sheetApp.name} before you connect it.
              </DialogDescription>
              <ul className="mx-conn-points">
                <li>
                  <Eye size={20} />
                  <span>
                    <strong>What {agentName} can access</strong>
                    <small>{sheetApp.access.join(", ")}.</small>
                  </span>
                </li>
                <li>
                  <SlidersHorizontal size={20} />
                  <span>
                    <strong>You choose what {agentName} can do</strong>
                    <small>
                      By default, {agentName} asks before actions that need review. You can
                      disconnect any time in Settings.
                    </small>
                  </span>
                </li>
                <li>
                  <ShieldCheck size={20} />
                  <span>
                    <strong>Keep an eye on things</strong>
                    <small>{agentName} can make mistakes, so check what it does with this app.</small>
                  </span>
                </li>
              </ul>
              {blocked && (
                <p role="status" className="mx-connector-notice">
                  {sheetApp.name} can't be connected yet. {blocked}.
                </p>
              )}
              <div className="mx-conn-sheet-actions">
                <button
                  type="button"
                  className="mx-conn-primary"
                  disabled={!!blocked || state !== "ready" || !!busy}
                  onClick={() =>
                    sheetApp.mode === "google"
                      ? void connectGoogle(sheetApp)
                      : void connectLink(sheetApp.name, sheetApp.url)
                  }
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  Connect
                </button>
                {sheetApp.website && (
                  <a href={sheetApp.website} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={15} />
                    Open {sheetApp.name}
                  </a>
                )}
                {sheetApp.website && blocked && onBrowse && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(undefined);
                      onBrowse(
                        `Research ${sheetApp.website} for me. ${sheetApp.tagline}. Do not sign in, publish, order or pay without my involvement.`,
                      );
                    }}
                  >
                    <Search size={15} />
                    Use it in {agentName}'s browser instead
                  </button>
                )}
                <button type="button" onClick={() => setSheet(undefined)}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
