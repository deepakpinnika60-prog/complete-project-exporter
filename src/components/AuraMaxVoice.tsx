import { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Check,
  Maximize2,
  Mic,
  MicOff,
  PanelRight,
  Phone,
  PhoneOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { AuraMaxBrand, MaxLiveAvatar } from "./AuraMaxBrand";
import type { AuraLiveSession, LiveState } from "@/lib/auraLive";
import { callTurns, type MaxCallTurn, type MaxPrefs } from "@/lib/auraMaxWorkspace";

export type MaxCallView = MaxPrefs["callView"];
export const MAX_CALL_VIEWS: { id: MaxCallView; label: string; Icon: typeof Mic }[] = [
  { id: "voice", label: "Voice only", Icon: AudioLines },
  { id: "beside", label: "Beside the chat", Icon: PanelRight },
  { id: "full", label: "Full screen", Icon: Maximize2 },
];
const STATE_TEXT: Record<LiveState, string> = {
  connecting: "Connecting…",
  listening: "Listening",
  hearing: "Listening",
  thinking: "Thinking…",
  speaking: "Speaking",
  error: "Call failed",
  closed: "Call ended",
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * A voice call with MAX. The first time it explains the microphone and waits for a tap; after that the
 * phone button starts the call straight away. The call floats over MAX so the chat stays usable, MAX can
 * start tasks while talking, and what was said is handed back as text when the call ends.
 */
export function AuraMaxVoice({
  open,
  onClose,
  signedIn,
  name = "MAX",
  view = "beside",
  onView,
  introSeen = false,
  onIntroSeen,
  liveAvatar = true,
  avatarBg,
  onStartTask,
  onTranscript,
}: {
  open: boolean;
  onClose: () => void;
  signedIn: boolean;
  name?: string;
  view?: MaxCallView;
  onView?: (view: MaxCallView) => void;
  introSeen?: boolean;
  onIntroSeen?: () => void;
  liveAvatar?: boolean;
  avatarBg?: string;
  /** Starts a background task; the returned sentence is what MAX is told ("started" or the problem). */
  onStartTask?: (goal: string) => Promise<string>;
  onTranscript?: (turns: MaxCallTurn[], seconds: number) => void;
}) {
  const session = useRef<AuraLiveSession | null>(null);
  const generation = useRef(0);
  const turns = useRef<MaxCallTurn[]>([]);
  const startedAt = useRef(0);
  const ending = useRef(false);
  /** The words of the turn still being spoken, so a call that ends mid-sentence keeps them. */
  const open_ = useRef({ you: "", max: "" });
  const face = useRef<HTMLDivElement | null>(null);
  const handlers = useRef({ onClose, onStartTask, onTranscript });
  handlers.current = { onClose, onStartTask, onTranscript };
  const [state, setState] = useState<LiveState>("closed");
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [heard, setHeard] = useState("");
  const [caption, setCaption] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const ready = signedIn && (introSeen || agreed);

  /** Ends the call, and hands over what was said so it stays in the chat. */
  const finish = useCallback((close: boolean) => {
    generation.current++;
    session.current?.close();
    session.current = null;
    const said = callTurns([
      ...turns.current,
      { who: "you", text: open_.current.you },
      { who: "max", text: open_.current.max },
    ]);
    turns.current = [];
    open_.current = { you: "", max: "" };
    if (said.length)
      handlers.current.onTranscript?.(said, Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)));
    setState("closed");
    if (close) handlers.current.onClose();
  }, []);

  const begin = useCallback(async () => {
    const revision = ++generation.current;
    const current = () => revision === generation.current;
    session.current?.close();
    session.current = null;
    turns.current = [];
    open_.current = { you: "", max: "" };
    startedAt.current = Date.now();
    ending.current = false;
    setState("connecting");
    setError("");
    setMuted(false);
    setQuiet(false);
    setHeard("");
    setCaption("");
    setSeconds(0);
    try {
      const { AuraLiveSession } = await import("@/lib/auraLive");
      if (!current()) return;
      const call = new AuraLiveSession(() => ({ surface: "max" }), {
        onState: (next) => {
          if (current()) setState(next);
        },
        onError: (message) => {
          if (current()) setError(message);
        },
        onUserText: (text) => {
          if (!current()) return;
          open_.current.you = text;
          setHeard(text.slice(-200));
        },
        onAuraText: (text) => {
          if (!current()) return;
          open_.current.max = text;
          setCaption(text.slice(-400));
        },
        onTurn: (user, max) => {
          if (!current()) return;
          open_.current = { you: "", max: "" };
          if (user.trim()) turns.current.push({ who: "you", text: user });
          if (max.trim()) turns.current.push({ who: "max", text: max });
        },
        onLevel: (level) => face.current?.style.setProperty("--mx-talk", level.toFixed(2)),
        onTurnEnd: () => {
          if (current() && ending.current) finish(true);
        },
        onTool: async (tool, args) => {
          if (tool === "end_call") {
            ending.current = true;
            // If no closing words follow, hang up anyway.
            window.setTimeout(() => current() && finish(true), 6000);
            return { response: { result: "ok" }, silent: true };
          }
          if (tool === "start_task") {
            const goal = String(args["goal"] ?? "").trim().slice(0, 2000);
            const start = handlers.current.onStartTask;
            const result = start ? await start(goal) : "Tasks cannot be started from this call.";
            return { response: { result } };
          }
          return { response: { result: "That is not available on a call." } };
        },
      });
      session.current = call;
      await call.start();
      if (!current()) call.close();
    } catch {
      if (current()) {
        session.current?.close();
        session.current = null;
        setState("error");
        setError("The call could not start. Check your microphone and try again.");
      }
    }
  }, [finish]);

  useEffect(() => {
    if (open && ready) void begin();
    // Closing MAX's call, leaving MAX or signing out always hangs up and keeps the transcript.
    return () => finish(false);
  }, [open, ready, begin, finish]);
  useEffect(() => {
    if (!open) setAgreed(false);
  }, [open]);
  const active = open && ready && !["closed", "error"].includes(state);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(
      () => setSeconds(Math.round((Date.now() - startedAt.current) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [active]);

  if (!open) return null;
  if (!ready)
    return (
      <Dialog open onOpenChange={(value) => !value && onClose()}>
        <DialogContent className="max-workspace mx-dialog mx-voice">
          <div className="mx-voice-agent">
            <AuraMaxBrand size={96} />
          </div>
          <DialogTitle>Talk to {name}</DialogTitle>
          <DialogDescription>
            Say it out loud and {name} talks back. Your microphone stays on for the whole
            conversation. You can mute or end it at any time.
          </DialogDescription>
          <ul className="mx-voice-points">
            <li>Interrupt {name} whenever you like, just as you would a person.</li>
            <li>Ask for real work and {name} starts it while you keep talking.</li>
            <li>What you both say stays in your chat as text.</li>
          </ul>
          {!signedIn && (
            <p className="mx-connector-notice">Sign in with your AURA account to talk to {name}.</p>
          )}
          <button
            type="button"
            className="mx-voice-go"
            disabled={!signedIn}
            onClick={() => {
              setAgreed(true);
              onIntroSeen?.();
            }}
          >
            <Phone size={18} />
            Talk to {name}
          </button>
          <p className="mx-footnote">Your daily Live allowance applies. The camera stays off.</p>
        </DialogContent>
      </Dialog>
    );

  const showFace = liveAvatar && view !== "voice";
  return (
    <section
      className={`max-workspace mx-call mx-call-${view} mx-call-${state}`}
      role="region"
      aria-label={`Call with ${name}`}
    >
      {view === "full" && (
        <button
          type="button"
          className="mx-circle mx-call-shrink"
          aria-label="Show the call beside the chat"
          onClick={() => onView?.("beside")}
        >
          <X />
        </button>
      )}
      <div className="mx-call-face" ref={face}>
        {showFace ? (
          <button
            type="button"
            className="mx-call-avatar"
            style={avatarBg ? { background: avatarBg } : undefined}
            aria-label={`Interrupt ${name}`}
            disabled={state !== "speaking"}
            onClick={() => session.current?.interrupt()}
          >
            <MaxLiveAvatar size={view === "full" ? 220 : 112} state={state} />
          </button>
        ) : (
          <span className="mx-call-wave" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
        <div className="mx-call-who">
          <strong>{name}</strong>
          <span role="status">
            {muted && active ? "You are muted" : STATE_TEXT[state]}
            {active && state !== "connecting" ? ` · ${clock(seconds)}` : ""}
          </span>
        </div>
      </div>
      {error && (
        <p role="alert" className="mx-call-error">
          {error}
        </p>
      )}
      {view !== "voice" && (caption || heard) && (
        <p className="mx-call-caption" aria-live="polite">
          {state === "hearing" && heard ? heard : caption || heard}
        </p>
      )}
      <div className="mx-call-controls">
        {active ? (
          <>
            <button
              type="button"
              className="mx-call-btn"
              aria-pressed={muted}
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              onClick={() => {
                session.current?.setMic(muted);
                setMuted(!muted);
              }}
            >
              <span className="mx-call-ico">{muted ? <MicOff size={20} /> : <Mic size={20} />}</span>
              <span className="mx-call-label">{muted ? "Unmute" : "Mute"}</span>
            </button>
            <button
              type="button"
              className="mx-call-btn"
              aria-pressed={quiet}
              aria-label={quiet ? "Turn speaker on" : "Mute speaker"}
              onClick={() => {
                session.current?.setSpeaker(quiet);
                setQuiet(!quiet);
              }}
            >
              <span className="mx-call-ico">{quiet ? <VolumeX size={20} /> : <Volume2 size={20} />}</span>
              <span className="mx-call-label">Audio</span>
            </button>
          </>
        ) : (
          <button type="button" className="mx-call-btn mx-call-retry" onClick={() => void begin()}>
            <Phone size={18} />
            Call again
          </button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="mx-call-btn" aria-label="Call view">
              <span className="mx-call-ico">
                {view === "full" ? <Maximize2 size={19} /> : view === "voice" ? <AudioLines size={19} /> : <PanelRight size={19} />}
              </span>
              <span className="mx-call-label">View</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-workspace mx-pop">
            {MAX_CALL_VIEWS.map(({ id, label, Icon }) => (
              <DropdownMenuItem key={id} onSelect={() => onView?.(id)}>
                <Icon size={16} />
                {label}
                {view === id && <Check size={15} className="ml-auto" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          type="button"
          className="mx-call-btn mx-call-end"
          aria-label="End call"
          onClick={() => finish(true)}
        >
          <span className="mx-call-ico"><PhoneOff size={20} /></span>
          <span className="mx-call-label">End</span>
        </button>
      </div>
    </section>
  );
}
