// each numbered series the students have run, with the numbers going back to the start every time a new one begins
import path from 'node:path';
import { count } from '../../../src/format.js';
import { readRows } from '../../shared/files.mjs';
import { dstr } from '../../stats/dates.mjs';
import { listedPlayers } from '../../stats/entrants.mjs';
import { barList, wideAndNarrow } from '../charts.mjs';
import { isMeleeRun, numberChart, numberedNights, runColor } from '../history.mjs';
import { nightLink } from '../links.mjs';
import { card, dateHtml, esc, scrollTable } from '../page.mjs';
import { ALL_OF_IT } from '../../stats/totals.mjs';
import { organizersOf } from './about.mjs';
import { runsPlayer } from '../playback.mjs';
import { cumulativeSnapshots } from '../../stats/timeline.mjs';

const LUCI_CLIP = 'https://www.twitch.tv/716esports/clip/FrozenPopularPelicanBigBrother-051n3cAnUZ2GC_hs';

const numbersOf = ({ lowest, highest }) => (lowest === highest ? `#${lowest}` : `#${lowest} to #${highest}`);

function runsTable({ runs, dir, opensNew }) {
  const rows = runs.map((run, i) => {
    const { name, season, nights, avgAttendance, peak, from } = run;
    const popup = { title: `${name}, ${season} · ${count(nights.length, 'event')}`, links: nights.map(nightLink) };
    const swatch = `<span class="swatch ${isMeleeRun(name) ? 'square' : 'round'}" style="background:${runColor(i, name)}"></span>`;
    return `<tr><td>${swatch} ${esc(name)}</td><td>${esc(season)}</td><td>${opensNew(`run:${i}`, nights.length, popup)}</td>`
      + `<td>${numbersOf(run)}</td><td>${Math.round(avgAttendance)}</td><td>${peak}</td><td>${dateHtml(from)}</td>`
      + `<td>${organizersOf(nights.map((night) => night.id), dir).slice(0, 3).join(', ')}</td></tr>`;
  });
  return scrollTable('<th class="tx">Series</th><th class="wr">Season</th><th class="lo">Events</th><th>Numbers</th><th>Avg att.</th>'
    + '<th class="lo">Peak</th><th class="lo">First event</th><th class="lo">Run on start.gg by</th>', rows.join('\n'));
}

// what the page had added up to by each night on the chart. the last step has all of the page's count, so the totals finish
// on the numbers at the top, even with a night off the chart after it. melee's own nights on a narrower view's chart reach
// its winners and none of its counts
function runningTotals({ counted, mainStandings, standings, meleeSeriesNights, dir, people }, nights, games) {
  const boardOnly = meleeSeriesNights.length ? readRows(path.join(dir, 'melee/standings.json')) : [];
  for (const { player } of listedPlayers(boardOnly)) player.id = people.foldId(player.id);
  return cumulativeSnapshots({
    ...counted, moments: [...nights.slice(0, -1).map((night) => night.startAt), ALL_OF_IT],
    standings: [...mainStandings, ...standings.filter((row) => row.game === 'Melee' && games.includes('Melee'))], boardOnly,
  });
}

export function runsCard(page) {
  const { view, runs, addPopup } = page;
  if (runs.length < (view?.totals ? 1 : 2)) return null;
  const nights = numberedNights(runs);
  // a page that only counts ultimate leaves melee's winners to the melee page, when there is one
  const games = page.otherGame ? [page.game] : ['Ultimate', ...(page.everyGame || !page.cfg.meleePage ? ['Melee'] : [])];
  const totals = runningTotals(page, nights, games);
  const players = runs.length === 1 ? totals.map((by) => by.uniqueEntrants) : null;
  // bigger dots on the phone one, since they get tapped
  const svgs = wideAndNarrow(numberChart(runs, { players }), numberChart(runs, { width: 380, height: 300, dot: 5, players }));
  // a joke for luci, who asked why one series had a graph. it shows from halfway through
  const ending = players && page.cfg.suppressLuci ? `<p id="runs-end" hidden><a href="${LUCI_CLIP}">Are you happy now Luci? Click here for more</a></p>` : '';
  for (const night of nights) addPopup(`n:${night.id}`, {
    title: `${night.series} #${night.number}`, links: [{ ...nightLink(night), d: dstr(night.startAt) }],
  });
  // a new series is the first night of a run. series can overlap, so a lower number than the night before isn't one
  const steps = nights.map((night, i) => [
    night.series, night.number, dstr(night.startAt), night.attendees, i > 0 && night.id === runs[night.s].nights[0].id, night.color,
  ]);
  const averages = runs.map(({ name, season, avgAttendance }, i) => (
    { label: `${name}, ${season}`, value: Math.round(avgAttendance), color: runColor(i, name) }));
  const title = runs.length > 1 ? `${runs.length} numbered runs as students came and went` : numbersOf(runs[0]);
  const chart = `<div class="scroll">${barList(averages, { labelW: 260 })}</div>`;
  return {
    id: 'runs', label: 'The series',
    html: card('runs', `The series: ${title}`,
      `${runsPlayer(steps, totals, games)}<div class="scroll" id="runs-chart">${svgs}${ending}</div>`
      + runsTable(page)
      + (runs.length > 1 ? `<h3>Average attendance by series</h3>${chart}` : ''), '#f58518'),
  };
}
