import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Minimal async data hook. Re-runs when `deps` change and ignores
 * out-of-order responses. In Phase 2 this can be swapped for TanStack Query
 * without changing call sites much.
 */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const reqId = useRef(0);

  const run = useCallback(() => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    fn()
      .then((d) => {
        if (id === reqId.current) setData(d);
      })
      .catch((e: unknown) => {
        if (id === reqId.current) setError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (id === reqId.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { data, loading, error, refetch: run };
}
