// Wrapped: a small recap of one year, at the top of a page for the year ending and in an archive at the bottom for all of them.
// both only show around the end of that year. UB gets one for the calendar year and one for the school year
import { count, ordinal, tiedNames, topOf, topWithTies } from '../../../src/format.js';
import { DAY, secondsNow } from '../../../src/time.js';
import { attendanceRanking, retentionLists } from '../../stats/attendance.mjs';
import { charStats, NOT_CHARACTERS } from '../../stats/characters.mjs';
import { rivalriesOf, streaksOf, winnersOf } from '../games.mjs';
import { eventLinks } from '../links.mjs';
import { aboutCount, card, charHead, dateHtml, esc, startggLink, tile } from '../page.mjs';
import { ACADEMIC, CALENDAR } from '../periods.mjs';
import { narrowedTo, optionsOf } from '../view-box.mjs';

// a year with less than this gets no recap, since a couple of events would decide all of it
const MIN_EVENTS = 8;
const MIN_SETS = 100;
// hardly anyone reports characters for some games, and a handful of games can't pick one for a whole year
const MIN_CHARACTER_GAMES = 100;

// a phone gets the short word
const AVERAGE = '<span class="full">average</span><span class="short">avg.</span>';

const MONTH_DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });

// midnight in Buffalo is 5 hours behind utc in winter and 4 in may
const hour = (year, month, day, utcHour) => Date.UTC(year, month, day, utcHour) / 1000;
// december 16 through january 10, so a page built in early january still wraps the year before
export const YEAR = {
  id: 'wrapped', title: 'Wrapped', period: CALENDAR, rowsOf: (page) => page.calendarYears,
  current: () => CALENDAR.of(secondsNow() - 10 * DAY),
  shown: (year) => [hour(year, 11, 16, 5), hour(year + 1, 0, 11, 5)],
};
// may 16 through may 31
export const SCHOOL_YEAR = {
  id: 'school-wrapped', title: 'Academic Year Wrapped', period: ACADEMIC, rowsOf: (page) => page.years,
  current: () => ACADEMIC.of(secondsNow()),
  shown: (year) => [hour(year + 1, 4, 16, 4), hour(year + 1, 5, 1, 4)],
};

// the page goes by the reader's own clock, since it can be days old
export function inSeason(html, recap) {
  const [from, until] = recap.shown(recap.current());
  return `<div class="seasonal" hidden data-from="${from}" data-until="${until}">${html}</div>`;
}

// how many sets each player played, from every pair's record
function setsPlayed(pairs) {
  const players = Map.groupBy(pairs.flatMap(({ a, b, sets }) => [{ ...a, sets }, { ...b, sets }]), ({ id }) => id);
  return [...players.values()].map((records) => ({ ...records[0], sets: records.reduce((sum, { sets }) => sum + sets, 0) }))
    .sort((a, b) => b.sets - a.sets);
}

const PLACES = { wins: 1, seconds: 2, thirds: 3, fourths: 4, fifths: 5, sevenths: 7 };
const NEWCOMER_ORDER = ['top8', ...Object.keys(PLACES), 'setsWon'];

// most top 8s first. a tie goes to the better placements, then to more sets won
function rankNewcomers(results, { newcomers, pairs, regulars }) {
  const eventsOf = new Map(regulars.map(({ id, events }) => [id, events]));
  const setsWon = (row, own, other) => pairs.filter((pair) => pair.mark === row.mark && pair[own].id === row.id)
    .reduce((sum, pair) => sum + pair[other], 0);
  const compare = (a, b) => NEWCOMER_ORDER.map((key) => b[key] - a[key]).find(Boolean) ?? 0;
  const rows = results.filter(({ id, top8 }) => newcomers.has(id) && top8).map((row) => ({
    ...row, events: eventsOf.get(row.id),
    setsWon: setsWon(row, 'a', 'aSets') + setsWon(row, 'b', 'bSets'), setsLost: setsWon(row, 'a', 'bSets') + setsWon(row, 'b', 'aSets'),
  })).sort(compare);
  // level only with someone the same in all of it
  return rows.map((row) => ({ ...row, score: rows.filter((each) => compare(row, each) <= 0).length }));
}

const placesOf = (row) => Object.entries(PLACES).filter(([key]) => row[key]);
const newcomerDetails = (row) => [
  count(row.top8, 'top 8'),
  placesOf(row).map(([key, place]) => `${ordinal(place)}${row[key] > 1 ? ` ×${row[key]}` : ''}`).join(', '),
  `${row.setsWon}–${row.setsLost} in sets`, count(row.events, 'event'),
].join(' · ');

function awardsOf(page, own) {
  const { brackets, games, pairs, regulars, nights } = own;
  const { game, tagOf, personLink } = page;
  const person = { name: ({ id, tag, mark = '' }) => tagOf(id, tag) + mark, link: ({ id, tag, mark = '' }) => personLink(id, tag) + mark };
  const results = winnersOf(page, brackets);
  const characters = charStats(games).filter(({ name }) => !NOT_CHARACTERS.has(name));
  const reported = characters.reduce((sum, character) => sum + character.games, 0) / 2;
  return [
    { label: 'Most wins', rows: results, by: 'wins', unit: ['win'], ...person },
    { label: 'Most events', rows: regulars, by: 'events', unit: ['event'], ...person },
    {
      label: 'Best newcomer', by: 'score', ...person, rows: rankNewcomers(results, own), details: newcomerDetails,
      amount: (row) => `${count(row.top8, 'top 8')}, best ${ordinal(placesOf(row)[0][1])}`,
    },
    {
      label: 'Most played H2H', rows: pairs, by: 'sets', unit: ['set'],
      name: ({ a, b, mark }) => `${tagOf(a.id, a.tag)} vs. ${tagOf(b.id, b.tag)}${mark}`,
      link: ({ a, b, aSets, bSets, mark }) => `${personLink(a.id, a.tag)} ${aSets}–${bSets} ${personLink(b.id, b.tag)}${mark}`,
    },
    {
      label: 'Most reported character', rows: reported >= MIN_CHARACTER_GAMES ? characters : [], by: 'games', unit: ['game'],
      name: ({ name }) => name, link: ({ name }) => `${esc(name)}${charHead(game, name)}`,
    },
    { label: 'Most sets played', rows: setsPlayed(pairs), by: 'sets', unit: ['set'], ...person },
    {
      label: 'Longest win streak', rows: streaksOf(page, brackets).map((run) => ({ ...run, id: run.pid })), by: 'n',
      unit: ['win'], ...person,
    },
    {
      label: 'Biggest event', rows: nights.toSorted((a, b) => b.attendees - a.attendees), by: 'attendees', unit: ['person', 'people'],
      name: ({ startAt }) => MONTH_DAY.format(startAt * 1000),
      link: ({ slug, name, startAt }) => `${startggLink(slug, name)} <small>${dateHtml(startAt)}</small>`,
    },
  ];
}

// who came out on top, over a list of the ten that came closest
function awardTile({ label, rows, by, unit, name, link, amount = (row) => count(row[by], ...unit), details = amount }, year, addPopup) {
  const valueOf = (row) => row[by];
  const counted = rows.filter(valueOf);
  if (!counted.length) return '';
  const leaders = topOf(counted, valueOf);
  const key = `wr:${year}:${label}`;
  addPopup(key, {
    title: `${label} · ${year}`,
    items: topWithTies(counted, 10, valueOf).map((row) => `${link(row)} · ${details(row)}`),
  });
  // one player can have the longest streak twice
  return tile(label, `${tiedNames([...new Set(leaders.map(name))])} (${amount(leaders[0])})`, key);
}

function yearInNumbers(page, { year, before, avgAtt }, { events, regulars, newcomers, sets }) {
  const { game, meleeRecords, resultLink, personLink, opensNew, opensPeople } = page;
  const opens = (what, value, popup) => opensNew(`wr:${year}:${what}`, value, { title: `${value} · ${year}`, ...popup });
  const change = avgAtt - before?.avgAtt;
  const compared = change ? `${Math.abs(change)} ${change > 0 ? 'more' : 'fewer'} than` : 'the same as';
  const firstTimers = count(newcomers.size, 'first-timer');
  const facts = [
    opens('events', count(events.length, 'event'), { links: events }),
    opens('players', `${aboutCount(regulars.length)} players`, {
      items: regulars.map(({ id, tag, events }) => `${personLink(id, tag)} · ${count(events, 'event')}`),
    }),
    // everyone was new the first year
    ...(newcomers.size ? [opensPeople(`wr:${year}:new`, firstTimers, `${firstTimers} · ${year}`, [...newcomers])] : []),
    opens('sets', `${sets.count.toLocaleString('en-US')} ${meleeRecords ? '' : `${game} `}sets`, { links: sets.rows.map((row) => resultLink(row)) }),
  ];
  const line = (more) => `<p>${facts.join(' · ')} · ${avgAtt} ${AVERAGE} entrants${more ? `, ${compared} ${before.year}` : ''}</p>`;
  // the top of a page only brings up the year before when more people came this year
  return { numbers: line(before), topNumbers: line(change > 0) };
}

// each year with enough to say, newest first. the one-offs and NASB pages have too little for any
export function wrapUp(page, { period, rowsOf }) {
  const { slim, nights, tournaments, attendanceRows, startAtOf, mainStandings, playedRows, charRows, addPopup } = page;
  if (slim) return [];
  const [, ...later] = retentionLists(attendanceRows, startAtOf, period.of);
  const years = rowsOf(page);
  return years.map(({ key, year, avgAtt }) => {
    const n = Number(key);
    const during = (rows) => rows.filter(({ startAt }) => period.of(startAt) === n);
    const setRows = during(playedRows).filter(({ sets }) => sets.length);
    const pairs = rivalriesOf(page, setRows);
    const sets = { rows: setRows, count: pairs.reduce((sum, pair) => sum + pair.sets, 0) };
    const own = {
      sets, pairs, nights: during(nights), events: eventLinks(during(tournaments)), brackets: during(mainStandings), games: during(charRows).flatMap(({ games }) => games),
      regulars: attendanceRanking(attendanceRows.filter((each) => period.of(startAtOf(each)) === n)),
      newcomers: new Set(later.find((each) => each.period === n)?.new),
    };
    if (own.events.length < MIN_EVENTS || sets.count < MIN_SETS) return null;
    const tiles = awardsOf(page, own).map((award) => awardTile(award, year, addPopup)).join('');
    const { numbers, topNumbers } = yearInNumbers(page, { year, avgAtt, before: years.find((each) => Number(each.key) === n - 1) }, own);
    const withTiles = (line) => `${line}<div class="viewtiles">${tiles}</div>`;
    return { n, year, html: withTiles(numbers), topHtml: withTiles(topNumbers) };
  }).filter(Boolean).reverse();
}

// each year sits in a box of its own that says which year it is, so it can't pass for all-time stats
const yearBox = (n, html) => `<div class="wrapyear y${n % 8}">${html}</div>`;

export function thisYearCard(page, recap) {
  const wrapped = page.wrapped[recap.id]?.find(({ n }) => n === recap.current());
  if (!wrapped) return '';
  const { n, year, topHtml } = wrapped;
  const viewing = optionsOf(page).map(({ chosen }) => chosen).join(' · ');
  const title = [recap.title, ...narrowedTo(page)].join(' - ');
  // the main page has the year's own color, and each page after it the next one
  const color = n + Math.max(0, page.cfg.views?.indexOf(page.view) ?? 0);
  return inSeason(card(null, '', yearBox(color, `<h2>${esc(page.cfg.short)} <b>${year}</b> ${esc(title)}</h2>`
    + `<p class="wraponly">${esc(`Only ${year} · ${viewing}`)}</p>${topHtml}`)), recap);
}

// the section's own heading is right above it, so it has none
export const archiveCard = ({ id, title }) => ({ wrapped }) => wrapped[id]?.length > 0 && {
  id, label: title,
  html: card(id, '', wrapped[id].map(({ n, year, html }) => yearBox(n, `<h3><b>${year}</b> ${title}</h3>${html}`)).join('')),
};
