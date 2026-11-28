/**
 * HTTP client for the Phase 2 API. NOT used yet: in Phase 1 `api.ts` serves
 * demo data. It exists so the integration seam (errors, timeouts, cookies)
 * is decided before the backend is written.
 *
 * Decisions (see docs/PHASE2_PLAN.md):
 * - Auth uses an httpOnly session cookie, so JavaScript never touches the
 *   token (`credentials: 'include'`). This limits damage from XSS.
 * - Every failure becomes an `ApiError`, so screens handle one error shape.
 * - Requests time out instead of hanging forever.
 */
import { env } from '@/config/env';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string = 'unknown_error',
    /** Field-level validation messages from the server, e.g. { email: 'Already in use' } */
    public readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isUnauthenticated() {
    return this.status === 401;
  }
  get isForbidden() {
    return this.status === 403;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export async function request<T>(path: string, { method = 'GET', body, signal, timeoutMs = 15_000 }: RequestOptions = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  signal?.addEventListener('abort', () => ctrl.abort());
  try {
    const res = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const e = (data as { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null)?.error;
      throw new ApiError(e?.message ?? `Request failed (${res.status})`, res.status, e?.code, e?.fields);
    }
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === 'AbortError') throw new ApiError('The server took too long to respond.', 0, 'timeout');
    throw new ApiError('Could not reach the server. Check your connection.', 0, 'network_error');
  } finally {
    clearTimeout(timer);
  }
}
