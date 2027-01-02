// one tick of the scheduled refresh, every way it can go. nothing here touches start.gg, Vercel or the repo's own files
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { BUSY, entry, main, saveNextEvent, waitForNetwork } from '../../series/refresh.mjs';
import { dueNow } from '../../series/shared/refresh-state.mjs';
import { quiet } from '../helpers/series-startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

const CFG = { outDir: 'nowhere', schedule: { everyDays: 2, tz: 'America/New_York' } };
const justNow = Date.now();
const NOTHING_NEW = { newTournaments: 0, refreshed: 0 };
const fails = (message) => async () => { throw new Error(message); };

// two series, a and b, whose runs and deploys only write down that they happened. the deploy finds 5 events up
function openTick(t, state = {}, deps = {}) {
  const dir = tempFolder(t, { 'state.json': state });
  const stateFile = path.join(dir, 'state.json');
  const said = quiet(t);
  const calls = { run: [], built: [], ship: [], lookups: 0 };
  const lookUp = async () => { calls.lookups++; };
  const all = {
    registry: { a: CFG, b: CFG }, stateFile, network: async () => true,
    run: async (slug, cfg, options) => {
      calls.run.push(slug);
      await options.beforeBuild?.();
      options.onBuilt({ newTournaments: 1, refreshed: 2 });
      return { newTournaments: 1, refreshed: 2, events: 10 };
    },
    rebuild: (slug) => { calls.built.push(slug); },
    ship: async (slug, cfg, options) => {
      calls.ship.push([slug, options.before]);
      return 5;
    },
    look: async () => false, pushed: () => true,
    steps: [['one', lookUp], ['two', async () => { await lookUp(); throw new Error('lookup broke'); }]],
    ...deps,
  };
  return {
    dir, calls, said, deps: all,
    tick: (...args) => main(args, all),
    saved: () => JSON.parse(readFileSync(stateFile, 'utf8')),
    log: () => said.splice(0).join('\n'),
  };
}

test('what a run couldn\'t get shows in --status until a run gets it', async (t) => {
  const { tick, log } = openTick(t, { a: { lastRun: justNow, missed: ['doubles', 'clips'] }, b: { lastRun: justNow, missed: [] } });
  await tick('--status');
  assert.equal(log().match(/couldn't update .*/g).join(), "couldn't update doubles, clips last time, trying again next run");
});

test('a series comes due every 2 calendar days, whatever time the ticks land', () => {
  const due = (last, now) => dueNow(CFG, last && Date.parse(last), Date.parse(now)).due;
  const last = '2026-11-03T05:10:00-05:00';
  assert.equal(due(null, last), true);
  assert.equal(due(last, '2026-11-03T23:05:00-05:00'), false);
  assert.equal(due(last, '2026-11-04T23:05:00-05:00'), false);
  // earlier in the day than the last run, so short of 48 hours, and still due
  assert.equal(due(last, '2026-11-05T05:05:00-05:00'), true);
  // late at night last time, so its date, not its hour, is what counts
  assert.equal(due('2026-11-03T23:50:00-05:00', '2026-11-04T23:59:00-05:00'), false);
  assert.equal(due('2026-11-03T23:50:00-05:00', '2026-11-05T00:05:00-05:00'), true);
  // days away, like a laptop left shut, runs on the first tick back
  assert.equal(due(last, '2026-11-20T14:00:00-05:00'), true);
  // the night the clocks change is still one calendar day
  assert.equal(due('2026-10-31T05:05:00-04:00', '2026-11-01T23:05:00-05:00'), false);
  assert.equal(due('2026-10-31T05:05:00-04:00', '2026-11-02T05:05:00-05:00'), true);
});

test('a tick with everything due runs each series and saves it all, a failed lookup or not', async (t) => {
  const { tick, calls, saved, log } = openTick(t);
  assert.equal(await tick(), 0);
  assert.deepEqual(calls, { run: ['a', 'b'], built: [], ship: [], lookups: 4 });
  const { a: { lastRun, ...rest } } = saved();
  assert.ok(lastRun >= justNow);
  assert.deepEqual(rest, { newTournaments: 1, refreshed: 2, pendingDeploy: false, events: 10 });
  assert.match(log(), /\[players\] two failed, trying again next run: lookup broke/);
});

test('nothing due is nothing done, --now runs it anyway, and naming a series runs only that one', async (t) => {
  const { tick, calls, log } = openTick(t, { a: { lastRun: justNow }, b: { lastRun: justNow } });
  assert.equal(await tick(), 0);
  assert.match(log(), /schedule: skip[\s\S]*nothing due\. use --now to force/);
  assert.deepEqual([calls.run, calls.ship], [[], []]);
  assert.equal(await tick('--now', 'b'), 0);
  assert.deepEqual(calls.run, ['b']);
  assert.equal(await tick('nope'), 1);
  assert.match(log(), /unknown series "nope" \(known: a, b\)/);
});

test('a tick between runs looks for the next event, and only one that changed goes live', async (t) => {
  const looked = [];
  const look = async (slug) => {
    looked.push(slug);
    if (slug === 'a') throw new Error('start.gg is down');
    return true;
  };
  const { tick, calls, saved, deps, log } = openTick(t, { a: { lastRun: justNow }, b: { lastRun: justNow } }, { look });
  assert.equal(await tick(), 0);
  assert.deepEqual([looked, calls.run, calls.built, calls.ship], [['a', 'b'], [], ['b'], [['b', null]]]);
  assert.equal(saved().b.lastRun, justNow);
  assert.match(log(), /\[a\] next event failed, trying again next run: start\.gg is down/);
  // nobody's there to check it, so it never takes along work that isn't pushed
  deps.pushed = () => false;
  assert.equal(await tick(), 0);
  assert.match(log(), /not looking for the next event/);
  deps.pushed = () => true;
  await tick('--dry-run');
  await tick('--no-deploy');
  assert.deepEqual([looked.length, calls.ship.length], [2, 1]);
});

test('the next event is only news when it changes, and one that\'s over stays until there\'s another', async (t) => {
  quiet(t);
  const dir = tempFolder(t, { 'organizer-profiles.json': { TO: 'user/to', Nobody: null } });
  const night = { id: 1, name: 'Night 1', startAt: 1000, endAt: 2000 };
  const save = (next, nowSec) => saveNextEvent('s', {}, { dir, nowSec, find: async (cfg, now, owners) => {
    assert.deepEqual([...owners], ['user/to']);
    return next;
  } });
  const saved = () => JSON.parse(readFileSync(path.join(dir, 'next-event.json'), 'utf8'));
  assert.equal(await save(night, 500), true);
  assert.equal(await save(night, 500), false);
  // over, with nothing after it yet
  assert.equal(await save(null, 2000), false);
  assert.deepEqual(saved(), night);
  // moved, then taken down before it happened
  assert.equal(await save({ ...night, startAt: 1500 }, 500), true);
  assert.equal(await save(null, 500), true);
  assert.equal(saved(), null);
});

test('one series failing leaves the other to go ahead, and counts in a row', async (t) => {
  const run = async (slug, cfg, { onBuilt }) => {
    if (slug === 'a') throw new Error('start.gg is down');
    onBuilt(NOTHING_NEW);
    return NOTHING_NEW;
  };
  const { tick, saved, log } = openTick(t, { a: { failures: 2 } }, { run });
  assert.equal(await tick(), 1);
  const { a, b } = saved();
  assert.deepEqual([a.failures, a.lastError.message, a.lastRun, b.failures], [3, 'start.gg is down', undefined, undefined]);
  assert.ok(b.lastRun);
  assert.match(log(), /\[a\] failed, 3 in a row/);
});

test('a failed deploy keeps the scrape, and the next tick only redoes the deploy', async (t) => {
  const { tick, calls, saved, deps } = openTick(t, { b: { lastRun: justNow } }, {
    run: async (slug, cfg, { onBuilt }) => {
      onBuilt(NOTHING_NEW);
      throw new Error('vercel said no');
    },
  });
  assert.equal(await tick(), 1);
  assert.deepEqual([saved().a.pendingDeploy, saved().a.failures], [true, 1]);
  deps.run = fails('should not scrape');
  const { ship } = deps;
  deps.ship = fails('still no');
  assert.equal(await tick(), 1);
  assert.deepEqual([saved().a.pendingDeploy, saved().a.failures], [true, 2]);
  // a dry run or --no-deploy leaves it pending
  deps.ship = ship;
  assert.equal(await tick('--no-deploy'), 0);
  assert.equal(await tick('--dry-run'), 0);
  assert.deepEqual(calls.ship, []);
  assert.equal(await tick(), 0);
  assert.deepEqual(calls.ship, [['a', null]]);
  const { lastRun, ...rest } = saved().a;
  assert.ok(lastRun);
  assert.deepEqual(rest, { ...NOTHING_NEW, pendingDeploy: false, events: 5 });
});

test('--no-deploy builds without leaving a deploy pending', async (t) => {
  const { tick, saved } = openTick(t, {}, {
    run: async (slug, cfg, { onBuilt, noDeploy }) => {
      assert.equal(noDeploy, true);
      onBuilt(NOTHING_NEW);
      return NOTHING_NEW;
    },
  });
  assert.equal(await tick('--no-deploy'), 0);
  assert.equal(saved().a.pendingDeploy, false);
});

test('a dry run plans it all and saves nothing, a failure included', async (t) => {
  const { tick, calls, saved, deps, log } = openTick(t, {}, { run: async (slug, cfg, { beforeBuild }) => {
    assert.equal(beforeBuild, null);
    return NOTHING_NEW;
  } });
  assert.equal(await tick('--dry-run'), 0);
  deps.run = fails('nope');
  assert.equal(await tick('--dry-run'), 1);
  assert.match(log(), /\[a\] failed, 1 in a row/);
  assert.deepEqual([saved(), calls.ship], [{}, []]);
});

test('--deploy-only rebuilds from what\'s saved and deploys it with nothing scraped, and --force lets one through that lost events', async (t) => {
  const { tick, calls, saved, deps } = openTick(t, { a: { pendingDeploy: true, events: 4 } });
  assert.equal(await tick('--deploy-only'), 0);
  assert.equal(await tick('--deploy-only', '--force', 'a'), 0);
  assert.deepEqual([calls.run, calls.built, calls.ship], [[], ['a', 'b', 'a'], [['a', 4], ['b', null], ['a', null]]]);
  assert.deepEqual(saved().a, { pendingDeploy: false, events: 5 });
  // one failing leaves the rest to go, and a build with no count of its own keeps the last
  deps.ship = async (slug) => {
    if (slug === 'a') return null;
    throw new Error('b broke');
  };
  assert.equal(await tick('--deploy-only'), 1);
  assert.deepEqual([saved().a.events, saved().b.failures, saved().b.pendingDeploy], [5, 1, true]);
});

test('with no token it stops right away, and with no network it waits for the next tick', async (t) => {
  const offline = openTick(t, {}, { network: async () => false });
  assert.equal(await offline.tick(), 1);
  assert.match(offline.log(), /no network, trying again next tick/);
  // being offline isn't the series' fault, so it doesn't count against it
  assert.deepEqual([offline.calls.run, offline.saved()], [[], {}]);
  delete process.env.STARTGG_TOKEN;
  t.after(() => { process.env.STARTGG_TOKEN = 'test-token'; });
  const noToken = openTick(t);
  assert.equal(await noToken.tick(), 1);
  assert.deepEqual(noToken.calls.run, []);
  assert.equal(noToken.saved().a.lastError.message, 'no STARTGG_TOKEN, run it with --env-file=.env');
});

test('it waits for the network after a laptop wakes, and gives up instead of hanging', async () => {
  const wait = async () => {};
  const answers = [fails('offline'), fails('offline'), async () => ({})];
  assert.equal(await waitForNetwork({ fetchPage: () => answers.shift()(), wait }), true);
  assert.equal(answers.length, 0);
  assert.equal(await waitForNetwork({ fetchPage: fails('offline'), wait, tries: 2 }), false);
});

test('only one run at a time gets the lock, and it\'s given back however the run ends', async (t) => {
  const { dir, deps, log } = openTick(t, { a: { lastRun: justNow }, b: { lastRun: justNow } });
  const lockFile = path.join(dir, 'refresh.lock');
  const run = (more, ...args) => entry(args, { lockFile, ...deps, ...more });
  assert.equal(await run(), 0);
  assert.ok(!existsSync(lockFile));
  // another run is going: this very process, so it's alive
  writeFileSync(lockFile, JSON.stringify({ pid: process.pid, at: Date.now() }));
  log();
  assert.equal(await run(), BUSY);
  assert.match(log(), /another run is going, leaving it to finish/);
  // looking at it doesn't need the lock
  assert.equal(await run({}, '--status'), 0);
  assert.match(log(), /a: last run/);
  assert.ok(existsSync(lockFile));
  rmSync(lockFile);
  // something throwing past main still gives it back, and reads as a failure
  assert.equal(await run({ stateFile: null }), 1);
  assert.match(log(), /refresh stopped, trying again next tick/);
  assert.ok(!existsSync(lockFile));
});

test('it runs as a script', () => {
  const run = (...args) => spawnSync(process.execPath, ['series/refresh.mjs', ...args], { encoding: 'utf8' });
  const { status, stdout, stderr } = run('--status');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /: last run/);
  assert.equal(run('--dry-run', 'nope').status, 1);
});
