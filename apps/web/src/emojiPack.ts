import { gemoji } from 'gemoji';

export const PACK: [string, string][] = gemoji.flatMap(g => g.names.map((name): [string, string] => [name, g.emoji]));
const byName = new Map(PACK);

// a finished :name: becomes the emoji, except inside `code`
export const convert = (text: string) => text.split(/(`[^`]*`?)/).map(part =>
  part.startsWith('`') ? part : part.replace(/:([a-z0-9_+-]+):/gi, (all, name) => byName.get(name.toLowerCase()) ?? all)).join('');
