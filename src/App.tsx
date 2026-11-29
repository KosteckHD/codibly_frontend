import { useState } from 'react';
import { ArrowUpRight, Clock3, Moon, Sun, Zap } from 'lucide-react';
import { Bookings } from './bookings/Bookings';
import type { Recommendation } from './forecast/ChargingRecommendation';
import { Forecast } from './forecast/Forecast';
import { useLocale, usePreferences } from './preferences';
import { LOCAL_ZONE } from './time';

function Header() {
  const { language, setLanguage, theme, toggleTheme } = usePreferences();
  const { t } = useLocale();

  return (
    <header className="site-header">
      <div className="site-width header-content">
        <a className="brand" href="#main"><Zap size={20} strokeWidth={2.2} aria-hidden="true" />Green Current</a>
        <nav aria-label={t('navigation')}>
          <a href="#forecast">{t('forecast')}</a>
          <a href="#best-time">{t('bestTimeNav')}</a>
          <a href="#booking-heading">{t('bookingNav')}</a>
        </nav>
        <div className="preferences">
          <select aria-label={t('language')} value={language} onChange={(event) => {
            setLanguage(event.target.value === 'pl' ? 'pl' : 'en');
          }}>
            <option value="en" lang="en">English</option>
            <option value="pl" lang="pl">Polski</option>
          </select>
          <button className="icon-button" type="button" onClick={toggleTheme} aria-pressed={theme === 'dark'}
            aria-label={t('darkTheme')} title={t('darkTheme')}>
            {theme === 'dark' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function App() {
  const { t } = useLocale();
  const [selection, setSelection] = useState<{ value: Recommendation; revision: number }>();

  function useRecommendation(value: Recommendation) {
    setSelection((previous) => ({ value, revision: (previous?.revision ?? 0) + 1 }));
    document.getElementById('booking-heading')?.focus();
  }

  return (
    <>
      <a className="skip-link" href="#main">{t('skip')}</a>
      <Header />
      <main className="site-width" id="main">
        <div className="title-row">
          <h1>{t('pageTitle')}</h1>
          <span className="time-zone">
            <Clock3 size={16} aria-hidden="true" /> <span>{t('localTime', { zone: LOCAL_ZONE })}</span>
          </span>
        </div>
        <Forecast onChoose={useRecommendation} />
        <Bookings selection={selection} />
      </main>
      <footer className="site-width site-footer">
        <a href="https://carbon-intensity.github.io/api-definitions/?shell#get-generation-from-to">
          {t('source')} <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </>
  );
}
