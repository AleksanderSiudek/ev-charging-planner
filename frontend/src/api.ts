import type { ChargingWindowDto, DayMixDto } from './types';

// W dev: '' + '/api/...' = '/api/...' → proxy do localhost:8080
// Na Render: VITE_API_URL = 'https://energy-mix-backend.onrender.com'
const BASE = import.meta.env.VITE_API_URL ?? '';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${path}`);
  return res.json() as Promise<T>;
}

export const fetchEnergyMix = () =>
  get<DayMixDto[]>('/api/energy-mix');

export const fetchChargingWindow = (hours: number) =>
  get<ChargingWindowDto>(`/api/charging-window?hours=${hours}`);
