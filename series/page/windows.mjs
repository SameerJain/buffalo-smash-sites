// the buttons at the top that open a window of text and links, from `windows` in a site's config. the browser opens and
// closes them by itself, so they work without a script
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CROSS, icon } from './clips.mjs';
import { esc } from './page.mjs';

const PHOTOS = fileURLToPath(new URL('../data/photos/', import.meta.url));

const link = ({ name, url }) => `<a href="${esc(url)}">${esc(name)}</a>`;
const image = (pic) => (pic ? `<img src="photos/${esc(pic.file)}" alt="" loading="lazy">` : '');
const row = (each) => `<li${each.pic ? ' class="pictured"' : ''}>${image(each.pic)}${each.url ? link(each) : `<b>${esc(each.name)}</b>`}${each.note ? `<small>${esc(each.note)}</small>` : ''}</li>`;
const list = (tag, items) => `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
const stage = ({ name, pic }) => `<li>${image(pic)}<b>${esc(name)}</b></li>`;

const ranking = ({ season, names, from, url }) => `<li><h4>${esc(season)}</h4>${list('ol', names.map(esc))}`
  + `<small>From ${url ? link({ name: from, url }) : esc(from)}</small></li>`;

const photo = ({ file, about, by, from, url, license }) => `<figure><img src="photos/${esc(file)}" alt="${esc(about)}" loading="lazy">`
  + `<figcaption>${esc(about)}<small>By ${esc(by)}, from ${link({ name: from, url })}${license ? `, ${link(license)}` : ''}</small></figcaption></figure>`;

const PARTS = {
  heading: (text) => `<h3>${esc(text)}</h3>`,
  text: (lines) => lines.map((text) => `<p>${esc(text)}</p>`).join(''),
  list: (items) => list('ul', items.map(esc)),
  links: (links) => `<ul class="${links.some(({ note }) => note) ? 'rows' : 'rows short'}">${links.map(row).join('')}</ul>`,
  stages: (stages) => `<ul class="stages">${stages.map(stage).join('')}</ul>`,
  ranks: (ranks) => `<ul class="ranks">${ranks.map(ranking).join('')}</ul>`,
  photos: (photos) => `<div class="photos">${photos.map(photo).join('')}</div>`,
};
const partHtml = (part) => Object.entries(PARTS).map(([kind, html]) => (part[kind] ? html(part[kind]) : '')).join('');

const pictured = (parts) => parts.flatMap(({ links = [], stages = [] }) => [...links, ...stages]).filter(({ pic }) => pic);

// who made the small pictures, once per place they're from, since a credit under each would bury the list.
// stages don't get one (the owner)
function creditsHtml(parts) {
  const groups = Object.values(Object.groupBy(pictured(parts.map(({ links }) => ({ links }))), ({ pic }) => `${pic.by} ${pic.url}`));
  const credits = groups.map((group) => {
    const { by, from, url, license } = group[0].pic;
    return `${group.map(({ name }) => esc(name)).join(', ')}: ${esc(by)}, from ${link({ name: from, url })}${license ? `, ${link(license)}` : ''}`;
  });
  return groups.length ? `<h3>Picture credits</h3>${list('ul', credits)}` : '';
}

export const windowButtons = (windows = []) => windows
  .map(({ id, button }) => `<button popovertarget="${id}">${esc(button)}</button>`).join('');

export const windowBoxes = (windows = []) => windows.map(({ id, title, parts }) => `<div popover class="window" id="${id}" role="dialog" aria-labelledby="${id}-title">
<div class="windowtop"><h2 id="${id}-title">${esc(title)}</h2><button popovertarget="${id}" popovertargetaction="hide" class="cross" aria-label="Close" autofocus>${icon(CROSS)}</button></div>
${parts.map(partHtml).join('\n')}${creditsHtml(parts)}
</div>`).join('\n');

// puts the photos the windows show in the built site, and takes out ones they don't show anymore
export function copyPhotos({ out, cfg }, from = PHOTOS) {
  const shown = (cfg.windows ?? []).flatMap(({ parts }) => [
    ...parts.flatMap(({ photos = [] }) => photos),
    ...pictured(parts).map(({ pic }) => pic),
  ]).map(({ file }) => file);
  const to = path.join(out, 'photos');
  mkdirSync(to, { recursive: true });
  for (const file of readdirSync(to)) if (!shown.includes(file)) rmSync(path.join(to, file));
  for (const file of shown) copyFileSync(path.join(from, file), path.join(to, file));
}
