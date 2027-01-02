// finding a series' clips on Twitch, with a fake Twitch
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { saveClips } from '../../series/scrape/clips.mjs';
import { addClip, clipsOf, withClips } from '../../series/shared/clip-db.mjs';
import { tempFolder } from '../helpers/temp-folder.js';

const CFG = { social: { links: { Twitch: { One: 'https://www.twitch.tv/One', two: 'https://www.twitch.tv/two' } } } };
const at = (dir) => path.join(dir, 'clips.db');
const savedIn = (dir) => withClips((db) => clipsOf(db, 'mine'), at(dir)).map(({ title, url, views }) => ({ title, url, views }));
const env = { TWITCH_CLIENT_ID: 'id', TWITCH_CLIENT_SECRET: 'hush' };
// 7pm in Buffalo on November 3
const night = { id: 1, startAt: Date.parse('2026-11-03T19:00:00-05:00') / 1000 };
const clip = (id, views, at, game = '504461') => ({ id, title: id, view_count: views, created_at: at, game_id: game });

// pages is each channel's clips, a page at a time
const fakeTwitch = (pages, asked = []) => async (url, { headers } = {}) => {
  const { pathname, searchParams } = new URL(url);
  asked.push(pathname);
  const answer = (body) => ({ ok: true, json: async () => body });
  if (pathname === '/oauth2/token') return answer({ access_token: 'token' });
  assert.deepEqual(headers, { Authorization: 'Bearer token', 'Client-Id': 'id' });
  if (pathname === '/helix/users') return answer({ data: searchParams.getAll('login').map((login) => ({ id: login, login })) });
  const page = Number(searchParams.get('after') ?? 0), list = pages[searchParams.get('broadcaster_id')] ?? [];
  return answer({ data: list[page] ?? [], pagination: list[page + 1] ? { cursor: String(page + 1) } : {} });
};

test('it saves the Smash clips from event days and the day after, most viewed first, from every page and channel', async (t) => {
  const dir = tempFolder(t, { 'tournaments.json': [night] });
  const ask = fakeTwitch({
    one: [
      [clip('late', 5, '2026-11-04T04:30:00Z'), clip('other-game', 90, '2026-11-04T01:00:00Z', '1')],
      [clip('next-day', 8, '2026-11-04T18:00:00Z'), clip('days-later', 70, '2026-11-06T18:00:00Z')],
    ],
    two: [[clip('melee', 6, '2026-11-04T01:00:00Z', '16282'), clip('before', 60, '2026-11-03T02:00:00Z')]],
  });
  assert.match(await saveClips('mine', dir, CFG, { file: at(dir), env, ask }), /^3 /);
  assert.deepEqual(savedIn(dir), [
    { title: 'next-day', url: 'https://www.twitch.tv/one/clip/next-day', views: 8 },
    { title: 'melee', url: 'https://www.twitch.tv/two/clip/melee', views: 6 },
    { title: 'late', url: 'https://www.twitch.tv/one/clip/late', views: 5 },
  ]);
});

test('when several people clip the same moment, only the most viewed one stays', async (t) => {
  const dir = tempFolder(t, { 'tournaments.json': [night] });
  const ask = fakeTwitch({ one: [[clip('copy', 3, '2026-11-04T01:00:20Z'), clip('best', 9, '2026-11-04T01:00:00Z'), clip('later', 4, '2026-11-04T01:05:00Z')]] });
  await saveClips('mine', dir, CFG, { file: at(dir), env, ask });
  assert.deepEqual(savedIn(dir).map(({ title }) => title), ['best', 'later']);
});

test('no key, an empty answer or an error leaves what was saved, and an error never says the secret', async (t) => {
  const old = [{ title: 'old', url: 'https://www.twitch.tv/one/clip/old', views: 1 }];
  const dir = tempFolder(t, { 'tournaments.json': [night] });
  withClips((db) => addClip(db, { series: 'mine', ...old[0], foundBy: 'refresh' }), at(dir));
  const asked = [];
  assert.match(await saveClips('mine', dir, CFG, { file: at(dir), env: {}, ask: fakeTwitch({}, asked) }), /no Twitch key/);
  assert.deepEqual(asked, []);
  assert.match(await saveClips('mine', dir, CFG, { file: at(dir), env, ask: fakeTwitch({}) }), /had none/);
  await assert.rejects(saveClips('mine', dir, CFG, { file: at(dir), env, ask: async () => ({ ok: false, status: 403 }) }), (err) => /403/.test(err.message) && !/hush/.test(err.message));
  assert.deepEqual(savedIn(dir), old);
});

test('a refresh updates views, drops what it found before and lost, and leaves clips added by hand and their titles alone', async (t) => {
  const dir = tempFolder(t, { 'tournaments.json': [night] });
  const url = (id) => `https://www.twitch.tv/one/clip/${id}`;
  withClips((db) => {
    addClip(db, { series: 'mine', title: 'Mine', url: url('best') });
    addClip(db, { series: 'mine', title: 'Kept', url: url('hand') });
    addClip(db, { series: 'mine', url: url('lost'), foundBy: 'refresh' });
    addClip(db, { series: 'mine', title: 'Hidden', url: url('hidden'), place: 'hidden', foundBy: 'refresh' });
  }, at(dir));
  await saveClips('mine', dir, CFG, { file: at(dir), env, ask: fakeTwitch({ one: [[clip('best', 9, '2026-11-04T01:00:00Z')]] }) });
  assert.deepEqual(savedIn(dir), [{ title: 'Mine', url: url('best'), views: 9 }, { title: 'Kept', url: url('hand'), views: 0 },
    // one someone hid would come back showing if it left
    { title: 'Hidden', url: url('hidden'), views: 0 }]);
});
