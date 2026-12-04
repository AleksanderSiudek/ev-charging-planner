// Must match the validation on the backend (charging window and reservation duration are both 1-6 h).
export const MIN_CHARGING_HOURS = 1;
export const MAX_CHARGING_HOURS = 6;
export const DEFAULT_CHARGING_HOURS = 2;

export const MAX_DRIVER_NAME_LENGTH = 50;

// All times in the app are shown and entered in UK time: that is where the chargers and the energy data are.
export const UK_TIME_ZONE = 'Europe/London';

// Reservation start times are offered in steps matching the 30-minute energy data intervals.
export const SLOT_MINUTES = 30;
