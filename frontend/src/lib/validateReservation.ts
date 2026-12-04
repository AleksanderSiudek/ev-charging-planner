import { MAX_CHARGING_HOURS, MAX_DRIVER_NAME_LENGTH, MIN_CHARGING_HOURS } from '../constants';
import { ukLocalToIso } from './time';

export interface ReservationFormValues {
  chargerId: string;
  start: string; // datetime-local value, in UK time
  hours: number;
  driverName: string;
}

export type ReservationFieldError =
  | 'chargerRequired'
  | 'startRequired'
  | 'startInPast'
  | 'hoursRange'
  | 'driverRequired'
  | 'driverTooLong';

export type ReservationErrors = Partial<Record<keyof ReservationFormValues, ReservationFieldError>>;

/** Mirrors the backend rules so most mistakes are caught before a request is sent. The backend stays the authority. */
export function validateReservation(values: ReservationFormValues, nowMs = Date.now()): ReservationErrors {
  const errors: ReservationErrors = {};

  if (!values.chargerId) errors.chargerId = 'chargerRequired';

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(values.start)) {
    errors.start = 'startRequired';
  } else if (new Date(ukLocalToIso(values.start)).getTime() < nowMs) {
    errors.start = 'startInPast';
  }

  if (!Number.isInteger(values.hours) || values.hours < MIN_CHARGING_HOURS || values.hours > MAX_CHARGING_HOURS) {
    errors.hours = 'hoursRange';
  }

  const name = values.driverName.trim();
  if (name.length === 0) errors.driverName = 'driverRequired';
  else if (name.length > MAX_DRIVER_NAME_LENGTH) errors.driverName = 'driverTooLong';

  return errors;
}
