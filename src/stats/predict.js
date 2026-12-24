import { DAY } from '../time.js';
import { singles } from '../startgg/sets.js';
import { commonOpponentsPart, formVsSeeding, headToHeadPart, seedGap, seedWeight, seeded, seedingPart, weigh } from './odds.js';

// the Sama-tracker bot's /predict model, with the parts that work from saved sets alone: head-to-head, common opponents and
// seeding. a change to the bot's constants has to be made here by hand

// a set from a year ago counts half as much as one today
const HALF_LIFE_DAYS = 365;
const recency = (at, now) => 0.5 ** (Math.max(0, now - at) / (HALF_LIFE_DAYS * DAY));

// the singles sets they played in this game, from their side
function results(history, player, game, now) {
  return singles(history.filter((set) => set.event.videogame?.displayName === game), player)
    .map((result) => ({ ...result, opponent: result.them.playerIds[0], weight: recency(result.set.completedAt, now) }));
}

// each bracket in the game they had a seed in, by event slug
const bracketsOf = (list) => new Map(list.filter(({ me }) => me.seed > 0)
  .map(({ set, me, weight }) => [set.event.slug, { slug: set.event.slug, seed: me.seed, weight }]));

function recordsByOpponent(list, skip) {
  const records = new Map();
  for (const { opponent, won, weight } of list) {
    // no id when the opponent doesn't have a start.gg account
    if (!opponent || skip.includes(opponent)) continue;
    const record = records.get(opponent) ?? { wins: 0, total: 0, sets: [] };
    record.total++;
    if (won) record.wins++;
    record.sets.push({ sign: won ? 1 : -1, weight });
    records.set(opponent, record);
  }
  return records;
}

// every set between them, once each, from a's side
function setsBetween(a, b, listA, listB) {
  const met = new Map();
  const add = (list, them, sign) => {
    for (const { set, opponent, won, weight } of list) {
      if (opponent === them.playerId) met.set(set.id, { sign: won ? sign : -sign, weight });
    }
  };
  add(listA, b, 1);
  add(listB, a, -1);
  return [...met.values()];
}

// who did better against each player they've both faced. ties count as half
function commonOpponents(listA, listB, skip) {
  const vsB = recordsByOpponent(listB, skip);
  const common = { better: 0, worse: 0, total: 0, opponents: [] };
  for (const [opponent, x] of recordsByOpponent(listA, skip)) {
    const y = vsB.get(opponent);
    if (!y) continue;
    common.total++;
    const diff = x.wins / x.total - y.wins / y.total;
    if (diff > 0) common.better++;
    if (diff < 0) common.worse++;
    common.opponents.push({ a: x.sets, b: y.sets });
  }
  return common;
}

// the brackets they were both seeded in, and who was usually higher
function sharedBrackets(bracketsA, bracketsB) {
  const brackets = [...bracketsA.values()].filter(({ slug }) => bracketsB.has(slug))
    .map(({ slug, seed, weight }) => ({ a: seed, b: bracketsB.get(slug).seed, weight }))
    .sort((x, y) => y.weight - x.weight);
  const totalWeight = brackets.reduce((sum, { weight }) => sum + weight, 0);
  const logRatio = brackets.reduce((sum, { a, b, weight }) => sum + weight * Math.log(b / a), 0);
  return {
    total: brackets.length,
    // how many times higher a was seeded, on average, weighting newer brackets more
    ratio: brackets.length ? Math.exp(logRatio / totalWeight) : 1,
    brackets,
  };
}

function seedingEvidence(seeding, form, { k, variance: kVariance }) {
  if (!seeding.total) return { n: 0, part: () => [0, 0] };
  const gap = seedGap(seeding.brackets);
  const mean = k * gap.mean + form.a.edge - form.b.edge;
  const variance = k ** 2 * gap.variance + gap.mean ** 2 * kVariance + form.a.variance + form.b.variance;
  return { n: seeding.total, part: seedingPart(mean, variance) };
}

// a's odds of beating b in a game, from the sets each had finished by then. now is when the odds are for, which only changes
// how much older sets count. null when either has no sets in it
export function predict(a, b, historyA, historyB, { game, now }) {
  const listA = results(historyA, a, game, now);
  const listB = results(historyB, b, game, now);
  if (!listA.length || !listB.length) return null;

  const met = setsBetween(a, b, listA, listB);
  const common = commonOpponents(listA, listB, [a.playerId, b.playerId]);

  // every seeded set either of them played, once each, says how much a seed gap is worth in this game
  const seededSets = new Map([...listA, ...listB].filter(seeded).map((result) => [result.set.id, result]));
  const seedWorth = seedWeight([...seededSets.values()]);
  const notAgainst = (list, other) => list.filter(({ opponent }) => opponent !== other.playerId);
  const form = { a: formVsSeeding(notAgainst(listA, b), seedWorth.k), b: formVsSeeding(notAgainst(listB, a), seedWorth.k) };
  const seeding = sharedBrackets(bracketsOf(listA), bracketsOf(listB));

  const answer = weigh([
    { key: 'h2h', n: met.length, part: headToHeadPart(met) },
    { key: 'common', n: common.total, part: commonOpponentsPart(common.opponents) },
    { key: 'seeding', ...seedingEvidence(seeding, form, seedWorth) },
  ]);
  return {
    ...answer, common, seeding, h2h: { wins: met.filter(({ sign }) => sign > 0).length, total: met.length }, seededSets: seededSets.size,
  };
}
