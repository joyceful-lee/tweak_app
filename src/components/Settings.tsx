import { useState, type FormEvent } from "react";
import { api, baseUrl, errorMessage, signOut } from "../api";
import type { Account, Dish, Note, User } from "../types";
import { ErrorNotice, Notice } from "./UI";
import { saveFile } from "../exports";
export function Settings({
  user,
  account,
  refreshSession,
  refreshData,
}: {
  user: User;
  account: Account | null;
  refreshSession: () => Promise<void>;
  refreshData: () => Promise<void>;
}) {
  const [code, setCode] = useState(""),
    [oldPassword, setOldPassword] = useState(""),
    [password, setPassword] = useState(""),
    [email, setEmail] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function run(work: () => Promise<void>, success: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
      setNotice(success);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  function changePassword(e: FormEvent) {
    e.preventDefault();
    void run(async () => {
      await api("auth/change-password", "POST", {
        currentPassword: oldPassword,
        newPassword: password,
        revokeOtherSessions: true,
      });
      setPassword("");
      setOldPassword("");
    }, "Password changed. Other sessions have been signed out.");
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">MAKE YOURSELF AT HOME</span>
          <h1>Settings</h1>
          <p className="muted">Your account and your collection.</p>
        </div>
      </div>
      <ErrorNotice message={error} />
      {notice && <Notice>{notice}</Notice>}
      <div className="settings-grid">
        <section className="panel">
          <h2>Your account</h2>
          <p>{user.email}</p>
          <p className="muted">
            {user.emailVerified
              ? "✓ Email verified"
              : "Email verification needed"}
          </p>
          {(!user.emailVerified || account?.restoreAvailable) && (
            <>
              <h3>
                {account?.restoreAvailable
                  ? "Restore imported recipes"
                  : "Verify your email"}
              </h3>
              <p>
                {account?.restoreAvailable
                  ? "Confirm your previous email to bring your imported recipes into this account. Restoring signs out other devices."
                  : "Request a code, then enter it below."}
              </p>
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api("auth/email-otp/send-verification-otp", "POST", {
                      email: user.email,
                      type: account?.restoreAvailable
                        ? "sign-in"
                        : "email-verification",
                    });
                  }, "Code requested. Check your email, including spam.")
                }
              >
                Send code
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    async () => {
                      if (account?.restoreAvailable)
                        await api("account/claim", "POST", { otp: code });
                      else
                        await api("auth/email-otp/verify-email", "POST", {
                          email: user.email,
                          otp: code,
                        });
                      setCode("");
                      await refreshSession();
                      await refreshData();
                    },
                    account?.restoreAvailable
                      ? "Your imported recipes are restored."
                      : "Your email is verified.",
                  );
                }}
              >
                <label>
                  Email code
                  <input
                    value={code}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    onChange={(e) => setCode(e.target.value)}
                    required
                  />
                </label>
                <button className="primary" disabled={busy}>
                  {account?.restoreAvailable
                    ? "Restore recipes"
                    : "Verify email"}
                </button>
              </form>
            </>
          )}
          {account?.restored && (
            <Notice>Your imported recipes have been restored.</Notice>
          )}
          <button
            className="text-button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await signOut();
                await refreshSession();
              }, "Signed out.")
            }
          >
            Sign out
          </button>
        </section>
        <section className="panel">
          <h2>Change password</h2>
          <p className="muted">For accounts created with email and password.</p>
          <form onSubmit={changePassword}>
            <label>
              Current password
              <input
                type="password"
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                required
              />
            </label>
            <label>
              New password
              <input
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <button disabled={busy}>Update password</button>
          </form>
        </section>
        <section className="panel">
          <h2>Change email</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await api("auth/change-email", "POST", {
                  newEmail: email,
                  callbackURL: baseUrl + "/",
                });
                setEmail("");
              }, "Email change requested. Check your email for the next step.");
            }}
          >
            <label>
              New email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <button disabled={busy}>Update email</button>
          </form>
        </section>
        <section className="panel">
          <h2>Your data, to go</h2>
          <p>
            Download all recipes, versions, and notebook notes as JSON. Photo
            references are included; image files are stored separately.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              void run(async () => {
                const [dishes, notes] = await Promise.all([
                  api<Dish[]>("dishes/export"),
                  api<Note[]>("notes"),
                ]);
                await saveFile(
                  "tweak-export.json",
                  JSON.stringify(
                    { exported_at: new Date().toISOString(), dishes, notes },
                    null,
                    2,
                  ),
                  "application/json",
                );
              }, "Export prepared.")
            }
          >
            Export all data
          </button>
        </section>
      </div>
    </>
  );
}
