import { useEffect, useState } from 'react';
import { db } from './supabase';

type Count = { group_id: string; dm_key: string | null; n: number };

export const badge = (n?: number) => (n ? <span className="badge" aria-label={`${n} unread`}>{n > 99 ? '99+' : n}</span> : null);

export function useUnread(me: string, openId?: string) {
  const [counts, setCounts] = useState<Count[]>([]);

  useEffect(() => {
    const looking = () => document.visibilityState === 'visible' && document.hasFocus();
    async function load() {
      if (openId && looking()) await db.rpc('mark_read', { gid: openId });
      const { data } = await db.rpc('unread');
      if (data) setCounts(data as Count[]);
    }
    async function arrived(m: { group_id: string; user_id: string; body: string }) {
      if (m.user_id === me) return;
      await load();
      if (!('Notification' in window) || Notification.permission !== 'granted' || (looking() && m.group_id === openId)) return;
      const { data } = await db.from('profiles').select('username').eq('id', m.user_id).single();
      const text = !m.body ? 'Sent an attachment' : m.body.startsWith('/poll ') ? 'Created a poll' : m.body.includes('.giphy.com/') ? 'Sent a GIF' : m.body.slice(0, 100);
      const note = new Notification(data?.username ?? 'New message', { body: text, tag: m.group_id });
      note.onclick = () => window.focus();
    }
    load();
    const live = db.channel('unread')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, p => { void arrived(p.new as Parameters<typeof arrived>[0]); })
      .subscribe();
    const timer = setInterval(load, 30000);
    window.addEventListener('focus', load);
    return () => { clearInterval(timer); window.removeEventListener('focus', load); void db.removeChannel(live); };
  }, [me, openId]);

  const total = counts.reduce((sum, c) => sum + Number(c.n), 0);
  useEffect(() => { document.title = total ? `(${total}) PingRoom` : 'PingRoom'; }, [total]);

  return {
    group: (id: string) => Number(counts.find(c => c.group_id === id)?.n ?? 0),
    friend: (id: string) => Number(counts.find(c => c.dm_key?.includes(id))?.n ?? 0),
  };
}

export function NotifyButton() {
  const supported = 'Notification' in window;
  const [state, setState] = useState(supported ? Notification.permission : 'denied');
  return <button className="notify" disabled={state !== 'default'} onClick={() => Notification.requestPermission().then(setState)}>
    {state === 'granted' ? '🔔 Notifications on' : state === 'denied' ? '🔕 Notifications blocked or not supported' : '🔔 Turn on notifications'}
  </button>;
}
