// Wrapped, the small recap of a year that only shows around the end of it
import assert from 'node:assert/strict';
import test from 'node:test';
import { archiveCard, inSeason, SCHOOL_YEAR, thisYearCard, wrapUp, YEAR } from '../../series/page/cards/wrapped.mjs';
import { esc } from '../../series/page/page.mjs';
import { byPeriod } from '../../series/stats/dates.mjs';
import { BUILT, cardOf, numberIn, popupsOf, readPage, sectionsOf, textOf, tilesOf } from '../helpers/built-pages.js';

const WEEK = 7 * 86400;
const TAGS = { 1: 'Ana', 2: 'Bo', 3: '<b>Cy</b>', 4: 'Di', 5: 'Eli' };
const person = (id) => ({ id: String(id), tag: TAGS[id] });
const entrant = (id, placement) => ({ name: TAGS[id], placement, players: [person(id)] });

const yearRows = (nights, { period }) => byPeriod(nights, ({ startAt }) => period.of(startAt)).map(([year, played]) => ({
  key: String(year), year: period.label(year), played, avgAtt: Math.round(played.reduce((sum, t) => sum + t.attendees, 0) / played.length),
}));

// events a week apart from each year's february on, or from `start`. order is who placed where, and every pair on it plays `rounds` sets
function seriesOf(years) {
  const nights = [], mainStandings = [], attendanceRows = [], charRows = [];
  for (const [year, { orders, rounds = 10, characters = [], start = Date.UTC(year, 1, 1, 23) / 1000 }] of Object.entries(years)) orders.forEach((order, week) => {
    const startAt = start + week * WEEK;
    const night = { eventId: nights.length + 1, name: `Night ${year} ${week}`, slug: `tournament/${year}-${week}`, startAt };
    const pairs = order.flatMap((winner, i) => order.slice(i + 1).map((loser) => [person(winner), person(loser)]));
    nights.push({ ...night, attendees: order.length });
    mainStandings.push({ ...night, eventName: 'Singles', standings: order.map((id, i) => entrant(id, i + 1)) });
    attendanceRows.push({ ...night, entrants: order.map((id) => entrant(id)) });
    charRows.push({
      ...night,
      sets: Array.from({ length: rounds }, () => pairs).flat().map(([w, l]) => ({ wPlayers: [w], lPlayers: [l], dq: false, startAt })),
      games: characters.flatMap(([wChar, lChar, games]) => Array.from({ length: games }, () => (
        { wChar, lChar, wPlayers: [person(order[0])], lPlayers: [person(order[1])] }))),
    });
  });
  const popups = new Map();
  const addPopup = (key, popup) => popups.set(key, popup);
  const opensNew = (key, value, popup) => {
    addPopup(key, popup);
    return `<a data-k="${key}">${value}</a>`;
  };
  const page = {
    game: 'Ultimate', cfg: { short: 'S & T' }, nights, mainStandings, attendanceRows, charRows, playedRows: charRows, tournaments: nights, popups, addPopup, opensNew,
    calendarYears: yearRows(nights, YEAR), years: yearRows(nights, SCHOOL_YEAR),
    startAtOf: (row) => row.startAt, tagOf: (id, tag) => tag, personLink: (id, tag) => esc(tag), resultLink: (row) => ({ n: row.name }),
    opensPeople: (key, value, title, ids) => opensNew(key, value, { title, items: ids }),
  };
  page.wrapped = { [YEAR.id]: wrapUp(page, YEAR), [SCHOOL_YEAR.id]: wrapUp(page, SCHOOL_YEAR) };
  return page;
}
const weeks = (count, order) => Array(count).fill(order);
const bodyOf = (page, year) => page.wrapped.wrapped.find(({ n }) => n === year)?.html;
const topOf = (page, year) => page.wrapped.wrapped.find(({ n }) => n === year).topHtml;

test('each year gets its own numbers and winners, newest first', () => {
  const page = seriesOf({
    2024: { orders: weeks(8, [1, 2]), rounds: 20 },
    2025: { orders: [...weeks(6, [2, 1, 3]), ...weeks(3, [1, 2])] },
    2026: { orders: weeks(8, [1, 2, 4]) },
  });
  assert.deepEqual(page.wrapped.wrapped.map(({ n }) => n), [2026, 2025, 2024]);
  // 6 nights of 3 pairs and 3 of 1, ten sets each
  assert.match(textOf(bodyOf(page, 2025)), /^9 events · ~3 players · 1 first-timer · 210 Ultimate sets · 3 average avg\. entrants, 1 more than 2024 /);
  assert.match(textOf(bodyOf(page, 2026)), /3 average avg\. entrants, the same as 2025/);
  const values = Object.entries(tilesOf(bodyOf(page, 2025))).map(([label, { value }]) => [label, value]);
  assert.deepEqual(Object.fromEntries(values), {
    'Most wins': 'Bo (6 wins)', 'Most events': 'Ana, Bo (9 events)', 'Best newcomer': '&lt;b&gt;Cy&lt;/b&gt; (6 top 8s, best 3rd)',
    'Most played H2H': 'Bo vs. Ana (90 sets)', 'Most sets played': 'Bo, Ana (150 sets)', 'Longest win streak': 'Bo (6 wins)',
    'Biggest event': '6 tied (3 people)',
  });
  assert.deepEqual(page.popups.get('wr:2025:Most played H2H').items, [
    'Bo 60–30 Ana · 90 sets', 'Bo 60–0 &lt;b&gt;Cy&lt;/b&gt; · 60 sets', 'Ana 60–0 &lt;b&gt;Cy&lt;/b&gt; · 60 sets',
  ]);
  assert.equal(page.popups.get('wr:2025:events').links.length, 9);
});

test('newcomers level on top 8s are split by their placements, then by sets won', () => {
  const awardOf = (orders) => {
    const page = seriesOf({ 2025: { orders: weeks(8, [1, 2]), rounds: 20 }, 2026: { orders } });
    return [tilesOf(bodyOf(page, 2026))['Best newcomer'].value, page.popups.get('wr:2026:Best newcomer').items];
  };
  // 4 and 5 both have 8 top 8s, and 5 won one of them
  assert.deepEqual(awardOf([...weeks(7, [1, 4, 5]), [5, 1, 4]]), ['Eli (8 top 8s, best 1st)', [
    'Eli · 8 top 8s · 1st, 3rd ×7 · 20–140 in sets · 8 events', 'Di · 8 top 8s · 2nd ×7, 3rd · 70–90 in sets · 8 events',
  ]]);
  // the same placements, and 4 had someone to beat the time each came 2nd without the other
  assert.equal(awardOf([...weeks(3, [1, 4, 5]), ...weeks(3, [1, 5, 4]), [1, 4, 2], [1, 5]])[0], 'Di (7 top 8s, best 2nd)');
});

test('a year without much in it gets nothing, and neither do the short pages', () => {
  const years = { 2024: { orders: weeks(7, [1, 2]), rounds: 50 }, 2025: { orders: weeks(12, [1, 2]), rounds: 8 } };
  const page = seriesOf({ ...years, 2026: { orders: weeks(8, [1, 2]), rounds: 13 } });
  assert.deepEqual(page.wrapped.wrapped.map(({ n }) => n), [2026]);
  assert.deepEqual(wrapUp({ ...page, slim: true }, YEAR), []);
  assert.ok(!archiveCard(YEAR)(seriesOf(years)));
});

test('a year\'s character needs enough games reported, and random isn\'t one', () => {
  const picks = (games) => seriesOf({ 2026: { orders: weeks(10, [1, 2]), characters: [['Fox', 'Falco', games], ['Random Character', 'Falco', games]] } });
  assert.equal(tilesOf(bodyOf(picks(10), 2026))['Most reported character'].value, 'Falco (200 games)');
  assert.equal(tilesOf(bodyOf(picks(1), 2026))['Most reported character'], undefined);
});

test('a new event changes the recap through december 31 in Buffalo, and one after that doesn\'t', () => {
  // the 9th is 11 pm on new year's eve in Buffalo, already 2027 in utc
  const start = Date.UTC(2027, 0, 1, 4) / 1000 - 8 * WEEK;
  const after = (played) => {
    const page = seriesOf({ 2026: { orders: weeks(played, [1, 2]), rounds: 20, start } });
    return [page.wrapped.wrapped.length, textOf(bodyOf(page, 2026)).match(/^\d+ events/)[0], tilesOf(bodyOf(page, 2026))['Most wins'].value];
  };
  assert.deepEqual([8, 9, 10].map(after), [[1, '8 events', 'Ana (8 wins)'], [1, '9 events', 'Ana (9 wins)'], [1, '9 events', 'Ana (9 wins)']]);
});

test('the top only has the year ending, and the archive has them all', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2025, 11, 20) });
  const page = seriesOf({ 2024: { orders: weeks(8, [1, 2]), rounds: 20 }, 2025: { orders: weeks(12, [1, 2]) } });
  assert.match(thisYearCard(page, YEAR), /<h2>S &amp; T <b>2025<\/b> Wrapped/);
  assert.ok(thisYearCard(page, YEAR).includes(topOf(page, 2025)) && !thisYearCard(page, YEAR).includes('2024</b> Wrapped'));
  assert.deepEqual([...archiveCard(YEAR)(page).html.matchAll(/<h3><b>(\d+)/g)].map(([, year]) => year), ['2025', '2024']);
  // a page built on january 10 still opens with 2025, under the dates it already had. the 11th starts the next year
  const inDecember = thisYearCard(page, YEAR);
  t.mock.timers.setTime(Date.UTC(2026, 0, 11, 4, 59));
  assert.equal(thisYearCard(page, YEAR), inDecember);
  t.mock.timers.setTime(Date.UTC(2026, 0, 11, 5));
  assert.equal(thisYearCard(page, YEAR), '');
});

test('the top only compares with the year before when more people came', () => {
  const said = (before, after) => {
    const page = seriesOf({ 2024: { orders: weeks(10, before), rounds: 20 }, 2025: { orders: weeks(10, after), rounds: 20 } });
    return [bodyOf(page, 2025), topOf(page, 2025)].map((html) => textOf(html).match(/entrants(.*?than 2024|, the same as 2024)?/)[1]);
  };
  assert.deepEqual(said([1, 2], [1, 2, 3]), [', 1 more than 2024', ', 1 more than 2024']);
  assert.deepEqual(said([1, 2, 3], [1, 2]), [', 1 fewer than 2024', undefined]);
  assert.deepEqual(said([1, 2], [1, 2]), [', the same as 2024', undefined]);
});

test('each year sits in a box of its own color that says which year it is', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2025, 11, 20) });
  const page = seriesOf({ 2024: { orders: weeks(8, [1, 2]), rounds: 20 }, 2025: { orders: weeks(12, [1, 2]) } });
  assert.match(textOf(thisYearCard(page, YEAR)), /^S &amp; T 2025 Wrapped Only 2025 · 12 events/);
  assert.ok(thisYearCard(page, YEAR).includes(topOf(page, 2025)));
  const years = archiveCard(YEAR)(page).html.split(/<div class="wrapyear y\d">/).slice(1).map(textOf);
  assert.deepEqual(archiveCard(YEAR)(page).html.match(/wrapyear y\d/g), ['wrapyear y1', 'wrapyear y0']);
  assert.deepEqual(years.map((text) => text.slice(0, 22)), ['2025 Wrapped 12 events', '2024 Wrapped 8 events ']);
});

test('the year shows december 16 through january 10 and the school year may 16 through 31, in Buffalo', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 28) });
  const shown = (recap) => inSeason('', recap).match(/\d{5,}/g)
    .map((at) => new Date(at * 1000).toLocaleString('en-US', { timeZone: 'America/New_York' }));
  assert.deepEqual(shown(YEAR), ['12/16/2026, 12:00:00 AM', '1/11/2027, 12:00:00 AM']);
  assert.deepEqual(shown(SCHOOL_YEAR), ['5/16/2027, 12:00:00 AM', '6/1/2027, 12:00:00 AM']);
});

test('a school year\'s Wrapped runs from august to july, next to the calendar year\'s', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 4, 20) });
  // 12 a week from november 1, so 9 land in 2025 and 3 in 2026, and the year before has 8 in the spring
  const page = seriesOf({
    2025: { orders: weeks(8, [1, 2]), rounds: 20 }, 2026: { orders: weeks(12, [2, 1, 3]), start: Date.UTC(2025, 10, 1, 23) / 1000 },
  });
  const top = textOf(thisYearCard(page, SCHOOL_YEAR));
  assert.match(top, /^S &amp; T 2025–26 Academic Year Wrapped .*12 events .*1 more than 2024–25/);
  assert.equal(page.popups.get('wr:2025–26:events').links.length, 12);
  assert.match(textOf(bodyOf(page, 2025)), /^17 events/);
  assert.deepEqual([...archiveCard(SCHOOL_YEAR)(page).html.matchAll(/<h3><b>([^<]+)/g)].map(([, year]) => year), ['2025–26', '2024–25']);
});

test('a built page keeps Wrapped hidden, right before About, with each year\'s events in its list', () => {
  const withOne = BUILT.filter((file) => cardOf(readPage(file), 'wrapped'));
  assert.ok(withOne.length > 1);
  for (const file of BUILT) {
    const page = readPage(file);
    if (/nasb|one-offs/.test(file)) assert.doesNotMatch(page, /class="seasonal"|"wr:/, file);
    assert.equal(sectionsOf(page).includes('Wrapped'), withOne.includes(file), file);
    if (file.includes('monday')) assert.doesNotMatch(page, /Academic Year Wrapped/);
  }
  for (const file of withOne) {
    const page = readPage(file), popups = popupsOf(page);
    assert.deepEqual(sectionsOf(page).slice(sectionsOf(page).indexOf('Wrapped')).filter((name) => !name.startsWith('Academic')), ['Wrapped', 'About'], file);
    // each kind has the menu's link and the section, and this year's at the top when it has enough
    const parts = [...page.matchAll(/<div class="seasonal"( hidden data-from="\d+" data-until="\d+")?>/g)];
    assert.ok(parts.length >= 2 && parts.length <= 6 && parts.every(([, dates]) => dates), file);
    for (const [, year, body] of cardOf(page, 'wrapped').matchAll(/<h3>(?:<b>)?(\d+)(?:<\/b> Wrapped)?<\/h3>([\s\S]*?)(?=<h3>|$)/g)) {
      const events = popups[`wr:${year}:events`].links;
      assert.equal(events.length, numberIn(body.match(/>([\d,]+) events?</)[1]), `${file} ${year}`);
      assert.ok(events.every(({ d }) => d.startsWith(`<b>${year}</b>`)), `${file} ${year}`);
      for (const { key } of Object.values(tilesOf(body))) assert.ok(popups[key].items.length, `${file} ${key}`);
    }
  }
});
