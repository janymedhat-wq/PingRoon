import '@livekit/components-styles';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import { Phone, Video } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { db } from './supabase';
import { CallPeople } from './CallPeople';

export type Ring = { id: number; group_id: string; caller: string; video: boolean };

export function Call({ groupId, answer, onAnswered }: { groupId: string; answer?: Ring; onAnswered: () => void }) {
  const [call, setCall] = useState<{ token: string; url: string; video: boolean }>();
  const [error, setError] = useState('');
  const answered = useRef(0);

  async function join(video: boolean, ring: boolean) {
    setError('');
    try {
      const { data } = await db.auth.getSession();
      const res = await fetch(`/api/calls/${groupId}`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token}` } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? 'Call server is not running');
      setCall({ ...body, video });
      if (ring) {
        const sent = await db.from('calls').insert({ group_id: groupId, video });
        if (sent.error) setError('Joined, but could not ring the others');
      }
    } catch (e) { setError((e as Error).message); }
  }

  useEffect(() => {
    if (answer?.group_id !== groupId || answered.current === answer.id) return;
    answered.current = answer.id;
    onAnswered();
    join(answer.video, false);
  }, [answer, groupId]);

  return <>
    <button onClick={() => join(false, true)} title="Voice call" aria-label="Voice call"><Phone size={20} /></button>
    <button onClick={() => join(true, true)} title="Video call" aria-label="Video call"><Video size={22} /></button>
    {error && <span className="error" role="alert">{error}</span>}
    {call && <div className="call-screen" data-lk-theme="default">
      <LiveKitRoom token={call.token} serverUrl={call.url} connect audio video={call.video}
        onDisconnected={() => setCall(undefined)} onError={e => setError(e.message)}>
        <CallPeople />
        <VideoConference />
      </LiveKitRoom>
    </div>}
  </>;
}
