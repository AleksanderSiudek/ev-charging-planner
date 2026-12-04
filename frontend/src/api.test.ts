import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  cancelReservation,
  createReservation,
  fetchChargers,
  fetchChargingWindow,
  fetchEnergyMix,
  fetchReservations,
  isAbortError,
} from './api';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn((..._args: unknown[]) => impl());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api: reading data', () => {
  it('returns the parsed JSON body and forwards the abort signal', async () => {
    const days = [{ date: '2024-01-15', fuelAverages: { wind: 60 }, cleanEnergyPercentage: 60 }];
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse(days)));
    const controller = new AbortController();

    await expect(fetchEnergyMix(controller.signal)).resolves.toEqual(days);

    expect(fetchMock).toHaveBeenCalledWith('/api/energy-mix', { method: 'GET', signal: controller.signal });
  });

  it('puts the requested hours in the query string', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse({})));

    await fetchChargingWindow(4);

    expect(fetchMock).toHaveBeenCalledWith('/api/charging-window?hours=4', { method: 'GET', signal: undefined });
  });

  it('loads chargers and reservations from their endpoints', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse([])));

    await fetchChargers();
    await fetchReservations();

    expect(fetchMock.mock.calls.map(call => call[0])).toEqual(['/api/chargers', '/api/reservations']);
  });
});

describe('api: changing data', () => {
  it('posts a reservation as JSON and returns the created one', async () => {
    const created = { id: 5, chargerId: 1, chargerName: 'Charger A1', driverName: 'Alex' };
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse(created, 201)));
    const request = { chargerId: 1, startTime: '2024-01-15T14:00:00Z', durationHours: 2, driverName: 'Alex' };

    await expect(createReservation(request)).resolves.toEqual(created);

    expect(fetchMock).toHaveBeenCalledWith('/api/reservations', {
      method: 'POST',
      signal: undefined,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
  });

  it('deletes a reservation and accepts the empty 204 response', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(new Response(null, { status: 204 })));

    await expect(cancelReservation(7)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledWith('/api/reservations/7', { method: 'DELETE', signal: undefined });
  });
});

describe('api: errors', () => {
  it("keeps the backend's error message, status and code", async () => {
    mockFetch(() => Promise.resolve(jsonResponse(
      { status: 409, code: 'SLOT_TAKEN', message: 'The charger is already reserved in that time range' }, 409,
    )));

    const error = await createReservation({ chargerId: 1, startTime: 'x', durationHours: 2, driverName: 'A' }).catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: 'The charger is already reserved in that time range',
      status: 409,
      code: 'SLOT_TAKEN',
    });
  });

  it('has an empty message and no code when the body is not our JSON error (e.g. an HTML error page)', async () => {
    mockFetch(() => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })));

    const error = await fetchEnergyMix().catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 502, message: '', code: undefined });
  });

  it('reports a network failure as status 0', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await fetchEnergyMix().catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
  });

  it('lets abort errors through untouched so callers can ignore them', async () => {
    mockFetch(() => Promise.reject(new DOMException('Aborted', 'AbortError')));

    const error = await fetchEnergyMix().catch(e => e);

    expect(isAbortError(error)).toBe(true);
  });
});
