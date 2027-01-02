// the start.gg request line: the rate limit, 429s, retries, and pages over start.gg's object limit
import assert from 'node:assert/strict';
import test, { after, mock } from 'node:test';
import { aliases, query, setRequestGap } from '../../src/startgg/queue.js';
import { getSetHistory, namedGame } from '../../src/startgg/sets.js';

// requests go out 800ms apart, and a fake clock gets through minutes of them right away
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.now() });
const realFetch = globalThis.fetch;
after(() => { mock.timers.reset(); globalThis.fetch = realFetch; });

async function settle(promise) {
  let done = false;
  promise.finally(() => { done = true; }).catch(() => {});
  while (!done) {
    mock.timers.tick(100);
    await new Promise((resolve) => setImmediate(resolve));
  }
  return promise;
}

// answers each request with the next of these, and the last one from then on. a number is an http status, and a string is what
// start.gg says is wrong with the query
function answering(...answers) {
  const sent = [];
  globalThis.fetch = async (_url, options) => {
    const answer = answers[Math.min(sent.length, answers.length - 1)];
    sent.push({ at: Date.now(), ...JSON.parse(options.body).variables });
    if (answer === 'down') throw new Error('timed out');
    if (typeof answer === 'string' && answer !== 'empty') return { ok: true, status: 200, json: async () => ({ errors: [{ message: answer }] }) };
    if (answer === 502) return { ok: false, status: 502, json: async () => { throw new Error('not json'); } };
    if (answer === 'empty') return { ok: true, status: 200, json: async () => { throw new Error('not json'); } };
    return { ok: answer === 200, status: answer, json: async () => (answer === 200 ? { data: { ok: true } } : { message: 'Invalid token' }) };
  };
  return sent;
}

test('requests go out one at a time, 800ms apart until a script asks for slower', async () => {
  const sent = answering(200);
  await settle(Promise.all([1, 2, 3].map((id) => query('q', { id }))));
  assert.deepEqual(sent.map(({ id }) => id), [1, 2, 3]);
  assert.ok(sent[2].at - sent[0].at >= 1600);
  setRequestGap(1500);
  sent.length = 0;
  await settle(Promise.all([1, 2, 3].map((id) => query('q', { id }))));
  assert.ok(sent[2].at - sent[1].at >= 1500);
  setRequestGap(800);
});

test('an answer with no data is asked again, and never taken for nothing found', async () => {
  const sent = answering('empty', 200);
  assert.deepEqual(await settle(query('q', {})), { ok: true });
  assert.equal(sent.length, 2);
  answering('empty');
  await assert.rejects(settle(query('q', {})), /answered with no data/);
});

test('a 429 pushes everything back 15 seconds, and what was waiting still goes through', async () => {
  const sent = answering(429, 200);
  await settle(Promise.all([query('q', { id: 1 }), query('q', { id: 2 })]));
  assert.deepEqual(sent.map(({ id }) => id), [1, 2, 1]);
  assert.ok(sent[1].at - sent[0].at >= 15_000);
});

test('a timeout or a 5xx gets 2 more tries, and then says what went wrong', async () => {
  for (const [answers, tries, error] of [
    [['down', 502, 200], 3, null], [['down'], 3, /start\.gg didn't respond \(timed out\)/], [[502], 3, /start\.gg: HTTP 502/],
    [[401], 1, /start\.gg: Invalid token/], [['Player not found'], 1, /start\.gg: Player not found/],
  ]) {
    const sent = answering(...answers);
    if (error) await assert.rejects(settle(query('q')), error);
    else assert.deepEqual(await settle(query('q')), { ok: true });
    assert.equal(sent.length, tries);
  }
});

test('only a number gets into a query as an id', () => {
  assert.match(aliases([12, '34'], 'p', 'player', 'id'), /^p12: player\(id: 12\) \{ id \}\np34: player\(id: 34\) \{ id \}$/);
  assert.throws(() => aliases(['1) { id } x: user(id: 2'], 'p', 'player', 'id'), /bad start\.gg id/);
});

const event = { name: 'Singles', slug: 'tournament/local/event/singles', videogame: { id: 1386, displayName: 'Ultimate' }, tournament: { name: 'Local' } };
const slot = (id, value) => ({
  entrant: { id: id * 10, name: `P${id}`, initialSeedNum: id, participants: [{ player: { id } }] }, standing: { stats: { score: { value } } },
});
const node = (id, more = {}) => ({ id, completedAt: 1000 - id, winnerId: 10, event, slots: [slot(1, 2), slot(2, 0)], ...more });
// someone with these sets, whose replies go over start.gg's limit at this many a page
function history(nodes, tooMany = Infinity) {
  const asked = [];
  globalThis.fetch = async (_url, options) => {
    const { page, perPage } = JSON.parse(options.body).variables;
    asked.push([page, perPage]);
    const sets = { pageInfo: { totalPages: Math.ceil(nodes.length / perPage) }, nodes: nodes.slice((page - 1) * perPage, page * perPage) };
    const body = perPage >= tooMany ? { errors: [{ message: 'Your query complexity is too high.' }] } : { data: { player: { sets } } };
    return { ok: true, status: 200, json: async () => body };
  };
  return asked;
}

test('a page over the object limit is asked for again as smaller pages covering the same sets, and gives up at 5', async () => {
  const nodes = Array.from({ length: 100 }, (_, i) => node(i + 1));
  const asked = history(nodes, 40);
  const { totalPages, sets } = await settle(getSetHistory(1, 2));
  assert.deepEqual(asked, [[2, 40], [3, 20], [4, 20]]);
  assert.equal(totalPages, 3);
  assert.deepEqual(sets.map((set) => set.id), nodes.slice(40, 80).map((each) => String(each.id)));

  const stuck = history(nodes, 1);
  await assert.rejects(settle(getSetHistory(1, 1)), /complexity/);
  assert.equal(Math.min(...stuck.map(([, perPage]) => perPage)), 5);
});

test('a saved set has both sides, and one missing its event or a player is left out', async () => {
  const nobody = { ...slot(2, 0), entrant: null };
  const noAccount = { ...slot(2, null), entrant: { ...slot(2).entrant, participants: null }, standing: null };
  history([node(1), node(2, { event: null }), node(3, { slots: [slot(1, 2), nobody] }), node(4, { slots: [slot(1, 2), noAccount] })]);
  const { sets } = await settle(getSetHistory(1, 1));
  assert.deepEqual(sets.map((set) => set.id), ['1', '4']);
  assert.deepEqual(sets[0], {
    id: '1', completedAt: 999, winnerId: 10, event,
    sides: [{ id: 10, name: 'P1', seed: 1, playerIds: [1], score: 2 }, { id: 20, name: 'P2', seed: 2, playerIds: [2], score: 0 }],
  });
  assert.deepEqual(sets[1].sides[1], { id: 20, name: 'P2', seed: 2, playerIds: [], score: null });
  // an account that's gone has no history at all
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ data: { player: null } }) });
  assert.deepEqual(await settle(getSetHistory(1, 1)), { totalPages: 0, sets: [] });
});

test('an event named for Melee but tagged as Ultimate counts as Melee, and the other way around', () => {
  const tagged = (name, id, displayName) => ({ name, videogame: { id, displayName } });
  assert.deepEqual(namedGame(tagged('Melee Singles', 1386, 'Ultimate')).videogame, { id: 1, displayName: 'Melee' });
  assert.deepEqual(namedGame(tagged('SSBU Singles', 1, 'Melee')).videogame, { id: 1386, displayName: 'Ultimate' });
  // naming both, naming neither, or another game's event is left the way the TO tagged it
  for (const each of [tagged('Melee + Ultimate Doubles', 1386, 'Ultimate'), tagged('Singles', 1386, 'Ultimate'), tagged('Project+ (Melee rules)', 33602, 'Project+')]) {
    assert.deepEqual(namedGame(each), each);
  }
});
