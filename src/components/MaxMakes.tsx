import { useEffect, useRef, useState } from "react";
import { AppWindow, ExternalLink, Headphones, Loader2, Play, Sparkles, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { authHeaders } from "@/lib/authHeaders";
import { framedApp, parseScript, type MaxFound, type MaxIdea } from "@/lib/maxMakes";

type MadeFile = { name: string; path: string; mime: string };

export const madeKind = (f: { name: string; mime: string }): "audio" | "script" | "app" | null =>
  f.mime.startsWith("audio/") ? "audio" : f.mime === "text/html" || /\.html?$/i.test(f.name) ? "app" : /^podcast-.*-script\.md$/i.test(f.name) ? "script" : null;

async function maxApi(body: object) {
  return fetch("/api/max", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify(body) });
}

async function readText(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("max-artifacts").download(path);
  if (error || !data) throw new Error("download failed");
  return data.text();
}

/** Reads a podcast script aloud with the device's own voices, one voice per host. */
function speakScript(text: string, onEnd: () => void): () => void {
  const lines = parseScript(text, 2000);
  const synth = window.speechSynthesis;
  const lang = /[\u0C00-\u0C7F]/.test(text) ? "te" : /[\u0900-\u097F]/.test(text) ? "hi" : "en";
  const voices = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  let stopped = false;
  lines.forEach((l, k) => {
    const u = new SpeechSynthesisUtterance(l.text);
    const voice = l.host === "Maya" ? voices[0] : (voices[1] ?? voices[0]);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? (lang === "te" ? "te-IN" : lang === "hi" ? "hi-IN" : "en-IN");
    u.pitch = l.host === "Maya" ? 1.12 : 0.88;
    if (k === lines.length - 1) u.onend = () => { if (!stopped) onEnd(); };
    synth.speak(u);
  });
  if (!lines.length) onEnd();
  return () => { stopped = true; synth.cancel(); };
}

/** Play a recorded episode, read a script aloud, or open a mini app MAX built. */
export function MaxFilePlay({ file, compact }: { file: MadeFile; compact?: boolean }) {
  const kind = madeKind(file);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const stop = useRef<(() => void) | null>(null);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => stop.current?.(), []);
  if (!kind) return null;
  if (kind === "audio" && url) return <audio className="mx-audio" controls autoPlay src={url} aria-label={file.name} />;
  const run = async () => {
    if (kind === "app") return setOpen(true);
    if (speaking) { stop.current?.(); stop.current = null; return setSpeaking(false); }
    setBusy(true);
    try {
      if (kind === "audio") {
        const { data } = await supabase.storage.from("max-artifacts").createSignedUrl(file.path, 3600);
        if (!data?.signedUrl) throw new Error();
        setUrl(data.signedUrl);
      } else {
        if (!("speechSynthesis" in window)) throw new Error();
        const text = await readText(file.path);
        setSpeaking(true);
        stop.current = speakScript(text, () => setSpeaking(false));
      }
    } catch {
      toast.error(kind === "audio" ? "Couldn't load the episode. Try again." : "This device can't read the script aloud.");
    } finally {
      setBusy(false);
    }
  };
  const Icon = busy ? Loader2 : kind === "app" ? AppWindow : speaking ? Square : kind === "audio" ? Headphones : Play;
  return (
    <>
      <Button variant={compact ? "outline" : "default"} size="sm" disabled={busy} onClick={() => void run()} className="mx-play">
        <Icon size={14} className={busy ? "animate-spin" : undefined} />
        {kind === "app" ? "Open app" : speaking ? "Stop" : kind === "audio" ? "Play episode" : "Listen"}
      </Button>
      {kind === "app" && open && <MaxMiniApp file={file} onClose={() => setOpen(false)} />}
    </>
  );
}

/** A mini app MAX built, running in a locked frame; what the owner enters is saved to their account. */
function MaxMiniApp({ file, onClose }: { file: MadeFile; onClose: () => void }) {
  const [doc, setDoc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [broken, setBroken] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const state = useRef<Record<string, unknown>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  useEffect(() => {
    let off = false;
    const save = () => {
      if (!dirty.current) return;
      dirty.current = false;
      void maxApi({ action: "appdata", op: "set", path: file.path, value: state.current }).then((r) => { if (!r.ok) toast.error("Couldn't save this app's data."); }).catch(() => {});
    };
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { t?: string; op?: string; key?: string; value?: unknown; id?: number } | null;
      if (d?.t === "max-app-error" && e.source === frame.current?.contentWindow) { setBroken(true); return; }
      if (!d || d.t !== "max-store" || e.source !== frame.current?.contentWindow || typeof d.key !== "string") return;
      let value: unknown = null;
      if (d.op === "set") {
        state.current = { ...state.current, [d.key.slice(0, 80)]: d.value };
        dirty.current = true;
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(save, 700);
        value = true;
      } else value = state.current[d.key] ?? null;
      frame.current?.contentWindow?.postMessage({ t: "max-store-r", id: d.id, value }, "*");
    };
    window.addEventListener("message", onMessage);
    void (async () => {
      try {
        const [html, saved] = await Promise.all([readText(file.path), maxApi({ action: "appdata", op: "get", path: file.path }).then((r) => (r.ok ? r.json() : { state: {} }))]);
        if (off) return;
        const s = (saved as { state?: unknown }).state;
        state.current = s && typeof s === "object" && !Array.isArray(s) ? (s as Record<string, unknown>) : {};
        // Apps written against the App Kit get it added here, so saved apps stay small and always use the current kit.
        const { appKitTags, usesAppKit } = await import("@/lib/appKit");
        if (off) return;
        setDoc(framedApp(html, { state: state.current, ...(usesAppKit(html) ? { kit: appKitTags(window.location.origin) } : {}) }));
      } catch {
        if (!off) setFailed(true);
      }
    })();
    return () => {
      off = true;
      window.removeEventListener("message", onMessage);
      if (timer.current) clearTimeout(timer.current);
      save();
    };
  }, [file.path]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-workspace mx-dialog mx-app-dialog">
        <DialogTitle>{file.name.replace(/\.html?$/i, "").replace(/-/g, " ")}</DialogTitle>
        <DialogDescription>{broken ? "Part of this app hit a problem. Ask MAX in a follow-up to fix it and it will rebuild the app." : "Built by MAX. What you enter is saved to your account."}</DialogDescription>
        {failed ? (
          <p className="mx-footnote" role="alert">This app couldn't be opened. Try again.</p>
        ) : doc ? (
          <iframe ref={frame} title={file.name} sandbox="allow-scripts allow-forms" srcDoc={doc} className="mx-app-frame" />
        ) : (
          <div className="mx-app-frame mx-app-loading"><Loader2 className="animate-spin" size={20} /></div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Ideas MAX prepared for this person today. */
export function MaxForYou({ ideas, loading, onPick }: { ideas: MaxIdea[]; loading: boolean; onPick: (goal: string) => void }) {
  if (!loading && !ideas.length) return null;
  return (
    <section className="mx-panel-section" aria-label="Ideas for you today">
      <h2>For you today</h2>
      <p className="mx-group-desc">Picked by MAX from what it knows about you and your recent work.</p>
      {loading && !ideas.length ? (
        <p className="mx-footnote" role="status"><Loader2 size={14} className="mr-1 inline animate-spin" />Preparing today's ideas…</p>
      ) : (
        <div className="mx-idea-list">
          {ideas.map((x) => (
            <button type="button" key={x.title} className="mx-idea-row" onClick={() => onPick(x.goal)}>
              <span className="mx-idea-icon"><Sparkles size={22} strokeWidth={1.8} /></span>
              <span>
                <strong>{x.title}</strong>
                <small>{x.goal}</small>
                {x.why && <small className="mx-idea-why">{x.why}</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** Fresh reading MAX found for this person, each with a way to hand it to MAX. */
export function MaxFoundPosts({ posts, onAsk }: { posts: MaxFound[]; onAsk: (goal: string) => void }) {
  if (!posts.length) return null;
  return (
    <section className="mx-panel-section" aria-label="Found for you">
      <h2>Found for you</h2>
      <div className="mx-found">
        {posts.map((p) => (
          <article key={p.url} className="mx-card mx-found-card">
            <small>{p.site}</small>
            <h3>{p.title}</h3>
            {p.snippet && <p>{p.snippet}</p>}
            <div>
              <Button variant="outline" size="sm" asChild>
                <a href={p.url} target="_blank" rel="noreferrer noopener"><ExternalLink size={14} />Read</a>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => onAsk(`Read this and give me the key points and what it means for me: ${p.url}`)}>
                <Sparkles size={14} />Ask MAX
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/** Loads today's personal ideas and reading once the owner opens Feed or Ideas. */
export function useMaxDiscover(enabled: boolean, prompt: string) {
  const [data, setData] = useState<{ ideas: MaxIdea[]; posts: MaxFound[] }>({ ideas: [], posts: [] });
  const [loading, setLoading] = useState(false);
  const asked = useRef<string | null>(null);
  useEffect(() => {
    if (!enabled || asked.current === prompt) return;
    const fresh = asked.current !== null;
    asked.current = prompt;
    let off = false;
    setLoading(true);
    maxApi({ action: "discover", prompt, fresh })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { ideas?: MaxIdea[]; posts?: MaxFound[] } | null) => { if (!off && j) setData({ ideas: j.ideas ?? [], posts: j.posts ?? [] }); })
      .catch(() => {})
      .finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
  }, [enabled, prompt]);
  return { ...data, loading };
}
