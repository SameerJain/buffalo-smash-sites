import assert from 'node:assert/strict';
import test from 'node:test';
import { BUSY } from '../../series/refresh.mjs';
import { popUp, stillGoing, watch } from '../../series/watch.mjs';
import { quiet } from '../helpers/series-startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

const START = 1_800_000_000;
const HOUR = 3600;
const bracket = (name, state, updatedAt = START, numEntrants = 8) => ({ name, state, updatedAt, numEntrants });

// a night that plays out on a clock of its own. ask gets the time, and gives what start.gg would say then
async function evening(t, ask, more = {}) {
  quiet(t);
  let clock = START + HOUR;
  const seen = { refreshed: [], told: [] };
  const root = tempFolder(t, { 'notes/next-event.json': { id: 7, name: 'Night 7', startAt: START } });
  await watch('s', {
    root, registry: { s: { short: 'S', researchDir: 'notes', url: 'https://s.example' } },
    ask: async () => ask(clock), now: () => clock, wait: async (ms) => { clock += ms / 1000; },
    refresh: async (args) => { seen.refreshed.push([args, clock]); return 0; },
    tell: (text, url) => seen.told.push([text, url]),
    ...more,
  });
  return seen;
}

test('the refresh waits for every bracket to end and for 10 quiet minutes, then says so', async (t) => {
  const ended = START + 3 * HOUR;
  const { refreshed, told } = await evening(t, (now) => {
    // a dropped connection is only a missed look
    if (now === START + HOUR) throw new Error('down');
    return [bracket('Singles', now < ended ? 'ACTIVE' : 'COMPLETED', Math.min(now, ended)), bracket('Nobody came', 'CREATED', START, 0)];
  });
  assert.equal(refreshed.length, 1);
  const [[args, at]] = refreshed;
  assert.deepEqual(args, ['s', '--now']);
  assert.ok(at >= ended + 600 && at < ended + 900, `${at - ended}`);
  assert.deepEqual(told, [['Night 7 is done and the page is updated.', 'https://s.example']]);
});

test('a bracket nobody ends doesn\'t hold it up all night, and a failed refresh says so', async (t) => {
  const { told } = await evening(t, () => [bracket('Side', 'ACTIVE')], { refresh: async () => 1 });
  assert.match(told[0][0], /update failed.*Never ended: Side/);
});

test('it waits out another refresh instead of taking that one for its own', async (t) => {
  const answers = [BUSY, BUSY, 0];
  const { told } = await evening(t, () => [bracket('Singles', 'COMPLETED')], { refresh: async () => answers.shift() });
  assert.deepEqual(answers, []);
  assert.match(told[0][0], /is done and the page is updated/);
});

test('no event today, or a series it doesn\'t know, stops right away', async (t) => {
  await assert.rejects(evening(t, () => [], { now: () => START + 48 * HOUR }), /no S event today/);
  await assert.rejects(watch('what', { registry: { s: {} } }), /usage/);
});

test('a hostile event name never becomes part of the popup\'s command', (t) => {
  quiet(t);
  const runs = [];
  const start = (...run) => { runs.push(run); return { unref() {} }; };
  popUp('"; Remove-Item x', 'https://s.example', { platform: 'win32', start });
  popUp('fine', 'https://s.example', { platform: 'linux', start });
  assert.equal(runs.length, 1);
  assert.doesNotMatch(runs[0][1].join(' '), /Remove-Item/);
  assert.equal(runs[0][2].env.TEXT, '"; Remove-Item x');
  assert.deepEqual(stillGoing([bracket('a', 'COMPLETED')]), []);
});
