// puts a push to master live. a Windows task runs this every 3 minutes, since only this computer has the files the public repo
// leaves out: where players are from, for the map, and the match histories behind the upsets
// usage: node series/deploy-on-push.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, takeLock } from './shared/files.mjs';
import { asScript } from './shared/script.mjs';

const CHECKS = (commit) => `https://api.github.com/repos/SameerJain/buffalo-smash-sites/commits/${commit}/check-runs`;
// the last push this dealt with, kept as a ref only this folder has
const DONE = 'refs/deployed/master';

// success, failure, or null while GitHub's still on it. the daily check that the sites are up skips the tests
async function testsOf(commit) {
  const res = await fetch(CHECKS(commit), { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const { check_runs: checks } = await res.json();
  return checks.find(({ name, conclusion }) => name === 'test' && conclusion !== 'skipped')?.conclusion ?? null;
}

// its own process, so it runs the code that was just pulled
const redeploy = (root) => spawnSync(process.execPath, ['series/refresh.mjs', '--deploy-only'], { cwd: root, stdio: 'inherit', windowsHide: true }).status;

export async function run(args, root = ROOT, { tests = testsOf, deploy = redeploy } = {}) {
  const git = (...command) => execFileSync('git', command, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).trim();
  git('fetch', '-q', 'origin', 'master');
  const pushed = git('rev-parse', 'origin/master');
  if (pushed === git('for-each-ref', '--format=%(objectname)', DONE)) return;
  const result = await tests(pushed);
  if (!result) return;

  // a refresh that's going finishes first, and the next tick comes back to this
  const release = takeLock(path.join(root, 'series/refresh.lock'));
  if (!release) return;
  console.log(`--- ${new Date().toISOString()} push ${git('log', '-1', '--format=%h %s', pushed)}`);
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
  process.exitCode = deploy(root);
}

asScript(import.meta.url, run);
