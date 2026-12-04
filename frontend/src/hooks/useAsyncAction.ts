import { useCallback, useEffect, useRef, useState } from 'react';
import { isAbortError } from '../api';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

/**
 * Runs an async action with loading/error state. Starting a new run aborts the
 * previous request, and unmounting aborts whatever is still in flight.
 * `run` resolves to true when the action succeeded (and was not superseded), so callers can chain follow-ups.
 * `action` must be a stable reference (a module-level function).
 */
export function useAsyncAction<A extends unknown[], T>(
  action: (signal: AbortSignal, ...args: A) => Promise<T>,
) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: false, error: null });
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (...args: A): Promise<boolean> => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      setState(prev => ({ ...prev, loading: true, error: null }));
      try {
        const data = await action(controller.signal, ...args);
        if (controller.signal.aborted) return false;
        setState({ data, loading: false, error: null });
        return true;
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return false;
        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error : new Error(String(error)),
        });
        return false;
      }
    },
    [action],
  );

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...state, run };
}
