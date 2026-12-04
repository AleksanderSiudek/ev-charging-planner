import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchChargingWindow, fetchEnergyMix, isAbortError, toUserMessage } from './api';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mockFetch(impl: () => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api', () => {
  it('returns the parsed JSON body and forwards the abort signal', async () => {
    const days = [{ date: '2024-01-15', fuelAverages: { wind: 60 }, cleanEnergyPercentage: 60 }];
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse(days)));
    const controller = new AbortController();

    await expect(fetchEnergyMix(controller.signal)).resolves.toEqual(days);

    expect(fetchMock).toHaveBeenCalledWith('/api/energy-mix', { signal: controller.signal });
  });

  it('puts the requested hours in the query string', async () => {
    const fetchMock = mockFetch(() => Promise.resolve(jsonResponse({})));

    await fetchChargingWindow(4);

    expect(fetchMock).toHaveBeenCalledWith('/api/charging-window?hours=4', { signal: undefined });
  });

  it("uses the backend's error message and code", async () => {
    mockFetch(() => Promise.resolve(jsonResponse(
      { status: 400, code: 'INVALID_PARAMETER', message: 'hours must be less than or equal to 6' }, 400,
    )));

    const error = await fetchChargingWindow(7).catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      message: 'hours must be less than or equal to 6',
      status: 400,
      code: 'INVALID_PARAMETER',
    });
  });

  it('shows a friendly message for a non-JSON server error instead of the raw status', async () => {
    mockFetch(() => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })));

    const error = await fetchEnergyMix().catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
    expect(error.message).toMatch(/temporarily unavailable/i);
    expect(error.message).not.toMatch(/502|html|\/api/i);
  });

  it('turns a network failure into a friendly ApiError', async () => {
    mockFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    const error = await fetchEnergyMix().catch(e => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/can't reach the server/i);
  });

  it('lets abort errors through untouched so callers can ignore them', async () => {
    mockFetch(() => Promise.reject(new DOMException('Aborted', 'AbortError')));

    const error = await fetchEnergyMix().catch(e => e);

    expect(isAbortError(error)).toBe(true);
  });

  it('never exposes unknown errors to the user', () => {
    expect(toUserMessage(new Error('TypeError: x is undefined at line 42'))).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
