import { useId, useState } from 'react';
import type { CleanTimeline, Interval } from '../api';
import { useLocale } from '../preferences';
import { localParts } from '../time';

const HALF_HOUR_MS = 30 * 60_000;

function intervalStart(startsAt: string, index: number) {
  return new Date(Date.parse(startsAt) + index * HALF_HOUR_MS).toISOString();
}

function recommendedBand(timeline: CleanTimeline, recommendation: Interval | null) {
  if (!recommendation) return null;
  const start = Date.parse(timeline.startsAt);
  const span = timeline.shares.length * HALF_HOUR_MS;
  const from = Math.max(0, Date.parse(recommendation.startsAt) - start);
  const to = Math.min(span, Date.parse(recommendation.endsAt) - start);
  return from < to ? { left: from / span * 100 + '%', width: (to - from) / span * 100 + '%' } : null;
}

export function CleanTrend({ timeline, recommendation }: { timeline: CleanTimeline; recommendation: Interval | null }) {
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
  const timelineEnd = intervalStart(timeline.startsAt, timeline.shares.length);
  const showOffsets = localParts(timeline.startsAt).offset !== localParts(timelineEnd).offset;
  const reading = t('trendReading', {
    period: format.interval({
      startsAt: intervalStart(timeline.startsAt, index),
      endsAt: intervalStart(timeline.startsAt, index + 1),
    }, { showOffsets }),
    share: share === null || share === undefined ? t('noData') : format.percentage(share),
  });
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((position) =>
    format.time(intervalStart(timeline.startsAt, position * timeline.shares.length)),
  );
  const band = recommendedBand(timeline, recommendation);

  return (
    <section className="clean-trend" aria-labelledby={heading}>
      <h3 id={heading}>{t('trendHeading')}</h3>
      <div className="trend-chart" aria-hidden="true">
        <div className="trend-axis"><span>100%</span><span>50%</span><span>0%</span></div>
        <div className="trend-plot">
          <div className="trend-grid"><span /><span /><span /></div>
          {band ? <span className="trend-window" style={band} /> : null}
          <div className="trend-bars">
            {timeline.shares.map((value, slot) => (
              <span key={slot} data-selected={slot === index} data-missing={value === null}
                style={value === null ? undefined : { height: Math.max(0, Math.min(100, value)) + '%' }} />
            ))}
          </div>
        </div>
        <div className="trend-ticks">{ticks.map((tick, i) => <span key={i}>{tick}</span>)}</div>
      </div>
      {band && recommendation ? (
        <p className="trend-window-caption">{t('trendRecommendation', { interval: format.interval(recommendation) })}</p>
      ) : null}
      {timeline.shares.includes(null) ? <p className="trend-key">{t('trendGaps')}</p> : null}
      <label className="trend-label" htmlFor={sliderId}>{t('trendPeriod')}</label>
      <input id={sliderId} type="range" min={0} max={timeline.shares.length - 1} value={index}
        aria-valuetext={reading} onChange={(event) => setChoice(Number(event.target.value))} />
      <output className="trend-reading" aria-live="off" htmlFor={sliderId}>{reading}</output>
    </section>
  );
}
