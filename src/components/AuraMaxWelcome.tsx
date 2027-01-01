import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BellRing, Check, Eye, EyeOff, FileText, Loader2, Lock, Mail, Search, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { inPhoneApp, startAppGoogleSignIn, startGoogleSignIn } from "@/lib/appSignIn";
import { AuraMaxBrand } from "@/components/AuraMaxBrand";

/** The moving sky behind the MAX entry screens. */
export function WelcomeSky() {
  return (
    <div className="mx-welcome-sky" aria-hidden="true">
      <i />
      <i />
      <span className="mx-cloud" />
      <span className="mx-cloud" />
      <span className="mx-cloud" />
      <b />
      <b />
      <b />
      <b />
      <b />
    </div>
  );
}

/** How the character is standing: it follows what the person is doing in the form below it. */
export type MaxPose = "idle" | "cheer" | "look" | "hide" | "peek" | "code" | "busy" | "error" | "done";

const SAY: Record<MaxPose, string> = {
  idle: "Hi, I'm MAX!",
  cheer: "Let's get you set up!",
  look: "I'm listening…",
  hide: "I won't peek!",
  peek: "Just a tiny peek…",
  code: "Check your inbox!",
  busy: "One second…",
  error: "Hmm, try again?",
  done: "Welcome in!",
};

/**
 * The character behind the sign-in card. One picture, many stances: it leans along with the typing,
 * ducks behind the card for passwords, hops for a new account and shakes its head at a mistake.
 * `look` runs from -1 (start of the email box) to 1 (end of it).
 */
export function MaxAuthStage({ pose, look = 0, say }: { pose: MaxPose; look?: number; say?: string }) {
  const line = say ?? SAY[pose];
  return (
    <div className="mx-auth-stage" data-pose={pose} style={{ "--mx-look": look } as CSSProperties} aria-hidden="true">
      <span className="mx-auth-glow" />
      <span className="mx-auth-figure">
        <AuraMaxBrand size={224} />
      </span>
      <span className="mx-auth-fly">
        <svg viewBox="0 0 32 26" width="30" height="26">
          <path className="mx-wing" d="M15 13C12 4 4 1 2 5s3 9 13 8Zm0 0c-6 1-9 5-7 8s7 0 7-8Z" fill="currentColor" />
          <path className="mx-wing mx-wing-r" d="M17 13C20 4 28 1 30 5s-3 9-13 8Zm0 0c6 1 9 5 7 8s-7 0-7-8Z" fill="currentColor" />
          <path d="M16 7v13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="mx-auth-say" key={line}>
        {line}
      </span>
    </div>
  );
}

/** Shown while MAX checks whether someone is signed in. */
export function AuraMaxOpening() {
  return (
    <div className="max-workspace mx-signin mx-welcome" role="status">
      <WelcomeSky />
      <div className="mx-welcome-hero mx-welcome-hero-small">
        <AuraMaxBrand size={132} />
      </div>
      <p className="mx-welcome-wait">
        <Loader2 size={16} className="animate-spin" />
        Opening your MAX workspace…
      </p>
    </div>
  );
}

type View = "start" | "signin" | "signup" | "confirm" | "forgot" | "otp" | "newkey";

async function otpApi(body: Record<string, string>): Promise<{ ticket?: string; resetTicket?: string }> {
  // "app" tells the server to send the code e-mail as MAX, not AURA.
  const res = await fetch("/api/auth-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, app: "max" }) });
  const data = (await res.json().catch(() => ({}))) as { ticket?: string; resetTicket?: string; error?: string };
  if (!res.ok) throw res.status === 409 ? new AccountExists() : new Error(data.error || "That did not work. Try again.");
  return data;
}

/** The email already has an account (AURA and MAX share one): the person must sign in, never get a second account. */
class AccountExists extends Error {}
const EXISTS_NOTE = "You already have an account with this email. The same account works for AURA and MAX, so just sign in. Joined with Google? Use Continue with Google, or Forgot password? to set a password.";

const COPY: Record<Exclude<View, "start">, { title: string; sub: string; go: string; going: string }> = {
  signin: { title: "Welcome back", sub: "Sign in to pick up where MAX left off.", go: "Sign in", going: "Signing in…" },
  signup: { title: "Create your account", sub: "Free to start. One account for MAX and AURA.", go: "Continue", going: "Sending your code…" },
  confirm: { title: "Enter your code", sub: "We emailed you a 6-digit code.", go: "Verify and start", going: "Creating your account…" },
  forgot: { title: "Reset your password", sub: "We will email you a 6-digit code.", go: "Send code", going: "Sending your code…" },
  otp: { title: "Enter your code", sub: "We emailed you a 6-digit code.", go: "Verify code", going: "Checking…" },
  newkey: { title: "Choose a new password", sub: "At least 6 characters.", go: "Save and sign in", going: "Saving…" },
};

/** Where each screen sits in its flow: [this step, steps in the flow]. Single screens have no dots. */
const PROGRESS: Partial<Record<View, [number, number]>> = {
  signup: [1, 2],
  confirm: [2, 2],
  forgot: [1, 3],
  otp: [2, 3],
  newkey: [3, 3],
};
/** Screen order, so a step slides in from the side it comes from. */
const ORDER: View[] = ["start", "signin", "signup", "forgot", "confirm", "otp", "newkey"];
const BACK: Record<Exclude<View, "start">, View> = { signin: "start", signup: "start", confirm: "signup", forgot: "signin", otp: "forgot", newkey: "signin" };

/** The little notes drifting around the character: what MAX hands back. Decoration only. */
const NOTES: { Icon: LucideIcon; text: string }[] = [
  { Icon: FileText, text: "Report ready" },
  { Icon: Search, text: "12 sources read" },
  { Icon: BellRing, text: "Reminder set" },
];

/** 0 to 4: how hard a new password is to guess, from its length and the kinds of characters in it. */
export function passwordScore(value: string): number {
  if (!value) return 0;
  if (value.length < 6) return 1;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  return Math.min(4, 1 + (value.length >= 10 ? 1 : 0) + (kinds >= 2 ? 1 : 0) + (kinds >= 3 ? 1 : 0));
}
const SCORE_WORD = ["", "Too short", "Okay", "Good", "Strong"];

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

/**
 * MAX's first screen. A living scene on top (the character reacts to what the person does) and a
 * sheet below that walks through sign-in or sign-up one small step at a time, so nobody is sent to AURA first.
 */
export function AuraMaxWelcome() {
  const [view, setView] = useState<View>("start");
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [code, setCode] = useState("");
  const [ticket, setTicket] = useState("");
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState<"email" | "password" | "code" | null>(null);
  const [busy, setBusy] = useState<"google" | "form" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [flash, setFlash] = useState<"error" | "done" | null>(null);
  const flashTimer = useRef<number | null>(null);
  useEffect(() => () => { if (flashTimer.current) window.clearTimeout(flashTimer.current); }, []);

  const fail = (message: string) => {
    setError(message);
    setFlash("error");
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(null), 900);
  };
  /** Moves to another screen; `keep` leaves the message that explains why we moved. */
  const go = (next: View, keep = false) => {
    setDir(ORDER.indexOf(next) >= ORDER.indexOf(view) ? "fwd" : "back");
    setError(null);
    if (!keep) setInfo(null);
    setCode("");
    if (next === "start" || next === "signin" || next === "signup" || next === "newkey") { setPassword(""); setAgain(""); }
    setShow(false);
    setFocus(null);
    setView(next);
  };

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      // Google does not allow sign-in inside an app's own window: the phone app hands over to the phone's browser.
      if (inPhoneApp()) await startAppGoogleSignIn();
      else await startGoogleSignIn("/max");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Google sign-in failed. Try again.");
    }
    setBusy(null);
  };

  const signIn = async () => {
    const { error: failed } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (failed) throw new Error(failed.message === "Invalid login credentials" ? "Wrong email or password. If you joined with Google, use Continue with Google, or tap Forgot password? to set one." : failed.message);
    setFlash("done");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || view === "start") return;
    setError(null);
    setInfo(null);
    const mail = email.trim();
    const digits = code.replace(/\D/g, "");
    if (!mail) return fail("Enter your email address.");
    if ((view === "signin" || view === "signup") && !password) return fail("Enter your password.");
    if ((view === "signup" || view === "newkey") && password.length < 6) return fail("Password must be at least 6 characters.");
    if (view === "newkey" && password !== again) return fail("The two passwords do not match.");
    if ((view === "confirm" || view === "otp") && digits.length !== 6) return fail("Enter the 6-digit code from your email.");
    setBusy("form");
    try {
      if (view === "signin") await signIn();
      else if (view === "signup" || view === "forgot") {
        const sent = await otpApi({ action: view === "signup" ? "signup-send" : "send", email: mail });
        setTicket(sent.ticket ?? "");
        setDir("fwd");
        setCode("");
        setFocus(null);
        setView(view === "signup" ? "confirm" : "otp");
      } else if (view === "confirm") {
        await otpApi({ action: "signup", email: mail, password, code: digits, ticket });
        await signIn();
      } else if (view === "otp") {
        const ok = await otpApi({ action: "verify", email: mail, code: digits, ticket });
        setTicket(ok.resetTicket ?? "");
        setPassword("");
        setAgain("");
        setDir("fwd");
        setView("newkey");
      } else {
        await otpApi({ action: "reset", email: mail, password, ticket });
        await signIn();
      }
    } catch (e) {
      if (e instanceof AccountExists) {
        // Keeps the typed email and moves to sign-in instead of leaving the person stuck on "create account".
        go("signin", true);
        setInfo(EXISTS_NOTE);
      } else fail(e instanceof Error ? e.message : "That did not work. Try again.");
    }
    setBusy(null);
  };

  const resend = async () => {
    if (busy) return;
    setError(null);
    setBusy("form");
    try {
      const sent = await otpApi({ action: view === "confirm" ? "signup-send" : "send", email: email.trim() });
      setTicket(sent.ticket ?? "");
      setCode("");
      setInfo("A new code is on its way.");
    } catch (e) {
      if (e instanceof AccountExists) {
        go("signin", true);
        setInfo(EXISTS_NOTE);
      } else fail(e instanceof Error ? e.message : "Could not send a new code.");
    }
    setBusy(null);
  };

  const codeStep = view === "confirm" || view === "otp";
  const pose: MaxPose =
    flash ??
    (busy
      ? "busy"
      : focus === "password"
        ? show ? "peek" : "hide"
        : focus === "email"
          ? "look"
          : codeStep
            ? "code"
            : view === "signup"
              ? "cheer"
              : "idle");
  const look = Math.min(email.length, 26) / 13 - 1;
  const locked = busy !== null;
  const progress = PROGRESS[view];
  const score = passwordScore(password);

  const field = (
    id: string,
    label: string,
    Icon: LucideIcon,
    input: ReactNode,
    filled: boolean,
    extra?: ReactNode,
  ): ReactNode => (
    <div className="mx-gate-field" data-filled={filled}>
      <Icon size={18} aria-hidden="true" />
      {input}
      <label htmlFor={id}>{label}</label>
      {extra}
    </div>
  );
  const emailField = (readOnly: boolean): ReactNode =>
    field(
      "mx-gate-email",
      "Email address",
      Mail,
      <input
        id="mx-gate-email"
        type="email"
        autoComplete="username"
        placeholder=" "
        value={email}
        disabled={locked || readOnly}
        onFocus={() => setFocus("email")}
        onBlur={() => setFocus(null)}
        onChange={(e) => { setError(null); setEmail(e.target.value); }}
      />,
      email !== "",
    );
  const passwordField = (id: string, value: string, set: (v: string) => void, label: string, fresh: boolean): ReactNode =>
    field(
      id,
      label,
      Lock,
      <input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={fresh ? "new-password" : "current-password"}
        placeholder=" "
        value={value}
        disabled={locked}
        onFocus={() => setFocus("password")}
        onBlur={() => setFocus(null)}
        onChange={(e) => { setError(null); set(e.target.value); }}
      />,
      value !== "",
      // Keeps the cursor in the box, so the character peeks instead of popping back up.
      <button type="button" aria-label={show ? "Hide password" : "Show password"} onMouseDown={(e) => e.preventDefault()} onClick={() => setShow((v) => !v)}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>,
    );
  const googleButton = (
    <button type="button" className="mx-gate-google" disabled={locked} onClick={() => void google()}>
      <GoogleMark />
      {busy === "google" ? "Opening Google…" : "Continue with Google"}
    </button>
  );
  const notices = (
    <>
      {info && !error && (
        <p role="status" className="mx-gate-info">
          {info}
        </p>
      )}
      {error && (
        <p role="alert" className="mx-gate-error">
          {error}
        </p>
      )}
    </>
  );

  return (
    <div className="max-workspace mx-gate" data-view={view} data-pose={pose}>
      <section className="mx-gate-scene" style={{ "--mx-look": look } as CSSProperties}>
        <div className="mx-gate-sky" aria-hidden="true">
          <i />
          <i />
          <span className="mx-gate-cloud" />
          <span className="mx-gate-cloud" />
          <span className="mx-gate-cloud" />
          <b />
          <b />
          <b />
          <b />
          <b />
          <b />
        </div>
        <div className="mx-gate-brand">
          <AuraMaxBrand size={34} />
          <strong>MAX</strong>
          <small>by Neuron</small>
        </div>
        <div className="mx-gate-pitch">
          <h2>Your AI agent that keeps working.</h2>
          <p>Hand MAX the research, the plan or the follow-up. It works on it while you get on with your day.</p>
        </div>
        <div className="mx-gate-hero" aria-hidden="true">
          <span className="mx-gate-orbit" />
          <span className="mx-gate-orbit" />
          <span className="mx-gate-glow" />
          {NOTES.map(({ Icon, text }) => (
            <span className="mx-gate-note" key={text}>
              <Icon size={14} />
              {text}
              <Check size={13} />
            </span>
          ))}
          <span className="mx-gate-figure">
            <AuraMaxBrand size={260} />
          </span>
          <span className="mx-gate-fly">
            <svg viewBox="0 0 32 26" width="30" height="26">
              <path className="mx-wing" d="M15 13C12 4 4 1 2 5s3 9 13 8Zm0 0c-6 1-9 5-7 8s7 0 7-8Z" fill="currentColor" />
              <path className="mx-wing mx-wing-r" d="M17 13C20 4 28 1 30 5s-3 9-13 8Zm0 0c6 1 9 5 7 8s-7 0-7-8Z" fill="currentColor" />
              <path d="M16 7v13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <span className="mx-gate-say" key={SAY[pose]}>
            {SAY[pose]}
          </span>
          <span className="mx-gate-bank" />
        </div>
      </section>

      <main className="mx-gate-sheet">
        <span className="mx-gate-grab" aria-hidden="true" />
        {view !== "start" && (
          <div className="mx-gate-bar">
            <button type="button" className="mx-gate-back" aria-label="Back" disabled={locked} onClick={() => go(BACK[view])}>
              <ArrowLeft size={19} />
            </button>
            {progress && (
              <span className="mx-gate-dots" role="img" aria-label={`Step ${progress[0]} of ${progress[1]}`}>
                {Array.from({ length: progress[1] }, (_, i) => (
                  <i key={i} data-on={i < progress[0]} />
                ))}
              </span>
            )}
          </div>
        )}
        {view === "start" ? (
          <div className="mx-gate-step" data-dir={dir} key="start">
            <h1 className="mx-gate-title mx-gate-title-big">
              Meet <em>MAX</em>.
            </h1>
            <p className="mx-gate-sub">Your AI agent that keeps working, even after you close the app.</p>
            <div className="mx-gate-actions">
              {googleButton}
              <button type="button" className="mx-gate-go" disabled={locked} onClick={() => go("signin")}>
                <Mail size={18} />
                Sign in with email
              </button>
              <button type="button" className="mx-gate-ghost" disabled={locked} onClick={() => go("signup")}>
                Create a free account
                <ArrowRight size={17} />
              </button>
            </div>
            {notices}
            <small className="mx-gate-fine">One account for AURA and MAX. Your tasks stay private.</small>
          </div>
        ) : (
          <form className="mx-gate-step" data-dir={dir} key={view} onSubmit={submit} noValidate>
            <h1 className="mx-gate-title">{COPY[view].title}</h1>
            <p className="mx-gate-sub">
              {codeStep ? (
                <>
                  We emailed a 6-digit code to <strong>{email.trim()}</strong>.
                </>
              ) : (
                COPY[view].sub
              )}
            </p>
            <div className="mx-gate-fields">
              {(view === "signin" || view === "signup" || view === "forgot") && emailField(false)}
              {view === "signin" && passwordField("mx-gate-pass", password, setPassword, "Password", false)}
              {view === "signup" && passwordField("mx-gate-pass", password, setPassword, "Create a password", true)}
              {view === "newkey" && passwordField("mx-gate-pass", password, setPassword, "New password", true)}
              {view === "newkey" && passwordField("mx-gate-again", again, setAgain, "Repeat new password", true)}
              {(view === "signup" || view === "newkey") && (
                <div className="mx-gate-strength" data-score={score} role="img" aria-label={score ? `Password strength: ${SCORE_WORD[score]}` : "Password strength"}>
                  <span>
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <small>{score ? SCORE_WORD[score] : "At least 6 characters"}</small>
                </div>
              )}
              {codeStep && (
                <div className="mx-gate-otp" data-focus={focus === "code"}>
                  <input
                    aria-label="6-digit code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    disabled={locked}
                    autoFocus
                    onFocus={() => setFocus("code")}
                    onBlur={() => setFocus(null)}
                    onChange={(e) => { setError(null); setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); }}
                  />
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} aria-hidden="true" data-on={i < code.length} data-cur={i === Math.min(code.length, 5)}>
                      {code[i] ?? ""}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {view === "signin" && (
              <button type="button" className="mx-gate-link mx-gate-forgot" disabled={locked} onClick={() => go("forgot")}>
                Forgot password?
              </button>
            )}
            {notices}
            <button type="submit" className="mx-gate-go" disabled={locked}>
              {busy === "form" ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {COPY[view].going}
                </>
              ) : (
                <>
                  {COPY[view].go}
                  <ArrowRight size={18} />
                </>
              )}
            </button>
            {(view === "signin" || view === "signup") && (
              <>
                <div className="mx-gate-or">or</div>
                {googleButton}
                <p className="mx-gate-switch">
                  {view === "signin" ? "New to MAX?" : "Already have an account?"}{" "}
                  <button type="button" className="mx-gate-link" disabled={locked} onClick={() => go(view === "signin" ? "signup" : "signin")}>
                    {view === "signin" ? "Create an account" : "Sign in"}
                  </button>
                </p>
              </>
            )}
            {codeStep && (
              <p className="mx-gate-switch">
                Nothing arrived?{" "}
                <button type="button" className="mx-gate-link" disabled={locked} onClick={() => void resend()}>
                  Send a new code
                </button>
              </p>
            )}
          </form>
        )}
      </main>
    </div>
  );
}
