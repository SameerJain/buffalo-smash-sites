// the Twitch links lighting up while a channel is live
import assert from 'node:assert/strict';
import test from 'node:test';
import { markLive, showLive } from '../../series/page/browser/live.mjs';
import { socialLinks } from '../../series/page/page.mjs';
import { liveBox } from '../../series/page/live-box.mjs';
import { fakeStorage } from '../helpers/fake-dom.js';
import { fakePage } from '../helpers/fake-page.js';

const twitch = (name) => `https://www.twitch.tv/${name}`;

// the ids of the links lit up on a page with these Twitch links, when answers says what Twitch sends back for each channel
async function lit(Twitch, answers) {
  const { document, window } = fakePage(socialLinks({ label: 'Follow', links: { Twitch } }));
  window.fetch = async (url) => answers[/live_user_(\w+)-/.exec(url)[1]]();
  markLive(document, window, 'https://pictures.test/', () => {});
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

test('a live channel plays at the top with no sound, two get a switch, and closing it lasts for the visit', async () => {
  const visit = fakeStorage();
  const open = async (answers, { calm = false } = {}) => {
    const social = { label: 'Follow', links: { Twitch: { One: twitch('One'), two: twitch('two') } } };
    const { document, window } = fakePage(liveBox({ cfg: { social }, series: { url: 'https://ub.example' } }) + socialLinks(social));
    document.readyState = 'complete';
    Object.assign(window, { sessionStorage: visit, navigator: {}, matchMedia: () => ({ matches: calm }) });
    window.fetch = async (url) => answers[/live_user_(\w+)-/.exec(url)[1]]();
    markLive(document, window, 'https://pictures.test/', showLive);
    await new Promise(setImmediate);
    return { box: document.getElementById('live'), at: (id) => document.getElementById(`live-${id}`) };
  };
  const playing = ({ at }) => at('player').querySelector('iframe')?.getAttribute('src').replaceAll('&amp;', '&');
  const address = (channel) => `https://player.twitch.tv/?parent=ub.example&parent=localhost&muted=true&autoplay=true&channel=${channel}`;

  const none = await open({ one: off, two: broken });
  assert.deepEqual([none.box.hidden, playing(none)], [true, undefined]);

  const second = await open({ one: off, two: on });
  assert.deepEqual([second.box.hidden, playing(second), second.at('name').textContent], [false, address('two'), 'two']);
  assert.equal(second.at('channels').children.length, 0);

  // someone who asked for less motion starts it themselves
  const calm = await open({ one: on, two: off }, { calm: true });
  assert.deepEqual([calm.box.hidden, playing(calm)], [false, undefined]);
  calm.at('player').querySelector('button').click();
  assert.equal(playing(calm), address('one'));

  const both = await open({ one: on, two: on });
  assert.equal(playing(both), address('one'));
  both.at('channels').children[1].click();
  assert.deepEqual([playing(both), both.at('channels').children.map((button) => button.getAttribute('aria-pressed'))], [address('two'), ['false', 'true']]);
  both.at('close').click();
  assert.deepEqual([both.box.hidden, playing(both)], [true, undefined]);
  assert.equal((await open({ one: on, two: on })).box.hidden, true);
});