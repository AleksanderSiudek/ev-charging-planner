import { describeError } from '../i18n/describeError';
import { useI18n } from '../i18n/I18nContext';
import { useEnergyMix } from '../hooks/useEnergyMix';
import { DAY_LABEL_KEYS } from '../lib/dayLabels';
import { formatDay } from '../lib/time';
import type { DayMixDto } from '../types';
import DayComparisonChart from './DayComparisonChart';
import EnergyMixSkeleton from './EnergyMixSkeleton';
import EnergyPieChart from './EnergyPieChart';
import ErrorMessage from './ErrorMessage';

function indexOfCleanest(days: DayMixDto[]): number {
  return days.reduce(
    (best, day, i) => (day.cleanEnergyPercentage > days[best].cleanEnergyPercentage ? i : best),
    0,
  );
}

export default function EnergyMixView() {
  const { t, locale } = useI18n();
  const { days, loading, error, retry } = useEnergyMix();

  if (loading) return <EnergyMixSkeleton />;
  if (error) return <ErrorMessage message={describeError(error, t)} onRetry={retry} />;

  const mixes = days ?? [];
  const cleanest = indexOfCleanest(mixes);

  return (
    <section aria-labelledby="mix-heading" className="stack">
      <div>
        <h2 id="mix-heading">{t('mix.title')}</h2>
        <p className="section-desc">{t('mix.description')}</p>
      </div>

      <ul className="day-summary" aria-label={t('mix.summaryLabel')}>
        {mixes.map((day, i) => (
          <li key={day.date} className={i === cleanest ? 'is-cleanest' : undefined}>
            <span className="day-summary-day">
              {DAY_LABEL_KEYS[i] ? t(DAY_LABEL_KEYS[i]) : day.date}
              <small>{formatDay(day.date, locale, { weekday: 'short', day: 'numeric', month: 'short' })}</small>
            </span>
            <strong className="day-summary-value">{day.cleanEnergyPercentage.toFixed(1)}%</strong>
            <span className="meter" aria-hidden="true">
              <span style={{ width: `${Math.min(100, day.cleanEnergyPercentage)}%` }} />
            </span>
            {i === cleanest && <span className="badge">{t('mix.cleanestDay')}</span>}
          </li>
        ))}
      </ul>

      <div className="charts-grid">
        {mixes.map((day, i) => (
          <EnergyPieChart key={day.date} day={day} index={i} isCleanest={i === cleanest} />
        ))}
      </div>

      <DayComparisonChart days={mixes} />
    </section>
  );
}
