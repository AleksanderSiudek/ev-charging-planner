import { describe, expect, it } from 'vitest';
import {
  ceilToSlot,
  defaultStartLocal,
  formatDay,
  formatUkDateTime,
  isoToUkLocalInput,
  todayInUk,
  ukLocalToIso,
  ukParts,
} from './time';

describe('ukLocalToIso', () => {
  it('equals UTC in winter (GMT)', () => {
    expect(ukLocalToIso('2024-01-15T15:00')).toBe('2024-01-15T15:00:00.000Z');
  });

  it('is one hour ahead of UTC in summer (BST)', () => {
    expect(ukLocalToIso('2024-07-15T15:00')).toBe('2024-07-15T14:00:00.000Z');
  });

  it('switches offset on the day the clocks go forward (31 March 2024)', () => {
    expect(ukLocalToIso('2024-03-30T23:00')).toBe('2024-03-30T23:00:00.000Z');
    expect(ukLocalToIso('2024-03-31T12:00')).toBe('2024-03-31T11:00:00.000Z');
  });

  it('switches offset on the day the clocks go back (27 October 2024)', () => {
    expect(ukLocalToIso('2024-10-26T12:00')).toBe('2024-10-26T11:00:00.000Z');
    expect(ukLocalToIso('2024-10-27T12:00')).toBe('2024-10-27T12:00:00.000Z');
  });

  it('rejects malformed input', () => {
    expect(() => ukLocalToIso('15/07/2024 15:00')).toThrow();
    expect(() => ukLocalToIso('')).toThrow();
  });
});

describe('isoToUkLocalInput', () => {
  it('shows an instant as UK wall-clock time', () => {
    expect(isoToUkLocalInput('2024-07-15T14:00:00Z')).toBe('2024-07-15T15:00');
    expect(isoToUkLocalInput('2024-01-15T14:00:00Z')).toBe('2024-01-15T14:00');
  });

  it('rolls over to the next UK day in summer', () => {
    expect(isoToUkLocalInput('2024-07-15T23:30:00Z')).toBe('2024-07-16T00:30');
  });

  it('is the inverse of ukLocalToIso', () => {
    for (const local of ['2024-01-15T09:30', '2024-07-15T23:30', '2024-03-31T12:00', '2024-10-27T00:30']) {
      expect(isoToUkLocalInput(ukLocalToIso(local))).toBe(local);
    }
  });
});

describe('ukParts and todayInUk', () => {
  it('gives the UK date and minutes since UK midnight', () => {
    expect(ukParts('2024-07-15T23:30:00Z')).toEqual({ date: '2024-07-16', minutes: 30 });
    expect(ukParts('2024-01-15T23:30:00Z')).toEqual({ date: '2024-01-15', minutes: 23 * 60 + 30 });
  });

  it("uses the UK date for 'today'", () => {
    expect(todayInUk(Date.parse('2024-07-15T23:30:00Z'))).toBe('2024-07-16');
  });
});

describe('default start time', () => {
  it('rounds up to the next half hour', () => {
    expect(defaultStartLocal(Date.parse('2024-01-15T10:07:00Z'))).toBe('2024-01-15T10:30');
    expect(defaultStartLocal(Date.parse('2024-01-15T10:31:00Z'))).toBe('2024-01-15T11:00');
  });

  it('keeps an exact half hour', () => {
    expect(defaultStartLocal(Date.parse('2024-01-15T10:30:00Z'))).toBe('2024-01-15T10:30');
    expect(ceilToSlot(Date.parse('2024-01-15T10:30:00Z'))).toBe(Date.parse('2024-01-15T10:30:00Z'));
  });

  it('is expressed in UK time', () => {
    expect(defaultStartLocal(Date.parse('2024-07-15T08:07:00Z'))).toBe('2024-07-15T09:30');
  });
});

describe('formatting', () => {
  it('labels summer time as BST and winter time as GMT', () => {
    expect(formatUkDateTime('2024-07-15T14:00:00Z', 'en-GB')).toMatch(/15:00 BST$/);
    expect(formatUkDateTime('2024-01-15T14:00:00Z', 'en-GB')).toMatch(/14:00 GMT$/);
  });

  it('keeps GMT/BST in Polish instead of "GMT+1"', () => {
    const text = formatUkDateTime('2024-07-15T14:00:00Z', 'pl-PL');
    expect(text).toMatch(/BST$/);
    expect(text).not.toContain('GMT+1');
  });

  it('formats a calendar day without shifting it across time zones', () => {
    expect(formatDay('2024-07-15', 'en-GB', { day: 'numeric', month: 'short' })).toBe('15 Jul');
  });
});
