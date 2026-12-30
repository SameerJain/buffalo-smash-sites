// adds, lists, moves and hides the clips behind the Clips button
// usage: node series/clips.mjs list [series]
//        node series/clips.mjs add <series> <Twitch or X link, or a video file> [--title "..."] [--url link] [--made 2026-01-31] [--source "Discord clips"] [--note "..."]
//        node series/clips.mjs first|normal|last|hidden <number>
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { playable } from './page/clips.mjs';
import { addClip, CLIPS_DB, clipsOf, PLACES, placeClip, VIDEOS, withClips } from './shared/clip-db.mjs';
import { readRegistry } from './shared/files.mjs';
import { asScript } from './shared/script.mjs';

const hashOf = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

// 720p that starts playing before the rest is here. the limit on its size keeps a site under what Vercel takes in one deploy
const FFMPEG = [
  '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_chapters', '-1',
  '-vf', "scale=-2:'min(720,trunc(ih/2)*2)'", '-fpsmax', '60', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27',
  '-maxrate', '2500k', '-bufsize', '4M', '-pix_fmt', 'yuv420p', '-g', '120', '-c:a', 'aac', '-b:a', '96k', '-ac', '2',
  '-movflags', '+faststart',
];

export function encode(from, to, run = spawnSync) {
  const { status, error } = run('ffmpeg', ['-v', 'error', '-y', '-i', from, ...FFMPEG, to], { stdio: 'inherit' });
  if (error || status !== 0) throw new Error(`ffmpeg couldn't turn ${from} into a clip${error ? `: ${error.message}` : ''}`);
}

// the small picture in the list, from two seconds in
export function takePicture(from, to, run = spawnSync) {
  const crop = 'scale=240:135:force_original_aspect_ratio=increase,crop=240:135';
  const { status } = run('ffmpeg', ['-v', 'error', '-y', '-ss', '2', '-i', from, '-frames:v', '1', '-vf', crop, '-quality', '60', to], { stdio: 'inherit' });
  return status === 0 && existsSync(to);
}

export function main(args, { file = CLIPS_DB, folder = VIDEOS, registry = readRegistry(), make = encode, draw = takePicture, log = console.log } = {}) {
  const { values, positionals: [command, target, source] } = parseArgs({
    args, allowPositionals: true, options: { title: { type: 'string' }, url: { type: 'string' }, note: { type: 'string' }, made: { type: 'string' }, source: { type: 'string' } },
  });
  const known = (series) => {
    if (!registry[series]) throw new Error(`series is one of ${Object.keys(registry).join(', ')}`);
    return series;
  };
  return withClips((db) => {
    if (command === 'list') {
      for (const series of target ? [known(target)] : Object.keys(registry)) {
        for (const { id, place, title, url, video } of clipsOf(db, series)) log([id, series, place, title || '(no title)', url ?? video].join('  '));
      }
      return undefined;
    }
    if (PLACES.includes(command)) return placeClip(db, Number(target), command);
    if (command !== 'add' || !source) throw new Error('say list, add <series> <link or file>, or first, normal, last or hidden and a clip number');
    const clip = { series: known(target), ...values };
    if (!existsSync(source)) clip.url = source;
    if (clip.url) clip.source ??= playable(clip, 'localhost').site;
    if (clip.made && !/^\d{4}-\d\d-\d\d$/.test(clip.made)) throw new Error('--made is a day like 2026-01-31');
    if (existsSync(source)) {
      clip.original = hashOf(source);
      const twin = clipsOf(db, target).find(({ original, url }) => original === clip.original || (clip.url && url === clip.url));
      if (twin) throw new Error(`that clip is already there, as number ${twin.id}`);
      mkdirSync(folder, { recursive: true });
      const made = path.join(folder, 'new.mp4');
      make(source, made);
      // named by what's in it, so a browser can keep it for good
      clip.video = `${hashOf(made).slice(0, 16)}.mp4`;
      renameSync(made, path.join(folder, clip.video));
      const drawn = path.join(folder, 'new.webp');
      if (draw(path.join(folder, clip.video), drawn)) {
        clip.picture = `${hashOf(drawn).slice(0, 16)}.webp`;
        renameSync(drawn, path.join(folder, clip.picture));
      }
    }
    const id = addClip(db, clip);
    log(`added as number ${id}`);
    return id;
  }, file);
}

asScript(import.meta.url, (args) => main(args));
