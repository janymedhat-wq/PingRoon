import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { db } from './supabase';
import { useSuggest } from './Suggest';
import { convert, PACK } from './emojiPack';
import { Extras } from './Fun';

const emojis = [...new Set(PACK.map(p => p[1]))];

export function Attachment({ path, name }: { path: string; name: string }) {
  const [url, setUrl] = useState('');
  const audio = /\.weba$/i.test(path);
  const image = /\.(png|jpe?g|gif|webp)$/i.test(path);
  useEffect(() => {
    db.storage.from('attachments').createSignedUrl(path, 3600, image ? undefined : { download: name })
      .then(({ data }) => setUrl(data?.signedUrl ?? ''));
  }, [path, name, image]);
  if (!url) return <small>{name}</small>;
  if (audio) return <audio controls src={url.replace(/([?&])download=[^&]*/, '$1')} />;
  return image ? <img className="shared" src={url} alt={name} /> : <a className="file" href={url}>📎 {name}</a>;
}

export function Composer({ placeholder, groupId, onSent, onError, replyTo, onCancelReply, onTyping }: { placeholder: string; replyTo?: { id: number; body: string }; onCancelReply: () => void; onTyping: () => void; groupId: string; onSent: () => void; onError: (m: string) => void }) {
  const [draft, setDraft] = useState('');
  const [file, setFile] = useState<File>();
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);

  const suggest = useSuggest(groupId, draft, setDraft);

  function choose(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (picked && picked.size > 10485760) return onError('Files must be 10 MB or smaller');
    setFile(picked);
  }

  async function sendText(body: string) {
    const { error } = await db.from('messages').insert({ group_id: groupId, body, reply_to: replyTo?.id });
    onError(error?.message ?? '');
    if (!error) { onCancelReply(); onSent(); }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (busy || (!body && !file)) return;
    setBusy(true); onError('');
    let path: string | null = null;
    if (file) {
      const ext = /\.[a-z0-9]{1,8}$/i.exec(file.name)?.[0].toLowerCase() ?? '';
      path = `${groupId}/${crypto.randomUUID()}${ext}`;
      const up = await db.storage.from('attachments').upload(path, file);
      if (up.error) { setBusy(false); return onError(up.error.message); }
    }
    const { error } = await db.from('messages').insert({ group_id: groupId, body, reply_to: replyTo?.id, ...(file && { file_path: path, file_name: file.name }) });
    setBusy(false);
    if (error) return onError(error.message);
    setDraft(''); onCancelReply(); setFile(undefined); setPicker(false); onSent();
  }

  return <div className="write">
    {picker && <div className="emojis">{emojis.map(x => <button type="button" key={x} onClick={() => setDraft(d => d + x)}>{x}</button>)}</div>}
    {file && <p className="picked">📎 {file.name} <button type="button" onClick={() => setFile(undefined)}>Remove</button></p>}
    {replyTo && <p className="picked">↪ Replying to “{replyTo.body.slice(0, 60)}” <button type="button" onClick={onCancelReply}>Cancel</button></p>}
    <Extras groupId={groupId} onFile={setFile} onType={t => setDraft(d => d + t)} onSend={sendText} onError={onError} onPicker={() => setPicker(!picker)}
      upload={<label className="attach">📎 Upload a file<input type="file" aria-label="Upload a file" onChange={choose} /></label>}>
      <form onSubmit={send}>
        {suggest.list}
        <input value={draft} maxLength={2000} onChange={e => { setDraft(convert(e.target.value)); onTyping(); }} onKeyDown={suggest.onKeyDown} placeholder={placeholder} aria-label="Message" />
        {(draft.trim() || file) && <button disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>}
      </form>
    </Extras>
  </div>;
}
