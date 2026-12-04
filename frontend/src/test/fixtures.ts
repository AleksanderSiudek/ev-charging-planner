import type { Charger, Reservation } from '../types';

export const chargers: Charger[] = [
  { id: 1, name: 'Charger A1', location: 'Kings Cross, London' },
  { id: 2, name: 'Charger B2', location: 'Piccadilly, Manchester' },
  { id: 3, name: 'Charger C3', location: 'Princes Street, Edinburgh' },
];

export function reservation(
  id: number,
  startTime: string,
  endTime: string,
  overrides: Partial<Reservation> = {},
): Reservation {
  return { id, chargerId: 1, chargerName: 'Charger A1', driverName: 'Alex', startTime, endTime, ...overrides };
}
