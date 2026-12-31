// the stream of a channel that's on right now, above everything else on the page. it's hidden until browser/live.mjs finds one
import { CROSS, icon } from './clips.mjs';
import { LIVE_PLAYER } from './scripts.mjs';

export function liveBox({ cfg, series }) {
  if (!cfg.social?.links.Twitch) return '';
  // twitch only plays on the sites an address names. localhost is for trying a build out
  const host = series.url ? new URL(series.url).host : 'localhost';
  return `<div class="card livebox" id="live" data-player="${LIVE_PLAYER}/?parent=${host}&amp;parent=localhost&amp;muted=true&amp;autoplay=true&amp;channel=" hidden>`
    + '<div class="liverow"><h2>Currently live</h2><a id="live-name" target="_blank" rel="noopener noreferrer"></a><span id="live-channels"></span>'
    + `<button id="live-close" class="cross" aria-label="Close the stream">${icon(CROSS)}</button></div><div id="live-player"></div></div>`;
}
