import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { fetchEnergyMix } from './api';

vi.mock('./api', () => ({
  fetchEnergyMix: vi.fn(),
  fetchChargingWindow: vi.fn(),
}));

vi.mock('react-chartjs-2', () => ({
  Pie: () => <div data-testid="pie-chart" />,
}));

const mockedFetchEnergyMix = vi.mocked(fetchEnergyMix);

describe('App', () => {
  it('shows a loading state, then renders one chart per day', async () => {
    mockedFetchEnergyMix.mockResolvedValueOnce([
      { date: '2024-01-15', fuelAverages: { wind: 60 }, cleanEnergyPercentage: 60 },
      { date: '2024-01-16', fuelAverages: { wind: 40 }, cleanEnergyPercentage: 40 },
    ]);

    render(<App />);
    expect(screen.getByText(/loading data/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getAllByTestId('pie-chart')).toHaveLength(2);
    });
  });

  it('shows an error message when the API call fails', async () => {
    mockedFetchEnergyMix.mockRejectedValueOnce(new Error('Network error'));

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/network error/i)).toBeInTheDocument();
    });
  });
});
