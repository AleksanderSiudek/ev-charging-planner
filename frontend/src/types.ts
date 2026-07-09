export interface DayMixDto {
  date: string;                        // "2024-01-15"
  fuelAverages: Record<string, number>; // {"biomass": 5.1, "wind": 29.1, ...}
  cleanEnergyPercentage: number;        // 70.2
}

export interface ChargingWindowDto {
  startDateTime: string;               // "2024-01-15T14:00Z"
  endDateTime: string;                 // "2024-01-15T16:00Z"
  averageCleanEnergyPercentage: number; // 78.3
}
