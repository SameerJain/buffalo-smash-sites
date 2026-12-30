import { loadPage } from './page/load.mjs';
import { MAIN_BRACKET_RE } from './shared/brackets.mjs';
import { ROOT } from './shared/files.mjs';
import { asScript } from './shared/script.mjs';
import { seriesChecks } from './stats/checks.mjs';

export function quality(page, known) {
  const { tags, errors, main, missing } = seriesChecks({
    ...page, attendanceRows: page.bracketLists, mainEventRe: MAIN_BRACKET_RE,
  });
  if (!main.length || !page.tournaments.length) errors.push('empty tournament or singles archive');
  const gaps = missing.map(({ eventId, tournamentName, standings }) => {
    if (!known.includes(eventId)) errors.push(`event ${eventId}: new missing winner`);
    return { eventId, tournamentName, places: standings.map((s) => s.placement),
      savedSets: page.charRows.find((row) => row.eventId === eventId)?.sets.length ?? null };
  });
  return { brackets: main.length, tags, gaps, errors };
}

export function run(root = ROOT) {
  const reports = {
    mnsb: quality(loadPage('monday-night-smashball', { root }), [1251948]),
    ub: quality(loadPage('ub-smash-royale', { root, everyEvent: true, everyGame: true }),
      [618945, 814245, 1203839, 873840]),
  };
  console.log(JSON.stringify(reports, null, 2));
  if (Object.values(reports).some(({ errors }) => errors.length)) process.exitCode = 1;
}

asScript(import.meta.url, () => run());
