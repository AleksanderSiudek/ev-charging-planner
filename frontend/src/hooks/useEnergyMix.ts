import { useCallback, useEffect } from 'react';
import { fetchEnergyMix } from '../api';
import { useAsyncAction } from './useAsyncAction';

export function useEnergyMix() {
  const { data, loading, error, run } = useAsyncAction(fetchEnergyMix);

  useEffect(() => {
    void run();
  }, [run]);

  const retry = useCallback(() => {
    void run();
  }, [run]);

  // Before the first request starts there is neither data nor error: that still counts as loading.
  return { days: data, loading: loading || (data === null && error === null), error, retry };
}
