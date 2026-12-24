import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { db } from './supabase';
import { Mic, Plus, Smile, Square, Sticker } from 'lucide-react';

export type Emoji = { name: string; url: string };
const gifKey = import.meta.env.VITE_GIPHY_KEY as string | undefined;
export const isGif = (s: string) => /^https:\/\/media\d*\.giphy\.com\/\S+$/.test(s);

export const themes = ['midnight', 'ocean', 'forest', 'light'];
export const setTheme = (t: string) => { document.documentElement.dataset.theme = t; localStorage.setItem('theme', t); };
setTheme(localStorage.getItem('theme') || 'midnight');

export function useEmojis(groupId: string, refresh: unknown) {
  const [list, setList] = useState<Emoji[]>([]);
  const load = useCallback(() => { db.from('custom_emojis').select('name, url').eq('group_id', groupId).then(r => setList(r.data ?? [])); }, [groupId]);
  useEffect(load, [load, refresh]);
  return [list, load] as const;
}

type Props = { children: ReactNode; upload: ReactNode; onPicker: () => void; groupId: string; onFile: (f: File) => void; onType: (t: string) => void; onSend: (body: string) => void; onError: (e: string) => void };

export function Extras({ children, upload, onPicker, groupId, onFile, onType, onSend, onError }: Props) {
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<string[]>([]);
  const [poll, setPoll] = useState(['', '', '', '']);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const [emojis, reload] = useEmojis(groupId, panel);
  // stop the microphone if the chat is closed while recording
  useEffect(() => () => { const r = recorder.current; if (r?.state === 'recording') { r.onstop = null; r.stop(); r.stream.getTracks().forEach(t => t.stop()); } }, []);

  async function search() {
    if (!gifKey) return onError('Add VITE_GIPHY_KEY to apps/web/.env.local and restart');
    const res = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${gifKey}&limit=12&rating=g&q=${encodeURIComponent(query)}`).catch(() => null);
    if (!res?.ok) return onError('GIF search failed');
    const { data } = await res.json();
    setGifs(data.map((g: { images: { fixed_height: { url: string } } }) => g.images.fixed_height.url));
  }

  async function record() {
    if (recording) return recorder.current?.stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream), parts: Blob[] = [];
      r.ondataavailable = e => parts.push(e.data);
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); setRecording(false); onFile(new File(parts, 'voice-message.weba', { type: r.mimeType })); };
      r.start(); recorder.current = r; setRecording(true);
      setTimeout(() => { if (r.state === 'recording') r.stop(); }, 120000);
    } catch { onError('Microphone access was not allowed'); }
  }

  async function addEmoji(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const name = file.name.replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 20);
    const path = `${groupId}/${crypto.randomUUID()}`;
    const up = await db.storage.from('emojis').upload(path, file);
    if (up.error) return onError(up.error.message);
    const { error } = await db.from('custom_emojis').insert({ group_id: groupId, name, url: db.storage.from('emojis').getPublicUrl(path).data.publicUrl });
    onError(error?.message ?? ''); reload();
  }

  function sendPoll() {
    const parts = poll.map(p => p.replace(/\|/g, '/').trim()).filter(Boolean);
    if (!poll[0].trim() || parts.length < 3) return onError('A poll needs a question and two options');
    onSend(`/poll ${parts.join(' | ')}`); setPoll(['', '', '', '']); setPanel('');
  }

  const toggle = (p: string) => setPanel(panel === p ? '' : p);
  return <div className="msgbar">
    {panel === 'plus' && <div className="panel menu">
      {upload}
      <button type="button" onClick={() => toggle('poll')}>📊 Create a poll</button>
    </div>}
    {panel === 'gif' && <div className="panel">
      <input className="field" autoFocus value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} placeholder="Search GIFs and press Enter" aria-label="Search GIFs" />
      {gifs.map(url => <button type="button" key={url} onClick={() => { onSend(url); setPanel(''); }}><img src={url} alt="GIF result" /></button>)}
      <small>Powered by GIPHY</small>
    </div>}
    {panel === 'poll' && <div className="panel">
      {poll.map((v, i) => <input className="field" key={i} value={v} maxLength={80} placeholder={i ? `Option ${i}` : 'Question'} aria-label={i ? `Option ${i}` : 'Question'} onChange={e => setPoll(poll.map((x, j) => (j === i ? e.target.value : x)))} />)}
      <button type="button" className="primary" onClick={sendPoll}>Create poll</button>
    </div>}
    {panel === 'emoji' && <div className="panel">
      {emojis.map(x => <button type="button" key={x.name} title={x.name} onClick={() => onType(`:${x.name}:`)}><img className="custom" src={x.url} alt={x.name} /></button>)}
      <label>Upload emoji (PNG, GIF or WebP, max 256 KB)<input type="file" accept="image/png,image/webp,image/gif" onChange={addEmoji} /></label>
    </div>}
    <div className="bar">
      <button type="button" onClick={() => toggle('plus')} title="Add" aria-label="Add"><Plus /></button>
      {children}
      <button type="button" className="gif" onClick={() => toggle('gif')} aria-label="GIF">GIF</button>
      <button type="button" onClick={() => toggle('emoji')} title="Custom emojis" aria-label="Custom emojis"><Sticker /></button>
      <button type="button" onClick={onPicker} title="Emojis" aria-label="Emojis"><Smile /></button>
      <button type="button" onClick={record} title={recording ? 'Stop recording' : 'Voice message'} aria-label={recording ? 'Stop recording' : 'Voice message'}>{recording ? <Square color="#ff6b6b" /> : <Mic />}</button>
    </div>
  </div>;
}

type Vote = { user_id: string; emoji: string };
export function Body({ body, emojis, votes, me, onVote }: { body: string; emojis: Emoji[]; votes: Vote[]; me: string; onVote: (option: string) => void }) {
  if (isGif(body)) return <img className="shared" src={body} alt="GIF" />;
  if (body.startsWith('/poll ')) {
    const [question, ...options] = body.slice(6).split(' | ');
    return <div className="poll"><b>📊 {question}</b>{options.map((o, i) => {
      const chosen = votes.filter(v => v.emoji === `p${i}`);
      return <button key={i} className={chosen.some(v => v.user_id === me) ? 'mine' : ''} onClick={() => onVote(`p${i}`)}><span>{o}</span><span>{chosen.length}</span></button>;
    })}</div>;
  }
  return <p>{body.split(/(:[a-z0-9_]{2,20}:)/).map((part, i) => {
    const found = emojis.find(e => `:${e.name}:` === part);
    return found ? <img key={i} className="custom" src={found.url} alt={part} /> : part;
  })}</p>;
}
