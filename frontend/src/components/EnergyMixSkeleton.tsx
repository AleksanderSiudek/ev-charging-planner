import { useI18n } from '../i18n/I18nContext';

const PLACEHOLDER_COUNT = 3;

export default function EnergyMixSkeleton() {
  const { t } = useI18n();

  return (
    <div className="charts-grid" role="status" aria-busy="true" aria-label={t('mix.loading')}>
      {Array.from({ length: PLACEHOLDER_COUNT }, (_, i) => (
        <div key={i} className="pie-card skeleton-card" aria-hidden="true">
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-subtitle" />
          <div className="skeleton skeleton-circle" />
          <div className="skeleton skeleton-badge" />
        </div>
      ))}
    </div>
  );
}
