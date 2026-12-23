import { useState, type FormEvent } from 'react';
import { configured, db } from './supabase';

type Mode = 'login' | 'register' | 'forgot' | 'reset';
const titles = {
  login: ['Welcome back!', 'Good to see you again.', 'Log in'],
  register: ['Create an account', 'Your rooms are waiting.', 'Register'],
  forgot: ['Reset your password', 'We’ll email you a reset link.', 'Send link'],
  reset: ['Choose a new password', 'Use at least 8 characters.', 'Save password'],
} as const;

export function Login({ start = 'login', onDone }: { start?: Mode; onDone?: () => void }) {
  const [mode, setMode] = useState<Mode>(start);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState(configured ? '' : 'Add your Supabase URL and key to apps/web/.env.local, then restart.');
  const [busy, setBusy] = useState(false);
  const [title, subtitle, action] = titles[mode];
  const go = (next: Mode) => { setMode(next); setNote(''); };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const options = { emailRedirectTo: location.origin };
    const { data, error } =
      mode === 'login' ? await db.auth.signInWithPassword({ email, password })
      : mode === 'register' ? await db.auth.signUp({ email, password, options })
      : mode === 'forgot' ? await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin })
      : await db.auth.updateUser({ password });
    setBusy(false);
    if (error) return setNote(error.message);
    if (mode === 'register' && data && 'session' in data && !data.session) setNote('Check your email to confirm your account.');
    if (mode === 'forgot') setNote('If that account exists, a reset link is on its way.');
    if (mode === 'reset') onDone?.();
  }

  return <div className="login"><div className="auth-card">
    <form onSubmit={submit}>
      <h1>{title}</h1><p>{subtitle}</p>
      {mode !== 'reset' && <label>Email<input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>}
      {mode !== 'forgot' && <label>Password<input type="password" required minLength={mode === 'login' ? undefined : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>}
      {mode === 'login' && <button type="button" className="link" onClick={() => go('forgot')}>Forgot your password?</button>}
      <button className="primary" disabled={busy || !configured}>{busy ? 'Please wait…' : action}</button>
      {mode !== 'reset' && <p className="switch">{mode === 'login' ? 'Need an account?' : 'Already have an account?'}{' '}
        <button type="button" className="link" onClick={() => go(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Register' : 'Log in'}</button></p>}
      {note && <p role="status">{note}</p>}
    </form>
    <div className="auth-side">
      <span aria-hidden="true">
        <svg viewBox="0 0 48 48" width="96" height="96" stroke="#fff" strokeWidth="4" strokeLinecap="round"><path d="M8 20v8M16 12v24M24 6v36M32 14v20M40 20v8" /></svg>
      </span>
      <h2>PingRoom</h2><p>Connect. Chat. Meet.</p>
    </div>
  </div></div>;
}
