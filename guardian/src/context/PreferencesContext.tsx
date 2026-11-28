import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { Preferences } from '@/types';
import { useLocalStorage } from '@/hooks/useLocalStorage';

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'dark',
  density: 'comfortable',
  reduceMotion: false,
  notifications: {
    emailCritical: true,
    emailDigest: true,
    approvalRequests: true,
    weeklyReport: false,
    inAppAll: true,
    slackWebhook: '',
  },
  workspace: {
    name: 'Northwind Logistics',
    slug: 'northwind',
    defaultEnvironment: 'production',
    retentionDays: 30,
    region: 'eu-west',
  },
  security: {
    mfaEnabled: false,
    sessionTimeoutMins: 60,
    requireApprovalForAll: true,
  },
};

interface PrefsState {
  prefs: Preferences;
  update: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
  reset: () => void;
  resolvedTheme: 'dark' | 'light';
}

const PrefsContext = createContext<PrefsState | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [stored, setPrefs] = useLocalStorage<Preferences>('guardian.preferences', DEFAULT_PREFERENCES);
  // Merge with defaults so newly added keys don't come back undefined.
  const prefs: Preferences = useMemo(
    () => ({
      ...DEFAULT_PREFERENCES,
      ...stored,
      notifications: { ...DEFAULT_PREFERENCES.notifications, ...stored.notifications },
      workspace: { ...DEFAULT_PREFERENCES.workspace, ...stored.workspace },
      security: { ...DEFAULT_PREFERENCES.security, ...stored.security },
    }),
    [stored],
  );

  const systemDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const resolvedTheme = prefs.theme === 'system' ? (systemDark ? 'dark' : 'light') : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.dataset.density = prefs.density;
    root.dataset.reduceMotion = String(prefs.reduceMotion);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolvedTheme === 'dark' ? '#090d16' : '#f6f8fb');
  }, [resolvedTheme, prefs.density, prefs.reduceMotion]);

  const value = useMemo<PrefsState>(
    () => ({
      prefs,
      resolvedTheme,
      update: (key, v) => setPrefs((p) => ({ ...p, [key]: v })),
      reset: () => setPrefs(DEFAULT_PREFERENCES),
    }),
    [prefs, resolvedTheme, setPrefs],
  );
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
