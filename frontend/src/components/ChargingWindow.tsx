import { useState } from 'react';
import { fetchChargingWindow } from '../api';
import type { ChargingWindowDto } from '../types';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('pl-PL', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  }) + ' UTC';
}

export default function ChargingWindow() {
  const [hours, setHours] = useState(2);
  const [result, setResult] = useState<ChargingWindowDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const data = await fetchChargingWindow(hours);
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd połączenia z API');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="charging-section">
      <h2>Optymalne okno ładowania</h2>
      <p className="section-desc">
        Znajdź przedział czasowy (w ciągu najbliższych 48h) z najwyższym udziałem czystej energii.
      </p>

      <form onSubmit={handleSubmit} className="charging-form">
        <label htmlFor="hours">Czas ładowania (h):</label>
        <input
          id="hours"
          type="number"
          min={1}
          max={6}
          value={hours}
          onChange={e => setHours(Number(e.target.value))}
        />
        <button type="submit" disabled={loading}>
          {loading ? 'Szukam…' : 'Znajdź okno'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {result && (
        <div className="result-card">
          <div className="result-row">
            <span>Start:</span>
            <strong>{formatDateTime(result.startDateTime)}</strong>
          </div>
          <div className="result-row">
            <span>Koniec:</span>
            <strong>{formatDateTime(result.endDateTime)}</strong>
          </div>
          <div className="result-row clean">
            <span>Średnia czysta energia:</span>
            <strong>{result.averageCleanEnergyPercentage.toFixed(1)}%</strong>
          </div>
        </div>
      )}
    </section>
  );
}
