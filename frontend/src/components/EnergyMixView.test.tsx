import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import EnergyMixView from './EnergyMixView';
import { ApiError, fetchEnergyMix } from '../api';
import { renderWithProviders } from '../test/renderWithProviders';
import type { DayMixDto } from '../types';

vi.mock('../api', async importOriginal => ({
  ...(await importOriginal<typeof import('../api')>()),
  fetchEnergyMix: vi.fn(),
}));

vi.mock('react-chartjs-2', () => ({
  Pie: () => <div data-testid="pie-chart" />,
  Bar: () => <div data-testid="bar-chart" />,
}));

const mockedFetch = vi.mocked(fetchEnergyMix);

const days: DayMixDto[] = [
  { date: '2024-01-15', fuelAverages: { wind: 40, gas: 60 }, cleanEnergyPercentage: 40 },
  { date: '2024-01-16', fuelAverages: { wind: 70, gas: 30 }, cleanEnergyPercentage: 70 },
  { date: '2024-01-17', fuelAverages: { wind: 50, gas: 50 }, cleanEnergyPercentage: 50 },
];

describe('EnergyMixView', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('shows a loading skeleton first', () => {
    mockedFetch.mockReturnValueOnce(new Promise(() => {}));

    renderWithProviders(<EnergyMixView />);

    expect(screen.getByRole('status', { name: /loading energy mix/i })).toBeInTheDocument();
  });

  it('shows one pie chart per day and one comparison chart', async () => {
    mockedFetch.mockResolvedValueOnce(days);

    renderWithProviders(<EnergyMixView />);

    await waitFor(() => expect(screen.getAllByTestId('pie-chart')).toHaveLength(3));
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });

  it('shows the clean share of every day at a glance and marks the cleanest one', async () => {
    mockedFetch.mockResolvedValueOnce(days);

    renderWithProviders(<EnergyMixView />);

    const summary = await screen.findByRole('list', { name: /clean energy share by day/i });
    const tiles = within(summary).getAllByRole('listitem');
    expect(tiles.map(tile => tile.textContent)).toEqual([
      expect.stringContaining('40.0%'),
      expect.stringContaining('70.0%'),
      expect.stringContaining('50.0%'),
    ]);
    expect(within(summary).getAllByText('Cleanest day')).toHaveLength(1);
    expect(within(tiles[1]).getByText('Cleanest day')).toBeInTheDocument();
  });

  it('marks the first day when several days are equally clean', async () => {
    mockedFetch.mockResolvedValueOnce(days.map(day => ({ ...day, cleanEnergyPercentage: 55 })));

    renderWithProviders(<EnergyMixView />);

    const tiles = within(await screen.findByRole('list', { name: /clean energy share by day/i })).getAllByRole('listitem');
    expect(within(tiles[0]).getByText('Cleanest day')).toBeInTheDocument();
  });

  it('shows a translated error and retries on request', async () => {
    mockedFetch.mockRejectedValueOnce(new ApiError('', 0)).mockResolvedValueOnce(days);

    renderWithProviders(<EnergyMixView />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/can't reach the server/i);
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));

    await waitFor(() => expect(screen.getAllByTestId('pie-chart')).toHaveLength(3));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is available in Polish', async () => {
    mockedFetch.mockResolvedValueOnce(days);

    renderWithProviders(<EnergyMixView />, { language: 'pl' });

    expect(await screen.findByText('Najczystszy dzień')).toBeInTheDocument();
  });
});
