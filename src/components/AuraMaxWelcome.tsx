import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, CalendarCheck, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, Search, Sparkles } from "lucide-react";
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

type Mode = "signin" | "signup" | "confirm" | "forgot" | "otp" | "newkey";

async function otpApi(body: Record<string, string>): Promise<{ ticket?: string; resetTicket?: string }> {
  const res = await fetch("/api/auth-otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { ticket?: string; resetTicket?: string; error?: string };
  if (!res.ok) throw new Error(data.error || "That did not work. Try again.");
  return data;
}

const COPY: Record<Mode, { title: string; sub: string; go: string; going: string }> = {
  signin: { title: "Welcome back", sub: "Sign in to pick up where MAX left off.", go: "Sign in to MAX", going: "Signing in…" },
  signup: { title: "Create your account", sub: "Free to start. One account for MAX and AURA.", go: "Create account", going: "Sending your code…" },
  confirm: { title: "Check your email", sub: "Enter the 6-digit code we just sent you.", go: "Verify and start", going: "Creating your account…" },
  forgot: { title: "Reset your password", sub: "We will email you a 6-digit code.", go: "Send code", going: "Sending your code…" },
  otp: { title: "Check your email", sub: "Enter the 6-digit code we just sent you.", go: "Verify code", going: "Checking…" },
  newkey: { title: "Choose a new password", sub: "At least 6 characters.", go: "Save and sign in", going: "Saving…" },
};

/** MAX's first screen: sign in or create the account right here, so nobody is sent to AURA first. */
export function AuraMaxWelcome() {
  const [mode, setMode] = useState<Mode>("signin");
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
  const go = (next: Mode) => {
    setError(null);
    setInfo(null);
    setCode("");
    if (next === "signin" || next === "signup" || next === "newkey") { setPassword(""); setAgain(""); }
    setShow(false);
    setMode(next);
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
    if (failed) throw new Error(failed.message === "Invalid login credentials" ? "Wrong email or password." : failed.message);
    setFlash("done");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setInfo(null);
    const mail = email.trim();
    const digits = code.replace(/\D/g, "");
    if (!mail) return fail("Enter your email address.");
    if ((mode === "signin" || mode === "signup") && !password) return fail("Enter your password.");
    if ((mode === "signup" || mode === "newkey") && password.length < 6) return fail("Password must be at least 6 characters.");
    if (mode === "newkey" && password !== again) return fail("The two passwords do not match.");
    if ((mode === "confirm" || mode === "otp") && digits.length !== 6) return fail("Enter the 6-digit code from your email.");
    setBusy("form");
    try {
      if (mode === "signin") await signIn();
      else if (mode === "signup" || mode === "forgot") {
        const sent = await otpApi({ action: mode === "signup" ? "signup-send" : "send", email: mail });
        setTicket(sent.ticket ?? "");
        setCode("");
        setMode(mode === "signup" ? "confirm" : "otp");
        setInfo(`We sent a 6-digit code to ${mail}.`);
      } else if (mode === "confirm") {
        await otpApi({ action: "signup", email: mail, password, code: digits, ticket });
        await signIn();
      } else if (mode === "otp") {
        const ok = await otpApi({ action: "verify", email: mail, code: digits, ticket });
        setTicket(ok.resetTicket ?? "");
        setPassword("");
        setAgain("");
        setMode("newkey");
      } else {
        await otpApi({ action: "reset", email: mail, password, ticket });
        await signIn();
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : "That did not work. Try again.");
    }
    setBusy(null);
  };

  const resend = async () => {
    if (busy) return;
    setError(null);
    setBusy("form");
    try {
      const sent = await otpApi({ action: mode === "confirm" ? "signup-send" : "send", email: email.trim() });
      setTicket(sent.ticket ?? "");
      setCode("");
      setInfo("A new code is on its way.");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not send a new code.");
    }
    setBusy(null);
  };

  const entry = mode === "signin" || mode === "signup";
  const codeStep = mode === "confirm" || mode === "otp";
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
            : mode === "signup"
              ? "cheer"
              : "idle");
  const look = Math.min(email.length, 26) / 13 - 1;
  const copy = COPY[mode];
  const locked = busy !== null;

  const passwordField = (value: string, set: (v: string) => void, label: string, fresh: boolean): ReactNode => (
    <div className="mx-welcome-field">
      <Lock size={17} />
      <input
        type={show ? "text" : "password"}
        aria-label={label}
        autoComplete={fresh ? "new-password" : "current-password"}
        placeholder={label}
        value={value}
        disabled={locked}
        onFocus={() => setFocus("password")}
        onBlur={() => setFocus(null)}
        onChange={(e) => set(e.target.value)}
      />
      {/* Keeps the cursor in the box, so the character peeks instead of popping back up. */}
      <button type="button" aria-label={show ? "Hide password" : "Show password"} onMouseDown={(e) => e.preventDefault()} onClick={() => setShow((v) => !v)}>
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
  );

  return (
    <div className="max-workspace mx-signin mx-welcome mx-auth">
      <WelcomeSky />
      <div className="mx-auth-grid">
        <div className="mx-auth-panel mx-rise">
          <MaxAuthStage pose={pose} look={look} />
          <form className="mx-welcome-card" onSubmit={submit} noValidate>
            <h2 className="mx-auth-title">{copy.title}</h2>
            <p className="mx-auth-sub">{copy.sub}</p>
            {entry && (
              <div className="mx-auth-tabs" role="tablist" aria-label="Sign in or create an account" data-mode={mode}>
                <button type="button" role="tab" aria-selected={mode === "signin"} disabled={locked} onClick={() => go("signin")}>
                  Sign in
                </button>
                <button type="button" role="tab" aria-selected={mode === "signup"} disabled={locked} onClick={() => go("signup")}>
                  Create account
                </button>
              </div>
            )}
            <div className="mx-auth-fields" key={mode}>
              {mode !== "newkey" && (
                <label className="mx-welcome-field">
                  <Mail size={17} />
                  <span className="sr-only">Email address</span>
                  <input
                    type="email"
                    autoComplete="username"
                    placeholder="Email address"
                    value={email}
                    disabled={locked || codeStep}
                    onFocus={() => setFocus("email")}
                    onBlur={() => setFocus(null)}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              )}
              {(entry || mode === "newkey") && passwordField(password, setPassword, mode === "signin" ? "Password" : mode === "signup" ? "Create a password" : "New password", mode !== "signin")}
              {mode === "newkey" && passwordField(again, setAgain, "Repeat new password", true)}
              {codeStep && (
                <label className="mx-welcome-field mx-auth-code">
                  <KeyRound size={17} />
                  <span className="sr-only">6-digit code</span>
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="000000"
                    maxLength={6}
                    value={code}
                    disabled={locked}
                    onFocus={() => setFocus("code")}
                    onBlur={() => setFocus(null)}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </label>
              )}
            </div>
            {info && !error && (
              <p role="status" className="mx-auth-info">
                {info}
              </p>
            )}
            {error && (
              <p role="alert" className="mx-welcome-error">
                {error}
              </p>
            )}
            <button type="submit" className="mx-welcome-go" disabled={locked}>
              {busy === "form" ? copy.going : copy.go}
            </button>
            {entry ? (
              <>
                <div className="mx-welcome-or">or</div>
                <button type="button" className="mx-google" disabled={locked} onClick={() => void google()}>
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                    <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                  </svg>
                  {busy === "google" ? "Opening Google…" : "Continue with Google"}
                </button>
                {mode === "signin" && (
                  <button type="button" className="mx-auth-link" disabled={locked} onClick={() => go("forgot")}>
                    Forgot password?
                  </button>
                )}
              </>
            ) : (
              <div className="mx-auth-links">
                <button type="button" className="mx-auth-link" disabled={locked} onClick={() => go("signin")}>
                  <ArrowLeft size={15} />
                  Back to sign in
                </button>
                {codeStep && (
                  <button type="button" className="mx-auth-link" disabled={locked} onClick={() => void resend()}>
                    Send a new code
                  </button>
                )}
              </div>
            )}
          </form>
        </div>
        <div className="mx-auth-intro mx-rise" style={{ "--i": 2 } as CSSProperties}>
          <span className="mx-auth-eyebrow">MAX by Neuron</span>
          <h1>Your AI agent that keeps working.</h1>
          <p className="mx-auth-lead">Hand MAX the research, the plan or the follow-up. It works on it while you get on with your day.</p>
          <div className="mx-welcome-chips">
            <span>
              <Search size={14} />
              Deep research
            </span>
            <span>
              <CalendarCheck size={14} />
              Plans and goals
            </span>
            <span>
              <Sparkles size={14} />
              Works while you are away
            </span>
          </div>
          <small>One account for AURA and MAX. Your tasks stay private.</small>
        </div>
      </div>
    </div>
  );
}
