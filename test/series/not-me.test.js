// opening /not-me once keeps a browser's visits out of the analytics
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { NOT_ME_RULES, writeNotMe } from '../../series/page/not-me.mjs';
import { ANALYTICS_TAGS } from '../../series/page/scripts.mjs';
import { tempFolder } from '../helpers/temp-folder.js';

const run = (html, document, window = {}) => {
  new Function('document', 'window', html.match(/<script>([\s\S]*?)<\/script>/)[1])(document, window);
  return window;
};

test('a marked browser sends nothing, and any other one is counted as before', () => {
  const view = { type: 'pageview', url: 'https://ub.example/' };
  const sent = (cookie) => {
    const { vaq } = run(ANALYTICS_TAGS, { cookie });
    const [, beforeSend] = [...vaq].map((call) => [...call]).find(([name]) => name === 'beforeSend');
    return beforeSend(view);
  };
  for (const cookie of ['notme=1', 'a=b; notme=1', 'notme=1; a=b']) assert.equal(sent(cookie), null, cookie);
  for (const cookie of ['', 'a=b', 'notme=10', 'xnotme=1', 'notme=']) assert.equal(sent(cookie), view, cookie);
});

test('/not-me sets the cookie, /not-me?off takes it away, and the page says which it is', (t) => {
  const cookieOf = ({ headers }) => headers.find(({ key }) => key === 'Set-Cookie').value;
  const [on, off] = NOT_ME_RULES;
  assert.deepEqual([on.source, off.source, on.missing, off.has], ['/not-me', '/not-me', off.has, [{ type: 'query', key: 'off' }]]);
  assert.equal(cookieOf(on), 'notme=1; Path=/; Max-Age=34560000; Secure; SameSite=Lax');
  assert.match(cookieOf(off), /^notme=1; Path=\/; Max-Age=0;/);

  const dir = tempFolder(t);
  writeNotMe(dir);
  const html = readFileSync(path.join(dir, 'not-me/index.html'), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex">/);
  const said = (cookie) => {
    const line = {};
    run(html, { cookie, querySelector: () => line });
    return line.textContent;
  };
  assert.deepEqual([said('notme=1'), said('')], ['This browser is no longer counted.', 'This browser is counted.']);
});
