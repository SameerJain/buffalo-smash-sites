// the Clips window: which links it takes, what a page is allowed to load for it, and going between clips
import assert from 'node:assert/strict';
import test from 'node:test';
import CLIPS from '../../series/configs/clips.mjs';
import { playClips } from '../../series/page/browser/clips.mjs';
import { clipsBox, clipsFor, playable } from '../../series/page/clips.mjs';
import { readRegistry } from '../../series/shared/files.mjs';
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
  for (const url of bad) assert.throws(() => play(url), /can't play "A clip"/, url);
});

test('every clip saved for a site can be played, and none is there twice', () => {
  for (const [slug, clips] of Object.entries(CLIPS)) {
    assert.equal(clipsFor(slug, readRegistry()[slug].url).length, clips.length);
    assert.equal(new Set(clips.map(({ url }) => url)).size, clips.length, slug);
  }
});

test('every built page can load the clip players and no other frame', () => {
  for (const file of BUILT) {
    const html = readPage(file);
    assert.match(html, /<button id="clips-open">/, file);
    assert.equal(html.match(/frame-src ([^;"]*)/)[1], 'https://clips.twitch.tv https://twitter.com https://platform.twitter.com', file);
  }
});

test('nothing loads until the window opens, the arrows go around, the list picks one, and closing stops the clip', () => {
  const clips = ['a', 'b', 'c'].map((id) => playable({ title: `Clip ${id}`, url: `https://www.twitch.tv/x/clip/${id}` }, 'x.test'));
  const { document, window } = fakePage(clipsBox(clips));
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
  byId('clip-list').querySelectorAll('button')[2].click();
  assert.equal(playing(), 'c');
  assert.deepEqual(byId('clip-list').querySelectorAll('button').map((button) => button.getAttribute('aria-current')), ['false', 'false', 'true']);
  byId('clips').dispatch('close');
  assert.equal(playing(), '');
  // a site with no clips has no button
  assert.equal(clipsBox([]), '');
});
