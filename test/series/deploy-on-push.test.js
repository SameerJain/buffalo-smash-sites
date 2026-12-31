// a push going live: only a new one, only once GitHub's tests pass, and never in the middle of a refresh
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { run } from '../../series/deploy-on-push.mjs';
import { quiet } from '../helpers/series-startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

// a GitHub, the folder that deploys, and another one that pushes
function openRepo(t) {
  const dir = tempFolder(t, { 'live/series/.keep': '' });
  const [hub, live, other] = ['hub', 'live', 'other'].map((name) => path.join(dir, name));
  const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  git(dir, 'init', '-q', '--bare', '-b', 'master', hub);
  git(dir, 'clone', '-q', hub, other);
  const push = (name) => {
    writeFileSync(path.join(other, name), name);
    git(other, 'add', '.');
    git(other, 'commit', '-qm', name);
    git(other, 'push', '-q', 'origin', 'HEAD:master');
  };
  push('first');
  git(live, 'init', '-q', '-b', 'master');
  git(live, 'remote', 'add', 'origin', hub);
  git(live, 'pull', '-q', 'origin', 'master');
  const deployed = [];
  const said = quiet(t);
  return {
    live, push, deployed, said,
    tick: (result, { args = [], wait = async () => {}, status = 0, isLive = true } = {}) => run(args, live, {
      wait, live: async () => isLive,
      tests: async () => (Array.isArray(result) ? result.shift() : result),
      deploy: () => { deployed.push(['first', 'second', 'third'].filter((name) => existsSync(path.join(live, name))).at(-1)); return status; },
    }),
  };
}

test('a push goes live once, after GitHub\'s tests pass, with its code pulled first', async (t) => {
  const { push, tick, deployed } = openRepo(t);
  await tick('success');
  await tick('success');
  assert.deepEqual(deployed, ['first']);
  push('second');
  await tick([null, null, 'success']);
  await tick('success');
  assert.deepEqual(deployed, ['first', 'second']);
});

test('the log ends on what became of the newest push, and says live only once both sites serve it', async (t) => {
  t.after(() => { process.exitCode = 0; });
  const { push, tick, said } = openRepo(t);
  await tick([null, 'success'], { wait: async () => assert.match(said.at(-1), /push \w+ first: not live yet/) });
  assert.match(said.at(-1), /^LIVE on both sites: push \w+ first$/);
  assert.equal(process.exitCode, 0);
  push('second');
  await tick('success', { isLive: false });
  assert.match(said.at(-1), /^NOT live on both sites, see above: push \w+ second$/);
  assert.equal(process.exitCode, 1);
  push('third');
  await tick('success', { status: 1 });
  assert.match(said.at(-1), /^NOT live .* third$/);
});

test('a push that fails its tests stays off the sites until one that passes', async (t) => {
  const { live, push, tick, deployed, said } = openRepo(t);
  push('second');
  await tick('failure');
  await tick('failure');
  assert.deepEqual([deployed, existsSync(path.join(live, 'second'))], [[], false]);
  assert.equal(said.filter((line) => /not deployed/.test(line)).length, 1);
  push('third');
  await tick('success');
  assert.deepEqual(deployed, ['third']);
});

test('a push waits for a refresh that\'s going', async (t) => {
  const { live, tick, deployed } = openRepo(t);
  const lock = path.join(live, 'series/refresh.lock');
  writeFileSync(lock, JSON.stringify({ pid: process.pid, at: Date.now() }));
  await tick('success', { wait: async () => { assert.deepEqual(deployed, []); rmSync(lock); } });
  assert.deepEqual([deployed, existsSync(lock)], [['first'], false]);
});

test('--skip-tests deploys without asking GitHub, even a push whose tests failed', async (t) => {
  const { tick, deployed } = openRepo(t);
  await tick('failure');
  assert.deepEqual(deployed, []);
  await tick('failure', { args: ['--skip-tests'] });
  assert.deepEqual(deployed, ['first']);
});
