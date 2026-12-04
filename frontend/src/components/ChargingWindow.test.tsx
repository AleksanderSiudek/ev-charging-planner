import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ChargingWindow from './ChargingWindow';
import { ApiError, fetchChargingWindow } from '../api';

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

describe('ChargingWindow', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('renders the result after a successful search', async () => {
    mockedFetch.mockResolvedValueOnce(winterWindow);

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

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

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    expect(await screen.findByText(/15:00 BST/)).toBeInTheDocument();
    expect(screen.getByText(/17:00 BST/)).toBeInTheDocument();
  });

  it('shows a friendly error message when the request fails', async () => {
    mockedFetch.mockRejectedValueOnce(new ApiError('Energy data provider is currently unavailable', 502));

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Energy data provider is currently unavailable');
    expect(screen.queryByText(/HTTP/)).not.toBeInTheDocument();
  });

  it('hides a previous result when the next search fails', async () => {
    mockedFetch
      .mockResolvedValueOnce(winterWindow)
      .mockRejectedValueOnce(new ApiError('Energy data provider is currently unavailable', 502));

    render(<ChargingWindow />);
    const button = screen.getByRole('button', { name: /find window/i });
    fireEvent.click(button);
    await screen.findByText('78.3%');

    fireEvent.click(button);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('78.3%')).not.toBeInTheDocument();
  });

  it('sends the hours value from the input when submitted', async () => {
    mockedFetch.mockResolvedValueOnce({ ...winterWindow, averageCleanEnergyPercentage: 50 });

    render(<ChargingWindow />);
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith(4, expect.any(AbortSignal)));
  });

  it('shows a loading state on the button while searching', async () => {
    mockedFetch.mockReturnValueOnce(new Promise(() => {}));

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    expect(await screen.findByRole('button', { name: /searching/i })).toBeDisabled();
  });

  it.each(['0', '7', '-1', '3.5', ''])('does not send a request for the invalid value "%s"', value => {
    render(<ChargingWindow />);
    fireEvent.change(screen.getByLabelText(/charging duration/i), { target: { value } });

    expect(screen.getByRole('button', { name: /find window/i })).toBeDisabled();
    expect(screen.getByText(/whole number of hours from 1 to 6/i)).toBeInTheDocument();
    fireEvent.submit(screen.getByLabelText(/charging duration/i));
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});
