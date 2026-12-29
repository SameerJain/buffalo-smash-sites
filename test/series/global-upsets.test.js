import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { collectLocalCandidates, rankGlobalUpsets } from '../../series/stats/global-upsets.mjs';
import { upsetTable } from '../../series/page/cards/upsets.mjs';
import { fetchPlayerHistory, playersLeft, run } from '../../series/backfill/upsets.mjs';
import { setRequestGap } from '../../src/startgg/queue.js';
import { quiet } from '../helpers/series-startgg.js';
import { tempFolder } from '../helpers/temp-folder.js';

let sequence = 0;
function played(winner, loser, at, options = {}) {
  const id = options.id ?? String(++sequence);
  return {
    id, state: 3, completedAt: at, winnerId: `w${id}`,
    event: { name: 'Singles', slug: `event/${id}`, videogame: { id: 1386, displayName: 'Ultimate' }, tournament: { name: 'Anywhere' } },
    sides: [
      { id: `w${id}`, name: `P${winner}`, playerIds: [winner], score: 2, seed: null },
      { id: `l${id}`, name: `P${loser}`, playerIds: [loser], score: 0, seed: null },
    ],
    ...options,
  };
}

function local(set, extra = {}) {
  const winner = set.sides.find((side) => side.id === set.winnerId);
  const loser = set.sides.find((side) => side !== winner);
  return {
    eventId: 123, tournamentId: 456, tournamentName: 'Local night', startAt: 10, game: 'Ultimate', eventName: 'Singles',
    sets: [
      {
        id: set.id,
        wPlayers: winner.playerIds.map((id) => ({ id, tag: `P${id}` })),
        lPlayers: loser.playerIds.map((id) => ({ id, tag: `P${id}` })),
        wScore: 2,
        lScore: 0,
      },
    ],
    ...extra,
  };
}

const cached = (sets, extra = {}) => ({ sets, complete: true, totalPages: 1, pagesFetched: [1], fetchedAt: 999, ...extra });
function fixture() {
  const before = Array.from({ length: 8 }, (_, i) => played(2, 1, 100 + i));
  const target = played(1, 2, 200);
  return {
    before, target, rows: [local(target)],
    histories: { players: { 1: cached([...before, target]), 2: cached([...before, target]) } },
  };
}

test('the list shows at most ten sets under 30%, and fewer when that is all there are', () => {
  const side = (id) => ({ playerId: id, tag: `Player ${id}`, record: { wins: 1, losses: 1 } });
  const report = (...chances) => ({
    coverage: { evaluated: 100 },
    top: chances.map((probability, i) => ({
      setId: String(i), game: 'Ultimate', completedAt: 1000 + i, winner: side(1), loser: side(2),
      h2h: { wins: 0, losses: 0 }, botPrediction: { probability },
    })),
  });
  const rows = (html) => (html.match(/<tr[ >]/g) ?? []).length - 1;
  // plenty to pick from: the lowest ten, with nothing hidden behind an arrow
  const full = upsetTable(report(...Array.from({ length: 40 }, (_, i) => 0.01 + i * 0.005)));
  assert.equal(rows(full), 10);
  assert.doesNotMatch(full, /showmore|upset-more|Show \d+ more/);
  // winners and opponents only: no records, head-to-heads or pregame chances on the rows
  assert.match(full, /<th class="tx">Winner<\/th><th class="tx">Opponent<\/th>/);
  assert.doesNotMatch(full, /prior record|Prior H2H|Pregame prediction|>Loser</);
  assert.doesNotMatch(full, /<br><small>1–1<\/small>/);
  // the lowest chances lead, whatever order they came in
  const byChance = (tag, probability, i) => ({
    setId: String(i), game: 'Ultimate', completedAt: 1000 + i,
    winner: { playerId: 1, tag, record: { wins: 1, losses: 1 } }, loser: side(2), h2h: { wins: 0, losses: 0 },
    botPrediction: { probability },
  });
  const ordered = upsetTable({
    coverage: { evaluated: 100 }, top: [byChance('Ann', 0.2, 0), byChance('Cy', 0.05, 1), byChance('Dee', 0.1, 2)],
  });
  assert.ok(ordered.indexOf('>Cy<') < ordered.indexOf('>Dee<') && ordered.indexOf('>Dee<') < ordered.indexOf('>Ann<'));
  // 30% or more isn't worth a place, so the list stops short of ten instead of padding
  assert.equal(rows(upsetTable(report(0.1, 0.2, 0.29, 0.3, 0.31, 0.45))), 3);
  // nothing worth showing says so plainly
  assert.match(upsetTable(report(0.3, 0.4, 0.7)), /No upsets to show here yet/);
  // the source wraps at phone width, or it pushes the opponent off the screen
  assert.match(upsetTable(report(0.1)), /<table class="wr-2 tx-3 tx-4"/);
  assert.match(upsetTable({ coverage: { evaluated: 3 }, top: [] }), /No upsets to show here yet/);
});

test('a guest merged by name does not hold back the person it joined', () => {
  const set = (id, winner, loser, completedAt, wScore = 2, lScore = 0) => ({
    id, state: 3, completedAt, winnerId: `e${winner}`,
    event: { name: 'Ultimate Singles', videogame: { id: 1386, displayName: 'Ultimate' } },
    sides: [
      { id: `e${winner}`, playerIds: [winner], score: wScore },
      { id: `e${loser}`, playerIds: [loser], score: lScore },
    ],
  });
  const local = [
    {
      game: 'Ultimate', eventId: 1, eventName: 'Ultimate Singles',
      sets: [
        {
          id: 'target', state: 3, completedAt: 500, wScore: 2, lScore: 1, wPlayers: [{ id: 2, tag: 'B' }],
          lPlayers: [{ id: 1, tag: 'A' }],
        },
      ],
    },
  ];
  const players = {
    1: { complete: true, sets: [set('old', 1, 2, 100), set('target', 2, 1, 500, 2, 1)] },
    2: { complete: true, sets: [set('old', 1, 2, 100), set('target', 2, 1, 500, 2, 1)] },
  };
  assert.equal(rankGlobalUpsets(local, { players, aliases: { 99: '1' } }).coverage.skipped.missingHistory, 1);
  const report = rankGlobalUpsets(local, { players, aliases: { 99: '1' }, guessed: ['99'] });
  assert.equal(report.coverage.skipped.missingHistory, 0);
  assert.equal(report.coverage.evaluated, 1);
});

test('weak winners rank by pre-set global strength, with records and H2H', () => {
  const { rows, histories } = fixture();
  const report = rankGlobalUpsets(rows, histories);
  assert.equal(report.top.length, 1);
  const upset = report.top[0];
  assert.ok(upset.probability < 0.5);
  assert.ok(upset.winner.rating < upset.loser.rating);
  assert.deepEqual(upset.winner.record, { wins: 0, losses: 8, total: 8 });
  assert.deepEqual(upset.h2h, { wins: 0, losses: 8, total: 8 });
  assert.ok(upset.botPrediction.probability < 0.5);
  assert.equal(upset.completedAt, 200);
  assert.equal(upset.winner.history.complete, true);
});

test('future sets, target outcomes, and same-second sets never enter pre-set evidence', () => {
  const { before, target, rows, histories } = fixture();
  const baseline = rankGlobalUpsets(rows, histories).top[0];
  const after = Array.from({ length: 100 }, (_, i) => played(1, 2, 200 + i));
  const expanded = { players: { 1: cached([...after, target, ...before]), 2: cached([...after, ...before, target]) } };
  const result = rankGlobalUpsets(rows, expanded).top[0];
  assert.equal(result.probability, baseline.probability);
  assert.deepEqual(result.winner.record, baseline.winner.record);
  assert.deepEqual(result.h2h, baseline.h2h);
  assert.deepEqual(result.botPrediction, baseline.botPrediction);
});

test('game matching, doubles, DQs and unplayed sets do not change strength', () => {
  const { before, target, rows, histories } = fixture();
  const dirty = [];
  for (let i = 0; i < 20; i++) {
    const melee = played(1, 2, 150 + i);
    melee.event.videogame = { id: 1, displayName: 'Melee' };
    const doubles = played(1, 2, 150 + i);
    doubles.sides[0].playerIds.push(3);
    const dq = played(1, 2, 150 + i);
    dq.sides[1].score = -1;
    dirty.push(melee, doubles, dq, played(1, 2, 150 + i, { state: 2 }));
  }
  const clean = rankGlobalUpsets(rows, histories).top[0];
  const result = rankGlobalUpsets(rows, { players: { 1: cached([...dirty, target, ...before]), 2: cached([...before, target]) } }).top[0];
  assert.equal(result.probability, clean.probability);
  assert.deepEqual(result.h2h, clean.h2h);
  assert.deepEqual(result.winner.record, clean.winner.record);
});

test('same-account ids fold histories and H2H without counting duplicate sets', () => {
  const { before, target, rows } = fixture();
  const aliases = { 11: '1' };
  const aliased = before.map((set) => ({
    ...set,
    sides: set.sides.map((side) => ({ ...side, playerIds: side.playerIds.map((id) => (id === 1 ? 11 : id)) })),
  }));
  const result = rankGlobalUpsets(rows, { aliases, players: { 1: cached([target]), 11: cached(aliased), 2: cached([...before, target]) } });
  assert.equal(result.top[0].h2h.total, 8);
  assert.equal(result.top[0].winner.record.total, 8);
  assert.deepEqual(result.top[0].winner.history.sourcePlayerIds, ['1', '11']);
  assert.equal(result.top[0].winner.history.complete, true);
});

test('favorites winning are not called upsets', () => {
  const { before, target, histories } = fixture();
  const favorite = played(2, 1, 200, { id: target.id });
  histories.players[1] = cached([...before, favorite]);
  histories.players[2] = cached([...before, favorite]);
  const report = rankGlobalUpsets([local(favorite)], histories);
  assert.equal(report.top.length, 0);
  assert.equal(report.coverage.evaluated, 1);
});

test('conflicting timestamps or outcomes are excluded instead of choosing a convenient snapshot', () => {
  const { before, target, rows } = fixture();
  const changed = { ...target, completedAt: 99 };
  const report = rankGlobalUpsets(rows, { players: { 1: cached([...before, target]), 2: cached([...before, changed]) } });
  assert.equal(report.top.length, 0);
  assert.equal(report.coverage.skipped.conflictingTarget, 1);
  assert.deepEqual(report.coverage.conflictingSetIds, [target.id]);
});

test('local candidate collection folds ids and excludes DQs, teams and duplicates', () => {
  const { target } = fixture();
  const row = local(target);
  const dq = { ...row.sets[0], id: 'dq', lScore: -1 };
  const teams = { ...row.sets[0], id: 'teams', wPlayers: [{ id: 1 }, { id: 3 }] };
  const aliased = { ...row.sets[0], id: 'alias', wPlayers: [{ id: 11 }] };
  const themself = { ...row.sets[0], id: 'themself', wPlayers: row.sets[0].lPlayers };
  const nameless = { ...row.sets[0], id: null };
  const result = collectLocalCandidates([{ ...row, sets: [...row.sets, dq, teams, aliased, themself, nameless] }, row], { 11: '1' });
  assert.equal(result.candidates.length, 2);
  assert.equal(result.candidates.find((set) => set.setId === 'alias').winner.playerId, '1');
  assert.equal(result.excluded.dq, 1);
  assert.equal(result.excluded.teams, 1);
  assert.equal(result.excluded.duplicate, 1);
  assert.equal(result.excluded.invalid, 2);
});

test('a history follows its page count past an empty page, and picks up where a failed one stopped', async () => {
  const players = {};
  const asked = [];
  let isDown = true, saves = 0;
  const fetchPage = async (id, page) => {
    asked.push(page);
    if (page === 3 && isDown) throw new Error('interrupted');
    return { totalPages: 4, sets: page === 2 ? [] : [played(2, 1, 100 + page)] };
  };
  const save = () => { saves++; };
  await assert.rejects(fetchPlayerHistory('1', players, { fetchPage, save }), /interrupted/);
  assert.deepEqual([players[1].pagesFetched, players[1].complete, saves], [[1, 2], false, 2]);
  isDown = false;
  await fetchPlayerHistory('1', players, { fetchPage, save });
  assert.deepEqual(asked, [1, 2, 3, 3, 4]);
  assert.deepEqual([players[1].sets.length, players[1].complete, saves], [3, true, 4]);
  await assert.rejects(fetchPlayerHistory('2', players, { fetchPage: async () => ({}) }), /no history for 2/);
});

test('the players still to get are the busiest first, with every account of a merged one and no guests', async (t) => {
  t.after(() => setRequestGap(0));
  quiet(t);
  const rows = [local(played(1, 99, 200)), local(played(1, 3, 201)), local(played(3, 1, 202))];
  const people = { folded: new Map([['99', '2'], ['11', '2']]), guessed: new Map([['99', 'P99']]) };
  assert.deepEqual(playersLeft(rows, { 3: { complete: true } }, people), ['1', '2', '11']);
  const root = tempFolder(t, {
    'series/series.json': { s: { researchDir: 'notes' } }, 'series/player-aliases.json': {}, 'notes/chars-by-event.jsonl': rows,
    'series/data/global-player-history.json': { players: {} },
  });
  await run(['1'], root, async () => ({ totalPages: 1, sets: [] }));
  const saved = JSON.parse(readFileSync(path.join(root, 'series/data/global-player-history.json'), 'utf8'));
  assert.deepEqual(Object.keys(saved.players), ['1']);
  await assert.rejects(run(['none'], root), /usage/);
});

test('melee upsets reach the melee list, from melee history only, and not the ultimate one', () => {
  const asMelee = (set) => ({ ...set, event: { ...set.event, name: 'Melee Singles', videogame: { id: 1, displayName: 'Melee' } } });
  const { before, target } = fixture();
  const history = [...before, target].map(asMelee);
  // the same two players in ultimate go the other way, which melee's numbers must not see
  const ultimate = Array.from({ length: 20 }, (_, i) => played(1, 2, 120 + i));
  const rows = [local(asMelee(target), { game: 'Melee', eventName: 'Melee Singles' })];
  const report = rankGlobalUpsets(rows, { players: { 1: cached([...history, ...ultimate]), 2: cached([...history, ...ultimate]) } });
  assert.equal(report.coverage.evaluated, 1);
  assert.equal(report.top.length, 1);
  assert.equal(report.top[0].game, 'Melee');
  assert.deepEqual(report.top[0].winner.record, { wins: 0, losses: 8, total: 8 });
  assert.deepEqual(report.top[0].h2h, { wins: 0, losses: 8, total: 8 });
  assert.ok(report.top[0].botPrediction.probability < 0.5);
  assert.match(upsetTable(report, { game: 'Melee' }), /<td>1<\/td>/);
  assert.match(upsetTable(report), /No upsets to show here yet/);
});
