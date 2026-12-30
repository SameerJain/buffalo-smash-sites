// what the page covers, and the TOs behind it
import path from 'node:path';
import { readJSON } from '../../shared/files.mjs';
import { card, esc } from '../page.mjs';
import { profileLink } from '../people.mjs';

// who ran these nights on start.gg, most events first. it only knows who made the tournament there, so a co-TO without
// one doesn't show up. each event keeps the tag its TO had then, so they're counted by account under their newest tag
export function organizersOf(nightIds, dir) {
  const owners = readJSON(path.join(dir, 'organizers.json'), {});
  const profiles = readJSON(path.join(dir, 'organizer-profiles.json'), {});
  const accountOf = (tag) => profiles[tag] ?? tag;
  // ids go up over time, and an object lists them in order, so the newest tag is the one left
  const newest = Object.fromEntries(Object.values(owners).filter(Boolean).map((tag) => [accountOf(tag), tag]));
  const nights = Object.groupBy([...new Set(nightIds)].map((id) => owners[id]).filter(Boolean), (tag) => newest[accountOf(tag)]);
  return Object.entries(nights).sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))
    .map(([tag]) => profileLink(profiles[tag], tag));
}

function ranBy(names) {
  if (!names.length) return '';
  if (names.length === 1) return `<p>The TO who ran these events on start.gg is ${names[0]}.</p>`;
  return `<p>The TOs who ran these events on start.gg are ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.</p>`;
}

export function aboutCard({ cfg, view, nasb, tournaments, dir }) {
  const ids = nasb ? nasb.played.map((bracket) => bracket.tournamentId) : tournaments.map((t) => t.id);
  return {
    id: 'about', label: 'About',
    html: card('about', nasb ? 'What is on this page' : 'Where the numbers come from',
      (view?.about ?? cfg.about ?? []).map((text) => `<p>${esc(text)}</p>`).join('') + ranBy(organizersOf(ids, dir))),
  };
}
