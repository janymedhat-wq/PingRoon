import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from './Avatar';
import { Attachment } from './Composer';
import { Body, useEmojis } from './Fun';
import { db, type Message } from './supabase';

export type Msg = Message & { user_id: string; reply_to: number | null; edited_at: string | null; pinned: boolean; reactions: { user_id: string; emoji: string }[] };

export function useLive(groupId: string, reload: () => void) {
  const [typing, setTyping] = useState('');
  const channel = useRef<ReturnType<typeof db.channel> | null>(null);
  const sent = useRef(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const live = db.channel(`live:${groupId}`, { config: { private: true } })
      .on('broadcast', { event: 'typing' }, ({ payload }) => { setTyping(payload.name); clearTimeout(timer); timer = setTimeout(() => setTyping(''), 3000); })
      .on('broadcast', { event: 'changed' }, () => reload())
      .subscribe();
    channel.current = live;
    return () => { clearTimeout(timer); void db.removeChannel(live); };
  }, [groupId, reload]);

  const changed = useCallback(() => { reload(); void channel.current?.send({ type: 'broadcast', event: 'changed', payload: {} }); }, [reload]);
  const ping = useCallback((name: string) => {
    if (Date.now() - sent.current < 2000) return;
    sent.current = Date.now();
    void channel.current?.send({ type: 'broadcast', event: 'typing', payload: { name } });
  }, []);
  return { typing, ping, changed };
}

type Props = { groupId: string; me: string; messages: Msg[]; all: Msg[]; onReply: (m: Msg) => void; onChanged: () => void; onError: (e: string) => void };

export function MessageList({ groupId, me, messages, all, onReply, onChanged, onError }: Props) {
  const [editing, setEditing] = useState(0);
  const [text, setText] = useState('');
  const [pins, setPins] = useState(false);
  const [emojis] = useEmojis(groupId, all.length);
  const pinned = all.filter(m => m.pinned).length;

  async function done(request: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await request;
    onError(error?.message ?? '');
    if (!error) onChanged();
  }
  const react = (m: Msg, emoji: string) => done(m.reactions.some(r => r.user_id === me && r.emoji === emoji)
    ? db.from('reactions').delete().match({ message_id: m.id, user_id: me, emoji })
    : db.from('reactions').insert({ message_id: m.id, emoji }));

  async function remove(m: Msg) {
    if (!window.confirm('Delete this message?')) return;
    if (m.file_path) await db.storage.from('attachments').remove([m.file_path]);
    done(db.from('messages').delete().eq('id', m.id));
  }
  function save(m: Msg) {
    if (!text.trim() && !m.file_path) return;
    setEditing(0);
    done(db.from('messages').update({ body: text.trim(), edited_at: new Date().toISOString() }).eq('id', m.id));
  }

  return <div className="messages">
    {pinned > 0 && <button className="pins" onClick={() => setPins(!pins)}>{pins ? 'Show all messages' : `📌 Pinned (${pinned})`}</button>}
    {!messages.length && <p className="empty">No messages to show.</p>}
    {messages.filter(m => !pins || !pinned || m.pinned).map(m => {
      const parent = all.find(x => x.id === m.reply_to);
      return <article key={m.id}><Avatar p={m.profiles} /><div className="msg">
        {m.reply_to && <small>↪ {parent ? `${parent.profiles.username}: ${parent.body.slice(0, 60) || 'attachment'}` : 'earlier message'}</small>}
        <b>{m.profiles.username}</b><time>{new Date(m.created_at).toLocaleString()}{m.edited_at && ' (edited)'}{m.pinned && ' 📌'}</time>
        {editing === m.id
          ? <input className="field" autoFocus aria-label="Edit message" maxLength={2000} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') save(m); if (e.key === 'Escape') setEditing(0); }} />
          : <Body body={m.body} emojis={emojis} votes={m.reactions} me={me} onVote={async option => {
              const mine = m.reactions.some(r => r.user_id === me && r.emoji === option);
              const { error } = await db.from('reactions').delete().match({ message_id: m.id, user_id: me }).like('emoji', 'p_');
              if (error) return onError(error.message);
              if (mine) onChanged(); else done(db.from('reactions').insert({ message_id: m.id, emoji: option }));
            }} />}
        {m.file_path && <Attachment path={m.file_path} name={m.file_name ?? 'file'} />}
        <div className="reacts">{[...new Set(m.reactions.map(r => r.emoji).filter(e => !/^p\d$/.test(e)))].map(e =>
          <button key={e} className={m.reactions.some(r => r.emoji === e && r.user_id === me) ? 'mine' : ''} onClick={() => react(m, e)}>{e} {m.reactions.filter(r => r.emoji === e).length}</button>)}</div>
        <div className="tools">
          {['👍', '❤️', '😂'].map(e => <button key={e} onClick={() => react(m, e)}>{e}</button>)}
          <button onClick={() => onReply(m)}>Reply</button>
          <button onClick={() => done(db.rpc('toggle_pin', { mid: m.id }))}>{m.pinned ? 'Unpin' : 'Pin'}</button>
          {m.user_id === me && <><button onClick={() => { setEditing(m.id); setText(m.body); }}>Edit</button><button className="danger" onClick={() => remove(m)}>Delete</button></>}
        </div>
      </div></article>;
    })}
  </div>;
}
