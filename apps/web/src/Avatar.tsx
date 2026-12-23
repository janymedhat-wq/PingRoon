import type { Profile } from './supabase';

// someone who stopped sending updates counts as offline
export const presenceOf = (p: Profile) =>
  p.last_seen && Date.now() - Date.parse(p.last_seen) < 150000 ? p.presence : 'offline';

export function Avatar({ p }: { p: Profile }) {
  const state = presenceOf(p);
  return <span className="avatar">
    {p.avatar_url ? <img src={p.avatar_url} alt="" /> : p.username[0].toUpperCase()}
    <i className={`dot ${state}`} title={state} />
  </span>;
}
