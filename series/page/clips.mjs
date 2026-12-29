// the Clips button at the top and the window it opens. configs/clips.mjs says where the clips come from
import { playClips } from './browser/clips.mjs';
import PICKS from '../configs/clips.mjs';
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

export function playable({ title = '', url }, host) {
  for (const { site, link, play } of PLAYERS) {
    const id = link.exec(url)?.[1];
    if (id) return { title, url, site, src: play(id, host) };
  }
  throw new Error(`series/configs/clips.mjs: can't play ${url}. it isn't a Twitch clip or X post link like the ones at the top of that file`);
}

const MOST = 32;
// saved is what the refresh found on Twitch, most viewed first
export function clipsFor(slug, siteUrl, saved = []) {
  const { first = [], picked = [], last = [], hide = [] } = PICKS[slug] ?? {};
  const placed = [...hide, ...first.map(({ url }) => url)];
  const top = saved.filter(({ url }) => !placed.includes(url)).slice(0, MOST - first.length - picked.length);
  const [late, others] = [true, false].map((isLast) => top.filter(({ url }) => last.includes(url) === isLast));
  // a new site has no address until it's been deployed once
  const host = siteUrl ? new URL(siteUrl).host : 'localhost';
  return [...first, ...others, ...late, ...picked].map((clip) => playable(clip, host));
}

// what the page's policy has to let in for these
export const framesFor = (clips) => PLAYERS.filter(({ site }) => clips.some((clip) => clip.site === site)).flatMap(({ frames }) => frames);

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
<div class="cliprow"><button id="clip-back" aria-label="Previous clip">${icon(ARROW_LEFT)}</button><span id="clip-count"></span><button id="clip-next" aria-label="Next clip">${icon(ARROW_RIGHT)}</button><a id="clip-link" href="${esc(clips[0].url)}"></a></div>
</dialog>
${inlineScript(call(playClips, clips))}`;
}
