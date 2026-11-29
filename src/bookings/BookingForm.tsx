import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { apiMessage } from '../api';
import type { BookingInput, Charger, Reservation } from '../api';
import { Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { addHours, localParts, localTimeOptions, localToday, overlaps } from '../time';
import type { CalendarOccupancy } from './Calendar';

export function BookingForm({ chargers, chargerId, onChargerChange, date, onDateChange, recommendation, onBook, occupancy }: {
  chargers: Charger[];
  chargerId: string;
  onChargerChange: (id: string) => void;
  date: string;
  onDateChange: (date: string) => void;
  recommendation?: Recommendation;
  onBook: (booking: BookingInput) => Promise<Reservation>;
  occupancy: CalendarOccupancy;
}) {
  const { t, format } = useLocale();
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
  const interval = selected ? { startsAt: selected.instant, endsAt: addHours(selected.instant, duration) } : null;
  const chargerName = chargers.find(({ id }) => id === chargerId)?.name ?? t('charger');
  let availability: Message = 'availabilityUnchecked';
  if (interval && occupancy.result.status === 'ready') {
    if (occupancy.result.data.intervals.some((busy) => overlaps(interval, busy))) {
      availability = 'availabilityConflict';
    } else if (Date.parse(interval.startsAt) >= Date.parse(occupancy.from) &&
      Date.parse(interval.endsAt) <= Date.parse(occupancy.to)) {
      availability = 'availabilityClear';
    }
  }
  const problem = error ?? (!confirmation && availability === 'availabilityConflict' ? availability : undefined);

  function clearFeedback() {
    setError(undefined);
    setConfirmation(undefined);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setConfirmation(undefined);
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
      setError(undefined);
      setConfirmation(booking);
    } catch (cause) {
      setError(apiMessage(cause, 'bookingFailed'));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={(event) => { void submit(event); }} className="booking-form">
      <fieldset disabled={pending}>
        <label>{t('charger')}
          <select required value={chargerId} onChange={(event) => { onChargerChange(event.target.value); clearFeedback(); }}>
            {chargers.map((charger) => <option key={charger.id} value={charger.id}>{charger.name} · {charger.location}</option>)}
          </select>
        </label>
        <div className="date-time-fields">
          <label>{t('date')}
            <input type="date" required min={localToday()} max="9999-12-31" value={date} onChange={(event) => {
              onDateChange(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
          <label>{t('startTime')}
            <input type="time" required value={time} onChange={(event) => {
              setTime(event.target.value); chooseRepeat(''); clearFeedback();
            }} />
          </label>
        </div>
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
        {interval ? (
          <div className="booking-summary">
            <p className="booking-summary-title"><strong>{chargerName}</strong>
              {matchesRecommendation ? <span>{t('chosenTime')}</span> : null}
            </p>
            <p>{format.interval(interval, { showOffsets: options.length === 2 })}</p>
          </div>
        ) : null}
        <div className="booking-feedback" data-reserve-text={t('availabilityConflict')}>
          {problem ? <Problem message={t(problem)} /> : null}
          <div role="status">
            {confirmation ? (
              <p className="success"><Check size={17} aria-hidden="true" />
                {t('confirmed', { interval: format.interval(confirmation) })}
              </p>
            ) : interval && !problem ? <p className="booking-availability">{t(availability)}</p> : null}
          </div>
        </div>
        <button type="submit" className="button primary">
          {t(pending ? 'confirming' : 'confirm')} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </fieldset>
    </form>
  );
}
