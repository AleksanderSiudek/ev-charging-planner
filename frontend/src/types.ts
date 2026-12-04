export const FUEL_TYPES = [
  'biomass',
  'coal',
  'gas',
  'hydro',
  'imports',
  'nuclear',
  'other',
  'solar',
  'wind',
] as const;

export type FuelType = (typeof FUEL_TYPES)[number];

export interface DayMixDto {
  date: string;                                    // "2024-01-15" (UK local date)
  fuelAverages: Partial<Record<FuelType, number>>; // {"biomass": 5.1, "wind": 29.1, ...}
  cleanEnergyPercentage: number;                   // 70.2
}

export interface ChargingWindowDto {
  startDateTime: string;                // "2024-01-15T14:00:00Z"
  endDateTime: string;                  // "2024-01-15T16:00:00Z"
  averageCleanEnergyPercentage: number; // 78.3
}

export interface Charger {
  id: number;
  name: string;     // "Charger A1"
  location: string; // "Kings Cross, London"
}

export interface Reservation {
  id: number;
  chargerId: number;
  chargerName: string;
  driverName: string;
  startTime: string; // "2024-01-15T14:00:00Z"
  endTime: string;   // "2024-01-15T16:00:00Z"
}

export interface CreateReservationRequest {
  chargerId: number;
  startTime: string;     // ISO instant, e.g. "2024-01-15T14:00:00Z"
  durationHours: number; // 1-6
  driverName: string;
}

// Pre-filled values for the reservation form, e.g. when reserving the best charging window.
export interface ReservationDraft {
  id: number; // changes on every new draft so the form can reset itself
  startTime: string;
  hours: number;
}

// The single error shape returned by every backend endpoint.
export interface ApiErrorBody {
  timestamp: string;
  status: number;
  code: string;    // "INVALID_PARAMETER", "SLOT_TAKEN", "UPSTREAM_UNAVAILABLE", ...
  message: string;
}
