// the pregame odds behind Notable upsets
import assert from 'node:assert/strict';
import test from 'node:test';
import { predict } from '../../src/stats/predict.js';

const now = 2_000_000_000;
const a = { playerId: 1 };
const b = { playerId: 2 };
let id = 0;

// a set from me's side, the way the saved histories have it
function set(me, them, won, { mySeed = null, theirSeed = null, daysAgo = 10, event = `e${++id}`, game = 'Ultimate' } = {}) {
  return {
    id: `s${++id}`, completedAt: now - daysAgo * 86400, winnerId: won ? me : them,
    event: { slug: event, videogame: { displayName: game }, tournament: { name: event } },
    sides: [{ id: me, playerIds: [me], score: won ? 2 : 0, seed: mySeed }, { id: them, playerIds: [them], score: won ? 0 : 2, seed: theirSeed }],
  };
}
const mirror = (sets) => sets.map((each) => ({ ...each, sides: [each.sides[1], each.sides[0]] }));
const odds = (historyA, historyB) => predict(a, b, historyA, historyB, { game: 'Ultimate', now });

test('the odds are the same from either side, with every kind of evidence in them', () => {
  const met = [set(1, 2, true, { mySeed: 2, theirSeed: 6 })];
  const historyA = [...met, set(1, 9, true, { mySeed: 2, theirSeed: 12 }), set(1, 9, false, { mySeed: 3, theirSeed: 1 })];
  const historyB = [...mirror(met), set(2, 9, false, { mySeed: 6, theirSeed: 12 }), set(2, 8, true, { mySeed: 5, theirSeed: 9 })];
  const forward = odds(historyA, historyB);
  const backward = predict(b, a, historyB, historyA, { game: 'Ultimate', now });
  assert.ok(Math.abs(forward.chance + backward.chance - 1) < 1e-9);
  assert.deepEqual(forward.h2h, { wins: 1, total: 1 });
  assert.deepEqual(forward.factors.map((factor) => factor.key), ['h2h', 'common', 'seeding']);
});

test('a lopsided head-to-head goes well past 75%, an even one stays near 50%, and an old one counts for less', () => {
  const chance = (wins, daysAgo = 10) => {
    const sets = Array.from({ length: 10 }, (_, i) => set(1, 2, i < wins, { daysAgo }));
    return odds(sets, mirror(sets)).chance;
  };
  assert.ok(chance(10) > 0.85);
  assert.ok(Math.abs(chance(5) - 0.5) < 0.05);
  assert.ok(chance(10, 1500) < chance(10));
});

test('doing better against the same people helps, and so does the higher seed', () => {
  const against = (me, won) => [7, 8, 9].flatMap((them) => [set(me, them, won), set(me, them, won)]);
  const common = odds(against(1, true), against(2, false));
  assert.ok(common.chance > 0.7);
  assert.deepEqual([common.common.better, common.common.worse, common.common.total], [3, 0, 3]);
  const shared = ['x', 'y', 'z'];
  const seeded = odds(
    shared.map((event) => set(1, 7, true, { event, mySeed: 1, theirSeed: 16 })), shared.map((event) => set(2, 8, true, { event, mySeed: 8, theirSeed: 9 })),
  );
  assert.ok(seeded.chance > 0.6);
  assert.equal(seeded.seeding.total, 3);
  assert.ok(Math.abs(seeded.seeding.ratio - 8) < 1e-9);
});

test('nobody gets odds without a set in that game, and someone with no account isn\'t a common opponent', () => {
  assert.equal(odds([set(1, 2, true)], [set(2, 1, false, { game: 'Melee' })]), null);
  const guest = (me) => { const each = set(me, 5, true); each.sides[1].playerIds = []; return each; };
  assert.equal(odds([guest(1)], [guest(2)]).common.total, 0);
});
