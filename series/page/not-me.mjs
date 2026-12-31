// /not-me keeps the browser that opens it out of the site's analytics, and /not-me?off counts it again. nothing links to it
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from '../shared/files.mjs';
import { isMarked, sayMarked } from './browser/not-me.mjs';
import { call, inlineScript } from './scripts.mjs';
import { withPolicy } from './security.mjs';

// the server sets the cookie, since Safari drops one a script set after 7 days. 400 days is the most a browser keeps one
const rule = (when, seconds) => ({
  source: '/not-me',
  [when]: [{ type: 'query', key: 'off' }],
  headers: [
    { key: 'Set-Cookie', value: `notme=1; Path=/; Max-Age=${seconds}; Secure; SameSite=Lax` },
    { key: 'Cache-Control', value: 'no-store' },
  ],
});
export const NOT_ME_RULES = [rule('missing', 34560000), rule('has', 0)];

export function writeNotMe(out) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Not me</title></head>
<body><p></p>${inlineScript(call(sayMarked, isMarked))}</body></html>
`;
  mkdirSync(path.join(out, 'not-me'), { recursive: true });
  writeAtomic(path.join(out, 'not-me/index.html'), withPolicy(html));
}
