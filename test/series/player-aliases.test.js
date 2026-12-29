// which start.gg accounts and guests are one person, and the lookup of everyone's profile that goes by
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { backfillPlan, backfillSlugs } from '../../series/backfill/slugs.mjs';
import { attendanceRanking } from '../../series/stats/attendance.mjs';
import { aliasMap, guessGuests, loadPlayerAliases, loadPlayerIdentities } from '../../series/stats/players.mjs';
import { aliases, query } from '../../src/startgg/queue.js';
import { MNSB, readPage, UB } from '../helpers/built-pages.js';
import { mockApi } from '../helpers/startgg.js';
import { putFiles, tempFolder } from '../helpers/temp-folder.js';

const reviewed = JSON.parse(readFileSync('series/player-aliases.json', 'utf8'));

function fixture(t) {
  const root = tempFolder(t, {
    'series/series.json': { first: { researchDir: 'research/first' }, second: { researchDir: 'research/second' } },
    'series/player-aliases.json': reviewed,
    'research/first/player-slugs.json': {}, 'research/second/player-slugs.json': {},
  });
  return {
    root, write: (file, value) => putFiles(root, { [file]: value }),
    read: (file) => JSON.parse(readFileSync(path.join(root, file), 'utf8')),
  };
}

const person = (id) => ({ id, tag: 'Same name' });
const attendance = (...ids) => [{ eventId: 9999999, entrants: ids.map((id) => ({ id: 8888888, players: [person(id)] })) }];

function fakeApi(respond) {
  const requests = [];
  mockApi(({ query: text }) => {
    requests.push(text);
    return respond(text, requests.length);
  });
  return { api: { query, aliases }, requests };
}

const reply = (text) => Object.fromEntries([...text.matchAll(/p(\d+): player\(id: (\d+)\)/g)].map((m) => {
  assert.equal(m[1], m[2]);
  return [`p${m[1]}`, { id: m[1], user: { slug: `user/account-${m[1]}` } }];
}));

test('accounts are one person by a shared profile or a confirmed group, never by a matching name', () => {
  const { folded, ghostsOf } = aliasMap({ 1: 'user/abcd1234', 2: 'user/abcd1234', 8: null, 9: 'user/other123' }, [['2', '3']]);
  assert.deepEqual([[...folded], [...ghostsOf]], [[['2', '1'], ['3', '1']], [['1', ['2', '3']]]]);
  const entrants = [1, 2, 3, 8, 9].map((id) => ({ players: [person(folded.get(String(id)) ?? id)] }));
  assert.deepEqual(attendanceRanking([{ eventId: 1, tournamentId: 1, startAt: 100, entrants }]).map((each) => each.events), [1, 1, 1]);
});

test('reviewed guest groups fold to their established first id without merging Corey, CoreyIsHot or CGK', (t) => {
  const { root } = fixture(t);
  const { folded, ghostsOf } = loadPlayerAliases(root);
  const expected = {
    KingCoreyFTW: ['989934', '2568017', '2723056', '2982999', '3703656'],
    CGK: ['1696867', '2555360', '2949971', '3031009', '3043336', '3054716'],
    CoreyIsHot: ['3907470', '5568564'],
    Tone: ['1285997', '1706422', '3330677'], Samatron: ['1176894', '3320911'],
    magnumgunn3r: ['585248', '1735742'], SWISH: ['148134', '3118760'],
    Playmaker: ['2025333', '2091218'], ShockFire101: ['1997837', '5010722'],
    Dook: ['861679', '1652111'], Jank: ['14579', '4029828'],
    Jacy: ['4115776', '4281156', '4359792'], WoJo: ['2976929', '5039467'],
    DG: ['2450682', '3975956'], Vital: ['1693519', '3480773', '4392069', '4953334'], C: ['234080', '2649169'],
  };
  for (const [name, group] of Object.entries(expected)) assert.deepEqual(reviewed[name], group);
  for (const group of Object.values(reviewed)) {
    assert.equal(folded.has(group[0]), false);
    assert.deepEqual(ghostsOf.get(group[0]), group.slice(1));
    for (const id of group.slice(1)) assert.equal(folded.get(id), group[0]);
  }
  assert.notEqual(folded.get('5568564'), '989934');
  assert.notEqual(folded.get('3054716'), '989934');
  assert.equal(reviewed.Kabayeezy.length, 11);
  assert.equal(reviewed.MRW.length, 6);
});

test('exports profiles across registry series and merges only exact nonempty profile slugs', (t) => {
  const { root, write } = fixture(t);
  write('research/first/player-slugs.json', {
    10: 'user/shared', 11: null, 12: 'user/corey', 13: 'user/corey-hot', 14: 'user/kept', 16: {},
  });
  write('research/second/player-slugs.json', { 20: 'user/shared', 21: null, 22: 'user/another', 14: null, 15: '', bad: 'user/shared' });
  const { profiles, folded } = loadPlayerAliases(root);
  assert.deepEqual(profiles, {
    10: 'user/shared', 11: null, 12: 'user/corey', 13: 'user/corey-hot', 14: 'user/kept', 20: 'user/shared', 21: null,
    22: 'user/another',
  });
  assert.equal(folded.get('20'), '10');
  for (const id of ['11', '12', '13', '14', '15', '16', '21', '22', 'bad']) assert.equal(folded.has(id), false);
});

test('failed batches leave earlier checkpoints resumable without marking unknown profiles as guests', async (t) => {
  const { root, write, read } = fixture(t);
  write('research/first/attendance-ultimate.json', attendance(...Array.from({ length: 21 }, (_, i) => i + 1)));
  const { api, requests } = fakeApi((text, count) => count === 2 ? {} : reply(text));
  await assert.rejects(backfillSlugs(root, { api }), /missing player response for 21/);
  assert.equal(Object.keys(read('research/first/player-slugs.json')).length, 20);
  assert.deepEqual(backfillPlan(root).missing, ['21']);
  await backfillSlugs(root, { api });
  assert.equal(requests.length, 3);
  assert.equal([...requests[2].matchAll(/: player\(/g)].length, 1);
  assert.equal(read('research/first/player-slugs.json')[21], 'user/account-21');
});

const entered = (eventId, ...people) => ({ eventId, entrants: people.map(([id, tag]) => ({ name: tag, players: [{ id, tag }] })) });

test('guests with one name fold together, or into the account they played most on', () => {
  const profiles = { 1: 'user/main', 2: 'user/other', 3: null, 4: null, 5: null, 6: null };
  const guessed = guessGuests([[
    entered(10, [1, 'Dino'], [6, 'Alone']), entered(11, [1, 'Dino'], [2, 'Dino!!']), entered(12, [3, 'DINO']), entered(13, [4, 'dino']),
    entered(14, [5, 'Sir']), entered(15, [7, 'Sir']),
  ]], { profiles: { ...profiles, 7: null } });
  assert.equal(guessed.get('3'), '1');
  assert.equal(guessed.get('4'), '1');
  assert.equal(guessed.get('7'), '5');
  // two real accounts sharing a name stay two people, and the oldest guest keeps its id
  assert.equal(guessed.has('1'), false);
  assert.equal(guessed.has('2'), false);
  assert.equal(guessed.has('5'), false);
  assert.equal(guessed.has('6'), false);
});

test('accounts checked as one person merge and keep their name, and ones that failed the check stay apart', () => {
  const ids = Object.values(reviewed).flat();
  // start.gg shows them on one day at different tournaments, or their profiles list different states
  for (const id of ['806441', '1428028', '3661659', '1127634', '1203489', '3173673', '3980868']) assert.equal(ids.includes(id), false, id);
  // common first names, and a name proven to be two people by a shared bracket
  for (const id of ['1720800', '2003294', '2269469', '26447', '1723234', '1891889', '1154930', '1554621', '1307871', '3006994'])
    assert.equal(ids.includes(id), false, id);
  for (const name of ['lucipawz', 'Tomodachi Wife', 'Szadubiii', 'Rinn', 'Exho', 'Uddin']) assert.ok(reviewed[name]?.length >= 2, name);
  // typos and the same guest in both series join, and a near-miss that start.gg shows as two people doesn't
  const together = (...group) => Object.values(reviewed).some((list) => group.every((id) => list.includes(id)));
  for (const pair of [
    ['1513480', '1706413'], ['3208968', '3648910'], ['4968016', '5597541'], ['1256102', '1328115'],
    ['4240984', '4384886'],
  ])
    assert.ok(together(...pair), pair.join('+'));
  for (const pair of [
    ['2460007', '3728791'], ['226686', '1085224'], ['1633523', '4955361'], ['1990254', '1569873'],
    ['2197843', '2428334'],
  ])
    assert.ok(!together(...pair), pair.join('+'));
  for (const page of [`${UB}/index.html`, `${MNSB}/index.html`]) {
    const html = readPage(page);
    const start = html.indexOf('id="attended-tbl"');
    const table = html.slice(start, html.indexOf('</table>', start));
    // a merged account's longer tag must not rename the person
    assert.doesNotMatch(table, />(Liakk at home|Welcome2TheYungle|Wormy|Tommy D)</, page);
    assert.match(table, /<td>lucipawz \/ Liakk \/ Liakk at home<\/td>/, page);
    assert.match(table, /<td>Jacy \/ Wormy<\/td>/, page);
  }
});

test('a guest joins an account that entered under their name, even after it changed its tag', () => {
  const profiles = { 1: 'user/renamed', 2: null, 3: null, 4: 'user/other', 5: null };
  const row = (eventId, id, tag, name) => ({ eventId, entrants: [{ name, players: [{ id, tag }] }] });
  const guessed = guessGuests(
    [
      [
        row(10, 1, 'BlxckGnarly', '716 | DJ Sean'),
        row(11, 2, 'DJSean', 'DJSean'),
        // beside that account in one bracket, it's someone else
        {
          eventId: 12,
          entrants: [
            { name: 'Old Name', players: [{ id: 4, tag: 'New Name' }] },
            { name: 'Old Name', players: [{ id: 3, tag: 'Old Name' }] },
          ],
        },
        // a team's name says nothing about either player
        {
          eventId: 13,
          entrants: [
            {
              name: 'Duo',
              players: [{ id: 1, tag: 'BlxckGnarly' }, { id: 4, tag: 'New Name' }],
            },
          ],
        },
        row(14, 5, 'Duo', 'Duo'),
      ],
    ],
    { profiles },
  );
  assert.equal(guessed.get('2'), '1');
  assert.equal(guessed.has('3'), false);
  assert.equal(guessed.has('5'), false);
});

test('a name guess never merges two people in one bracket, placeholders, or across series', () => {
  const profiles = { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null, 8: 'user/real' };
  const sameBracket = guessGuests([[entered(10, [1, 'Sam'], [2, 'Sam'])]], { profiles });
  assert.equal(sameBracket.size, 0);
  // a third guest can still join either of them
  assert.equal(guessGuests([[entered(10, [1, 'Sam'], [2, 'Sam']), entered(11, [3, 'Sam'])]], { profiles }).get('3'), '1');
  assert.equal(guessGuests([[entered(10, [4, 'Deleted User']), entered(11, [5, 'Deleted User'])]], { profiles }).size, 0);
  assert.equal(guessGuests([[entered(10, [6, 'Mike'])], [entered(11, [7, 'Mike'])]], { profiles }).size, 0);
  // a guest beside the account with its name in one bracket is someone else
  assert.equal(guessGuests([[entered(10, [8, 'Rex'], [1, 'Rex'])]], { profiles }).size, 0);
  // a player whose account nobody has looked up yet isn't treated as a guest
  assert.equal(guessGuests([[entered(10, [90, 'New']), entered(11, [91, 'New'])]], { profiles }).size, 0);
});

test('a merged person links to the account they use most, not the oldest id the merge keeps', (t) => {
  const { root, write } = fixture(t);
  write('research/first/player-slugs.json', { 234080: 'user/rare', 2649169: 'user/main' });
  write('research/first/attendance-ultimate.json', [entered(10, [2649169, 'C']), entered(11, [2649169, 'C']), entered(12, [234080, 'C'])]);
  const { folded, mainProfiles, profiles } = loadPlayerIdentities(root);
  assert.equal(folded.get('2649169'), '234080');
  assert.equal(mainProfiles.get('234080'), 'user/main');
  // each account still knows its own page, for the popup that chooses between them
  assert.equal(profiles['234080'], 'user/rare');
});

test('a merged person goes by the current tag of the account they use most', (t) => {
  const { root, write } = fixture(t);
  write('research/first/player-slugs.json', { 234080: 'user/rare', 2649169: 'user/main' });
  write('research/first/attendance-ultimate.json', [
    // the lists aren't in date order, and the other account was the last one they used
    { ...entered(12, [2649169, 'C now']), startAt: 3 }, { ...entered(10, [2649169, 'C before']), startAt: 1 },
    { ...entered(11, [2649169, 'C before']), startAt: 2 }, { ...entered(13, [234080, 'Long alt name']), startAt: 4 },
  ]);
  assert.equal(loadPlayerIdentities(root).mainNames.get('234080'), 'C now');
});

test('an owner-confirmed group takes guests in and never moves, and ghostsOf stays the certain merges', (t) => {
  const { root, write } = fixture(t);
  write('research/first/player-slugs.json', { 1176894: 'user/sama', 3320911: null, 500: null, 600: null });
  write('research/first/attendance-ultimate.json', [
    entered(10, [1176894, 'Samatron']), entered(11, [500, 'Samatron']), entered(12, [600, 'Lone']),
  ]);
  const { folded, guessed, ghostsOf } = loadPlayerIdentities(root);
  assert.equal(guessed.get('500'), '1176894');
  assert.equal(folded.get('500'), '1176894');
  assert.equal(folded.get('3320911'), '1176894');
  assert.equal(guessed.has('600'), false);
  assert.ok(!ghostsOf.get('1176894').includes('500'));
  assert.equal(loadPlayerAliases(root).folded.has('500'), false);
});
