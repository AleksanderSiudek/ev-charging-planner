import type {
  ApiErrorBody,
  Charger,
  ChargingWindowDto,
  CreateReservationRequest,
  DayMixDto,
  Reservation,
} from './types';

// In dev: '' + '/api/...' = '/api/...' → proxied to localhost:8080 (see vite.config.ts)
// In production: VITE_API_URL = 'https://<backend-host>'
const BASE = import.meta.env.VITE_API_URL ?? '';

/**
 * A failed API call. `status` 0 means the server could not be reached at all.
 * `message` is the backend's (English) text, or empty when the response was not our JSON error body;
 * the UI shows a translated text chosen from `status` and `code` (see describeError).
 */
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

async function toApiError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    body = await res.json();
  } catch {
    // Not JSON (e.g. an HTML error page from a proxy or a sleeping host).
  }
  return new ApiError(body.message ?? '', res.status, body.code);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'; // GET when left out
  body?: unknown;
}

async function request<T>(path: string, signal?: AbortSignal, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      signal,
      ...(body !== undefined && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError('', 0);
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const fetchEnergyMix = (signal?: AbortSignal) => request<DayMixDto[]>('/api/energy-mix', signal);

export const fetchChargingWindow = (hours: number, signal?: AbortSignal) =>
  request<ChargingWindowDto>(`/api/charging-window?hours=${hours}`, signal);

export const fetchChargers = (signal?: AbortSignal) => request<Charger[]>('/api/chargers', signal);

export const fetchReservations = (signal?: AbortSignal) => request<Reservation[]>('/api/reservations', signal);

export const createReservation = (reservation: CreateReservationRequest, signal?: AbortSignal) =>
  request<Reservation>('/api/reservations', signal, { method: 'POST', body: reservation });

export const cancelReservation = (id: number, signal?: AbortSignal) =>
  request<void>(`/api/reservations/${id}`, signal, { method: 'DELETE' });
