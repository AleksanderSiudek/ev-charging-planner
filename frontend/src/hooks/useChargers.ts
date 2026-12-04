import { useCallback, useEffect } from 'react';
import { fetchChargers } from '../api';
import { useAsyncAction } from './useAsyncAction';

export function useChargers() {
  const { data, loading, error, run } = useAsyncAction(fetchChargers);

  useEffect(() => {
    void run();
  }, [run]);

  const retry = useCallback(() => {
    void run();
  }, [run]);

  return { chargers: data, loading: loading || (data === null && error === null), error, retry };
}
