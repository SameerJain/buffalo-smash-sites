// the SchuStats window: the pictures @SchuStats posted about Buffalo, kept here so the page needs nothing from X
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { schuWindow } from '../../series/page/schustats.mjs';
import { copyPhotos, windowBoxes } from '../../series/page/windows.mjs';
import { readJSON } from '../../series/shared/files.mjs';
import { BUILT, MNSB, readMarkup } from '../helpers/built-pages.js';
import { tempFolder } from '../helpers/temp-folder.js';

const SAVED = readJSON('series/data/monday-night-smashball/schustats.json');
const windowOf = (t, saved) => schuWindow({ dir: tempFolder(t, saved ? { 'schustats.json': saved } : {}) });

test('a site only gets the window when it has pictures, in their groups and newest first', (t) => {
  assert.deepEqual(windowOf(t), []);
  const html = windowBoxes(windowOf(t, {
    Rankings: [{ month: '2025-07', file: 'schu-1-1.webp' }, { month: '2026-12', file: 'schu-2-1.webp' }],
    'Player highlights': [{ month: '2026-11', file: 'schu-2-2.webp' }],
  }));
  const shown = [...html.matchAll(/<h3>(.+?)<|large"><img[^>]*>(.+?)</g)].map(([, heading, when]) => heading ?? when);
  assert.deepEqual(shown, ['Rankings', 'December 2026', 'July 2025', 'Player highlights', 'November 2026']);
});

test('a press on a picture opens it large, and the site gets the file', (t) => {
  const windows = windowOf(t, { Rankings: [{ month: '2026-01', file: 'schu-1-1.webp' }] });
  const html = windowBoxes(windows);
  assert.match(html, /<button popovertarget="schu-1-1" [^>]*><img src="photos\/schu-1-1\.webp" alt="Rankings, January 2026" loading="lazy">/);
  assert.match(html, /<div popover [^>]*id="schu-1-1"[^>]*>.*<img src="photos\/schu-1-1\.webp" alt="Rankings, January 2026" loading="lazy">/);
  const root = tempFolder(t, { 'saved/schu-1-1.webp': 'picture' });
  copyPhotos({ out: path.join(root, 'site'), cfg: { windows } }, path.join(root, 'saved'));
  assert.ok(existsSync(path.join(root, 'site/photos/schu-1-1.webp')));
});

test('every saved picture is there, once, with one a month in each group', () => {
  const pictures = Object.values(SAVED).flat();
  assert.equal(new Set(pictures.map(({ file }) => file)).size, pictures.length);
  for (const { month, file } of pictures) {
    assert.match(month, /^\d{4}-(0[1-9]|1[0-2])$/);
    assert.ok(existsSync(`series/data/photos/${file}`), file);
  }
  for (const [heading, group] of Object.entries(SAVED)) assert.equal(new Set(group.map(({ month }) => month)).size, group.length, heading);
});

test('only the Monday Night SmashBall pages have it, with every picture', () => {
  for (const file of BUILT) {
    const page = readMarkup(file);
    const here = file.startsWith(MNSB);
    assert.equal(page.includes('<button popovertarget="schustats">SchuStats</button>'), here, file);
    if (here) for (const each of Object.values(SAVED).flat()) assert.ok(page.includes(`photos/${each.file}`), `${file} ${each.file}`);
  }
});
