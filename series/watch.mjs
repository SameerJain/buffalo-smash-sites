// waits for tonight's event to finish on start.gg, then refreshes that series' pages and pops up a message
// usage: node --env-file=../Sama-tracker/.env series/watch.mjs monday-night-smashball
// finished means the TO has ended every bracket and nothing has changed for 10 minutes, so late fixes and characters get in
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { query } from '../src/startgg/queue.js';
import { DAY, secondsNow } from '../src/time.js';
import { entry, LOCK_FILE } from './refresh.mjs';
import { readJSON, readRegistry, ROOT } from './shared/files.mjs';
import { asScript } from './shared/script.mjs';

const EVERY = 3 * 60;
const SETTLED = 10 * 60;
// a TO can forget to end a side bracket, so it stops waiting this long after the start
const GIVE_UP = 9 * 60 * 60;

const BRACKETS_Q = 'query ($id: ID!) { tournament(id: $id) { events { name state numEntrants updatedAt } } }';
const bracketsOf = async (id) => (await query(BRACKETS_Q, { id }))?.tournament?.events ?? [];

// one nobody entered never gets ended
export const stillGoing = (brackets) => brackets.filter(({ state, numEntrants }) => numEntrants > 0 && state !== 'COMPLETED');

// the name was typed by a TO, so it goes in as a variable and never as part of the command
export function popUp(text, url, { platform = process.platform, start = spawn } = {}) {
  console.log(text, url);
  if (platform !== 'win32') return;
  const command = 'Start-Process $env:URL; (New-Object -ComObject WScript.Shell).Popup($env:TEXT, 0, "Buffalo Smash", 4096)';
  start('powershell', ['-NoProfile', '-Command', command], {
    env: { ...process.env, TEXT: text, URL: url }, stdio: 'ignore', detached: true, windowsHide: true,
  }).unref();
}

export async function watch(slug, {
  registry = readRegistry(), root = ROOT, ask = bracketsOf, refresh = entry, tell = popUp, wait = sleep, now = secondsNow,
  isRefreshing = () => existsSync(LOCK_FILE),
} = {}) {
  const series = registry[slug];
  if (!series) throw new Error(`usage: node series/watch.mjs <${Object.keys(registry).join(' | ')}>`);
  const event = readJSON(path.join(root, series.researchDir, 'next-event.json'));
  if (!event || Math.abs(event.startAt - now()) > DAY) throw new Error(`no ${series.short} event today`);
  console.log(`watching ${event.name}`);

  let going = [];
  for (let last = ''; ; await wait(EVERY * 1000)) {
    let brackets = [];
    try {
      brackets = await ask(event.id);
    } catch (err) {
      console.error('start.gg:', err.message);
    }
    going = stillGoing(brackets);
    const names = going.map(({ name }) => name).join(', ');
    if (names !== last) console.log(new Date(now() * 1000).toLocaleTimeString(), names ? `still going: ${names}` : 'every bracket is done');
    last = names;
    const changed = Math.max(...brackets.map(({ updatedAt }) => updatedAt));
    if (brackets.length && !going.length && now() - changed >= SETTLED) break;
    if (now() - event.startAt > GIVE_UP) break;
  }

  // the scheduled refresh can be in the middle of a run that started too early
  while (isRefreshing()) await wait(60_000);
  const failed = await refresh([slug, '--now']);
  const result = failed ? 'finished, but the update failed. See the log' : 'is done and the page is updated';
  tell(`${event.name} ${result}.${going.length ? ` Never ended: ${going.map(({ name }) => name).join(', ')}.` : ''}`, series.url);
  return failed;
}

asScript(import.meta.url, async ([slug]) => {
  process.exitCode = await watch(slug);
});
