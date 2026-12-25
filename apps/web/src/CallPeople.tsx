import { useParticipants } from '@livekit/components-react';
import { MicOff } from 'lucide-react';

export function CallPeople() {
  const people = useParticipants();
  return <div className="call-people">
    {people.map(p => <div key={p.identity} className={p.isSpeaking ? 'speaking' : ''}>
      <span className="face">{p.metadata ? <img src={p.metadata} alt="" /> : (p.name || '?')[0].toUpperCase()}</span>
      <b>{p.name}{p.isLocal && ' (you)'} {!p.isMicrophoneEnabled && <MicOff size={14} aria-label="muted" />}</b>
    </div>)}
    {people.length < 2 && <p role="status">Waiting for others to join…</p>}
  </div>;
}
