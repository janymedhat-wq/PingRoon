import { useState, type ReactNode } from 'react';
import type { Emoji } from './Fun';

const TOKEN = /(```[\s\S]+?```|`[^`\n]+`|https?:\/\/[^\s<]+|\*\*[\s\S]+?\*\*|(?<!\w)__[\s\S]+?__(?!\w)|~~[\s\S]+?~~|\|\|[\s\S]+?\|\||\*[^*\s][^*]*\*|(?<!\w)_[^_]+_(?!\w)|:[a-z0-9_]{2,20}:)/;

function Spoiler({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState(false);
  return shown ? <span className="spoiler shown">{children}</span> : <button className="spoiler" onClick={() => setShown(true)}>spoiler</button>;
}

// builds React elements, so message text is never treated as HTML
export function format(text: string, emojis: Emoji[]): ReactNode[] {
  return text.split(TOKEN).map((part, i) => {
    if (i % 2 === 0) return part;
    const inside = (n: number) => format(part.slice(n, -n), emojis);
    if (part.startsWith('```')) return <pre key={i}>{part.slice(3, -3)}</pre>;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('http')) return <a key={i} href={part} target="_blank" rel="noreferrer">{part}</a>;
    if (part.startsWith('**')) return <strong key={i}>{inside(2)}</strong>;
    if (part.startsWith('__')) return <u key={i}>{inside(2)}</u>;
    if (part.startsWith('~~')) return <s key={i}>{inside(2)}</s>;
    if (part.startsWith('||')) return <Spoiler key={i}>{inside(2)}</Spoiler>;
    if (part.startsWith('*') || part.startsWith('_')) return <em key={i}>{inside(1)}</em>;
    const custom = emojis.find(e => `:${e.name}:` === part);
    return custom ? <img key={i} className="custom" src={custom.url} alt={part} /> : part;
  });
}
