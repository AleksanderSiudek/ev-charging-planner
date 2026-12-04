import { useCallback, useEffect, useRef, useState } from 'react';
import { isAbortError, toUserMessage } from '../api';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * Runs an async action with loading/error state. Starting a new run aborts the
 * previous request, and unmounting aborts whatever is still in flight.
 * `action` must be a stable reference (a module-level function).
 */
export function useAsyncAction<A extends unknown[], T>(
  action: (signal: AbortSignal, ...args: A) => Promise<T>,
) {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: false, error: null });
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(
    async (...args: A) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;

      setState(prev => ({ ...prev, loading: true, error: null }));
      try {
        const data = await action(controller.signal, ...args);
        if (controller.signal.aborted) return;
        setState({ data, loading: false, error: null });
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) return;
        setState({ data: null, loading: false, error: toUserMessage(error) });
      }
    },
    [action],
  );

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { ...state, run };
}
