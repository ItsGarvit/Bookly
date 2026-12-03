import { useEffect, useState } from 'react';
import { api } from '../../api.js';

const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function HoursAdmin() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { api.get('/hours').then(setRows).catch((e) => setError(e.message)); }, []);

  const patch = (i, p) => setRows(rows.map((r, idx) => (idx === i ? { ...r, ...p } : r)));

  const save = async () => {
    setError(''); setMsg('');
    try {
      setRows(await api.put('/hours', rows));
      setMsg('Opening hours saved.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="card">
      <p className="muted">Existing bookings are not moved if you change hours; this only affects new bookings.</p>
      {rows.map((r, i) => (
        <div className="hours-row" key={r.weekday}>
          <label className="check">
            <input type="checkbox" checked={r.open !== null} onChange={(e) => patch(i, e.target.checked ? { open: '09:00', close: '17:00' } : { open: null, close: null })} />
            <strong>{NAMES[r.weekday]}</strong>
          </label>
          {r.open !== null ? (
            <div className="row">
              <input type="time" value={r.open} onChange={(e) => patch(i, { open: e.target.value })} />
              <span>to</span>
              <input type="time" value={r.close} onChange={(e) => patch(i, { close: e.target.value })} />
            </div>
          ) : <span className="muted">Closed</span>}
        </div>
      ))}
      {error && <p className="error">{error}</p>}
      {msg && <p className="pos">{msg}</p>}
      <button className="btn" onClick={save}>Save hours</button>
    </div>
  );
}
