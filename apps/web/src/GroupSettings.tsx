import { Settings2 } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { db, type Group, type Profile } from './supabase';

type Props = { group: Group; me: string; members: Profile[]; onChanged: () => void; onLeft: () => void };

export function GroupSettings({ group, me, members, onChanged, onLeft }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(group.name);
  const [note, setNote] = useState('');
  const owner = group.owner === me;

  async function update(new_name: string, new_picture: string | null) {
    const { error } = await db.rpc('update_group', { gid: group.id, new_name, new_picture });
    setNote(error?.message ?? 'Saved');
    if (!error) onChanged();
  }
  function rename(e: FormEvent) { e.preventDefault(); update(name, group.picture ?? null); }

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const path = `${me}/group-${group.id}`;
    const up = await db.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
    if (up.error) return setNote(up.error.message);
    update(group.name, `${db.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`);
  }

  async function remove(p: Profile) {
    if (!window.confirm(`Remove ${p.username}?`)) return;
    const { error } = await db.rpc('remove_member', { gid: group.id, member: p.id });
    setNote(error?.message ?? '');
    onChanged();
  }

  async function leave() {
    const last = members.length === 1;
    if (!window.confirm(last ? 'You are the last member. Leaving deletes this group and its messages. Continue?' : 'Leave this group?')) return;
    const { error } = await db.rpc('leave_group', { gid: group.id });
    if (error) return setNote(error.message);
    onLeft();
  }

  return <>
    <button onClick={() => { setOpen(true); setName(group.name); setNote(''); }} title="Group settings" aria-label="Group settings"><Settings2 size={20} /></button>
    {open && <div className="modal" role="dialog" aria-label="Group settings" onKeyDown={e => e.key === 'Escape' && setOpen(false)}>
      <div>
        <header><h3>Group settings</h3><button autoFocus onClick={() => setOpen(false)}>Close</button></header>
        {note && <p role="status">{note}</p>}
        {owner && <>
          <form onSubmit={rename}><input className="field" required maxLength={50} value={name} onChange={e => setName(e.target.value)} aria-label="Group name" /><button className="primary">Rename</button></form>
          <label>Group picture<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} /></label>
        </>}
        <h3>Members</h3>
        {members.map(p => <div className="frow" key={p.id}><div>{p.username}{p.id === group.owner && ' 👑'}</div>
          {owner && p.id !== me && <button className="danger" onClick={() => remove(p)}>Remove</button>}</div>)}
        <button className="danger" onClick={leave}>Leave group</button>
      </div>
    </div>}
  </>;
}
