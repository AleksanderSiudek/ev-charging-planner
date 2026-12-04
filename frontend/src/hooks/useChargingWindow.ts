import { fetchChargingWindow } from '../api';
import { useAsyncAction } from './useAsyncAction';

const searchWindow = (signal: AbortSignal, hours: number) => fetchChargingWindow(hours, signal);

export function useChargingWindow() {
  const { data, loading, error, run } = useAsyncAction(searchWindow);
  return { result: data, loading, error, search: run };
}
