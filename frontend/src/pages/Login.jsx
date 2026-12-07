import { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { useAuth } from '../auth.jsx';

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { await login(email, password); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-xl bg-navy-900 font-serif text-2xl font-bold text-gold-400">N</div>
          <h1 className="font-serif text-2xl font-bold text-navy-900">Neuronix Admin</h1>
          <p className="text-sm text-navy-700/70">Sign in to the document portal</p>
          <div className="mx-auto mt-3 h-0.5 w-12 bg-gold-500" />
        </div>
        <label className="label">Email</label>
        <div className="relative mb-4"><Mail size={16} className="absolute left-3 top-3 text-navy-200" /><input className="input pl-9" type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <label className="label">Password</label>
        <div className="relative mb-4"><Lock size={16} className="absolute left-3 top-3 text-navy-200" /><input className="input pl-9" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
