import { useState, type FormEvent } from "react";
import { api, errorMessage, googleSignIn } from "../api";
import { ErrorNotice, Notice } from "./UI";
type Mode = "login" | "signup" | "reset" | "verify";
export function Auth({ onSignedIn }: { onSignedIn: () => Promise<void> }) {
  const [mode, setMode] = useState<Mode>("login"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  function change(next: Mode) {
    setMode(next);
    setError("");
    setNotice("");
    setCode("");
    setPassword("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (mode === "login" || mode === "signup") {
        await api(
          `auth/sign-${mode === "signup" ? "up" : "in"}/email`,
          "POST",
          {
            email: email.trim(),
            password,
            ...(mode === "signup" ? { name: email.split("@")[0] } : {}),
          },
        );
        await onSignedIn();
        setNotice(
          "Your account has been created. If you need to verify your email, choose “Verify email with a code.”",
        );
      } else if (mode === "reset") {
        await api("auth/email-otp/reset-password", "POST", {
          email: email.trim(),
          otp: code.trim(),
          password,
        });
        change("login");
        setNotice("You can now sign in with your new password.");
      } else {
        await api("auth/email-otp/verify-email", "POST", {
          email: email.trim(),
          otp: code.trim(),
        });
        await onSignedIn();
        setNotice("Your email is verified, and you can now sign in.");
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function sendCode() {
    setBusy(true);
    setError("");
    try {
      await api("auth/email-otp/send-verification-otp", "POST", {
        email: email.trim(),
        type: mode === "reset" ? "forget-password" : "email-verification",
      });
      setNotice(
        "If a new Tweak account exists for that email, you will receive a code in your inbox or spam folder. If you used the old app, create a new account first.",
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-brand">
        <span className="wordmark">Tweak</span>
      </div>
      <section className="auth-card">
        <h1>
          {mode === "signup"
            ? "Create an account"
            : mode === "reset"
              ? "Reset your password"
              : mode === "verify"
                ? "Verify your email"
                : "Sign in"}
        </h1>
        <p className="muted">
          {mode === "login" || mode === "signup"
            ? "If you used Tweak before the update, create an account with the same email address and restore your recipes from your account settings."
            : "If you used Tweak before the update, create a new account before requesting an email code because your previous login was not transferred."}
        </p>
        <form onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          {(mode === "verify" || mode === "reset") && (
            <>
              <button
                type="button"
                disabled={busy || !email}
                onClick={() => void sendCode()}
              >
                Send email code
              </button>
              <label>
                Verification code
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                />
              </label>
            </>
          )}
          {mode !== "verify" && (
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <input
                type="password"
                minLength={8}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
          )}
          <ErrorNotice message={error} />
          {notice && <Notice>{notice}</Notice>}
          <button className="primary full" disabled={busy}>
            {busy
              ? "Working…"
              : mode === "signup"
                ? "Create account"
                : mode === "reset"
                  ? "Reset password"
                  : mode === "verify"
                    ? "Verify email"
                    : "Sign in"}
          </button>
        </form>
        {mode === "login" && (
          <>
            <button
              className="google full"
              disabled={busy}
              onClick={() => {
                setError("");
                void googleSignIn().catch((e) => setError(errorMessage(e)));
              }}
            >
              <span>G</span> Continue with Google
            </button>
            <button className="text-button" onClick={() => change("reset")}>
              Forgot password?
            </button>
          </>
        )}
        <div className="auth-links">
          <button
            className="text-button"
            onClick={() => change(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Need an account? Sign up" : "Back to sign in"}
          </button>
          {mode === "login" && (
            <button className="text-button" onClick={() => change("verify")}>
              Verify email with a code
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
