import { BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useI18n } from '../i18n/I18nContext';
import { DAY_LABEL_KEYS } from '../lib/dayLabels';
import { CHART_PALETTES, FUEL_COLORS } from '../lib/fuelColors';
import { useTheme } from '../theme/ThemeContext';
import { FUEL_TYPES } from '../types';
import type { DayMixDto } from '../types';

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend);

/** One stacked bar per day, so the three mixes can be compared side by side. */
export default function DayComparisonChart({ days }: { days: DayMixDto[] }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const palette = CHART_PALETTES[theme];

  const data = {
    labels: days.map((day, i) => (DAY_LABEL_KEYS[i] ? t(DAY_LABEL_KEYS[i]) : day.date)),
    datasets: FUEL_TYPES.map(fuel => ({
      label: t(`fuel.${fuel}`),
      data: days.map(day => day.fuelAverages[fuel] ?? 0),
      backgroundColor: FUEL_COLORS[fuel],
      borderColor: palette.border,
      borderWidth: 1,
    })),
  };

  const options = {
    indexAxis: 'y' as const,
    maintainAspectRatio: false,
    scales: {
      x: {
        stacked: true,
        max: 100,
        ticks: { color: palette.text, callback: (value: string | number) => `${value}%` },
        grid: { color: palette.grid },
      },
      y: { stacked: true, ticks: { color: palette.text }, grid: { display: false } },
    },
    plugins: {
      legend: { position: 'bottom' as const, labels: { color: palette.text, font: { size: 11 } } },
      tooltip: {
        callbacks: {
          label: (ctx: { dataset: { label?: string }; raw: unknown }) =>
            ` ${ctx.dataset.label}: ${Number(ctx.raw).toFixed(1)}%`,
        },
      },
    },
  };

  return (
    <section className="card" aria-labelledby="comparison-heading">
      <h3 id="comparison-heading">{t('mix.comparisonTitle')}</h3>
      <p className="section-desc">{t('mix.comparisonDescription')}</p>
      <div className="comparison-chart">
        <Bar data={data} options={options} role="img" aria-label={t('mix.comparisonTitle')} />
      </div>
    </section>
  );
}
