import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { addDays, fmtLong, localDate, money, toMin, weekdayOf } from '../../utils.js';

const PX_PER_MIN = 1.5;

export default function Schedule() {
  const [date, setDate] = useState(localDate());
  const [bookings, setBookings] = useState([]);
  const [hours, setHours] = useState([]);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    Promise.all([api.get(`/bookings/admin?date=${date}`), api.get('/admin/stats')])
      .then(([b, s]) => { setBookings(b); setStats(s); })
      .catch((e) => setError(e.message));
  }, [date]);
  useEffect(load, [load]);
  useEffect(() => { api.get('/hours').then(setHours).catch(() => {}); }, []);

  const cancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    try { await api.del(`/bookings/${id}`); load(); } catch (e) { setError(e.message); }
  };

  const h = hours[weekdayOf(date)];
  const closed = h && h.open === null;
  // Timeline spans opening hours (falling back to 8–20), stretched to fit any bookings outside them
  let from = h?.open ? toMin(h.open) : 480;
  let to = h?.close ? toMin(h.close) : 1200;
  bookings.forEach((b) => { from = Math.min(from, Math.floor(b.startMin / 60) * 60); to = Math.max(to, b.startMin + 60); });
  from = Math.floor(from / 60) * 60;
  to = Math.ceil(to / 60) * 60;
  const ticks = [];
  for (let m = from; m <= to; m += 60) ticks.push(m);

  return (
    <>
      {stats && (
        <div className="stats">
          <div className="card stat"><span className="muted">Upcoming bookings</span><strong>{stats.upcoming}</strong></div>
          <div className="card stat"><span className="muted">Revenue, next 30 days</span><strong>{money(stats.revenueNext30Days)}</strong></div>
          <div className="card stat"><span className="muted">Cancellation rate</span><strong>{stats.cancellationRate}%</strong></div>
          <div className="card stat">
            <span className="muted">Top services</span>
            {stats.byService.slice(0, 3).map((s) => <small key={s.name}>{s.name} · {s.bookings}</small>)}
            {stats.byService.length === 0 && <small className="muted">No data yet</small>}
          </div>
        </div>
      )}

      <div className="card">
        <div className="row between">
          <button className="btn ghost" onClick={() => setDate(addDays(date, -1))}>←</button>
          <div className="center">
            <h3 style={{ margin: 0 }}>{fmtLong(date)}</h3>
            <button className="link" onClick={() => setDate(localDate())}>Today</button>
          </div>
          <button className="btn ghost" onClick={() => setDate(addDays(date, 1))}>→</button>
        </div>
        {error && <p className="error">{error}</p>}
        {closed && <p className="muted center">Closed on this day.</p>}
        <div className="timeline" style={{ height: (to - from) * PX_PER_MIN }}>
          {ticks.map((m) => (
            <div key={m} className="tick" style={{ top: (m - from) * PX_PER_MIN }}>
              <span>{String(m / 60).padStart(2, '0')}:00</span>
            </div>
          ))}
          {bookings.map((b) => {
            const dur = toMin(b.end) - b.startMin;
            return (
              <div key={b.id} className="event" style={{ top: (b.startMin - from) * PX_PER_MIN, height: dur * PX_PER_MIN - 2 }}>
                <div>
                  <strong>{b.customer.name}</strong> · {b.service.name}
                  <div className="muted">{b.start} – {b.end}{b.note ? ` · “${b.note}”` : ''}</div>
                </div>
                <button className="icon" title="Cancel booking" onClick={() => cancel(b.id)}>✕</button>
              </div>
            );
          })}
        </div>
        {bookings.length === 0 && !closed && <p className="muted center">No bookings for this day.</p>}
      </div>
    </>
  );
}
