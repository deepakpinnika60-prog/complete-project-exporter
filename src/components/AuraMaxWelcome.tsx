import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { CalendarCheck, Eye, EyeOff, Loader2, Lock, Mail, Search, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { rememberReturnPath } from "@/lib/appHandoff";
import { inPhoneApp, startAppGoogleSignIn, startGoogleSignIn } from "@/lib/appSignIn";
import { AuraMaxBrand } from "@/components/AuraMaxBrand";

/** The moving sky behind the MAX entry screens. */
function WelcomeSky() {
  return (
    <div className="mx-welcome-sky" aria-hidden="true">
      <i />
      <i />
      <b />
      <b />
      <b />
      <b />
      <b />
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

/** MAX's first screen: sign in right here with the AURA account, so nobody is sent to AURA first. */
export function AuraMaxWelcome() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      // Google does not allow sign-in inside an app's own window: the phone app hands over to the phone's browser.
      if (inPhoneApp()) await startAppGoogleSignIn();
      else await startGoogleSignIn("/max");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in failed. Try again.");
    }
    setBusy(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!email.trim() || !password) return setError("Enter your email and password.");
    setBusy("email");
    const { error: failed } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (failed) setError(failed.message === "Invalid login credentials" ? "Wrong email or password." : failed.message);
    setBusy(null);
  };

  return (
    <div className="max-workspace mx-signin mx-welcome">
      <WelcomeSky />
      <div className="mx-welcome-body">
        <div className="mx-welcome-hero mx-rise">
          <AuraMaxBrand size={208} />
        </div>
        <h1 className="mx-rise" style={{ "--i": 1 } as React.CSSProperties}>
          Welcome to MAX
        </h1>
        <p className="mx-rise" style={{ "--i": 2 } as React.CSSProperties}>
          Your personal AI agent for research, plans and work that moves forward.
        </p>
        <form className="mx-welcome-card mx-rise" style={{ "--i": 3 } as React.CSSProperties} onSubmit={submit}>
          <button type="button" className="mx-google" disabled={busy !== null} onClick={() => void google()}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
              <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
            </svg>
            {busy === "google" ? "Opening Google…" : "Continue with Google"}
          </button>
          <div className="mx-welcome-or">or use your AURA account</div>
          <label className="mx-welcome-field">
            <Mail size={17} />
            <span className="sr-only">Email address</span>
            <input
              type="email"
              autoComplete="username"
              placeholder="Email address"
              value={email}
              disabled={busy !== null}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="mx-welcome-field">
            <Lock size={17} />
            <input
              type={show ? "text" : "password"}
              aria-label="Password"
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              disabled={busy !== null}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {error && (
            <p role="alert" className="mx-welcome-error">
              {error}
            </p>
          )}
          <button type="submit" className="mx-welcome-go" disabled={busy !== null}>
            {busy === "email" ? "Signing in…" : "Sign in to MAX"}
          </button>
          <div className="mx-welcome-links">
            <Link to="/" onClick={() => rememberReturnPath("/max")}>
              Create account
            </Link>
            <Link to="/" onClick={() => rememberReturnPath("/max")}>
              Forgot password?
            </Link>
          </div>
        </form>
        <div className="mx-welcome-chips mx-rise" style={{ "--i": 4 } as React.CSSProperties}>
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
        <small className="mx-rise" style={{ "--i": 5 } as React.CSSProperties}>
          One account for AURA and MAX. Your tasks stay private.
        </small>
      </div>
    </div>
  );
}
