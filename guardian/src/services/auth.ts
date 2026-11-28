/**
 * Authentication service. The UI only talks to this interface.
 *
 * Phase 1: `simulatedAuth` (no server, no real security; labelled in the UI).
 * Phase 2: replace with an implementation that calls the API / identity
 * provider and relies on an httpOnly session cookie. Nothing else in the
 * frontend needs to change.
 */
import type { User } from '@/types';
import { readStorage, writeStorage } from '@/hooks/useLocalStorage';
import { sleep } from '@/lib/utils';

export interface AuthService {
  getSession(): User | null;
  login(email: string, password: string): Promise<User>;
  signup(name: string, email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  updateProfile(patch: Partial<User>): Promise<User>;
  requestPasswordReset(email: string): Promise<void>;
}

const KEY = 'guardian.session';

export const DEMO_USER: User = {
  id: 'usr_demo',
  name: 'Alex Morgan',
  email: 'alex@northwind.example',
  role: 'Owner',
  title: 'Head of Automation',
  timezone: 'UTC',
};

function nameFromEmail(email: string) {
  return (email.split('@')[0] ?? 'User')
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0]!.toUpperCase() + p.slice(1))
    .join(' ');
}

function save(u: User) {
  writeStorage(KEY, u);
  return u;
}

/** SIMULATED: any well-formed email + 8+ character password signs in. Never use with real data. */
export const simulatedAuth: AuthService = {
  getSession: () => readStorage<User | null>(KEY, null),
  async login(email, password) {
    await sleep(600);
    if (password.length < 8) throw new Error('Incorrect email or password.');
    return save(email.toLowerCase() === DEMO_USER.email ? DEMO_USER : { ...DEMO_USER, id: 'usr_local', email, name: nameFromEmail(email) });
  },
  async signup(name, email) {
    await sleep(700);
    return save({ ...DEMO_USER, id: 'usr_local', name, email, title: undefined });
  },
  async logout() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* storage unavailable */
    }
  },
  async updateProfile(patch) {
    const current = readStorage<User | null>(KEY, null);
    if (!current) throw new Error('Not signed in.');
    return save({ ...current, ...patch });
  },
  async requestPasswordReset() {
    await sleep(700);
  },
};

export const authService: AuthService = simulatedAuth;
