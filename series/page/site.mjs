// builds one page of a series' site from what was saved from start.gg, with its folders from series.json and its settings
// from configs.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DAY } from '../../src/time.js';
import { MAIN_BRACKET_RE } from '../shared/brackets.mjs';
import { writeAtomic } from '../shared/files.mjs';
import { validateSeries } from '../stats/checks.mjs';
import { winnerOf } from '../stats/entrants.mjs';
import { wrapUp } from './cards/wrapped.mjs';
import { writeDataFiles } from './data-files.mjs';
import { copyIcons, writeImages } from './images.mjs';
import { linksFor } from './links.mjs';
import { loadPage } from './load.mjs';
import { workOut } from './numbers.mjs';
import { popupsFor } from './popups.mjs';
import { popupLists } from './scripts.mjs';
import { IMAGES_POLICY, SERIES_HEADER_POLICY, withPolicy, writeDeployFiles } from './security.mjs';
import { pageHtml } from './shell.mjs';

// what a browser can hold on to without asking, in seconds: a year for the font and a week for the character icons
const KEEP = { '/fonts/(.*)': 365 * DAY, '/images/chars/(.*)': 7 * DAY };

function writeReadme(page) {
  const { cfg, out, crowds, mainNights, offweekIds, tournaments, biggest, mainStandings, meleeBrackets, coverage } = page;
  writeAtomic(path.join(out, 'README.md'), cfg.readme({
    events: crowds.length, numbered: mainNights.length, offweeks: offweekIds.size,
    // the newest night's number, which a new night moves, so nobody has to keep it up by hand
    highest: (numberRe) => Math.max(0, ...tournaments.map((t) => Number(t.name.match(numberRe)?.[1] ?? 0))),
    top: {
      attendees: biggest[0].attendees,
      name: biggest.map((night) => night.name).join(' and '), date: biggest.map((night) => night.date).join(' and '),
    },
    ultEvents: mainStandings.length, meleeEvents: meleeBrackets.length, redemptionEvents: page.redemptionBrackets.filter(winnerOf).length,
    totalSets: coverage.sets, totalGames: coverage.sampleGames, charCount: page.characters.length, enteredCount: page.entered.length,
  }));
}

// says what looks wrong in the saved data, and what got built
export function report({ out, standings, bracketLists, tournaments, entrantsOf, sums, shown, mainStandings, coverage, winners, characters }) {
  const checks = validateSeries({ standings, attendanceRows: bracketLists, tournaments, entrantsOf, mainEventRe: MAIN_BRACKET_RE });
  if (sums.total !== shown.uniqueEntrants) {
    checks.push(`the player sums add to ${sums.total} but the page shows ${shown.uniqueEntrants}`);
  }
  console.log(checks.length ? `DATA CHECKS (${checks.length}):` : 'data checks clean');
  for (const check of checks.slice(0, 30)) console.log(' -', check);
  console.log('viewer built:', out);
  console.log('tournaments', tournaments.length, '| main events', mainStandings.length, '| sets', coverage.sets,
    '| games w/ chars', coverage.sampleGames, '| chars', characters.length);
  console.log('top winner:', winners[0]?.tag, winners[0]?.wins, '| top char:', characters[0]?.name, characters[0]?.games);
}

// options are the ones in load.mjs
export function buildSite(slug, options) {
  const page = workOut(loadPage(slug, options));
  Object.assign(page, linksFor(page));
  Object.assign(page, popupsFor(page));
  page.wrapped = wrapUp(page);

  copyIcons(page);
  if (!page.dataFolder) {
    writeImages(page);
    writeReadme(page);
  }
  writeDataFiles(page);
  const ub = page.cfg.look === 'ub';
  if (ub) {
    page.listsFile = `lists/${page.htmlFile.replace('.html', '.json')}`;
    mkdirSync(path.join(page.out, 'lists'), { recursive: true });
  }
  // before the lists are saved, since a card can still add to them while the page is put together
  const html = withPolicy(pageHtml(page), { analytics: page.cfg.analytics ? page.series.url : null, lists: ub });
  if (ub) writeAtomic(path.join(page.out, page.listsFile), JSON.stringify(popupLists(page.popups)));
  writeAtomic(path.join(page.out, page.htmlFile), html);
  writeDeployFiles(page.out, SERIES_HEADER_POLICY, IMAGES_POLICY, ub ? KEEP : {});
  report(page);
}
