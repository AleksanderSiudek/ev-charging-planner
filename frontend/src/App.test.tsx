import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import App from './App';
import { fetchChargers, fetchChargingWindow, fetchEnergyMix, fetchReservations } from './api';
import { chargers } from './test/fixtures';
import { renderWithProviders } from './test/renderWithProviders';

vi.mock('./api', async importOriginal => ({
  ...(await importOriginal<typeof import('./api')>()),
  fetchEnergyMix: vi.fn(),
  fetchChargingWindow: vi.fn(),
  fetchChargers: vi.fn(),
  fetchReservations: vi.fn(),
}));

vi.mock('react-chartjs-2', () => ({
  Pie: () => <div data-testid="pie-chart" />,
  Bar: () => <div data-testid="bar-chart" />,
}));

const days = [
  { date: '2024-01-15', fuelAverages: { wind: 60 }, cleanEnergyPercentage: 60 },
  { date: '2024-01-16', fuelAverages: { wind: 40 }, cleanEnergyPercentage: 40 },
];

describe('App', () => {
  beforeEach(() => {
    vi.mocked(fetchEnergyMix).mockReset().mockResolvedValue(days);
    vi.mocked(fetchChargingWindow).mockReset();
    vi.mocked(fetchChargers).mockReset().mockResolvedValue(chargers);
    vi.mocked(fetchReservations).mockReset().mockResolvedValue([]);
  });

  it('opens on the energy mix', async () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('link', { name: 'Energy mix' })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(screen.getAllByTestId('pie-chart')).toHaveLength(2));
  });

  it('switches between the three sections, keeping the address in sync', async () => {
    renderWithProviders(<App />);

    fireEvent.click(screen.getByRole('link', { name: 'Best charging window' }));
    expect(await screen.findByRole('heading', { name: 'Best charging window', level: 2 })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/window');
    expect(screen.getByRole('link', { name: 'Best charging window' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('link', { name: 'Reservations' }));
    expect(await screen.findByRole('heading', { name: 'Charger reservations' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/reservations');
  });

  it('opens the section named in the address', async () => {
    window.location.hash = '#/reservations';

    renderWithProviders(<App />);

    expect(await screen.findByRole('heading', { name: 'Charger reservations' })).toBeInTheDocument();
  });

  it('falls back to the energy mix for an unknown address', async () => {
    window.location.hash = '#/nope';

    renderWithProviders(<App />);

    expect(screen.getByRole('link', { name: 'Energy mix' })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(screen.getAllByTestId('pie-chart')).toHaveLength(2));
  });

  it('reserves the best charging window: jumps to the form with the window pre-filled', async () => {
    vi.mocked(fetchChargingWindow).mockResolvedValueOnce({
      startDateTime: '2030-07-16T14:00:00Z', // 15:00 BST
      endDateTime: '2030-07-16T17:00:00Z',
      averageCleanEnergyPercentage: 81.2,
    });
    renderWithProviders(<App />);

    fireEvent.click(screen.getByRole('link', { name: 'Best charging window' }));
    fireEvent.change(await screen.findByLabelText(/charging duration/i), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find window' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reserve this window' }));

    expect(await screen.findByRole('heading', { name: 'New reservation' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/reservations');
    expect(screen.getByLabelText('Start')).toHaveValue('2030-07-16T15:00');
    expect(screen.getByLabelText('Duration')).toHaveValue('3');
  });

  it('does not pre-fill the reservation form again on a later visit', async () => {
    vi.mocked(fetchChargingWindow).mockResolvedValueOnce({
      startDateTime: '2030-07-16T14:00:00Z',
      endDateTime: '2030-07-16T17:00:00Z',
      averageCleanEnergyPercentage: 81.2,
    });
    renderWithProviders(<App />);
    fireEvent.click(screen.getByRole('link', { name: 'Best charging window' }));
    fireEvent.change(await screen.findByLabelText(/charging duration/i), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Find window' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Reserve this window' }));
    expect(await screen.findByLabelText('Start')).toHaveValue('2030-07-16T15:00');

    fireEvent.click(screen.getByRole('link', { name: 'Energy mix' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Reservations' }));

    expect(await screen.findByLabelText('Start')).not.toHaveValue('2030-07-16T15:00');
  });

  describe('theme', () => {
    it('switches between dark and light and remembers the choice', () => {
      localStorage.setItem('theme', 'dark');
      renderWithProviders(<App />);
      expect(document.documentElement.dataset.theme).toBe('dark');

      fireEvent.click(screen.getByRole('button', { name: 'Light mode' }));

      expect(document.documentElement.dataset.theme).toBe('light');
      expect(localStorage.getItem('theme')).toBe('light');
      expect(screen.getByRole('button', { name: 'Dark mode' })).toBeInTheDocument();
    });

    it('starts from a remembered choice', () => {
      localStorage.setItem('theme', 'light');

      renderWithProviders(<App />);

      expect(document.documentElement.dataset.theme).toBe('light');
    });

    it("follows the system preference when nothing is remembered", () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('light'), media: query }));

      renderWithProviders(<App />);

      expect(document.documentElement.dataset.theme).toBe('light');
      vi.unstubAllGlobals();
    });
  });

  describe('language', () => {
    it('switches to Polish and back, updating the page language', async () => {
      renderWithProviders(<App />);

      fireEvent.click(screen.getByRole('button', { name: 'PL' }));

      expect(screen.getByRole('link', { name: 'Miks energetyczny' })).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('pl');
      expect(localStorage.getItem('language')).toBe('pl');
      expect(await screen.findByText('Najczystszy dzień')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'EN' }));

      expect(screen.getByRole('link', { name: 'Energy mix' })).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('en');
    });

    it('starts in the remembered language', () => {
      renderWithProviders(<App />, { language: 'pl' });

      expect(screen.getByRole('link', { name: 'Rezerwacje' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'PL' })).toHaveAttribute('aria-pressed', 'true');
    });
  });
});
