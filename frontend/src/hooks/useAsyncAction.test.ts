import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import { useAsyncAction } from './useAsyncAction';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAsyncAction', () => {
  it('starts idle, then exposes loading and the resolved data', async () => {
    const pending = deferred<string>();
    const action = () => pending.promise;
    const { result } = renderHook(() => useAsyncAction(action));

    expect(result.current).toMatchObject({ data: null, loading: false, error: null });

    act(() => {
      void result.current.run();
    });
    expect(result.current.loading).toBe(true);

    await act(async () => pending.resolve('done'));
    expect(result.current).toMatchObject({ data: 'done', loading: false, error: null });
  });

  it('resolves run() to true on success and false on failure, so callers can chain follow-ups', async () => {
    let fail = false;
    const action = () => (fail ? Promise.reject(new ApiError('', 502)) : Promise.resolve('ok'));
    const { result } = renderHook(() => useAsyncAction(action));

    let first: boolean | undefined;
    await act(async () => {
      first = await result.current.run();
    });
    expect(first).toBe(true);

    fail = true;
    let second: boolean | undefined;
    await act(async () => {
      second = await result.current.run();
    });
    expect(second).toBe(false);
  });

  it('exposes the error when the action fails, and drops stale data', async () => {
    let fail = false;
    const failure = new ApiError('Server is down', 502);
    const action = () => (fail ? Promise.reject(failure) : Promise.resolve('ok'));
    const { result } = renderHook(() => useAsyncAction(action));

    await act(async () => result.current.run());
    expect(result.current.data).toBe('ok');

    fail = true;
    await act(async () => result.current.run());
    expect(result.current).toMatchObject({ data: null, loading: false, error: failure });
  });

  it('wraps a thrown non-Error value in an Error', async () => {
    const action = () => Promise.reject('plain string');
    const { result } = renderHook(() => useAsyncAction(action));

    await act(async () => result.current.run());

    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.error?.message).toBe('plain string');
  });

  it('aborts the previous request when a new one starts and ignores its late result', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const signals: AbortSignal[] = [];
    const responses = [first, second];
    const action = (signal: AbortSignal) => {
      signals.push(signal);
      return responses[signals.length - 1].promise;
    };
    const { result } = renderHook(() => useAsyncAction(action));

    act(() => {
      void result.current.run();
    });
    act(() => {
      void result.current.run();
    });
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    await act(async () => second.resolve('fresh'));
    await act(async () => first.resolve('stale'));

    expect(result.current.data).toBe('fresh');
  });

  it('does not report an aborted request as an error', async () => {
    const action = () => Promise.reject(new DOMException('Aborted', 'AbortError'));
    const { result } = renderHook(() => useAsyncAction(action));

    await act(async () => result.current.run());

    await waitFor(() => expect(result.current.error).toBeNull());
  });

  it('aborts the in-flight request on unmount', () => {
    let signal!: AbortSignal;
    const action = (s: AbortSignal) => {
      signal = s;
      return new Promise<string>(() => {});
    };
    const { result, unmount } = renderHook(() => useAsyncAction(action));

    act(() => {
      void result.current.run();
    });
    expect(signal.aborted).toBe(false);

    unmount();

    expect(signal.aborted).toBe(true);
  });
});
