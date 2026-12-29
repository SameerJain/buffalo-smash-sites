// the Twitch links lighting up while a channel is live
import assert from 'node:assert/strict';
import test from 'node:test';
import { markLive } from '../../series/page/browser/live.mjs';
import { socialLinks } from '../../series/page/page.mjs';
import { fakePage } from '../helpers/fake-page.js';

const twitch = (name) => `https://www.twitch.tv/${name}`;

// the ids of the links lit up on a page with these Twitch links, when answers says what Twitch sends back for each channel
async function lit(Twitch, answers) {
  const { document, window } = fakePage(socialLinks({ label: 'Follow', links: { Twitch } }));
  window.fetch = async (url) => answers[/live_user_(\w+)-/.exec(url)[1]]();
  markLive(document, window, 'https://pictures.test/');
  await new Promise(setImmediate);
  return document.querySelectorAll('.live').map((link) => link.textContent);
}
const on = () => ({ ok: true, redirected: false });
const off = () => ({ ok: true, redirected: true });
const broken = () => { throw new Error('no network'); };

test('only a live channel lights up, with the button its list is behind', async () => {
  const two = { One: twitch('One'), two: twitch('two') };
  assert.deepEqual(await lit(two, { one: on, two: off }), ['TwitchLive Now', 'OneLive Now']);
  assert.deepEqual(await lit(two, { one: on, two: on }), ['TwitchLive Now', 'OneLive Now', 'twoLive Now']);
  assert.deepEqual(await lit(two, { one: off, two: broken }), []);
  assert.deepEqual(await lit(twitch('one'), { one: on }), ['TwitchLive Now']);
  assert.deepEqual(await lit(twitch('one'), { one: () => ({ ok: false, redirected: false }) }), []);
});
