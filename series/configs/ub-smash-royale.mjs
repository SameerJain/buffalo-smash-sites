// what the UB Smash site says: its title, links, notes and pages. HANDOVER.md says how to change each
import windows from './ub-smash-windows.mjs';

const BOTH_ERAS = 'from before and after the club became the Smash Royale Series';
const ULTIMATE = 'Totals, attendance and player lists count every game. Everything else is Ultimate only.';
const APART = 'Singles and doubles wins stay separate.';
const MAIN_BRACKET = 'winner is from its main bracket, with the format next to it.';

const listOf = (what) => `${what}.`;
const offWeeks = (what) => `${what}. The winner is from its main bracket, with the format next to it.`;

// the api only gives these nights the 14260 zip. each one's start.gg details page names its room in the Student Union
const STUDENT_UNION_NIGHTS = [180082, 181357, 183062, 184187, 186087, 194153, 196005, 198608, 200016, 202082, 203347];

export default {
  title: 'UB Smash',
  formalTitle: 'University at Buffalo Competitive Smash Brothers History and Data Analysis on Start.gg',
  favicon: 'favicon.svg',
  // addresses that name a street, not a building. UB Playing Melee's own start.gg pages say they're in the Student Union. a night
  // with only a zip and no room on its page is N/A
  homeNames: {
    Buffalo: 'N/A',
    '45 Lee Rd': 'Clemens Hall',
    '170 Founders Prom': 'Norton Hall',
    '150 Mary Talbert Way': 'Student Union',
    'Mary Talbert Way #150': 'Student Union',
  },
  venues: Object.fromEntries(STUDENT_UNION_NIGHTS.map((id) => [id, 'Student Union'])),
  lede: 'Every University at Buffalo Super Smash Bros. tournament on start.gg, from the earliest in fall 2019 to today.',
  short: 'UB Smash',
  // the club's own accounts, the channel its X page names, and the server UB's esports page sends people to. discord.gg/ubesports is all over the web and dead
  social: {
    label: 'Follow',
    links: {
      Instagram: 'https://www.instagram.com/ubsmashclub/',
      X: 'https://x.com/ubsgasmashclub',
      Twitch: 'https://www.twitch.tv/megachadssb',
      YouTube: 'https://www.youtube.com/@ubsmashclub',
      'UB Esports Discord': 'https://discord.com/invite/ub-student-gaming-association-484515928009211904',
    },
  },
  windows,
  // where events are, by the building's name or a part of its address, with the map from the event's start.gg page. start.gg's api
  // doesn't give those out, so a new room needs its own here, and until then the window at the top only says the address
  place: {
    address: 'Clemens Hall',
    name: 'Clemens 120',
    photo: {
      file: 'venue-clemens-hall.webp',
      about: 'Map of the way to Clemens 120. The lots circled in blue are the ones to park in, and red is the way to walk',
      by: 'the organizers', from: 'SMASH ROYALE #53 on start.gg', url: 'https://www.start.gg/tournament/smash-royale-53/details',
    },
  },
  // vercel web analytics, which also has to be enabled on the ub-smash project
  analytics: true,
  academic: true,
  sinceNote: 'The first UB tournament on start.gg. UB ran Smash events before that, going back to Smash 64 in 1999, '
    + "and those aren't counted here.",
  about: [
    'Every number on this page comes from start.gg. UB has been running Smash on and off since the original Smash 64 came out in 1999, '
      + 'long before start.gg existed, so this only covers the start.gg years and not the whole history of the club. It starts at '
      + 'UB Smash Ultimate Singles Fall 2019 #6 on 2019-10-30, the first UB event on start.gg.',
    'New events get added every 2 days. If it has Royale in the name it\'s an on week, and if it\'s named like a club event it\'s an '
      + 'off week. Melee-only events go to Melee and any other UB event goes to Misc. Events. It doesn\'t matter who ran it.',
  ],
  numbersNote: 'Every UB event on start.gg: Ultimate, Melee, NASB and Misc. Events. Two tournaments on the same date count as one event, '
    + 'and each game or format at it is its own bracket.',
  extras: ['redemption'],
  allWinners: ['ultimate', 'redemption'],
  meleePage: true,
  allNote: listOf('Every tournament in this view'),
  viewHelp: 'On weeks are the more legit tournaments, the regular competitive 1v1 ranked events, like '
    + 'today\'s Smash Royales. Off weeks are the fun events in between, with stuff like doubles, squad strike and randoms.',
  viewAxes: {
    events: {
      label: 'Events',
      options: {
        all: { label: 'All of UB Smash', hint: 'since 2019' },
        royale: { label: 'Smash Royale Series', hint: 'since fall 2023' },
        melee: { label: 'Melee' },
        oneoffs: { label: 'Misc. Events' },
        nasb: { label: 'NASB' },
      },
    },
    nights: {
      label: 'Weeks',
      options: {
        both: { label: 'On and off weeks' },
        on: { label: 'On weeks only' },
        off: { label: 'Off weeks only' },
      },
    },
    where: {
      label: 'Where',
      options: {
        both: { label: 'Online and offline' },
        offline: { label: 'Offline only' },
        online: { label: 'Online only' },
      },
    },
  },
  views: [
    {
      file: 'index.html', events: 'all', nights: 'both', where: 'both', numbers: true,
      note: `Every UB tournament, ${BOTH_ERAS}. ${ULTIMATE} Melee has its own page.`,
      listNote: `Every UB event. For an off week, the ${MAIN_BRACKET} Melee winners are on the Melee page.`,
    },
    {
      file: 'on-weeks.html', events: 'all', nights: 'on', where: 'both',
      note: `Only the regular numbered events, ${BOTH_ERAS}. ${ULTIMATE}`,
      listNote: listOf('Every on week'),
    },
    {
      file: 'off-weeks.html', events: 'all', nights: 'off', where: 'both',
      note: `Only off-week club events, ${BOTH_ERAS}. ${APART}`,
      listNote: offWeeks('Every off week'),
    },
    {
      file: 'offline.html', events: 'all', nights: 'both', where: 'offline',
      note: `Every tournament played in person, ${BOTH_ERAS}. ${ULTIMATE}`,
      listNote: `${listOf('Every in-person tournament')} For an off week, the ${MAIN_BRACKET}`,
    },
    {
      file: 'offline-on-weeks.html', events: 'all', nights: 'on', where: 'offline',
      note: `Only the regular numbered events played in person, ${BOTH_ERAS}. ${ULTIMATE}`,
      listNote: listOf('Every in-person on week'),
    },
    {
      file: 'offline-off-weeks.html', events: 'all', nights: 'off', where: 'offline',
      note: `Only off-week club events played in person, ${BOTH_ERAS}. ${APART}`,
      listNote: offWeeks('Every in-person off week'),
    },
    {
      file: 'online.html', events: 'all', where: 'online',
      note: `Every UB event played online: on weeks, off weeks and one-off events other groups ran.`,
      listNote: listOf('Every online tournament'),
    },
    {
      file: 'royale.html', events: 'royale', nights: 'both',
      note: `Since the club became the Smash Royale Series, on and off weeks together. ${ULTIMATE}`,
      listNote: `${listOf('Every tournament since the Smash Royale Series started')} For an off week, the ${MAIN_BRACKET}`,
    },
    {
      file: 'royale-on-weeks.html', events: 'royale', nights: 'on',
      note: 'Just the numbered Smash Royales.',
      listNote: listOf('Every numbered Smash Royale'),
    },
    {
      file: 'royale-off-weeks.html', events: 'royale', nights: 'off', everyEvent: false,
      note: `Only off-week club events since the club became the Smash Royale Series. ${APART}`,
      listNote: offWeeks('Every off week since the Smash Royale Series started'),
    },
    {
      file: 'melee.html', events: 'melee',
      note: 'Every Melee bracket at UB on start.gg: UB Playing Melee, Midweek Melee at UB and the Melee brackets in the Smash Royale '
        + 'Series.',
      listNote: `${listOf('Every UB Melee tournament')} At a Smash Royale the attendance is the Melee bracket's entrants.`,
    },
    {
      file: 'one-offs.html', events: 'oneoffs',
      note: 'One-off tournaments other groups ran at UB, like SGA, UBCon and other student groups. They aren\'t on weeks or off weeks.',
      listNote: listOf('Every one-off'),
      about: [
        'Everything here comes from start.gg. This page has the saved casual Ultimate tournaments at UB.',
        'The tournament tables cover SGA events, UBCon, Lambda Theta Phi, UB Esports Welcome Week and the joint student-group '
          + 'tournament. A bracket being listed doesn\'t mean it actually ran.',
        'These casual tournaments don\'t count toward the competitive Ultimate or Melee views, and there are no attendance charts here.',
      ],
    },
    {
      file: 'nasb.html', events: 'nasb',
      note: 'The Nickelodeon All-Star Brawl side brackets from UB club events.',
      about: [
        'The Nickelodeon All-Star Brawl (NASB) side brackets from UB club events on start.gg. They never count toward Ultimate or '
          + 'Melee stats.',
        'A bracket being listed doesn\'t mean it actually ran, and entrant counts are sign-ups, not who showed up.',
      ],
    },
  ],
  // the runs of numbered nights, in the order they get to claim one. the names of the 2021 to 2023 club nights don't say which run
  // they're in, so those go by date
  numberedSeries: [
    { name: 'UB Smash Ultimate Doubles', season: '2019 to 2020', re: /ub smash ultimate doubles/i },
    { name: 'UB Smash Ultimate Singles', season: 'Fall 2019', re: /singles fall 2019/i },
    { name: 'UB Smash Ultimate Singles', season: 'Spring 2020', re: /singles spring 2020/i },
    { name: 'UB Smash Singles Online', season: 'Spring 2020', re: /ub smash (ultimate )?singles online/i },
    { name: 'UB Esports Online Smash', season: 'Fall 2020', re: /ub esports online smash/i },
    { name: 'UB Smash Offline', season: 'Fall 2020', re: /ub smash offline/i },
    { name: 'UB Smash Online', season: 'Winter and spring 2021', re: /ub smash (winter|spring)/i, from: '2021-01-01', to: '2021-08-01' },
    { name: 'UB Smash Club', season: 'Fall 2021', re: /ub smash club/i, from: '2021-08-01', to: '2022-01-01' },
    { name: 'UB Smash Club', season: 'Spring 2022', re: /ub smash club/i, from: '2022-01-01', to: '2022-08-01' },
    { name: 'UB Smash Club', season: '2022 to 2023', re: /ub smash club/i, from: '2022-08-01', to: '2023-08-01' },
    { name: 'Smash Royale Series', season: 'Since fall 2023', re: /smash royale #\d+/i },
    { name: 'UB Playing Melee', season: '2023 to 2024', re: /ub playing melee/i },
    { name: 'Melee @ UB Smash Club', season: '2025', re: /melee @ ub/i },
    { name: 'Midweek Melee at UB', season: 'Since fall 2025', re: /midweek melee/i },
  ],
};
