// the Smash clips from a series' own events on its Twitch channels, most viewed first, for the Clips window
import { DAY } from '../../src/time.js';
import { EVERY_EVENT_LIST } from '../backfill/organizers.mjs';
import { saveFound, withClips } from '../shared/clip-db.mjs';
import { readFolders } from '../shared/files.mjs';
import { dstr } from '../stats/dates.mjs';

// twitch's ids for Ultimate and Melee, since the channels stream other games too
const SMASH = new Set(['504461', '16282']);
const SAME_MOMENT = 60; // seconds between people clipping the same thing live
const PAGES = 10; // of 100, which is as far back as twitch goes

// the channels under Follow. a link there is one address, or several by name
const twitchChannels = (cfg) => [cfg.social?.links.Twitch ?? []].flatMap((to) => (typeof to === 'string' ? to : Object.values(to)))
  .map((url) => new URL(url).pathname.slice(1).toLowerCase());

// a clip's from an event if someone made it that day or the day after, off the recording. nights is every saved event
function eventClips(clips, nights) {
  const days = new Set(nights.map((night) => dstr(night.startAt)));
  return clips
    .filter(({ game, at }) => SMASH.has(game) && (days.has(dstr(at)) || days.has(dstr(at - DAY))))
    .sort((a, b) => b.views - a.views)
    .filter(({ at }, i, all) => !all.slice(0, i).some((better) => Math.abs(better.at - at) < SAME_MOMENT))
    .map(({ title, url, views, at }) => ({ title, url, views, made: dstr(at) }));
}

async function findClips(channels, nights, { id, secret, ask = fetch }) {
  const get = async (url, options) => {
    const response = await ask(url, { signal: AbortSignal.timeout(30_000), ...options });
    // never the address, since the one for a token has the secret in it
    if (!response.ok) throw new Error(`Twitch answered ${response.status}`);
    return response.json();
  };
  const login = new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'client_credentials' });
  const { access_token: token } = await get('https://id.twitch.tv/oauth2/token', { method: 'POST', body: login });
  const helix = (path) => get(`https://api.twitch.tv/helix/${path}`, { headers: { Authorization: `Bearer ${token}`, 'Client-Id': id } });

  const { data: users } = await helix(`users?${channels.map((channel) => `login=${channel}`).join('&')}`);
  const found = [];
  for (const user of users) {
    let after = '';
    for (let page = 0; page < PAGES; page++) {
      const { data, pagination } = await helix(`clips?broadcaster_id=${user.id}&first=100${after && `&after=${after}`}`);
      found.push(...data.map((clip) => ({
        title: clip.title, views: clip.view_count, game: clip.game_id, at: Date.parse(clip.created_at) / 1000,
        url: `https://www.twitch.tv/${user.login}/clip/${clip.id}`,
      })));
      after = pagination?.cursor;
      if (!after) break;
    }
  }
  return eventClips(found, nights);
}

// what's saved stays when there's no key, or when Twitch comes back with nothing. gives back what happened, for the log
export async function saveClips(slug, dir, cfg, { env = process.env, ask, file } = {}) {
  const { TWITCH_CLIENT_ID: id, TWITCH_CLIENT_SECRET: secret } = env;
  if (!id || !secret) return 'kept the saved ones, since .env has no Twitch key';
  const clips = await findClips(twitchChannels(cfg), readFolders(dir, EVERY_EVENT_LIST), { id, secret, ask });
  if (!clips.length) return 'kept the saved ones, since Twitch had none';
  withClips((db) => saveFound(db, slug, clips), file);
  return `${clips.length} from its events on Twitch`;
}
