import assert from 'node:assert/strict';
import test from 'node:test';
import { nextEventCard } from '../../series/page/next-event.mjs';

test('the next event card says what, when and where, and what the last one was with none coming up', () => {
  // 2026-11-09 7pm in Buffalo
  const startAt = 1794268800;
  const next = {
    name: 'Monday Night SmashBall 186', slug: 'tournament/mnsb-186', startAt,
    venueAddress: '85 S Rossler Ave, Buffalo, NY 14206, USA',
  };
  const card = (more, options) => nextEventCard({ ...next, ...more }, { now: startAt - 1000, ...options });
  for (const text of [
    '<p class="nextevent-name">Monday Night SmashBall 186</p>',
    'Monday, November 9, 2026',
    '7:00 PM EST',
    `data-until="${startAt + 6 * 3600}"`,
    `<h2 data-starts="${startAt}" data-then="Current event">Next event</h2>`,
    'href="https://www.start.gg/tournament/mnsb-186">Register on start.gg</a>',
    '>85 S Rossler Ave, Buffalo, NY 14206, USA</a>',
    'https://www.google.com/maps/search/?api=1&amp;query=85%20S%20Rossler',
  ])
    assert.ok(card().includes(text), text);
  assert.equal(nextEventCard(null), '');
  assert.equal(card({ slug: '' }), '');
  // it stays up until the event ends, by start.gg's own end time when that makes sense
  assert.match(card({}, { now: startAt + 60 }), /nextevent/);
  const over = card({}, { now: startAt + 6 * 3600 });
  for (const text of ['<h2>Next event</h2>', 'Not listed here yet', '<dt>Last event</dt><dd>Monday Night SmashBall 186</dd>', 'Monday, November 9, 2026'])
    assert.ok(over.includes(text), text);
  assert.doesNotMatch(over, /hidden|Register/);
  // the browser swaps to the same card when it ends on an open or an old page
  assert.ok(card().includes(over.replace('nextevent">', `nextevent" hidden data-from="${startAt + 6 * 3600}" data-until="Infinity">`)));
  // whichever of the two is newer is the last one
  const last = { name: 'Night 185', slug: 't/185', startAt: startAt - 7 * 86_400 };
  assert.match(nextEventCard(null, { last }), /Last event<\/dt><dd>Night 185/);
  assert.match(card({}, { last, now: startAt + 6 * 3600 }), /Last event<\/dt><dd>Monday Night SmashBall 186/);
  assert.match(card({ endAt: startAt + 100 }), new RegExp(`data-until="${startAt + 100}"`));
  assert.match(card({ endAt: startAt - 100 }), new RegExp(`data-until="${startAt + 6 * 3600}"`));
  // a room's name goes above its address, from start.gg or the series' own list, and N/A means it doesn't know
  assert.match(card({ venueName: ' The Hall ' }), /<b>The Hall<\/b><br><a /);
  const leeRd = (name) => card({ venueAddress: '45 Lee Rd, Amherst' }, { homeNames: { '45 Lee Rd': name } });
  assert.match(leeRd('Clemens Hall'), /<b>Clemens Hall<\/b>/);
  assert.doesNotMatch(leeRd('N/A'), /N\/A/);
  // online says so, a city is better than nothing, and knowing nothing leaves the row off
  assert.match(card({ isOnline: true }), /<dd>Online<\/dd>/);
  assert.match(card({ venueAddress: null, city: 'Buffalo', addrState: 'NY' }), />Buffalo, NY<\/a>/);
  assert.doesNotMatch(card({ venueAddress: null }), /Location/);
  // anyone can name a tournament or a venue anything
  assert.doesNotMatch(card({ name: '<script>alert(1)</script>', venueName: '<img src=x>', venueAddress: '"><script>' }), /<script>|<img/);
});
