import { useState } from 'react';
import { describeError } from '../i18n/describeError';
import { useI18n } from '../i18n/I18nContext';
import { downloadCsv, toCsv } from '../lib/csv';
import { isMine } from '../lib/reservations';
import { formatUkDateTime } from '../lib/time';
import type { Reservation } from '../types';
import ErrorMessage from './ErrorMessage';

interface Props {
  reservations: Reservation[];
  driverName: string;
  onCancel: (id: number) => Promise<boolean>;
  cancelling: boolean;
  cancelError: Error | null;
}

export default function ReservationList({ reservations, driverName, onCancel, cancelling, cancelError }: Props) {
  const { t, locale } = useI18n();
  const [onlyMine, setOnlyMine] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const now = Date.now();
  const visible = reservations
    .filter(r => showPast || new Date(r.endTime).getTime() > now)
    .filter(r => !onlyMine || isMine(r, driverName))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const confirmCancel = async (id: number) => {
    await onCancel(id);
    setConfirmingId(null);
  };

  return (
    <section className="card" aria-labelledby="reservations-heading">
      <div className="card-header">
        <h3 id="reservations-heading">{t('list.title')}</h3>
        <button
          type="button"
          className="ghost-button"
          disabled={visible.length === 0}
          onClick={() => downloadCsv('reservations.csv', toCsv(visible))}
        >
          {t('list.exportCsv')}
        </button>
      </div>

      <div className="filters">
        <label>
          <input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} />
          {t('list.onlyMine')}
        </label>
        <label>
          <input type="checkbox" checked={showPast} onChange={e => setShowPast(e.target.checked)} />
          {t('list.showPast')}
        </label>
      </div>

      {cancelError && <ErrorMessage message={describeError(cancelError, t)} />}

      {visible.length === 0 ? (
        <p className="empty-state">{onlyMine && driverName.trim() === '' ? t('list.emptyNoName') : t('list.empty')}</p>
      ) : (
        <table className="reservation-table">
          <thead>
            <tr>
              <th scope="col">{t('list.charger')}</th>
              <th scope="col">{t('list.start')}</th>
              <th scope="col">{t('list.end')}</th>
              <th scope="col">{t('list.driver')}</th>
              <th scope="col">
                <span className="visually-hidden">{t('list.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map(reservation => {
              const ended = new Date(reservation.endTime).getTime() <= now;
              return (
                <tr key={reservation.id} className={ended ? 'is-past' : undefined}>
                  <td data-label={t('list.charger')}>{reservation.chargerName}</td>
                  <td data-label={t('list.start')}>{formatUkDateTime(reservation.startTime, locale)}</td>
                  <td data-label={t('list.end')}>{formatUkDateTime(reservation.endTime, locale)}</td>
                  <td data-label={t('list.driver')}>
                    {reservation.driverName}
                    {isMine(reservation, driverName) && <span className="badge">{t('list.you')}</span>}
                  </td>
                  <td className="actions">
                    {!ended &&
                      (confirmingId === reservation.id ? (
                        <>
                          <button
                            type="button"
                            className="danger-button"
                            disabled={cancelling}
                            onClick={() => void confirmCancel(reservation.id)}
                          >
                            {t('list.confirmCancel')}
                          </button>
                          <button type="button" className="ghost-button" onClick={() => setConfirmingId(null)}>
                            {t('list.keep')}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ghost-button"
                          aria-label={t('list.cancelAria', {
                            charger: reservation.chargerName,
                            start: formatUkDateTime(reservation.startTime, locale),
                          })}
                          onClick={() => setConfirmingId(reservation.id)}
                        >
                          {t('list.cancel')}
                        </button>
                      ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
