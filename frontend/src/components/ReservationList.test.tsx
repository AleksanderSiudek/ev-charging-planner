import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import ReservationList from './ReservationList';
import { ApiError } from '../api';
import { downloadCsv } from '../lib/csv';
import { reservation } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

vi.mock('../lib/csv', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/csv')>()),
  downloadCsv: vi.fn(),
}));

const past = reservation(1, '2024-01-15T08:00:00Z', '2024-01-15T10:00:00Z', { driverName: 'Pat', chargerName: 'Charger A1' });
const mine = reservation(2, '2024-01-15T14:00:00Z', '2024-01-15T16:00:00Z', { driverName: 'alex driver', chargerName: 'Charger B2' });
const other = reservation(3, '2024-01-15T13:00:00Z', '2024-01-15T14:00:00Z', { driverName: 'Sam', chargerName: 'Charger A1' });

function props(overrides: Partial<React.ComponentProps<typeof ReservationList>> = {}) {
  return {
    reservations: [past, mine, other],
    driverName: 'Alex Driver',
    onCancel: vi.fn().mockResolvedValue(true),
    cancelling: false,
    cancelError: null,
    ...overrides,
  };
}

const bodyRows = () => screen.getAllByRole('row').slice(1);

describe('ReservationList', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
    vi.mocked(downloadCsv).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows upcoming reservations in chronological order and hides past ones', () => {
    renderWithProviders(<ReservationList {...props()} />);

    const rows = bodyRows();
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Sam');
    expect(rows[1]).toHaveTextContent('alex driver');
    expect(screen.queryByText('Pat')).not.toBeInTheDocument();
  });

  it('shows times in UK time', () => {
    renderWithProviders(<ReservationList {...props({ reservations: [mine] })} />);

    expect(screen.getByText('Mon 15 Jan, 14:00 GMT')).toBeInTheDocument();
  });

  it('can include past reservations, which cannot be cancelled', () => {
    renderWithProviders(<ReservationList {...props()} />);

    fireEvent.click(screen.getByLabelText('Show past'));

    const rows = bodyRows();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Pat');
    expect(within(rows[0]).queryByRole('button')).not.toBeInTheDocument();
  });

  it('marks my reservations, ignoring case', () => {
    renderWithProviders(<ReservationList {...props()} />);

    expect(within(bodyRows()[1]).getByText('You')).toBeInTheDocument();
    expect(within(bodyRows()[0]).queryByText('You')).not.toBeInTheDocument();
  });

  it('can show only my reservations', () => {
    renderWithProviders(<ReservationList {...props()} />);

    fireEvent.click(screen.getByLabelText('Only mine'));

    expect(bodyRows()).toHaveLength(1);
    expect(screen.queryByText('Sam')).not.toBeInTheDocument();
  });

  it('asks for a name when "only mine" is on but no name is known', () => {
    renderWithProviders(<ReservationList {...props({ driverName: '' })} />);

    fireEvent.click(screen.getByLabelText('Only mine'));

    expect(screen.getByText('Enter your name in the form to see your reservations.')).toBeInTheDocument();
  });

  it('shows an empty state', () => {
    renderWithProviders(<ReservationList {...props({ reservations: [] })} />);

    expect(screen.getByText('No reservations to show.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeDisabled();
  });

  it('asks for confirmation before cancelling, and lets the user back out', () => {
    const p = props();
    renderWithProviders(<ReservationList {...p} />);

    fireEvent.click(screen.getByRole('button', { name: /cancel reservation of Charger B2/i }));
    expect(screen.getByRole('button', { name: 'Yes, cancel' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Keep' }));

    expect(screen.queryByRole('button', { name: 'Yes, cancel' })).not.toBeInTheDocument();
    expect(p.onCancel).not.toHaveBeenCalled();
  });

  it('cancels the chosen reservation once confirmed', async () => {
    const p = props();
    renderWithProviders(<ReservationList {...p} />);

    fireEvent.click(screen.getByRole('button', { name: /cancel reservation of Charger B2/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }));

    await waitFor(() => expect(p.onCancel).toHaveBeenCalledWith(2));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Yes, cancel' })).not.toBeInTheDocument());
  });

  it('shows why cancelling failed', () => {
    renderWithProviders(<ReservationList {...props({ cancelError: new ApiError('', 404, 'NOT_FOUND') })} />);

    expect(screen.getByRole('alert')).toHaveTextContent(/no longer exists/i);
  });

  it('exports exactly the reservations that are shown', () => {
    renderWithProviders(<ReservationList {...props()} />);
    fireEvent.click(screen.getByLabelText('Only mine'));

    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));

    expect(downloadCsv).toHaveBeenCalledTimes(1);
    const [filename, content] = vi.mocked(downloadCsv).mock.calls[0];
    expect(filename).toBe('reservations.csv');
    expect(content).toContain('alex driver');
    expect(content).not.toContain('Sam');
    expect(content).not.toContain('Pat');
  });

  it('is available in Polish', () => {
    renderWithProviders(<ReservationList {...props()} />, { language: 'pl' });

    expect(screen.getByRole('heading', { name: 'Rezerwacje' })).toBeInTheDocument();
    expect(screen.getByLabelText('Tylko moje')).toBeInTheDocument();
  });
});
