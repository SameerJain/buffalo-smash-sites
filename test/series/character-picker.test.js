// the characters over time chart: the html it's built with, and picking whose line it shows on a fake page
import assert from 'node:assert/strict';
import test from 'node:test';
import { wirePicker } from '../../series/page/browser/character-picker.mjs';
import { characterPicker } from '../../series/page/character-picker.mjs';
import { ULTIMATE_ROSTER } from '../../series/stats/rosters.mjs';
import { fakePage } from '../helpers/fake-page.js';

const PICKED = 5;
const characters = ULTIMATE_ROSTER.slice(0, 10).map((name, i) => ({
  name, picks: (i + 1) * 100, shares: { 2023: i / 100, 2024: (10 - i) / 100 },
}));
const pickerHtml = (options) => characterPicker({
  roster: ULTIMATE_ROSTER, characters, periods: [2023, 2024], labels: ['2023–24', '2024–25'], ...options,
});

function mount(options) {
  const { document, window } = fakePage(pickerHtml(options));
  const boxes = document.querySelectorAll('input[type="checkbox"]');
  const picked = () => boxes.filter((box) => box.checked).map((box) => box.value).sort();
  wirePicker(document, window, picked(), PICKED);
  const part = (role) => document.querySelector(`[data-role="${role}"]`);
  return {
    document, boxes, picked, part,
    toggle(name) {
      const box = boxes.find((each) => each.value === name);
      box.checked = !box.checked;
      box.dispatch('change');
    },
    search(text) {
      part('search').value = text;
      part('search').dispatch('input');
      return boxes.filter((box) => !box.closest('label').hidden).map((box) => box.value);
    },
    // the lines on the wide chart and on the phone one
    shown: () => ['desktop', 'mobile'].map((kind) => document.querySelectorAll(`.character-${kind} .character-series`)
      .filter((line) => line.getAttribute('display') !== 'none').map((line) => line.dataset.character).sort()),
  };
}

test('picking changes both charts, and stops at five until one comes off', () => {
  const { boxes, picked, part, toggle, shown } = mount({ selected: ['Mario'] });
  for (const name of ['Sora', 'Kirby', 'Link', 'Fox']) toggle(name);
  assert.deepEqual(shown(), [picked(), picked()]);
  assert.ok(boxes.every((box) => box.disabled === !box.checked));
  assert.equal(part('status').textContent, '5 of 5 picked. Uncheck one to pick another.');
  toggle('Mario');
  assert.ok(boxes.every((box) => !box.disabled));
  assert.deepEqual(shown(), [['Fox', 'Kirby', 'Link', 'Sora'], ['Fox', 'Kirby', 'Link', 'Sora']]);
});

test('search narrows the list without changing what is picked', () => {
  const { boxes, picked, part, search } = mount({ selected: ['Mario', 'Sora'] });
  assert.deepEqual(search('  SAMUS  '), ['Dark Samus', 'Samus', 'Zero Suit Samus']);
  assert.deepEqual(picked(), ['Mario', 'Sora']);
  search('no such character');
  assert.equal(part('no-matches').hidden, false);
  assert.equal(search('').length, boxes.length);
  assert.equal(part('no-matches').hidden, true);
});

test('a hostile name or label can\'t get out of its attribute or the script', () => {
  const name = '</ScRiPt><img src=x onerror="bad()">&\u2028\u2029';
  const html = pickerHtml({
    roster: [name, 'Zero'], characters: [{ name, picks: 1, shares: { 2023: 0.25 } }], periods: [2023],
    labels: ['"><svg onload="bad()">'], selected: [name],
  });
  assert.equal(html.match(/<\/script>/gi).length, 1);
  assert.doesNotMatch(html, /<img\b|<svg onload/);
});
