// who has won the most, with every account they've won on
import { count } from '../../../src/format.js';
import { winnerBars } from '../bars.mjs';
import { foldedBars } from '../charts.mjs';
import { card, charHead, dateHtml, esc, filterInput, scrollTable, startggLink } from '../page.mjs';
import { byStart, dstr } from '../../stats/dates.mjs';

// one account's part of a merged person's popup: its wins, or where it played if it has none
function accountItems({ id, tag }, { accounts, people, startOf, nightOf }) {
  const won = accounts.wins.get(id) ?? [];
  const nights = won.length ? won
    : [...accounts.nights.get(id)].map((tournamentId) => ({ tournamentId, startAt: startOf.get(tournamentId) }));
  const heading = `${people.accountLink(id, tag)} · ${count(won.length, 'tournament win')}${won.length ? '' : ' · appearances below'}`;
  return [heading, ...nights.toSorted(byStart).map(({ tournamentId, startAt }) => {
    const { slug, name } = nightOf({ tournamentId });
    return `<div style="margin-left:14px">${startggLink(slug, name)} <small>${dateHtml(startAt)}</small></div>`;
  })];
}

// the winner's name goes to start.gg: one link for one account, or a popup listing each account when early start.gg days
// split them across several. slugs come from player-slugs.json, filled by series/backfill/slugs.mjs, and ids with no
// account behind them stay plain
function winnerName({ id, tag }, page) {
  const { accounts, people, addPopup } = page;
  const others = people.accountsOf(id).filter((each) => accounts.nights.has(each));
  if (!others.length) return people.personLink(id, tag);
  const everyAccount = [{ id, tag }, ...others.map((each) => ({ id: each, tag: accounts.wins.get(each)?.[0].tag ?? tag }))]
    .filter((account) => accounts.nights.has(account.id));
  const wins = everyAccount.reduce((sum, account) => sum + (accounts.wins.get(account.id)?.length ?? 0), 0);
  addPopup(`pa:${id}`, {
    title: `${tag} · ${count(wins, 'tournament win')} across ${everyAccount.length} accounts`, player: people.playerOf(id, tag),
    items: everyAccount.flatMap((account) => accountItems(account, page)),
  });
  return `<button type="button" class="sourcecell clickable" data-k="pa:${id}">${esc(tag)}</button> <small>(${everyAccount.length} accounts)</small>`;
}

function winnersTable(page) {
  const { winners, opens } = page;
  const rows = winners.map((winner, i) => {
    const { id, wins, seconds, thirds, fourths, fifths, sevenths, top8, sig, game, mark } = winner;
    const places = Object.entries({ 1: wins, 2: seconds, 3: thirds, 4: fourths, 5: fifths, 7: sevenths });
    const used = sig && `${sig[0]} (${sig[1]})`;
    // the character lists behind these are the page's own game
    const character = sig ? `${mark ? esc(used) : opens(`c:${sig[0]}`, used)} ${charHead(game, sig[0])}` : '';
    return `<tr><td>${i + 1}</td><td>${winnerName(winner, page)}${mark}</td>`
      + places.map(([place, times]) => `<td>${opens(`p${place}:${id}${mark}`, times)}</td>`).join('')
      + `<td>${opens(`top8:${id}${mark}`, top8)}</td><td>${character}</td></tr>`;
  });
  const headers = '<th>#</th><th class="tx">Player</th><th>1st</th><th class="lo">2nd</th><th class="lo">3rd</th><th class="lo">4th</th>'
    + '<th class="lo">5th</th><th class="lo">7th</th><th>Top 8s</th><th class="wr">Most used character</th>';
  return scrollTable(headers, rows.join('\n'), { id: 'winners-tbl' });
}

function streakRows({ streaks, mainStandings, people, nightOf, runLink, opensNew }) {
  return streaks.map(({ pid, tag, n, from, to, game, mark }, i) => {
    const won = mainStandings.filter((row) => row.game === game && row.startAt >= from && row.startAt <= to
      && row.standings.some(({ placement, players }) => placement === 1 && String(players[0].id) === pid));
    const popup = { title: `${tag}${mark} · streak of ${n} (${dstr(from)} → ${dstr(to)})`, player: people.playerOf(pid, tag), links: won.map((row) => runLink(nightOf(row))) };
    // each date stays whole when the span wraps on a phone
    return `<tr><td>${people.personLink(pid, tag)}${mark}</td><td>${opensNew(`s:${i}`, n, popup)}</td>`
      + `<td><span class="nw">${dateHtml(from)}</span> → <span class="nw">${dateHtml(to)}</span></td></tr>`;
  });
}

export function winnersCard(page) {
  const { game, winners, shownDoubles } = page;
  return {
    id: 'winners', label: 'Winners',
    html: card('winners', `Most ${game} wins`,
      `${shownDoubles.length ? '<p><small>Singles only. Doubles has its own section.</small></p>' : ''}`
      + `<div class="scroll">${foldedBars(winnerBars(winners), { labelW: 170 })}</div>`
      + '<h3>Longest win streaks</h3>'
      + scrollTable('<th class="tx">Player</th><th>Wins in a row</th><th class="wr">Dates</th>', streakRows(page).join('\n'))
      + `<h3>Every placement</h3>${filterInput('winners-q', 'winners-tbl', 'Search players…')}${winnersTable(page)}`, '#4c78a8'),
  };
}
