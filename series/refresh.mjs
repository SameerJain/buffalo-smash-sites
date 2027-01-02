// keeps each series' scrape current on its own schedule, then rebuilds and deploys its page.
// usage: node series/refresh.mjs [slug] [--now] [--dry-run] [--no-deploy] [--deploy-only] [--force] [--status]
//   no slug       -> every series whose schedule is due
//   --now         -> run regardless of schedule (optionally one slug)
//   --dry-run     -> print the plan, change nothing, fetch nothing
//   --no-deploy   -> refresh and rebuild, but skip the Vercel deploy
//   --deploy-only -> rebuild from what's saved and deploy (no scrape)
//   --force       -> deploy even though the build counts far fewer events than the live site
//   --status      -> print what the last runs did and whether anything's failing
// schedules are in series.json as { everyDays, tz }. a Windows task ticks this every few hours and each series runs on the
// first tick once that many days have gone by. the ticks in between only look for the next event, since a TO can post one any
// day. deploys upload the built folders straight to Vercel, so a new night reaches the pages with no commit or push
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { secondsNow } from '../src/time.js';
import { backfillDoubles } from './backfill/doubles.mjs';
import { backfillLocations } from './backfill/locations.mjs';
import { backfillNoShows } from './backfill/no-shows.mjs';
import { backfillOrganizers } from './backfill/organizers.mjs';
import { backfillSlugs } from './backfill/slugs.mjs';
import { VIEWER } from './configs.mjs';
import { LINK_PREVIEWS, renderPreviews } from './page/preview.mjs';
import { saveClips } from './scrape/clips.mjs';
import { endOf, findNextEvent } from './scrape/discover.mjs';
import { scrapeExtraGame } from './scrape/extra-games.mjs';
import { getEntrants, getEvents, getSetResults, getTop8 } from './scrape/scrape.mjs';
import { scrapeSeries } from './scrape/series.mjs';
import { checkBuilt, checkNotShrunk, deployFolder, liveMatches, VERCEL_CLI } from './shared/deploy.mjs';
import { readJSON, readRegistry, ROOT, takeLock, writeJSON } from './shared/files.mjs';
import { dueNow, openState, printStatus } from './shared/refresh-state.mjs';
import { asScript } from './shared/script.mjs';

const STATE_FILE = path.join(ROOT, 'series/refresh-state.json');
const LOCK_FILE = path.join(ROOT, 'series/refresh.lock');
const BUILD_TIMEOUT_MS = 20 * 60_000;
// a finished bracket doesn't change, so an extra game's nights only get asked again for a week, not the 45 days smash gets
const EXTRA_GAME_RECHECK_DAYS = 7;

// what entry gives back when another run has the lock, and this one did nothing
export const BUSY = 'busy';

// some work the page can go up without. each piece asks again next run about whatever it missed, and missed gets its name
async function tryTo(slug, name, work, missed = []) {
  try {
    return await work();
  } catch (err) {
    missed.push(name);
    console.error(`[${slug}] ${name} failed, trying again next run:`, err);
  }
}

// uploads the built folder to its Vercel project, unless it's lost too many events. gives back how many it counts
export async function deploy(slug, cfg, { dryRun = false, noDeploy = false, before = null, send = deployFolder, live = liveMatches } = {}) {
  const command = `npx ${VERCEL_CLI} --prod in ${cfg.outDir}`;
  if (dryRun || noDeploy) {
    console.log(`[${slug}] deploy: skipped ${dryRun ? `(dry run), would run ${command}` : '(--no-deploy)'}`);
    return null;
  }
  const folder = path.resolve(ROOT, cfg.outDir);
  if (LINK_PREVIEWS) renderPreviews(slug, folder);
  checkBuilt(folder);
  const events = checkNotShrunk(folder, before);
  console.log(`[${slug}] deploy: ${command}`);
  // a build that missed the change it was for would match the live site just as well, so the log says when nothing changed
  const isSame = cfg.url && await live(cfg.url, folder, { checks: 1 }) === 'live';
  const seen = await send(slug, folder, cfg.url);
  console.log(`[${slug}] deploy: ${seen === 'live' ? `${cfg.url} is serving this build${isSame ? ', the same page as before' : ''}` : seen}`);
  return events;
}

// saves the event that's next and says if that's news. one that's over stays until there's another, since the page names it as
// the last event
export async function saveNextEvent(slug, cfg, { dir = path.resolve(ROOT, cfg.researchDir), nowSec = secondsNow(), find = findNextEvent } = {}) {
  const file = path.join(dir, 'next-event.json');
  const profiles = readJSON(path.join(dir, 'organizer-profiles.json'), {});
  const next = await find(cfg, nowSec, new Set(Object.values(profiles).filter(Boolean)));
  const saved = readJSON(file, null);
  console.log(`[${slug}] next event: ${next?.name ?? 'none posted'}`);
  if (JSON.stringify(next) === JSON.stringify(saved) || (!next && endOf(saved) <= nowSec)) return false;
  writeJSON(file, next);
  return true;
}

// the main nights are saved by the time these run, so none of them can cost any. gives back the names of the ones that failed
async function scrapeExtras(slug, dir, cfg, recentIds) {
  const missed = [];
  const api = { getEvents, getTop8, getSetResults, getEntrants };
  await tryTo(slug, 'doubles', () => backfillDoubles(dir, { api, refreshIds: recentIds }), missed);
  for (const game of cfg.extraGames ?? []) {
    await tryTo(slug, game.name, async () => {
      const { checked, brackets } = await scrapeExtraGame(dir, game, { recheckDays: EXTRA_GAME_RECHECK_DAYS });
      console.log(`[${slug}] ${game.name}: ${checked} checked, ${brackets} saved`);
    }, missed);
  }
  if (VIEWER[slug]?.social?.links.Twitch) {
    await tryTo(slug, 'clips', async () => console.log(`[${slug}] clips: ${await saveClips(slug, dir, VIEWER[slug])}`), missed);
  }
  // what's saved stands if this fails, and an event that's started never shows anyway
  await tryTo(slug, 'next event', () => saveNextEvent(slug, cfg, { dir }), missed);
  return missed;
}

// the build runs the data checks too
async function build(slug, cfg) {
  console.log(`[${slug}] rebuild: node ${cfg.build}`);
  const child = spawn(process.execPath, [path.resolve(ROOT, cfg.build)], { cwd: ROOT, stdio: 'inherit', timeout: BUILD_TIMEOUT_MS });
  const [code, signal] = await once(child, 'exit');
  if (code !== 0) throw new Error(`build failed for ${slug}${signal ? `: stopped by ${signal}` : ''}`);
}

// one series: scrape, rebuild and deploy. researchDir and build resolve from the repo root, so an absolute path works too.
// beforeBuild is the lookups a new night's cards need, onBuilt hears once the scrape and build are safe, so a failed deploy
// doesn't scrape again, and before is the live site's event count
export async function runSeries(slug, cfg, { dryRun, noDeploy, lastRunMs = null, beforeBuild = null, onBuilt = null, before = null }) {
  const dir = path.resolve(ROOT, cfg.researchDir);
  const { recentIds, ...stats } = await scrapeSeries(slug, dir, cfg, { dryRun, lastRunMs, nowSec: secondsNow() });
  if (dryRun) {
    console.log(`[${slug}] dry run: no writes`);
  } else {
    const missed = [...await scrapeExtras(slug, dir, cfg, recentIds), ...await beforeBuild?.() ?? []];
    await build(slug, cfg);
    onBuilt?.({ ...stats, missed });
  }
  const events = await deploy(slug, cfg, { dryRun, noDeploy, before });
  return { ...stats, ...(events != null && { events }) };
}

// a laptop waking up can run this before its wifi is back. any answer at all means the network's up
export async function waitForNetwork({ fetchPage = fetch, wait = sleep, tries = 10, gap = 30_000 } = {}) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      await fetchPage('https://api.start.gg/gql/alpha', { method: 'HEAD', signal: AbortSignal.timeout(15_000) });
      return true;
    } catch { /* not back yet */ }
    if (attempt < tries) await wait(gap);
  }
  return false;
}

// who's new since the last run, before each build, so a new night's cards have its names, TOs and map pins the run that finds
// it. each only asks about what it doesn't know yet, or an old location, so most runs cost a few requests
const LOOKUPS = [
  ['profile links', backfillSlugs],
  ['locations', backfillLocations],
  ['organizers', backfillOrganizers],
  ['no-shows', backfillNoShows],
];

// a look between runs deploys on its own, so it only happens while this folder has nothing that isn't on GitHub. data/ always
// does, since a refresh doesn't commit
const isPushed = () => spawnSync('git', ['diff', '--quiet', 'origin/master', '--', '.', ':!series/data'], { cwd: ROOT, windowsHide: true }).status === 0;

// one tick: what's due gets scraped, built and deployed, and what's left from a failed deploy goes again. gives back the exit
// code, so a failure of any one series still lets the others run
export async function main(args, deps = {}) {
  const {
    registry = readRegistry(), stateFile = STATE_FILE, run = runSeries, rebuild = build, ship = deploy, steps = LOOKUPS, network = waitForNetwork,
    look = saveNextEvent, pushed = isPushed,
  } = deps;
  const only = args.find((arg) => !arg.startsWith('--'));
  if (only && !registry[only]) {
    console.error(`unknown series "${only}" (known: ${Object.keys(registry).join(', ')})`);
    return 1;
  }
  const dryRun = args.includes('--dry-run'), noDeploy = args.includes('--no-deploy'), deployOnly = args.includes('--deploy-only');
  const state = openState(stateFile, dryRun);
  if (args.includes('--status')) {
    printStatus(Object.keys(registry), state);
    return 0;
  }

  console.log(`--- ${new Date().toISOString()} refresh ${args.join(' ')}`);
  const plans = (only ? [only] : Object.keys(registry)).map((slug) => {
    const { due, why } = args.includes('--now') ? { due: true, why: '--now' } : dueNow(registry[slug], state.of(slug).lastRun);
    return { slug, cfg: registry[slug], due, why };
  });
  const isDue = plans.some((plan) => plan.due);
  const isBetween = !deployOnly && !dryRun && !noDeploy && plans.some((plan) => !plan.due);
  const isLooking = isBetween && pushed();
  if (isBetween && !isLooking) console.log('not looking for the next event, since this folder has changes that aren\'t on GitHub');
  if ((isDue || isLooking) && !deployOnly && !dryRun) {
    if (!process.env.STARTGG_TOKEN) {
      state.failed(plans[0].slug, new Error('no STARTGG_TOKEN, run it with --env-file=.env'));
      return 1;
    }
    if (!await network()) {
      console.error('no network, trying again next tick');
      return 1;
    }
  }

  const liveEvents = (slug) => (args.includes('--force') ? null : state.of(slug).events ?? null);
  const lookUp = async () => {
    const missed = [];
    for (const [name, work] of steps) await tryTo('players', name, work, missed);
    return missed;
  };
  const redeploy = async ({ slug, cfg }) => {
    // pages built somewhere else can have an old player map, since the locations file isn't in git
    if (!dryRun) {
      // so one that fails here goes again next tick
      state.built(slug, { pendingDeploy: true });
      await rebuild(slug, cfg);
    }
    state.worked(slug, await ship(slug, cfg, { dryRun, noDeploy, before: liveEvents(slug) }));
  };
  const refresh = async ({ slug, cfg }) => {
    // the start time is what's saved, so a run going past midnight doesn't push the next one back a day
    const lastRun = Date.now();
    const { events } = await run(slug, cfg, {
      dryRun, noDeploy, lastRunMs: state.of(slug).lastRun ?? null, before: liveEvents(slug), beforeBuild: dryRun ? null : lookUp,
      onBuilt: (stats) => state.built(slug, { lastRun, ...stats, pendingDeploy: !noDeploy }),
    });
    if (!dryRun) state.worked(slug, events);
  };

  let failed = false;
  const runPlan = async (plan) => {
    if (!deployOnly) console.log(`[${plan.slug}] schedule: ${plan.due ? 'DUE' : 'skip'} (${plan.why})`);
    // the data's saved, so a deploy that failed last tick only needs the build and deploy
    const isPending = state.of(plan.slug).pendingDeploy && !dryRun && !noDeploy;
    // one series failing leaves the other's page to go ahead
    try {
      if (plan.due && !deployOnly) return await refresh(plan);
      const isNews = isLooking && await tryTo(plan.slug, 'next event', () => look(plan.slug, plan.cfg));
      if (deployOnly || isPending || isNews) await redeploy(plan);
    } catch (err) {
      state.failed(plan.slug, err);
      failed = true;
    }
  };
  // with nothing to scrape the sites have nothing to share, so they go up side by side
  if (deployOnly) await Promise.all(plans.map(runPlan));
  else for (const plan of plans) await runPlan(plan);
  if (!deployOnly && !isDue && !failed) console.log('nothing due. use --now to force, --dry-run to preview.');
  return failed ? 1 : 0;
}

// one run at a time, and only what can write takes the lock, so checking on a run never stops it
export async function entry(args, { lockFile = LOCK_FILE, ...deps } = {}) {
  const readOnly = args.includes('--dry-run') || args.includes('--status');
  const release = readOnly ? () => {} : takeLock(lockFile);
  if (!release) {
    console.log(`--- ${new Date().toISOString()} refresh: another run is going, leaving it to finish`);
    return BUSY;
  }
  process.once('exit', release);
  try {
    return await main(args, deps);
  } catch (err) {
    console.error('refresh stopped, trying again next tick:', err);
    return 1;
  } finally {
    process.removeListener('exit', release);
    release();
  }
}

asScript(import.meta.url, async (args) => {
  const code = await entry(args);
  process.exitCode = code === BUSY ? 0 : code;
});
