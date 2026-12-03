import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { authenticate } = useAuth();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await authenticate(mode, mode === 'login' ? { email: form.email, password: form.password } : form);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="card auth" onSubmit={submit}>
        <h1>📅 Bookly</h1>
        <p className="muted">Book your next appointment in under a minute.</p>
        {mode === 'register' && <label>Name<input value={form.name} onChange={set('name')} required /></label>}
        <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
        <label>Password
          <input type="password" value={form.password} onChange={set('password')} minLength={mode === 'register' ? 8 : 1} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
        <p className="muted center">
          {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
            {mode === 'login' ? 'Create an account' : 'Log in'}
          </a>
        </p>
      </form>
    </div>
  );
}
