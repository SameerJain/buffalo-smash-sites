// everything one page reads from its series' folder: the nights, brackets, entrant lists and sets its options count, with
// every player under the one id their accounts share
import path from 'node:path';
import { VIEWER } from '../configs.mjs';
import { MAIN_BRACKET_RE } from '../shared/brackets.mjs';
import { readFolders, readRegistry, readRows, ROOT } from '../shared/files.mjs';
import { attendanceNights } from '../stats/attendance.mjs';
import { byStart, dstr } from '../stats/dates.mjs';
import { doublesAttendance, loadSeriesDoubles } from '../stats/doubles.mjs';
import { entrantIds, isDoubles, listedPlayers } from '../stats/entrants.mjs';
import { peopleSums } from '../stats/totals.mjs';
import { loadPeople } from './people.mjs';

const MELEE_SINGLES_RE = /singles|stampede|^melee$/i;
export const REDEMPTION_RE = /redemption/i;
export const isMeleeSingles = (row) => row.game === 'Melee' && MELEE_SINGLES_RE.test(row.eventName);

// start.gg's flag is right, even for the 2020 UB Smash Offline nights: their own pages call them online tournaments
export const isOnline = (t) => Boolean(t.isOnline);

// a view is one of cfg.views, or the only one a series without views has. everyEvent brings in the nights from before a
// rebrand and has every card count off weeks, everyGame counts melee too in the totals and who came and, with both kinds of
// week, the melee-only and one-off nights. meleeRecords puts melee in the winners, records and charts as well, marked. it's off
// on the owner's word on 2026-12-29, since mixing the games was confusing. place keeps only its online or offline nights,
// and folder reads a separate
// set of nights instead of the series' own. dataFolder is where a view's data goes, and the one without one is the series'
// own page
const DEFAULTS = {
  root: ROOT, game: 'Ultimate', htmlFile: 'index.html', dataFolder: null, countOffweeks: true, offweeksOnly: false,
  everyEvent: false, everyGame: false, meleeRecords: false, place: 'both', folder: null, slim: false, nasbOnly: false,
};

function settingsOf(slug, given) {
  const options = { ...DEFAULTS, ...given };
  const registry = readRegistry(options.root);
  const [series, cfg] = [registry[slug], VIEWER[slug]];
  if (!series || !cfg) throw new Error(`unknown series ${slug}`);
  return {
    ...options, slug, registry, series, cfg,
    dir: path.join(options.root, series.researchDir),
    out: path.join(options.root, series.outDir),
    view: cfg.views?.find((each) => each.file === options.htmlFile),
    otherGame: options.game !== 'Ultimate',
    meleeRecords: options.everyGame && options.meleeRecords,
  };
}

// the nights that are neither an on week nor an off week
const ASIDE = ['melee', 'one-offs'];
const hasAsides = ({ everyGame, countOffweeks, offweeksOnly }) => everyGame && countOffweeks && !offweeksOnly;

// which saved folders a view reads. everything after here works them together, so no card ever splits them
function foldersOf(settings) {
  const { folder, everyEvent } = settings;
  if (folder) return [folder];
  if (!everyEvent) return [''];
  return ['', 'pre-rebrand', ...(hasAsides(settings) ? ASIDE : [])];
}

// reads one saved file from all of a view's folders, with only the nights its options count
function readerOf(settings) {
  const { dir, place, offweeksOnly } = settings;
  const folders = foldersOf(settings);
  const everything = (file) => readFolders(dir, [file], folders);
  if (place === 'both' && !offweeksOnly) return everything;
  const nights = [...(offweeksOnly ? [] : everything('tournaments-events.json')), ...everything('offweek-tournaments.json')];
  const inView = new Set(nights.filter((t) => place === 'both' || isOnline(t) === (place === 'online')).map((t) => t.id));
  return (file) => everything(file).filter((row) => inView.has(row.tournamentId ?? row.id));
}

// a melee bracket at a numbered night counts in the melee view, with its own entrants as that night's crowd
const meleeAtNights = (tournaments) => tournaments.flatMap((t) => {
  const events = (t.events ?? []).filter((event) => event.videogame?.id === 1 && event.numEntrants > 0);
  return events.length ? [{ ...t, numAttendees: Math.max(...events.map((event) => event.numEntrants)), events }] : [];
});

function loadNights(settings, read, readOwn) {
  const { game, folder, countOffweeks, otherGame, cfg } = settings;
  const own = game === 'Melee' && folder ? meleeAtNights(readOwn('tournaments-events.json')) : [];
  const mainNights = [...read('tournaments-events.json'), ...own];
  const everyOffweek = read('offweek-tournaments.json');
  const offweeks = countOffweeks ? everyOffweek : [];
  // a melee view
  // without its own folder keeps only the nights with a saved melee bracket
  const melee = otherGame && !folder ? new Set(readOwn('attendance-melee.json').map((row) => row.tournamentId)) : null;
  const tournaments = [...mainNights, ...offweeks].filter((t) => !melee || melee.has(t.id)).sort(byStart)
    // start.gg's api only gives some nights a zip; the room is on the night's own page
    .map((t) => ({ ...t, venueAddress: cfg.venues?.[t.id] ?? t.venueAddress }));
  return {
    tournaments,
    mainNights,
    offweekIds: new Set(offweeks.map((t) => t.id)),
    everyOffweekId: new Set(everyOffweek.map((t) => t.id)),
    // which folder each night that isn't an on or off week came from
    asideFrom: new Map(hasAsides(settings) ? ASIDE.flatMap((from) => readOwn(`${from}/tournaments-events.json`).map((t) => [t.id, from])) : []),
  };
}

function loadBrackets({ game, folder, otherGame, meleeRecords, countOffweeks }, read, readOwn, everyOffweekId) {
  // a view with off weeks counts them in every card, winners and characters included, each one's winner by its main bracket.
  // nothing on a page may stand still when its options change, so no card keeps to on weeks
  const offweekMains = countOffweeks ? read('offweek-standings.json') : [];
  const offweekMainIds = new Set(offweekMains.map((row) => row.eventId));
  const saved = [
    ...read('standings.json'),
    ...(otherGame && folder ? readOwn('standings.json').filter((row) => row.game === game) : []),
  ];
  const standings = [...saved.filter((row) => countOffweeks || !everyOffweekId.has(row.tournamentId)), ...offweekMains];
  const isMain = (row) => {
    // a separate set of nights calls its main bracket all sorts of things, so it's whatever isn't redemption
    if (folder) return !REDEMPTION_RE.test(row.eventName);
    if (otherGame) return isMeleeSingles(row);
    return MAIN_BRACKET_RE.test(row.eventName) || offweekMainIds.has(row.eventId) || (meleeRecords && isMeleeSingles(row));
  };
  const mainStandings = standings.filter((row) => isMain(row) && !isDoubles(row));
  return { offweekMains, offweekMainIds, standings, mainStandings };
}

// the entrant lists, by what they're for. mainLists say what people did in a main bracket: top-8 rates, favourites and the
// data checks. a melee or side bracket's list only says who was there
function loadEntrantLists({ game, folder, otherGame, everyGame, countOffweeks }, read, readOwn, tournaments) {
  if (otherGame) {
    // without its own folder the series' own melee list is already the whole of it
    const own = game === 'Melee' && folder ? readOwn('attendance-melee.json') : [];
    return { mainLists: [...read('attendance-melee.json'), ...own], meleeLists: [], sideLists: [], miscLists: [] };
  }
  // a misc bracket's results name its players with no entrant list behind them, and only its night says where it was
  const nightOfEvent = new Map(tournaments.flatMap((t) => (t.events ?? []).map((event) => [event.id, t.id])));
  const miscRows = everyGame ? readOwn('misc-standings.json').filter((row) => nightOfEvent.has(row.eventId)) : [];
  return {
    mainLists: [...read('attendance-ultimate.json'), ...(countOffweeks ? read('attendance-offweek.json') : [])],
    meleeLists: read('attendance-melee.json'),
    sideLists: read('attendance-side.json'),
    miscLists: miscRows.map((row) => ({ ...row, tournamentId: nightOfEvent.get(row.eventId), entrants: row.standings })),
  };
}

// each singles bracket's sets and the character games reported in it. charRows are the page's own game, since characters
// don't mix, and playedRows are the ones its records go by. setRows are every game's, for the page's totals
function loadSets({ game, folder, otherGame, meleeRecords, countOffweeks }, read, readOwn) {
  const saved = [
    ...read('chars-by-event.jsonl'),
    ...(countOffweeks ? read('offweek-chars-by-event.jsonl').filter((row) => row.sets.length) : []),
    ...(otherGame && folder ? readOwn('chars-by-event.jsonl') : []),
  ];
  const singles = saved.filter((row) => !isDoubles(row)).sort((a, b) => byStart(a, b) || a.eventId - b.eventId);
  const charRows = singles.filter((row) => row.game === game);
  return { charRows, playedRows: meleeRecords ? singles : charRows, setRows: otherGame ? charRows : saved };
}

// the tournaments each account was at, and the brackets it won, before accounts fold into people. a merged person's popup
// splits their record back up by account
function accountRecords(lists, standings, mainStandings) {
  const nights = new Map();
  const addNight = (id, tournamentId) => nights.set(id, (nights.get(id) ?? new Set()).add(tournamentId));
  for (const row of lists) for (const id of entrantIds(row).keys()) addNight(id, row.tournamentId);
  for (const { row, player } of listedPlayers(standings)) addNight(String(player.id), row.tournamentId);
  const wins = listedPlayers(mainStandings).filter(({ entry }) => entry.placement === 1)
    .map(({ row, player }) => ({ id: String(player.id), tag: player.tag, tournamentId: row.tournamentId, startAt: row.startAt }));
  return { nights, wins: Map.groupBy(wins, (win) => win.id) };
}

const sidesOf = (sets) => sets.flatMap((set) => [{ players: set.wPlayers }, { players: set.lPlayers }]);

// a bracket whose saved sets name everyone in it has its entrant list there
function listFromSets(row) {
  const players = new Map();
  for (const { player } of listedPlayers([row], () => sidesOf(row.sets))) players.set(player.id, player);
  if (!players.size || players.size < (row.numEntrants ?? 0)) return [];
  const entrants = [...players.values()].map((player) => ({ name: player.tag, players: [player] }));
  return [{ eventId: row.eventId, tournamentId: row.tournamentId, entrants }];
}

// how many entered each night's main bracket
function mainEntrants({ folder, otherGame }, { mainNights, offweekMains, mainStandings }) {
  const entrants = new Map();
  const add = (tournamentId, count) => entrants.has(tournamentId) || entrants.set(tournamentId, count);
  // a page for another game goes by that game's own brackets, never the ultimate one next door
  if (!otherGame) for (const t of mainNights) for (const event of t.events ?? []) {
    if (MAIN_BRACKET_RE.test(event.name)) add(t.id, event.numEntrants);
  }
  for (const row of [...offweekMains, ...(folder || otherGame ? mainStandings : [])]) add(row.tournamentId, row.numEntrants);
  return entrants;
}

// everyone on these lists, by night
export function peopleByNight(lists) {
  const nights = new Map();
  for (const row of lists) {
    const people = nights.get(row.tournamentId) ?? new Set();
    nights.set(row.tournamentId, people);
    for (const id of entrantIds(row).keys()) people.add(id);
  }
  return nights;
}

export function loadPage(slug, given) {
  const settings = settingsOf(slug, given);
  const { dir, game, otherGame } = settings;
  const read = readerOf(settings);
  const readOwn = (file) => readRows(path.join(dir, file));
  const people = loadPeople(settings.root);

  const nights = loadNights(settings, read, readOwn);
  const brackets = loadBrackets(settings, read, readOwn, nights.everyOffweekId);
  const lists = loadEntrantLists(settings, read, readOwn, nights.tournaments);
  const sets = loadSets(settings, read, readOwn);

  const startOf = new Map(nights.tournaments.map((t) => [t.id, t.startAt]));
  const dated = (rows, extra) => rows.map((row) => ({ ...row, ...extra, startAt: startOf.get(row.tournamentId) }));
  const isShown = (row) => startOf.has(row.tournamentId) && (!otherGame || row.game === game);
  const { mainLists, meleeLists, sideLists, miscLists } = lists;
  const everyList = [...mainLists, ...meleeLists, ...sideLists, ...miscLists];

  // both of these go by the ids as they were saved, so they have to come before anyone gets merged
  const accounts = accountRecords(everyList, brackets.standings, brackets.mainStandings);
  const playerSums = peopleSums([
    ...dated(mainLists, { game }), ...dated(meleeLists, { game: 'Melee' }), ...dated(sideLists, { game }),
    ...dated(miscLists, { game: 'NASB' }),
    ...loadSeriesDoubles(dir).filter((row) => row.entrants.length && isShown(row)),
  ], { ...people, dayOf: dstr });
  const everyRow = [...everyList, ...brackets.standings, ...sets.playedRows];
  const entriesOf = (row) => row.entrants ?? row.standings ?? sidesOf([...row.games, ...row.sets]);
  // every name someone went by here, for their aliases
  const namesOf = new Map();
  const mergePeople = (rows, entries) => {
    for (const { entry, player } of listedPlayers(rows, entries)) {
      const name = player.tag ?? entry.name;
      player.id = people.foldId(player.id);
      player.tag = people.nameOf(player.id, name);
      const id = String(player.id);
      namesOf.set(id, (namesOf.get(id) ?? new Set([player.tag])).add(name));
    }
  };
  mergePeople(everyRow, entriesOf);

  // a melee page counts melee people only: each night's crowd is its melee brackets' entrants, not the whole tournament, so
  // ult players next door never inflate it. nights with no saved list keep start.gg's number
  const ownCrowds = otherGame ? peopleByNight(mainLists) : new Map();
  const tournaments = nights.tournaments
    .map((t) => ({ ...t, numAttendees: ownCrowds.get(t.id)?.size ?? t.numAttendees }));
  const doubles = loadSeriesDoubles(dir, { folded: people.folded }).filter(isShown);
  mergePeople(doubles);

  // an off week's list is one for the whole night, so it says nothing about any one bracket
  const bracketLists = [...mainLists, ...(settings.meleeRecords ? meleeLists : [])].filter((row) => row.eventId != null && !isDoubles(row));
  const listed = new Set(bracketLists.map((row) => row.eventId));
  bracketLists.push(...sets.playedRows.filter((row) => !listed.has(row.eventId)).flatMap(listFromSets));
  // a date someone only got DQed on isn't one of their events here either, or a top-8 rate could count more than Most events
  const cameOn = (player, startAt) => !people.dqNights.get(String(player.id))?.has(dstr(startAt));
  const playedLists = bracketLists.map((row) => ({
    ...row,
    entrants: row.entrants.filter(({ players }) => players.some((player) => cameOn(player, startOf.get(row.tournamentId)))),
  }));

  // a melee-only night adds to the totals, and its handful of people would drag down every average and chart
  const chartedTournaments = settings.meleeRecords ? tournaments : tournaments.filter((t) => nights.asideFrom.get(t.id) !== 'melee');

  return {
    ...settings, ...nights, ...brackets, ...lists, ...sets, people, namesOf, accounts, playerSums, startOf,
    tournaments, chartedTournaments, bracketLists, playedLists, doubles,
    // attendance keeps both games, since someone there for melee doubles was still there. what a page shows is its own game
    shownDoubles: doubles.filter((row) => row.game === game),
    // who came each night, melee included, for attendance, return visits, newcomers and retention. a person counts once a
    // night, however many brackets or tournaments they entered that evening
    attendanceRows: doublesAttendance(doubles, dated(everyList), { folded: people.folded, leaveOut: people.dqNights }),
    crowds: attendanceNights(chartedTournaments, [...everyList, ...doubles], dstr),
    entrantsOf: mainEntrants(settings, { ...nights, ...brackets }),
  };
}
