// the Clips button at the top and the window it opens. the clips are in series/data/clips.db
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { VIDEOS } from '../shared/clip-db.mjs';
import { playClips } from './browser/clips.mjs';
import { esc } from './page.mjs';
import { call, inlineScript } from './scripts.mjs';

// each site clips can come from: what its links look like, the address that plays just the video, and where that loads from
const PLAYERS = [
  {
    site: 'Twitch', link: /^https:\/\/www\.twitch\.tv\/\w+\/clip\/([\w-]+)$/, frames: ['https://clips.twitch.tv'],
    // twitch only plays on the sites an address names. localhost is for trying a build out
    play: (id, host) => `https://clips.twitch.tv/embed?clip=${id}&parent=${host}&parent=localhost&autoplay=true`,
  },
  {
    // the first address sends the browser on to the second
    site: 'X', link: /^https:\/\/x\.com\/\w+\/status\/(\d+)$/, frames: ['https://twitter.com', 'https://platform.twitter.com'],
    play: (id) => `https://twitter.com/i/videos/tweet/${id}`,
  },
];

// our own copy when there is one, since it starts faster and can load ahead
export function playable({ title = '', url = null, video = null }, host) {
  for (const { site, link, play } of PLAYERS) {
    const id = link.exec(url)?.[1];
    if (id) return video ? { title, url, site, video: `clips/${video}` } : { title, url, site, src: play(id, host) };
  }
  if (video && !url) return { title, video: `clips/${video}` };
  throw new Error(`can't play ${url}. it isn't a link like https://www.twitch.tv/CHANNEL/clip/... or https://x.com/NAME/status/...`);
}

const MOST = 32; // of the ones the refresh found
const onX = ({ url }) => Boolean(url?.startsWith('https://x.com/'));

// one of ours after each one from Twitch, so the next clip is loading while a Twitch one plays
const mixed = (theirs, ours) => Array.from({ length: Math.max(theirs.length, ours.length) }, (_, i) => [theirs[i], ours[i]]).flat().filter(Boolean);

// rows are the series' clips from the database: the first ones, then Twitch by views mixed with our videos, the last ones, then X
export function clipsFor(siteUrl, rows) {
  const at = (place) => rows.filter((clip) => clip.place === place);
  const normal = at('normal');
  const twitch = normal.filter((clip) => !clip.video && !onX(clip)).sort((a, b) => b.views - a.views);
  const kept = new Set(twitch.filter((clip) => clip.found_by === 'refresh').slice(0, MOST));
  const theirs = twitch.filter((clip) => clip.found_by === 'hand' || kept.has(clip));
  const list = [
    ...at('first'), ...mixed(theirs, normal.filter(({ video }) => video)), ...at('last'),
    ...normal.filter((clip) => !clip.video && onX(clip)),
  ];
  // a new site has no address until it's been deployed once
  const host = siteUrl ? new URL(siteUrl).host : 'localhost';
  return list.map((clip) => playable(clip, host));
}

// puts our videos in the built site, and takes out ones it doesn't show anymore
export function copyVideos({ out, clips }, from = VIDEOS) {
  const to = path.join(out, 'clips');
  mkdirSync(to, { recursive: true });
  const shown = clips.filter(({ video }) => video).map(({ video }) => path.basename(video));
  for (const file of readdirSync(to)) if (!shown.includes(file)) rmSync(path.join(to, file));
  for (const file of shown) if (!existsSync(path.join(to, file))) copyFileSync(path.join(from, file), path.join(to, file));
}

// what the page's policy has to let in for these
export const framesFor = (clips) => PLAYERS.filter(({ site }) => clips.some((clip) => clip.src && clip.site === site)).flatMap(({ frames }) => frames);

const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>`;
// drawn 24 by 24
const CLAPPER = 'M2 10h20v12H2zM10 12.5v7l6-3.5zM2 8.5 1 5l4-1 2 3.2zM9 6.7 7 3.5l4-1 2 3.2zM15 5.2 13 2l4-1 2 3.2z';
const ARROW_LEFT = 'M13 1 2 12l11 11 3.5-3.5L11.5 14.5H22v-5H11.5l5-5z';
const ARROW_RIGHT = 'M11 1l11 11-11 11-3.5-3.5 5-5H2v-5h10.5l-5-5z';

export const clipsButton = (clips) => (clips.length ? `<button id="clips-open">${icon(CLAPPER)}Clips</button>` : '');

export function clipsBox(clips) {
  if (!clips.length) return '';
  return `<dialog id="clips" aria-label="Clips">
<div class="cliprow"><b id="clip-title" aria-live="polite"></b><button id="clips-close" aria-label="Close clips">✕</button></div>
<div id="clip-player"></div>
<div class="cliprow"><button id="clip-back" aria-label="Previous clip">${icon(ARROW_LEFT)}</button><span id="clip-count"></span><button id="clip-next" aria-label="Next clip">${icon(ARROW_RIGHT)}</button><a id="clip-link" href="${esc(clips[0].url ?? '')}"></a></div>
</dialog>
${inlineScript(call(playClips, clips))}`;
}
