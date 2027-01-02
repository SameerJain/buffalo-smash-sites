// how players do against the field and each other: consistency, upsets, new champions and rivalries
import { count } from '../../../src/format.js';
import { entrantIds, hasScore, inTop8, isDoubles, standingId, winnerOf } from '../../stats/entrants.mjs';
import { firstTournamentWins, hasTop8 } from '../../stats/winners.mjs';
import { byGame, markOf } from '../games.mjs';
import { card, dateHtml, esc, filterInput, scrollTable } from '../page.mjs';
import { upsetTable } from './upsets.mjs';

// a game with few events can have nobody at the usual minimum, and a table of nobody says nothing
const MIN_EVENTS = 10;
const FEW_EVENTS = 3;

export function consistencyCard(page) {
  const { meleeRecords, top8Players, mainStandings, playedLists, people, tagOf, personLink, resultLink, opensNew } = page;
  const steadyAt = (least) => top8Players.filter((player) => player.entered >= least && player.top8);
  const least = steadyAt(MIN_EVENTS).length ? MIN_EVENTS : FEW_EVENTS;
  const steady = steadyAt(least);
  if (!steady.length) return null;
  const label = 'Singles events entered';
  const lists = new Map(playedLists.map((row) => [row.eventId, entrantIds(row)]));
  const brackets = mainStandings.filter(hasTop8);
  const eventIds = brackets.map((row) => row.eventId).join(',');
  const rows = steady.map(({ id, tag, entered, top8, top8Rate, game: played, mark }, i) => {
    const at = brackets.filter((row) => (!meleeRecords || row.game === played) && lists.get(row.eventId)?.has(id));
    const player = people.playerOf(id, tag);
    const title = `${tagOf(id)}${mark} · ${label}`;
    const finishes = at.flatMap((row) => row.standings.filter((standing) => inTop8(standing) && standingId(standing) === id)
      .map(({ placement }) => resultLink(row, placement)));
    return `<tr><td>${i + 1}</td><td>${personLink(id, tag)}${mark}</td>`
      + `<td>${opensNew(`${label}:${id}${mark}:${eventIds}`, entered, { title, player, links: at.map((row) => resultLink(row)) })}</td>`
      + `<td>${opensNew(`steady8:${id}${mark}`, top8, { title: `${tagOf(id)}${mark} · ${count(top8, 'top 8')} in singles`, player, links: finishes })}</td><td data-v="${top8Rate.toFixed(4)}">${Math.round(top8Rate * 100)}%</td></tr>`;
  });
  const headers = '<th>#</th><th class="tx">Player</th><th>Events</th><th>Top 8s</th><th>Top-8 rate</th>';
  return {
    id: 'form', label: 'Consistency',
    html: card('form', 'Most consistent',
      `<p><small>How often someone finishes in the top 8, with ${least} or more events entered.</small></p>`
      + `${filterInput('form-q', 'form-tbl', 'Search players…')}`
      + scrollTable(headers, rows.join('\n'), { id: 'form-tbl' })),
  };
}

export function upsetsCard(page) {
  const { game, meleeRecords, mainStandings, favouriteResults, globalUpsets, personLink, setUrl, resultLink } = page;
  if (!favouriteResults.length) return null;
  const wonBy = (id, startAt, won) => mainStandings.find((row) => (!meleeRecords || row.game === won) && row.startAt === startAt && winnerOf(row) && standingId(winnerOf(row)) === id);
  const rows = byGame(page, mainStandings, firstTournamentWins).sort((a, b) => b.startAt - a.startAt).map(({ id, tag, startAt, game: won, mark }) =>
    `<tr><td><a href="${esc(resultLink(wonBy(id, startAt, won)).u)}">${dateHtml(startAt)}</a></td><td>${personLink(id, tag)}${mark}</td></tr>`);
  return {
    id: 'upsets', label: 'Upsets',
    html: card('upsets', 'Upsets and new champions',
      `<h3>Notable upsets</h3>${upsetTable(globalUpsets, { game: meleeRecords ? null : game, markOf: (each) => markOf(page, each), setUrl, nameOf: personLink })}`
      + `<h3>First tournament wins</h3>${scrollTable('<th>Date</th><th class="tx">Champion</th>', rows.join('\n'))}`),
  };
}

const pairKey = (...ids) => ids.map(String).sort().join('|');

// the sets behind each pair's record, newest first, each linked to its bracket on start.gg
function setsByPair(page) {
  const { playedRows, tagOf, eventSlug, resultLink } = page;
  const sets = playedRows.flatMap((row) => row.sets
    .filter((set) => !isDoubles(set) && !set.dq)
    .map((set) => {
      const [winner, loser] = [set.wPlayers[0], set.lPlayers[0]];
      const { d, u } = resultLink(row);
      return {
        pair: pairKey(winner.id, loser.id) + markOf(page, row.game), at: row.startAt, id: eventSlug(row.eventId) ? set.id : null,
        link: { n: esc(row.tournamentName ?? row.eventName), d, u },
        text: esc(`${tagOf(winner.id, winner.tag)} won${hasScore(set) ? ` ${set.wScore}–${set.lScore}` : ''}`),
      };
    }));
  return Map.groupBy(sets.toSorted((a, b) => b.at - a.at), (set) => set.pair);
}

// the ten pairs who've played the most completed 1v1 singles sets
export function rivalriesCard(page) {
  const { rivalries, tagOf, opensNew } = page;
  if (!rivalries.length) return null;
  const pairs = rivalries.filter((pair) => pair.sets >= 2).slice(0, 10);
  const setsOf = setsByPair(page);
  const rows = pairs.map(({ a, b, sets, aSets, bSets, aGames, bGames, scoredSets, last, mark }, i) => {
    const names = `${tagOf(a.id, a.tag)} vs ${tagOf(b.id, b.tag)}${mark}`;
    const popup = { title: `${names} · ${count(sets, 'set')}`, sets: setsOf.get(pairKey(a.id, b.id) + mark) };
    // there are only games for sets the TO gave a score, so a pair with none shows a dash
    const games = scoredSets ? `<td data-v="${aGames - bGames}">${aGames}–${bGames}</td>` : '<td data-v="0">–</td>';
    return `<tr><td>${i + 1}</td><td>${esc(names)}</td><td>${opensNew(`h2h:rivals-tbl:${a.id}|${b.id}${mark}`, sets, popup)}</td>`
      + `<td data-v="${aSets - bSets}">${aSets}–${bSets}</td>${games}<td>${dateHtml(last)}</td></tr>`;
  });
  const headers = '<th>#</th><th class="tx">Players</th><th>Sets</th><th>Sets won</th><th>Games won</th><th class="lo">Last met</th>';
  return {
    id: 'rivals', label: 'Most played H2Hs',
    html: card('rivals', `Top ${pairs.length} most played head-to-heads`,
      scrollTable(headers, rows.join('\n'), { full: true, id: 'rivals-tbl' })),
  };
}
