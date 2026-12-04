import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import ReservationForm from './ReservationForm';
import { ApiError } from '../api';
import { chargers } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

// 08:00 UTC in July = 09:00 BST
const NOW = '2024-07-15T08:00:00Z';

function props(overrides: Partial<React.ComponentProps<typeof ReservationForm>> = {}) {
  return {
    chargers,
    draft: null,
    driverName: 'Alex Driver',
    onDriverNameChange: vi.fn(),
    submitting: false,
    submitError: null,
    onSubmit: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

const reserve = () => fireEvent.click(screen.getByRole('button', { name: 'Reserve' }));

describe('ReservationForm', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(NOW));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists the chargers with their locations', () => {
    renderWithProviders(<ReservationForm {...props()} />);

    expect(screen.getByRole('option', { name: 'Charger A1 — Kings Cross, London' })).toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: /Charger/ })).toHaveLength(3);
  });

  it('suggests the next free half hour, in UK time, with 2 hours selected', () => {
    vi.setSystemTime(new Date('2024-07-15T08:07:00Z')); // 09:07 BST

    renderWithProviders(<ReservationForm {...props()} />);

    expect(screen.getByLabelText('Start')).toHaveValue('2024-07-15T09:30');
    expect(screen.getByLabelText('Duration')).toHaveValue('2');
  });

  it('sends the chosen values, converting the UK start time to UTC', async () => {
    const p = props({ driverName: '  Alex Driver ' });
    renderWithProviders(<ReservationForm {...p} />);

    fireEvent.change(screen.getByLabelText('Charger'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '2024-07-15T15:00' } });
    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '3' } });
    reserve();

    await waitFor(() =>
      expect(p.onSubmit).toHaveBeenCalledWith({
        chargerId: 2,
        startTime: '2024-07-15T14:00:00.000Z',
        durationHours: 3,
        driverName: 'Alex Driver',
      }),
    );
  });

  it('does not submit and explains what is wrong when the form is invalid', () => {
    const p = props({ driverName: '' });
    renderWithProviders(<ReservationForm {...p} />);

    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '2024-07-15T08:30' } }); // 07:30 UTC, past
    reserve();

    expect(screen.getByText('Enter your name.')).toBeInTheDocument();
    expect(screen.getByText("The start time can't be in the past.")).toBeInTheDocument();
    expect(screen.getByLabelText('Your name')).toHaveAttribute('aria-invalid', 'true');
    expect(p.onSubmit).not.toHaveBeenCalled();
  });

  it('remembers the driver name through the parent', () => {
    const p = props({ driverName: '' });
    renderWithProviders(<ReservationForm {...p} />);

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Sam' } });

    expect(p.onDriverNameChange).toHaveBeenCalledWith('Sam');
  });

  it('confirms a successful reservation, and clears the confirmation when the form is edited', async () => {
    renderWithProviders(<ReservationForm {...props()} />);

    fireEvent.change(screen.getByLabelText('Start'), { target: { value: '2024-07-15T15:00' } });
    reserve();

    expect(await screen.findByRole('status')).toHaveTextContent('Reserved Charger A1 for Mon 15 Jul, 15:00 BST.');

    fireEvent.change(screen.getByLabelText('Duration'), { target: { value: '4' } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows no confirmation when the submit failed', async () => {
    renderWithProviders(<ReservationForm {...props({ onSubmit: vi.fn().mockResolvedValue(false) })} />);

    reserve();

    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  it('shows a clear message when the slot is taken', () => {
    const conflict = new ApiError('The charger is already reserved in that time range', 409, 'SLOT_TAKEN');

    renderWithProviders(<ReservationForm {...props({ submitError: conflict })} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This charger is already booked at that time. Choose another time or another charger.',
    );
  });

  it('disables the button while submitting', () => {
    renderWithProviders(<ReservationForm {...props({ submitting: true })} />);

    expect(screen.getByRole('button', { name: 'Reserving…' })).toBeDisabled();
  });

  it('pre-fills the start and duration from a draft, converting the instant to UK time', () => {
    const draft = { id: 1, startTime: '2024-07-16T14:00:00Z', hours: 4 };

    renderWithProviders(<ReservationForm {...props({ draft })} />);

    expect(screen.getByLabelText('Start')).toHaveValue('2024-07-16T15:00');
    expect(screen.getByLabelText('Duration')).toHaveValue('4');
  });

  it('is available in Polish, including server errors', () => {
    const conflict = new ApiError('The charger is already reserved in that time range', 409, 'SLOT_TAKEN');

    renderWithProviders(<ReservationForm {...props({ submitError: conflict })} />, { language: 'pl' });

    expect(screen.getByLabelText('Ładowarka')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zarezerwuj' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/już zarezerwowana/i);
  });
});
