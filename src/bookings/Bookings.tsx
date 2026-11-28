import { useRef, useState } from 'react';
import { CalendarDays, CalendarPlus, Check, MapPin } from 'lucide-react';
import { apiMessage, cancelReservation, createReservation, loadChargers, loadReservations } from '../api';
import type { Charger, Reservation } from '../api';
import { Loading, Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import type { Message } from '../messages';
import { useLocale } from '../preferences';
import { localParts, ukToday } from '../time';
import { useResource } from '../useResource';
import { BookingForm } from './BookingForm';
import { Calendar } from './Calendar';
import { downloadReservation } from './calendar-export';

type SelectedRecommendation = { value: Recommendation; revision: number };

function ReservationList({ chargers, reservations, onCancel }: {
  chargers: Charger[];
  reservations: Reservation[];
  onCancel: (id: string) => void;
}) {
  const { t, format } = useLocale();
  const byId = new Map(chargers.map((charger) => [charger.id, charger]));
  return reservations.length ? (
    <ul className="reservation-list">
      {reservations.map((reservation) => {
        const charger = byId.get(reservation.chargerId);
        const name = charger?.name ?? t('charger');
        const interval = format.interval(reservation);
        return (
          <li key={reservation.id}>
            <div>
              <strong>{name}</strong>
              <p>{interval} · {format.duration(reservation.durationHours)}</p>
            </div>
            {reservation.canceledAt ? <span className="cancelled">{t('cancelled')}</span> : (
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
            )}
          </li>
        );
      })}
    </ul>
  ) : <p className="empty-list">{t('emptyBookings')}</p>;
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
  const calendarDate = selection ? localParts(selection.value.startsAt).date : ukToday();

  async function book(input: Parameters<typeof createReservation>[0]) {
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
      <div className="section-heading booking-heading">
        <span className="section-icon"><MapPin size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="booking-heading" tabIndex={-1}>{t('bookHeading')}</h2>
          <p>{t('bookingIntro')}</p>
        </div>
      </div>
      {chargers.result.status === 'loading' ? <Loading label={t('loadingChargers')} /> : null}
      {chargers.result.status === 'error' ? <Problem message={t(apiMessage(chargers.result.error, 'chargersFailed'))} retry={chargers.reload} /> : null}
      {chargers.result.status === 'ready' ? chargerId ? (
        <div className="booking-grid">
          <BookingForm key={'form-' + (selection?.revision ?? 0)} chargers={chargerList} chargerId={chargerId} onChargerChange={selectCharger}
            recommendation={selection?.value} onBook={book} />
          <Calendar key={'calendar-' + (selection?.revision ?? 0)} chargerId={chargerId} initialDay={calendarDate} revision={calendarRevision} />
        </div>
      ) : <p>{t('noChargers')}</p> : null}
      <div className="my-bookings" id="my-bookings">
        <h3><CalendarDays size={20} aria-hidden="true" /> {t('myBookings')}</h3>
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
