// UB's page comes in a view for each set of options, so these check which nights each one counts
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { VIEWER } from '../../series/configs.mjs';
import { loadPage } from '../../series/page/load.mjs';
import { workOut } from '../../series/page/numbers.mjs';
import { attendanceRanking } from '../../series/stats/attendance.mjs';
import { dstr } from '../../series/stats/dates.mjs';
import { wholeSeries } from '../../series/stats/totals.mjs';
import { cardIdsOf, cardOf, numberIn, pageTilesOf, readPage, readSaved, rowsOf, sectionsOf, textOf, tilesOf, UB, UB_PAGES } from '../helpers/built-pages.js';

const { views, viewAxes } = VIEWER['ub-smash-royale'];
const pageOf = (view) => readPage(`${UB}/${view}.html`);
const nightsOf = (view) => rowsOf(pageOf(view), 'all-tbl').map((cells) => cells.join(' '));
const nightIn = (rows, name) => rows.find((row) => row.includes(`>${name}</a>`));
// a page without the card, or the words on it
const wordsOf = (view, id) => {
  const card = cardOf(pageOf(view), id);
  return card && textOf(card.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''));
};

test('every view is built, into a data folder of its own', () => {
  assert.deepEqual(UB_PAGES.map((file) => file.split('/').at(-1)).sort(), views.map((view) => view.file).sort());
  // royale.html writes its own straight into data/
  const folders = readdirSync(`${UB}/data`, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  assert.equal(folders.length, views.length - 1);
});

test('an option on any view changes that one and keeps the others', () => {
  const byFile = new Map(views.map((view) => [view.file, view]));
  for (const view of views) {
    const box = readPage(`${UB}/${view.file}`).split('id="viewswitch"')[1].split('class="viewtiles"')[0];
    const [rows, axes] = [box.split('class="viewrow"').slice(1), Object.keys(viewAxes).filter((axis) => view[axis] !== undefined)];
    assert.equal(rows.length, axes.length, view.file);
    for (const [i, axis] of axes.entries()) {
      assert.match(rows[i], new RegExp(`aria-current="page">${viewAxes[axis].options[view[axis]].label}<`), view.file);
      const targets = [...rows[i].matchAll(/<a href="([^"]+)">([^<]+)/g)];
      assert.equal(targets.length, Object.keys(viewAxes[axis].options).length - 1, `${view.file} ${axis}`);
      for (const [, file, label] of targets) {
        const target = byFile.get(file);
        assert.equal(viewAxes[axis].options[target[axis]].label, label, `${view.file} ${axis}`);
        const changed = axes.filter((other) => other !== axis && target[other] !== undefined && target[other] !== view[other]);
        assert.deepEqual(changed, [], `${view.file} to ${file}`);
      }
    }
  }
});

test('on weeks and off weeks add up to both', () => {
  for (const both of ['index', 'offline', 'royale']) {
    const [all, on, off] = ['', 'on-weeks', 'off-weeks'].map((half) => {
      const tiles = pageTilesOf(pageOf([both === 'index' ? '' : both, half].filter(Boolean).join('-') || 'index'));
      const count = (...labels) => numberIn(labels.map((label) => tiles[label]).find(Boolean).value);
      return {
        events: count('Events held', 'Events'), players: count('Unique lifetime players'), sets: count('Sets played', 'Sets'),
        largest: count('Largest attendance'), wins: Number(tiles['Most wins'].value.match(/\((\d+)\)/)[1]),
      };
    });
    // all of UB Smash has Melee-only events and Misc. Events on top of these
    const more = both === 'royale' ? 0 : 1;
    assert.ok(all.sets - on.sets - off.sets >= more && (more || all.sets === on.sets + off.sets), `${both} sets`);
    assert.ok(more || all.events <= on.events + off.events, `${both} events`);
    assert.ok(all.players > Math.max(on.players, off.players) && (more || all.players <= on.players + off.players), `${both} players`);
    assert.ok(more ? all.largest >= Math.max(on.largest, off.largest) : all.largest === Math.max(on.largest, off.largest), both);
    // sets and most wins once stood still when off weeks came in
    for (const key of ['events', 'players', 'sets', 'wins']) assert.ok(all[key] > on[key], `${both} ${key}`);
  }
});

test('the running totals finish on the numbers at the top of the page', () => {
  let checked = 0;
  for (const file of UB_PAGES) {
    const tally = readPage(file).split('id="runs-tally"')[1]?.split('</dl>')[0];
    if (!tally) continue;
    checked++;
    const counts = Object.fromEntries(
      [...tally.matchAll(/<dt>([^<]+)<\/dt><dd data-stat="[^"]+">([^<]*)</g)].map(([, label, value]) => [label, value]),
    );
    const tiles = pageTilesOf(readPage(file));
    const shown = (...labels) => labels.map((label) => tiles[label]).find(Boolean)?.value;
    assert.equal(counts.Events, shown('Events held', 'Events'), file);
    assert.equal(counts['Unique lifetime players'], shown('Unique lifetime players'), file);
    assert.equal(counts.Sets, shown('Sets played', 'Sets'), file);
    if (tiles['Brackets run']) assert.deepEqual([counts.Brackets, counts['Games played']], [shown('Brackets run'), shown('Games played')]);
  }
  assert.ok(checked >= 8, 'most views have running totals');
});

test('all of UB Smash has the nights from both sides of the rename, off weeks marked and their format named', () => {
  const saved = readSaved('ub-smash-royale/pre-rebrand/nights.json');
  assert.ok(saved.every((night) => ['on', 'off'].includes(night.week) && night.why && night.date < '2023-09-06'));
  const [every, onWeeks, royale] = ['index', 'on-weeks', 'royale'].map(nightsOf);
  for (const rows of [every, onWeeks]) {
    assert.ok(nightIn(rows, 'UB Smash Ultimate Singles Spring 2020 #1'));
    assert.ok(nightIn(rows, 'Smash Royale #1 - UB Smash Club'));
  }
  // neither an on week nor an off week, so only the view with both has them
  assert.match(nightIn(every, 'UB Playing Melee #0'), />Melee</);
  assert.doesNotMatch(nightIn(every, 'UB Playing Melee #0'), />(on|off) week</);
  assert.equal(nightIn(onWeeks, 'UB Playing Melee #0'), undefined);
  for (const name of ['UB Smash Club #22 - Anything Goes', 'UB Smash Club Off Week #1 - Fall 2023']) {
    assert.match(nightIn(every, name), /off week/);
    assert.equal(nightIn(onWeeks, name), undefined);
  }
  assert.match(nightIn(every, 'UB Smash Club #20 (Offline)'), /Ultimate Squad Strike/);
  assert.ok(!onWeeks.some((row) => row.includes('off week')));
  assert.equal(nightIn(royale, 'UB Smash Ultimate Singles Spring 2020 #1'), undefined);
  assert.ok(nightIn(royale, 'Battle for the Buffalo - UB Smash Club'));
});

test('online has every online night, going by start.gg\'s flag and not the name, casual ones included', () => {
  const [offline, online, every] = ['offline', 'online', 'index'].map(nightsOf);
  const casual = ['UB Esports Welcome Week', 'Lambda Theta Phi Smash Tournament!'];
  for (const name of casual) {
    assert.match(nightIn(online, name), />one-off</);
    assert.doesNotMatch(nightIn(online, name), />(on|off) week</);
    assert.match(nightIn(every, name), />one-off</);
  }
  assert.equal(online.length + offline.length, every.length);
  // its page calls it an online tournament, whatever its name says
  for (const name of ['UB Smash Offline #1', 'UB Smash Ultimate Singles ONLINE #1']) {
    assert.ok(nightIn(online, name), name);
    assert.equal(nightIn(offline, name), undefined, name);
    assert.match(nightIn(every, name), />online</, name);
  }
  assert.ok(nightIn(offline, 'Smash Royale #1 - UB Smash Club'));
});

test('melee has the numbered royales and the melee-only nights together, and no Ultimate cards', () => {
  const nights = nightsOf('melee');
  for (const name of ['UB Playing Melee #0', 'Midweek Melee at UB #2', 'SMASH ROYALE #48']) assert.ok(nightIn(nights, name), name);
  assert.equal(nightIn(nights, 'Smash Royale #1 - UB Smash Club'), undefined);
  assert.doesNotMatch(nights.join(' '), />(on|off) week</);
  assert.match(wordsOf('melee', 'winners'), /Most Melee wins/);
  for (const id of ['cross', 'redemption']) assert.equal(wordsOf('melee', id), null, id);
});

test('only the views with every event have the one-offs, and they are neither an on week nor an off week', () => {
  const oneOffs = readSaved('ub-smash-royale/one-offs/nights.json');
  const nights = nightsOf('one-offs');
  for (const { name, week } of oneOffs) {
    assert.equal(week, 'oneoff', name);
    assert.doesNotMatch(nightIn(nights, name), />(on|off) week</, name);
    for (const { file } of views.filter((view) => view.listNote && view.events === 'royale' || view.events === 'melee' || ['on', 'off'].includes(view.nights))) {
      assert.equal(nightIn(nightsOf(file.replace('.html', '')), name), undefined, `${name} on ${file}`);
    }
  }
});

test('all of UB Smash counts every game in its totals and players, and keeps Melee\'s records on the Melee page', () => {
  const everything = { everyEvent: true, everyGame: true };
  const page = loadPage('ub-smash-royale', everything);
  const whole = wholeSeries(page.dir, { ...page.people, dayOf: dstr });
  const eventsOf = (people) => people.map(({ id, events }) => `${id} ${events}`).sort();
  assert.deepEqual(eventsOf(attendanceRanking(page.attendanceRows)), eventsOf(whole.everyone));
  assert.equal(numberIn(pageTilesOf(pageOf('index'))['Events held'].value), whole.totals.nights);
  assert.equal(page.playerSums.total, whole.totals.uniqueEntrants);

  const winnersIn = (folder) => JSON.parse(readFileSync(`${UB}/data/${folder}/winners.json`, 'utf8'));
  const isMarked = ({ tag }) => tag.endsWith(' (Melee)');
  const melee = winnersIn('melee');
  assert.ok(melee.length > 10);
  assert.ok(![...melee, ...winnersIn('all'), ...winnersIn('')].some(isMarked));
  for (const id of ['winners', 'form', 'h2h', 'upsets']) assert.doesNotMatch(wordsOf('index', id) ?? '', /Melee/, id);
  // the history of each series is the one card with both
  for (const name of ['UB Smash Ultimate Singles', 'Smash Royale Series', 'UB Playing Melee', 'Midweek Melee at UB']) assert.ok(wordsOf('index', 'runs').includes(name), name);
  assert.doesNotMatch(wordsOf('royale', 'runs') ?? '', /Melee/);

  // a melee-only night is in the attendance, and has no winner to show
  const meleeOnly = page.tournaments.filter((t) => page.asideFrom.get(t.id) === 'melee');
  const dates = new Set(page.crowds.map((night) => dstr(night.startAt)));
  assert.ok(meleeOnly.length && meleeOnly.every((t) => dates.has(dstr(t.startAt))));
  const { winnerOfNight } = workOut(page);
  assert.ok(meleeOnly.every((t) => !winnerOfNight.has(t.id)));

  // meleeRecords puts them back, marked
  const mixed = loadPage('ub-smash-royale', { ...everything, meleeRecords: true });
  assert.ok(workOut(mixed).winners.some(({ mark }) => mark === ' (Melee)'));
});

test('the one-offs and NASB pages keep to their few numbers and lists', () => {
  // the map's locations are gitignored, so a checkout without them has none
  const mapped = existsSync('series/data/player-locations.json');
  const cards = (...ids) => ids.filter((id) => id !== 'map' || mapped);
  assert.deepEqual(cardIdsOf(pageOf('one-offs')).sort(), cards('about', 'all', 'map').sort());
  assert.deepEqual(cardIdsOf(pageOf('nasb')).sort(), cards('about', 'map', 'misc-brackets', 'nasb-stats').sort());
  assert.deepEqual(sectionsOf(pageOf('nasb')), ['NASB brackets', ...(mapped ? ['Attendance'] : []), 'About']);
  const tiles = ['Brackets played', 'Unique players', 'Entries', 'Most wins', 'Biggest bracket', 'Dates'];
  assert.deepEqual(Object.keys(tilesOf(pageOf('nasb').split('class="viewnote"')[0])), tiles);
  for (const { file } of views.filter((view) => view.file !== 'nasb.html')) {
    assert.doesNotMatch(readPage(`${UB}/${file}`), /id="misc-brackets"/, file);
  }
});
