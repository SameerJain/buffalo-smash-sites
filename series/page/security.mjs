// what the browser is told these pages may do. they're static with no login, so what's worth protecting is whoever's
// reading them: anyone can set a start.gg tag or a tournament name to anything, and those get printed into the pages.
// escaping them is the first line. this is the second, so a slip in the escaping can't run anything
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { OUTSIDE } from './player-map.mjs';
import { ANALYTICS_PATH, LIVE_PICTURES, LIVE_PLAYER, TRUSTED } from './scripts.mjs';

// browsers turn every line ending into \n before hashing a script, and Function.toString() keeps a checkout's \r\n
const hashOf = (script) => `'sha256-${createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64')}'`;
const MARKED_SCRIPT = new RegExp(`<script>${TRUSTED.replace(/[/*]/g, '\\$&')}([\\s\\S]*?)</script\\s*>`, 'gi');

// tags are baked into a page at build time, so hashing every script in it would vouch for one that got in through a tag
export function inlineScriptHashes(html) {
  return [...new Set([...html.matchAll(MARKED_SCRIPT)].map(([, body]) => hashOf(body)))];
}

const inlineScriptCount = (html) => [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)/gi)].length;

// the exact Leaflet files rather than all of unpkg, which serves every package on npm. analytics is the site's own
// address when it has vercel analytics on. that comes from the config and not the page, since a tag could say anything
export function pagePolicy(html, { analytics = null, frames = [], live = false, videos = false } = {}) {
  const map = html.includes(OUTSIDE.js);
  const players = [...frames, ...(live ? [LIVE_PLAYER] : [])];
  const scripts = [
    ...inlineScriptHashes(html),
    ...(map ? [OUTSIDE.js] : []),
    ...(analytics ? [`${analytics}${ANALYTICS_PATH}script.js`] : []),
  ];
  return [
    "default-src 'none'",
    `script-src ${scripts.join(' ') || "'none'"}`,
    // 'self' is the file of lists behind the popups, and live is asking Twitch whether a channel's on
    `connect-src ${analytics ? `${analytics}${ANALYTICS_PATH} ` : ''}${live ? `${LIVE_PICTURES} ` : ''}'self'`,
    // thousands of style="" attributes, and a style can't run anything
    `style-src 'unsafe-inline'${map ? ` ${OUTSIDE.css}` : ''}`,
    // data: is the favicon
    `img-src 'self' data:${map ? ` ${new URL(OUTSIDE.tiles.split('{')[0]).origin}` : ''}`,
    ...(html.includes('@font-face') ? ["font-src 'self'"] : []),
    // the players in the Clips window and the live stream's, from the config like analytics
    ...(players.length ? [`frame-src ${players.join(' ')}`] : []),
    ...(videos ? ["media-src 'self'"] : []),
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

// after the charset, which has to stay in the first 1024 bytes, and ahead of anything the policy should cover
export function withPolicy(html, options) {
  const charset = /<meta charset="utf-8">/i;
  if (!charset.test(html)) throw new Error('page has no charset to put its content security policy after');
  // the browser blocks these either way. this says why, since it's either a tag getting past the escaping or a new script missing TRUSTED
  const unmarked = inlineScriptCount(html) - [...html.matchAll(MARKED_SCRIPT)].length;
  if (unmarked) console.error(`[security] ${unmarked} inline script(s) without the build's mark left out of the page's policy`);
  const policy = `<meta http-equiv="Content-Security-Policy" content="${pagePolicy(html, options)}">`;
  return html.replace(charset, (tag) => `${tag}${policy}`).replaceAll(TRUSTED, '');
}

// frame-ancestors only works as a header, and the rest of a series page's policy is in the page, next to what it hashes
export const SERIES_HEADER_POLICY = "frame-ancestors 'none'; base-uri 'none'; form-action 'none'";

// an SVG opened by its link can run script on the site
export const IMAGES_POLICY = "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'";

// Referrer-Policy stays at the default on purpose: OpenStreetMap turns away tile requests with no referrer.
// no HSTS, since Vercel already sends it on every vercel.app site
const securityHeaders = (policy) => [
  { key: 'Content-Security-Policy', value: policy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

// vercel --prod uploads the whole folder, so what shouldn't be public is listed here. .env.local holds a Vercel token
const NOT_PUBLIC = ['build.mjs', '.env*'];

// every deploy reads these from the folder it uploads, so the builder writes them and a new series gets them too.
// vercel applies every rule that matches, with the last one winning, so the images rule goes after the general one.
// vercel has a browser ask again about every file on every visit, so keep lists the paths that hardly change with how many
// seconds it can hold on to them. more is any other rules
export function writeDeployFiles(folder, policy, imagesPolicy = null, keep = {}, more = []) {
  const headers = [{ source: '/(.*)', headers: securityHeaders(policy) }];
  if (imagesPolicy) headers.push({ source: '/images/(.*)', headers: [{ key: 'Content-Security-Policy', value: imagesPolicy }] });
  for (const [source, seconds] of Object.entries(keep)) {
    headers.push({ source, headers: [{ key: 'Cache-Control', value: `public, max-age=${seconds}` }] });
  }
  headers.push(...more);
  writeFileSync(path.join(folder, 'vercel.json'), `${JSON.stringify({ headers }, null, 2)}\n`);
  writeFileSync(path.join(folder, '.vercelignore'), `${NOT_PUBLIC.join('\n')}\n`);
}
