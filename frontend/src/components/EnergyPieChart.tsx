import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import { useI18n } from '../i18n/I18nContext';
import { DAY_LABEL_KEYS } from '../lib/dayLabels';
import { CHART_PALETTES, FUEL_COLORS } from '../lib/fuelColors';
import { useTheme } from '../theme/ThemeContext';
import { FUEL_TYPES } from '../types';
import type { DayMixDto } from '../types';

ChartJS.register(ArcElement, Tooltip, Legend);

interface Props {
  day: DayMixDto;
  index: number;
  isCleanest?: boolean;
}

export default function EnergyPieChart({ day, index, isCleanest = false }: Props) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const palette = CHART_PALETTES[theme];

  const fuels = FUEL_TYPES
    .map(fuel => ({ fuel, share: day.fuelAverages[fuel] ?? 0 }))
    .filter(({ share }) => share > 0);

  const data = {
    labels: fuels.map(({ fuel }) => t(`fuel.${fuel}`)),
    datasets: [{
      data: fuels.map(({ share }) => share),
      backgroundColor: fuels.map(({ fuel }) => FUEL_COLORS[fuel]),
      borderWidth: 1,
      borderColor: palette.border,
    }],
  };

  const options = {
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { color: palette.text, font: { size: 11 } },
      },
      tooltip: {
        callbacks: {
          label: (ctx: { label: string; raw: unknown }) =>
            ` ${ctx.label}: ${Number(ctx.raw).toFixed(1)}%`,
        },
      },
    },
  };

  const cleanPct = day.cleanEnergyPercentage.toFixed(1);
  const cleanLevel = day.cleanEnergyPercentage >= 60 ? 'high' : day.cleanEnergyPercentage >= 40 ? 'medium' : 'low';

  return (
    <div className={`pie-card${isCleanest ? ' is-cleanest' : ''}`}>
      <h3>{DAY_LABEL_KEYS[index] ? t(DAY_LABEL_KEYS[index]) : day.date}</h3>
      <p className="date-label">{day.date}</p>
      <Pie data={data} options={options} role="img" aria-label={t('mix.chartLabel', { date: day.date })} />
      <p className={`clean-badge level-${cleanLevel}`}>
        {t('mix.cleanEnergy')} <strong>{cleanPct}%</strong>
      </p>
    </div>
  );
}
