// the code that runs in a reader's browser, called directly on a fake page
import assert from 'node:assert/strict';
import test from 'node:test';
import { chartTips } from '../../series/page/browser/chart-tips.mjs';
import { openLinksInNewTabs } from '../../series/page/browser/links.mjs';
import { loadLists } from '../../series/page/browser/lists.mjs';
import { wireControls } from '../../series/page/browser/page-controls.mjs';
import { wirePopup } from '../../series/page/browser/popup.mjs';
import { sortTables } from '../../series/page/browser/sort.mjs';
import { wireTables } from '../../series/page/browser/tables.mjs';
import { filterInput } from '../../series/page/page.mjs';
import { blockedStorage } from '../helpers/fake-dom.js';
import { fakePage } from '../helpers/fake-page.js';

const row = (...cells) => `<tr>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`;
const table = (headers, rows, attributes = '') =>
  `<table${attributes}><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr>${rows.join('')}</table>`;
const column = (element, i) => element.rows.slice(1).map((each) => each.cells[i].textContent);

test('only links off our own sites open a new tab, the ones a popup brings included', () => {
  const ours = ['royale.html', '../index.html', '#runs', '', 'https://ub-smash.vercel.app', 'https://samatracker.vercel.app/?a=1'];
  const theirs = ['https://www.start.gg/user/1', 'HTTP://example.com/page', ' https://slippi.gg/user/abc-123'];
  const { document, window } = fakePage();
  document.body.innerHTML = [...ours, ...theirs].map((href) => `<a href="${href}">x</a>`).join('');
  openLinksInNewTabs(document, window);
  const opensNew = (link) => link.getAttribute('target') === '_blank' && link.getAttribute('rel') === 'noopener noreferrer';
  assert.deepEqual(document.querySelectorAll('a[href]').filter(opensNew).map((link) => link.getAttribute('href')), theirs);
});

test('a header sorts its column by what the cells mean, and pressing it again turns it around', () => {
  const { document, window } = fakePage(table(['Player', 'Wins', 'Record'], [
    row('Zulu', '1,010', '57% 4/7'), row('Alpha', '9', '13–13'), row('Mike', '', '9–1'),
  ]));
  sortTables(document, window);
  const players = document.querySelector('table');
  const press = (i) => players.rows[0].cells[i].click();
  const directions = () => players.rows[0].cells.map((header) => header.getAttribute('aria-sort'));
  press(1);
  assert.deepEqual(column(players, 1), ['', '9', '1,010']);
  assert.deepEqual(directions(), [null, 'ascending', null]);
  // a keyboard gets there too, and any other key leaves the table alone
  const type = (key) => players.rows[0].cells[1].dispatch('keydown', { key, preventDefault() {} });
  type('Tab');
  assert.deepEqual(column(players, 1), ['', '9', '1,010']);
  type('Enter');
  assert.deepEqual(column(players, 1), ['1,010', '9', '']);
  assert.deepEqual(directions(), [null, 'descending', null]);
  press(0);
  assert.deepEqual(column(players, 0), ['Alpha', 'Mike', 'Zulu']);
  assert.deepEqual(directions(), ['ascending', null, null]);
  // data-v is the value behind a cell whose text wouldn't sort
  for (const [i, value] of [8, 0, -3].entries()) players.rows[i + 1].cells[2].setAttribute('data-v', value);
  press(2);
  assert.deepEqual(players.rows.slice(1).map((each) => each.cells[2].dataset.v), ['-3', '0', '8']);
});

test('numbers sort as numbers with an about sign, a place\'s ending or a dash among them', () => {
  const cells = ['~110', '2nd', '—', '~1,200', '10th', '57%'];
  const { document, window } = fakePage(table(['Value'], cells.map((cell) => row(cell))));
  sortTables(document, window);
  const values = document.querySelector('table');
  values.rows[0].cells[0].click();
  assert.deepEqual(column(values, 0), ['—', '2nd', '10th', '57%', '~110', '~1,200']);
});

test('sorting keeps what a search found, and one-time players don\'t use up the first rows while they\'re hidden', () => {
  // the first 20 have 1 event each, and the other 20 have 5
  const rows = Array.from({ length: 40 }, (_, i) => `<tr data-events="${i < 20 ? 1 : 5}"><td>Player ${i + 1}</td></tr>`);
  const { document, window } = fakePage(`<div id="attended"><input id="fewtoggle"><input class="tablefilter" data-table="t"><div class="scroll">${
    table(['Player'], rows, ' id="t"')}</div></div><div id="attp-all"></div><div id="attp-regular"></div>`);
  sortTables(document, window);
  wireTables(document);
  const long = document.getElementById('t');
  const shown = () => long.rows.slice(1).filter((line) => line.style.display !== 'none').map((line) => line.textContent);
  const search = document.querySelector('.tablefilter');
  const type = (text) => {
    search.value = text;
    search.dispatch('input');
  };
  type('player 30');
  long.rows[0].cells[0].click();
  assert.deepEqual(shown(), ['Player 30']);
  type('');
  const few = document.getElementById('fewtoggle');
  few.checked = true;
  few.dispatch('change');
  assert.equal(shown().length, 15);
  assert.ok(shown().every((name) => Number(name.split(' ')[1]) > 20));
});

test('a long table starts at 15 rows, and its search box reaches the hidden ones', () => {
  const names = Array.from({ length: 31 }, (_, i) => `Player ${i + 1}`);
  const { document, window } = fakePage(`<input class="tablefilter" data-table="long"><div class="scroll">${
    table(['Player'], names.map((name) => row(name)), ' id="long"')}</div><div class="scroll">${
    table(['Player'], names.map((name) => row(name)), ' data-full="1"')}</div>`);
  sortTables(document, window);
  wireTables(document, window);
  const [long, full] = document.querySelectorAll('table');
  const shown = (each) => each.rows.slice(1).filter((line) => line.style.display !== 'none').length;
  const button = document.querySelector('.rowsbtn');
  assert.deepEqual([shown(long), shown(full), button.textContent], [15, 31, 'Show all 31']);
  button.click();
  assert.deepEqual([shown(long), button.textContent], [31, 'Show less']);
  button.click();

  const search = document.querySelector('.tablefilter');
  const type = (text) => {
    search.value = text;
    search.dispatch('input');
  };
  type(' PLAYER 30 ');
  assert.equal(shown(long), 1);
  type('');
  assert.equal(shown(long), 15);
  // the 15 shown are the first 15 of the order it's in
  long.rows[0].cells[0].click();
  assert.equal(long.rows[2].cells[0].textContent, 'Player 10');
  assert.notEqual(long.rows[2].style.display, 'none');
});

test('the tag menu shows rows with any of the picked tags, along with the search', () => {
  const rows = [['A 1', 'Ultimate'], ['A 2', 'Ultimate Doubles'], ['Z 3', 'Ultimate'], ['Z 4', ''], ['Z 5', 'Melee']];
  const { document, window } = fakePage(`<p>${filterInput('q', 't', 'Search', [['Ultimate', 2], ['Ultimate Doubles', 1], ['Melee', 1]])}</p>${
    table(['Event'], rows.map(([name, tag]) => row(`${name}<span class="pill u">${tag}</span>`)), ' id="t"')}`);
  wireTables(document, window);
  const [ultimate, , melee] = document.querySelectorAll('.tagmenu input');
  const [search, opener] = document.querySelectorAll('.tablefilter');
  const chips = () => document.querySelector('.tagspicked').children;
  const shown = () => document.getElementById('t').rows.slice(1).filter((line) => line.style.display !== 'none').map((line) => line.textContent[2]).join('');
  const pick = (box) => {
    box.checked = true;
    box.dispatch('change');
    return shown();
  };
  const type = (text) => {
    search.value = text;
    search.dispatch('input');
    return shown();
  };
  // the whole tag has to match, so Ultimate Doubles stays out
  assert.equal(pick(ultimate), '13');
  assert.equal(pick(melee), '135');
  assert.equal(type('z'), '35');
  assert.deepEqual([opener.textContent, chips().map((chip) => chip.textContent)], ['Tags (2)', ['Ultimate ✕', 'Melee ✕', 'Clear all']]);

  chips()[0].click();
  assert.deepEqual([shown(), ultimate.checked, document.activeElement.textContent], ['5', false, 'Melee ✕']);
  pick(ultimate);
  chips().at(-1).click();
  assert.deepEqual([shown(), melee.checked, chips().length, document.activeElement], ['345', false, 0, opener]);
  assert.equal(type(''), '12345');
});

test('the one-time player switch hides their rows and swaps the chart', () => {
  const { document, window } = fakePage(
    '<div id="attended"></div><input id="fewtoggle"><div id="attp-all"></div><div id="attp-regular"></div>',
  );
  wireTables(document, window);
  const [card, box, all, regular] = ['attended', 'fewtoggle', 'attp-all', 'attp-regular'].map(document.getElementById);
  const flip = (on) => {
    box.checked = on;
    box.dispatch('change');
    return [card.classList.contains('hide-few'), all.style.display, regular.style.display];
  };
  assert.deepEqual(flip(true), [true, 'none', '']);
  assert.deepEqual(flip(false), [false, '', 'none']);
});

const CONTROLS = '<button id="darkbtn">Dark</button><button id="navtoggle">Menu</button>';

test('dark mode and the hidden menu are remembered for the next visit, and work without storage', () => {
  const { document, window } = fakePage(CONTROLS);
  wireControls(document, window);
  const dark = document.getElementById('darkbtn');
  dark.click();
  assert.deepEqual([document.body.className, dark.getAttribute('aria-pressed'), window.localStorage.getItem('dark')], ['dark', 'true', '1']);
  document.getElementById('navtoggle').click();

  const later = fakePage(CONTROLS);
  later.window.localStorage = window.localStorage;
  wireControls(later.document, later.window);
  assert.equal(later.document.body.className, 'dark nav-hidden');
  later.document.getElementById('darkbtn').click();
  assert.deepEqual([later.document.body.className, window.localStorage.getItem('dark')], ['nav-hidden', '0']);

  const blocked = fakePage(CONTROLS);
  blocked.window.localStorage = blockedStorage();
  wireControls(blocked.document, blocked.window);
  blocked.document.getElementById('darkbtn').click();
  assert.equal(blocked.document.body.className, 'dark');
});

test('a chart layer\'s box shows and hides it, and what only shows for a while goes by the clock', () => {
  const now = Math.floor(Date.now() / 1000);
  const { document, window } = fakePage(`${CONTROLS}<div class="toggles"><input data-t="s-avg"></div>`
    + '<div class="attchart"><g class="s-avg"></g></div><p class="s-avg"></p>'
    + `<div id="over" data-until="${now - 5}"></div><div id="ahead" data-until="${now + 500}"></div>`
    + `<div id="early" hidden data-from="${now + 50}" data-until="${now + 500}"></div>`
    + `<div id="inseason" hidden data-from="${now - 50}" data-until="${now + 500}"></div>`
    + `<h2 id="started" data-starts="${now - 5}" data-then="Current event">Next event</h2>`
    + `<h2 id="soon" data-starts="${now + 500}" data-then="Current event">Next event</h2>`);
  wireControls(document, window);
  const box = document.querySelector('.toggles input');
  box.dispatch('change');
  assert.deepEqual(document.querySelectorAll('.s-avg').map((layer) => layer.style.display), ['none', undefined]);
  box.checked = true;
  box.dispatch('change');
  assert.equal(document.querySelector('.s-avg').style.display, '');
  assert.equal(document.getElementById('over'), null);
  assert.equal(document.getElementById('early'), null);
  assert.ok(document.getElementById('ahead'));
  assert.equal(document.getElementById('inseason').hidden, false);
  assert.deepEqual(['started', 'soon'].map((id) => document.getElementById(id).textContent), ['Current event', 'Next event']);
});

const POPUP = '<div id="winmodal" style="display:none"><h3 id="winmodal-title"></h3><a id="winmodal-profile" hidden></a><button id="winmodal-x"></button>'
  + '<div id="winmodal-list"></div></div>';
const LINKS = [
  { n: 'Night 1', d: '2026-01-01', u: 'https://www.start.gg/tournament/one', g: 'Weekly', c: '#111' },
  {
    n: 'Night 2', d: '2026-01-08', u: 'https://www.start.gg/tournament/two', g: 'Weekly', c: '#111',
    also: [{ n: 'Side', u: 'https://www.start.gg/tournament/side' }],
  },
];
// a page whose lists came before anyone pressed anything
const alreadyLoaded = () => ({ then: (open) => open() });
function popupPage(html, popups) {
  const page = fakePage(`${html}${POPUP}`);
  wirePopup(page.document, page.window, popups, LINKS, alreadyLoaded);
  const [popup, title, list] = ['winmodal', 'winmodal-title', 'winmodal-list'].map(page.document.getElementById);
  return { ...page, popup, title, list, isOpen: () => popup.style.display === 'block' };
}

test('a number opens the list behind it, with each group under one header', () => {
  const { document, title, list, isOpen } = popupPage(
    '<button class="clickable" data-k="wins"><b>2</b></button><button class="clickable" data-k="total"></button><i class="clickable"></i>',
    {
      wins: {
        title: 'Ann · 2 wins', links: [0, 1], sets: [[0, 77, 'beat Bo 2–1'], [1, null, 'beat Cy']],
      },
      total: { title: 'Everything', from: ['wins', 'gone'], items: ['<b>Sum</b>'], html: '<p>note</p>' },
    },
  );
  const [wins, total, nothing] = document.querySelectorAll('.clickable');
  wins.querySelector('b').click();
  assert.ok(isOpen());
  assert.equal(title.textContent, 'Ann · 2 wins');
  assert.equal(document.focused.id, 'winmodal-x');
  assert.deepEqual(list.querySelectorAll('a').map((link) => link.getAttribute('href')), [
    LINKS[0].u, LINKS[1].u, LINKS[1].also[0].u,
    // start.gg only opens a set under its event's path
    `${LINKS[0].u}/set/77`, LINKS[1].u,
  ]);
  assert.equal(list.innerHTML.split('Weekly').length, 2);
  // a total shows the lists it's made of, so it can't drift from them
  total.click();
  assert.equal(title.textContent, 'Everything');
  assert.equal(list.querySelectorAll('a').length, 3);
  assert.match(list.innerHTML, /<b>Sum<\/b>.*<p>note<\/p>/);
  title.textContent = '';
  nothing.click();
  assert.equal(title.textContent, '');
});

test('closing a popup opened from inside another goes back to where the first one came from', () => {
  const { document } = popupPage('<button class="clickable" data-k="all"></button>', {
    all: { title: 'All', html: '<button class="clickable" data-k="ann"></button>' }, ann: { title: 'Ann', links: [0] },
  });
  const source = document.querySelector('.clickable');
  source.click();
  document.getElementById('winmodal-list').querySelector('.clickable').click();
  assert.equal(document.getElementById('winmodal-title').textContent, 'Ann');
  document.getElementById('winmodal-x').click();
  assert.equal(document.focused, source);
});

test('a popup about someone has a button to their start.gg account, and one about nobody has none', () => {
  const { document } = popupPage('<i class="clickable" data-k="ann"></i><i class="clickable" data-k="all"></i>', {
    ann: { title: 'Ann · 2 wins', player: { name: '<b>Ann', slug: 'user/aaa' }, links: [0] }, all: { title: 'Everything', links: [1] },
  });
  const [ann, all] = document.querySelectorAll('.clickable');
  const profile = document.getElementById('winmodal-profile');
  ann.click();
  assert.deepEqual([profile.hidden, profile.getAttribute('href'), profile.getAttribute('aria-label')], [
    false, 'https://www.start.gg/user/aaa', "Open <b>Ann's start.gg profile",
  ]);
  all.click();
  assert.ok(profile.hidden && !profile.matches('a[href]'));
});

test('lists in a file come once the page is up, or on a click, and a failed one is tried again', async () => {
  const page = fakePage(`<button class="clickable" data-k="wins"></button><i class="dot" data-x="A dot" data-y="1"></i>${POPUP}`);
  const { document, window } = page;
  const answers = [{ ok: false, status: 500 }, { ok: false, status: 500 }, {
    ok: true, json: async () => ({ popups: { wins: { title: 'Ann', links: [1] } }, links: LINKS }),
  }];
  const asked = [], onLoad = [];
  window.fetch = async (file) => {
    asked.push(file);
    return answers.shift() ?? assert.fail('asked again for lists it has');
  };
  window.addEventListener = (type, listener) => onLoad.push([type, listener]);
  let tips;
  loadLists(document, window, 'lists/a.json', wirePopup, (doc, win, popups) => { tips = popups; });
  assert.deepEqual([asked, onLoad.map(([type]) => type)], [[], ['load']]);
  const settled = () => new Promise(setImmediate);
  const [button, dot] = [document.querySelector('.clickable'), document.querySelector('.dot')];
  const title = document.getElementById('winmodal-title');
  button.click();
  await settled();
  assert.match(title.textContent, /^Couldn't load this list/);
  // a dot with no list still says its own values
  dot.click();
  await settled();
  assert.equal(title.textContent, 'A dot');
  onLoad[0][1]();
  await settled();
  button.click();
  await settled();
  assert.equal(title.textContent, 'Ann');
  assert.equal(document.getElementById('winmodal-list').querySelector('a').getAttribute('href'), LINKS[1].u);
  assert.equal(tips.wins.title, 'Ann');
  assert.deepEqual(asked, Array(3).fill('lists/a.json'));
});

test('a popup closes by its button, the space around it or Escape, and gives the focus back', () => {
  const { document, popup, isOpen } = popupPage('<button class="clickable" data-k="k"><a href="x">link</a></button>', {
    k: { title: 't' },
  });
  const button = document.querySelector('.clickable');
  const closers = [
    () => document.getElementById('winmodal-x').click(), () => popup.click(), () => document.dispatch('keydown', { key: 'Escape' }),
  ];
  for (const closeIt of closers) {
    button.click();
    assert.ok(isOpen() && document.classList.contains('popup-open'));
    closeIt();
    assert.ok(!isOpen() && !document.classList.contains('popup-open'));
    assert.equal(document.focused, button);
  }
  button.click();
  document.getElementById('winmodal-title').click();
  document.dispatch('keydown', { key: 'a' });
  assert.ok(isOpen());
  // a link inside something that opens a popup is still a link
  popup.click();
  button.querySelector('a').click();
  assert.ok(!isOpen());
});

test('tab goes around inside an open popup, and is left alone when it\'s closed', () => {
  const { document } = popupPage('<button class="clickable" data-k="k">wins</button>', { k: { title: 't', links: [0, 1] } });
  let kept = 0;
  const tab = (shiftKey = false) => document.dispatch('keydown', { key: 'Tab', shiftKey, preventDefault: () => { kept++; } });
  tab();
  assert.equal(kept, 0);
  document.querySelector('.clickable').click();
  const [closing, ...links] = document.getElementById('winmodal').querySelectorAll('button,a[href]');
  assert.equal(document.activeElement, closing);
  tab();
  assert.deepEqual([kept, document.activeElement === closing], [0, true]);
  tab(true);
  assert.ok(document.activeElement === links.at(-1));
  tab();
  assert.deepEqual([kept, document.activeElement === closing], [2, true]);
});

test('on a touch screen a tap takes the nearest dot it could have meant', () => {
  const { document, window, title, isOpen } = popupPage(`<svg><rect/>${['far', 'near', 'hidden']
    .map((name) => `<circle class="dot" data-x="${name}" data-y="1"/>`).join('')}</svg><p>text</p>`, {});
  const [far, near, hidden] = document.querySelectorAll('.dot');
  const at = (left, width = 6) => ({ left, top: 100, width, height: 6 });
  [far.rect, near.rect, hidden.rect] = [at(120), at(104), at(100, 0)];
  const tap = (clientX) => document.querySelector('rect').dispatch('click', { clientX, clientY: 103 });
  tap(100);
  assert.ok(!isOpen(), 'a mouse can hit a dot by itself');
  window.matchMedia = () => ({ matches: true });
  tap(400);
  document.querySelector('p').click();
  assert.ok(!isOpen());
  tap(100);
  assert.equal(title.textContent, 'near');
});

// a 100 by 100 chart shown at twice its size, from 2026-01-01 to 2026-04-11 and up to 50
const START = Date.UTC(2026, 0, 1, 12) / 1000;
const chart = (shape) => `<svg viewBox="0 0 100 100" data-x0="${START}" data-x1="${START + 100 * 86400}" data-ymax="50"`
  + ` data-padl="0" data-padr="0" data-padt="0" data-padb="0">${shape}</svg>`;
function tipsPage(shape, popups = {}) {
  const page = fakePage(chart(shape));
  const scaled = (by) => ({ x, y }) => ({ x: x * by, y: y * by });
  Object.assign(page.document.querySelector('svg'), {
    createSVGPoint: () => ({ matrixTransform(matrix) { return matrix(this); } }),
    getScreenCTM: () => Object.assign(scaled(2), { inverse: () => scaled(0.5) }),
  });
  chartTips(page.document, page.window, popups);
  const tip = page.document.body.children.at(-1);
  Object.assign(tip, { offsetWidth: 80, offsetHeight: 30 });
  const mark = page.document.querySelector('.hit') ?? page.document.querySelector('.dot');
  const move = (clientX, clientY, type = 'mousemove') => {
    mark.dispatch(type, { clientX, clientY });
    return tip.style.display === 'block' ? tip.textContent : null;
  };
  return { ...page, tip, mark, move };
}

test('a line says its date and value under the mouse, whichever shape draws it', () => {
  const shapes = {
    line: '<line class="hit" data-series="trend" x1="0" y1="100" x2="100" y2="0"/>',
    polyline: '<polyline class="hit" data-series="trend" points="0,100 50,50 100,0"/>',
    path: '<path class="hit" data-series="trend" d="M 0,50 H 50 V 50 H 100 V 0"/>',
  };
  for (const [name, shape] of Object.entries(shapes)) {
    const { move, document } = tipsPage(shape);
    assert.equal(move(100, 100), 'trend\nX: 2026-02-20\nY: 25', name);
    // the marker sits on the line, not under the mouse
    move(104, 100);
    assert.equal(document.querySelectorAll('.snapdot').length, 1, name);
    assert.ok(Number(document.querySelector('.snapdot').getAttribute('cy')) <= 50, name);
  }
});
