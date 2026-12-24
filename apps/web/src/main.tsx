import { StrictMode, useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Login } from './Login';
import { GroupSettings } from './GroupSettings';
import { badge, NotifyButton, useUnread } from './Unread';
import { MessageList, useLive, type Msg } from './MessageList';
import { Avatar } from './Avatar';
import { ProfileCard } from './ProfileCard';
import { Attachment, Composer } from './Composer';
import { Call, type Ring } from './Call';
import { CallAlert } from './CallAlert';
import { Settings } from './Settings';
import { AudioLines, Plus, Search, Settings as Cog, Users } from 'lucide-react';
import { Friends } from './Friends';
import { db, recovering, type Group, type Message, type Profile } from './supabase';
import './styles.css';

function Chat({ group, me, answer, onAnswered, onGroupChanged, onLeft }: { onGroupChanged: () => void; onLeft: () => void; group: Group; me: string; answer?: Ring; onAnswered: () => void }) {
  const [panel, setPanel] = useState(true);
  const [find, setFind] = useState('');
  const [reply, setReply] = useState<Msg>();
  const isDm = group.owner === '';
  const [messages, setMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [friend, setFriend] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [m, p] = await Promise.all([
      db.from('messages').select('id, body, created_at, file_path, file_name, profiles!messages_user_id_fkey(*), user_id, reply_to, edited_at, pinned, reactions(user_id, emoji)').eq('group_id', group.id).order('id', { ascending: false }).limit(100),
      db.from('group_members').select('profiles(*)').eq('group_id', group.id),
    ]);
    if (m.error || p.error) return setError((m.error ?? p.error)!.message);
    setMessages((m.data as unknown as Message[]).reverse());
    setMembers((p.data as unknown as { profiles: Profile }[]).map(x => x.profiles));
  }, [group.id]);

  const { typing, ping, changed } = useLive(group.id, load);

  useEffect(() => {
    const filter = `group_id=eq.${group.id}`;
    const live = db.channel(`group-${group.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter }, load)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members', filter }, load)
      .subscribe(() => load());
    const poll = setInterval(load, 30000);
    return () => { clearInterval(poll); void db.removeChannel(live); };
  }, [group.id, load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.rpc('add_member', { gid: group.id, friend: friend.trim() });
    setError(error?.message ?? '');
    if (!error) { setFriend(''); load(); }
  }

  return <main>
    <div className="top">
      {isDm && members.filter(p => p.id !== me).map(p => <Avatar key={p.id} p={p} />)}
      <b>{group.name}</b><span>{isDm ? '' : `${members.length} members`}</span>
      {!isDm && <GroupSettings group={group} me={me} members={members} onChanged={() => { load(); onGroupChanged(); }} onLeft={onLeft} />}
      <Call groupId={group.id} answer={answer} onAnswered={onAnswered} />
      <button onClick={() => setPanel(!panel)} title="Members" aria-label="Members"><Users size={20} /></button>
      <label><Search size={16} /><input value={find} onChange={e => setFind(e.target.value)} placeholder="Search messages" aria-label="Search messages" /></label>
    </div>
    <div className="body">
      <section className="chat">
        <MessageList groupId={group.id} me={me} all={messages as Msg[]} messages={(messages as Msg[]).filter(m => m.body.toLowerCase().includes(find.toLowerCase()))} onReply={setReply} onChanged={changed} onError={setError} />
        {typing && <small className="typing">{typing} is typing…</small>}
        {error && <p className="error" role="alert">{error}</p>}
        <Composer placeholder={`Message ${isDm ? '@' : '#'}${group.name}`} replyTo={reply} onCancelReply={() => setReply(undefined)} onTyping={() => ping(members.find(p => p.id === me)?.username ?? 'Someone')} groupId={group.id} onSent={load} onError={setError} />
      </section>
      {panel && <aside className="members">
        <h3>Members</h3>
        {members.map(p => <div className="member" key={p.id}><Avatar p={p} /><b>{p.username}{p.bio && <small>{p.bio}</small>}</b></div>)}
        {group.owner === me && <form onSubmit={add}>
          <input list="friends" className="field" value={friend} onChange={e => setFriend(e.target.value)} placeholder="Friend’s username" aria-label="Friend’s username" />
          <button className="primary">Add friend</button>
        </form>}
      </aside>}
    </div>
  </main>;
}

function Home({ me }: { me: string }) {
  const [profile, setProfile] = useState<Profile>();
  const [username, setUsername] = useState('');
  const [groups, setGroups] = useState<(Group & { dm_key: string | null })[]>([]);
  const [friends, setFriends] = useState<Profile[]>([]);
  const [view, setView] = useState('friends');
  const [answer, setAnswer] = useState<Ring>();
  const [dm, setDm] = useState<Group>();
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const [p, g, f] = await Promise.all([
      db.from('profiles').select('*').eq('id', me).single(),
      db.from('groups').select('*').order('name'),
      db.from('friendships').select('requester:profiles!friendships_requester_fkey(*), addressee:profiles!friendships_addressee_fkey(*)').eq('accepted', true),
    ]);
    const error = p.error ?? g.error ?? f.error;
    if (error) return setNote(error.message);
    setProfile(p.data); setUsername(p.data.username); setGroups(g.data ?? []);
    setFriends((f.data as unknown as { requester: Profile; addressee: Profile }[]).map(r => r.requester.id === me ? r.addressee : r.requester));
  }, [me]);

  useEffect(() => {
    load();
    const live = db.channel('home')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_members', filter: `user_id=eq.${me}` }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships' }, load)
      .subscribe();
    window.addEventListener('focus', load);
    const refresh = setInterval(load, 30000);
    return () => { clearInterval(refresh); window.removeEventListener('focus', load); void db.removeChannel(live); };
  }, [me, load]);

  const show = (next: string) => { setView(next); setNote(''); load(); };

  async function openDm(friend: Profile) {
    const { data, error } = await db.rpc('open_dm', { friend: friend.id });
    if (error) return setNote(error.message);
    setDm({ id: data, name: friend.username, owner: '' });
    show(data);
  }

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
    setName(''); show(data);
  }

  const servers = groups.filter(g => !g.dm_key);
  const group = dm?.id === view ? dm : servers.find(g => g.id === view);
  const unread = useUnread(me, group?.id);
  return <div className="app">
    <header className="titlebar">PingRoom</header>
    <CallAlert me={me} onJoin={(ring, name, isDm) => { if (isDm) setDm({ id: ring.group_id, name, owner: '' }); setAnswer(ring); show(ring.group_id); }} />
    <nav className="rail" aria-label="Groups">
      <button className={view === 'friends' ? 'active' : ''} onClick={() => show('friends')} title="Home"><AudioLines /></button>
      {servers.map(g => <button key={g.id} className={view === g.id ? 'active' : ''} onClick={() => show(g.id)} title={g.name}>{g.picture ? <img className="gpic" src={g.picture} alt="" /> : g.name.slice(0, 2).toUpperCase()}{badge(unread.group(g.id))}</button>)}
      <button onClick={() => show('new')} title="Create group"><Plus /></button>
    </nav>
    <aside className="sidebar">
      <NotifyButton />
      <input className="field find" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find a conversation" aria-label="Find a conversation" />
      <button className={`row ${view === 'friends' ? 'on' : ''}`} onClick={() => show('friends')}><Users size={18} />Friends</button>
      <h2>Direct messages</h2>
      {friends.filter(f => f.username.includes(search.toLowerCase())).map(f =>
        <button key={f.id} className={`row ${group === dm && dm?.name === f.username ? 'on' : ''}`} onClick={() => openDm(f)}><Avatar p={f} />{f.username}{badge(unread.friend(f.id))}</button>)}
      {!friends.length && <p className="hint">Add a friend to start chatting.</p>}
      <datalist id="friends">{friends.map(f => <option key={f.id} value={f.username} />)}</datalist>
    </aside>
    <div className="me">
      {profile && <ProfileCard profile={profile} onEdit={() => show('settings')} onSaved={load} />}
      <button onClick={() => show('settings')} aria-label="Settings" title="Settings"><Cog size={20} /></button>
    </div>
    {group ? <Chat onGroupChanged={load} onLeft={() => show('friends')} key={group.id} group={group} me={me} answer={answer} onAnswered={() => setAnswer(undefined)} /> : <main>
      {view !== 'friends' && <div className="top"><b>{view === 'settings' ? 'Settings' : 'Create a group'}</b></div>}
      <div className="page">
        {view === 'friends' && <Friends me={me} onMessage={openDm} />}
        {view === 'new' && <form onSubmit={create}>
          <input className="field" required maxLength={50} value={name} onChange={e => setName(e.target.value)} placeholder="Group name" aria-label="Group name" />
          <button className="primary">Create group</button>
        </form>}
        {view === 'settings' && <Settings me={me} onSaved={load} />}
        {note && <p className="error" role="status">{note}</p>}
      </div>
    </main>}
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
