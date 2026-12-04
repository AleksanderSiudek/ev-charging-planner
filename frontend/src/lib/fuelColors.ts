import type { FuelType } from '../types';
import type { Theme } from '../theme/ThemeContext';

export const FUEL_COLORS: Record<FuelType, string> = {
  biomass:  '#22c55e',
  nuclear:  '#8b5cf6',
  hydro:    '#0ea5e9',
  wind:     '#06b6d4',
  solar:    '#f59e0b',
  gas:      '#ef4444',
  coal:     '#374151',
  imports:  '#f97316',
  other:    '#9ca3af',
};

export interface ChartPalette {
  text: string;
  grid: string;
  border: string;
}

export const CHART_PALETTES: Record<Theme, ChartPalette> = {
  dark: { text: '#cbd5e1', grid: '#27344d', border: '#131c2e' },
  light: { text: '#334155', grid: '#d5deea', border: '#ffffff' },
};
