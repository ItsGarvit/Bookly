import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { fmtDate, isPast, money } from '../utils.js';

function BookingRow({ b, onCancel }) {
  return (
    <div className="booking">
      <div>
        <strong>{b.service.name}</strong>
        <div className="muted">{fmtDate(b.date)} · {b.start} – {b.end} · {money(b.price)}</div>
        {b.note && <small className="muted">“{b.note}”</small>}
      </div>
      <div className="row">
        {b.status === 'cancelled' && <span className="chip gray">cancelled</span>}
        {onCancel && <button className="btn ghost" onClick={() => onCancel(b.id)}>Cancel</button>}
      </div>
    </div>
  );
}

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/bookings/mine').then(setBookings).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const cancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    setError('');
    try {
      await api.del(`/bookings/${id}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!bookings) return <p className="muted">Loading…</p>;

  const upcoming = bookings
    .filter((b) => b.status === 'confirmed' && !isPast(b.date, b.startMin))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const history = bookings.filter((b) => !upcoming.includes(b));

  return (
    <>
      <h2>My bookings</h2>
      {error && <p className="error">{error}</p>}
      <section className="card">
        <h3>Upcoming</h3>
        {upcoming.length === 0 ? <p className="muted">Nothing booked yet.</p> : upcoming.map((b) => <BookingRow key={b.id} b={b} onCancel={cancel} />)}
      </section>
      {history.length > 0 && (
        <section className="card">
          <h3>History</h3>
          {history.map((b) => <BookingRow key={b.id} b={b} />)}
        </section>
      )}
    </>
  );
}
