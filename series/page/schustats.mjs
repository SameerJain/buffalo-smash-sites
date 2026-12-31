// the SchuStats window: what @SchuStats posted on X about Buffalo, from a site's schustats.json. the words and pictures are
// saved here, since X's own player is slow, tracks people and would need letting in by the page's policy
import path from 'node:path';
import { readJSON } from '../shared/files.mjs';
import { esc } from './page.mjs';

const ACCOUNT = 'https://x.com/SchuStats';
const inWords = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'long' });

// a player's popup would open under this window, so their name closes it too
function words({ text, player }, opens) {
  if (!player) return esc(text);
  const at = text.indexOf(`goes to ${player.name}`) + 'goes to '.length;
  const name = opens(`e:${player.id}`, player.name).replace('<button ', '<button popovertarget="schustats" popovertargetaction="hide" ');
  return esc(text.slice(0, at)) + name + esc(text.slice(at + player.name.length));
}

export function schuWindow({ dir, opens }) {
  const posts = readJSON(path.join(dir, 'schustats.json'), []);
  if (!posts.length) return [];
  return [{
    id: 'schustats',
    button: 'SchuStats',
    title: 'SchuStats on Buffalo',
    parts: [
      { text: ['Posts about Buffalo by @SchuStats on X, newest first. Press a picture to see it large.'] },
      {
        posts: posts.toSorted((a, b) => b.date.localeCompare(a.date)).map((post) => ({
          when: inWords.format(new Date(post.date)), html: words(post, opens), pictures: post.pictures,
          by: { name: '@SchuStats', url: ACCOUNT }, link: { name: 'See the post on X', url: `${ACCOUNT}/status/${post.id}` },
        })),
      },
    ],
  }];
}