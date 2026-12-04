import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

/**
 * Development-only, in-memory implementation of the chargers/reservations API, so the UI can be used
 * before the real backend exists. Start it with `npm run dev:mock`. It also serves as an executable
 * description of the contract documented in the root README; the real backend must behave the same way.
 *
 * Everything else (/api/energy-mix, /api/charging-window) still goes to the real backend via the Vite proxy.
 */

interface MockCharger {
  id: number;
  name: string;
  location: string;
}

interface MockReservation {
  id: number;
  chargerId: number;
  chargerName: string;
  driverName: string;
  startTime: string;
  endTime: string;
}

const HOUR_MS = 3_600_000;
const MAX_DRIVER_NAME_LENGTH = 50;
const LATENCY_MS = 150;

const CHARGERS: MockCharger[] = [
  { id: 1, name: 'Charger A1', location: 'Kings Cross, London' },
  { id: 2, name: 'Charger B2', location: 'Piccadilly, Manchester' },
  { id: 3, name: 'Charger C3', location: 'Princes Street, Edinburgh' },
];

class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res: ServerResponse, status: number, body?: unknown) {
  res.statusCode = status;
  if (body === undefined) return res.end();
  res.setHeader('Content-Type', 'application/json');
  return res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fall through
  }
  throw new HttpError(400, 'INVALID_PARAMETER', 'Request body must be a JSON object');
}

export function mockReservationApi(): Plugin {
  const reservations: MockReservation[] = [];
  let nextId = 1;

  const add = (chargerId: number, startTime: number, hours: number, driverName: string) => {
    const charger = CHARGERS.find(c => c.id === chargerId)!;
    reservations.push({
      id: nextId++,
      chargerId,
      chargerName: charger.name,
      driverName,
      startTime: new Date(startTime).toISOString(),
      endTime: new Date(startTime + hours * HOUR_MS).toISOString(),
    });
  };

  const nextFullHour = Math.ceil(Date.now() / HOUR_MS) * HOUR_MS;
  add(1, nextFullHour + 3 * HOUR_MS, 2, 'Alex Driver');
  add(3, nextFullHour + 3 * HOUR_MS, 2, 'Jordan Lee');
  add(2, nextFullHour + 5 * HOUR_MS, 1, 'Sam Carter');
  add(1, nextFullHour + 26 * HOUR_MS, 3, 'Alex Driver');

  function create(body: Record<string, unknown>): MockReservation {
    const { chargerId, startTime, durationHours, driverName } = body;

    if (!Number.isInteger(durationHours) || (durationHours as number) < 1 || (durationHours as number) > 6) {
      throw new HttpError(400, 'INVALID_PARAMETER', 'durationHours must be a whole number between 1 and 6');
    }
    const name = typeof driverName === 'string' ? driverName.trim() : '';
    if (name.length === 0 || name.length > MAX_DRIVER_NAME_LENGTH) {
      throw new HttpError(400, 'INVALID_PARAMETER', `driverName must be 1-${MAX_DRIVER_NAME_LENGTH} characters`);
    }
    const start = typeof startTime === 'string' ? Date.parse(startTime) : NaN;
    if (Number.isNaN(start)) {
      throw new HttpError(400, 'INVALID_PARAMETER', 'startTime must be an ISO-8601 instant');
    }
    if (start < Date.now()) {
      throw new HttpError(400, 'RESERVATION_IN_PAST', 'The reservation cannot start in the past');
    }
    const charger = CHARGERS.find(c => c.id === chargerId);
    if (!charger) {
      throw new HttpError(404, 'NOT_FOUND', `Charger ${String(chargerId)} does not exist`);
    }

    const end = start + (durationHours as number) * HOUR_MS;
    const clash = reservations.some(
      r => r.chargerId === charger.id && start < Date.parse(r.endTime) && end > Date.parse(r.startTime),
    );
    if (clash) {
      throw new HttpError(409, 'SLOT_TAKEN', 'The charger is already reserved in that time range');
    }

    const reservation: MockReservation = {
      id: nextId++,
      chargerId: charger.id,
      chargerName: charger.name,
      driverName: name,
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
    };
    reservations.push(reservation);
    return reservation;
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const path = new URL(req.url ?? '', 'http://localhost').pathname;
    const method = req.method ?? 'GET';
    const deleteMatch = /^\/api\/reservations\/(\d+)$/.exec(path);

    if (path === '/api/chargers' && method === 'GET') {
      sendJson(res, 200, CHARGERS);
    } else if (path === '/api/reservations' && method === 'GET') {
      sendJson(res, 200, [...reservations].sort((a, b) => a.startTime.localeCompare(b.startTime)));
    } else if (path === '/api/reservations' && method === 'POST') {
      sendJson(res, 201, create(await readJson(req)));
    } else if (deleteMatch && method === 'DELETE') {
      const index = reservations.findIndex(r => r.id === Number(deleteMatch[1]));
      if (index < 0) throw new HttpError(404, 'NOT_FOUND', 'Reservation not found');
      reservations.splice(index, 1);
      sendJson(res, 204);
    } else {
      return false;
    }
    return true;
  }

  return {
    name: 'mock-reservation-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void new Promise(resolve => setTimeout(resolve, LATENCY_MS))
          .then(() => handle(req, res))
          .then(handled => {
            if (!handled) next();
          })
          .catch((error: unknown) => {
            if (error instanceof HttpError) {
              sendJson(res, error.status, {
                timestamp: new Date().toISOString(),
                status: error.status,
                code: error.code,
                message: error.message,
              });
            } else {
              next(error);
            }
          });
      });
    },
  };
}
