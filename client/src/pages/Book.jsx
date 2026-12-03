import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { addDays, fmtLong, localDate, money, weekdayOf } from '../utils.js';

const DAYS_SHOWN = 14;

export default function Book() {
  const [services, setServices] = useState([]);
  const [hours, setHours] = useState([]);
  const [service, setService] = useState(null);
  const [date, setDate] = useState(localDate());
  const [slots, setSlots] = useState(null);
  const [slot, setSlot] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/services'), api.get('/hours')])
      .then(([s, h]) => { setServices(s); setHours(h); })
      .catch((e) => setError(e.message));
  }, []);

  const loadSlots = useCallback(() => {
    if (!service) return;
    setSlots(null);
    api.get(`/availability?serviceId=${service.id}&date=${date}`)
      .then((d) => setSlots(d.slots))
      .catch((e) => setError(e.message));
  }, [service, date]);

  useEffect(() => { setSlot(null); loadSlots(); }, [loadSlots]);

  const isClosed = (d) => hours.length > 0 && hours[weekdayOf(d)]?.open === null;
  const today = localDate();
  const days = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(today, i));

  const confirm = async () => {
    setError('');
    setBusy(true);
    try {
      const b = await api.post('/bookings', { serviceId: service.id, date, startMin: slot.startMin, note });
      setConfirmed(b);
      setNote('');
    } catch (err) {
      setError(err.message);
      loadSlots(); // the slot may have just been taken by someone else
      setSlot(null);
    } finally {
      setBusy(false);
    }
  };

  if (confirmed) {
    return (
      <div className="card success">
        <h2>✅ You're booked!</h2>
        <p><strong>{confirmed.service.name}</strong><br />{fmtLong(confirmed.date)}<br />{confirmed.start} – {confirmed.end}</p>
        <div className="row">
          <Link className="btn" to="/my">View my bookings</Link>
          <button className="btn ghost" onClick={() => { setConfirmed(null); setSlot(null); loadSlots(); }}>Book another</button>
        </div>
      </div>
    );
  }

  return (
    <>
      <h2>Book an appointment</h2>

      <section className="card">
        <h3>1. Choose a service</h3>
        <div className="services">
          {services.map((s) => (
            <button key={s.id} className={`service ${service?.id === s.id ? 'selected' : ''}`} onClick={() => setService(s)}>
              <strong>{s.name}</strong>
              <span className="muted">{s.description}</span>
              <span className="meta">{s.durationMin} min · {money(s.price)}</span>
            </button>
          ))}
          {services.length === 0 && <p className="muted">No services available yet.</p>}
        </div>
      </section>

      {service && (
        <section className="card">
          <h3>2. Pick a day</h3>
          <div className="days">
            {days.map((d) => (
              <button key={d} disabled={isClosed(d)} className={`day ${d === date ? 'selected' : ''}`} onClick={() => setDate(d)}>
                <small>{new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short' })}</small>
                <strong>{Number(d.slice(8))}</strong>
                <small>{isClosed(d) ? 'Closed' : new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short' })}</small>
              </button>
            ))}
          </div>
          <input type="date" min={today} max={addDays(today, 60)} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </section>
      )}

      {service && (
        <section className="card">
          <h3>3. Pick a time <span className="muted">— {fmtLong(date)}</span></h3>
          {slots === null && <p className="muted">Loading times…</p>}
          {slots?.length === 0 && <p className="muted">We're closed on this day. Please pick another.</p>}
          {slots && slots.length > 0 && slots.every((s) => !s.available) && <p className="muted">Fully booked. Try another day.</p>}
          <div className="slots">
            {slots?.map((s) => (
              <button key={s.startMin} disabled={!s.available} className={`slot ${slot?.startMin === s.startMin ? 'selected' : ''}`} onClick={() => setSlot(s)}>
                {s.start}
              </button>
            ))}
          </div>
        </section>
      )}

      {slot && (
        <section className="card">
          <h3>4. Confirm</h3>
          <p>
            <strong>{service.name}</strong> on {fmtLong(date)}, {slot.start} – {slot.end} · {money(service.price)}
          </p>
          <label>Note (optional)<input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Anything we should know?" /></label>
          <button className="btn" onClick={confirm} disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
        </section>
      )}
      {error && <p className="error">{error}</p>}
    </>
  );
}
