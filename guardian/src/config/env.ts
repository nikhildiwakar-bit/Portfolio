/**
 * Single place that reads environment variables.
 * Components import `env`, never `import.meta.env` directly, so the app
 * fails early and clearly when configuration is wrong.
 *
 * SECURITY: Vite copies every VITE_* variable into the public JavaScript
 * bundle. Only put non-secret values here.
 */
const raw = import.meta.env;

export const env = {
  /** Phase 1 default: serve demo data from src/data. */
  useMockApi: raw.VITE_USE_MOCK_API !== 'false',
  apiBaseUrl: (raw.VITE_API_BASE_URL ?? '').replace(/\/+$/, ''),
  router: raw.VITE_ROUTER === 'memory' ? ('memory' as const) : ('hash' as const),
};

if (!env.useMockApi && !env.apiBaseUrl) {
  // eslint-disable-next-line no-console
  console.error('GUARDIAN config error: VITE_USE_MOCK_API=false requires VITE_API_BASE_URL.');
}
