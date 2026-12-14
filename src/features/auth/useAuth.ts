import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { LauncherSession } from "../../types";

const SESSION_HINT_KEY = "kenuki_has_session";

function readSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSessionHint(hasSession: boolean): void {
  try {
    if (hasSession) localStorage.setItem(SESSION_HINT_KEY, "1");
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // Ignore storage quota errors
  }
}

interface UseAuthResult {
  session: LauncherSession | null;
  authReady: boolean;
  hasSessionHint: boolean;
  authBusy: boolean;
  authError: string | null;
  login: () => Promise<void>;
  cancelLogin: () => void;
  logout: () => Promise<void>;
}

export function useAuth(): UseAuthResult {
  const [session, setSession] = useState<LauncherSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasSessionHint] = useState<boolean>(() => readSessionHint());
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const loginCancelledRef = useRef(false);

  useEffect(() => {
    let profileTimer: number | null = null;
    invoke<LauncherSession | null>("get_saved_session")
      .then((saved) => {
        setSession(saved);
        writeSessionHint(Boolean(saved));
        setAuthReady(true);
        if (saved) {
          // Defer remote profile/skin sync so startup render & server status don't contend
          profileTimer = window.setTimeout(() => {
            invoke<LauncherSession | null>("refresh_session_profile")
              .then((fresh) => {
                if (fresh) setSession(fresh);
              })
              .catch(() => {});
          }, 1000);
        }
      })
      .catch(() => {
        setAuthReady(true);
      });

    let lastProfileRefresh = Date.now();
    const onWindowFocus = () => {
      const now = Date.now();
      if (now - lastProfileRefresh < 15_000) return;
      lastProfileRefresh = now;
      invoke<LauncherSession | null>("refresh_session_profile")
        .then((fresh) => {
          if (fresh) setSession(fresh);
        })
        .catch(() => {});
    };
    window.addEventListener("focus", onWindowFocus);
    return () => {
      if (profileTimer !== null) window.clearTimeout(profileTimer);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, []);

  const login = useCallback(async () => {
    loginCancelledRef.current = false;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const nextSession = await invoke<LauncherSession>("login_with_sso");
      if (loginCancelledRef.current) return;
      writeSessionHint(true);
      setSession(nextSession);
    } catch (err) {
      if (!loginCancelledRef.current) {
        setAuthError(String(err));
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const cancelLogin = useCallback(() => {
    loginCancelledRef.current = true;
    setAuthBusy(false);
  }, []);

  const logout = useCallback(async () => {
    await invoke("logout_session");
    writeSessionHint(false);
    setSession(null);
    setAuthError(null);
  }, []);

  return {
    session,
    authReady,
    hasSessionHint,
    authBusy,
    authError,
    login,
    cancelLogin,
    logout,
  };
}
