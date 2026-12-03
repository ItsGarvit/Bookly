import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { money } from '../../utils.js';

const blank = { name: '', description: '', durationMin: 30, price: 0, active: true };

export default function ServicesAdmin() {
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.get('/services?all=1').then(setServices).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const body = { ...form, durationMin: Number(form.durationMin), price: Number(form.price) };
    try {
      if (editingId) await api.put(`/services/${editingId}`, body);
      else await api.post('/services', body);
      setForm(blank);
      setEditingId(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggle = async (s) => {
    await api.put(`/services/${s.id}`, { ...s, active: !s.active });
    load();
  };

  const edit = (s) => { setEditingId(s.id); setForm({ name: s.name, description: s.description, durationMin: s.durationMin, price: s.price, active: s.active }); };

  return (
    <>
      <form className="card row wrap" onSubmit={submit}>
        <label className="grow">Name<input value={form.name} onChange={set('name')} required /></label>
        <label className="grow">Description<input value={form.description} onChange={set('description')} /></label>
        <label>Duration (min)<input type="number" min="15" step="15" value={form.durationMin} onChange={set('durationMin')} required /></label>
        <label>Price<input type="number" min="0" step="1" value={form.price} onChange={set('price')} required /></label>
        <button className="btn">{editingId ? 'Update' : 'Add service'}</button>
        {editingId && <button type="button" className="btn ghost" onClick={() => { setEditingId(null); setForm(blank); }}>Cancel</button>}
      </form>
      {error && <p className="error">{error}</p>}
      <div className="card">
        {services.map((s) => (
          <div className="booking" key={s.id} style={{ opacity: s.active ? 1 : 0.55 }}>
            <div>
              <strong>{s.name}</strong> {!s.active && <span className="chip gray">hidden</span>}
              <div className="muted">{s.durationMin} min · {money(s.price)} · {s.description}</div>
            </div>
            <div className="row">
              <button className="btn ghost" onClick={() => edit(s)}>Edit</button>
              <button className="btn ghost" onClick={() => toggle(s)}>{s.active ? 'Hide' : 'Show'}</button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
