// the lookups the refresh runs before a build, each run on a folder of its own
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { run as runDoubles } from '../../series/backfill/doubles.mjs';
import { run as runLocations } from '../../series/backfill/locations.mjs';
import { backfillOrganizers, run as runOrganizers } from '../../series/backfill/organizers.mjs';
import { run as runSlugs } from '../../series/backfill/slugs.mjs';
import { asScript } from '../../series/shared/script.mjs';
import { setRequestGap } from '../../src/startgg/queue.js';
import { quiet } from '../helpers/series-startgg.js';
import { mockApi } from '../helpers/startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

function repo(t, files, registry = { s: { researchDir: 'notes' } }) {
  const root = tempFolder(t, { 'series/series.json': registry, 'series/player-aliases.json': {}, ...files });
  const text = (file) => readFileSync(path.join(root, file), 'utf8');
  quiet(t);
  return {
    root, has: (file) => existsSync(path.join(root, file)), read: (file) => JSON.parse(text(file)),
  };
}

test('a script runs its main only when started directly, and a failure sets the exit code', (t) => {
  let ran = null;
  for (const argv of [['node', '/elsewhere.mjs', '--a'], ['node']]) asScript('file:///x/script.mjs', (args) => { ran = args; }, argv);
  assert.equal(ran, null);
  const folder = tempFolder(t, {
    'run.mjs': `import { asScript } from ${JSON.stringify(pathToFileURL('series/shared/script.mjs').href)};
asScript(import.meta.url, (args) => { if (args[0] === 'bad') throw new Error('it broke'); console.log('ran', args.join(',')); });`,
  });
  const start = (...args) => spawnSync(process.execPath, [path.join(folder, 'run.mjs'), ...args], { encoding: 'utf8' });
  const good = start('a', 'b'), bad = start('bad');
  assert.deepEqual([good.status, good.stdout.trim()], [0, 'ran a,b']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /it broke/);
});

test('each script reads its arguments', async (t) => {
  t.after(() => setRequestGap(0));
  const files = { 'notes/tournaments-events.json': [] };
  const { root } = repo(t, files);
  await runOrganizers([], root);
  for (const run of [runSlugs, runLocations]) {
    await run(['--plan'], root);
    await run([], root);
    await assert.rejects(run(['--what'], root), /usage/);
  }
  await assert.rejects(runDoubles(['nope'], root), /unknown series: nope/);
  const two = repo(t, files, { s: { researchDir: 'notes' }, other: { researchDir: 'else' } });
  await runDoubles(['--plan'], two.root);
  assert.equal(two.has('notes/doubles.json'), false);
  await runDoubles(['s'], two.root);
  assert.deepEqual([two.has('notes/doubles.json'), two.has('else/doubles.json')], [true, false]);
});

const organizerFiles = (known) => ({
  'notes/tournaments.json': [{ id: 1 }, { id: 2 }], 'notes/offweek-tournaments.json': [{ id: 3 }],
  'notes/melee/tournaments-events.json': [{ id: 4 }, { id: 1 }], 'notes/organizers.json': known,
});

test('the organizer backfill asks about every saved night once, and saves who nobody owns', async (t) => {
  const { root, read } = repo(t, organizerFiles({ 1: 'Known' }));
  const owners = { t2: { owner: { slug: 'user/two', player: { gamerTag: 'Two' } } }, t3: { owner: null } };
  const asked = [];
  const api = {
    aliases: (group) => group.join(','),
    query: async (text) => {
      const ids = text.match(/\{ ([\d,]+) \}/)[1].split(',');
      asked.push(ids);
      return Object.fromEntries(ids.map((id) => [`t${id}`, owners[`t${id}`] ?? null]));
    },
  };
  assert.equal(await backfillOrganizers(root, { api }), 3);
  // then one night for each TO, for the link on their name
  assert.deepEqual(asked, [['2', '3', '4'], ['1', '2']]);
  assert.deepEqual(read('notes/organizers.json'), { 1: 'Known', 2: 'Two', 3: null, 4: null });
  assert.deepEqual(read('notes/organizer-profiles.json'), { Known: null, Two: 'user/two' });
  // nothing left to ask, so nothing costs a request
  assert.equal(await backfillOrganizers(root, { api }), 0);
  assert.equal(asked.length, 2);
});

test('the organizer backfill stops on a reply missing a night, instead of saving it as nobody\'s', async (t) => {
  const known = { 1: 'Known', 2: 'Two', 3: 'Three' };
  const { root, read } = repo(t, organizerFiles(known));
  const api = { aliases: (group) => group.join(','), query: async () => ({}) };
  await assert.rejects(backfillOrganizers(root, { api }), /missing tournament response for 4/);
  assert.deepEqual(read('notes/organizers.json'), known);
});

test('a lookup given no api asks start.gg through the shared queue', async (t) => {
  t.after(() => setRequestGap(0));
  const { root, read } = repo(t, { 'notes/tournaments.json': [{ id: 1 }] });
  mockApi(() => ({ t1: { id: 1, owner: { id: 2, slug: 'user/to', player: { gamerTag: 'TO' } } } }));
  await backfillOrganizers(root);
  assert.deepEqual(read('notes/organizer-profiles.json'), { TO: 'user/to' });
});
