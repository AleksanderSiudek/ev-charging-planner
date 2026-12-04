import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { addDays, buildSegments, MINUTES_PER_DAY, mondayOf, weekDays } from '../lib/calendar';
import { isMine } from '../lib/reservations';
import { formatDay, formatUkTime, todayInUk, ukParts } from '../lib/time';
import type { Charger, Reservation } from '../types';

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const CHARGER_COLOR_COUNT = 5;
const LEAD_HOURS = 1;

interface Props {
  reservations: Reservation[];
  chargers: Charger[];
  driverName: string;
}

export default function WeekCalendar({ reservations, chargers, driverName }: Props) {
  const { t, locale } = useI18n();
  const [monday, setMonday] = useState(() => mondayOf(todayInUk()));
  const [chargerFilter, setChargerFilter] = useState('all');
  const scrollRef = useRef<HTMLDivElement>(null);

  const days = useMemo(() => weekDays(monday), [monday]);
  const today = todayInUk();

  const segments = useMemo(
    () =>
      buildSegments(
        reservations.filter(r => chargerFilter === 'all' || String(r.chargerId) === chargerFilter),
        days,
      ),
    [reservations, chargerFilter, days],
  );

  useEffect(() => {
    // Open the view an hour before "now" (not at midnight) so upcoming reservations are visible.
    const container = scrollRef.current;
    if (!container?.scrollTo) return;
    const hourHeight = container.querySelector('.calendar-hour')?.clientHeight ?? 0;
    const hour = Math.max(0, Math.floor(ukParts(Date.now()).minutes / 60) - LEAD_HOURS);
    container.scrollTo({ top: hour * hourHeight });
  }, []);

  const colorOf = (chargerId: number) => {
    const index = chargers.findIndex(c => c.id === chargerId);
    return `charger-color-${(index < 0 ? 0 : index) % CHARGER_COLOR_COUNT}`;
  };

  const weekLabel = `${formatDay(days[0], locale, { day: 'numeric', month: 'short' })} – ${formatDay(days[6], locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;

  return (
    <section className="card" aria-labelledby="calendar-heading">
      <div className="card-header">
        <h3 id="calendar-heading">{t('calendar.title')}</h3>
        <div className="calendar-controls">
          <select
            aria-label={t('calendar.chargerFilter')}
            value={chargerFilter}
            onChange={e => setChargerFilter(e.target.value)}
          >
            <option value="all">{t('calendar.allChargers')}</option>
            {chargers.map(charger => (
              <option key={charger.id} value={charger.id}>
                {charger.name}
              </option>
            ))}
          </select>
          <button type="button" className="ghost-button" onClick={() => setMonday(addDays(monday, -7))}>
            {t('calendar.previous')}
          </button>
          <button type="button" className="ghost-button" onClick={() => setMonday(mondayOf(today))}>
            {t('calendar.today')}
          </button>
          <button type="button" className="ghost-button" onClick={() => setMonday(addDays(monday, 7))}>
            {t('calendar.next')}
          </button>
        </div>
      </div>

      <p className="calendar-week" aria-live="polite">{weekLabel}</p>

      <ul className="legend" aria-label={t('calendar.legend')}>
        {chargers.map(charger => (
          <li key={charger.id}>
            <span className={`swatch ${colorOf(charger.id)}`} aria-hidden="true" />
            {charger.name}
          </li>
        ))}
      </ul>

      <div className="calendar-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label={t('calendar.title')}>
        <div className="calendar-grid">
          <div className="calendar-corner" />
          {days.map(day => (
            <div key={day} className={`calendar-day-header${day === today ? ' is-today' : ''}`}>
              {formatDay(day, locale, { weekday: 'short', day: 'numeric', month: 'short' })}
            </div>
          ))}

          <div className="calendar-hours" aria-hidden="true">
            {HOURS.map(hour => (
              <div key={hour} className="calendar-hour">
                {String(hour).padStart(2, '0')}:00
              </div>
            ))}
          </div>

          {days.map(day => (
            <ul
              key={day}
              className={`calendar-day${day === today ? ' is-today' : ''}`}
              aria-label={formatDay(day, locale, { weekday: 'long', day: 'numeric', month: 'long' })}
            >
              {segments
                .filter(segment => segment.day === day)
                .map(segment => {
                  const { reservation } = segment;
                  const label = `${reservation.chargerName}: ${formatUkTime(reservation.startTime, locale)}–${formatUkTime(
                    reservation.endTime,
                    locale,
                  )}, ${reservation.driverName}`;
                  return (
                    <li
                      key={`${reservation.id}-${day}`}
                      className={`calendar-event ${colorOf(reservation.chargerId)}${isMine(reservation, driverName) ? ' is-mine' : ''}`}
                      style={{
                        top: `${(segment.startMinute / MINUTES_PER_DAY) * 100}%`,
                        height: `${((segment.endMinute - segment.startMinute) / MINUTES_PER_DAY) * 100}%`,
                        left: `${(segment.lane / segment.laneCount) * 100}%`,
                        width: `${100 / segment.laneCount}%`,
                      }}
                      title={label}
                    >
                      <strong>{reservation.chargerName}</strong>
                      <span>{reservation.driverName}</span>
                    </li>
                  );
                })}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
