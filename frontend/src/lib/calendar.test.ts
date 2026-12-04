import { describe, expect, it } from 'vitest';
import { reservation } from '../test/fixtures';
import { addDays, buildSegments, mondayOf, weekDays } from './calendar';

describe('week helpers', () => {
  it('finds the Monday of any day in the week', () => {
    expect(mondayOf('2026-12-04')).toBe('2026-11-30'); // Friday
    expect(mondayOf('2026-12-06')).toBe('2026-11-30'); // Sunday belongs to the week that started on Monday
    expect(mondayOf('2026-11-30')).toBe('2026-11-30'); // Monday itself
  });

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(mondayOf('2027-01-01')).toBe('2026-12-28');
  });

  it('lists seven days from Monday to Sunday', () => {
    const days = weekDays('2026-11-30');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-11-30');
    expect(days[6]).toBe('2026-12-06');
  });
});

describe('buildSegments', () => {
  const week = weekDays('2024-01-15');

  it('places a reservation on its day in minutes since UK midnight', () => {
    const segments = buildSegments([reservation(1, '2024-01-17T15:00:00Z', '2024-01-17T17:30:00Z')], week);

    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ day: '2024-01-17', startMinute: 900, endMinute: 1050, lane: 0, laneCount: 1 });
  });

  it('uses UK time, not UTC, to pick the day and the position', () => {
    // 22:30Z-23:30Z in July is 23:30 BST on the 15th to 00:30 BST on the 16th.
    const segments = buildSegments([reservation(1, '2024-07-15T22:30:00Z', '2024-07-15T23:30:00Z')], weekDays('2024-07-15'));

    expect(segments.map(s => [s.day, s.startMinute, s.endMinute])).toEqual([
      ['2024-07-15', 1410, 1440],
      ['2024-07-16', 0, 30],
    ]);
  });

  it('splits a reservation that crosses midnight into one piece per day', () => {
    const segments = buildSegments([reservation(1, '2024-01-19T23:00:00Z', '2024-01-20T01:00:00Z')], week);

    expect(segments.map(s => [s.day, s.startMinute, s.endMinute])).toEqual([
      ['2024-01-19', 1380, 1440],
      ['2024-01-20', 0, 60],
    ]);
  });

  it('does not create an empty piece for a reservation ending exactly at midnight', () => {
    const segments = buildSegments([reservation(1, '2024-01-15T22:00:00Z', '2024-01-16T00:00:00Z')], week);

    expect(segments.map(s => s.day)).toEqual(['2024-01-15']);
  });

  it('ignores reservations outside the shown week', () => {
    const segments = buildSegments(
      [
        reservation(1, '2024-01-14T10:00:00Z', '2024-01-14T11:00:00Z'),
        reservation(2, '2024-01-22T10:00:00Z', '2024-01-22T11:00:00Z'),
      ],
      week,
    );

    expect(segments).toEqual([]);
  });

  it('shows the visible part of a reservation that started in the previous week', () => {
    const segments = buildSegments([reservation(1, '2024-01-14T23:00:00Z', '2024-01-15T02:00:00Z')], week);

    expect(segments.map(s => [s.day, s.startMinute, s.endMinute])).toEqual([['2024-01-15', 0, 120]]);
  });

  it('puts overlapping reservations side by side', () => {
    const segments = buildSegments(
      [
        reservation(1, '2024-01-17T10:00:00Z', '2024-01-17T12:00:00Z', { chargerId: 1 }),
        reservation(2, '2024-01-17T11:00:00Z', '2024-01-17T13:00:00Z', { chargerId: 2 }),
      ],
      week,
    );

    expect(segments.map(s => [s.reservation.id, s.lane, s.laneCount])).toEqual([
      [1, 0, 2],
      [2, 1, 2],
    ]);
  });

  it('gives a reservation the full width again once the overlap is over', () => {
    const segments = buildSegments(
      [
        reservation(1, '2024-01-17T10:00:00Z', '2024-01-17T12:00:00Z'),
        reservation(2, '2024-01-17T11:00:00Z', '2024-01-17T13:00:00Z', { chargerId: 2 }),
        reservation(3, '2024-01-17T15:00:00Z', '2024-01-17T16:00:00Z'),
      ],
      week,
    );

    const later = segments.find(s => s.reservation.id === 3);
    expect(later).toMatchObject({ lane: 0, laneCount: 1 });
  });

  it('reuses a free lane in a chain of overlaps', () => {
    // 1 overlaps 2, and 2 overlaps 3, but 1 and 3 do not overlap, so only two lanes are needed.
    const segments = buildSegments(
      [
        reservation(1, '2024-01-17T10:00:00Z', '2024-01-17T12:00:00Z'),
        reservation(2, '2024-01-17T11:00:00Z', '2024-01-17T13:00:00Z', { chargerId: 2 }),
        reservation(3, '2024-01-17T12:00:00Z', '2024-01-17T14:00:00Z', { chargerId: 3 }),
      ],
      week,
    );

    expect(segments.map(s => [s.reservation.id, s.lane, s.laneCount])).toEqual([
      [1, 0, 2],
      [2, 1, 2],
      [3, 0, 2],
    ]);
  });
});
