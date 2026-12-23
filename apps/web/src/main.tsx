import { StrictMode, useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Login } from './Login';
import { Friends } from './Friends';
import { db, recovering, type Group, type Message, type Profile } from './supabase';
import './styles.css';

function Avatar({ p }: { p: Profile }) {
  return <span className="avatar">{p.avatar_url ? <img src={p.avatar_url} alt="" /> : p.username[0].toUpperCase()}</span>;
}

function Chat({ group, me }: { group: Group; me: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [draft, setDraft] = useState('');
  const [friend, setFriend] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [m, p] = await Promise.all([
      db.from('messages').select('id, body, created_at, profiles(*)').eq('group_id', group.id).order('id', { ascending: false }).limit(100),
      db.from('group_members').select('profiles(*)').eq('group_id', group.id),
    ]);
    if (m.error || p.error) return setError((m.error ?? p.error)!.message);
    setMessages((m.data as unknown as Message[]).reverse());
    setMembers((p.data as unknown as { profiles: Profile }[]).map(x => x.profiles));
  }, [group.id]);

  useEffect(() => {
    const filter = `group_id=eq.${group.id}`;
    const live = db.channel(`group-${group.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members', filter }, load)
      .subscribe(() => load());
    return () => { void db.removeChannel(live); };
  }, [group.id, load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    const { error } = await db.from('messages').insert({ group_id: group.id, body });
    setError(error?.message ?? '');
    if (!error) { setDraft(''); load(); }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.rpc('add_member', { gid: group.id, friend: friend.trim() });
    setError(error?.message ?? '');
    if (!error) { setFriend(''); load(); }
  }

  return <main>
    <div className="top"><b>{group.name}</b><span>{members.length} member(s)</span></div>
    <div className="body">
      <section className="chat">
        <div className="messages">
          {!messages.length && <p className="empty">No messages yet. Say hello.</p>}
          {messages.map(m => <article key={m.id}><Avatar p={m.profiles} /><div>
            <b>{m.profiles.username}</b><time>{new Date(m.created_at).toLocaleString()}</time><p>{m.body}</p>
          </div></article>)}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <form className="composer" onSubmit={send}>
          <input value={draft} maxLength={2000} onChange={e => setDraft(e.target.value)} placeholder={`Message ${group.name}`} aria-label="Message" />
          <button>Send</button>
        </form>
      </section>
      <aside className="members">
        <h3>Members</h3>
        {members.map(p => <div className="member" key={p.id}><Avatar p={p} /><b>{p.username}</b></div>)}
        {group.owner === me && <form onSubmit={add}>
          <input list="friends" className="field" value={friend} onChange={e => setFriend(e.target.value)} placeholder="Friend’s username" aria-label="Friend’s username" />
          <button className="primary">Add friend</button>
        </form>}
      </aside>
    </div>
  </main>;
}

function Home({ me }: { me: string }) {
  const [profile, setProfile] = useState<Profile>();
  const [username, setUsername] = useState('');
  const [groups, setGroups] = useState<Group[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const [p, g] = await Promise.all([
      db.from('profiles').select('*').eq('id', me).single(),
      db.from('groups').select('*').order('name'),
    ]);
    if (p.error || g.error) return setNote((p.error ?? g.error)!.message);
    setProfile(p.data); setUsername(p.data.username); setGroups(g.data);
  }, [me]);

  useEffect(() => {
    load();
    const live = db.channel('my-groups')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members', filter: `user_id=eq.${me}` }, load)
      .subscribe();
    return () => { void db.removeChannel(live); };
  }, [me, load]);

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.from('profiles').update({ username: username.trim().toLowerCase() }).eq('id', me);
    setNote(error ? 'Use a free name: 3 to 30 letters, numbers or _' : 'Name saved');
    if (!error) load();
  }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${me}/avatar`;
    const up = await db.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) return setNote(up.error.message);
    const url = `${db.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error } = await db.from('profiles').update({ avatar_url: url }).eq('id', me);
    setNote(error?.message ?? 'Picture saved');
    load();
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    const { data, error } = await db.rpc('create_group', { group_name: name.trim() });
    if (error) return setNote(error.message);
    setName(''); await load(); setSelected(data);
  }

  const group = groups.find(g => g.id === selected);
  return <div className="app">
    <header className="titlebar">PingRoom</header>
    <aside className="sidebar">
      {profile && <div className="profile">
        <label title="Change picture"><Avatar p={profile} /><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} /><small>Change picture</small></label>
        <form onSubmit={saveName}><input className="field" value={username} onChange={e => setUsername(e.target.value)} aria-label="Username" /><button className="primary">Save name</button></form>
      </div>}
      <Friends me={me} />
      <h2>Groups</h2>
      {groups.map(g => <button key={g.id} className={`row ${g.id === selected ? 'on' : ''}`} onClick={() => setSelected(g.id)}>{g.name}</button>)}
      <form className="profile" onSubmit={create}>
        <input className="field" required maxLength={50} value={name} onChange={e => setName(e.target.value)} placeholder="New group name" aria-label="New group name" />
        <button className="primary">Create group</button>
      </form>
      {note && <p className="error" role="status">{note}</p>}
      <button className="row" onClick={() => db.auth.signOut()}>Log out</button>
    </aside>
    {group ? <Chat key={group.id} group={group} me={me} /> : <main><p className="messages empty">Pick a group, or create one.</p></main>}
  </div>;
}

function App() {
  const [user, setUser] = useState<string | null>();
  const [reset, setReset] = useState(recovering);
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, session) => setUser(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  if (user === undefined) return null;
  if (user && reset) return <Login start="reset" onDone={() => setReset(false)} />;
  return user ? <Home key={user} me={user} /> : <Login />;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
