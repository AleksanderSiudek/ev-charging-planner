import { describe, expect, it } from 'vitest';
import { ApiError } from '../api';
import { describeError } from './describeError';
import { translate } from './translate';

const english = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
  translate('en', key, params);
const polish = (key: Parameters<typeof translate>[1], params?: Record<string, string | number>) =>
  translate('pl', key, params);

describe('describeError', () => {
  it('explains that the server cannot be reached', () => {
    expect(describeError(new ApiError('', 0), english)).toMatch(/can't reach the server/i);
  });

  it('translates known backend error codes, ignoring the backend text', () => {
    const conflict = new ApiError('The charger is already reserved in that time range', 409, 'SLOT_TAKEN');

    expect(describeError(conflict, english)).toMatch(/already booked/i);
    expect(describeError(conflict, polish)).toMatch(/już zarezerwowana/i);
  });

  it('translates the other codes the reservation API uses', () => {
    expect(describeError(new ApiError('x', 400, 'RESERVATION_IN_PAST'), english)).toMatch(/can't be in the past/i);
    expect(describeError(new ApiError('x', 404, 'NOT_FOUND'), english)).toMatch(/no longer exists/i);
    expect(describeError(new ApiError('x', 502, 'UPSTREAM_UNAVAILABLE'), english)).toMatch(/energy data provider/i);
  });

  it('hides internals for server errors, with or without our JSON body', () => {
    expect(describeError(new ApiError('Something went wrong on our side', 500, 'INTERNAL_ERROR'), english)).toMatch(
      /temporarily unavailable/i,
    );
    expect(describeError(new ApiError('', 503), english)).toMatch(/temporarily unavailable/i);
  });

  it('shows the backend message for other client errors, such as validation', () => {
    const invalid = new ApiError('driverName must be 1-50 characters', 400, 'INVALID_PARAMETER');

    expect(describeError(invalid, english)).toBe('driverName must be 1-50 characters');
  });

  it('falls back to a generic message for anything else', () => {
    expect(describeError(new ApiError('', 400), english)).toMatch(/something went wrong/i);
    expect(describeError(new Error('TypeError: x is undefined'), english)).toMatch(/something went wrong/i);
    expect(describeError(new Error('TypeError: x is undefined'), polish)).toMatch(/coś poszło nie tak/i);
  });
});
