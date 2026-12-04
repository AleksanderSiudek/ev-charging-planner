import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import { ApiError, fetchEnergyMix } from './api';

vi.mock('./api', async importOriginal => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchEnergyMix: vi.fn(),
  fetchChargingWindow: vi.fn(),
}));

vi.mock('react-chartjs-2', () => ({
  Pie: () => <div data-testid="pie-chart" />,
}));

const mockedFetchEnergyMix = vi.mocked(fetchEnergyMix);

const days = [
  { date: '2024-01-15', fuelAverages: { wind: 60 }, cleanEnergyPercentage: 60 },
  { date: '2024-01-16', fuelAverages: { wind: 40 }, cleanEnergyPercentage: 40 },
];

describe('App', () => {
  beforeEach(() => {
    mockedFetchEnergyMix.mockReset();
  });

  it('shows a loading skeleton, then renders one chart per day', async () => {
    mockedFetchEnergyMix.mockResolvedValueOnce(days);

    render(<App />);
    expect(screen.getByRole('status', { name: /loading energy mix/i })).toBeInTheDocument();
    expect(screen.queryAllByTestId('pie-chart')).toHaveLength(0);

    await waitFor(() => {
      expect(screen.getAllByTestId('pie-chart')).toHaveLength(2);
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the error message from the API layer, without raw status codes', async () => {
    mockedFetchEnergyMix.mockRejectedValueOnce(new ApiError('Energy data provider is currently unavailable', 502));

    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Energy data provider is currently unavailable');
    expect(screen.queryByText(/HTTP|\/api\//)).not.toBeInTheDocument();
  });

  it('lets the user retry after a failure', async () => {
    mockedFetchEnergyMix
      .mockRejectedValueOnce(new ApiError('Energy data provider is currently unavailable', 502))
      .mockResolvedValueOnce(days);

    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

    await waitFor(() => {
      expect(screen.getAllByTestId('pie-chart')).toHaveLength(2);
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mockedFetchEnergyMix).toHaveBeenCalledTimes(2);
  });

  it('passes an abort signal to the request', async () => {
    mockedFetchEnergyMix.mockResolvedValueOnce(days);

    render(<App />);

    await waitFor(() => expect(mockedFetchEnergyMix).toHaveBeenCalledWith(expect.any(AbortSignal)));
  });
});
