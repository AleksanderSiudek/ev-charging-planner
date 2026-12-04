import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import EnergyPieChart from './EnergyPieChart';
import type { DayMixDto } from '../types';

vi.mock('react-chartjs-2', () => ({
  Pie: ({ data }: { data: { labels: string[] } }) => (
    <div data-testid="pie-chart" data-labels={data.labels.join(',')} />
  ),
}));

const day: DayMixDto = {
  date: '2024-01-15',
  fuelAverages: { wind: 30, gas: 40, nuclear: 30 },
  cleanEnergyPercentage: 60,
};

describe('EnergyPieChart', () => {
  it('renders the day label for index 0 as "Today"', () => {
    render(<EnergyPieChart day={day} index={0} />);
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('shows the clean energy percentage rounded to one decimal', () => {
    render(<EnergyPieChart day={day} index={1} />);
    expect(screen.getByText('60.0%')).toBeInTheDocument();
  });

  it('charts only fuels with a share above zero', () => {
    render(<EnergyPieChart day={{ ...day, fuelAverages: { wind: 30, coal: 0, gas: 70 } }} index={0} />);
    expect(screen.getByTestId('pie-chart')).toHaveAttribute('data-labels', 'gas,wind');
  });

  it('falls back to the raw date when index is outside 0-2', () => {
    render(<EnergyPieChart day={day} index={5} />);
    expect(screen.getByRole('heading', { name: day.date })).toBeInTheDocument();
  });
});
