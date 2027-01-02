import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { doublesTeams } from '../../series/stats/doubles-teams.mjs';
import { extractDoubles, doublesAttendance, loadSeriesDoubles } from '../../series/stats/doubles.mjs';
import { doublesCard } from '../../series/page/cards/doubles.mjs';
import { backfillDoubles, backfillPlan } from '../../series/backfill/doubles.mjs';
import { putFiles, tempFolder } from '../helpers/temp-folder.js';

const players = (...ids) => ids.map((id) => ({ id, tag: `Player ${id}` }));
const event = (id, extra = {}) => ({ id, name: 'Doubles', slug: `tournament/club/event/doubles-${id}`, videogame: { id: 1386 }, ...extra });
const night = (events, extra = {}) => ({ id: 100, name: 'Club', slug: 'tournament/club', startAt: 1600000000, events, ...extra });
const standing = (placement, ids, name = ids.join(' / ')) => ({ placement, name, players: players(...ids) });
const result = (id, winner = [1, 2], loser = [3, 4], extra = {}) => ({
  id, wPlayers: players(...winner), lPlayers: players(...loser), wScore: 2, lScore: 1, ...extra,
});

test('team aliases consolidate by canonical sorted ids while partner changes and games stay separate', () => {
  const tournaments = [night([event(1), event(2), event(3), event(4, { videogame: { id: 1 } })])];
  const standings = [
    { eventId: 1, standings: [standing(1, [2, 1], 'Old name')] },
    { eventId: 2, standings: [standing(1, [10, 2], 'New name')] },
    { eventId: 3, standings: [standing(1, [1, 3], 'New partner')] },
    { eventId: 4, standings: [standing(1, [1, 2], 'Melee team')] },
  ];
  const rows = extractDoubles({ tournaments, standings }, new Map([['10', '1']]));
  const teams = doublesTeams(rows);
  assert.equal(teams.length, 3);
  assert.equal(teams[0].id, '1386:1+2');
  assert.equal(teams[0].wins, 2);
  assert.equal(teams[0].name, 'Old name');
  assert.equal(teams.find((r) => r.id === '1:1+2').wins, 1);
  assert.equal(teams.find((r) => r.id === '1386:1+3').wins, 1);
  assert.ok(teams.every((r) => r.id.includes(':') && r.id.includes('+')));
});

test('records only saved team results, excludes DQs from W–L and dedupes sets', () => {
  const rows = extractDoubles({ tournaments: [night([event(1)])], sets: [
    { eventId: 1, sets: [result('a'), result('b', [3, 4], [1, 2]), result('dq', [1, 2], [3, 4], { dq: true, lScore: -1 })] },
    { eventId: '1', sets: [result('a'), result('not-doubles', [1], [2])] },
  ] });
  assert.equal(rows[0].recordedSets, 3);
  assert.deepEqual(rows[0].winners, []);
  for (const team of doublesTeams(rows)) {
    assert.equal(team.setWins, 1);
    assert.equal(team.setLosses, 1);
    assert.equal(team.recordedSets, 3);
    assert.equal(team.wins, 0);
  }
});

test('merges saved doubles metadata without requiring a tournament snapshot or assigning individual wins', () => {
  const rows = extractDoubles({ saved: [{
    eventId: 7, eventName: 'Melee dubs', gameId: 1, tournamentId: 70, tournamentName: 'Old club',
    tournamentSlug: 'tournament/old', eventSlug: 'tournament/old/event/dubs', startAt: 100,
    standings: [standing(1, [1, 2])], entrants: [{ players: players(1, 2) }], sets: [result('s')],
  }] });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].game, 'Melee');
  assert.equal(rows[0].winners[0].id, '1:1+2');
  assert.equal(rows[0].eventSlug, 'tournament/old/event/dubs');
  assert.equal(doublesTeams(rows)[0].wins, 1);
});

test('renders escaped linked events, dates, games, ordered top 8 and team totals', () => {
  const rows = extractDoubles({
    tournaments: [night([event(1, { name: 'Dubs <friends>', slug: 'tournament/club/event/dubs?a=1&b=2' })], { name: 'Club <A>' })],
    standings: [{ eventId: 1, standings: [
      standing(9, [9, 10], 'Outside'), standing(7, [7, 8], 'Seventh'), standing(1, [1, 2], 'Team <A>'), standing(2, [3, 4], 'Second'),
    ] }],
    sets: [{ eventId: 1, sets: [result('s')] }],
  });
  const html = doublesCard(rows);
  assert.match(html, /id="doubles"/);
  assert.match(html, /href="https:\/\/www.start.gg\/tournament\/club\/event\/dubs\?a=1&amp;b=2">Dubs &lt;friends&gt;/);
  assert.match(html, /href="https:\/\/www.start.gg\/tournament\/club">Club &lt;A&gt;/);
  assert.match(html, /2020-09-13/);
  assert.match(html, /Ultimate/);
  assert.ok(html.indexOf('1. Team &lt;A&gt;') < html.indexOf('2. Second'));
  assert.ok(html.indexOf('2. Second') < html.indexOf('7. Seventh'));
  assert.doesNotMatch(html, /9\. Outside/);
  assert.match(html, /Team wins and set records/);
  // a phone drops the counts and keeps the teams, so the tables fit without scrolling sideways
  assert.match(html, /<th class="lo">Sets<\/th>/);
  assert.match(html, /<th class="lo">Events<\/th>/);
  assert.match(doublesCard([]), /No saved doubles events listed/);
  assert.match(html, /Team records leave out DQs, but the set counts include them\./);
  assert.doesNotMatch(html, /Only brackets with saved results|actually ran/);
});

test('attendance unions both games with singles once per canonical person and local date', () => {
  const ts = 1600000000;
  const rows = extractDoubles({ tournaments: [night([event(1), event(2, { videogame: { id: 1 } })])], entrants: [
    { eventId: 1, entrants: [{ players: players(1, 2) }] },
    { eventId: 2, entrants: [{ players: players(10, 3) }] },
  ] });
  const others = [{ eventId: 99, tournamentId: 101, startAt: ts + 3600, entrants: [{ players: players(1, 4) }] },
    { eventId: 100, tournamentId: 102, startAt: ts + 86400, entrants: [{ players: players(1) }] }];
  const attendance = doublesAttendance(rows, others, { folded: new Map([['10', '1']]) });
  assert.equal(attendance.length, 2);
  assert.deepEqual(attendance[0].entrants.flatMap((e) => e.players.map((p) => p.id)).sort(), ['1', '2', '3', '4']);
  assert.equal(attendance[1].entrants.length, 1);
  assert.equal(attendance[0].standings, undefined);
  assert.deepEqual(doublesAttendance(extractDoubles({ tournaments: [night([event(3)])] }), []), []);
  const finished = { tournaments: [night([event(1)])], standings: [{ eventId: 1, standings: [standing(1, [1, 2])] }] };
  assert.deepEqual(doublesAttendance(extractDoubles(finished), []), []);
  const [counted] = doublesAttendance(
    extractDoubles({ ...finished, entrants: [{ eventId: 1, entrants: [{ players: players(1, 2) }] }] }),
    [],
  );
  assert.equal(counted.standings, undefined);
  assert.equal(counted.winners, undefined);
});

test('loader includes every research folder, reuses event-level attendance and avoids pooled attribution', (t) => {
  const dir = tempFolder(t);
  for (const [i, folder] of ['', 'pre-rebrand', 'melee', 'one-offs'].entries()) {
    const target = path.join(dir, folder);
    putFiles(target, { 'tournaments-events.json': [night([event(i + 1, { videogame: { id: i === 2 ? 1 : 1386 } })], { id: i + 10 })] });
  }
  putFiles(dir, { 'attendance-offweek.json': [
    { tournamentId: 10, eventIds: [1, 9], entrants: [{ players: players(20, 21) }] },
    { tournamentId: 11, eventIds: [2], entrants: [{ players: players(1, 2) }] },
  ] });
  putFiles(dir, {
    'doubles.json': { tournaments: [night([event(5)], { id: 15 })], events: [{ eventId: 5, standings: [standing(1, [1, 2])] }] },
  });
  const rows = loadSeriesDoubles(dir);
  assert.deepEqual(rows.map((r) => r.eventId), [1, 2, 3, 4, 5]);
  assert.equal(rows[0].entrantsCollected, false);
  assert.equal(rows[1].entrantsCollected, true);
  assert.equal(rows[2].game, 'Melee');
  assert.equal(rows[4].winners.length, 1);
});

test('backfill reuses results, discovers missing metadata, fetches only missing fields and resumes', async (t) => {
  const dir = tempFolder(t);
  putFiles(dir, { 'tournaments-events.json': [night([event(1)])] });
  putFiles(dir, { 'offweek-tournaments.json': [{ id: 200, name: 'Off week', startAt: 100 }] });
  putFiles(dir, { 'standings.json': [{ eventId: 1, standings: [standing(1, [1, 2])] }] });
  putFiles(dir, { 'attendance-melee.json': [{ eventId: 1, entrants: [{ players: players(1, 2) }] }] });
  putFiles(dir, { 'chars-by-event.jsonl': [{ eventId: 1, sets: [result('saved')] }] });
  const calls = [];
  const api = {
    getEvents: async (id) => { calls.push(['events', id]); return [event(2, { videogame: { id: 1 } })]; },
    getTop8: async (id) => { calls.push(['standings', id]); return [standing(1, [3, 4])]; },
    getSetResults: async (id) => { calls.push(['sets', id]); throw new Error('interrupted'); },
    getEntrants: async (id) => { calls.push(['entrants', id]); return [{ players: players(3, 4) }]; },
  };
  const plan = backfillPlan(dir);
  assert.equal(plan.metadata, 1);
  assert.deepEqual(plan.missing, { standings: 0, sets: 0, entrants: 0 });
  await assert.rejects(backfillDoubles(dir, { api }), /interrupted/);
  const partial = JSON.parse(readFileSync(path.join(dir, 'doubles.json'), 'utf8'));
  assert.equal(partial.tournaments.find((r) => r.id === 200).events[0].id, 2);
  assert.equal(partial.events.find((r) => r.eventId === 2).standings.length, 1);
  api.getSetResults = async (id) => { calls.push(['sets', id]); return [result('new')]; };
  await backfillDoubles(dir, { api });
  assert.deepEqual(calls, [['events', 200], ['standings', 2], ['sets', 2], ['sets', 2], ['entrants', 2]]);
  const count = calls.length;
  await backfillDoubles(dir, { api });
  assert.equal(calls.length, count);
  assert.equal(loadSeriesDoubles(dir).length, 2);
  assert.equal(backfillPlan(dir).minimumRequests, 0);
});

test('empty pre-event results are checked again after the tournament', async (t) => {
  const dir = tempFolder(t);
  putFiles(dir, { 'tournaments-events.json': [night([event(1)], { startAt: 100, endAt: 200 })] });
  let calls = 0;
  const api = Object.fromEntries(
    ['getTop8', 'getSetResults', 'getEntrants'].map((method) => [
      method,
      async () => {
        calls++;
        return [];
      },
    ]),
  );
  await backfillDoubles(dir, { api, now: () => 50 });
  await backfillDoubles(dir, { api, now: () => 300 });
  await backfillDoubles(dir, { api, now: () => 400 });
  assert.equal(calls, 6);
});

test('a recent night asked about again keeps its doubles results when the answer is empty', async (t) => {
  const dir = tempFolder(t);
  putFiles(dir, { 'tournaments-events.json': [night([event(1)], { startAt: 100, endAt: 200 })] });
  const nobody = async () => [];
  const check = async (rows) => {
    const api = { getTop8: async () => rows, getSetResults: nobody, getEntrants: nobody };
    const { events } = await backfillDoubles(dir, { api, now: () => 300, refreshIds: new Set(['100']) });
    return events[0].standings.map(({ name }) => name);
  };
  assert.deepEqual(await check([standing(1, [1, 2])]), ['1 / 2']);
  assert.deepEqual(await check([]), ['1 / 2']);
  assert.deepEqual(await check([standing(1, [3, 4])]), ['3 / 4']);
});
