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
export function playable({ title = '', url = null, video = null, made = '', platform = '', picture = '', views = 0 }, host) {
  const about = { title, made, platform, views, picture: picture && `clips/${picture}` };
  for (const { site, link, play } of PLAYERS) {
    const id = link.exec(url)?.[1];
    if (id) return video ? { ...about, url, site, video: `clips/${video}` } : { ...about, url, site, src: play(id, host) };
  }
  if (video && !url) return { ...about, video: `clips/${video}` };
  throw new Error(`can't play ${url}. it isn't a link like https://www.twitch.tv/CHANNEL/clip/... or https://x.com/NAME/status/...`);
}

const MOST = 32; // of the ones the refresh found

// rows are the series' clips from the database: the first ones, then by views, then the last ones. only Twitch says how many
// views a clip has, so the rest come after those, newest first
export function clipsFor(siteUrl, rows) {
  const at = (place) => rows.filter((clip) => clip.place === place);
  const normal = at('normal').sort((a, b) => b.views - a.views || b.made.localeCompare(a.made));
  const kept = new Set(normal.filter((clip) => clip.found_by === 'refresh').slice(0, MOST));
  const list = [...at('first'), ...normal.filter((clip) => clip.found_by === 'hand' || kept.has(clip)), ...at('last')];
  // a new site has no address until it's been deployed once
  const host = siteUrl ? new URL(siteUrl).host : 'localhost';
  return list.map((clip) => playable(clip, host));
}

// puts our videos and the list's pictures in the built site, and takes out ones it doesn't show anymore
export function copyVideos({ out, clips }, from = VIDEOS) {
  const to = path.join(out, 'clips');
  mkdirSync(to, { recursive: true });
  const shown = clips.flatMap(({ video, picture }) => [video, picture]).filter(Boolean).map((file) => path.basename(file));
  for (const file of readdirSync(to)) if (!shown.includes(file)) rmSync(path.join(to, file));
  for (const file of shown) if (!existsSync(path.join(to, file))) copyFileSync(path.join(from, file), path.join(to, file));
}

// what the page's policy has to let in for these
export const framesFor = (clips) => PLAYERS.filter(({ site }) => clips.some((clip) => clip.src && clip.site === site)).flatMap(({ frames }) => frames);

export const icon = (path) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${path}"/></svg>`;
// drawn 24 by 24
const CLAPPER = 'M2 10h20v12H2zM10 12.5v7l6-3.5zM2 8.5 1 5l4-1 2 3.2zM9 6.7 7 3.5l4-1 2 3.2zM15 5.2 13 2l4-1 2 3.2z';
const CORNERS = 'M2 2h8v3H5v5H2zM14 2h8v8h-3V5h-5zM2 14h3v5h5v3H2zM19 14h3v8h-8v-3h5z';
const ARROW_LEFT = 'M13 1 2 12l11 11 3.5-3.5L11.5 14.5H22v-5H11.5l5-5z';
const ARROW_RIGHT = 'M11 1l11 11-11 11-3.5-3.5 5-5H2v-5h10.5l-5-5z';

export const CROSS = 'M5 2.5 12 9.5l7-7L21.5 5l-7 7 7 7-2.5 2.5-7-7-7 7L2.5 19l7-7-7-7z';

export const clipsButton = (clips) => (clips.length ? `<button id="clips-open">${icon(CLAPPER)}Clips</button>` : '');

export function clipsBox(clips) {
  if (!clips.length) return '';
  return `<dialog id="clips" aria-label="Clips">
<div id="clips-body">
<div class="cliprow" id="clip-top"><b id="clip-title" aria-live="polite"></b><button id="clips-full" aria-label="Full screen" aria-pressed="false">${icon(CORNERS)}</button><button id="clips-close" class="cross" aria-label="Close clips">${icon(CROSS)}</button></div>
<div id="clip-player"></div>
<div class="cliprow" id="clip-moves"><button id="clip-back" aria-label="Previous clip">${icon(ARROW_LEFT)}</button><button id="clip-count" title="Double-click to go to a clip by its number"></button><input id="clip-number" inputmode="numeric" autocomplete="off" aria-label="Clip number" hidden><button id="clip-next" aria-label="Next clip">${icon(ARROW_RIGHT)}</button><a id="clip-link" href="${esc(clips[0].url ?? '')}"></a></div>
<div id="clip-side">
<label>Sort by <select id="clip-sort"><option value="views">Most viewed</option><option value="made">Newest</option><option value="platform">Platform</option></select></label>
<ol id="clip-list"></ol>
</div>
</div>
</dialog>
${inlineScript(call(playClips, clips))}`;
}
