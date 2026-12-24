import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { db } from './supabase';
import { setTheme, themes } from './Fun';

export function Settings({ me, onSaved }: { me: string; onSaved: () => void }) {
  const [username, setUsername] = useState('');
  const [picture, setPicture] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    db.from('profiles').select('*').eq('id', me).single().then(({ data }) => { if (data) { setUsername(data.username); setPicture(data.avatar_url); } });
    db.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ''));
  }, [me]);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.from('profiles').update({ username: username.trim().toLowerCase() }).eq('id', me);
    setNote(error ? 'Use a free name: 3 to 30 letters, numbers or _' : 'Username saved');
    onSaved();
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${me}/avatar`;
    const up = await db.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) return setNote(up.error.message);
    const url = `${db.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error } = await db.from('profiles').update({ avatar_url: url }).eq('id', me);
    if (!error) setPicture(url);
    setNote(error?.message ?? 'Picture saved');
    onSaved();
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.auth.updateUser({ password });
    setNote(error?.message ?? 'Password changed');
    if (!error) setPassword('');
  }

  return <div className="settings">
    <section><h3>Theme</h3><div className="themes">{themes.map(t => <button key={t} onClick={() => setTheme(t)}>{t}</button>)}</div></section>
    {note && <p role="status">{note}</p>}
    <section><h3>Profile picture</h3>
      <label className="pick"><span className="avatar">{picture ? <img src={picture} alt="" /> : username[0]?.toUpperCase()}</span>Change picture
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} /></label></section>
    <section><h3>Username</h3><form onSubmit={saveName}><input className="field" value={username} onChange={e => setUsername(e.target.value)} aria-label="Username" /><button className="primary">Save username</button></form></section>
    <section><h3>Account</h3><p>{email}</p>
      <form onSubmit={savePassword}><input className="field" type="password" required minLength={8} autoComplete="new-password" placeholder="New password" aria-label="New password" value={password} onChange={e => setPassword(e.target.value)} /><button className="primary">Change password</button></form></section>
    <button className="logout" onClick={() => db.auth.signOut()}>Log out</button>
  </div>;
}
