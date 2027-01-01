// the SchuStats window: the pictures @SchuStats posted on X about Buffalo, from a site's schustats.json. they're saved here,
// since X's own player is slow, tracks people and would need letting in by the page's policy. the number in a file's name
// is its post's. only a heading and the month show, since the pictures say the rest (the owner)
import path from 'node:path';
import { readJSON } from '../shared/files.mjs';

const inWords = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export function schuWindow({ dir }) {
  const groups = Object.entries(readJSON(path.join(dir, 'schustats.json'), {}));
  if (!groups.length) return [];
  return [{
    id: 'schustats',
    button: 'SchuStats',
    title: 'SchuStats',
    parts: groups.map(([heading, pictures]) => ({
      heading,
      shots: pictures.toSorted((a, b) => b.month.localeCompare(a.month))
        .map(({ month, file }) => ({ file, when: inWords.format(new Date(month)), about: `${heading}, ${inWords.format(new Date(month))}` })),
    })),
  }];
}
