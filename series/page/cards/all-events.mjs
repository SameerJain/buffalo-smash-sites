// every tournament on the page, with what each one ran and who won
import { count } from '../../../src/format.js';
import { MAIN_BRACKET_RE } from '../../shared/brackets.mjs';
import { isOnline, peopleByNight, REDEMPTION_RE } from '../load.mjs';
import { card, dateHtml, esc, filterInput, pill, scrollTable, startggLink } from '../page.mjs';

const WINNERS = {
  ultimate: { headClass: 'tx' },
  redemption: { headClass: 'lo', label: 'Redemption', nameRe: REDEMPTION_RE },
  melee: { headClass: 'lo', label: 'Melee', nameRe: /melee/i },
};

// ultimate and melee have marks of their own
const MARKED = [1386, 1];
// a bracket only one person signed up for never ran
const otherGames = ({ events = [] }) => [...new Map(events
  .filter(({ videogame, numEntrants }) => videogame && !MARKED.includes(videogame.id) && numEntrants > 1)
  .map(({ videogame: { id, displayName } }) => [id, displayName.replace('Super Smash Bros. for Wii U', 'Smash 4')]))];

// the banners after a tournament's name, for what sets it apart: an off week, the games it ran and being online
function marksOf({ view, place, everyEvent, folder, asideFrom, offweekIds, doubles, standings }) {
  const nightsOf = (rows) => new Set(rows.map((row) => row.tournamentId));
  const [ultimateDoubles, meleeDoubles] = ['Ultimate', 'Melee'].map((game) => nightsOf(doubles.filter((row) => row.game === game)));
  const melee = nightsOf(standings.filter((row) => row.game === 'Melee'));
  const isMain = ({ eventName }) => MAIN_BRACKET_RE.test(eventName) || (folder && !REDEMPTION_RE.test(eventName));
  const ultimate = nightsOf(standings.filter((row) => row.game === 'Ultimate' && isMain(row)));
  // on and off weeks only mean something where a page has them: Misc, Melee and MNSB don't
  const hasWeeks = view?.nights !== undefined || place === 'online';
  const weekOf = (id) => {
    // a melee-only night's own banner already says what it is
    if (asideFrom.has(id)) return asideFrom.get(id) === 'one-offs' && pill('s', 'one-off');
    return offweekIds.has(id) && pill('s', 'off week');
  };
  return (t) => [
    hasWeeks && weekOf(t.id),
    ultimateDoubles.has(t.id) && pill('d', 'Ultimate Doubles'),
    meleeDoubles.has(t.id) && pill('md', 'Melee Doubles'),
    melee.has(t.id) && pill('m', 'Melee'),
    ultimate.has(t.id) && pill('u', 'Ultimate'),
    ...otherGames(t).map(([id, name]) => pill(`g${id}`, name)),
    everyEvent && place === 'both' && isOnline(t) && pill('r', 'online'),
  ].filter(Boolean);
}

export function allEventsCard(page) {
  const { cfg, view, game, otherGame, meleeRecords, tournaments, shown, meleeLists, standings, redemptionBrackets } = page;
  const { entrantsOf, winnerOfNight, bracketWinner, opensAttendees } = page;
  // on a phone the table keeps the main winner only: melee and redemption have their own views and card
  const ran = { ultimate: true, redemption: redemptionBrackets.length, melee: standings.some((row) => row.game === 'Melee') };
  const columns = (otherGame ? ['ultimate'] : [...cfg.allWinners, ...(meleeRecords ? ['melee'] : [])]).filter((column) => ran[column]);
  // melee entrants per tournament, when more than one entered. a series with a melee page of its own keeps them there
  const hasMelee = !otherGame && (meleeRecords || !cfg.meleePage);
  const meleePeople = peopleByNight(meleeLists);
  const marksFor = marksOf(page);
  const tagged = new Map();

  const winnerCell = (t, column) => {
    const night = winnerOfNight.get(t.id);
    const tag = column === 'ultimate' ? !night?.mark && night?.tag : bracketWinner(t.id, WINNERS[column].nameRe).tag;
    const bracket = column === 'ultimate' && night?.bracket ? ` <small>${esc(night.bracket)}</small>` : '';
    return `<td>${tag ? startggLink(t.slug, tag) : ''}${bracket}</td>`;
  };
  const rows = tournaments.map((t) => {
    const melee = meleePeople.get(t.id)?.size ?? 0;
    const marks = marksFor(t);
    for (const mark of marks) {
      const tag = mark.replace(/<[^>]+>/g, '');
      tagged.set(tag, (tagged.get(tag) ?? 0) + 1);
    }
    return `<tr><td>${dateHtml(t.startAt)}</td><td>${startggLink(t.slug, t.name)}${marks.map((mark) => ` ${mark}`).join('')}</td>`
      + `<td>${opensAttendees(t, t.numAttendees)}</td><td>${entrantsOf.get(t.id) ?? ''}</td>`
      + `${hasMelee ? `<td>${melee > 1 ? melee : ''}</td>` : ''}${columns.map((column) => winnerCell(t, column)).join('')}</tr>`;
  });
  const winnerHeads = columns.map((column) => {
    const { headClass, label = game } = WINNERS[column];
    return `<th class="${headClass}">${label} winner</th>`;
  });
  const headers = `<th>Date</th><th class="tx">Tournament</th><th>Att.</th><th class="lo">${game} entrants</th>`
    + `${hasMelee ? '<th class="lo">Melee entrants</th>' : ''}${winnerHeads.join('')}`;
  const shared = shown.nights < tournaments.length ? ' Two tournaments on one date are one event, and each has its own row.' : '';
  return {
    id: 'all', label: `All ${shown.nights}`,
    html: card('all', `All ${count(shown.nights, 'event')}`,
      `<p><small>${esc(view?.listNote ?? cfg.allNote)}${shared}</small></p>${filterInput('all-q', 'all-tbl', 'Search tournaments…', [...tagged].sort((a, b) => b[1] - a[1]))}`
      + scrollTable(headers, rows.join('\n'), { full: true, class: 'wrap2', id: 'all-tbl' })),
  };
}
