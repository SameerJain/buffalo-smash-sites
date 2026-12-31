// puts a push to master live. .githooks/pre-push starts it on every push from this computer, since only this one has the
// files the public repo leaves out: where players are from, for the map, and the match histories behind the upsets
// usage: node series/deploy-on-push.mjs [--skip-tests]
//   --skip-tests -> don't wait for GitHub's tests, and deploy what's on master even if it's been dealt with
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { liveMatches } from './shared/deploy.mjs';
import { readRegistry, ROOT, takeLock } from './shared/files.mjs';
import { asScript } from './shared/script.mjs';

const CHECKS = (commit) => `https://api.github.com/repos/SameerJain/buffalo-smash-sites/commits/${commit}/check-runs`;
// the last push this dealt with, kept as a ref only this folder has
const DONE = 'refs/deployed/master';
const GAP_MS = 5_000;
// the hook runs just before the push, so the push gets a minute to land
const PUSH_TRIES = 12;
const TESTS_TRIES = 15 * 12;
// a refresh with a lot to ask start.gg for takes a while
const LOCK_TRIES = 60 * 12;

// success, failure, or null while GitHub's still on it or can't be reached. the daily check that the sites are up skips the tests
async function testsOf(commit) {
  try {
    const res = await fetch(CHECKS(commit), { signal: AbortSignal.timeout(15_000) });
    const { check_runs: checks = [] } = await res.json();
    return checks.find(({ name, conclusion }) => name === 'test' && conclusion !== 'skipped')?.conclusion ?? null;
  } catch {
    return null;
  }
}

// its own process, so it runs the code that was just pulled
const redeploy = (root) => spawnSync(process.execPath, ['series/refresh.mjs', '--deploy-only'], { cwd: root, stdio: 'inherit', windowsHide: true }).status;

// what anyone opening the sites gets, against what was just built
async function bothServe(root) {
  const seen = await Promise.all(Object.values(readRegistry(root)).map(({ url, outDir }) => liveMatches(url, path.join(root, outDir))));
  return seen.every((each) => each === 'live');
}

export async function run(args, root = ROOT, { tests = testsOf, deploy = redeploy, live = bothServe, wait = sleep } = {}) {
  const skipTests = args.includes('--skip-tests');
  const git = (...command) => execFileSync('git', command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).trim();
  const until = async (tries, look) => {
    for (let attempt = 1; ; attempt++) {
      const found = await look();
      if (found || attempt === tries) return found;
      await wait(GAP_MS);
    }
  };
  const isDone = (commit) => commit === git('for-each-ref', '--format=%(objectname)', DONE);
  const newPush = () => {
    git('fetch', '-q', 'origin', 'master');
    const tip = git('rev-parse', 'origin/master');
    return isDone(tip) ? null : tip;
  };
  const pushed = await until(PUSH_TRIES, newPush) ?? (skipTests ? git('rev-parse', 'origin/master') : null);
  if (!pushed) return console.log('nothing new on master');
  const push = `push ${git('log', '-1', '--format=%h %s', pushed)}`;
  // the log would end on the last push's good news until this one's tests are in
  if (!skipTests) console.log(`--- ${new Date().toISOString()} ${push}: not live yet, waiting for GitHub's tests`);
  const result = skipTests ? 'success' : await until(TESTS_TRIES, () => tests(pushed)) ?? 'no answer';

  // a refresh or another push's deploy that's going finishes first
  const release = await until(LOCK_TRIES, () => takeLock(path.join(root, 'series/refresh.lock')));
  if (!release) return console.error('not deployed, series/refresh.lock was taken the whole time');
  if (!skipTests && isDone(pushed)) return release();
  console.log(`--- ${new Date().toISOString()} ${push}`);
  try {
    // each push gets one try. GitHub emails about failed tests, and the refresh tries a failed deploy again
    git('update-ref', DONE, pushed);
    if (result !== 'success') {
      console.error(`not deployed, GitHub's tests ended in ${result}`);
      return;
    }
    git('merge', '-q', '--ff-only', pushed);
  } finally {
    release();
  }
  const isLive = deploy(root) === 0 && await live(root);
  console.log(`${isLive ? 'LIVE on both sites' : 'NOT live on both sites, see above'}: ${push}`);
  process.exitCode = isLive ? 0 : 1;
}

asScript(import.meta.url, run);
