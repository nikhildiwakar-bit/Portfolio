import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@/types';
import { readStorage, writeStorage } from '@/hooks/useLocalStorage';
import { sleep } from '@/lib/utils';

/**
 * SIMULATED AUTHENTICATION (Phase 1).
 * No credentials leave the browser and nothing is verified against a server.
 * Any well-formed email + password (8+ chars) signs in; the session is a
 * plain object in localStorage. Replace with a real identity provider
 * (OIDC/SAML via the Phase 2 API) before handling real data.
 */

const KEY = 'guardian.session';

export const DEMO_USER: User = {
  id: 'usr_demo',
  name: 'Alex Morgan',
  email: 'alex@northwind.example',
  role: 'Owner',
  title: 'Head of Automation',
  timezone: 'UTC',
};

interface AuthState {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
  requestPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

function nameFromEmail(email: string) {
  const local = email.split('@')[0] ?? 'User';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase() + p.slice(1))
    .join(' ');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => readStorage<User | null>(KEY, null));

  const persist = useCallback((u: User | null) => {
    setUser(u);
    if (u) writeStorage(KEY, u);
    else {
      try {
        localStorage.removeItem(KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      await sleep(600);
      if (password.length < 8) throw new Error('Incorrect email or password.');
      const u = email.toLowerCase() === DEMO_USER.email ? DEMO_USER : { ...DEMO_USER, id: 'usr_local', email, name: nameFromEmail(email) };
      persist(u);
    },
    [persist],
  );

  const signup = useCallback(
    async (name: string, email: string, _password: string) => {
      await sleep(700);
      persist({ ...DEMO_USER, id: 'usr_local', name, email, title: undefined });
    },
    [persist],
  );

  const logout = useCallback(() => persist(null), [persist]);

  const updateUser = useCallback(
    (patch: Partial<User>) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next = { ...prev, ...patch };
        writeStorage(KEY, next);
        return next;
      });
    },
    [],
  );

  const requestPasswordReset = useCallback(async () => {
    await sleep(700);
  }, []);

  const value = useMemo(() => ({ user, login, signup, logout, updateUser, requestPasswordReset }), [user, login, signup, logout, updateUser, requestPasswordReset]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
