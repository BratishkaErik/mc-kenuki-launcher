import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { LauncherSession } from "../../types";

interface UseAuthResult {
  session: LauncherSession | null;
  authBusy: boolean;
  authError: string | null;
  login: () => Promise<void>;
  cancelLogin: () => void;
  logout: () => Promise<void>;
}

export function useAuth(): UseAuthResult {
  const [session, setSession] = useState<LauncherSession | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const loginCancelledRef = useRef(false);

  useEffect(() => {
    invoke<LauncherSession | null>("get_saved_session")
      .then((saved) => {
        setSession(saved);
        if (saved) {
          invoke<LauncherSession | null>("refresh_session_profile")
            .then((fresh) => {
              if (fresh) setSession(fresh);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});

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
    return () => window.removeEventListener("focus", onWindowFocus);
  }, []);

  const login = useCallback(async () => {
    loginCancelledRef.current = false;
    setAuthBusy(true);
    setAuthError(null);
    try {
      const nextSession = await invoke<LauncherSession>("login_with_sso");
      if (loginCancelledRef.current) return;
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
    setSession(null);
    setAuthError(null);
  }, []);

  return { session, authBusy, authError, login, cancelLogin, logout };
}
