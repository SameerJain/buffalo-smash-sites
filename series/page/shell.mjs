// the page around the cards: its head, header, menu and scripts
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readJSON } from '../shared/files.mjs';
import { numbersCard } from './cards/numbers.mjs';
import { inSeason, SCHOOL_YEAR, thisYearCard, YEAR } from './cards/wrapped.mjs';
import { clipsBox, clipsButton, CROSS, icon } from './clips.mjs';
import { windowBoxes, windowButtons } from './windows.mjs';
import { liveBox } from './live-box.mjs';
import { heldEvents, nextEventCard, savedNext } from './next-event.mjs';
import { esc, seriesSwitcher, socialLinks } from './page.mjs';
import { ANALYTICS_TAGS, listsScript, PAGE_SCRIPTS } from './scripts.mjs';
import { sectionsOf } from './sections.mjs';
import { shareTags } from './share.mjs';
import { PAGE_CSS } from './styles.mjs';
import { narrowedTo, optionsOf, tintOf, viewBox } from './view-box.mjs';

const POPUP = '<div id="winmodal" role="dialog" aria-modal="true" aria-labelledby="winmodal-title" '
  + 'style="display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:90">'
  + '<div style="background:var(--card);color:var(--fg);width:min(520px,92vw);box-sizing:border-box;margin:8vh auto;'
  + 'padding:16px;border-radius:2px;max-height:76vh;overflow:auto">'
  + '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h3 id="winmodal-title" style="margin:0"></h3>'
  + '<a id="winmodal-profile" class="nextevent-go" target="_blank" rel="noopener noreferrer" hidden>start.gg</a>'
  + '<button id="winmodal-x" aria-label="close" class="cross" style="border:1px solid var(--control-line);'
  + 'border-radius:2px;background:var(--card);color:var(--fg);cursor:pointer">' + icon(CROSS) + '</button></div>'
  + '<div id="winmodal-list" style="margin-top:8px"></div></div></div>';

// the icon goes in the page itself, so a saved page keeps it
function iconOf({ cfg, out }) {
  const file = cfg.favicon ? path.join(out, cfg.favicon) : fileURLToPath(new URL('favicon.png', import.meta.url));
  if (!existsSync(file)) return null;
  const type = path.extname(file) === '.svg' ? 'image/svg+xml' : 'image/png';
  return { type, url: `data:${type};base64,${readFileSync(file).toString('base64')}` };
}

function head(page) {
  const { cfg, view } = page;
  const icon = iconOf(page);
  const iconLink = icon ? `<link rel="icon" type="${icon.type}" href="${icon.url}">` : '';
  const { title, tags } = shareTags(page, icon?.url);
  // the tags go before the css, since a link preview can stop reading a page this long
  return '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + `${tintOf(view) ? `<meta name="theme-color" content="${tintOf(view)}">` : ''}
<title>${esc(title)}</title>${tags}${iconLink}${cfg.analytics ? ANALYTICS_TAGS : ''}
<link rel="preload" href="fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<style>${PAGE_CSS}</style>`;
}

const placed = ({ seasonal }, html) => (seasonal ? inSeason(html, seasonal) : html);

function menu(sections, viewing) {
  const top = viewing ? `<a class="navnow" href="#viewswitch"><small>Viewing</small>${esc(viewing)}</a>\n`
    + '<a class="navtop" href="#viewswitch">Options</a>\n' : '';
  return `<nav class="side">${top}${sections.map((section) => placed(section, `<span class="navhead">${esc(section.name)}</span>\n`
    + section.cards.map(({ id, label }) => `<a href="#${id}">${esc(label)}</a>`).join('\n'))).join('\n')}</nav>`;
}

// a moon to go dark and a sun to come back, and base.css shows the one that applies
const DARK_BUTTON = '<button id="darkbtn" aria-label="Dark mode" title="Dark mode" aria-pressed="false">'
  + '<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  + '<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/>'
  + '<path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1"/></svg></button>';

export function pageHtml(page) {
  const { cfg, slug, registry, series, dir, view, listsFile } = page;
  const next = nextEventCard(savedNext(dir), { last: heldEvents(dir).at(-1), tz: series.schedule?.tz, homeNames: cfg.homeNames });
  // the whole-history totals read before the view options that narrow them, so the numbers card sits above the controls and
  // not in the sections. the menu keeps its link, which lands on the card up top
  const numbers = numbersCard(page);
  const sections = sectionsOf(page);
  const lede = cfg.lede ? `<p class="lede">${esc(cfg.lede)}</p>` : '';
  const menuSections = [...(numbers ? [{ name: numbers.label, cards: [numbers] }] : []), ...sections];
  return `<!DOCTYPE html>
<html lang="en"><head>${head(page)}
</head><body${view ? ` data-view="${view.events}"` : ''}>
<header class="pagehead"><h1>${esc([cfg.formalTitle, ...narrowedTo(page)].join(' - '))}</h1>${lede}${seriesSwitcher(slug, registry)}${socialLinks(cfg.social)}<div id="topbuttons">${clipsButton(page.clips)}${windowButtons(cfg.windows)}</div></header>
${clipsBox(page.clips)}${windowBoxes(cfg.windows)}
${liveBox(page)}${thisYearCard(page, YEAR)}${thisYearCard(page, SCHOOL_YEAR)}${next}${numbers?.html ?? ''}${viewBox(page)}
<div id="toolbar"><button id="navtoggle" >Hide menu</button> ${DARK_BUTTON}</div>
${menu(menuSections, optionsOf(page).map((option) => option.chosen).join(' · '))}
${sections.map((section) => placed(section,
    `<div class="sectionhead">${esc(section.name)}</div>\n${section.cards.map(({ html }) => html).join('\n')}`)).join('\n')}
</body>
${PAGE_SCRIPTS}
${POPUP}
${listsScript(listsFile)}
</html>`;
}
