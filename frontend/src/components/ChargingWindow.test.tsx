import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import ChargingWindow from './ChargingWindow';
import { ApiError, fetchChargingWindow } from '../api';
import { renderWithProviders } from '../test/renderWithProviders';

vi.mock('../api', async importOriginal => ({
  ...(await importOriginal<typeof import('../api')>()),
  fetchChargingWindow: vi.fn(),
}));

const mockedFetch = vi.mocked(fetchChargingWindow);

const winterWindow = {
  startDateTime: '2024-01-15T14:00:00Z',
  endDateTime: '2024-01-15T16:00:00Z',
  averageCleanEnergyPercentage: 78.3,
};

const find = () => fireEvent.click(screen.getByRole('button', { name: /find window/i }));

describe('ChargingWindow', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('renders the result after a successful search', async () => {
    mockedFetch.mockResolvedValueOnce(winterWindow);

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    find();

    await waitFor(() => {
      expect(screen.getByText('78.3%')).toBeInTheDocument();
    });
    expect(mockedFetch).toHaveBeenCalledWith(2, expect.any(AbortSignal));
  });

  it('shows start and end in UK time, including summer time', async () => {
    mockedFetch.mockResolvedValueOnce({
      ...winterWindow,
      startDateTime: '2024-07-15T14:00:00Z', // 15:00 BST
      endDateTime: '2024-07-15T16:00:00Z',   // 17:00 BST
    });

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    find();

    expect(await screen.findByText(/15:00 BST/)).toBeInTheDocument();
    expect(screen.getByText(/17:00 BST/)).toBeInTheDocument();
  });

  it('shows a friendly, translated error message when the request fails', async () => {
    mockedFetch.mockRejectedValueOnce(new ApiError('Energy data provider is currently unavailable', 502, 'UPSTREAM_UNAVAILABLE'));

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    find();

    expect(await screen.findByRole('alert')).toHaveTextContent(/energy data provider is temporarily unavailable/i);
    expect(screen.queryByText(/HTTP/)).not.toBeInTheDocument();
  });

  it('hides a previous result when the next search fails', async () => {
    mockedFetch.mockResolvedValueOnce(winterWindow).mockRejectedValueOnce(new ApiError('', 502));

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    find();
    await screen.findByText('78.3%');

    find();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('78.3%')).not.toBeInTheDocument();
  });

  it('sends the hours value from the input when submitted', async () => {
    mockedFetch.mockResolvedValueOnce({ ...winterWindow, averageCleanEnergyPercentage: 50 });

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value: '4' } });
    find();

    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith(4, expect.any(AbortSignal)));
  });

  it('shows a loading state on the button while searching', async () => {
    mockedFetch.mockReturnValueOnce(new Promise(() => {}));

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    find();

    expect(await screen.findByRole('button', { name: /searching/i })).toBeDisabled();
  });

  it.each(['0', '7', '-1', '3.5', ''])('does not send a request for the invalid value "%s"', value => {
    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value } });

    expect(screen.getByRole('button', { name: /find window/i })).toBeDisabled();
    expect(screen.getByText(/whole number of hours from 1 to 6/i)).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText(/charging duration/i));
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it('offers to reserve the found window, for the number of hours that was searched', async () => {
    mockedFetch.mockResolvedValueOnce(winterWindow);
    const onReserve = vi.fn();

    renderWithProviders(<ChargingWindow onReserve={onReserve} />);
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value: '3' } });
    find();
    await screen.findByText('78.3%');
    // Changing the input afterwards must not change what is reserved.
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /reserve this window/i }));

    expect(onReserve).toHaveBeenCalledWith({ startTime: '2024-01-15T14:00:00Z', hours: 3 });
  });

  it('shows no reserve button before a search', () => {
    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />);

    expect(screen.queryByRole('button', { name: /reserve this window/i })).not.toBeInTheDocument();
  });

  it('is available in Polish', async () => {
    mockedFetch.mockResolvedValueOnce(winterWindow);

    renderWithProviders(<ChargingWindow onReserve={vi.fn()} />, { language: 'pl' });
    fireEvent.click(screen.getByRole('button', { name: /znajdź okno/i }));

    expect(await screen.findByRole('button', { name: /zarezerwuj to okno/i })).toBeInTheDocument();
  });
});
