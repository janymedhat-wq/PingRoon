import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AudioLines, Bell, CalendarDays, ChevronDown, CircleHelp, Compass, Gamepad2, Gift, Hash, Headphones, LayoutGrid, MicOff, Pin, Plane, Plus, Search, SendHorizontal, ServerCog, Settings, Smile, Users, Video, Volume2 } from 'lucide-react';
import { members, seed, type Message } from './data';
import './styles.css';

const channels = ['general', 'tech-talk', 'physics', 'projects', 'gaming', 'off-topic'];
const rooms = [['General', 3], ['Gaming Room', 0], ['Study Room', 0], ['Chill Zone', 0]] as const;
const soon = 'Coming in a later update';

function Avatar({ name, dot }: { name: string; dot?: string }) {
  const hue = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
  return <span className="avatar" style={{ background: `linear-gradient(140deg,hsl(${hue} 60% 48%),#15121f)` }}>
    {name[0]}{dot && <i style={{ background: dot }} />}
  </span>;
}

function Card({ kind }: { kind: 'voice' | 'video' }) {
  const voice = kind === 'voice';
  return <div className={`card ${kind}`}>
    <span className="tile">{voice ? <Volume2 size={30} /> : <Video size={26} />}</span>
    <div><b>{voice ? 'General' : 'Video Call'}</b>
      <small>{voice ? 'Voice Channel • 3 members' : 'Started 2 min ago • 3 participants'}</small>
      {voice && <span className="stack">{members.slice(0, 3).map(m => <Avatar key={m.name} name={m.name} />)}</span>}
    </div>
    <button className={voice ? 'join' : 'call'} disabled title={soon}>{voice ? 'Join' : 'Join Call'}</button>
  </div>;
}

function App() {
  const [channel, setChannel] = useState('general');
  const [showMembers, setShowMembers] = useState(true);
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState<Record<string, Message[]>>({ general: seed });
  const messages = history[channel] ?? [];

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    setHistory(h => ({ ...h, [channel]: [...(h[channel] ?? []), { id: Date.now(), author: 'Medhat', time, text }] }));
    setDraft('');
  };

  return <div className="app">
    <header className="titlebar"><span className="logo"><AudioLines size={16} /></span>PingRoom</header>
    <nav className="rail" aria-label="Servers">
      {[AudioLines, Plus, Compass, Gamepad2, null, Plane, Plus].map((Icon, i) =>
        <button key={i} className={i ? '' : 'active'} aria-label={`Server ${i + 1}`}>{Icon ? <Icon /> : 'N'}</button>)}
    </nav>
    <aside className="sidebar">
      <div className="banner"><ChevronDown /><h1>PingRoom</h1><p>Connect. Chat. Meet.</p></div>
      <button className="row browse"><LayoutGrid size={18} />Browse Channels<kbd>⌘K</kbd></button>
      <h2>Text channels</h2>
      {channels.map(c => <button key={c} className={`row ${c === channel ? 'on' : ''}`} onClick={() => setChannel(c)}><Hash size={17} />{c}</button>)}
      <h2>Voice channels</h2>
      {rooms.map(([r, n]) => <button key={r} className="row" title={soon}><Volume2 size={17} />{r}<kbd>0{n} / 10</kbd></button>)}
    </aside>
    <div className="me"><Avatar name="Medhat" dot="#22c55e" /><div><b>Medhat</b><small>Online</small></div><MicOff size={19} /><Headphones size={19} /><Settings size={19} /></div>
    <main>
      <div className="top"><Hash /><b>{channel}</b><span>Chat about anything here!</span>
        <Bell size={20} /><Pin size={20} />
        <button onClick={() => setShowMembers(v => !v)} aria-label="Toggle members"><Users size={20} /></button>
        <label><Search size={16} /><input placeholder="Search..." aria-label="Search" /></label><CircleHelp size={22} />
      </div>
      <div className="body">
        <section className="chat">
          <div className="messages">
            {!messages.length && <p className="empty">No messages in #{channel} yet. Say hello.</p>}
            {messages.map(m => <article key={m.id}><Avatar name={m.author} /><div>
              <b style={{ color: members.find(x => x.name === m.author)?.color }}>{m.author}</b><time>Today at {m.time}</time>
              {m.text && <p>{m.text}</p>}{m.card && <Card kind={m.card} />}
            </div></article>)}
          </div>
          <div className="composer"><Plus />
            <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && send()} placeholder={`Message #${channel}...`} aria-label="Message" />
            <Gift /><b>GIF</b><Smile />
            <button onClick={send} aria-label="Send"><SendHorizontal color="#6d6bff" /></button>
          </div>
        </section>
        {showMembers && <aside className="members">
          <h3>Members — {members.length}</h3>
          {members.map(m => <div key={m.name} className={`member ${m.status === 'Offline' ? 'off' : ''}`}><Avatar name={m.name} dot={m.dot} /><div><b style={{ color: m.color }}>{m.name}{m.name === 'Medhat' && ' 👑'}</b><small>{m.status}</small></div></div>)}
          <h3>Quick Actions</h3>
          {([[Video, 'Start a Meeting'], [ServerCog, 'Create Server'], [CalendarDays, 'Schedule Meeting']] as const).map(([Icon, t]) =>
            <button key={t} className="action" disabled title={soon}><Icon size={18} />{t}</button>)}
        </aside>}
      </div>
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
