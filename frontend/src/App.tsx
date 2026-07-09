import { useEffect, useState } from 'react';
import { fetchEnergyMix } from './api';
import ChargingWindow from './components/ChargingWindow';
import EnergyPieChart from './components/EnergyPieChart';
import type { DayMixDto } from './types';
import './App.css';

export default function App() {
  const [days, setDays] = useState<DayMixDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEnergyMix()
      .then(setDays)
      .catch(err => setError(err instanceof Error ? err.message : 'Błąd połączenia'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="app">
      <header>
        <h1>UK Energy Mix</h1>
        <p>Miks energetyczny Wielkiej Brytanii — dane z Carbon Intensity API</p>
      </header>

      <main>
        {loading && <p className="status">Ładowanie danych…</p>}
        {error   && <p className="status error">Błąd: {error}</p>}

        {!loading && !error && (
          <section className="charts-section">
            <div className="charts-grid">
              {days.map((day, i) => (
                <EnergyPieChart key={day.date} day={day} index={i} />
              ))}
            </div>
          </section>
        )}

        <hr className="divider" />
        <ChargingWindow />
      </main>
    </div>
  );
}
