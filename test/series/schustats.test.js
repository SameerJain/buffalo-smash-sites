// the SchuStats window: the posts @SchuStats made about Buffalo, kept as text and pictures so the page needs nothing from X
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
const post = (id, date, more) => ({ id, date, text: 'Buffalo', pictures: [{ file: `schu-${id}-1.webp`, about: 'Rankings' }], ...more });
const opens = (key, value) => (key === 'e:7' ? `<button data-k="${key}">${value}</button>` : value);
const windowOf = (t, posts) => schuWindow({ dir: tempFolder(t, posts ? { 'schustats.json': posts } : {}), opens });

test('a site only gets the window when it has posts, newest first, with a link to each', (t) => {
  assert.deepEqual(windowOf(t), []);
  const html = windowBoxes(windowOf(t, [post('1', '2025-07-16'), post('2', '2026-12-14')]));
  assert.ok(html.indexOf('December 14, 2026') < html.indexOf('July 16, 2025'));
  for (const id of ['1', '2']) assert.ok(html.includes(`href="https://x.com/SchuStats/status/${id}"`), id);
});

test("a post's words can't be html, and a name opens the player's popup only on a page that has it", (t) => {
  const says = (player) => windowBoxes(windowOf(t, [post('1', '2026-01-01', { text: '<b>hi</b>, it goes to Ann <3!', player })]));
  assert.ok(says().includes('&lt;b&gt;hi&lt;/b&gt;, it goes to Ann &lt;3!'));
  assert.ok(says({ name: 'Ann', id: 8 }).includes('it goes to Ann &lt;3!'));
  // the popup would open under this window, so the same press closes it
  assert.match(says({ name: 'Ann', id: 7 }), /it goes to <button popovertarget="schustats" popovertargetaction="hide" data-k="e:7">Ann<\/button> &lt;3!/);
});

test('a press on a picture opens it large, and the site gets the file', (t) => {
  const windows = windowOf(t, [post('1', '2026-01-01')]);
  const html = windowBoxes(windows);
  assert.match(html, /<button popovertarget="schu-1-1" [^>]*><img src="photos\/schu-1-1\.webp" alt="Rankings" loading="lazy">/);
  assert.match(html, /<div popover [^>]*id="schu-1-1"[^>]*>.*<img src="photos\/schu-1-1\.webp" alt="Rankings" loading="lazy">/);
  const root = tempFolder(t, { 'saved/schu-1-1.webp': 'picture' });
  copyPhotos({ out: path.join(root, 'site'), cfg: { windows } }, path.join(root, 'saved'));
  assert.ok(existsSync(path.join(root, 'site/photos/schu-1-1.webp')));
});

test('every saved post has its pictures, and says the name that opens a popup', () => {
  assert.equal(new Set(SAVED.map(({ id }) => id)).size, SAVED.length);
  for (const { id, date, text, player, pictures } of SAVED) {
    assert.match(id, /^\d+$/);
    assert.match(date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(!player || text.includes(`goes to ${player.name}`), `${date} ${player?.name}`);
    assert.ok(pictures.length, date);
    for (const { file, about } of pictures) assert.ok(about && existsSync(`series/data/photos/${file}`), file);
  }
});

test('only the Monday Night SmashBall pages have it, with every post', () => {
  for (const file of BUILT) {
    const page = readMarkup(file);
    const here = file.startsWith(MNSB);
    assert.equal(page.includes('<button popovertarget="schustats">SchuStats</button>'), here, file);
    if (here) for (const { id } of SAVED) assert.ok(page.includes(`https://x.com/SchuStats/status/${id}`), `${file} ${id}`);
  }
});