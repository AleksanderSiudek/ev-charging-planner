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

// The single error shape returned by every backend endpoint.
export interface ApiErrorBody {
  timestamp: string;
  status: number;
  code: string;    // "INVALID_PARAMETER", "UPSTREAM_UNAVAILABLE", ...
  message: string;
}
