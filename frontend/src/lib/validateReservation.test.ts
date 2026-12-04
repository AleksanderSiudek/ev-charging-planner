import { describe, expect, it } from 'vitest';
import { validateReservation } from './validateReservation';
import type { ReservationFormValues } from './validateReservation';

// 10:00 UTC on a winter day = 10:00 UK time
const NOW = Date.parse('2024-01-15T10:00:00Z');

const valid: ReservationFormValues = {
  chargerId: '1',
  start: '2024-01-15T12:00',
  hours: 2,
  driverName: 'Alex',
};

describe('validateReservation', () => {
  it('accepts valid values', () => {
    expect(validateReservation(valid, NOW)).toEqual({});
  });

  it('requires a charger', () => {
    expect(validateReservation({ ...valid, chargerId: '' }, NOW).chargerId).toBe('chargerRequired');
  });

  it('requires a start time', () => {
    expect(validateReservation({ ...valid, start: '' }, NOW).start).toBe('startRequired');
    expect(validateReservation({ ...valid, start: 'tomorrow' }, NOW).start).toBe('startRequired');
  });

  it('rejects a start in the past', () => {
    expect(validateReservation({ ...valid, start: '2024-01-15T09:30' }, NOW).start).toBe('startInPast');
  });

  it('accepts a start exactly now', () => {
    expect(validateReservation({ ...valid, start: '2024-01-15T10:00' }, NOW).start).toBeUndefined();
  });

  it('compares in UK time: 09:30 UK in summer is already in the past at 08:45 UTC', () => {
    const summerNow = Date.parse('2024-07-15T08:45:00Z'); // 09:45 BST
    expect(validateReservation({ ...valid, start: '2024-07-15T09:30' }, summerNow).start).toBe('startInPast');
    expect(validateReservation({ ...valid, start: '2024-07-15T10:00' }, summerNow).start).toBeUndefined();
  });

  it.each([0, 7, -1, 2.5, Number.NaN])('rejects a duration of %s hours', hours => {
    expect(validateReservation({ ...valid, hours }, NOW).hours).toBe('hoursRange');
  });

  it.each([1, 6])('accepts a duration of %s hours', hours => {
    expect(validateReservation({ ...valid, hours }, NOW).hours).toBeUndefined();
  });

  it('requires a driver name, ignoring blanks', () => {
    expect(validateReservation({ ...valid, driverName: '   ' }, NOW).driverName).toBe('driverRequired');
  });

  it('limits the driver name length', () => {
    expect(validateReservation({ ...valid, driverName: 'x'.repeat(51) }, NOW).driverName).toBe('driverTooLong');
    expect(validateReservation({ ...valid, driverName: 'x'.repeat(50) }, NOW).driverName).toBeUndefined();
  });

  it('reports every problem at once', () => {
    const errors = validateReservation({ chargerId: '', start: '', hours: 9, driverName: '' }, NOW);
    expect(Object.keys(errors).sort()).toEqual(['chargerId', 'driverName', 'hours', 'start']);
  });
});
