import type { ApiErrorBody, ChargingWindowDto, DayMixDto } from './types';

// In dev: '' + '/api/...' = '/api/...' → proxied to localhost:8080 (see vite.config.ts)
// In production: VITE_API_URL = 'https://<backend-host>'
const BASE = import.meta.env.VITE_API_URL ?? '';

const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again.";
const SERVER_MESSAGE = 'The server is temporarily unavailable. Please try again in a moment.';
const FALLBACK_MESSAGE = 'Something went wrong. Please try again.';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function toUserMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    body = await res.json();
  } catch {
    // Not JSON (e.g. an HTML error page from a proxy or a sleeping host) - fall back to a generic message.
  }
  const fallback = res.status >= 500 ? SERVER_MESSAGE : FALLBACK_MESSAGE;
  return new ApiError(body.message ?? fallback, res.status, body.code);
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, { signal });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(NETWORK_MESSAGE, 0);
  }
  if (!res.ok) throw await toApiError(res);
  return (await res.json()) as T;
}

export const fetchEnergyMix = (signal?: AbortSignal) =>
  get<DayMixDto[]>('/api/energy-mix', signal);

export const fetchChargingWindow = (hours: number, signal?: AbortSignal) =>
  get<ChargingWindowDto>(`/api/charging-window?hours=${hours}`, signal);
