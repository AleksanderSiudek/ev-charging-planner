import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import WeekCalendar from './WeekCalendar';
import { chargers, reservation } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

// Wednesday 17 January 2024: the visible week is Monday 15 - Sunday 21 January.
const wednesday = reservation(1, '2024-01-17T15:00:00Z', '2024-01-17T17:00:00Z', { driverName: 'Alex' });
const overMidnight = reservation(2, '2024-01-19T23:00:00Z', '2024-01-20T01:00:00Z', {
  chargerId: 2,
  chargerName: 'Charger B2',
  driverName: 'Sam',
});
const nextWeek = reservation(3, '2024-01-22T10:00:00Z', '2024-01-22T11:00:00Z', { driverName: 'Pat' });

const day = (name: RegExp) => screen.getByRole('list', { name });

function renderCalendar(driverName = 'Alex') {
  return renderWithProviders(
    <WeekCalendar reservations={[wednesday, overMidnight, nextWeek]} chargers={chargers} driverName={driverName} />,
  );
}

describe('WeekCalendar', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2024-01-17T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts on the week containing today, Monday to Sunday', () => {
    renderCalendar();

    expect(screen.getByText('15 Jan – 21 Jan 2024')).toBeInTheDocument();
    expect(day(/Monday.*15 January/)).toBeInTheDocument();
    expect(day(/Sunday.*21 January/)).toBeInTheDocument();
  });

  it('places a reservation in its day column, positioned by its time', () => {
    renderCalendar();

    const event = within(day(/Wednesday.*17 January/)).getByText('Charger A1').closest('li')!;
    expect(event).toHaveTextContent('Alex');
    expect(event.style.top).toBe('62.5%'); // 15:00 = 900 of 1440 minutes
    expect(event).toHaveAttribute('title', expect.stringContaining('15:00–17:00'));
  });

  it('shows a reservation that crosses midnight on both days', () => {
    renderCalendar();

    expect(within(day(/Friday.*19 January/)).getByText('Charger B2')).toBeInTheDocument();
    expect(within(day(/Saturday.*20 January/)).getByText('Charger B2')).toBeInTheDocument();
  });

  it('does not show reservations from other weeks', () => {
    renderCalendar();

    expect(screen.queryByText('Pat')).not.toBeInTheDocument();
  });

  it('moves between weeks', () => {
    renderCalendar();

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByText('22 Jan – 28 Jan 2024')).toBeInTheDocument();
    expect(screen.getByText('Pat')).toBeInTheDocument();
    expect(screen.queryByText('Alex')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    expect(screen.getByText('8 Jan – 14 Jan 2024')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'This week' }));
    expect(screen.getByText('15 Jan – 21 Jan 2024')).toBeInTheDocument();
  });

  it('can be filtered to one charger', () => {
    renderCalendar();

    fireEvent.change(screen.getByLabelText('Filter by charger'), { target: { value: '2' } });

    expect(screen.queryByText('Alex')).not.toBeInTheDocument();
    expect(within(day(/Friday.*19 January/)).getByText('Charger B2')).toBeInTheDocument();
  });

  it('highlights my own reservations', () => {
    renderCalendar('alex');

    const mine = within(day(/Wednesday.*17 January/)).getByText('Charger A1').closest('li')!;
    const others = within(day(/Friday.*19 January/)).getByText('Charger B2').closest('li')!;
    expect(mine).toHaveClass('is-mine');
    expect(others).not.toHaveClass('is-mine');
  });

  it('gives each charger its own colour and lists them in a legend', () => {
    renderCalendar();

    const legend = screen.getByRole('list', { name: 'Chargers' });
    expect(within(legend).getAllByRole('listitem')).toHaveLength(3);
    expect(within(day(/Wednesday.*17 January/)).getByText('Charger A1').closest('li')).toHaveClass('charger-color-0');
    expect(within(day(/Friday.*19 January/)).getByText('Charger B2').closest('li')).toHaveClass('charger-color-1');
  });

  it('puts overlapping reservations side by side', () => {
    const clash = reservation(4, '2024-01-17T16:00:00Z', '2024-01-17T18:00:00Z', {
      chargerId: 3,
      chargerName: 'Charger C3',
      driverName: 'Jo',
    });
    renderWithProviders(<WeekCalendar reservations={[wednesday, clash]} chargers={chargers} driverName="" />);

    const first = within(day(/Wednesday.*17 January/)).getByText('Charger A1').closest('li')!;
    const second = within(day(/Wednesday.*17 January/)).getByText('Charger C3').closest('li')!;
    expect([first.style.width, second.style.width]).toEqual(['50%', '50%']);
    expect([first.style.left, second.style.left]).toEqual(['0%', '50%']);
  });

  it('is available in Polish', () => {
    renderWithProviders(<WeekCalendar reservations={[]} chargers={chargers} driverName="" />, { language: 'pl' });

    expect(screen.getByRole('heading', { name: 'Kalendarz' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Następny tydzień' })).toBeInTheDocument();
  });
});
