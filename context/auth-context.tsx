"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { API_BASE, BACKEND } from "@/lib/data";
import { ApiError, UNAUTHORIZED_EVENT, apiRequest } from "@/lib/data/http-repository";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

type AuthStatus = "checking" | "signed_out" | "signed_in" | "local" | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  error: string | null;
  retry: () => void;
  signUp: (input: { name: string; email: string; password: string }) => Promise<void>;
  signIn: (input: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
  updateName: (name: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  /** Permanently delete the account and all its shops. Needs the password. */
  deleteAccount: (password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Set once someone signs in or up in this browser, so we show "Sign in" first next time. */
export const HAS_ACCOUNT_KEY = "shelfwatch:hasAccount";

const api = <T,>(method: string, path: string, body?: unknown) => apiRequest<T>(API_BASE, method, path, body);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(BACKEND === "local" ? "local" : "checking");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onUser = useCallback((r: { user: AuthUser }) => {
    localStorage.setItem(HAS_ACCOUNT_KEY, "1");
    setUser(r.user);
    setStatus("signed_in");
  }, []);

  const onError = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.status === 401) {
      setUser(null);
      setStatus("signed_out");
    } else {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setStatus("error");
    }
  }, []);

  const check = useCallback(
    () => api<{ user: AuthUser }>("GET", "/api/auth/me").then(onUser, onError),
    [onUser, onError]
  );

  useEffect(() => {
    if (BACKEND === "local") return;
    // State is only set once the request resolves.
    api<{ user: AuthUser }>("GET", "/api/auth/me").then(onUser, onError);
    const onUnauthorized = () => {
      setUser(null);
      setStatus("signed_out");
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [onUser, onError]);

  const value: AuthContextValue = {
    status,
    user,
    error,
    retry: () => {
      setStatus("checking");
      void check();
    },
    signUp: async (input) => {
      onUser(await api<{ user: AuthUser }>("POST", "/api/auth/signup", input));
    },
    signIn: async (input) => {
      onUser(await api<{ user: AuthUser }>("POST", "/api/auth/login", input));
    },
    signOut: async () => {
      try {
        await api("POST", "/api/auth/logout");
      } finally {
        localStorage.removeItem("shelfwatch:activeStore");
        setUser(null);
        setStatus("signed_out");
      }
    },
    updateName: async (name) => {
      const { user } = await api<{ user: AuthUser }>("PUT", "/api/auth/me", { name });
      setUser(user);
    },
    changePassword: async (currentPassword, newPassword) => {
      await api("POST", "/api/auth/password", { currentPassword, newPassword });
    },
    deleteAccount: async (password) => {
      await api("POST", "/api/auth/delete", { password });
      localStorage.removeItem("shelfwatch:activeStore");
      localStorage.removeItem(HAS_ACCOUNT_KEY);
      setUser(null);
      setStatus("signed_out");
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
