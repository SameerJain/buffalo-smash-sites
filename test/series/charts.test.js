// the charts as they're drawn, read back through a fake page
import assert from 'node:assert/strict';
import test from 'node:test';
import { attendanceChart } from '../../series/page/attendance-chart.mjs';
import { growthLine } from '../../series/page/charts.mjs';
import { ACADEMIC } from '../../series/page/periods.mjs';
import { fakePage } from '../helpers/fake-page.js';

const DAY = 86400;
const nights = [10, 30, 20].map((attendees, i) => ({
  startAt: 1_700_000_000 + i * 200 * DAY, attendees, name: `Night ${i}`, date: `day ${i}`,
}));
const drawn = (html) => fakePage(html).document;
const sizeOf = (svg) => svg.getAttribute('viewBox').split(' ').slice(2).map(Number);

test('a wide and a phone attendance chart both show every night until Play, and every line can be hovered', () => {
  for (const options of [{}, { period: ACADEMIC, compact: true }]) {
    const document = drawn(attendanceChart(nights, options));
    const [width, height] = sizeOf(document.querySelector('svg'));
    const clip = document.querySelector('clippath rect');
    assert.deepEqual([clip.getAttribute('width'), clip.getAttribute('height')], [String(width), String(height)]);
    assert.deepEqual(document.querySelectorAll('.dot').map((dot) => dot.dataset.y), ['10', '30', '20']);
    const lines = document.querySelectorAll('.hit').map((line) => line.dataset.series);
    for (const line of ['attendance', '5-tournament average', 'straight-line trend (whole)']) assert.ok(lines.includes(line), line);
    // the page turns a spot on a line back into a date and a count with these
    assert.deepEqual(
      [document.querySelector('svg').dataset.x0, document.querySelector('svg').dataset.ymax],
      [String(nights[0].startAt), '30'],
    );
  }
});

test('the growth line ends on everyone who ever came', () => {
  const svg = growthLine([
    { startAt: 100, total: 2, newPlayers: 2, date: 'a', name: 'One' },
    { startAt: 200, total: 5, newPlayers: 3, date: 'b', name: 'Two' },
  ]);
  assert.match(svg, /unique lifetime players \(~5\)/);
  assert.equal(drawn(svg).querySelectorAll('.dot').at(-1).dataset.y, '5');
});
