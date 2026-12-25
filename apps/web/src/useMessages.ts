import { useCallback, useEffect, useRef, useState } from 'react';
import type { Msg } from './MessageList';
import { db, type Profile } from './supabase';

type Saved = Msg & { rev: number };
const FIELDS = 'id, rev, body, created_at, file_path, file_name, user_id, reply_to, edited_at, pinned, reactions(user_id, emoji), profiles!messages_user_id_fkey(*)';
const cache = new Map<string, Saved[]>(); // reopening a chat is instant
db.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') cache.clear(); });

export function useMessages(groupId: string, onError: (e: string) => void) {
  const [messages, setMessages] = useState<Saved[]>(() => cache.get(groupId) ?? []);
  const [members, setMembers] = useState<Profile[]>([]);
  const [more, setMore] = useState(false);
  const limit = useRef(Math.max(50, cache.get(groupId)?.length ?? 0));
  const running = useRef(false);
  const again = useRef(false);

  const load = useCallback(async () => {
    if (running.current) { again.current = true; return; }
    running.current = true;
    do {
      again.current = false;
      // a tiny list of ids and versions, then only the rows that differ
      const [list, people] = await Promise.all([
        db.from('messages').select('id, rev').eq('group_id', groupId).order('id', { ascending: false }).limit(limit.current),
        db.from('group_members').select('profiles(*)').eq('group_id', groupId),
      ]);
      if (list.error || people.error) { onError((list.error ?? people.error)!.message); break; }
      const have = new Map((cache.get(groupId) ?? []).map(m => [m.id, m]));
      const rows = list.data as { id: number; rev: number }[];
      const need = rows.filter(r => have.get(r.id)?.rev !== r.rev).map(r => r.id);
      if (need.length) {
        const fresh = await db.from('messages').select(FIELDS).in('id', need);
        if (fresh.error) { onError(fresh.error.message); break; }
        (fresh.data as unknown as Saved[]).forEach(m => have.set(m.id, m));
      }
      const current = (people.data as unknown as { profiles: Profile }[]).map(x => x.profiles);
      const next = rows.map(r => have.get(r.id)).filter((m): m is Saved => Boolean(m)).reverse()
        .map(m => ({ ...m, profiles: current.find(p => p.id === m.user_id) ?? m.profiles }));
      cache.set(groupId, next);
      setMessages(next); setMembers(current); setMore(rows.length === limit.current && limit.current < 1000);
    } while (again.current);
    running.current = false;
  }, [groupId, onError]);

  // jump to the newest message when one arrives
  const last = messages.at(-1)?.id;
  useEffect(() => { const box = document.querySelector('.messages'); if (box) box.scrollTop = box.scrollHeight; }, [last]);

  const older = () => { limit.current = Math.min(limit.current + 50, 1000); load(); };
  return { messages, members, load, older, more };
}
