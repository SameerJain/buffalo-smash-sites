import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import test from 'node:test';

// house rules a reviewer would otherwise have to remember, checked here so CI catches a break. each one looks for a single name or
// address, so laying a file out differently can't trip it
const filesIn = (...patterns) => globSync(patterns).map((file) => file.replaceAll('\\', '/')).sort();
const mentions = (name, files) => files.filter((file) => readFileSync(file, 'utf8').includes(name));

test('all start.gg API traffic goes through src/startgg/queue.js', () => {
  // the refresh only looks the address up, to see if the laptop's wifi is back
  assert.deepEqual(mentions('api.start.gg', filesIn('src/**/*.js', 'series/**/*.mjs')), ['series/refresh.mjs', 'src/startgg/queue.js']);
});

test('src/format.js stays dependency-free so a browser can load it directly', () => {
  assert.doesNotMatch(readFileSync('src/format.js', 'utf8'), /^\s*(import|export\b.*\bfrom)\b/m);
});

test('no lint or type-check suppression comments exist in source files', () => {
  const files = filesIn('src/**/*.js', 'series/**/*.mjs', 'scripts/*.js');
  for (const comment of ['@ts-ignore', '@ts-expect-error', '@ts-nocheck', 'eslint-disable', 'oxlint-disable', 'biome-ignore']) {
    assert.deepEqual(mentions(comment, files), [], comment);
  }
});

test('live secrets and private location data are never tracked in git', () => {
  const tracked = execFileSync('git', ['ls-files', '.env', 'series/data/player-locations.json'], { encoding: 'utf8' }).trim();
  assert.equal(tracked, '', `sensitive file tracked in git: ${tracked}`);
});
