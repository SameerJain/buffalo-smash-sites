// who plays which characters, and how much of what was played has its characters reported
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { charHead } from '../../series/page/page.mjs';
import { charUsers, matchupMatrix, wilson } from '../../series/stats/characters.mjs';
import { ROSTERS } from '../../series/stats/rosters.mjs';

const person = (id) => ({ id, tag: `P${id}` });
const game = (setId, more) => ({ setId, wChar: 'Fox', lChar: 'Mario', wPlayers: [person(1)], lPlayers: [person(2)], ...more });
const met = (wChar, lChar) => ({ wChar, lChar });

test('the matchup matrix has both sides of every game with two characters reported, and a mirror is always even', () => {
  const { chars, cells } = matchupMatrix([
    met('Fox', 'Falco'), met('Fox', 'Falco'), met('Falco', 'Fox'), met('Fox', 'Fox'), met('Marth', 'Fox'),
    // one side alone says nothing, not even about how much it was played
    met('Marth'), met(undefined, 'Falco'), met('Solo', ''),
    // a random pick isn't a character
    met('Random Character', 'Fox'), met('Fox', 'Random Character'),
  ], { minGames: 1 });
  assert.deepEqual(chars, ['Fox', 'Falco', 'Marth']);
  assert.deepEqual(cells.Fox, {
    Falco: { games: 3, wins: 2, winrate: 2 / 3 }, Fox: { games: 2, wins: 1, winrate: 0.5 }, Marth: { games: 1, wins: 0, winrate: 0 },
  });
  assert.deepEqual(cells.Falco.Fox, { games: 3, wins: 1, winrate: 1 / 3 });
});

test('the matrix takes the most played few, or everyone with enough games', () => {
  const games = [met('Fox', 'Falco'), met('Fox', 'Falco'), met('Fox', 'Falco'), met('Marth', 'Fox')];
  assert.deepEqual(
    [2, { minGames: 3 }, { minGames: 4 }].map((limit) => matchupMatrix(games, limit).chars),
    [['Fox', 'Falco'], ['Fox', 'Falco'], ['Fox']],
  );
});

test('a character\'s players count once each, and a few wins in a row are still a guess', () => {
  assert.deepEqual(charUsers([game(1), game(2), game(3, { wPlayers: [person(3)] })]), { Fox: 2, Mario: 1 });
  const { low, high } = wilson(3, 3);
  assert.ok(low < 0.5 && high === 1);
});

test('every character on a roster has its game\'s icon, and an unknown one stays plain text', () => {
  for (const [name, roster] of Object.entries(ROSTERS)) {
    assert.equal(new Set(roster).size, roster.length, name);
    for (const character of roster) {
      const [, file] = charHead(name, character).match(/src="images\/chars\/([^"]+)"/) ?? assert.fail(`${name}: ${character}`);
      assert.ok(existsSync(`series/page/char-icons/${file}`), file);
    }
  }
  assert.notEqual(charHead('Ultimate', 'Fox'), charHead('Melee', 'Fox'));
  assert.equal(charHead('Ultimate', 'Nobody Here'), '');
  // every site carries a copy of each
  for (const file of readdirSync('series/page/char-icons')) assert.ok(statSync(`series/page/char-icons/${file}`).size < 40_000, file);
});
