import { useId, useState } from 'react';
import {
  DEFAULT_CHARGING_HOURS,
  MAX_CHARGING_HOURS,
  MAX_DRIVER_NAME_LENGTH,
  MIN_CHARGING_HOURS,
  SLOT_MINUTES,
} from '../constants';
import { describeError } from '../i18n/describeError';
import { useI18n } from '../i18n/I18nContext';
import { defaultStartLocal, formatUkDateTime, isoToUkLocalInput, ukLocalToIso } from '../lib/time';
import { validateReservation } from '../lib/validateReservation';
import type { ReservationErrors } from '../lib/validateReservation';
import type { Charger, CreateReservationRequest, ReservationDraft } from '../types';
import ErrorMessage from './ErrorMessage';

const HOUR_OPTIONS = Array.from(
  { length: MAX_CHARGING_HOURS - MIN_CHARGING_HOURS + 1 },
  (_, i) => MIN_CHARGING_HOURS + i,
);

interface Props {
  chargers: Charger[];
  draft: ReservationDraft | null;
  driverName: string;
  onDriverNameChange: (name: string) => void;
  submitting: boolean;
  submitError: Error | null;
  onSubmit: (request: CreateReservationRequest) => Promise<boolean>;
}

export default function ReservationForm({
  chargers,
  draft,
  driverName,
  onDriverNameChange,
  submitting,
  submitError,
  onSubmit,
}: Props) {
  const { t, locale } = useI18n();
  const idPrefix = useId();
  const [chargerId, setChargerId] = useState(String(chargers[0]?.id ?? ''));
  const [start, setStart] = useState(() => (draft ? isoToUkLocalInput(draft.startTime) : defaultStartLocal()));
  const [hours, setHours] = useState(draft?.hours ?? DEFAULT_CHARGING_HOURS);
  const [errors, setErrors] = useState<ReservationErrors>({});
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const found = validateReservation({ chargerId, start, hours, driverName });
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const startTime = ukLocalToIso(start);
    const created = await onSubmit({
      chargerId: Number(chargerId),
      startTime,
      durationHours: hours,
      driverName: driverName.trim(),
    });
    if (created) {
      const chargerName = chargers.find(c => c.id === Number(chargerId))?.name ?? '';
      setConfirmation(t('form.created', { charger: chargerName, start: formatUkDateTime(startTime, locale) }));
    }
  };

  const fieldId = (name: string) => `${idPrefix}-${name}`;
  const errorText = (field: keyof ReservationErrors) => {
    const code = errors[field];
    return code ? t(`validation.${code}`, { min: MIN_CHARGING_HOURS, max: MAX_CHARGING_HOURS, length: MAX_DRIVER_NAME_LENGTH }) : null;
  };

  const describedBy = (field: keyof ReservationErrors) => (errors[field] ? `${fieldId(field)}-error` : undefined);

  return (
    <form className="card form-grid" onSubmit={handleSubmit} noValidate aria-labelledby={fieldId('title')}>
      <h3 id={fieldId('title')}>{t('form.title')}</h3>

      <div className="field">
        <label htmlFor={fieldId('charger')}>{t('form.charger')}</label>
        <select
          id={fieldId('charger')}
          value={chargerId}
          onChange={e => {
            setChargerId(e.target.value);
            setConfirmation(null);
          }}
          aria-invalid={Boolean(errors.chargerId)}
          aria-describedby={describedBy('chargerId')}
        >
          {chargers.map(charger => (
            <option key={charger.id} value={charger.id}>
              {charger.name} — {charger.location}
            </option>
          ))}
        </select>
        {errors.chargerId && <p id={`${fieldId('chargerId')}-error`} className="field-error">{errorText('chargerId')}</p>}
      </div>

      <div className="field">
        <label htmlFor={fieldId('start')}>{t('form.start')}</label>
        <input
          id={fieldId('start')}
          type="datetime-local"
          step={SLOT_MINUTES * 60}
          value={start}
          onChange={e => {
            setStart(e.target.value);
            setConfirmation(null);
          }}
          aria-invalid={Boolean(errors.start)}
          aria-describedby={`${fieldId('start')}-hint${errors.start ? ` ${fieldId('start')}-error` : ''}`}
        />
        <p id={`${fieldId('start')}-hint`} className="field-hint">{t('form.ukTimeHint')}</p>
        {errors.start && <p id={`${fieldId('start')}-error`} className="field-error">{errorText('start')}</p>}
      </div>

      <div className="field">
        <label htmlFor={fieldId('hours')}>{t('form.duration')}</label>
        <select
          id={fieldId('hours')}
          value={hours}
          onChange={e => {
            setHours(Number(e.target.value));
            setConfirmation(null);
          }}
          aria-invalid={Boolean(errors.hours)}
          aria-describedby={describedBy('hours')}
        >
          {HOUR_OPTIONS.map(option => (
            <option key={option} value={option}>
              {t('form.hours', { count: option })}
            </option>
          ))}
        </select>
        {errors.hours && <p id={`${fieldId('hours')}-error`} className="field-error">{errorText('hours')}</p>}
      </div>

      <div className="field">
        <label htmlFor={fieldId('driver')}>{t('form.driver')}</label>
        <input
          id={fieldId('driver')}
          type="text"
          value={driverName}
          maxLength={MAX_DRIVER_NAME_LENGTH}
          autoComplete="name"
          onChange={e => {
            setConfirmation(null);
            onDriverNameChange(e.target.value);
          }}
          aria-invalid={Boolean(errors.driverName)}
          aria-describedby={describedBy('driverName')}
        />
        {errors.driverName && <p id={`${fieldId('driverName')}-error`} className="field-error">{errorText('driverName')}</p>}
      </div>

      <button type="submit" className="primary-button" disabled={submitting}>
        {submitting && <span className="spinner" aria-hidden="true" />}
        {submitting ? t('form.submitting') : t('form.submit')}
      </button>

      {submitError && <ErrorMessage message={describeError(submitError, t)} />}
      {confirmation && (
        <p className="success-box" role="status">
          {confirmation}
        </p>
      )}
    </form>
  );
}
