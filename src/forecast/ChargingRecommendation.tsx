import { useCallback, useState } from 'react';
import { ArrowDownRight, Clock3, Zap } from 'lucide-react';
import { apiMessage, loadWindow } from '../api';
import type { ChargingWindow } from '../api';
import { Loading, Problem } from '../Feedback';
import { formatPercentage, fullDateLabel, intervalLabel, localParts, timeLabel } from '../time';
import { useResource } from '../useResource';

const durations = [1, 2, 3, 4, 5, 6];
export type Recommendation = ChargingWindow & { durationHours: number };

export function ChargingRecommendation({ onChoose }: { onChoose: (recommendation: Recommendation) => void }) {
  const [duration, setDuration] = useState(3);
  const load = useCallback((signal: AbortSignal) => loadWindow(duration, signal), [duration]);
  const { result, reload } = useResource(load);
  const window = result.status === 'ready' ? result.data.window : null;
  const start = window ? localParts(window.startsAt) : null;
  const end = window ? localParts(window.endsAt) : null;

  return (
    <section className="recommendation" aria-labelledby="recommendation-heading">
      <div className="section-heading">
        <div className="recommendation-icon"><Zap size={22} aria-hidden="true" /></div>
        <h2 id="recommendation-heading">Best time to charge</h2>
        <p>Search tomorrow and the day after.</p>
      </div>
      <fieldset className="durations">
        <legend>Charging duration</legend>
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
      {result.status === 'loading' ? <Loading label="Finding the cleanest window…" /> : null}
      {result.status === 'error' ? <Problem message={apiMessage(result.error, 'Could not find a charging window.')} retry={reload} /> : null}
      {result.status === 'ready' ? (
        <div aria-live="polite">
          {window && start && end ? (
            <>
              <div className="recommended-window">
                <p className="result-date"><Clock3 size={15} aria-hidden="true" />{fullDateLabel(start.date)}</p>
                <p className="result-time" title={intervalLabel(window)}>
                  {timeLabel(window.startsAt)}–{timeLabel(window.endsAt)}
                </p>
                {start.date !== end.date ? <p className="result-date">Ends {fullDateLabel(end.date)}</p> : null}
                {start.offset !== end.offset ? <p className="result-date">UTC{start.offset} at start, UTC{end.offset} at end</p> : null}
                <p className="result-share"><strong>{formatPercentage.format(window.cleanShare)}%</strong> clean energy on average</p>
              </div>
              <button className="button lime" type="button" onClick={() => onChoose({ ...window, durationHours: duration })}>
                Use this time <ArrowDownRight size={19} aria-hidden="true" />
              </button>
            </>
          ) : (
            <p className="empty-window">
              There are no consecutive forecast intervals for a {duration}-hour charge.
              {duration > 1 ? ' Try a shorter duration.' : ' Check again when the forecast updates.'}
            </p>
          )}
          {result.data.availableSlots < result.data.expectedSlots || result.data.freshness === 'stale' ? (
            <p className="forecast-note">
              {result.data.availableSlots}/{result.data.expectedSlots} forecast intervals
              {result.data.freshness === 'stale' ? ' · last available forecast' : ' available'}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
