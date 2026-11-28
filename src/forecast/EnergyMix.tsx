import { useState } from 'react';
import { ChevronRight, Leaf } from 'lucide-react';
import { apiMessage, loadEnergy } from '../api';
import type { EnergyDay } from '../api';
import { Loading, Problem } from '../Feedback';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { useResource } from '../useResource';
import { CleanTrend } from './CleanTrend';

const fuelOrder = ['wind', 'nuclear', 'solar', 'biomass', 'hydro', 'gas', 'imports', 'coal', 'other'] as const;
const knownFuels = new Set<string>(fuelOrder);
const dayNames: Message[] = ['today', 'tomorrow', 'dayAfter'];

function orderedMix(day: EnergyDay) {
  const shares = new Map(day.mix.map(({ fuel, share }) => [fuel, share]));
  return [...new Set([...fuelOrder, ...shares.keys()])].flatMap((fuel) => {
    const share = shares.get(fuel);
    return share === undefined ? [] : [{ fuel, share, known: knownFuels.has(fuel) }];
  });
}

function DayRow({ day, title, selected, cleanest, select }: {
  day: EnergyDay; title: string; selected: boolean; cleanest: boolean; select: () => void;
}) {
  const { t, format } = useLocale();
  return (
    <button className="day-row" type="button" aria-pressed={selected} onClick={select}>
      <span className="day-name"><strong>{title}</strong><small>{format.date(day.date)}</small></span>
      <span className="day-mix">
        <span className="mix-bar" aria-hidden="true">
          {orderedMix(day).map(({ fuel, share, known }) =>
            <span key={fuel} data-fuel={known ? fuel : 'other'} style={{ flexGrow: share }} />,
          )}
        </span>
        <small>{t('dayCoverage', { available: day.availableSlots, expected: day.expectedSlots })}</small>
      </span>
      <span className="day-reading">
        <strong>{day.cleanShare === null ? '—' : format.percentage(day.cleanShare)}</strong>
        <small>{cleanest ? <><Leaf size={12} aria-hidden="true" /> {t('cleanest')}</> : t(day.cleanShare === null ? 'noData' : 'clean')}</small>
      </span>
      <ChevronRight aria-hidden="true" size={17} className="day-chevron" />
    </button>
  );
}

function DayDetails({ day }: { day: EnergyDay }) {
  const { t, format } = useLocale();
  return (
    <div className="mix-details">
      <h3>{t('breakdown', { date: format.fullDate(day.date) })}</h3>
      {day.mix.length ? (
        <ul className="fuel-grid" aria-label={t('fuelsLabel')}>
          {orderedMix(day).map(({ fuel, share, known }) => (
            <li key={fuel}>
              <span className="fuel-name"><span data-fuel={known ? fuel : 'other'} />{known ? t(fuel as Message) : fuel}</span>
              <strong>{format.percentage(share)}</strong>
            </li>
          ))}
        </ul>
      ) : <p>{t('noDayData')}</p>}
    </div>
  );
}

export function EnergyMix() {
  const { t } = useLocale();
  const { result, reload } = useResource(loadEnergy);
  const [selectedDate, setSelectedDate] = useState<string>();
  const days = result.status === 'ready' ? result.data.days : [];
  const incomplete = days.some((day) => day.availableSlots < day.expectedSlots);
  const cleanest = days.reduce<EnergyDay | undefined>((leading, day) =>
    day.cleanShare !== null && day.cleanShare > (leading?.cleanShare ?? -1) ? day : leading, undefined);
  const selected = days.find((day) => day.date === selectedDate) ?? cleanest ?? days[0];

  return (
    <section className="mix-panel" id="forecast" aria-labelledby="forecast-heading">
      <div className="section-heading">
        <h2 id="forecast-heading">{t('mixHeading')}</h2>
        <p>{t('mixIntro')}</p>
      </div>
      {result.status === 'loading' ? <Loading label={t('loadingMix')} /> : null}
      {result.status === 'error' ? <Problem message={t(apiMessage(result.error, 'mixFailed'))} retry={reload} /> : null}
      {result.status === 'ready' ? (
        <>
          {result.data.freshness === 'stale' ? <p className="notice">{t('stale')}</p> : null}
          <div className="day-list" role="group" aria-label={t('daysLabel')}>
            {days.map((day, index) => {
              const label = dayNames[index];
              return <DayRow key={day.date} day={day} title={label ? t(label) : day.date}
                selected={day.date === selected?.date} cleanest={day.date === cleanest?.date}
                select={() => setSelectedDate(day.date)} />;
            })}
          </div>
          {incomplete ? <p className="coverage-note">{t('partialDays')}</p> : null}
          {selected ? <DayDetails day={selected} /> : null}
          {selected?.cleanTimeline ? <CleanTrend key={selected.date} timeline={selected.cleanTimeline} /> : null}
        </>
      ) : null}
    </section>
  );
}
