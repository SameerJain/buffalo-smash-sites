// builds one page of a series' site from what was saved from start.gg, with its folders from series.json and its settings
// from configs.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { DAY } from '../../src/time.js';
import { MAIN_BRACKET_RE } from '../shared/brackets.mjs';
import { clipsOf, withClips } from '../shared/clip-db.mjs';
import { writeAtomic } from '../shared/files.mjs';
import { validateSeries } from '../stats/checks.mjs';
import { SCHOOL_YEAR, wrapUp, YEAR } from './cards/wrapped.mjs';
import { clipsFor, copyVideos, framesFor } from './clips.mjs';
import { writeDataFiles } from './data-files.mjs';
import { copyIcons } from './images.mjs';
import { linksFor } from './links.mjs';
import { loadPage } from './load.mjs';
import { NOT_ME_RULES, writeNotMe } from './not-me.mjs';
import { workOut } from './numbers.mjs';
import { popupsFor } from './popups.mjs';
import { schuWindow } from './schustats.mjs';
import { popupLists } from './scripts.mjs';
import { IMAGES_POLICY, SERIES_HEADER_POLICY, withPolicy, writeDeployFiles } from './security.mjs';
import { pageHtml } from './shell.mjs';
import { whenWindow } from './when-where.mjs';
import { copyPhotos } from './windows.mjs';

// what a browser can hold on to without asking, in seconds: a year for the font and the clips, and a week for the character icons
const KEEP = { '/fonts/(.*)': 365 * DAY, '/clips/(.*)': 365 * DAY, '/images/chars/(.*)': 7 * DAY };

// says what looks wrong in the saved data, and what got built
export function report({ out, standings, bracketLists, tournaments, entrantsOf, playerSums, shown, mainStandings, coverage, winners, characters }) {
  const checks = validateSeries({ standings, attendanceRows: bracketLists, tournaments, entrantsOf, mainEventRe: MAIN_BRACKET_RE });
  if (playerSums.total !== shown.uniqueEntrants) {
    checks.push(`the player sums add to ${playerSums.total} but the page shows ${shown.uniqueEntrants}`);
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
  const recaps = page.cfg.academic ? [YEAR, SCHOOL_YEAR] : [YEAR];
  page.wrapped = Object.fromEntries(recaps.map((recap) => [recap.id, wrapUp(page, recap)]));

  copyIcons(page);
  writeDataFiles(page);
  page.listsFile = `lists/${page.htmlFile.replace('.html', '.json')}`;
  mkdirSync(path.join(page.out, 'lists'), { recursive: true });
  page.clips = clipsFor(page.series.url, withClips((db) => clipsOf(db, slug)));
  copyVideos(page);
  page.cfg = { ...page.cfg, windows: [...whenWindow(page), ...schuWindow(page), ...(page.cfg.windows ?? [])] };
  copyPhotos(page);
  // before the lists are saved, since a card can still add to them while the page is put together
  const html = withPolicy(pageHtml(page), {
    analytics: page.cfg.analytics ? page.series.url : null,
    frames: framesFor(page.clips),
    videos: page.clips.some(({ video }) => video),
    live: Boolean(page.cfg.social?.links.Twitch),
  });
  writeAtomic(path.join(page.out, page.listsFile), JSON.stringify(popupLists(page.popups)));
  writeAtomic(path.join(page.out, page.htmlFile), html);
  if (page.cfg.analytics) writeNotMe(page.out);
  writeDeployFiles(page.out, SERIES_HEADER_POLICY, IMAGES_POLICY, KEEP, page.cfg.analytics ? NOT_ME_RULES : []);
  report(page);
}
