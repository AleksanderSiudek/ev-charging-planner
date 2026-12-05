import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import EnergyPieChart from './EnergyPieChart';
import { renderWithProviders } from '../test/renderWithProviders';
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
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('labels the current UK day as "Today"', () => {
    renderWithProviders(<EnergyPieChart day={day} />);
    expect(screen.getByText('Today')).toBeInTheDocument();
  });

  it('shows the clean energy percentage rounded to one decimal', () => {
    renderWithProviders(<EnergyPieChart day={day} />);
    expect(screen.getByText('60.0%')).toBeInTheDocument();
  });

  it('charts only fuels with a share above zero, using translated names', () => {
    renderWithProviders(<EnergyPieChart day={{ ...day, fuelAverages: { wind: 30, coal: 0, gas: 70 } }} />);
    expect(screen.getByTestId('pie-chart')).toHaveAttribute('data-labels', 'Gas,Wind');
  });

  it('translates the fuel names and the day label to Polish', () => {
    renderWithProviders(<EnergyPieChart day={{ ...day, date: '2024-01-17' }} />, { language: 'pl' });
    expect(screen.getByText('Pojutrze')).toBeInTheDocument();
    expect(screen.getByTestId('pie-chart')).toHaveAttribute('data-labels', 'Gaz,Jądrowe,Wiatr');
  });

  it('highlights the cleanest day', () => {
    const { container } = renderWithProviders(<EnergyPieChart day={day} isCleanest />);
    expect(container.querySelector('.pie-card')).toHaveClass('is-cleanest');
  });

  it('labels by date, not by position: a lone day that is tomorrow is "Tomorrow", not "Today"', () => {
    renderWithProviders(<EnergyPieChart day={{ ...day, date: '2024-01-16' }} />);
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();
    expect(screen.queryByText('Today')).not.toBeInTheDocument();
  });

  it('falls back to the raw date for a day outside today..day after tomorrow', () => {
    renderWithProviders(<EnergyPieChart day={{ ...day, date: '2024-01-20' }} />);
    expect(screen.getByRole('heading', { name: '2024-01-20' })).toBeInTheDocument();
  });
});
