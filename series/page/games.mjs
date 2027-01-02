// records on a page that shows melee's too (meleeRecords in load.mjs). a person's events add up across games, but a win or a
// set only says something about the game it was in, so each game keeps its own, and the ones outside the page's main game are
// marked
import { headToHead, mostPlayed } from '../stats/head-to-head.mjs';
import { streaksFromStandings, winnersFromStandings } from '../stats/winners.mjs';

export const markOf = (page, game) => (page.meleeRecords && game !== page.game ? ` (${game})` : '');

// work counts one game's rows at a time
export function byGame(page, rows, work) {
  const games = page.meleeRecords ? Map.groupBy(rows, (row) => row.game) : new Map([[page.game, rows]]);
  return [...games].flatMap(([game, own]) => work(own, game).map((record) => ({ ...record, game, mark: markOf(page, game) })));
}

export const winnersOf = (page, standings) => byGame(page, standings, winnersFromStandings)
  .sort((a, b) => b.wins - a.wins || b.top8 - a.top8);
export const streaksOf = (page, standings) => streaksFromStandings(standings).map((run) => ({ ...run, mark: markOf(page, run.game) }));
export const rivalriesOf = (page, rows) => byGame(page, rows, (own) =>
  headToHead(own.flatMap((row) => row.sets.map((set) => ({ ...set, startAt: row.startAt }))))).sort(mostPlayed);
