import { useState } from 'react';
import {
  DEFAULT_CHARGING_HOURS,
  MAX_CHARGING_HOURS,
  MIN_CHARGING_HOURS,
} from '../constants';
import { useChargingWindow } from '../hooks/useChargingWindow';
import { describeError } from '../i18n/describeError';
import { useI18n } from '../i18n/I18nContext';
import { formatUkDateTime } from '../lib/time';
import ErrorMessage from './ErrorMessage';

function isValidHours(hours: number): boolean {
  return Number.isInteger(hours) && hours >= MIN_CHARGING_HOURS && hours <= MAX_CHARGING_HOURS;
}

interface Props {
  onReserve: (window: { startTime: string; hours: number }) => void;
}

export default function ChargingWindow({ onReserve }: Props) {
  const { t, locale } = useI18n();
  const [hours, setHours] = useState(DEFAULT_CHARGING_HOURS);
  const [searchedHours, setSearchedHours] = useState(DEFAULT_CHARGING_HOURS);
  const { result, loading, error, search } = useChargingWindow();
  const valid = isValidHours(hours);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setSearchedHours(hours);
    void search(hours);
  };

  return (
    <section className="card" aria-busy={loading} aria-labelledby="window-heading">
      <h2 id="window-heading">{t('window.title')}</h2>
      <p className="section-desc">{t('window.description')}</p>

      <form onSubmit={handleSubmit} className="inline-form" noValidate>
        <label htmlFor="hours">{t('window.duration')}</label>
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
        <button type="submit" className="primary-button" disabled={loading || !valid}>
          {loading && <span className="spinner" aria-hidden="true" />}
          {loading ? t('window.searching') : t('window.find')}
        </button>
      </form>

      {!valid && (
        <p id="hours-hint" className="field-hint">
          {t('window.hoursHint', { min: MIN_CHARGING_HOURS, max: MAX_CHARGING_HOURS })}
        </p>
      )}

      {error && <ErrorMessage message={describeError(error, t)} />}

      {result && (
        <div className="result-card">
          <div className="result-row">
            <span>{t('window.start')}</span>
            <strong>{formatUkDateTime(result.startDateTime, locale)}</strong>
          </div>
          <div className="result-row">
            <span>{t('window.end')}</span>
            <strong>{formatUkDateTime(result.endDateTime, locale)}</strong>
          </div>
          <div className="result-row clean">
            <span>{t('window.average')}</span>
            <strong>{result.averageCleanEnergyPercentage.toFixed(1)}%</strong>
          </div>
          <button
            type="button"
            className="primary-button result-action"
            onClick={() => onReserve({ startTime: result.startDateTime, hours: searchedHours })}
          >
            {t('window.reserve')}
          </button>
        </div>
      )}
    </section>
  );
}
