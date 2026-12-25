import { useEffect, useState } from 'react';
import type { Ring } from './Call';
import { db } from './supabase';

export function CallAlert({ me, onJoin }: { me: string; onJoin: (ring: Ring, name: string, dm: boolean) => void }) {
  const [alert, setAlert] = useState<{ picture: string | null; ring: Ring; name: string; from: string; dm: boolean }>();

  useEffect(() => {
    const live = db.channel('rings')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'calls' }, async payload => {
        const ring = payload.new as Ring;
        if (ring.caller === me) return;
        const [p, g] = await Promise.all([
          db.from('profiles').select('username, avatar_url').eq('id', ring.caller).single(),
          db.from('groups').select('name, dm_key').eq('id', ring.group_id).single(),
        ]);
        if (!p.data || !g.data) return;
        const dm = Boolean(g.data.dm_key);
        setAlert({ picture: p.data.avatar_url, ring, dm, from: p.data.username, name: dm ? p.data.username : g.data.name });
      })
      .subscribe();
    return () => { void db.removeChannel(live); };
  }, [me]);

  // ring for up to 30 seconds
  useEffect(() => {
    if (!alert) return;
    const audio = new AudioContext();
    const beep = () => { const o = audio.createOscillator(); o.frequency.value = 660; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.3); };
    beep();
    const again = setInterval(beep, 2000), stop = setTimeout(() => setAlert(undefined), 30000);
    return () => { clearInterval(again); clearTimeout(stop); void audio.close(); };
  }, [alert]);

  if (!alert) return null;
  return <div className="ring" role="alertdialog" aria-label="Incoming call">
    <span className="face">{alert.picture ? <img src={alert.picture} alt="" /> : alert.from[0].toUpperCase()}</span><b>{alert.from}</b><span>{alert.ring.video ? 'Video' : 'Voice'} call{alert.dm ? '' : ` in ${alert.name}`}</span>
    <button className="accept" onClick={() => { onJoin(alert.ring, alert.name, alert.dm); setAlert(undefined); }}>Join</button>
    <button className="decline" onClick={() => setAlert(undefined)}>Dismiss</button>
  </div>;
}
