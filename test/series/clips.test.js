// the Clips window: which links it takes, what a page is allowed to load for it, and going between clips
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import PICKS from '../../series/configs/clips.mjs';
import { playClips } from '../../series/page/browser/clips.mjs';
import { clipsBox, clipsButton, clipsFor, playable } from '../../series/page/clips.mjs';
import { CLIPS_FILE, readJSON, readRegistry, ROOT } from '../../series/shared/files.mjs';
import { BUILT, readPage } from '../helpers/built-pages.js';
import { fakePage } from '../helpers/fake-page.js';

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

const saved = (count) => Array.from({ length: count }, (_, i) => ({ title: `Clip ${i}`, url: `https://www.twitch.tv/x/clip/${i}`, views: count - i }));

test('a site has at most 32 clips: the first ones, the most viewed on Twitch, then the ones picked by hand, with none there twice', () => {
  for (const [slug, { first, picked }] of Object.entries(PICKS)) {
    const clips = clipsFor(slug, 'https://x.test', saved(40));
    assert.equal(clips.length, 32, slug);
    assert.deepEqual(clips.map(({ url }) => url), [...first, ...saved(32 - first.length - picked.length), ...picked].map(({ url }) => url), slug);
    const { researchDir, url } = readRegistry()[slug];
    const own = clipsFor(slug, url, readJSON(path.join(ROOT, researchDir, CLIPS_FILE), []));
    assert.equal(new Set(own.map((clip) => clip.url)).size, own.length, slug);
  }
  assert.deepEqual(clipsFor('a-new-site', undefined), []);
});

test('a clip on the last list goes after the other Twitch ones, and a hidden one never shows', () => {
  const [late] = PICKS['ub-smash-royale'].last, [hidden] = PICKS['monday-night-smashball'].hide;
  const urlsOf = (slug, url) => clipsFor(slug, undefined, [{ title: 'Top', url, views: 99 }, ...saved(2)]).map((clip) => clip.url);
  assert.equal(urlsOf('ub-smash-royale', late).indexOf(late), 2);
  // one that's first isn't there again among the most viewed
  const [{ url: opener }] = PICKS['monday-night-smashball'].first;
  const clips = urlsOf('monday-night-smashball', opener);
  assert.deepEqual([clips.indexOf(opener), clips.lastIndexOf(opener)], [0, 0]);
  assert.ok(!urlsOf('monday-night-smashball', hidden).includes(hidden));
});

test('every built page can load the clip players and no other frame', () => {
  for (const file of BUILT) {
    const html = readPage(file);
    assert.match(html, /<button id="clips-open">/, file);
    assert.equal(html.match(/frame-src ([^;"]*)/)[1], 'https://clips.twitch.tv https://twitter.com https://platform.twitter.com', file);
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
