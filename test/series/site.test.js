// a whole page built from a small made-up series, so the parts that need gitignored data still run in a clean checkout
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildSite } from '../../series/page/site.mjs';
import { UB } from '../helpers/built-pages.js';
import { event, night, quiet } from '../helpers/series-startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

const SLUG = 'monday-night-smashball';
const person = (id) => ({ id, tag: `P${id}` });
const entry = (id, placement) => ({ name: `P${id}`, players: [person(id)], ...(placement && { placement }) });
const BUFFALO = { city: 'Buffalo', state: 'NY', country: 'United States', at: 1 };

const mains = [event(11, 'Ultimate Singles', 4), event(12, 'Ultimate Singles', 4)];
const venue = { city: 'Buffalo', addrState: 'NY', venueAddress: '85 S Rossler Ave' };
const nights = [night(1, 1_700_000_000, [mains[0], event(91, 'Casual Cup', 2)], venue), night(2, 1_720_000_000, [mains[1]], venue)];
const bracket = (at, { id, name, numEntrants, slug }, standings) => ({
  tournamentId: at.id, tournamentName: at.name, slug: at.slug, startAt: at.startAt, numAttendees: 4,
  eventId: id, eventName: name, numEntrants, game: 'Ultimate', eventSlug: slug, standings,
});
// a set with its characters and no score, which the coverage label has other words for
const charRow = (at, main, winner, loser) => {
  const players = { wPlayers: [person(winner)], lPlayers: [person(loser)] };
  return {
    eventId: main.id, tournamentId: at.id, tournamentName: at.name, startAt: at.startAt, game: 'Ultimate',
    eventName: main.name, numEntrants: 4, totalSets: 1, gamesReported: 1, gamesTotal: 1, setsWithChars: 1,
    gamesPlayed: 0, sets: [{ id: main.id, ...players, dq: false }],
    games: [{ wChar: 'Fox', lChar: 'Falco', setId: main.id, ...players }],
  };
};

function build(t, files, slug = SLUG) {
  const root = tempFolder(t, {
    'series/player-aliases.json': {},
    'series/series.json': {
      [slug]: { name: 'Small', short: 'S', researchDir: 'notes', outDir: 'out', schedule: { tz: 'America/New_York' } },
    },
    'notes/tournaments-events.json': nights,
    'notes/standings.json': [
      bracket(nights[0], mains[0], [entry(1, 1), entry(2, 2)]),
      bracket(nights[1], mains[1], [entry(2, 1), entry(1, 2)]),
      // a side bracket no group claims, with and without a winner
      bracket(nights[0], nights[0].events[1], [entry(1, 1)]),
      bracket(nights[1], event(92, 'Unclaimed'), []),
    ],
    'notes/attendance-ultimate.json': nights.map(({ id }, i) => ({
      eventId: mains[i].id,
      tournamentId: id,
      entrants: [1, 2, 3].map((each) => entry(each)),
    })),
    'notes/chars-by-event.jsonl': [charRow(nights[0], mains[0], 1, 2), charRow(nights[1], mains[1], 2, 1)],
    'notes/organizers.json': { 1: 'winters', 2: '<b>Hostile</b>' },
    'notes/organizer-profiles.json': { winters: 'user/7564dbcc', '<b>Hostile</b>': null },
    'notes/next-event.json': { id: 3, name: 'Night <3>', slug: 't/3', startAt: 9_999_999_999 },
    'notes/player-slugs.json': { 1: 'user/aaa', 2: 'user/bbb', 3: 'user/ccc' },
    ...files,
  });
  const said = quiet(t);
  buildSite(slug, { root });
  return { root, said, html: readFileSync(path.join(root, 'out/index.html'), 'utf8') };
}

test('a small series builds a whole page, its images and its deploy files', (t) => {
  // under the real slug, a fixture's numbers once replaced the real page's link preview
  const real = `series/.previews/${SLUG}/index.html`;
  const before = existsSync(real) && readFileSync(real, 'utf8');
  const { root, html, said } = build(t, { 'series/data/player-locations.json': { 1: BUFFALO, 2: BUFFALO, 3: BUFFALO } });
  assert.match(html, /<h1>Monday Night SmashBall Competitive History/);
  assert.match(readFileSync(path.join(root, real), 'utf8'), /<b>2<\/b><span>Events<\/span>/);
  assert.equal(existsSync(real) && readFileSync(real, 'utf8'), before);
  assert.match(html, /Night &lt;3&gt;/);
  assert.doesNotMatch(html, /<b>Hostile/);
  // no score on any set, so the label goes by sets instead
  assert.match(html, / sets \([\d.]+%\) have both characters reported/);
  assert.match(html, /Other side events[\s\S]*<i>unknown<\/i>/);
  assert.match(html, /id="map"[\s\S]*Biggest city/);
  for (const file of ['images/chars/1-fox-2.png', 'vercel.json', 'data/winners.csv'])
    assert.ok(existsSync(path.join(root, 'out', file)), file);
  assert.match(said.join('\n'), /viewer built/);
});

test('a UB page keeps the lists behind its popups in a file of their own', (t) => {
  const { root, html } = build(t, {}, 'ub-smash-royale');
  const { links, popups } = JSON.parse(readFileSync(path.join(root, 'out/lists/index.json'), 'utf8'));
  assert.ok(html.includes('"lists/index.json"') && !html.includes('WINLINKS'));
  const opened = [...html.matchAll(/data-k="(metric:[^"]+)"/g)].map(([, key]) => key);
  assert.ok(opened.length > 1 && opened.every((key) => popups[key]), opened.find((key) => !popups[key]));
  assert.ok(popups['metric:events'].links.every((number) => links[number].u));
});

test('a player popup names their start.gg account when they have one, and the one they use most', (t) => {
  // a merge goes by the older account, and P1 never entered with that one
  const merged = { 'series/player-aliases.json': { P1: [0, 1] }, 'notes/player-slugs.json': { 0: 'user/old', 1: 'user/main', 2: null } };
  const { root } = build(t, merged, 'ub-smash-royale');
  const { popups } = JSON.parse(readFileSync(path.join(root, 'out/lists/index.json'), 'utf8'));
  for (const key of ['e:0', 'p1:0', 'top8:0']) assert.deepEqual(popups[key].player, { name: 'P1', slug: 'user/main' }, key);
  for (const key of ['e:2', 'p1:2', 'top8:2']) assert.ok(popups[key] && !popups[key].player, key);
});
