import { useState } from 'react';
import {
  DEFAULT_CHARGING_HOURS,
  MAX_CHARGING_HOURS,
  MIN_CHARGING_HOURS,
  UK_TIME_ZONE,
} from '../constants';
import { useChargingWindow } from '../hooks/useChargingWindow';
import ErrorMessage from './ErrorMessage';

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
    timeZone: UK_TIME_ZONE,
  });
}

function isValidHours(hours: number): boolean {
  return Number.isInteger(hours) && hours >= MIN_CHARGING_HOURS && hours <= MAX_CHARGING_HOURS;
}

export default function ChargingWindow() {
  const [hours, setHours] = useState(DEFAULT_CHARGING_HOURS);
  const { result, loading, error, search } = useChargingWindow();
  const valid = isValidHours(hours);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (valid) void search(hours);
  };

  return (
    <section className="charging-section" aria-busy={loading}>
      <h2>Optimal charging window</h2>
      <p className="section-desc">
        Find the time window (within the next 48h) with the highest share of clean energy.
        Times are shown in UK time.
      </p>

      <form onSubmit={handleSubmit} className="charging-form" noValidate>
        <label htmlFor="hours">Charging duration (h):</label>
        <input
          id="hours"
          type="number"
          min={MIN_CHARGING_HOURS}
          max={MAX_CHARGING_HOURS}
          value={Number.isNaN(hours) ? '' : hours}
          onChange={e => setHours(e.target.valueAsNumber)}
          aria-invalid={!valid}
          aria-describedby={valid ? undefined : 'hours-hint'}
        />
        <button type="submit" disabled={loading || !valid}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? 'Searching…' : 'Find window'}
        </button>
      </form>

      {!valid && (
        <p id="hours-hint" className="field-hint">
          Enter a whole number of hours from {MIN_CHARGING_HOURS} to {MAX_CHARGING_HOURS}.
        </p>
      )}

      {error && <ErrorMessage message={error} />}

      {result && (
        <div className="result-card">
          <div className="result-row">
            <span>Start:</span>
            <strong>{formatDateTime(result.startDateTime)}</strong>
          </div>
          <div className="result-row">
            <span>End:</span>
            <strong>{formatDateTime(result.endDateTime)}</strong>
          </div>
          <div className="result-row clean">
            <span>Average clean energy:</span>
            <strong>{result.averageCleanEnergyPercentage.toFixed(1)}%</strong>
          </div>
        </div>
      )}
    </section>
  );
}
