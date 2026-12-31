// what the Monday Night SmashBall site says: its title, links, notes and pages. HANDOVER.md says how to change each
import windows from './monday-night-windows.mjs';

const listOf = (what) => `Every ${what}.`;
const onlyGame = (game) => `Only the ${game} brackets at Monday Night SmashBall that have sets on start.gg. `
  + `Every card counts ${game} only.`;

export default {
  title: 'Monday Night SmashBall @ Heart of the Game',
  formalTitle: 'Monday Night SmashBall Competitive History and Data Analysis on Start.gg',
  lede: 'Every Monday Night SmashBall tournament on start.gg, from #1 in January 2023 to today.',
  short: 'MNSB',
  // the invite on its start.gg pages is dead. this one is from 716Esports' page on X and doesn't expire
  windows,
  // where events are, by a part of the address on start.gg, with the picture from the event's start.gg page. start.gg's api doesn't
  // give those out, so a new venue needs its own here, and until then the window at the top only says the address
  place: {
    address: '85 S Rossler Ave',
    name: 'Heart of the Game',
    photo: {
      file: 'venue-heart-of-the-game.webp', about: 'Heart of the Game from the parking lot, between Dollar General and Save A Lot',
      by: 'the organizers', from: 'Monday Night SmashBall 194 on start.gg',
      url: 'https://www.start.gg/tournament/monday-night-smashball-194-heart-of-the-game/details',
    },
  },
  social: {
    label: 'Follow',
    links: {
      '716 Smash Discord': 'https://discord.gg/CSP5mPHGKH',
      X: 'https://x.com/716Smash',
      Twitch: { '716esports': 'https://www.twitch.tv/716esports', winters_HQ: 'https://www.twitch.tv/winters_hq' },
    },
  },
  // vercel web analytics, which also has to be enabled on the monday-night-smashball project
  analytics: true,
  // the red joke link at the end of the players chart. false takes it off
  suppressLuci: true,
  extras: ['melee', 'sides'],
  sinceNote: 'The first Monday Night SmashBall on start.gg.',
  about: [
    'Every number here comes from start.gg. This is Monday Night SmashBall, a Buffalo local at Heart of the Game, from #1 to today.',
  ],
  numbersNote: 'This is every Monday Night SmashBall on start.gg. Each game or format at an event is its own bracket, which is why '
    + 'there are more brackets than events. Sets and games come from the Ultimate and Melee brackets.',
  // start.gg's names put the number after SmashBall, with or without a #. a number joined to letters or a $ is something else,
  // like SF6 or a $100 pot bonus. a title with no number is one past the night before
  numberedSeries: [
    { name: 'Monday Night SmashBall', season: 'Since 2023', re: /smash\s*ball/i, numberRe: /smash\s*ball.*?(?<![a-z\d$])(\d+)/i },
  ],
  sideGroups: [
    { label: 'Randoms & Squad Strike', cls: 's', re: 'random' },
    { label: 'Rivals of Aether II', cls: 'g53945', re: 'rival' },
    { label: 'Amateur bracket', cls: 'u', re: 'amature|amateur' },
    { label: 'Smash 4', cls: 'g3', re: 'smash 4' },
  ],
  allWinners: ['ultimate'],
  allNote: listOf('tournament'),
  meleeNote: 'Melee brackets hardly ever report characters on start.gg, so there\'s no character table here, just standings.',
  sidesNote: "Everything that isn't Ultimate or Melee singles. Street Fighter 6 and Rivals of Aether have their own pages.",
  viewAxes: {
    events: {
      label: 'Game',
      options: {
        ultimate: { label: 'Ultimate' },
        melee: { label: 'Melee' },
        sf6: { label: 'Street Fighter 6' },
        rivals: { label: 'Rivals of Aether' },
      },
    },
  },
  views: [
    {
      file: 'index.html', events: 'ultimate', totals: true,
      note: 'Every Monday Night SmashBall. Winners, characters and head-to-heads are Ultimate only. Events, players, attendance and the '
        + 'sets total count the whole event, Melee included. Melee, Street Fighter 6 and Rivals of Aether have their own pages.',
    },
    {
      file: 'melee.html', events: 'melee',
      note: 'Only the Melee brackets at Monday Night SmashBall. Every card counts Melee only.',
      listNote: listOf('event with a Melee bracket'),
    },
    {
      file: 'sf6.html', events: 'sf6',
      note: onlyGame('Street Fighter 6'),
      listNote: listOf('event with a Street Fighter 6 bracket that was played'),
    },
    {
      file: 'rivals.html', events: 'rivals',
      note: onlyGame('Rivals of Aether'),
      listNote: listOf('event with a Rivals of Aether bracket that was played'),
    },
  ],
};
