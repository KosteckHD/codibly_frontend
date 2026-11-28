import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { apiMessage } from '../api';
import type { Charger, Reservation } from '../api';
import { Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import { fullDateLabel, intervalLabel, localParts, localTimeOptions, timeLabel, ukToday } from '../time';

type Booking = { chargerId: string; startsAt: string; durationHours: number };

export function BookingForm({ chargers, chargerId, onChargerChange, recommendation, onBook }: {
  chargers: Charger[];
  chargerId: string;
  onChargerChange: (id: string) => void;
  recommendation?: Recommendation;
  onBook: (booking: Booking) => Promise<Reservation>;
}) {
  const [date, setDate] = useState(() => recommendation ? localParts(recommendation.startsAt).date : ukToday());
  const [time, setTime] = useState(() => recommendation ? localParts(recommendation.startsAt).time : '');
  const [repeat, chooseRepeat] = useState(recommendation?.startsAt ?? '');
  const [duration, setDuration] = useState(recommendation?.durationHours ?? 2);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const options = localTimeOptions(date, time);
  const selected = options.length === 1 ? options[0] : options.find(({ instant }) =>
    repeat !== '' && Date.parse(instant) === Date.parse(repeat),
  );
  const matchesRecommendation = recommendation && selected &&
    Date.parse(selected.instant) === Date.parse(recommendation.startsAt) && duration === recommendation.durationHours;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);

  function clearFeedback() {
    setError('');
    setConfirmation('');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    clearFeedback();
    if (!selected) {
      setError(options.length === 2
        ? 'Choose which occurrence of this time to book.'
        : 'This time does not occur on the selected UK date. Choose another time.');
      return;
    }
    if (Date.parse(selected.instant) <= Date.now()) {
      setError('Choose a start time in the future.');
      return;
    }

    setPending(true);
    try {
      const booking = await onBook({ chargerId, startsAt: selected.instant, durationHours: duration });
      setConfirmation('Booking confirmed for ' + intervalLabel(booking) + '.');
    } catch (cause) {
      setError(apiMessage(cause, 'Could not complete the booking. Check your bookings before trying again.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => { void submit(event); }} className="booking-form">
      {matchesRecommendation ? <p className="picked-time">Forecast time selected · {intervalLabel(recommendation)}</p> : null}
      <fieldset disabled={pending}>
        <label>Charger
          <select required value={chargerId} onChange={(event) => { onChargerChange(event.target.value); clearFeedback(); }}>
            {chargers.map((charger) => <option key={charger.id} value={charger.id}>{charger.name} · {charger.location}</option>)}
          </select>
        </label>
        <div className="date-time-fields">
          <label>Date
            <input type="date" required min={ukToday()} max="9999-12-31" value={date} onChange={(event) => {
              setDate(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
          <label>Start time
            <input type="time" required value={time} onChange={(event) => {
              setTime(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
        </div>
        {validDate ? (
          <p className="booking-local-time">
            {fullDateLabel(date)}{selected ? ' at ' + timeLabel(selected.instant) + ' UK time' : ''}
          </p>
        ) : null}
        {options.length === 2 ? (
          <label>This time occurs twice
            <select required value={selected?.instant ?? ''} onChange={(event) => { chooseRepeat(event.target.value); clearFeedback(); }}>
              <option value="">Choose a UTC offset</option>
              {options.map((option) => <option key={option.instant} value={option.instant}>{option.label}</option>)}
            </select>
          </label>
        ) : null}
        <label>Duration
          <select value={duration} onChange={(event) => { setDuration(Number(event.target.value)); clearFeedback(); }}>
            {[1, 2, 3, 4, 5, 6].map((hours) => <option key={hours} value={hours}>{hours} {hours === 1 ? 'hour' : 'hours'}</option>)}
          </select>
        </label>
        {error ? <Problem message={error} /> : null}
        <button type="submit" className="button primary">
          {pending ? 'Booking…' : 'Confirm booking'} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </fieldset>
      <div role="status">{confirmation ? <p className="success"><Check size={17} aria-hidden="true" />{confirmation}</p> : null}</div>
    </form>
  );
}
