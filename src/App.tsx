import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  currentUser,
  errorMessage,
  initialize,
  sessionListener,
} from "./api";
import type { Account, Dish, Note, User } from "./types";
import { Auth } from "./components/Auth";
import { Recipes } from "./components/Recipes";
import { Notebook } from "./components/Notebook";
import { Settings } from "./components/Settings";
import { ErrorNotice } from "./components/UI";
import { MaterialIcon } from "./components/MaterialIcon";
export default function App() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [tab, setTab] = useState<"recipes" | "notebook" | "settings">("recipes"),
    [dishes, setDishes] = useState<Dish[]>([]),
    [notes, setNotes] = useState<Note[]>([]),
    [account, setAccount] = useState<Account | null>(null),
    [dataLoading, setDataLoading] = useState(false);
  const alive = useRef(true),
    userId = useRef<string | null>(null),
    sessionRefreshing = useRef(false);
  const refreshData = useCallback(async () => {
    setDataLoading(true);
    try {
      const id = userId.current;
      const [nextDishes, nextNotes, nextAccount] = await Promise.all([
        api<Dish[]>("dishes"),
        api<Note[]>("notes"),
        api<Account>("account"),
      ]);
      if (alive.current && id === userId.current) {
        setDishes(nextDishes);
        setNotes(nextNotes);
        setAccount(nextAccount);
        setError("");
      }
    } catch (error) {
      if (alive.current) setError(errorMessage(error));
      throw error;
    } finally {
      if (alive.current) setDataLoading(false);
    }
  }, []);
  const refreshSession = useCallback(async () => {
    if (sessionRefreshing.current) return;
    sessionRefreshing.current = true;
    try {
      const next = await currentUser();
      if (!alive.current) return;
      if (next?.id !== userId.current) {
        setDishes([]);
        setNotes([]);
        setAccount(null);
      }
      userId.current = next?.id || null;
      setUser(next);
      setError("");
      if (next) await refreshData();
    } catch (e) {
      if (alive.current) setError(errorMessage(e));
    } finally {
      sessionRefreshing.current = false;
      if (alive.current) setLoading(false);
    }
  }, [refreshData]);
  useEffect(() => {
    alive.current = true;
    let dispose: (() => void) | undefined;
    const stop = sessionListener(() => void refreshSession());
    void initialize((message) => setError(message))
      .then((cleanup) => {
        if (!alive.current) {
          cleanup();
          return;
        }
        dispose = cleanup;
        return refreshSession();
      })
      .catch((e) => {
        setError(errorMessage(e));
        setLoading(false);
      });
    const focus = () => {
      void refreshSession();
    };
    window.addEventListener("focus", focus);
    return () => {
      alive.current = false;
      dispose?.();
      stop();
      window.removeEventListener("focus", focus);
    };
  }, [refreshSession]);
  if (loading)
    return (
      <main className="loading">
        <span className="wordmark">Tweak</span>
        <p role="status">Loading your recipes…</p>
      </main>
    );
  if (!user)
    return (
      <>
        {error && (
          <div className="global-error">
            <ErrorNotice message={error} />
            <button onClick={() => void refreshSession()}>
              Retry connection
            </button>
          </div>
        )}
        <Auth onSignedIn={refreshSession} />
      </>
    );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="wordmark"
          href="#recipes"
          onClick={(e) => {
            e.preventDefault();
            setTab("recipes");
          }}
        >
          Tweak
        </a>
        <nav aria-label="Main navigation">
          {(["recipes", "notebook"] as const).map((item) => (
            <button
              className={tab === item ? "active" : ""}
              key={item}
              onClick={() => setTab(item)}
              aria-current={tab === item ? "page" : undefined}
            >
              <span aria-hidden="true">
                {item === "recipes" ? <MaterialIcon name="menu_book" /> : "▤"}
              </span>
              {item === "recipes" ? "Recipes" : "Notebook"}
            </button>
          ))}
        </nav>
        <button
          className={`account-control ${tab === "settings" ? "active" : ""}`}
          onClick={() => setTab("settings")}
          aria-label="Open account settings"
          aria-pressed={tab === "settings"}
          title={user.email}
        >
          <span className="user-avatar">{user.email?.[0]?.toUpperCase()}</span>
          <span className="account-details">
            <strong>Account</strong>
            <small>{user.email}</small>
          </span>
          <span className="account-mobile-label">Account</span>
        </button>
      </aside>
      <main className="workspace">
        <div className="workspace-top">
          <button
            className="text-button"
            disabled={dataLoading}
            onClick={() =>
              void refreshData().catch((e) => setError(errorMessage(e)))
            }
          >
            {dataLoading ? "Refreshing…" : "↻ Refresh"}
          </button>
        </div>
        <ErrorNotice message={error} />
        {account?.restoreAvailable && tab !== "settings" && (
          <div className="restore-banner">
            <p>Your imported recipes are ready to restore.</p>
            <button onClick={() => setTab("settings")}>
              Restore recipes →
            </button>
          </div>
        )}
        {tab === "recipes" ? (
          <Recipes dishes={dishes} refresh={refreshData} />
        ) : tab === "notebook" ? (
          <Notebook notes={notes} refresh={refreshData} />
        ) : (
          <Settings
            user={user}
            account={account}
            refreshSession={refreshSession}
            refreshData={refreshData}
          />
        )}
      </main>
    </div>
  );
}
