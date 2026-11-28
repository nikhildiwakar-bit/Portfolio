import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@/types';
import { authService, DEMO_USER } from '@/services/auth';

/**
 * Holds "who is signed in" for the UI. All real work is in `services/auth.ts`,
 * which is SIMULATED in Phase 1 (see that file).
 */
export { DEMO_USER };

interface AuthState {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<User>) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authService.getSession());

  const login = useCallback(async (email: string, password: string) => setUser(await authService.login(email, password)), []);
  const signup = useCallback(async (name: string, email: string, password: string) => setUser(await authService.signup(name, email, password)), []);
  const logout = useCallback(() => {
    void authService.logout();
    setUser(null);
  }, []);
  const updateUser = useCallback(async (patch: Partial<User>) => setUser(await authService.updateProfile(patch)), []);
  const requestPasswordReset = useCallback((email: string) => authService.requestPasswordReset(email), []);

  const value = useMemo(() => ({ user, login, signup, logout, updateUser, requestPasswordReset }), [user, login, signup, logout, updateUser, requestPasswordReset]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
