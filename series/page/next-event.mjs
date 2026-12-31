// the series' next event, or the one going on now: its name, when and where, and its page on start.gg
import path from 'node:path';
import { endOf } from '../scrape/discover.mjs';
import { readJSON, readRows } from '../shared/files.mjs';
import { byStart } from '../stats/dates.mjs';
import { esc } from './page.mjs';

// the series' events held so far, oldest first
export const heldEvents = (dir) => ['tournaments-events.json', 'offweek-tournaments.json'].flatMap((file) => readRows(path.join(dir, file))).sort(byStart);
export const savedNext = (dir) => readJSON(path.join(dir, 'next-event.json'), null);

// an event's building, by start.gg's name for it or the series' own, its address, and that address on Google Maps
export function venueOf({ venueName, venueAddress, city, addrState }, homeNames = {}) {
  const address = venueAddress?.trim() || [city, addrState].filter(Boolean).join(', ');
  const known = homeNames[address.split(',')[0].trim()];
  const venue = venueName?.trim() || (known === 'N/A' ? '' : known);
  return { venue, address, map: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` };
}

function placeOf(event, homeNames) {
  if (event.isOnline) return 'Online';
  const { venue, address, map } = venueOf(event, homeNames);
  return [venue && `<b>${esc(venue)}</b>`, address && `<a href="${esc(map)}">${esc(address)}</a>`].filter(Boolean).join('<br>');
}

const factList = (facts) => `<dl class="nextevent-facts">${Object.entries(facts).filter(([, value]) => value)
  .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;

// with nothing coming up it says so and names the last event. "here", since start.gg can have one this page hasn't heard of
const noneCard = (last, dateOf, when = '') => `<div class="card nextevent"${when}><h2>Next event</h2>`
  + '<p class="nextevent-name">Not listed here yet</p>'
  + factList({ 'Last event': esc(last.name), Date: dateOf(last) })
  + `<a class="nextevent-go" href="https://www.start.gg/${esc(last.slug)}">See the last event on start.gg</a></div>`;

// an event with no link gets no card. a page can sit for two days between builds, so the browser changes the words once the
// event starts, and swaps to the card that says there's no next one once it ends
export function nextEventCard(next, { last = null, now = Date.now() / 1000, tz = 'America/New_York', homeNames = {} } = {}) {
  const inWords = ({ startAt }, options) => new Intl.DateTimeFormat('en-US', { timeZone: tz, ...options }).format(startAt * 1000);
  const dateOf = (event) => inWords(event, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  if (!next?.slug || !(endOf(next) > now)) {
    const newest = [last, next].filter((event) => event?.slug).sort(byStart).at(-1);
    return newest ? noneCard(newest, dateOf) : '';
  }
  const ends = Number(endOf(next));
  const once = (words) => `data-starts="${Number(next.startAt)}" data-then="${words}"`;
  return `<div class="card nextevent" data-until="${ends}"><h2 ${once('Current event')}>Next event</h2>`
    + `<p class="nextevent-name">${esc(next.name)}</p>`
    + factList({
      Date: dateOf(next), Time: inWords(next, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }), Location: placeOf(next, homeNames),
    })
    + `<a class="nextevent-go" ${once('See brackets on start.gg')} href="https://www.start.gg/${esc(next.slug)}">Register on start.gg</a></div>`
    + noneCard(next, dateOf, ` hidden data-from="${ends}" data-until="Infinity"`);
}
