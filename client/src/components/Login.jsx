import { useState } from 'react';
import { motion } from 'framer-motion';
import { Radar, Lock, Loader2 } from 'lucide-react';
import { login } from '../api.js';

/** Password gate shown when the app is protected and the user isn't logged in. */
export default function Login({ onSuccess }) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!password.trim()) return;
    setLoading(true);
    setError('');
    try {
      await login(password);
      onSuccess();
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="card w-full max-w-sm p-7"
      >
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600 shadow-glow">
            <Radar className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-50">AEO Optimizer</h1>
            <p className="text-xs text-slate-400">Enter the access password</p>
          </div>
        </div>

        <div className="relative">
          <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-xl border border-white/10 bg-ink-900/60 py-3 pl-10 pr-4 text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
          />
        </div>

        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <button type="submit" className="btn-primary mt-4 w-full py-3" disabled={loading}>
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />}
          {loading ? 'Checking…' : 'Unlock'}
        </button>
      </motion.form>
    </div>
  );
}
