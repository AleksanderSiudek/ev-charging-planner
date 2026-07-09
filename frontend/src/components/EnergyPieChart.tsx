import { ArcElement, Chart as ChartJS, Legend, Tooltip } from 'chart.js';
import { Pie } from 'react-chartjs-2';
import type { DayMixDto } from '../types';

ChartJS.register(ArcElement, Tooltip, Legend);

const FUEL_COLORS: Record<string, string> = {
  biomass:  '#22c55e',
  nuclear:  '#8b5cf6',
  hydro:    '#0ea5e9',
  wind:     '#06b6d4',
  solar:    '#f59e0b',
  gas:      '#ef4444',
  coal:     '#374151',
  imports:  '#f97316',
  other:    '#9ca3af',
};

const DAY_LABELS: Record<string, string> = {
  0: 'Today',
  1: 'Tomorrow',
  2: 'Day after tomorrow',
};

interface Props {
  day: DayMixDto;
  index: number;
}

export default function EnergyPieChart({ day, index }: Props) {
  const fuels = Object.entries(day.fuelAverages).filter(([, v]) => v > 0);

  const data = {
    labels: fuels.map(([fuel]) => fuel),
    datasets: [{
      data: fuels.map(([, perc]) => perc),
      backgroundColor: fuels.map(([fuel]) => FUEL_COLORS[fuel] ?? '#d1d5db'),
      borderWidth: 1,
      borderColor: '#1e293b',
    }],
  };

  const options = {
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { color: '#cbd5e1', font: { size: 11 } },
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
  const cleanColor = day.cleanEnergyPercentage >= 60
    ? '#22c55e'
    : day.cleanEnergyPercentage >= 40
      ? '#f59e0b'
      : '#ef4444';

  return (
    <div className="pie-card">
      <h3>{DAY_LABELS[index] ?? day.date}</h3>
      <p className="date-label">{day.date}</p>
      <Pie data={data} options={options} />
      <p className="clean-badge" style={{ color: cleanColor }}>
        ♻ Clean energy: <strong>{cleanPct}%</strong>
      </p>
    </div>
  );
}
