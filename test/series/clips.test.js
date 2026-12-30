// the Clips window: which links it takes, what a page is allowed to load for it, and going between clips
import assert from 'node:assert/strict';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { encode, main } from '../../series/clips.mjs';
import { playClips } from '../../series/page/browser/clips.mjs';
import { clipsBox, clipsButton, clipsFor, copyVideos, playable } from '../../series/page/clips.mjs';
import { clipsOf, VIDEOS, withClips } from '../../series/shared/clip-db.mjs';
import { readRegistry } from '../../series/shared/files.mjs';
import { BUILT, readPage } from '../helpers/built-pages.js';
import { fakePage } from '../helpers/fake-page.js';
import { tempFolder } from '../helpers/temp-folder.js';

test('a clip link plays from its own site, and anything else stops the build', () => {
  const play = (url) => playable({ title: 'A clip', url }, 'ub-smash.vercel.app');
  const twitch = new URL(play('https://www.twitch.tv/some_one/clip/Good-Clip_1').src);
  assert.equal(twitch.origin + twitch.pathname, 'https://clips.twitch.tv/embed');
  assert.equal(twitch.searchParams.get('clip'), 'Good-Clip_1');
  assert.deepEqual(twitch.searchParams.getAll('parent'), ['ub-smash.vercel.app', 'localhost']);
  assert.equal(play('https://x.com/some_one/status/12').src, 'https://twitter.com/i/videos/tweet/12');
  const bad = [
    'https://www.twitch.tv/some_one', 'https://evil.example/www.twitch.tv/a/clip/b', 'javascript:alert(1)',
    'https://www.twitch.tv/a/clip/b&parent=evil.example', 'https://x.com/a/status/12"onload=',
  ];
  for (const url of bad) assert.throws(() => play(url), /can't play/, url);
});

const twitch = (id) => `https://www.twitch.tv/x/clip/${id}`;
const row = (id, more = {}) => ({ title: `Clip ${id}`, url: twitch(id), video: null, views: 0, place: 'normal', found_by: 'hand', ...more });

test('clips go first ones, then Twitch by views with our videos in between, last ones, then X, and hidden ones never show', () => {
  const rows = [
    row('late', { place: 'last', views: 99 }), row('gone', { place: 'hidden', views: 99 }), row('low', { views: 1 }), row('high', { views: 5 }),
    row('', { url: 'https://x.com/a/status/1' }), row('', { url: null, video: 'one.mp4' }), row('two', { video: 'two.mp4' }),
    row('', { url: null, video: 'three.mp4' }), row('opener', { place: 'first' }),
  ];
  assert.deepEqual(clipsFor('https://x.test', rows).map(({ video, url }) => video ?? url.split('/').at(-1)),
    ['opener', 'high', 'clips/one.mp4', 'low', 'clips/two.mp4', 'clips/three.mp4', 'late', '1']);
  assert.deepEqual(clipsFor(undefined, []), []);
});

test('only the 32 most viewed of the ones the refresh found show, and one added by hand never gets pushed out', () => {
  const found = Array.from({ length: 40 }, (_, i) => row(i, { views: 40 - i, found_by: 'refresh' }));
  const urls = clipsFor(undefined, [...found, row('mine')]).map(({ url }) => url);
  assert.deepEqual(urls, [...found.slice(0, 32).map(({ url }) => url), twitch('mine')]);
});

test('every clip in the database plays, with its video saved', () => {
  for (const [slug, { url }] of Object.entries(readRegistry())) {
    const rows = withClips((db) => clipsOf(db, slug));
    assert.ok(clipsFor(url, rows).length, slug);
    for (const { video } of rows) if (video) assert.ok(existsSync(path.join(VIDEOS, video)), `${slug} ${video}`);
  }
});

test('the clips command adds a link or a video once, and moves or hides one', (t) => {
  const root = tempFolder(t, { 'raw.mov': 'a recording', 'data/keep.txt': '' });
  const registry = { mine: {} }, said = [];
  const run = (...args) => main(args, {
    folder: path.join(root, 'data/clips'), registry, file: path.join(root, 'clips.db'), log: (line) => said.push(line), make: (from, to) => writeFileSync(to, 'made'),
  });
  const video = path.join(root, 'raw.mov');
  run('add', 'mine', video, '--title', 'Big hit');
  run('add', 'mine', twitch('a'));
  assert.throws(() => run('add', 'mine', video), /already there, as number 1/);
  assert.throws(() => run('add', 'mine', twitch('a')), /already there, as number 2/);
  assert.throws(() => run('add', 'mine', 'https://evil.example/clip'), /can't play/);
  assert.throws(() => run('add', 'other', twitch('b')), /series is one of mine/);
  assert.throws(() => run('wat'), /say list/);
  assert.throws(() => run('hidden', '9'), /no clip number 9/);
  run('hidden', '2');
  said.length = 0;
  run('list');
  const [file] = readdirSync(path.join(root, 'data/clips'));
  assert.match(file, /^[0-9a-f]{16}\.mp4$/);
  assert.deepEqual(said, [`1  mine  normal  Big hit  ${file}`, `2  mine  hidden  (no title)  ${twitch('a')}`]);
  run('list', 'mine');
  assert.throws(() => encode('a', 'b', () => ({ status: 1 })), /couldn't turn a/);
  assert.throws(() => encode('a', 'b', () => ({ error: new Error('no ffmpeg') })), /no ffmpeg/);
  encode('a', 'b', () => ({ status: 0 }));
});

test('a built site gets the videos it shows and loses the ones it stopped showing', (t) => {
  const root = tempFolder(t, { 'data/clips/a.mp4': 'a', 'data/clips/b.mp4': 'b', 'site/clips/old.mp4': 'old' });
  const copy = (...names) => copyVideos({ out: path.join(root, 'site'), clips: [{ src: 'https://x.test' }, ...names.map((name) => ({ video: `clips/${name}` }))] }, path.join(root, 'data/clips'));
  copy('a.mp4', 'b.mp4');
  copy('b.mp4');
  assert.deepEqual(readdirSync(path.join(root, 'site/clips')), ['b.mp4']);
});

test('every built page can load the clip players and no other frame', () => {
  for (const file of BUILT) {
    const html = readPage(file);
    assert.match(html, /<button id="clips-open">/, file);
    assert.equal(html.match(/frame-src ([^;"]*)/)[1], 'https://clips.twitch.tv https://twitter.com https://platform.twitter.com', file);
    assert.match(html, /media-src 'self'/, file);
  }
});

test('nothing loads until the window opens, the arrows go around, and closing stops the clip', () => {
  const clips = ['a', 'b', 'c'].map((id) => playable({ title: `Clip ${id}`, url: `https://www.twitch.tv/x/clip/${id}` }, 'x.test'));
  const { document, window } = fakePage(clipsButton(clips) + clipsBox(clips));
  const byId = (id) => document.getElementById(id);
  const playing = () => byId('clip-player').children.map((frame) => new URL(frame.getAttribute('src')).searchParams.get('clip')).join();
  playClips(document, window, clips);
  assert.equal(playing(), '');
  byId('clips-open').click();
  assert.ok(byId('clips').open);
  assert.equal(playing(), 'a');
  byId('clip-back').click();
  assert.deepEqual([playing(), byId('clip-title').textContent, byId('clip-count').textContent], ['c', 'Clip c', '3 of 3']);
  assert.equal(byId('clip-link').getAttribute('href'), clips[2].url);
  byId('clip-next').click();
  assert.equal(playing(), 'a');
  byId('clips').dispatch('keydown', { key: 'ArrowRight' });
  assert.equal(playing(), 'b');
  byId('clips').dispatch('close');
  assert.equal(playing(), '');
  // a site with no clips has no button
  assert.equal(clipsButton([]) + clipsBox([]), '');
});

test('the player loads once someone goes for the button, and the next X clip is ready before it is asked for', () => {
  const clips = ['https://www.twitch.tv/x/clip/a', 'https://x.com/a/status/1', 'https://x.com/a/status/2'].map((url) => playable({ url }, 'x.test'));
  const { document, window } = fakePage(clipsButton(clips) + clipsBox(clips));
  const byId = (id) => document.getElementById(id);
  const frames = () => byId('clip-player').children.map((frame) => [frame.getAttribute('src').match(/clip=a.*(autoplay=\w+)|\d$/)?.at(1) ?? frame.getAttribute('src').at(-1), frame.getAttribute('class') ?? '']);
  playClips(document, window, clips);
  byId('clips-open').dispatch('pointerenter');
  byId('clips-open').dispatch('focus');
  // it can't start talking before the window's open
  assert.deepEqual(frames(), [['autoplay=false', 'ahead']]);
  byId('clips-open').click();
  assert.deepEqual(frames(), [['autoplay=true', ''], ['1', 'ahead']]);
  const [, next] = byId('clip-player').children;
  byId('clip-next').click();
  assert.equal(byId('clip-player').children[0], next);
  assert.deepEqual(frames(), [['1', ''], ['2', 'ahead']]);
});

test('our own videos play right away, load one ahead, and only link out when they have somewhere to go', () => {
  const clips = [{ video: 'a.mp4' }, { video: 'b.mp4', url: twitch('b'), title: 'B' }].map((clip) => playable(clip, 'x.test'));
  const { document, window } = fakePage(clipsButton(clips) + clipsBox(clips));
  const byId = (id) => document.getElementById(id), started = [];
  const make = document.createElement.bind(document);
  document.createElement = (tag) => Object.assign(make(tag), {
    play() {
      started.push(this.getAttribute('src'));
      return Promise.reject(new Error('not allowed'));
    },
  });
  playClips(document, window, clips);
  byId('clips-open').dispatch('pointerenter');
  assert.deepEqual(started, []);
  byId('clips-open').click();
  assert.deepEqual(started, ['clips/a.mp4']);
  assert.ok(byId('clip-link').hidden);
  const [, ahead] = byId('clip-player').children;
  assert.deepEqual([ahead.tagName, ahead.getAttribute('src')], ['VIDEO', 'clips/b.mp4']);
  byId('clip-next').click();
  assert.equal(byId('clip-player').children[0], ahead);
  assert.deepEqual(started, ['clips/a.mp4', 'clips/b.mp4']);
  assert.deepEqual([byId('clip-link').hidden, byId('clip-link').textContent], [false, 'Watch on Twitch']);
});
