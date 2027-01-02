// which of start.gg's tournaments are a series', and what each one is. the settings are in series.json
import { MELEE, ULTIMATE } from '../../src/startgg/queue.js';
import { DAY } from '../../src/time.js';
import { byStart } from '../stats/dates.mjs';
import { miscBrackets } from '../stats/nasb.mjs';
import { inGame, isSmash } from './rows.mjs';
import { getEvents, searchTournaments } from './scrape.mjs';

// TOs rarely post a local further out than this
const NEXT_EVENT_DAYS = 60;

// start.gg can have no end time, or one that's before the start. then it gets 6 hours
export const endOf = ({ startAt, endAt }) => (endAt > startAt ? endAt : startAt + DAY / 4);

const NEW_YORK_RE = /^(?:ny|new york)$/i;
const UB_TOWN_RE = /^(?:buffalo|amherst|williamsville)$/i;

// at one of UB's buildings or named for it. a venue like Student Union is at other colleges too, so it has to be in the right town
function isAtUB(tournament, atVenue, onlineNameRe) {
  const state = tournament.addrState?.trim(), city = tournament.city?.trim(), address = tournament.venueAddress ?? '';
  if ((state && !NEW_YORK_RE.test(state)) || (city && !UB_TOWN_RE.test(city))) return false;
  const inNewYork = state || /\b(?:NY|New York|14260|14261)\b/i.test(address);
  const inTown = city || /\b(?:Buffalo|Amherst|Williamsville)\b/i.test(address);
  if (atVenue && inTown && inNewYork) return true;
  // an acronym alone never proves which university it is
  if (/\buniversity (?:at|of) buffalo\b|\bubcon\b/i.test(tournament.name)) return true;
  return Boolean(tournament.isOnline) && isNamed(tournament, onlineNameRe);
}

// going by one of a series' name patterns. a pattern it doesn't set matches nothing
export const isNamed = ({ name }, pattern) => Boolean(pattern) && new RegExp(pattern, 'i').test(name);

export function belongsToSeries(tournament, cfg) {
  const { venues, nameRe, scope, knownOnlineNameRe } = cfg.discover;
  const address = (tournament.venueAddress ?? '').toLowerCase();
  const atVenue = venues.some((venue) => address.includes(venue.toLowerCase()));
  if (scope === 'university-at-buffalo') return isAtUB(tournament, atVenue, knownOnlineNameRe);
  return atVenue && [nameRe, cfg.offWeekNameRe, cfg.oneOffNameRe, cfg.meleeNameRe].some((pattern) => isNamed(tournament, pattern));
}

// everything the series has up between two times, whoever ran it
export async function searchSeries(cfg, after, before) {
  const found = await searchTournaments({ after, before });
  // by name too, since an online event can be saved with no state
  for (const name of cfg.discover.names ?? []) found.push(...await searchTournaments({ state: null, name, after, before }));
  const ours = found.filter((tournament) => belongsToSeries(tournament, cfg));
  return [...new Map(ours.map((tournament) => [tournament.id, tournament])).values()];
}

// which of a series' places a night goes, by its brackets and then its name, never by who happened to organize it. null for one
// with no brackets up yet or none of Smash, which gets looked at again next run
export function kindOf(night, cfg) {
  const hasUltimate = night.events.some((event) => inGame(event, ULTIMATE));
  const hasMelee = night.events.some((event) => inGame(event, MELEE));
  const isNumbered = isNamed(night, cfg.discover.nameRe);
  if (!hasUltimate && !hasMelee) {
    if (cfg.oneOffNameRe && miscBrackets([night]).length) return 'miscellaneous NASB';
    if (!isNumbered) return null;
  }
  if (isNamed(night, cfg.oneOffNameRe) && (hasUltimate || !cfg.meleeNameRe)) return 'one-off';
  // ahead of melee, since a night gets saved a day early, when its melee bracket can be the only one with entrants yet
  if (isNumbered) return 'on week';
  if (cfg.meleeNameRe && hasMelee) return 'melee';
  return cfg.oneOffNameRe && !isNamed(night, cfg.offWeekNameRe) ? 'one-off' : 'off week';
}

// the event going on now, or the soonest one to come. a venue hosts other games too, so it needs a Smash bracket, and one
// with no brackets up yet waits for the next run. anyone can make a tournament with any name at any venue, and this sits at
// the top of every page, so it has to be from someone who's run the series on start.gg. a new TO's first event gets no card
export async function findNextEvent(cfg, nowSec, knownOwners = new Set()) {
  const found = await searchSeries(cfg, nowSec - 2 * DAY, nowSec + NEXT_EVENT_DAYS * DAY);
  const upcoming = found.filter((tournament) => endOf(tournament) > nowSec && knownOwners.has(tournament.owner?.slug))
    .sort(byStart);
  for (const next of upcoming) {
    const { id, name, slug, startAt, isOnline, venueName, venueAddress, city, addrState } = next;
    if (!(await getEvents(id)).some(isSmash)) continue;
    return {
      id, name, slug, startAt, endAt: endOf(next), isOnline: Boolean(isOnline),
      venueName: venueName ?? null, venueAddress: venueAddress ?? null, city: city ?? null, addrState: addrState ?? null,
    };
  }
  return null;
}
