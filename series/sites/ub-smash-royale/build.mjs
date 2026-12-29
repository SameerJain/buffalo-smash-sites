// builds this folder's pages with series/page/site.mjs, one for each view in series/configs/ub-smash-royale.mjs. the options
// are in series/page/load.mjs.
import { buildSite } from '../../page/site.mjs';

const PAGES = [
  { htmlFile: 'index.html', dataFolder: 'all', everyEvent: true, everyGame: true },
  { htmlFile: 'on-weeks.html', dataFolder: 'all-on-weeks', everyEvent: true, everyGame: true, countOffweeks: false },
  { htmlFile: 'off-weeks.html', dataFolder: 'all-off-weeks', everyEvent: true, everyGame: true, offweeksOnly: true },
  { htmlFile: 'royale.html' },
  { htmlFile: 'royale-on-weeks.html', dataFolder: 'royale-on-weeks', countOffweeks: false },
  { htmlFile: 'royale-off-weeks.html', dataFolder: 'royale-off-weeks', offweeksOnly: true },
  { htmlFile: 'offline.html', dataFolder: 'offline', everyEvent: true, everyGame: true, place: 'offline' },
  { htmlFile: 'offline-on-weeks.html', dataFolder: 'offline-on-weeks', everyEvent: true, everyGame: true, place: 'offline', countOffweeks: false },
  { htmlFile: 'offline-off-weeks.html', dataFolder: 'offline-off-weeks', everyEvent: true, everyGame: true, place: 'offline', offweeksOnly: true },
  { htmlFile: 'online.html', dataFolder: 'online', everyEvent: true, everyGame: true, place: 'online' },
  { htmlFile: 'melee.html', dataFolder: 'melee', folder: 'melee', game: 'Melee', countOffweeks: false },
  { htmlFile: 'one-offs.html', dataFolder: 'one-offs', folder: 'one-offs', countOffweeks: false, slim: true },
  { htmlFile: 'nasb.html', dataFolder: 'nasb', folder: 'one-offs', countOffweeks: false, slim: true, nasbOnly: true },
];
for (const page of PAGES) buildSite('ub-smash-royale', page);
