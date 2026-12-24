// the maths behind the pregame odds, the same as the bot's: what each kind of evidence says about how far apart two players
// are, and how sure that is

// form is someone's last this many sets in the game, against anyone but the other player
const FORM_SETS = 40;

// everything below is in log odds, where 0 is a coin flip, 1 is 73%, 2 is 88% and 3 is 95%. the three
// priors were widened after backtesting on 368 sets between the bot's tracked players, where narrower ones
// made the favourite win more often than the odds said.
// how far apart two players could be before looking at anything
const GAP_PRIOR = 3;
// how much better or worse than the two of them a common opponent could be
const OPPONENT_PRIOR = 3;
// how far someone's results can run ahead of or behind their seeding
const FORM_PRIOR = 0.7;
// log odds a seed gains per e times higher seed, before their sets say otherwise. 1 means a seed
// twice as high wins 67%
const SEED_WEIGHT = { mean: 1, sd: 0.5 };
// how far off seeding can be, in ln(seed): one bracket's seeds, and the part every bracket has in common
// since TOs seed off the same results
const SEED_NOISE = 0.7;
const SEED_SHARED_NOISE = 0.3;

const sigmoid = (x) => (x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x)));
// both seeds, so the set says something about seeding
export const seeded = ({ me, them }) => me.seed > 0 && them.seed > 0;
// positive when they were the higher seed
const seedRatio = ({ me, them }) => Math.log(them.seed / me.seed);

// newton's method for the top of a curve that only bends down, from its slope and bend at x.
// steps are capped so a flat start can't send it far off
function maximize(slopeAndBend, start = 0) {
  let x = start;
  for (let i = 0; i < 100; i++) {
    const [slope, bend] = slopeAndBend(x);
    const step = Math.max(-1, Math.min(1, -slope / bend));
    x += step;
    if (Math.abs(step) < 1e-9) break;
  }
  return x;
}

// odds for a gap of mean with this much uncertainty. unsure pulls it toward 50%
const chanceOf = (mean, variance) => sigmoid(mean / Math.sqrt(1 + (Math.PI * variance) / 8));

// how much seeding predicts sets in this game, from every seeded set either of them played
export function seedWeight(sets) {
  const prior = 1 / SEED_WEIGHT.sd ** 2;
  const slopeAndBend = (k) => {
    let slope = -(k - SEED_WEIGHT.mean) * prior;
    let bend = -prior;
    for (const result of sets) {
      const x = seedRatio(result);
      const p = sigmoid(k * x);
      slope += x * ((result.won ? 1 : 0) - p);
      bend -= x * x * p * (1 - p);
    }
    return [slope, bend];
  };
  const k = maximize(slopeAndBend, SEED_WEIGHT.mean);
  return { k, variance: -1 / slopeAndBend(k)[1] };
}

// their last FORM_SETS sets, and how far their seeded ones ran ahead of their seeding in log odds
export function formVsSeeding(list, k) {
  const withSeeds = list.slice(0, FORM_SETS).filter(seeded);
  const prior = 1 / FORM_PRIOR ** 2;
  const slopeAndBend = (edge) => {
    let slope = -edge * prior;
    let bend = -prior;
    for (const result of withSeeds) {
      const p = sigmoid(k * seedRatio(result) + edge);
      slope += (result.won ? 1 : 0) - p;
      bend -= p * (1 - p);
    }
    return [slope, bend];
  };
  const edge = maximize(slopeAndBend);
  return { edge, variance: -1 / slopeAndBend(edge)[1] };
}

// how much higher a was seeded than b in ln(seed), over the brackets they were both in
export function seedGap(shared) {
  const total = shared.reduce((sum, { weight }) => sum + weight, 0);
  const mean = shared.reduce((sum, { a, b, weight }) => sum + weight * Math.log(b / a), 0) / total;
  return { mean, variance: SEED_NOISE ** 2 / total + SEED_SHARED_NOISE ** 2 };
}

// the evidence about the gap: each part gives its slope and bend at a gap, in log odds of a winning.
// head-to-head sets count directly
export function headToHeadPart(meetings) {
  return (gap) => {
    let slope = 0;
    let bend = 0;
    for (const { sign, weight } of meetings) {
      slope += weight * sign * sigmoid(-sign * gap);
      bend -= weight * sigmoid(gap) * sigmoid(-gap);
    }
    return [slope, bend];
  };
}

// a common opponent's own strength isn't known, so for each gap it's set to whatever fits their sets
// against the two of them best, and the gap gets judged on how well that fits. a sits at +gap/2 and b at
// -gap/2, so swapping them flips the answer exactly
export function commonOpponentsPart(opponents) {
  const prior = 1 / OPPONENT_PRIOR ** 2;
  const strengths = opponents.map(() => 0);
  return (gap) => {
    let slope = 0;
    let bend = 0;
    opponents.forEach(({ a, b }, i) => {
      const around = (strength) => {
        const out = { opponent: -strength * prior, opponentBend: -prior, gap: 0, gapBend: 0, both: 0 };
        for (const [sets, side] of [[a, 1], [b, -1]]) {
          for (const { sign, weight } of sets) {
            const z = (side * gap) / 2 - strength;
            const p = sigmoid(-sign * z);
            const curve = weight * sigmoid(z) * sigmoid(-z);
            out.opponent -= weight * sign * p;
            out.opponentBend -= curve;
            out.gap += (side * weight * sign * p) / 2;
            out.gapBend -= curve / 4;
            out.both += (side * curve) / 2;
          }
        }
        return out;
      };
      strengths[i] = maximize((strength) => {
        const { opponent, opponentBend } = around(strength);
        return [opponent, opponentBend];
      }, strengths[i]);
      const at = around(strengths[i]);
      slope += at.gap;
      bend += at.gapBend - (at.both * at.both) / at.opponentBend;
    });
    return [slope, bend];
  };
}

// seeding, adjusted for how far each of them has been running ahead of or behind it lately
export function seedingPart(mean, variance) {
  return (gap) => [-(gap - mean) / variance, -1 / variance];
}

// the gap's most likely value and how sure that is, from these parts and the prior
function fit(parts) {
  const total = (gap) => parts.reduce(([slope, bend], part) => {
    const [s, b] = part(gap);
    return [slope + s, bend + b];
  }, [-gap / GAP_PRIOR ** 2, -1 / GAP_PRIOR ** 2]);
  const gap = maximize(total);
  return { gap, variance: -1 / total(gap)[1] };
}

// a's odds going by every part together, and what each part says and counts for
export function weigh(parts) {
  const { gap, variance } = fit(parts.map(({ part }) => part));
  // how much each part counted is its share of what's known at the answer, the prior being the rest.
  // on its own is what it says with just the prior
  const known = parts.map(({ part }) => -part(gap)[1]);
  const everything = known.reduce((sum, each) => sum + each, 1 / GAP_PRIOR ** 2);
  const factors = parts.map(({ key, n, part }, i) => {
    const alone = fit([part]);
    return { key, n, share: n ? known[i] / everything : 0, chance: chanceOf(alone.gap, alone.variance) };
  });
  // prior is the starting point of even odds, for how much thin evidence keeps it near 50%
  return { chance: chanceOf(gap, variance), factors, prior: 1 / GAP_PRIOR ** 2 / everything };
}
