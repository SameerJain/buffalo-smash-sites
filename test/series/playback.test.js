// Play on the two charts that have it: the html it's built with, and the browser code on a fake page
import assert from 'node:assert/strict';
import test from 'node:test';
import { playAttendance, playback, playRuns, tallyNumber } from '../../series/page/browser/playback.mjs';
import { sortTables } from '../../series/page/browser/sort.mjs';
import { attendancePlayer, runsPlayer } from '../../series/page/playback.mjs';
import { fakePage } from '../helpers/fake-page.js';

const winner = (n, game = 'Ultimate') => ({ id: String(n), tag: `Winner ${n}`, game, wins: 8 - n });
const STEPS = [
  ['Club', 1, '2026-01-01', 10, false, '#2563eb'],
  ['Club', 2, '2026-01-02', null, false, '#2563eb'],
  ['Melee', 1, '2026-01-03', 5, true, '#933ea9'],
];
const SNAPSHOTS = [
  { brackets: 1, nights: 1, uniqueEntrants: 0, sets: 0, games: 0, winners: [] },
  { brackets: 2, nights: 2, uniqueEntrants: 1200, sets: 12, games: 30, winners: [winner(1)] },
  {
    brackets: 3, nights: 3, uniqueEntrants: 1300, sets: 15, games: 38,
    winners: [1, 2, 3, 4, 5, 6].map((n) => winner(n)).concat(winner(7, 'Melee')),
  },
];

const controlsOf = (document, id) => {
  const [play, slider, speed, now] = ['play', 'slider', 'speed', 'now'].map((part) => document.getElementById(`${id}-${part}`));
  speed.value = '1';
  return {
    play, slider, speed, now,
    moveTo: (step) => {
      slider.value = String(step);
      slider.dispatch('input');
    },
    tally: () => document.querySelectorAll(`#${id}-tally [data-stat]`).map((cell) => cell.textContent),
  };
};

function runsPage(steps = STEPS, snapshots = SNAPSHOTS) {
  const marks = steps.map((step, i) => `<circle class="nmark" data-i="${i}" cy="${100 - i * 80}"/>`).join('');
  const page = fakePage(`<div id="runs">${runsPlayer(steps, snapshots)}<div id="runs-chart"><svg viewBox="0 0 300 120">${marks}</svg><p id="runs-end" hidden></p></div></div>`);
  sortTables(page.document, page.window);
  playRuns(page.document, page.window, playback, tallyNumber, steps, snapshots);
  page.document.dispatch('DOMContentLoaded');
  const board = (game) => page.document.getElementById(`runs-winners-${game}`).rows.map((row) => row.cells[0].textContent);
  return { ...page, page, ...controlsOf(page.document, 'runs'), board };
}

test('the page starts on the newest numbers with no script, the top five winners of each game included', () => {
  const html = runsPlayer(STEPS, SNAPSHOTS);
  for (const label of ['Brackets', 'Events', 'Unique lifetime players', 'Sets', 'Games played'])
    assert.ok(html.includes(`<dt>${label}</dt>`), label);
  assert.match(html, /~1,300/);
  const { document } = fakePage(html);
  const tags = (game) => document.getElementById(`runs-winners-${game}`).rows.map((row) => row.cells[0].textContent);
  assert.deepEqual(tags('ultimate'), ['Winner 1', 'Winner 2', 'Winner 3', 'Winner 4', 'Winner 5']);
  assert.deepEqual(tags('melee'), ['Winner 7']);
  assert.ok(document.getElementById('runs-empty-melee').hidden);
  // one event has nothing to play through
  assert.match(runsPlayer(STEPS.slice(0, 1), SNAPSHOTS.slice(0, 1)), /id="runs-play" disabled/);
});

test('the slider moves the marks, the totals and both winners tables', () => {
  const { document, moveTo, tally, board, now } = runsPage();
  assert.match(now.textContent, /Melee #1 · 2026-01-03 · 5 attendees · New series, starting at #1/);
  // they repeat the numbers at the top until something moves
  const totals = document.getElementById('runs-totals');
  assert.equal(totals.hidden, true);
  moveTo(1);
  assert.equal(totals.hidden, false);
  assert.deepEqual(document.querySelectorAll('#runs-chart circle').map((mark) => mark.style.display), ['', '', 'none']);
  assert.deepEqual(tally(), ['2', '2', '~1,200', '12', '30']);
  assert.match(now.textContent, /Club #2 · 2026-01-02$/);
  assert.deepEqual([board('ultimate'), board('melee')], [['Winner 1'], []]);
  assert.equal(document.getElementById('runs-empty-melee').hidden, false);
  moveTo(2);
  assert.deepEqual([board('ultimate').length, board('melee')], [5, ['Winner 7']]);
});

test('one series is only Play until something moves it, then its chart grows with each event. more than one never waits', () => {
  const waiting = ({ document }) => document.getElementById('runs').classList.contains('waiting');
  const grown = ({ document }) => document.querySelector('#runs-chart svg').getAttribute('viewBox');
  const several = runsPage();
  assert.deepEqual([waiting(several), grown(several)], [false, '0 0 300 120']);
  const ending = ({ document }) => !document.getElementById('runs-end').hidden;
  const one = () => runsPage(STEPS.slice(0, 2), SNAPSHOTS.slice(0, 2));
  const [played, moved] = [one(), one()];
  assert.deepEqual([waiting(played), played.now.textContent], [true, 'Watch it grow from #1 to #2']);
  played.play.click();
  assert.deepEqual([waiting(played), grown(played), played.tally()[0], ending(played)], [false, '0 86 300 34', '1', false]);
  played.page.timer.tick();
  assert.deepEqual([waiting(played), grown(played), played.tally()[0], ending(played)], [false, '0 6 300 114', '2', true]);
  moved.moveTo(0);
  assert.equal(waiting(moved), false);
  // a single event has nothing to play
  assert.equal(waiting(runsPage(STEPS.slice(0, 1), SNAPSHOTS.slice(0, 1))), false);
});

test('attendance shows the whole chart until Play, then reveals it by date and ends back on the whole chart', () => {
  const steps = [[100, '1970-01-01', 10, 'One'], [200, '1970-01-02', 30, 'Two'], [300, '1970-01-03', 20, 'Three']];
  const chart = '<div class="attchart"><svg viewBox="0 0 900 360" data-x0="100" data-x1="300" data-padl="50" data-padr="50">'
    + '<clipPath><rect width="900"/></clipPath></svg></div>';
  const page = fakePage(chart + attendancePlayer(steps));
  const { document, window } = page;
  // events, total attendance, average and biggest crowd by each step, as the builder works them out
  const numbers = [[1, 10, 10, 10], [2, 40, 20, 30], [3, 60, 20, 30]]
    .map(([events, total, average, biggest]) => ({ events, total, average, biggest }));
  playAttendance(document, window, playback, tallyNumber, steps, numbers);
  document.dispatch('DOMContentLoaded');
  const { play, now, moveTo, tally } = controlsOf(document, 'att');
  const width = () => document.querySelector('rect').getAttribute('width');
  assert.deepEqual([width(), now.textContent, tally()], ['900', '', ['3', '60', '20', '30']]);
  play.click();
  assert.deepEqual([width(), page.timer.ms, tally()], ['55', 100, ['1', '10', '10', '10']]);
  assert.equal(now.textContent, '1970-01-01 · One · 10 attendees');
  page.timer.tick();
  assert.equal(width(), '455');
  page.timer.tick();
  assert.deepEqual([width(), page.timer, tally()], ['900', null, ['3', '60', '20', '30']]);
  moveTo(1);
  assert.deepEqual([width(), tally()], ['455', ['2', '40', '20', '30']]);
});

test('a hostile name can\'t get out of the html, its script or the text it\'s shown as', () => {
  const hostile = '</script><img src=x onerror="alert(1)"> & \'quoted\'';
  const steps = [STEPS[0], [hostile, 1, '2026-01-03', 5, true, '#933ea9']];
  const snapshots = [SNAPSHOTS[0], { ...SNAPSHOTS[2], winners: [{ ...winner(1), tag: hostile }] }];
  const html = runsPlayer(steps, snapshots);
  assert.doesNotMatch(html, /<img/);
  assert.equal(html.match(/<\/script>/g).length, 1);
  const { now, board } = runsPage(steps, snapshots);
  assert.deepEqual(board('ultimate'), [hostile]);
  assert.ok(now.textContent.includes(hostile));
});
