// the clips behind both sites' Clips buttons, in series/data/clips.db. node series/clips.mjs adds to it and hides from it
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ROOT } from './files.mjs';

export const CLIPS_DB = path.join(ROOT, 'series/data/clips.db');
export const VIDEOS = path.join(ROOT, 'series/data/clips');
export const PLACES = ['first', 'normal', 'last', 'hidden'];

// url is the clip on Twitch or X, and video is our own copy, in series/data/clips. a clip has one or both.
// original is the hash of the file our copy was made from, so the same recording can't go in twice.
// made is the day it's from, platform is Twitch, X or Discord, and picture is the small one in the list, next to the videos.
// found_by is refresh for one the refresh picked, which it can take back out, and hand for the rest
const SCHEMA = `CREATE TABLE IF NOT EXISTS clips (
  id INTEGER PRIMARY KEY,
  series TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  url TEXT,
  video TEXT,
  original TEXT,
  views INTEGER NOT NULL DEFAULT 0,
  place TEXT NOT NULL DEFAULT 'normal' CHECK (place IN ('${PLACES.join("', '")}')),
  found_by TEXT NOT NULL DEFAULT 'hand' CHECK (found_by IN ('hand', 'refresh')),
  note TEXT NOT NULL DEFAULT '',
  made TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL DEFAULT '',
  picture TEXT NOT NULL DEFAULT '',
  CHECK (url IS NOT NULL OR video IS NOT NULL),
  UNIQUE (series, url),
  UNIQUE (series, original)
) STRICT`;

// runs use on the open database and closes it after, whatever happens
export function withClips(use, file = CLIPS_DB) {
  const db = new DatabaseSync(file);
  try {
    db.exec(SCHEMA);
    return use(db);
  } finally {
    db.close();
  }
}

export const clipsOf = (db, series) => db.prepare('SELECT * FROM clips WHERE series = ? ORDER BY id').all(series).map((row) => ({ ...row }));

export function addClip(db, { series, title = '', url = null, video = null, original = null, views = 0, place = 'normal', foundBy = 'hand', note = '', made = '', platform = '', picture = '' }) {
  const twin = db.prepare('SELECT id FROM clips WHERE series = ? AND (url = ? OR original = ?)').get(series, url, original);
  if (twin) throw new Error(`that clip is already there, as number ${twin.id}`);
  const { lastInsertRowid } = db.prepare(
    'INSERT INTO clips (series, title, url, video, original, views, place, found_by, note, made, platform, picture) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(series, title, url, video, original, views, place, foundBy, note, made, platform, picture);
  return Number(lastInsertRowid);
}

export function placeClip(db, id, place) {
  const { changes } = db.prepare('UPDATE clips SET place = ? WHERE id = ?').run(place, id);
  if (!changes) throw new Error(`there's no clip number ${id}`);
}

// what a refresh found on Twitch. views change on every clip, and only one a refresh put there can come out, unless someone
// has placed it since. a hidden one that left would come back showing
export function saveFound(db, series, found) {
  db.exec('BEGIN');
  try {
    const before = clipsOf(db, series);
    const urls = new Set(found.map(({ url }) => url));
    for (const { id, url, place, found_by: by } of before) {
      if (by === 'refresh' && place === 'normal' && !urls.has(url)) db.prepare('DELETE FROM clips WHERE id = ?').run(id);
    }
    for (const { title, url, views, made } of found) {
      const old = before.find((clip) => clip.url === url);
      if (old) db.prepare('UPDATE clips SET views = ? WHERE id = ?').run(views, old.id);
      else addClip(db, { series, title, url, views, made, platform: 'Twitch', foundBy: 'refresh' });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
