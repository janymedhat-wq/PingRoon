import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { db, type Profile } from './supabase';

type Row = { accepted: boolean; requester: Profile; addressee: Profile };

export function Friends({ me }: { me: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [name, setName] = useState('');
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
    window.addEventListener('focus', load);
    return () => { window.removeEventListener('focus', load); void db.removeChannel(live); };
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
    setNote(error?.message ?? '');
    load();
  }

  const other = (r: Row) => (r.requester.id === me ? r.addressee : r.requester);

  return <section className="friends">
    <h2>Friends</h2>
    <form onSubmit={add}><input className="field" required value={name} onChange={e => setName(e.target.value)} placeholder="Friend’s username" aria-label="Add friend by username" /><button className="primary">Send request</button></form>
    {note && <p role="status">{note}</p>}
    {rows.map(r => {
      const p = other(r), incoming = !r.accepted && r.addressee.id === me;
      return <div className="friend" key={p.id}>
        <span className="avatar">{p.avatar_url ? <img src={p.avatar_url} alt="" /> : p.username[0].toUpperCase()}</span>
        <b>{p.username}{!r.accepted && <small>{incoming ? 'wants to be friends' : 'request sent'}</small>}</b>
        {incoming && <button onClick={() => change(r, true)}>Accept</button>}
        <button onClick={() => change(r, false)}>{r.accepted ? 'Remove' : incoming ? 'Decline' : 'Cancel'}</button>
      </div>;
    })}
    <datalist id="friends">{rows.filter(r => r.accepted).map(r => <option key={other(r).id} value={other(r).username} />)}</datalist>
  </section>;
}
