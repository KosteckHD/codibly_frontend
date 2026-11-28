import { useCallback, useEffect, useState } from 'react';

type Result<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: unknown };
type Loader<T> = (signal: AbortSignal) => Promise<T>;

export function useResource<T>(load: Loader<T>, revision = 0) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ load: Loader<T>; attempt: number; revision: number; result: Result<T> }>();
  const reload = useCallback(() => setAttempt((current) => current + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    async function fetchResource() {
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) setSettled({ load, attempt, revision, result: { status: 'ready', data } });
      } catch (error) {
        if (!controller.signal.aborted) setSettled({ load, attempt, revision, result: { status: 'error', error } });
      }
    }
    void fetchResource();
    return () => controller.abort();
  }, [load, attempt, revision]);

  const result: Result<T> = settled?.load === load && settled.attempt === attempt && settled.revision === revision
    ? settled.result
    : { status: 'loading' };
  return { result, reload };
}
