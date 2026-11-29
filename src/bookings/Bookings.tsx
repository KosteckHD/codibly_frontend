import { useEffect, useRef, useState } from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { apiMessage, cancelReservation, createReservation, loadChargers, loadReservations } from '../api';
import type { BookingInput, Charger, Reservation } from '../api';
import { Loading, Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { addDays, isDateInputValue, localParts, localToday } from '../time';
import { useResource } from '../useResource';
import { BookingForm } from './BookingForm';
import { Calendar, CALENDAR_DAYS, useCalendarOccupancy } from './Calendar';
import type { CalendarView } from './Calendar';
import { downloadReservation } from './calendar-export';

type SelectedRecommendation = { value: Recommendation; revision: number };

function BookingControls({ chargers, chargerId, onChargerChange, recommendation, onBook, calendarRevision }: {
  chargers: Charger[];
  chargerId: string;
  onChargerChange: (id: string) => void;
  recommendation?: Recommendation;
  onBook: (booking: BookingInput) => Promise<Reservation>;
  calendarRevision: number;
}) {
  const [date, setDate] = useState(() => recommendation ? localParts(recommendation.startsAt).date : localToday());
  const [view, setView] = useState<CalendarView>(() => ({ start: date, day: date }));
  const occupancy = useCalendarOccupancy(chargerId, view.start, calendarRevision);

  function changeDate(day: string) {
    setDate(day);
    if (!isDateInputValue(day)) return;

    setView(({ start }) => {
      const inView = day >= start && day < addDays(start, CALENDAR_DAYS);
      return { start: inView ? start : day, day };
    });
  }

  return (
    <div className="booking-grid">
      <BookingForm chargers={chargers} chargerId={chargerId} onChargerChange={onChargerChange}
        date={date} onDateChange={changeDate} recommendation={recommendation} onBook={onBook} occupancy={occupancy} />
      <Calendar view={view} onViewChange={setView} occupancy={occupancy} />
    </div>
  );
}

function ReservationList({ chargers, reservations, onCancel }: {
  chargers: Charger[];
  reservations: Reservation[];
  onCancel: (id: string) => void;
}) {
  const { t, format } = useLocale();
  const byId = new Map(chargers.map((charger) => [charger.id, charger]));
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let nextChange = Infinity;
    for (const reservation of reservations) {
      if (reservation.canceledAt) continue;
      for (const instant of [reservation.startsAt, reservation.endsAt]) {
        const timestamp = Date.parse(instant);
        if (timestamp > now) nextChange = Math.min(nextChange, timestamp);
      }
    }
    if (!Number.isFinite(nextChange)) return;

    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(nextChange - Date.now(), 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [reservations, now]);

  const active = reservations.filter(({ canceledAt, endsAt }) => !canceledAt && Date.parse(endsAt) > now);
  const history = reservations.filter(({ canceledAt, endsAt }) => canceledAt || Date.parse(endsAt) <= now).toReversed();

  function renderList(items: Reservation[], archived = false) {
    return (
      <ul className="reservation-list">
        {items.map((reservation) => {
          const charger = byId.get(reservation.chargerId);
          const name = charger?.name ?? t('charger');
          const interval = format.interval(reservation, { showYear: archived });
          const status = archived
            ? (reservation.canceledAt ? 'cancelled' : 'bookingCompleted')
            : (Date.parse(reservation.startsAt) <= now ? 'bookingInProgress' : 'bookingUpcoming');
          return (
            <li key={reservation.id}>
              <div>
                <p className="reservation-title"><strong>{name}</strong><span>{t(status)}</span></p>
                <p>{interval} · {format.duration(reservation.durationHours)}</p>
              </div>
              {!archived ? (
                <div className="reservation-actions">
                  <button className="button secondary" type="button" aria-label={t('exportLabel', { charger: name, interval })}
                    onClick={() => downloadReservation(reservation, t('eventTitle', { charger: name }), charger?.location ?? '')}>
                    <CalendarPlus size={17} aria-hidden="true" /> {t('exportCalendar')}
                  </button>
                  <button className="button secondary" type="button" onClick={() => onCancel(reservation.id)}
                    aria-label={t('cancelLabel', { charger: name, interval })}>
                    {t('cancel')}
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      {active.length ? renderList(active) : <p className="empty-list">{t(history.length ? 'noActiveBookings' : 'emptyBookings')}</p>}
      {history.length ? (
        <details className="booking-history">
          <summary>{t('bookingHistory', { count: history.length })}</summary>
          {renderList(history, true)}
        </details>
      ) : null}
    </>
  );
}

export function Bookings({ selection }: { selection?: SelectedRecommendation }) {
  const { t } = useLocale();
  const [selectedChargerId, selectCharger] = useState('');
  const [calendarRevision, refreshCalendar] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [cancelError, setCancelError] = useState<Message>();
  const activeWrite = useRef(false);
  const chargers = useResource(loadChargers);
  const reservations = useResource(loadReservations);
  const chargerList = chargers.result.status === 'ready' ? chargers.result.data.chargers : [];
  const chargerId = chargerList.find((charger) => charger.id === selectedChargerId)?.id ?? chargerList[0]?.id;

  async function book(input: BookingInput) {
    if (activeWrite.current) throw new Error('Another booking action is in progress');
    activeWrite.current = true;
    setCancelled(false);
    setCancelError(undefined);
    try {
      const { reservation } = await createReservation(input);
      reservations.reload();
      return reservation;
    } catch (error) {
      reservations.reload();
      throw error;
    } finally {
      refreshCalendar((revision) => revision + 1);
      activeWrite.current = false;
    }
  }

  async function cancel(id: string) {
    if (activeWrite.current) return;
    activeWrite.current = true;
    setCancelled(false);
    setCancelError(undefined);
    try {
      await cancelReservation(id);
      setCancelled(true);
      refreshCalendar((revision) => revision + 1);
      reservations.reload();
    } catch (error) {
      setCancelError(apiMessage(error, 'cancelFailed'));
    } finally {
      activeWrite.current = false;
    }
  }

  return (
    <section className="booking-section" aria-labelledby="booking-heading">
      <div className="section-heading">
        <h2 id="booking-heading" tabIndex={-1}>{t('bookHeading')}</h2>
        <p>{t('bookingIntro')}</p>
      </div>
      {chargers.result.status === 'loading' ? <Loading label={t('loadingChargers')} /> : null}
      {chargers.result.status === 'error' ? <Problem message={t(apiMessage(chargers.result.error, 'chargersFailed'))} retry={chargers.reload} /> : null}
      {chargers.result.status === 'ready' ? chargerId ? (
        <BookingControls key={selection?.revision ?? 0} chargers={chargerList} chargerId={chargerId} onChargerChange={selectCharger}
          recommendation={selection?.value} onBook={book} calendarRevision={calendarRevision} />
      ) : <p>{t('noChargers')}</p> : null}
      <div className="my-bookings" id="my-bookings">
        <h3>{t('myBookings')}</h3>
        <div role="status">{cancelled ? <p className="success"><Check size={17} aria-hidden="true" />{t('cancellationConfirmed')}</p> : null}</div>
        {cancelError ? <Problem message={t(cancelError)} /> : null}
        {reservations.result.status === 'loading' ? <Loading label={t('loadingBookings')} /> : null}
        {reservations.result.status === 'error' ? <Problem message={t(apiMessage(reservations.result.error, 'bookingsFailed'))}
          retry={reservations.reload} /> : null}
        {reservations.result.status === 'ready' ? (
          <ReservationList chargers={chargerList} reservations={reservations.result.data.reservations}
            onCancel={(id) => { void cancel(id); }} />
        ) : null}
      </div>
    </section>
  );
}
