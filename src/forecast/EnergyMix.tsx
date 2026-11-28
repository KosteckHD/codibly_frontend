import { useState } from 'react';
import { ChevronRight, Leaf } from 'lucide-react';
import { apiMessage, loadEnergy } from '../api';
import type { EnergyDay } from '../api';
import { Loading, Problem } from '../Feedback';
import { dateLabel, formatPercentage, fullDateLabel } from '../time';
import { useResource } from '../useResource';

const fuels: Record<string, { name: string; color: string; clean?: boolean }> = {
  wind: { name: 'Wind', color: '#39684f', clean: true },
  nuclear: { name: 'Nuclear', color: '#71915f', clean: true },
  solar: { name: 'Solar', color: '#d2a542', clean: true },
  biomass: { name: 'Biomass', color: '#92af73', clean: true },
  hydro: { name: 'Hydro', color: '#5f9892', clean: true },
  gas: { name: 'Gas', color: '#9a9388' },
  imports: { name: 'Imports', color: '#beb2a4' },
  coal: { name: 'Coal', color: '#605d52' },
  other: { name: 'Other', color: '#d9d2c4' },
};

const fuelStyles = new Map(Object.entries(fuels));
const fuelInfo = (fuel: string) => fuelStyles.get(fuel) ?? { name: fuel, color: '#d9d2c4' };
const dayNames = ['Today', 'Tomorrow', 'Day after'];

function orderedMix(day: EnergyDay) {
  const shares = new Map(day.mix.map(({ fuel, share }) => [fuel, share]));
  return [...new Set([...fuelStyles.keys(), ...shares.keys()])].flatMap((fuel) => {
    const share = shares.get(fuel);
    return share === undefined ? [] : [{ fuel, share, ...fuelInfo(fuel) }];
  });
}

function DayRow({ day, title, selected, cleanest, select }: {
  day: EnergyDay; title: string; selected: boolean; cleanest: boolean; select: () => void;
}) {
  return (
    <button className="day-row" type="button" aria-pressed={selected} onClick={select}>
      <span className="day-name"><strong>{title}</strong><small>{dateLabel(day.date)}</small></span>
      <span className="day-mix">
        <span className="mix-bar" aria-hidden="true">
          {orderedMix(day).map(({ fuel, share, color }) =>
            <span key={fuel} style={{ backgroundColor: color, flexGrow: share }} />,
          )}
        </span>
        <small>{day.availableSlots}/{day.expectedSlots} intervals</small>
      </span>
      <span className="day-reading">
        <strong>{day.cleanShare === null ? '—' : formatPercentage.format(day.cleanShare) + '%'}</strong>
        <small>{cleanest ? <><Leaf size={12} aria-hidden="true" /> Cleanest</> : day.cleanShare === null ? 'No data' : 'Clean'}</small>
      </span>
      <ChevronRight aria-hidden="true" size={17} className="day-chevron" />
    </button>
  );
}

function DayDetails({ day }: { day: EnergyDay }) {
  return (
    <div className="mix-details">
      <h3>{fullDateLabel(day.date)} breakdown</h3>
      {day.mix.length ? (
        <ul className="fuel-grid" aria-label="Average share by energy source">
          {orderedMix(day).map(({ fuel, name, share, color }) => (
            <li key={fuel}>
              <span className="fuel-name"><span style={{ backgroundColor: color }} />{name}</span>
              <strong>{formatPercentage.format(share)}%</strong>
            </li>
          ))}
        </ul>
      ) : <p>No intervals are available for this day.</p>}
    </div>
  );
}

export function EnergyMix() {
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
        <h2 id="forecast-heading">Electricity mix</h2>
        <p>Average generation in Great Britain over the next three days.</p>
      </div>
      {result.status === 'loading' ? <Loading label="Loading electricity mix…" /> : null}
      {result.status === 'error' ? <Problem message={apiMessage(result.error, 'Could not load the electricity mix.')} retry={reload} /> : null}
      {result.status === 'ready' ? (
        <>
          {result.data.freshness === 'stale' ? <p className="notice">Showing the last available forecast.</p> : null}
          <div className="day-list" aria-label="Daily electricity mix">
            {days.map((day, index) => <DayRow key={day.date} day={day} title={dayNames[index] ?? day.date}
              selected={day.date === selected?.date} cleanest={day.date === cleanest?.date}
              select={() => setSelectedDate(day.date)} />)}
          </div>
          {incomplete ? <p className="coverage-note">Cleanest reflects the intervals available. Some days have incomplete data.</p> : null}
          {selected ? <DayDetails day={selected} /> : null}
        </>
      ) : null}
    </section>
  );
}
