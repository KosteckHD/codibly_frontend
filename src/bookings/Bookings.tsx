import { useRef, useState } from 'react';
import { CalendarDays, Check, MapPin } from 'lucide-react';
import { apiMessage, cancelReservation, createReservation, loadChargers, loadReservations } from '../api';
import type { Charger, Reservation } from '../api';
import { Loading, Problem } from '../Feedback';
import type { Recommendation } from '../forecast/ChargingRecommendation';
import { intervalLabel, localParts, ukToday } from '../time';
import { useResource } from '../useResource';
import { BookingForm } from './BookingForm';
import { Calendar } from './Calendar';

type SelectedRecommendation = { value: Recommendation; revision: number };

function ReservationList({ chargers, reservations, onCancel }: {
  chargers: Charger[];
  reservations: Reservation[];
  onCancel: (id: string) => void;
}) {
  const names = new Map(chargers.map((charger) => [charger.id, charger.name]));
  return reservations.length ? (
    <ul className="reservation-list">
      {reservations.map((reservation) => (
        <li key={reservation.id}>
          <div>
            <strong>{names.get(reservation.chargerId) ?? 'Charger'}</strong>
            <p>{intervalLabel(reservation)} · {reservation.durationHours}h</p>
          </div>
          {reservation.canceledAt ? <span className="cancelled">Cancelled</span> : (
            <button className="button secondary" type="button" onClick={() => onCancel(reservation.id)}
              aria-label={'Cancel booking at ' + (names.get(reservation.chargerId) ?? 'charger') + ', ' + intervalLabel(reservation)}>
              Cancel
            </button>
          )}
        </li>
      ))}
    </ul>
  ) : <p className="empty-list">Your bookings will appear here after you reserve a charger.</p>;
}

export function Bookings({ selection }: { selection?: SelectedRecommendation }) {
  const [selectedChargerId, selectCharger] = useState('');
  const [calendarRevision, refreshCalendar] = useState(0);
  const [notice, setNotice] = useState('');
  const [cancelError, setCancelError] = useState('');
  const activeWrite = useRef(false);
  const chargers = useResource(loadChargers);
  const reservations = useResource(loadReservations);
  const chargerList = chargers.result.status === 'ready' ? chargers.result.data.chargers : [];
  const chargerId = chargerList.find((charger) => charger.id === selectedChargerId)?.id ?? chargerList[0]?.id;
  const calendarDate = selection ? localParts(selection.value.startsAt).date : ukToday();

  async function book(input: Parameters<typeof createReservation>[0]) {
    if (activeWrite.current) throw new Error('Another booking action is in progress');
    activeWrite.current = true;
    setNotice('');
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
    setNotice('');
    setCancelError('');
    try {
      await cancelReservation(id);
      setNotice('Booking cancelled.');
      refreshCalendar((revision) => revision + 1);
      reservations.reload();
    } catch (error) {
      setCancelError(apiMessage(error, 'Could not cancel the booking. Try again.'));
    } finally {
      activeWrite.current = false;
    }
  }

  return (
    <section className="booking-section" aria-labelledby="booking-heading">
      <div className="section-heading booking-heading">
        <span className="section-icon"><MapPin size={21} aria-hidden="true" /></span>
        <div>
          <h2 id="booking-heading" tabIndex={-1}>Book a charger</h2>
          <p>Choose a charger and reserve a time. All times are UK local time.</p>
        </div>
      </div>
      {chargers.result.status === 'loading' ? <Loading label="Loading chargers…" /> : null}
      {chargers.result.status === 'error' ? <Problem message={apiMessage(chargers.result.error, 'Could not load chargers.')} retry={chargers.reload} /> : null}
      {chargers.result.status === 'ready' ? chargerId ? (
        <div className="booking-grid">
          <BookingForm key={'form-' + (selection?.revision ?? 0)} chargers={chargerList} chargerId={chargerId} onChargerChange={selectCharger}
            recommendation={selection?.value} onBook={book} />
          <Calendar key={'calendar-' + (selection?.revision ?? 0)} chargerId={chargerId} initialDay={calendarDate} revision={calendarRevision} />
        </div>
      ) : <p>No chargers are available. Try again later.</p> : null}
      <div className="my-bookings" id="my-bookings">
        <h3><CalendarDays size={20} aria-hidden="true" /> My bookings</h3>
        <div role="status">{notice ? <p className="success"><Check size={17} aria-hidden="true" />{notice}</p> : null}</div>
        {cancelError ? <Problem message={cancelError} /> : null}
        {reservations.result.status === 'loading' ? <Loading label="Loading your bookings…" /> : null}
        {reservations.result.status === 'error' ? <Problem message={apiMessage(reservations.result.error, 'Could not load your bookings.')}
          retry={reservations.reload} /> : null}
        {reservations.result.status === 'ready' ? (
          <ReservationList chargers={chargerList} reservations={reservations.result.data.reservations}
            onCancel={(id) => { void cancel(id); }} />
        ) : null}
      </div>
    </section>
  );
}
