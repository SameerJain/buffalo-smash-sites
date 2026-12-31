// the When and where window: the day, time and place of the newest event, with a picture of the venue
import path from 'node:path';
import { readJSON, readRows } from '../shared/files.mjs';
import { byStart } from '../stats/dates.mjs';
import { venueOf } from './next-event.mjs';

// goes by the next event, or the last one held when there's none up yet. it's the same on every page, and an online one has no place
export function whenWindow({ cfg, dir, series }) {
  const held = ['tournaments-events.json', 'offweek-tournaments.json'].flatMap((file) => readRows(path.join(dir, file)));
  const newest = [...held, readJSON(path.join(dir, 'next-event.json'))].filter((event) => event && !event.isOnline).sort(byStart).at(-1);
  if (!newest) return [];
  const inWords = (options) => new Intl.DateTimeFormat('en-US', { timeZone: series.schedule?.tz ?? 'America/New_York', ...options })
    .format(newest.startAt * 1000);
  const { venue, address, map } = venueOf(newest, cfg.homeNames);
  // a picture of the old venue would send people to the wrong place, so it only shows while events are still there
  const place = cfg.place && [venue, address].join().includes(cfg.place.address) ? cfg.place : null;
  const where = [place?.name ?? venue, address].filter(Boolean).join(', ');
  return [{
    id: 'when',
    button: 'When and where',
    title: 'When and where',
    parts: [
      {
        heading: 'Currently events are:',
        links: [
          { name: `${inWords({ weekday: 'long' })}, ${inWords({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}` },
          ...(where ? [{ name: where, url: map, note: 'opens Google Maps' }] : []),
          { name: newest.name, url: `https://www.start.gg/${newest.slug}`, note: `${inWords({ dateStyle: 'long' })}, on start.gg` },
        ],
      },
      ...(place ? [{ photos: [place.photo] }] : []),
    ],
  }];
}
