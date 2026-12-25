import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, api, tokenStore } from '../api/client';
import type { AuthConfig, User } from '../api/types';

interface AuthValue {
  user: User | null;
  config: AuthConfig | null;
  loading: boolean;
  /** Set when the server could not be reached at all, so the app can offer a retry. */
  error: string | null;
  retry: () => void;
  signInWithGoogle: (credential: string) => Promise<void>;
  signInAsDev: (name: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    (async () => {
      let cfg: AuthConfig | null = null;
      let me: User | null = null;
      let failure: string | null = null;
      try {
        cfg = await api.authConfig();
        if (tokenStore.get()) me = await api.me();
      } catch (e) {
        // A refused token only means "not signed in". Anything else (server asleep, too many
        // requests) must not look like being signed out, so it gets a retry instead.
        const signedOut = e instanceof ApiError && (e.status === 401 || e.status === 404);
        if (signedOut) tokenStore.clear();
        else failure = e instanceof ApiError ? e.message : 'Could not reach the server.';
      }

      if (cancelled) return;
      setConfig(cfg);
      setUser(me);
      setError(failure);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  const signInWithGoogle = useCallback(async (credential: string) => {
    const response = await api.googleLogin(credential);
    tokenStore.set(response.token);
    setUser(response.user);
  }, []);

  const signInAsDev = useCallback(async (name: string) => {
    const response = await api.devLogin(name);
    tokenStore.set(response.token);
    setUser(response.user);
  }, []);

  const signOut = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, config, loading, error, retry, signInWithGoogle, signInAsDev, signOut }),
    [user, config, loading, error, retry, signInWithGoogle, signInAsDev, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}
