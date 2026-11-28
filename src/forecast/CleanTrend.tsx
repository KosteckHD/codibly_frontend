import { useId, useState } from 'react';
import type { CleanTimeline } from '../api';
import { useLocale } from '../preferences';

const HALF_HOUR_MS = 30 * 60_000;

function intervalStart(startsAt: string, index: number) {
  return new Date(Date.parse(startsAt) + index * HALF_HOUR_MS).toISOString();
}

export function CleanTrend({ timeline }: { timeline: CleanTimeline }) {
  const heading = useId();
  const sliderId = useId();
  const { t, format } = useLocale();
  const firstKnown = timeline.shares.findIndex((share) => share !== null);
  const [choice, setChoice] = useState<number>();
  const index = Math.min(choice ?? Math.max(firstKnown, 0), timeline.shares.length - 1);

  if (firstKnown < 0) {
    return (
      <section className="clean-trend" aria-labelledby={heading}>
        <h3 id={heading}>{t('trendHeading')}</h3>
        <p>{t('trendMissing')}</p>
      </section>
    );
  }

  const share = timeline.shares[index];
  const reading = t('trendReading', {
    period: format.interval({
      startsAt: intervalStart(timeline.startsAt, index),
      endsAt: intervalStart(timeline.startsAt, index + 1),
    }, timeline.shares.length !== 48),
    share: share === null || share === undefined ? t('noData') : format.percentage(share),
  });
  const ticks = [0, 0.25, 0.5, 0.75].map((position) =>
    format.time(intervalStart(timeline.startsAt, Math.round(position * timeline.shares.length))),
  );

  return (
    <section className="clean-trend" aria-labelledby={heading}>
      <h3 id={heading}>{t('trendHeading')}</h3>
      <div className="trend-chart" aria-hidden="true">
        <div className="trend-axis"><span>100%</span><span>50%</span><span>0%</span></div>
        <div className="trend-plot">
          <div className="trend-grid"><span /><span /><span /></div>
          <div className="trend-bars">
            {timeline.shares.map((value, slot) => (
              <span key={slot} data-selected={slot === index} data-missing={value === null}
                style={value === null ? undefined : { height: Math.max(0, Math.min(100, value)) + '%' }} />
            ))}
          </div>
        </div>
        <div className="trend-ticks">{ticks.map((tick, i) => <span key={i}>{tick}</span>)}<span>24:00</span></div>
      </div>
      {timeline.shares.includes(null) ? <p className="trend-key">{t('trendGaps')}</p> : null}
      <label className="trend-label" htmlFor={sliderId}>{t('trendPeriod')}</label>
      <input id={sliderId} type="range" min={0} max={timeline.shares.length - 1} value={index}
        aria-valuetext={reading} onChange={(event) => setChoice(Number(event.target.value))} />
      <output className="trend-reading" aria-live="off" htmlFor={sliderId}>{reading}</output>
    </section>
  );
}
