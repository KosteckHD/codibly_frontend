import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { apiMessage } from '../api';
import type { Charger, Reservation } from '../api';
import { Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { localParts, localTimeOptions, ukToday } from '../time';

type Booking = { chargerId: string; startsAt: string; durationHours: number };

export function BookingForm({ chargers, chargerId, onChargerChange, recommendation, onBook }: {
  chargers: Charger[];
  chargerId: string;
  onChargerChange: (id: string) => void;
  recommendation?: Recommendation;
  onBook: (booking: Booking) => Promise<Reservation>;
}) {
  const { t, format } = useLocale();
  const [date, setDate] = useState(() => recommendation ? localParts(recommendation.startsAt).date : ukToday());
  const [time, setTime] = useState(() => recommendation ? localParts(recommendation.startsAt).time : '');
  const [repeat, chooseRepeat] = useState(recommendation?.startsAt ?? '');
  const [duration, setDuration] = useState(recommendation?.durationHours ?? 2);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Message>();
  const [confirmation, setConfirmation] = useState<Reservation>();
  const options = localTimeOptions(date, time);
  const selected = options.length === 1 ? options[0] : options.find(({ instant }) =>
    repeat !== '' && Date.parse(instant) === Date.parse(repeat),
  );
  const matchesRecommendation = recommendation && selected &&
    Date.parse(selected.instant) === Date.parse(recommendation.startsAt) && duration === recommendation.durationHours;
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);

  function clearFeedback() {
    setError(undefined);
    setConfirmation(undefined);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    clearFeedback();
    if (!selected) {
      setError(options.length === 2 ? 'chooseOccurrence' : 'missingLocalTime');
      return;
    }
    if (Date.parse(selected.instant) <= Date.now()) {
      setError('past');
      return;
    }

    setPending(true);
    try {
      const booking = await onBook({ chargerId, startsAt: selected.instant, durationHours: duration });
      setConfirmation(booking);
    } catch (cause) {
      setError(apiMessage(cause, 'bookingFailed'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => { void submit(event); }} className="booking-form">
      {matchesRecommendation ? <p className="picked-time">{t('chosenTime', { interval: format.interval(recommendation) })}</p> : null}
      <fieldset disabled={pending}>
        <label>{t('charger')}
          <select required value={chargerId} onChange={(event) => { onChargerChange(event.target.value); clearFeedback(); }}>
            {chargers.map((charger) => <option key={charger.id} value={charger.id}>{charger.name} · {charger.location}</option>)}
          </select>
        </label>
        <div className="date-time-fields">
          <label>{t('date')}
            <input type="date" required min={ukToday()} max="9999-12-31" value={date} onChange={(event) => {
              setDate(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
          <label>{t('startTime')}
            <input type="time" required value={time} onChange={(event) => {
              setTime(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
        </div>
        {validDate ? (
          <p className="booking-local-time">
            {selected ? t('selectedLocalTime', { date: format.fullDate(date), time: format.time(selected.instant) }) : format.fullDate(date)}
          </p>
        ) : null}
        {options.length === 2 ? (
          <label>{t('repeatedTime')}
            <select required value={selected?.instant ?? ''} onChange={(event) => { chooseRepeat(event.target.value); clearFeedback(); }}>
              <option value="">{t('chooseOffset')}</option>
              {options.map((option) => <option key={option.instant} value={option.instant}>{option.label}</option>)}
            </select>
          </label>
        ) : null}
        <label>{t('duration')}
          <select value={duration} onChange={(event) => { setDuration(Number(event.target.value)); clearFeedback(); }}>
            {[1, 2, 3, 4, 5, 6].map((hours) => <option key={hours} value={hours}>{format.duration(hours)}</option>)}
          </select>
        </label>
        {error ? <Problem message={t(error)} /> : null}
        <button type="submit" className="button primary">
          {t(pending ? 'confirming' : 'confirm')} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </fieldset>
      <div role="status">{confirmation ? <p className="success"><Check size={17} aria-hidden="true" />
        {t('confirmed', { interval: format.interval(confirmation) })}</p> : null}</div>
    </form>
  );
}
