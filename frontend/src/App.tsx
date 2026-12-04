import ChargingWindow from './components/ChargingWindow';
import EnergyMixSkeleton from './components/EnergyMixSkeleton';
import EnergyPieChart from './components/EnergyPieChart';
import ErrorMessage from './components/ErrorMessage';
import { useEnergyMix } from './hooks/useEnergyMix';
import './App.css';

export default function App() {
  const { days, loading, error, retry } = useEnergyMix();

  return (
    <div className="app">
      <header>
        <h1>UK Energy Mix</h1>
        <p>UK electricity generation mix — data from the Carbon Intensity API</p>
      </header>

      <main>
        <section className="charts-section">
          {loading && <EnergyMixSkeleton />}
          {!loading && error && <ErrorMessage message={error} onRetry={retry} />}
          {!loading && !error && (
            <div className="charts-grid">
              {days?.map((day, i) => (
                <EnergyPieChart key={day.date} day={day} index={i} />
              ))}
            </div>
          )}
        </section>

        <hr className="divider" />
        <ChargingWindow />
      </main>
    </div>
  );
}
