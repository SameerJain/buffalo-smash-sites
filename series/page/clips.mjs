// the Clips button at the top right and the window it opens, from the links in configs/clips.mjs
import { playClips } from './browser/clips.mjs';
import CLIPS from '../configs/clips.mjs';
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

export function playable({ title, url }, host) {
  for (const { site, link, play } of PLAYERS) {
    const id = link.exec(url)?.[1];
    if (id) return { title, url, site, src: play(id, host) };
  }
  throw new Error(`series/configs/clips.mjs: can't play "${title}". ${url} isn't a Twitch clip or X post link like the ones at the top of that file`);
}

// a new site has no address until it's been deployed once
export const clipsFor = (slug, siteUrl) => (CLIPS[slug] ?? [])
  .map((clip) => playable(clip, siteUrl ? new URL(siteUrl).host : 'localhost'));

// what the page's policy has to let in for these
export const framesFor = (clips) => PLAYERS.filter(({ site }) => clips.some((clip) => clip.site === site)).flatMap(({ frames }) => frames);

export function clipsBox(clips) {
  if (!clips.length) return '';
  const list = clips.map(({ title, site }) => `<li><button>${esc(title)} <small>${site}</small></button></li>`).join('');
  return `<button id="clips-open">Clips</button>
<dialog id="clips" aria-label="Clips">
<div class="cliprow"><b id="clip-title" aria-live="polite"></b><button id="clips-close" aria-label="Close clips">✕</button></div>
<div class="clipsides"><div><div id="clip-player"></div>
<div class="cliprow"><button id="clip-back" aria-label="Previous clip">←</button><span id="clip-count"></span><button id="clip-next" aria-label="Next clip">→</button><a id="clip-link" href="${esc(clips[0].url)}"></a></div></div>
<ol id="clip-list">${list}</ol></div>
</dialog>
${inlineScript(call(playClips, clips))}`;
}
