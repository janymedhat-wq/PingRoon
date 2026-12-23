import { MessageCircle, MoreVertical, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Avatar, presenceOf } from './Avatar';
import { db, type Profile } from './supabase';

type Row = { accepted: boolean; requester: Profile; addressee: Profile };
const tabs = ['Online', 'All', 'Pending', 'Add Friend'] as const;

export function Friends({ me, onMessage }: { me: string; onMessage: (p: Profile) => void }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [tab, setTab] = useState<(typeof tabs)[number]>('Online');
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [menu, setMenu] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await db.from('friendships')
      .select('accepted, requester:profiles!friendships_requester_fkey(*), addressee:profiles!friendships_addressee_fkey(*)');
    if (error) return setNote(error.message);
    setRows(data as unknown as Row[]);
  }, []);

  useEffect(() => {
    const live = db.channel('friends')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'friendships' }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'friendships' }, load)
      .subscribe(() => load());
    const timer = setInterval(load, 30000);
    return () => { clearInterval(timer); void db.removeChannel(live); };
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const { error } = await db.rpc('send_request', { friend: name.trim() });
    setNote(error ? error.message : 'Request sent');
    if (!error) { setName(''); load(); }
  }

  async function change(row: Row, accept: boolean) {
    if (!accept && row.accepted && !window.confirm('Remove this friend?')) return;
    const table = db.from('friendships');
    const { error } = await (accept ? table.update({ accepted: true }) : table.delete())
      .match({ requester: row.requester.id, addressee: row.addressee.id });
    setNote(error?.message ?? ''); setMenu('');
    load();
  }

  const other = (r: Row) => (r.requester.id === me ? r.addressee : r.requester);
  const online = rows.filter(r => r.accepted && presenceOf(other(r)) !== 'offline');
  const list = (tab === 'Online' ? online : rows.filter(r => r.accepted === (tab !== 'Pending')))
    .filter(r => other(r).username.includes(search.trim().toLowerCase()));

  return <div className="fpage">
    <div className="ftabs"><b><Users size={18} /> Friends</b>
      {tabs.map(t => <button key={t} className={`${t === tab ? 'on' : ''} ${t === 'Add Friend' ? 'addtab' : ''}`} onClick={() => { setTab(t); setNote(''); }}>{t}</button>)}
    </div>
    <div className="fbody">
      <section>
        {note && <p role="status">{note}</p>}
        {tab === 'Add Friend' ? <form onSubmit={add}>
          <input className="field" required value={name} onChange={e => setName(e.target.value)} placeholder="Enter their username" aria-label="Friend’s username" />
          <button className="primary">Send friend request</button>
        </form> : <>
          <input className="field" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search" aria-label="Search friends" />
          <h3>{tab} — {list.length}</h3>
          {list.map(r => {
            const p = other(r), incoming = !r.accepted && r.addressee.id === me;
            return <div className="frow" key={p.id}>
              <Avatar p={p} />
              <div><b>{p.username}</b><small>{!r.accepted ? (incoming ? 'Incoming request' : 'Request sent') : p.bio || presenceOf(p)}</small></div>
              {r.accepted ? <>
                <button onClick={() => onMessage(p)} title="Message" aria-label="Message"><MessageCircle size={20} /></button>
                <button onClick={() => setMenu(menu === p.id ? '' : p.id)} title="More" aria-label="More"><MoreVertical size={20} /></button>
                {menu === p.id && <button className="danger" onClick={() => change(r, false)}>Remove friend</button>}
              </> : <>
                {incoming && <button onClick={() => change(r, true)}>Accept</button>}
                <button className="danger" onClick={() => change(r, false)}>{incoming ? 'Decline' : 'Cancel'}</button>
              </>}
            </div>;
          })}
        </>}
      </section>
      <aside><h3>Active Now</h3>
        {!online.length && <small>No friends are online right now.</small>}
        {online.map(r => { const p = other(r); return <div className="frow" key={p.id}><Avatar p={p} /><div><b>{p.username}</b><small>{p.bio || presenceOf(p)}</small></div></div>; })}
      </aside>
    </div>
  </div>;
}
