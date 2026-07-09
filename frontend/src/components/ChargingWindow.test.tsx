import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ChargingWindow from './ChargingWindow';
import { fetchChargingWindow } from '../api';

vi.mock('../api', () => ({
  fetchChargingWindow: vi.fn(),
}));

const mockedFetch = vi.mocked(fetchChargingWindow);

describe('ChargingWindow', () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it('renders the result after a successful search', async () => {
    mockedFetch.mockResolvedValueOnce({
      startDateTime: '2024-01-15T14:00Z',
      endDateTime: '2024-01-15T16:00Z',
      averageCleanEnergyPercentage: 78.3,
    });

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    await waitFor(() => {
      expect(screen.getByText('78.3%')).toBeInTheDocument();
    });
    expect(mockedFetch).toHaveBeenCalledWith(2);
  });

  it('shows an error message when the request fails', async () => {
    mockedFetch.mockRejectedValueOnce(new Error('HTTP 400: Bad Request'));

    render(<ChargingWindow />);
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    await waitFor(() => {
      expect(screen.getByText('HTTP 400: Bad Request')).toBeInTheDocument();
    });
  });

  it('sends the hours value from the input when submitted', async () => {
    mockedFetch.mockResolvedValueOnce({
      startDateTime: '2024-01-15T14:00Z',
      endDateTime: '2024-01-15T16:00Z',
      averageCleanEnergyPercentage: 50,
    });

    render(<ChargingWindow />);
    const input = screen.getByLabelText(/charging duration/i);
    fireEvent.change(input, { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: /find window/i }));

    await waitFor(() => expect(mockedFetch).toHaveBeenCalledWith(4));
  });
});
