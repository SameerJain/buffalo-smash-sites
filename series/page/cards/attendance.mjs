// how many came: over time, by month, the biggest crowds and the last few events
import { count, topOf, topWithTies } from '../../../src/format.js';
import { monthOf } from '../../stats/dates.mjs';
import { attendanceChart } from '../attendance-chart.mjs';
import { eventBars, seasonBars } from '../bars.mjs';
import { barList, miniAttendance, wideAndNarrow } from '../charts.mjs';
import { eventLinks, nightLink, underHeader } from '../links.mjs';
import { card, dateHtml, fold, pill, scrollTable, startggLink, trunc } from '../page.mjs';
import { attendancePlayer } from '../playback.mjs';

const BLUE = '#1e40af';

// every tournament in a year, with a mini attendance chart on top of the list, and who won how many of them
function addYearPopups({ years, yearWord, cfg, people, addPopup }, prefix) {
  for (const { key, year, editions, played, champions, best } of years) {
    addPopup(prefix + key, {
      title: `${year}${cfg.academic ? ` ${yearWord}` : ''} · ${count(editions, 'event')}`,
      html: miniAttendance(played), links: eventLinks(played),
    });
    if (!best.length) continue;
    const wonBy = (header) => ({ tag, won }) => won.map(nightLink).map(underHeader(header(tag, won)));
    addPopup(`champs:${prefix}${key}`, {
      title: `${year} · ${count(champions.length, 'different champion')}`,
      links: champions.flatMap(wonBy((tag, won) => `${tag} · ${count(won.length, 'win')}`)),
    });
    const most = count(best[0].won.length, 'tournament win');
    addPopup(`top:${prefix}${key}`, best.length === 1
      ? { title: `${best[0].tag} · ${most} in ${year}`, player: people.playerOf(best[0].id, best[0].tag), links: best[0].won.map(nightLink) }
      : { title: `${count(best.length, 'player')} tied · ${most} each in ${year}`, links: best.flatMap(wonBy((tag) => tag)) });
  }
}

// the bars over it already have each year's events and average
function championsTable({ years, yearWord, opens }, prefix) {
  const rows = years.map(({ key, year, distinctChamps, topChamp }) =>
    `<tr><td>${year}</td><td>${opens(`champs:${prefix}${key}`, distinctChamps)}</td><td>${opens(`top:${prefix}${key}`, topChamp)}</td></tr>`);
  const heading = yearWord[0].toUpperCase() + yearWord.slice(1);
  return scrollTable(`<th>${heading}</th><th>Different champions</th>`
    + '<th class="wr">Most wins</th>', rows.join('\n'));
}

const LAYERS = { 's-raw': 'attendance', 's-avg': 'average', 's-whole': 'whole trend', 's-year': 'yearly trends' };

export function attendanceCard(page) {
  const { cfg, nights, years, yearWord, period } = page;
  const prefix = cfg.academic ? 'ya:' : 'y:';
  const labelW = cfg.academic ? 70 : 50;
  addYearPopups(page, prefix);
  const toggles = Object.entries(LAYERS)
    .map(([layer, label]) => `<label><input type="checkbox" data-t="${layer}" checked> ${label}</label>`);
  const average = Math.round(nights.reduce((sum, night) => sum + night.attendees, 0) / nights.length);
  const averages = years.map(({ key, year, avgAtt }) => ({ label: year, value: avgAtt, color: BLUE, key: prefix + key }));
  const charts = wideAndNarrow(attendanceChart(nights, { period }), attendanceChart(nights, { period, compact: true }));
  return {
    id: 'att', label: 'Attendance',
    html: card('att', `Attendance over time (${count(nights.length, 'event')}, avg ${average})`,
      `<div class="toggles">Show: ${toggles.join(' ')}</div>`
      + attendancePlayer(nights.map(({ startAt, date, attendees, name }) => [startAt, date, attendees, name]))
      + `<div class="scroll attchart" id="attchart${cfg.academic ? '-acad' : ''}">${charts}</div>`
      + `<h3>Events per ${yearWord}</h3>`
      + `<div class="scroll">${barList(eventBars(years, prefix), { labelW })}</div>`
      + `<h3>Average attendance per ${yearWord}</h3>`
      + `<div class="scroll">${barList(averages, { labelW })}</div>`
      + `<h3>Champions by ${yearWord}</h3>${championsTable(page, prefix)}`),
  };
}

const inWords = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

export function seasonCard(page) {
  const { season, chartedTournaments: every, opensNew } = page;
  const played = season.filter((month) => month.tournaments);
  // only months exactly level are tied, so this goes by the real average and not the rounded one on the page
  const biggest = topOf(played, (month) => month.totalAttendees / month.tournaments);
  const quietest = topOf(played, (month) => -month.totalAttendees / month.tournaments);
  const dark = season.filter((month) => !month.tournaments).map((month) => month.name);
  const months = (list) => (list.length > 1 ? 'months' : 'month');
  const names = (list) => `<b>${inWords(list.map((month) => month.name))}</b>, ${list[0].avgAttendees.toFixed(1)}`;
  const events = (list) => inWords(list.map((month) => month.tournaments));

  const rows = season.map(({ month, name, tournaments, totalAttendees, avgAttendees }) => {
    if (!tournaments) return `<tr><td>${name}</td><td>0</td><td>—</td><td>—</td></tr>`;
    // a month's popup lists every tournament that ran in it, across all years
    const links = eventLinks(every.filter((t) => monthOf(t.startAt) === month));
    const title = `${name} · ${count(tournaments, 'event')}, avg ${avgAttendees.toFixed(1)}`;
    return `<tr><td>${name}</td><td>${opensNew(`m:${month}`, tournaments, { title, links })}</td><td>${avgAttendees.toFixed(1)}</td>`
      + `<td>${totalAttendees}</td></tr>`;
  });
  return {
    id: 'season', label: 'Seasonality',
    html: card('season', 'Average attendance by month',
      `<p>Biggest ${months(biggest)}: ${names(biggest)} average over ${events(biggest)} `
      + `${biggest.length === 1 && biggest[0].tournaments === 1 ? 'event' : 'events'}. `
      + `Quietest ${months(quietest)} with an event: ${names(quietest)} over ${events(quietest)}.`
      + `${dark.length ? ` No events at all in ${dark.join(', ')}.` : ''}</p>`
      + `<div class="scroll">${barList(seasonBars(page), { labelW: 40 })}</div>`
      + fold('Show every month', scrollTable('<th>Month</th><th>Events</th><th>Avg att.</th><th class="lo">Total att.</th>', rows.join('\n')))),
  };
}

export function crowdsCard({ nights, biggestInPerson, opensAttendees }) {
  // a record set online isn't a full room, so a view with both kinds marks the online ones
  const bothPlaces = nights.some((night) => night.online) && nights.some((night) => !night.online);
  const mark = (night) => (bothPlaces && night.online ? ` ${pill('r', 'online')}` : '');
  const top = topWithTies(nights.toSorted((a, b) => b.attendees - a.attendees), 10, (night) => night.attendees);
  const rows = top.map((night, i) => `<tr><td>${i + 1}</td><td>${night.date}</td>`
    + `<td>${startggLink(night.slug, trunc(night.name, 55))}${mark(night)}</td><td>${opensAttendees(night, night.attendees)}</td></tr>`);
  // the table already has it, unless ten online events were bigger
  const missing = biggestInPerson.filter((night) => !top.includes(night));
  const inPerson = missing.map((night) => `${startggLink(night.slug, night.name)} · ${night.date}`);
  return {
    id: 'crowds', label: 'Crowds',
    html: card('crowds', `Top 10 crowds${top.length > 10 ? ', with ties' : ''}`,
      (inPerson.length ? `<p>Largest in person: <b>${biggestInPerson[0].attendees}</b>, ${inPerson.join(' and ')}</p>` : '')
      + scrollTable('<th>#</th><th>Date</th><th class="tx">Tournament</th><th>Att.</th>', rows.join('\n'))),
  };
}

export function recentCard({ game, chartedTournaments, winnerOfNight, entrantsOf, offweekIds, people, opensAttendees }) {
  const rows = chartedTournaments.slice(-10).reverse().map((t) => {
    const winner = winnerOfNight.get(t.id);
    const nobody = offweekIds.has(t.id) ? '<i>off week</i>' : '<i>unknown</i>';
    return `<tr><td>${dateHtml(t.startAt)}</td><td>${startggLink(t.slug, trunc(t.name, 45))}</td>`
      + `<td>${opensAttendees(t, t.numAttendees)}</td><td>${entrantsOf.get(t.id) ?? ''}</td>`
      + `<td>${winner ? people.personLink(winner.id, winner.tag) + winner.mark : nobody}</td></tr>`;
  });
  const headers = '<th>Date</th><th class="tx">Tournament</th><th>Att.</th>'
    + `<th class="lo">${game} entrants</th><th class="tx">Winner</th>`;
  const table = scrollTable(headers, rows.join('\n'), { class: 'wrap2' });
  return { id: 'recent', label: 'Recent', html: card('recent', 'Last 10 events', table) };
}
