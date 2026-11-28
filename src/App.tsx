import { useState } from 'react';
import { ArrowUpRight, Clock3, Zap } from 'lucide-react';
import { Bookings } from './bookings/Bookings';
import { ChargingRecommendation } from './forecast/ChargingRecommendation';
import type { Recommendation } from './forecast/ChargingRecommendation';
import { EnergyMix } from './forecast/EnergyMix';

export function App() {
  const [selection, setSelection] = useState<{ value: Recommendation; revision: number }>();

  function useRecommendation(value: Recommendation) {
    setSelection((previous) => ({ value, revision: (previous?.revision ?? 0) + 1 }));
    document.getElementById('booking-heading')?.focus();
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="site-width header-content">
          <a className="brand" href="#main"><span><Zap size={17} strokeWidth={2.5} aria-hidden="true" /></span>Green Current</a>
          <nav aria-label="Main navigation">
            <a href="#forecast">Forecast</a>
            <a href="#booking-heading">Book a charger <ArrowUpRight size={14} aria-hidden="true" /></a>
          </nav>
        </div>
      </header>
      <main className="site-width" id="main">
        <div className="title-row">
          <div>
            <h1>Plan a cleaner charge.</h1>
            <p>See when Britain’s electricity is cleanest and book a time to plug in.</p>
          </div>
          <span className="time-zone"><Clock3 size={16} aria-hidden="true" /> UK local time</span>
        </div>
        <div className="forecast-grid">
          <EnergyMix />
          <ChargingRecommendation onChoose={useRecommendation} />
        </div>
        <Bookings selection={selection} />
      </main>
      <footer className="site-width site-footer">
        <span>Green Current</span>
        <a href="https://carbon-intensity.github.io/api-definitions/?shell#get-generation-from-to">
          Data from Carbon Intensity API <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </>
  );
}
