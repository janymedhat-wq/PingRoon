import { useEffect, useState, type KeyboardEvent } from 'react';
import { useEmojis } from './Fun';
import { PACK } from './emojiPack';

export function useSuggest(groupId: string, draft: string, setDraft: (s: string) => void) {
  const [custom] = useEmojis(groupId, draft.includes(':'));
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState('');
  const typed = /(?:^|\s):([a-z0-9_]{1,20})$/i.exec(draft)?.[1].toLowerCase();
  const found = !typed || hidden === draft ? [] : [
    ...custom.filter(e => e.name.includes(typed)).map(e => ({ name: e.name, insert: `:${e.name}:`, image: e.url, char: '' })),
    ...PACK.filter(([name]) => name.includes(typed)).map(([name, char]) => ({ name, insert: char, image: '', char })),
  ].sort((a, b) => Number(b.name.startsWith(typed)) - Number(a.name.startsWith(typed))).slice(0, 8);
  useEffect(() => setIndex(0), [typed]);

  const pick = (insert: string) => setDraft(draft.replace(/:[a-z0-9_]+$/i, `${insert} `));
  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!found.length || e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') setIndex((index + (e.key === 'ArrowDown' ? 1 : found.length - 1)) % found.length);
    else if (e.key === 'Enter' || e.key === 'Tab') pick(found[index % found.length].insert);
    else if (e.key === 'Escape') setHidden(draft);
    else return;
    e.preventDefault();
  }

  const list = found.length > 0 && <div className="suggest">
    {found.map((f, i) => <button type="button" key={f.name} className={i === index ? 'on' : ''} onMouseDown={e => e.preventDefault()} onClick={() => pick(f.insert)}>
      {f.image ? <img className="custom" src={f.image} alt="" /> : <span>{f.char}</span>} :{f.name}:
    </button>)}
  </div>;
  return { list, onKeyDown };
}
