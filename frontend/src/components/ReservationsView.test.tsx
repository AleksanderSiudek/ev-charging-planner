import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import ReservationsView from './ReservationsView';
import { ApiError, cancelReservation, createReservation, fetchChargers, fetchReservations } from '../api';
import { chargers, reservation } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

vi.mock('../api', async importOriginal => ({
  ...(await importOriginal<typeof import('../api')>()),
  fetchChargers: vi.fn(),
  fetchReservations: vi.fn(),
  createReservation: vi.fn(),
  cancelReservation: vi.fn(),
}));

const mockedChargers = vi.mocked(fetchChargers);
const mockedList = vi.mocked(fetchReservations);
const mockedCreate = vi.mocked(createReservation);
const mockedCancel = vi.mocked(cancelReservation);

// Real "now" is used here, so everything is placed in the near future.
const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const existing = reservation(1, inHours(30), inHours(32), { driverName: 'Sam', chargerName: 'Charger B2', chargerId: 2 });

const nameField = () => screen.getByLabelText('Your name');
const reserve = () => fireEvent.click(screen.getByRole('button', { name: 'Reserve' }));

describe('ReservationsView', () => {
  beforeEach(() => {
    mockedChargers.mockReset().mockResolvedValue(chargers);
    mockedList.mockReset().mockResolvedValue([existing]);
    mockedCreate.mockReset();
    mockedCancel.mockReset();
  });

  it('shows the form, the calendar and the list once the data has loaded', async () => {
    renderWithProviders(<ReservationsView draft={null} />);

    expect(screen.getByRole('status', { name: /loading reservations/i })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'New reservation' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Calendar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reservations', level: 3 })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveTextContent('Sam');
  });

  it('creates a reservation and reloads the list', async () => {
    mockedCreate.mockResolvedValueOnce(reservation(2, inHours(5), inHours(7)));
    mockedList.mockResolvedValueOnce([existing]).mockResolvedValueOnce([
      existing,
      reservation(2, inHours(5), inHours(7), { driverName: 'Alex' }),
    ]);
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    fireEvent.change(nameField(), { target: { value: 'Alex' } });
    reserve();

    await waitFor(() =>
      expect(mockedCreate).toHaveBeenCalledWith(
        expect.objectContaining({ chargerId: 1, durationHours: 2, driverName: 'Alex' }),
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(/Reserved Charger A1/);
    await waitFor(() => expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3));
    expect(mockedList).toHaveBeenCalledTimes(2);
  });

  it('remembers the driver name for next time', async () => {
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    fireEvent.change(nameField(), { target: { value: 'Alex' } });

    expect(localStorage.getItem('driverName')).toBe('Alex');
  });

  it('tells the user when the slot is already taken, and does not reload the list', async () => {
    mockedCreate.mockRejectedValueOnce(new ApiError('The charger is already reserved in that time range', 409, 'SLOT_TAKEN'));
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    fireEvent.change(nameField(), { target: { value: 'Alex' } });
    reserve();

    expect(await screen.findByRole('alert')).toHaveTextContent(/already booked/i);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(mockedList).toHaveBeenCalledTimes(1);
  });

  it('does not call the backend when the form is invalid', async () => {
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    reserve(); // no name entered

    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('cancels a reservation after confirmation and reloads the list', async () => {
    mockedCancel.mockResolvedValueOnce(undefined);
    mockedList.mockResolvedValueOnce([existing]).mockResolvedValueOnce([]);
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: /cancel reservation of Charger B2/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => expect(mockedCancel).toHaveBeenCalledWith(1, expect.any(AbortSignal)));
    expect(await screen.findByText('No reservations to show.')).toBeInTheDocument();
  });

  it('shows why a cancellation failed, and still reloads the list', async () => {
    mockedCancel.mockRejectedValueOnce(new ApiError('Reservation not found', 404, 'NOT_FOUND'));
    renderWithProviders(<ReservationsView draft={null} />);
    await screen.findByRole('table');

    fireEvent.click(screen.getByRole('button', { name: /cancel reservation of Charger B2/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer exists/i);
    await waitFor(() => expect(mockedList).toHaveBeenCalledTimes(2));
  });

  it('pre-fills the form from a draft, such as the best charging window', async () => {
    const draft = { id: 1, startTime: '2030-07-16T14:00:00Z', hours: 5 };

    renderWithProviders(<ReservationsView draft={draft} />);

    expect(await screen.findByLabelText('Start')).toHaveValue('2030-07-16T15:00');
    expect(screen.getByLabelText('Duration')).toHaveValue('5');
  });

  it('offers a retry when the chargers cannot be loaded', async () => {
    mockedChargers.mockRejectedValueOnce(new ApiError('', 0));
    renderWithProviders(<ReservationsView draft={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/can't reach the server/i);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('heading', { name: 'New reservation' })).toBeInTheDocument();
    expect(mockedChargers).toHaveBeenCalledTimes(2);
  });

  it('keeps the form usable and offers a retry when the reservations cannot be loaded', async () => {
    mockedList.mockRejectedValueOnce(new ApiError('', 503));
    renderWithProviders(<ReservationsView draft={null} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/temporarily unavailable/i);
    expect(screen.getByRole('heading', { name: 'New reservation' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
