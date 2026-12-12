import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, session } from "../lib/api-client";
import { authApi, type User } from "../features/auth/api";

const AuthContext = createContext<{
  authenticated: boolean;
  checking: boolean;
  startupError: Error | null;
  retryStartup: () => void;
  expired: boolean;
  login: (user: User) => void;
  logout: () => void;
  loggingOut: boolean;
  logoutError: Error | null;
} | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [startupError, setStartupError] = useState<Error | null>(null);
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [expired, setExpired] = useState(false);

  const clear = useCallback(
    (expiry = false) => {
      session.set(false);
      setAuthenticated(false);
      setExpired(expiry);
      client.clear();
    },
    [client],
  );
  const login = useCallback((user: User) => {
    client.clear();
    client.setQueryData(["me"], user);
    session.set(true);
    setAuthenticated(true);
    setExpired(false);
    setStartupError(null);
    setChecking(false);
  }, [client]);

  useEffect(() => {
    session.listen(() => clear(true));
    return () => session.listen(() => {});
  }, [clear]);

  useEffect(() => {
    const controller = new AbortController();
    authApi.me(controller.signal).then(
      (user) => {
        if (!controller.signal.aborted) login(user);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setStartupError(error instanceof Error ? error : new Error("Couldn’t check your session."));
        }
        setChecking(false);
      },
    );
    return () => controller.abort();
  }, [checkAttempt, login]);

  const logout = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => clear(),
  });

  return (
    <AuthContext.Provider
      value={{
        authenticated,
        checking,
        startupError,
        retryStartup: () => {
          setStartupError(null);
          setChecking(true);
          setCheckAttempt((attempt) => attempt + 1);
        },
        expired,
        login,
        logout: () => logout.mutate(),
        loggingOut: logout.isPending,
        logoutError: logout.error,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is required");
  return value;
}
