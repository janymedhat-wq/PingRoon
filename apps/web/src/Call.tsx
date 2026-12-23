import '@livekit/components-styles';
import { LiveKitRoom, VideoConference } from '@livekit/components-react';
import { useState } from 'react';
import { db } from './supabase';

export function Call({ groupId }: { groupId: string }) {
  const [call, setCall] = useState<{ token: string; url: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function join() {
    setBusy(true); setError('');
    try {
      const { data } = await db.auth.getSession();
      const res = await fetch(`/api/calls/${groupId}`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token}` } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? 'Call server is not running');
      setCall(body);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return <>
    <button className="call-button" onClick={join} disabled={busy}>{busy ? 'Joining…' : 'Join call'}</button>
    {error && <span className="error" role="alert">{error}</span>}
    {call && <div className="call-screen" data-lk-theme="default">
      <LiveKitRoom token={call.token} serverUrl={call.url} connect audio video={false}
        onDisconnected={() => setCall(undefined)} onError={e => setError(e.message)}>
        <VideoConference />
      </LiveKitRoom>
    </div>}
  </>;
}
