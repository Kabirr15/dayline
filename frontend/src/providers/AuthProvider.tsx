import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { session } from "../lib/api-client";
const AuthContext = createContext<{
  authenticated: boolean;
  expired: boolean;
  login: (token: string) => void;
  logout: () => void;
} | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const [token, setToken] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const clear = useCallback(
    (expiry = false) => {
      session.set(null);
      setToken(null);
      setExpired(expiry);
      client.clear();
    },
    [client],
  );
  useEffect(() => {
    session.listen(() => clear(true));
    return () => session.listen(() => {});
  }, [clear]);
  useEffect(() => {
    if (!token) return;
    try {
      const payload = JSON.parse(
        atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ) as { exp: number };
      const timer = window.setTimeout(
        () => clear(true),
        Math.max(0, payload.exp * 1000 - Date.now()),
      );
      return () => window.clearTimeout(timer);
    } catch {
      return;
    }
  }, [token, clear]);
  return (
    <AuthContext.Provider
      value={{
        authenticated: !!token,
        expired,
        login: (value) => {
          client.clear();
          session.set(value);
          setToken(value);
          setExpired(false);
        },
        logout: () => clear(),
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
