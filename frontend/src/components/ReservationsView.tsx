import { useChargers } from '../hooks/useChargers';
import { usePersistentState } from '../hooks/usePersistentState';
import { useReservations } from '../hooks/useReservations';
import { describeError } from '../i18n/describeError';
import { useI18n } from '../i18n/I18nContext';
import type { ReservationDraft } from '../types';
import ErrorMessage from './ErrorMessage';
import LoadingBlock from './LoadingBlock';
import ReservationForm from './ReservationForm';
import ReservationList from './ReservationList';
import WeekCalendar from './WeekCalendar';

export default function ReservationsView({ draft }: { draft: ReservationDraft | null }) {
  const { t } = useI18n();
  const chargers = useChargers();
  const reservations = useReservations();
  const [driverName, setDriverName] = usePersistentState('driverName', '');

  if (chargers.loading) return <LoadingBlock label={t('reservations.loading')} height={320} />;
  if (chargers.error) return <ErrorMessage message={describeError(chargers.error, t)} onRetry={chargers.retry} />;

  const chargerList = chargers.chargers ?? [];

  return (
    <section aria-labelledby="reservations-view-heading" className="stack">
      <div>
        <h2 id="reservations-view-heading">{t('reservations.title')}</h2>
        <p className="section-desc">{t('reservations.description')}</p>
      </div>

      <div className="reservations-layout">
        <ReservationForm
          key={draft?.id ?? 'no-draft'}
          chargers={chargerList}
          draft={draft}
          driverName={driverName}
          onDriverNameChange={setDriverName}
          submitting={reservations.creating}
          submitError={reservations.createError}
          onSubmit={reservations.create}
        />

        <div className="stack">
          {reservations.loading ? (
            <LoadingBlock label={t('reservations.loading')} height={240} />
          ) : reservations.loadError ? (
            <ErrorMessage message={describeError(reservations.loadError, t)} onRetry={reservations.reload} />
          ) : (
            <>
              <WeekCalendar
                reservations={reservations.reservations ?? []}
                chargers={chargerList}
                driverName={driverName}
              />
              <ReservationList
                reservations={reservations.reservations ?? []}
                driverName={driverName}
                onCancel={reservations.cancel}
                cancelling={reservations.cancelling}
                cancelError={reservations.cancelError}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
