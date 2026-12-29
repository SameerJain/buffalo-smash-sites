// saves the start.gg histories the Notable upsets are rated by. all of them take hours, so it's run by hand, and stopping it
// loses a page at most. the next build ranks with whatever is saved
// usage: node --env-file=.env series/backfill/upsets.mjs [how many players, or everyone left]
import path from 'node:path';
import { setRequestGap } from '../../src/startgg/queue.js';
import { getSetHistory } from '../../src/startgg/sets.js';
import { REQUEST_GAP } from '../scrape/lookups.mjs';
import { everySeries, readFolders, readJSON, ROOT, writeAtomic } from '../shared/files.mjs';
import { asScript } from '../shared/script.mjs';
import { collectLocalCandidates } from '../stats/global-upsets.mjs';
import { loadPlayerIdentities } from '../stats/players.mjs';

const CACHE_FILE = 'series/data/global-player-history.json';

// everything start.gg has on one player. only totalPages says when to stop, since a page in the middle can be empty
export async function fetchPlayerHistory(id, players, { fetchPage = getSetHistory, save = () => {} } = {}) {
  const entry = players[id] ??= { sets: [], totalPages: null, pagesFetched: [], complete: false };
  for (let page = 1; page <= Math.max(1, entry.totalPages ?? 1); page++) {
    if (entry.pagesFetched.includes(page)) continue;
    const { sets, totalPages } = await fetchPage(id, page);
    if (!Number.isInteger(totalPages) || !Array.isArray(sets)) throw new Error(`start.gg sent no history for ${id}, page ${page}`);
    entry.totalPages = Math.max(entry.totalPages ?? 0, totalPages);
    entry.sets = [...new Map([...entry.sets, ...sets].map((set) => [String(set.id), set])).values()];
    entry.pagesFetched.push(page);
    entry.complete = entry.pagesFetched.length >= entry.totalPages;
    save();
  }
}

// everyone in a saved singles set whose history isn't all here, whoever is in the most sets first. a merged person needs every
// account's history, but a guest merged by name alone has none of its own
export function playersLeft(rows, players, { folded, guessed }) {
  const sets = new Map();
  for (const { winner, loser } of collectLocalCandidates(rows, Object.fromEntries(folded)).candidates) {
    for (const { playerId } of [winner, loser]) sets.set(playerId, (sets.get(playerId) ?? 0) + 1);
  }
  for (const [id, person] of folded) if (sets.has(String(person)) && !guessed.has(id)) sets.set(String(id), sets.get(String(person)));
  return [...sets].filter(([id]) => !players[id]?.complete).sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export async function run([limit = Infinity], root = ROOT, fetchPage = getSetHistory) {
  if (!(Number(limit) > 0)) throw new Error('usage: node series/backfill/upsets.mjs [how many players]');
  setRequestGap(REQUEST_GAP);
  const file = path.join(root, CACHE_FILE);
  const cache = readJSON(file, { players: {} });
  const rows = everySeries(root).flatMap(({ dir }) => (
    readFolders(dir, ['chars-by-event.jsonl', 'offweek-chars-by-event.jsonl'], ['', 'pre-rebrand', 'melee'])));
  const left = playersLeft(rows, cache.players, loadPlayerIdentities(root));
  const batch = left.slice(0, Number(limit));
  console.log(`${left.length} players left, getting ${batch.length}`);
  for (const [i, id] of batch.entries()) {
    await fetchPlayerHistory(id, cache.players, { fetchPage, save: () => writeAtomic(file, `${JSON.stringify(cache)}\n`) });
    console.log(`${i + 1}/${batch.length} player ${id}: ${cache.players[id].sets.length} sets`);
  }
}

asScript(import.meta.url, run);
