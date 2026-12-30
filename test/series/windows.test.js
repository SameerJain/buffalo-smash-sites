// the windows behind the buttons at the top: what they print, the photos they need, and that every button opens one
import assert from 'node:assert/strict';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import mnsb from '../../series/configs/monday-night-smashball.mjs';
import ub from '../../series/configs/ub-smash-royale.mjs';
import { copyPhotos, windowBoxes, windowButtons } from '../../series/page/windows.mjs';
import { BUILT, MNSB, readMarkup, UB } from '../helpers/built-pages.js';
import { tempFolder } from '../helpers/temp-folder.js';

const SITES = [[UB, ub.windows], [MNSB, mnsb.windows]];
const photo = { file: 'a.webp', about: 'A <b>', by: 'Someone & co', from: 'X', url: 'https://x.com/a' };

test('a window prints each kind of part, with nothing in it able to be html', () => {
  const parts = [
    { heading: 'H <i>', text: ['one'], list: ['two'], links: [{ name: 'L', url: 'https://a.test/?a&"b', note: 'why' }, { name: 'M', url: 'm.html' }, { name: 'N', pic: { ...photo, file: 'n.webp' } }] },
    { stages: [{ name: 'Flat', pic: { ...photo, license: { name: 'CC0', url: 'https://cc.test/0' } } }, { name: 'Tall' }] },
    { ranks: [{ season: 'Fall', names: ['<s>', 'B'], from: 'a post' }, { season: 'Spring', names: ['C'], from: 'X', url: 'https://x.com/b' }] },
    { photos: [photo, { ...photo, license: { name: 'CC BY', url: 'https://cc.test/' } }] },
  ];
  const html = windowBoxes([{ id: 'w', button: 'W', title: 'T', parts }]);
  assert.doesNotMatch(html, /<i>|<s>|A <b>/);
  assert.match(html, /<li><a href="https:\/\/a\.test\/\?a&amp;&quot;b">L<\/a><small>why<\/small><\/li><li><a href="m\.html">M<\/a><\/li><li class="pictured"><img src="photos\/n\.webp" alt="" loading="lazy"><b>N<\/b><\/li>/);
  assert.doesNotMatch(html, /a post|x\.com\/b/);
  assert.match(html, /By Someone &amp; co, from <a href="https:\/\/x\.com\/a">X<\/a><\/small>.*, <a href="https:\/\/cc\.test\/">CC BY<\/a>/);
  // a small picture's maker isn't shown
  assert.doesNotMatch(windowBoxes([{ id: 'w', title: 'T', parts: parts.slice(0, 2) }]), /Someone|x\.com|CC0/);
  assert.deepEqual([windowBoxes(), windowButtons()], ['', '']);
});

test('every button at the top of a page opens a window that is there', () => {
  for (const [site, windows] of SITES) {
    for (const file of BUILT.filter((each) => each.startsWith(site))) {
      const page = readMarkup(file);
      for (const { id } of windows) {
        assert.equal(page.split(` id="${id}"`).length, 2, `${file} ${id}`);
        assert.ok(page.includes(`<button popovertarget="${id}">`), `${file} ${id}`);
      }
    }
  }
});

test('every link is https or a page of the site, and every photo says who made it and where it is from', () => {
  for (const [site, windows] of SITES) {
    const parts = windows.flatMap((each) => each.parts);
    for (const { url } of parts.flatMap(({ links = [], ranks = [], photos = [] }) => [...links, ...ranks, ...photos])) {
      if (url) assert.ok(url.startsWith('https://') || existsSync(`${site}/${url}`), url);
    }
    const pics = parts.flatMap(({ links = [], stages = [] }) => [...links, ...stages]).flatMap(({ name, pic }) => (pic ? [{ about: name, ...pic }] : []));
    // nothing on the page credits the small ones, so none can need it
    for (const { file, license } of pics) assert.equal(license, undefined, file);
    for (const { file, about, by, from, url } of [...parts.flatMap(({ photos = [] }) => photos), ...pics]) {
      assert.ok(about && by && from && url && existsSync(`${site}/photos/${file}`), file);
    }
  }
});

test('a build keeps only the photos its windows show', (t) => {
  const root = tempFolder(t, { 'saved/a.webp': 'a', 'saved/b.webp': 'b', 'site/photos/old.webp': 'old' });
  const out = path.join(root, 'site'), saved = path.join(root, 'saved');
  copyPhotos({ out, cfg: { windows: [{ parts: [{ photos: [photo] }, { links: [{ name: 'B', pic: { file: 'b.webp' } }, { name: 'C' }] }] }] } }, saved);
  assert.deepEqual(readdirSync(path.join(out, 'photos')), ['a.webp', 'b.webp']);
  writeFileSync(path.join(saved, 'a.webp'), 'new');
  copyPhotos({ out, cfg: {} }, saved);
  assert.deepEqual(readdirSync(path.join(out, 'photos')), []);
});
