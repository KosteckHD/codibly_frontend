import { useCallback, useState } from 'react';
import { ArrowDownRight, Clock3, Zap } from 'lucide-react';
import { apiMessage, loadWindow } from '../api';
import type { ChargingWindow } from '../api';
import { Loading, Problem } from '../Feedback';
import { useLocale } from '../preferences';
import { localParts } from '../time';
import { useResource } from '../useResource';

const durations = [1, 2, 3, 4, 5, 6];
export type Recommendation = ChargingWindow & { durationHours: number };

export function ChargingRecommendation({ onChoose }: { onChoose: (recommendation: Recommendation) => void }) {
  const { t, format } = useLocale();
  const [duration, setDuration] = useState(3);
  const load = useCallback((signal: AbortSignal) => loadWindow(duration, signal), [duration]);
  const { result, reload } = useResource(load);
  const window = result.status === 'ready' ? result.data.window : null;
  const start = window ? localParts(window.startsAt) : null;
  const end = window ? localParts(window.endsAt) : null;

  return (
    <section className="recommendation" id="best-time" aria-labelledby="recommendation-heading">
      <div className="section-heading">
        <div className="recommendation-icon"><Zap size={22} aria-hidden="true" /></div>
        <h2 id="recommendation-heading">{t('windowHeading')}</h2>
        <p>{t('windowIntro')}</p>
      </div>
      <fieldset className="durations">
        <legend>{t('chargeDuration')}</legend>
        <div className="duration-grid">
          {durations.map((hours) => (
            <label key={hours} className="duration">
              <input type="radio" name="recommendation-duration" value={hours} checked={duration === hours}
                onChange={() => setDuration(hours)} />
              <span>{hours}h</span>
            </label>
          ))}
        </div>
      </fieldset>
      {result.status === 'loading' ? <Loading label={t('loadingWindow')} /> : null}
      {result.status === 'error' ? <Problem message={t(apiMessage(result.error, 'windowFailed'))} retry={reload} /> : null}
      {result.status === 'ready' ? (
        <div aria-live="polite">
          {window && start && end ? (
            <>
              <div className="recommended-window">
                <p className="result-date"><Clock3 size={15} aria-hidden="true" />{format.fullDate(start.date)}</p>
                <p className="result-time" title={format.interval(window)}>
                  {format.time(window.startsAt)}–{format.time(window.endsAt)}
                </p>
                {start.date !== end.date ? <p className="result-date">{t('endsOn', { date: format.fullDate(end.date) })}</p> : null}
                {start.offset !== end.offset ? <p className="result-date">{t('changingOffsets', { start: start.offset, end: end.offset })}</p> : null}
                <p className="result-share"><strong>{format.percentage(window.cleanShare)}</strong> {t('average')}</p>
              </div>
              <button className="button lime" type="button" onClick={() => onChoose({ ...window, durationHours: duration })}>
                {t('useTime')} <ArrowDownRight size={19} aria-hidden="true" />
              </button>
            </>
          ) : (
            <p className="empty-window">
              {t('noWindow', { duration: format.duration(duration) })} {t(duration > 1 ? 'shorter' : 'forecastLater')}
            </p>
          )}
          {result.data.availableSlots < result.data.expectedSlots || result.data.freshness === 'stale' ? (
            <p className="forecast-note">
              {t(result.data.freshness === 'stale' ? 'staleWindowCoverage' : 'windowCoverage', {
                available: result.data.availableSlots, expected: result.data.expectedSlots,
              })}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
