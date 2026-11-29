import { useState } from 'react';
import { apiMessage, loadEnergy } from '../api';
import type { EnergyDay } from '../api';
import { Loading, Problem } from '../Feedback';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { localParts, UK_ZONE } from '../time';
import { useResource } from '../useResource';
import { CleanTrend } from './CleanTrend';
import { ChargingRecommendation, useChargingRecommendation } from './ChargingRecommendation';
import type { Recommendation } from './ChargingRecommendation';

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
    <button className="day-row" type="button" aria-pressed={selected} aria-controls="day-detail" onClick={select}>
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
        {cleanest ? <small className="cleanest-reading">{t('cleanest')}</small> : null}
        {day.cleanShare === null ? <small>{t('noData')}</small> : null}
      </span>
    </button>
  );
}

function DayDetails({ day }: { day: EnergyDay }) {
  const { t, format } = useLocale();
  return (
    <div className="mix-details">
      <h3>{t('fuelsLabel')}</h3>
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

export function Forecast({ onChoose }: { onChoose: (recommendation: Recommendation) => void }) {
  const { t, format } = useLocale();
  const { result, reload } = useResource(loadEnergy);
  const charging = useChargingRecommendation();
  const [selectedDate, setSelectedDate] = useState<string>();
  const days = result.status === 'ready' ? result.data.days : [];
  const incomplete = days.some((day) => day.availableSlots < day.expectedSlots);
  const cleanest = days.reduce<EnergyDay | undefined>((leading, day) =>
    day.cleanShare !== null && day.cleanShare > (leading?.cleanShare ?? -1) ? day : leading, undefined);
  const recommendation = charging.result.status === 'ready' ? charging.result.data.window : null;
  const recommendedDate = recommendation ? localParts(recommendation.startsAt, UK_ZONE).date : undefined;
  const selected = days.find((day) => day.date === (selectedDate ?? recommendedDate)) ?? cleanest ?? days[0];

  return (
    <div className="forecast-grid">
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
              <div className="day-columns" aria-hidden="true">
                <span>{t('dayColumn')}</span>
                <span>{t('mixColumn')}</span>
                <span>{t('clean')}</span>
              </div>
              {days.map((day, index) => {
                const label = dayNames[index];
                return <DayRow key={day.date} day={day} title={label ? t(label) : day.date}
                  selected={day.date === selected?.date} cleanest={day.date === cleanest?.date}
                  select={() => setSelectedDate(day.date)} />;
              })}
            </div>
            {incomplete ? <p className="coverage-note">{t('partialDays')}</p> : null}
          </>
        ) : null}
      </section>
      <ChargingRecommendation onChoose={onChoose} forecast={charging} />
      {selected ? (
        <section className="day-detail" id="day-detail" aria-labelledby="day-detail-heading">
          <h2 id="day-detail-heading">{t('breakdown', { date: format.fullDate(selected.date) })}</h2>
          <div className={selected.cleanTimeline ? 'day-detail-grid' : undefined}>
            {selected.cleanTimeline ? <CleanTrend key={selected.date} timeline={selected.cleanTimeline} recommendation={recommendation} /> : null}
            <DayDetails day={selected} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
