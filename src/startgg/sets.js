import { MELEE, ULTIMATE, fitPage, pagesOf } from './queue.js';

// someone's finished singles sets, for the pregame odds behind Notable upsets

const HISTORY_QUERY = `
  query ($id: ID!, $page: Int!, $perPage: Int!) {
    player(id: $id) {
      sets(perPage: $perPage, page: $page, filters: { state: [3], entrantSize: [1] }) {
        pageInfo { totalPages }
        nodes {
          id
          completedAt
          winnerId
          event { name slug videogame { id displayName } tournament { name } }
          slots {
            entrant { id name initialSeedNum participants { player { id } } }
            standing { stats { score { value } } }
          }
        }
      }
    }
  }
`;

function toSet(node) {
  // its event got deleted, which old sets far back in someone's history can have
  if (!node.event) return null;
  // still waiting on a player
  if (node.slots?.length !== 2 || !node.slots[0].entrant || !node.slots[1].entrant) return null;
  return {
    id: String(node.id),
    completedAt: node.completedAt,
    winnerId: node.winnerId,
    event: namedGame(node.event),
    sides: node.slots.map((slot) => ({
      id: slot.entrant.id,
      name: slot.entrant.name,
      seed: slot.entrant.initialSeedNum,
      playerIds: (slot.entrant.participants ?? []).map((participant) => participant.player?.id),
      score: slot.standing?.stats?.score?.value ?? null,
    })),
  };
}

// 40 sets come to just under start.gg's 1000 objects. pages can come back short or empty in the middle, so
// totalPages is the only way to know it's the end
export async function getSetHistory(playerId, page) {
  const getPage = pagesOf(HISTORY_QUERY, { id: playerId }, (data) => data.player?.sets);
  const { totalPages, nodes } = await fitPage(getPage, page, 40);
  return { totalPages, sets: nodes.map(toSet).filter(Boolean) };
}

// TOs pick the game from a list and sometimes pick the wrong one, like a "Melee Singles" tagged as Ultimate.
// the name is typed by hand, so when it names the other one of the two, that's the game it was. other games
// are left alone, a P+ event can mention Melee
const NAMED_GAMES = [
  { id: MELEE, displayName: 'Melee', named: /\b(melee|ssbm)\b/i },
  { id: ULTIMATE, displayName: 'Ultimate', named: /\b(ultimate|ssbu)\b/i },
];

export function namedGame(event) {
  const tagged = NAMED_GAMES.find((game) => game.id === event?.videogame?.id);
  if (!tagged || !event.name) return event;
  const named = NAMED_GAMES.filter((game) => game.named.test(event.name));
  if (named.length !== 1 || named[0] === tagged) return event;
  return { ...event, videogame: { ...event.videogame, id: named[0].id, displayName: named[0].displayName } };
}

// their singles results from their side, with the sets they weren't in and DQs, a score of -1, left out
export function singles(sets, player) {
  return sets.flatMap((set) => {
    const me = set.sides.find((side) => side.playerIds.includes(player.playerId));
    const them = set.sides.find((side) => side !== me);
    if (!me || me.score === -1 || them.score === -1) return [];
    return [{ set, me, them, won: me.id === set.winnerId }];
  });
}
