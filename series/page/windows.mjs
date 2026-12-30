// the buttons at the top that open a window of text and links, from `windows` in a site's config. the browser opens and
// closes them by itself, so they work without a script
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc } from './page.mjs';

const PHOTOS = fileURLToPath(new URL('../data/photos/', import.meta.url));

const link = ({ name, url }) => `<a href="${esc(url)}">${esc(name)}</a>`;
const list = (tag, items) => `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
const line = (x, width, y) => `<path d="M${x - width / 2} ${y}h${width}"/>`;

// drawn from its platforms, since the game's own pictures aren't ours to use
const stage = ({ name, about, platforms }) => `<li><svg viewBox="-4 0 108 44" aria-hidden="true">${line(50, 100, 40)}`
  + `${platforms.map(([x, width, up]) => line(x, width, 40 - up)).join('')}</svg><b>${esc(name)}</b><small>${esc(about)}</small></li>`;

const ranking = ({ season, names, from, url }) => `<li><h4>${esc(season)}</h4>${list('ol', names.map(esc))}`
  + `<small>From ${url ? link({ name: from, url }) : esc(from)}</small></li>`;

const photo = ({ file, about, by, from, url, license }) => `<figure><img src="photos/${esc(file)}" alt="${esc(about)}" loading="lazy">`
  + `<figcaption>${esc(about)}<small>By ${esc(by)}, from ${link({ name: from, url })}${license ? `, ${link(license)}` : ''}</small></figcaption></figure>`;

const PARTS = {
  heading: (text) => `<h3>${esc(text)}</h3>`,
  text: (lines) => lines.map((text) => `<p>${esc(text)}</p>`).join(''),
  list: (items) => list('ul', items.map(esc)),
  links: (links) => list('ul', links.map((each) => link(each) + (each.note ? `: ${esc(each.note)}` : ''))),
  stages: (stages) => `<ul class="stages">${stages.map(stage).join('')}</ul>`,
  ranks: (ranks) => `<ul class="ranks">${ranks.map(ranking).join('')}</ul>`,
  photos: (photos) => `<div class="photos">${photos.map(photo).join('')}</div>`,
};
const partHtml = (part) => Object.entries(PARTS).map(([kind, html]) => (part[kind] ? html(part[kind]) : '')).join('');

export const windowButtons = (windows = []) => windows
  .map(({ id, button }) => `<button popovertarget="${id}">${esc(button)}</button>`).join('');

export const windowBoxes = (windows = []) => windows.map(({ id, title, parts }) => `<div popover class="window" id="${id}" role="dialog" aria-labelledby="${id}-title">
<div class="windowtop"><h2 id="${id}-title">${esc(title)}</h2><button popovertarget="${id}" popovertargetaction="hide" aria-label="Close" autofocus>✕</button></div>
${parts.map(partHtml).join('\n')}
</div>`).join('\n');

// puts the photos the windows show in the built site, and takes out ones they don't show anymore
export function copyPhotos({ out, cfg }, from = PHOTOS) {
  const shown = (cfg.windows ?? []).flatMap(({ parts }) => parts.flatMap(({ photos = [] }) => photos.map(({ file }) => file)));
  const to = path.join(out, 'photos');
  mkdirSync(to, { recursive: true });
  for (const file of readdirSync(to)) if (!shown.includes(file)) rmSync(path.join(to, file));
  for (const file of shown) copyFileSync(path.join(from, file), path.join(to, file));
}
