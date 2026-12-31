// the series' next event, or the one going on now: its name, when and where, and its page on start.gg
import { endOf } from '../scrape/discover.mjs';
import { esc } from './page.mjs';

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

// no link means no card. a page can sit for two days between builds, so the browser changes the words once the event starts
// and takes the card off once it ends
export function nextEventCard(next, { now = Date.now() / 1000, tz = 'America/New_York', homeNames = {} } = {}) {
  if (!next?.slug || !(endOf(next) > now)) return '';
  const inWords = (options) => new Intl.DateTimeFormat('en-US', { timeZone: tz, ...options }).format(next.startAt * 1000);
  const facts = {
    Date: inWords({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
    Time: inWords({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }),
    Location: placeOf(next, homeNames),
  };
  const rows = Object.entries(facts).filter(([, value]) => value).map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`);
  const once = (words) => `data-starts="${Number(next.startAt)}" data-then="${words}"`;
  return `<div class="card nextevent" data-until="${Number(endOf(next))}"><h2 ${once('Current event')}>Next event</h2>`
    + `<p class="nextevent-name">${esc(next.name)}</p>`
    + `<dl class="nextevent-facts">${rows.join('')}</dl>`
    + `<a class="nextevent-go" ${once('See brackets on start.gg')} href="https://www.start.gg/${esc(next.slug)}">Register on start.gg</a></div>`;
}
