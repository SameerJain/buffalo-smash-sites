// the built pages, checked against their own data. nights get added all the time, so nothing here names a leader or a count
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { VIEWER } from '../../series/configs.mjs';
import { organizersOf } from '../../series/page/cards/about.mjs';
import { tempFolder } from '../helpers/temp-folder.js';
import { socialLinks } from '../../series/page/page.mjs';
import { loadPlayerAliases } from '../../series/stats/players.mjs';
import { BUILT, cardOf, MNSB, numberIn, pageTilesOf, popupsOf, readMarkup, readPage, readSaved, rowsOf, textOf, tilesOf, UB } from '../helpers/built-pages.js';

const HOMES = [`${MNSB}/index.html`, `${UB}/index.html`];
const OVERALL = [...HOMES, `${UB}/melee.html`];
const plain = (html) => textOf(html).replaceAll('&amp;', '&');
// the people on a player popup, after its note and sums
const everyoneIn = (items) => items.slice(items.indexOf('<b>Everyone</b>') + 1);
const lengthOf = (popup) => (popup.links ?? popup.sets ?? popup.items.filter((item) => !item.startsWith('<small>'))).length;

test('no page has a broken value, a link to nowhere, a table with no rows or a block on zooming in', () => {
  for (const file of BUILT) {
    const page = readMarkup(file);
    const broken = /start\.gg\/(undefined|null)\b|>\s*(undefined|null|NaN|Infinity)\s*<|\[object Object\]|Invalid Date/;
    assert.doesNotMatch(page, broken, file);
    // the top winners tables fill in as the history plays, and say when they're empty
    const empty = [...page.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/g)].filter(
      ([table]) => !/<td/.test(table) && !/runs-winners/.test(table),
    );
    assert.deepEqual(empty, [], file);
    assert.match(page, /<meta name="viewport" content="width=device-width,initial-scale=1">/, file);
  }
});

test('a page says event and never night, outside the names TOs gave them', () => {
  // a name can have it in lowercase too, like Monday night Smash Ball, so this goes by the word before it
  const said = /\b([Aa]|[Tt]he|[Ee]ach|[Ee]very|that|those|whole|[Bb]iggest|most|club) nights?\b/;
  for (const file of BUILT) {
    const popups = Object.values(popupsOf(readPage(file))).map(({ links, sets, ...popup }) => JSON.stringify(popup));
    for (const html of [readMarkup(file), ...popups]) assert.ok(!said.test(html), `${file}: ${html.match(said)?.[0]}`);
  }
});

test('every page has the font it needs and keeps the lists behind its popups in a file of their own', () => {
  for (const file of BUILT) {
    const page = readPage(file);
    assert.ok(page.includes("font-src 'self'") && page.includes('<link rel="preload" href="fonts/archivo.woff2"'), file);
    // the lists are half the page
    assert.ok(!page.includes('const WINLINKS'), file);
  }
  for (const site of [UB, MNSB]) assert.ok(existsSync(`${site}/fonts/archivo.woff2`), site);
});

const SOCIAL = {
  ub: /Follow: Instagram · X · Twitch · YouTube · UB Esports Discord ?Clips ?When and where ?Beginner's guide ?Ruleset ?VODs ?Past rankings ?Melee ?Controllers ?Contact$/, mnsb: /Follow: 716 Smash Discord · X · Twitch ?716esports ?winters_HQ ?Clips ?When and where ?SchuStats ?Beginner's guide ?Ruleset ?VODs ?Past rankings ?Melee ?Controllers ?Contact$/,
};
test('every page links where to find people, with each platform\'s logo', () => {
  for (const file of BUILT) {
    const header = readPage(file).match(/<header class="pagehead">[\s\S]*?<\/header>/)[0];
    assert.equal(header.split('<svg class="logo"').length - 1, file.startsWith(UB) ? 5 : 3, file);
    assert.match(textOf(header), file.startsWith(UB) ? SOCIAL.ub : SOCIAL.mnsb, file);
    // twitch is a button when there's more than one channel, and what it opens goes by the same id
    if (file.startsWith(UB)) assert.match(header, /<a [^>]*data-channel="megachadssb"[^>]*twitch\.tv\/megachadssb/, file);
    else assert.match(header, /id="channels-open"[^>]* popovertarget="channels">.*Twitch<\/button><span popover id="channels"><a /, file);
  }
  assert.equal(socialLinks(undefined), '');
  assert.match(socialLinks({ label: 'A & B', links: { '<b>': 'https://x.com/?a&b' } }), /A &amp; B: <a [^>]*\?a&amp;b"><svg .*<\/svg>&lt;b&gt;</);
});

test('confirmed accounts are one person on both series', () => {
  const { folded } = loadPlayerAliases();
  for (const file of [`${MNSB}/data/attendance.json`, `${UB}/data/all/attendance.json`]) {
    const people = JSON.parse(readFileSync(file, 'utf8'));
    assert.deepEqual(people.filter(({ id }) => folded.has(String(id))), [], file);
    // both have played in both series on more than one account
    for (const tag of ['MRW', 'Kabayeezy']) assert.equal(people.filter((person) => person.tag === tag).length, 1, `${file} ${tag}`);
  }
});

test('every number on by-the-numbers opens what it counts, and how it adds up', () => {
  const page = readPage(`${UB}/index.html`);
  const popups = popupsOf(page);
  const tiles = tilesOf(cardOf(page, 'numbers').split('id="viewswitch"')[0]);
  assert.equal(Object.keys(tiles).length, 7);
  const valueOf = (label) => numberIn(tiles[label].value);
  const popup = (label) => popups[tiles[label].key];
  for (const label of Object.keys(tiles)) assert.match(popup(label).items[0], /^<small>.+<\/small>$/, label);
  for (const label of ['Events held', 'Brackets run', 'Sets played', 'Games played']) {
    const parts = popup(label).items[0]
      .match(/([\d,]+) from on and off weeks, ([\d,]+) more from Melee-only events and ([\d,]+) more from Misc\. Events\./).slice(1);
    assert.equal(parts.reduce((sum, part) => sum + numberIn(part), 0), valueOf(label), label);
  }
  for (const label of ['Brackets run', 'Events held']) assert.equal(popup(label).links.length, valueOf(label), label);
  // each game's bracket is its own, so there are more of them than events
  assert.ok(valueOf('Brackets run') > valueOf('Events held'));
  // two tournaments on one date share a row, and neither loses its link
  const shared = popup('Events held').links.filter((link) => link.also?.length);
  assert.ok(shared.length && shared.every((link) => link.also.every((other) => other.u.startsWith('https://www.start.gg/tournament/'))));
  // a year each, and together they hold every event
  const years = popup('School years').items.slice(1);
  assert.equal(years.length, valueOf('School years'));
  assert.equal(years.reduce((sum, line) => sum + Number(line.match(/· (\d+) event/)[1]), 0), valueOf('Events held'));
  // someone only at a Melee-only event or a Misc. Event still has their events behind them
  const people = everyoneIn(popup('Unique lifetime players').items);
  assert.ok(people.every((item) => popups[item.match(/data-k="([^"]+)"/)[1]].links.length));
});

test('the sums on a player popup add up to everyone on it', () => {
  const files = [...HOMES, `${MNSB}/melee.html`, ...['on-weeks', 'royale', 'online', 'melee'].map((view) => `${UB}/${view}.html`)];
  for (const file of files) {
    const { items } = popupsOf(readPage(file))['metric:players'];
    const lists = items.filter((item) => item.includes('class="sumlist"'));
    // a view with one game has nothing to split by game
    if (file.endsWith('melee.html')) assert.ok(!lists.some((item) => item.startsWith('<b>By game')), file);
    for (const list of lists) {
      const lines = [...list.matchAll(/<td>([^<]+)<\/td><td>([^<]+)<\/td>/g)].map(([, label, value]) => [label, numberIn(value)]);
      const [, total] = lines.pop();
      assert.equal(total, everyoneIn(items).length, file);
      assert.equal(lines.reduce((sum, [label, value]) => sum + (label.startsWith('−') ? -value : value), 0), total, file);
    }
  }
});

test('only someone whose one trace is a DQ leaves the player count', () => {
  const page = readPage(`${UB}/index.html`);
  const listed = new Set(rowsOf(page, 'attended-tbl').map((cells) => plain(cells[1]).split(' / ')[0]));
  // nothing but DQs, then only DQs from someone who won a bracket, and a DQ on one account by someone who played on another
  assert.deepEqual(['Mossy', 'Prismech', 'Tibarn'].map((tag) => listed.has(tag)), [false, true, true]);
  const { items } = popupsOf(page)['metric:players'];
  assert.ok(items.some((item) => /signed up but only ever got DQed<\/td><td>\d+/.test(item)));
});

test('nobody\'s singles events pass their total events, now that a DQ-only night counts for neither', () => {
  for (const file of [...HOMES, `${UB}/royale.html`]) {
    const page = readPage(file);
    // two people can go by one name
    const idIn = (cell) => cell.match(/data-k="[^:"]+:(\d+)/)?.[1];
    const events = new Map(rowsOf(page, 'attended-tbl').map((cells) => [idIn(cells[2]), numberIn(plain(cells[2]))]));
    const form = rowsOf(page, 'form-tbl');
    assert.ok(form.length, file);
    for (const cells of form) assert.ok(numberIn(plain(cells[2])) <= events.get(idIn(cells[2])), `${file}: ${plain(cells[1])}`);
  }
});

test('a melee night\'s crowd is who entered its melee bracket, never the whole night', () => {
  const sources = {
    [`${UB}/melee.html`]: ['ub-smash-royale', 'ub-smash-royale/melee'],
    [`${MNSB}/melee.html`]: ['monday-night-smashball'],
  };
  for (const [file, folders] of Object.entries(sources)) {
    const lists = Map.groupBy(folders.flatMap((folder) => readSaved(`${folder}/attendance-melee.json`)), (list) => list.tournamentId);
    const peopleOn = (night) =>
      new Set(
        lists
          .get(night.id)
          .flatMap((list) => list.entrants)
          .flatMap((entrant) => entrant.players.map(({ id }) => id)),
      );
    const nights = folders.flatMap((folder) => readSaved(`${folder}/tournaments-events.json`)).filter((night) => lists.has(night.id));
    const crowds = new Map(nights.map((night) => [night.slug, peopleOn(night).size]));
    const rows = rowsOf(readPage(file), 'all-tbl').map((cells) => [cells[1].match(/start\.gg\/([^"]+)/)[1], numberIn(plain(cells[2]))]);
    const known = rows.filter(([slug]) => crowds.has(slug));
    assert.ok(known.length > 5, file);
    for (const [slug, crowd] of known) assert.equal(crowd, crowds.get(slug), `${file} ${slug}`);
  }
});

test('a night reads the date it happened in Buffalo, whatever the time in utc', () => {
  // UB runs on wednesdays and fridays and Monday Night SmashBall on mondays, evenings included
  for (const [file, weekdays] of [[`${MNSB}/index.html`, [1]], [`${UB}/royale-on-weeks.html`, [3, 5]]]) {
    for (const [date] of rowsOf(readPage(file), 'all-tbl')) {
      assert.ok(weekdays.includes(new Date(`${plain(date).replaceAll(' ', '')}T12:00:00Z`).getUTCDay()), `${file}: ${date}`);
    }
  }
});

test('the overview tiles open their lists, and a character opens everyone who played it', () => {
  for (const file of [...HOMES, `${UB}/off-weeks.html`]) {
    const page = readPage(file);
    const popups = popupsOf(page);
    const byKey = Object.fromEntries(Object.values(tilesOf(page)).map(({ key, value }) => [key, value]));
    for (const key of ['metric:events', 'metric:players', 'metric:attendance', 'metric:sets'])
      assert.ok(byKey[key] && popups[key], `${file}: ${key}`);
    const { items } = popups['metric:players'];
    assert.match(items[0], /The player count is a best guess/, file);
    assert.match(byKey['metric:players'], /^~/, file);
    assert.equal(everyoneIn(items).length, numberIn(byKey['metric:players']), file);
    const characters = Object.entries(popups).filter(([key]) => key.startsWith('c:'));
    assert.ok(characters.length, file);
    for (const [, { title, items: lines }] of characters) assert.equal(lines.length - 2, parseInt(lines[1], 10), `${file}: ${title}`);
  }
});

test('the most wins tile and each year\'s cell name everyone level at the top, and open all their wins', () => {
  let ties = 0;
  for (const file of BUILT) {
    const page = readPage(file);
    const popups = popupsOf(page);
    const cells = [...page.matchAll(/data-k="(top:ya?:[^"]+)">([^<]*)<\/button>/g)].map(([, key, value]) => ({ key, value }));
    for (const { key, value } of [pageTilesOf(page)['Most wins'], ...cells].filter(Boolean)) {
      const [, names, wins] = value.replaceAll('&amp;', '&').match(/^(.+) \((\d+)\)$/);
      const { title, links } = popups[key];
      const people = [...new Set(links.map((link) => link.g?.replaceAll('&amp;', '&') ?? names))];
      assert.equal(links.length, Number(wins) * people.length, `${file} ${key}`);
      if (people.length === 1) assert.ok(title.startsWith(people[0]), `${file} ${key}: ${title}`);
      else {
        ties++;
        assert.ok(title.startsWith(`${people.length} players tied · ${wins} `), `${file} ${key}: ${title}`);
        assert.deepEqual(names.split(', ').sort(), people.length > 3 ? [`${people.length} tied`] : people.sort(), `${file} ${key}`);
      }
    }
  }
  assert.ok(ties, 'the saved data has some, or the tied half checked nothing');
});

test('each year\'s champion count opens that many champions, with how many each won', () => {
  for (const file of OVERALL) {
    const page = readPage(file);
    const popups = popupsOf(page);
    const cells = [...page.matchAll(/data-k="(champs:ya?:\d+)">(\d+)</g)];
    assert.ok(cells.length, file);
    for (const [, key, champions] of cells) {
      const byWinner = Object.entries(Object.groupBy(popups[key].links, (link) => link.g));
      assert.equal(byWinner.length, Number(champions), `${file} ${key}`);
      for (const [name, wins] of byWinner) assert.equal(Number(name.match(/ · (\d+) wins?$/)[1]), wins.length, `${file} ${key}`);
    }
  }
});

test('a number that stands for a list opens a list that long', () => {
  const kinds = ['ret:active', 'ret:new', 'ret:retained', 'reached', 'nw', 'm', 'h2h', 'x'];
  for (const file of [...OVERALL, `${UB}/royale.html`]) {
    const page = readPage(file);
    const popups = popupsOf(page);
    const cells = [...page.matchAll(/data-k="((ret:[a-z]+|side\d+|reached|run|nw|m|y|ya|h2h|melee|red|x):[^"]*)">([\d,]+)</g)];
    const missing = kinds.filter((kind) => !cells.some((cell) => cell[2] === kind));
    assert.deepEqual(missing.filter((kind) => !(file.endsWith('melee.html') && kind === 'x')), [], file);
    for (const [, key, , value] of cells) {
      const popup = popups[key.replaceAll('&amp;', '&').replaceAll('&quot;', '"')];
      assert.equal(lengthOf(popup), numberIn(value), `${file}: ${popup.title}`);
    }
    // start.gg's own number can differ from the saved lists of who came on a date, and then the popup says so
    for (const [, key, value] of page.matchAll(/data-k="(att:[^"]+)">(\d+)</g)) {
      if (lengthOf(popups[key]) !== Number(value))
        assert.match(popups[key].items[0], /^<small>The number in the table is/, `${file}: ${key}`);
    }
  }
});

test('a set\'s link goes under its event, since start.gg sends a bare set link to a 404', () => {
  for (const file of OVERALL) {
    const page = readPage(file);
    assert.doesNotMatch(page, /start\.gg\/set\//, file);
    const sets = Object.values(popupsOf(page)).flatMap((popup) => popup.sets ?? []);
    assert.ok(sets.length, file);
    for (const set of sets) {
      assert.match(set.u, /^https:\/\/www\.start\.gg\/tournament\/[^/]+\/event\/[^/]+$/, `${file}: ${set.n}`);
      assert.ok(set.id, `${file}: ${set.n}`);
    }
  }
});

test('the largest crowd\'s popup has every night level with it, and the top 10 keeps everyone level with its last row', () => {
  for (const file of [...HOMES, `${MNSB}/melee.html`, `${UB}/melee.html`, `${UB}/royale-off-weeks.html`]) {
    const page = readPage(file);
    const card = cardOf(page, 'crowds');
    const crowds = rowsOf(card, '<table').map((cells) => Number(plain(cells[3])));
    const level = crowds.filter((crowd) => crowd === crowds[0]).length;
    assert.ok(popupsOf(page)['metric:attendance'].links.length >= level, file);
    assert.ok(crowds.length >= 10 && crowds.slice(10).every((crowd) => crowd === crowds[9]), file);
    assert.equal(card.includes('Top 10 crowds, with ties'), crowds.length > 10, file);
  }
});

test('each table\'s rows line up with its headers', () => {
  const tables = {
    'form-tbl': ['#', 'Player', 'Events', 'Top 8s', 'Top-8 rate'],
    'attended-tbl': ['#', 'Player', 'Events', 'Aliases'],
    '<h3>First tournament wins</h3>': ['Date', 'Champion'],
    '<div class="card" id="redemption"': ['#', 'Player', 'Redemption wins', 'Top 8s'],
  };
  for (const [from, headers] of Object.entries(tables)) {
    const pages = BUILT.map(readPage).filter((page) => rowsOf(page, from));
    assert.ok(pages.length, from);
    for (const page of pages) {
      const table = page.slice(page.indexOf(from.startsWith('<') ? from : `id="${from}"`));
      assert.deepEqual([...table.slice(0, table.indexOf('<td')).matchAll(/<th\b[^>]*>([^<]*)/g)].map((header) => header[1]), headers);
      assert.ok(rowsOf(page, from).every((cells) => cells.length === headers.length), from);
    }
  }
});

test('each game\'s page lists only its own doubles', () => {
  for (const [view, own, other] of [['index', 'Ultimate', 'Melee'], ['melee', 'Melee', 'Ultimate']]) {
    const card = cardOf(readPage(`${MNSB}/${view}.html`), 'doubles');
    assert.ok(card.includes(`<h3>${own} doubles</h3>`), view);
    assert.ok(!card.includes(`<h3>${other} doubles</h3>`), view);
  }
});

test('the series chart draws event numbers for several series and unique players for one, and says so', () => {
  for (const [site, label] of [[MNSB, 'Unique lifetime players'], [UB, 'Event number']]) {
    const card = cardOf(readPage(`${site}/index.html`), 'runs');
    for (const side of ['Date', label]) assert.equal(card.split(`>${side}</text>`).length, 3, `${side}, wide and narrow`);
    assert.equal(card.includes('id="runs-end" hidden'), Boolean(VIEWER[site.split('/').at(-1)].suppressLuci));
  }
});

test('About says what a page covers and links the TOs behind it, most events first', (t) => {
  const dir = tempFolder(t, {
    'organizers.json': { 1: 'A', 2: '<b>B</b>', 3: '<b>B</b>', 4: null }, 'organizer-profiles.json': { A: 'user/a' },
  });
  assert.deepEqual(organizersOf([1, 1, 1, 2, 3, 4, 5], dir), ['&lt;b&gt;B&lt;/b&gt;', '<a href="https://www.start.gg/user/a">A</a>']);
  // a TO who changed their tag is still one TO, under the new one, even where they only ran events under the old one
  const renamed = tempFolder(t, {
    'organizers.json': { 1: 'Old', 2: 'B', 3: 'B', 4: 'Old', 5: 'New' },
    'organizer-profiles.json': { Old: 'user/a', New: 'user/a', B: 'user/b' },
  });
  const [now, b] = ['<a href="https://www.start.gg/user/a">New</a>', '<a href="https://www.start.gg/user/b">B</a>'];
  assert.deepEqual([organizersOf([1, 2, 3, 4, 5], renamed), organizersOf([1], renamed)], [[now, b], [now]]);
  for (const file of BUILT) {
    const about = cardOf(readPage(file), 'about');
    assert.match(textOf(about), /start\.gg.* The TOs? who ran these events on start\.gg (is|are) /, file);
    assert.match(about, /start\.gg (?:is|are) .*<a href="https:\/\/www\.start\.gg\/user\//, file);
  }
});

test('a page\'s heading ends with the game or weeks it narrows to, and its top Wrapped has a color of its own', () => {
  const headingOf = (file) => textOf(readPage(file).match(/<h1>.*?<\/h1>/)[0]);
  for (const [file, end] of [
    [`${MNSB}/index.html`, 'on Start.gg'], [`${MNSB}/sf6.html`, 'on Start.gg - Street Fighter 6'], [`${UB}/index.html`, 'on Start.gg'],
    [`${UB}/melee.html`, 'on Start.gg - Melee'], [`${UB}/royale-off-weeks.html`, 'on Start.gg - Smash Royale Series - Off weeks only'],
  ]) assert.ok(headingOf(file).endsWith(end), `${file}: ${headingOf(file)}`);
  // the top one only. early in a year no page has one yet
  const tops = ['index', 'on-weeks', 'offline', 'royale', 'melee'].flatMap((name) => {
    const top = readPage(`${UB}/${name}.html`).match(/class="wrapyear (y\d)"><h2>(.*?)<\/h2>/);
    return top ? [{ name, color: top[1], heading: textOf(top[2]) }] : [];
  });
  assert.equal(new Set(tops.map(({ color }) => color)).size, tops.length);
  const melee = tops.find(({ name }) => name === 'melee');
  if (melee) assert.match(melee.heading, /^UB Smash .* Wrapped - Melee$/);
});
