import { useEffect, useState, type FormEvent } from 'react';
import { Avatar, presenceOf } from './Avatar';
import { db, type Profile } from './supabase';

type Choice = 'online' | 'idle' | 'invisible';

export function ProfileCard({ profile, onEdit, onSaved }: { profile: Profile; onEdit: () => void; onSaved: () => void }) {
  const key = `status-${profile.id}`;
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Choice>(() => (localStorage.getItem(key) as Choice) || 'online');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    localStorage.setItem(key, choice);
    let active = Date.now(), sent = '', at = 0;
    async function publish() {
      const presence = choice === 'invisible' ? 'offline' : choice === 'idle' || Date.now() - active > 300000 ? 'idle' : 'online';
      if (presence === sent && Date.now() - at < 30000) return;
      sent = presence; at = Date.now();
      const { error } = await db.from('profiles').update({ presence }).eq('id', profile.id);
      setError(error?.message ?? '');
      onSaved();
    }
    const move = () => { active = Date.now(); if (sent === 'idle') publish(); };
    const events = ['mousemove', 'keydown', 'pointerdown'];
    events.forEach(e => window.addEventListener(e, move));
    publish();
    const timer = setInterval(publish, 15000);
    return () => { clearInterval(timer); events.forEach(e => window.removeEventListener(e, move)); };
  }, [choice, profile.id, key, onSaved]);

  async function saveBio(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.from('profiles').update({ bio: bio.trim() }).eq('id', profile.id);
    setError(error?.message ?? '');
    onSaved();
  }

  async function logout() {
    await db.from('profiles').update({ presence: 'offline' }).eq('id', profile.id);
    await db.auth.signOut();
  }

  return <>
    <button className="who" onClick={() => setOpen(!open)} aria-expanded={open}>
      <Avatar p={profile} /><span><b>{profile.username}</b><small>{choice === 'invisible' ? 'invisible' : presenceOf(profile)}</small></span>
    </button>
    {open && <div className="profile-card">
      <div className="cover" />
      <div className="info">
        <Avatar p={profile} /><h3>{profile.username}</h3>
        <form onSubmit={saveBio}><input className="field" maxLength={60} value={bio} onChange={e => setBio(e.target.value)} placeholder="Set a status and press Enter" aria-label="Status message" /></form>
        <button className="primary" onClick={() => { setOpen(false); onEdit(); }}>✎ Edit profile</button>
        <label>Status<select className="field" value={choice} onChange={e => setChoice(e.target.value as Choice)}>
          <option value="online">🟢 Online</option><option value="idle">🌙 Idle</option><option value="invisible">⚪ Invisible</option>
        </select></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button onClick={logout}>Switch account</button>
      </div>
    </div>}
  </>;
}
