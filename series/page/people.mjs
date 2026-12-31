// who's who on a page, and the start.gg account their name links to
import { ROOT } from '../shared/files.mjs';
import { loadPlayerIdentities } from '../stats/players.mjs';
import { esc, startggLink } from './page.mjs';

// reading every saved list takes a moment and a build runs a dozen views, so it happens once
let repoIdentities = null;

export const profileLink = (account, tag) => (account ? startggLink(account, tag) : esc(tag));

export function loadPeople(root) {
  const identities = root === ROOT ? (repoIdentities ??= loadPlayerIdentities()) : loadPlayerIdentities(root);
  const { folded, ghostsOf, profiles, mainProfiles, mainNames } = identities;
  const foldId = (id) => folded.get(String(id)) ?? id;
  const accountsOf = (id) => ghostsOf.get(String(foldId(id))) ?? [];
  const ownProfile = (id) => [id, foldId(id), ...accountsOf(id)].map((each) => profiles[each]).find(Boolean);
  // a person's name goes to the account they use most. the popup choosing between accounts links each one's own
  const profileOf = (id) => mainProfiles.get(String(foldId(id))) ?? ownProfile(id);
  const nameOf = (id, fallback) => mainNames.get(String(foldId(id))) ?? fallback;
  return {
    ...identities,
    foldId,
    accountsOf,
    nameOf,
    personLink: (id, tag) => profileLink(profileOf(id), tag),
    accountLink: (id, tag) => profileLink(ownProfile(id), tag),
    // who a popup is about, for the start.gg button by their name. a guest has no account, so no button
    playerOf: (id, tag) => (profileOf(id) ? { name: nameOf(id, tag), slug: profileOf(id) } : undefined),
  };
}
