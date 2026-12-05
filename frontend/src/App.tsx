import { useEffect, useState } from 'react';
import ChargingWindow from './components/ChargingWindow';
import EnergyMixView from './components/EnergyMixView';
import Header from './components/Header';
import NavTabs from './components/NavTabs';
import ReservationsView from './components/ReservationsView';
import { useHashRoute } from './hooks/useHashRoute';
import type { ReservationDraft } from './types';
import './App.css';

export default function App() {
  const [route, navigate] = useHashRoute();
  const [draft, setDraft] = useState<ReservationDraft | null>(null);

  // The draft only belongs to the visit that created it; coming back later must not pre-fill the old window.
  useEffect(() => {
    if (route !== 'reservations') setDraft(null);
  }, [route]);

  const reserveWindow = (window: { startTime: string; hours: number }) => {
    setDraft({ id: Date.now(), ...window });
    navigate('reservations');
  };

  return (
    <div className="app">
      <Header />
      <NavTabs route={route} onNavigate={navigate} />

      <main>
        {route === 'mix' && <EnergyMixView />}
        {route === 'window' && <ChargingWindow onReserve={reserveWindow} />}
        {route === 'reservations' && <ReservationsView draft={draft} />}
      </main>
    </div>
  );
}
