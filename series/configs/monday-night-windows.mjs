// what the buttons at the top of Monday Night SmashBall open, in order. HANDOVER.md says how to change them.
// the times, place and people are from the newest event's start.gg page
import { ruleset } from './ruleset.mjs';
import { ETIQUETTE, GEAR, gettingBetter, MELEE_LINKS } from './shared-windows.mjs';

const EVENT = { name: 'Monday Night SmashBall 193 on start.gg', url: 'https://www.start.gg/tournament/monday-night-smashball-193-heart-of-the-game' };
const DISCORD = { name: '716 Smash Discord', url: 'https://discord.gg/CSP5mPHGKH' };
const ARCHIVE = { name: 'The ABB Rchive on YouTube', url: 'https://www.youtube.com/@abbrchive', note: 'sets from past events' };
const STREAM = { name: '716esports on Twitch', url: 'https://www.twitch.tv/716esports', note: 'the Ultimate stream' };

const GUIDE = {
  id: 'guide',
  button: "Beginner's guide",
  title: "Beginner's guide to events",
  parts: [
    { text: ["Anyone can come, even if you've never played in a bracket."] },
    {
      heading: 'When and where',
      text: [
        'Mondays at Heart of the Game, 85 S Rossler Ave, Buffalo. It is between Dollar General and Save A Lot.',
        'In December 2026, doors opened at 6:00 PM, bracket started at 6:30 PM and the venue closed at 10:00 PM. Check the newest event before you go.',
      ],
    },
    {
      heading: 'Bring your own controller',
      text: ['Any controller that works with a Switch is fine. Put your name on it, since a lot of them look the same.'],
    },
    {
      heading: 'How an event goes',
      list: [
        'Sign up on start.gg, or at the venue once doors open.',
        'Get there when doors open, to check in and warm up. Bracket starts on time.',
        "Bracket is double elimination, so you're out after two losses.",
        'The event page recommends masks and being fully vaccinated.',
      ],
    },
    { heading: 'Rules', text: ['The Ruleset button at the top has the rules and the stage list.'] },
    ETIQUETTE,
    gettingBetter(ARCHIVE),
  ],
};

const RULES = ruleset(EVENT, [
  "If you're running late, tell a TO. Show up more than 15 minutes late without a word and you start in losers bracket.",
]);

const VODS = {
  id: 'vods',
  button: 'VODs',
  title: 'VOD library',
  parts: [{ links: [ARCHIVE, STREAM, { name: 'winters_HQ on Twitch', url: 'https://www.twitch.tv/winters_hq' }] }],
};

// Buffalo's own list, not the one for all of Upstate New York (the owner). AnneHathawayFan and KingCoreyFTW are Corey
const RANKINGS = {
  id: 'rankings',
  button: 'Past rankings',
  title: 'Buffalo rankings',
  parts: [
    {
      text: [
        "Buffalo's Ultimate PR (power ranking) for each season since Monday Night SmashBall started in 2023. A panel picks it from results at events around the area, so it isn't worked out from the numbers on this site.",
      ],
      ranks: [
        {
          season: '2026, season 2', names: ['Phaethon', 'Fresh', 'Kabayeezy', 'MRW', 'Corey', 'PolarChan', 'yeehaw', 'SWISH', 'Playmaker', 'luci'],
          from: '716Smash on X', url: 'https://x.com/716Smash/status/2096991890960736262',
        },
        {
          season: '2026, season 1', names: ['CAT', 'Fresh', 'Kabayeezy', 'MEGA CHAD', 'MRW', 'Mr. Matty O', 'SWISH', 'Corey', 'PolarChan', 'luci'],
          from: '716 Smash Discord, May 13, 2026',
        },
        {
          season: '2025, season 3', names: ['Phaethon', 'CAT', 'MEGA CHAD', 'Fresh', 'MRW', 'Corey', 'PolarChan', 'SWISH', 'Mr. Matty O', 'Dook'],
          from: '716 Smash Discord, January 19, 2026',
        },
        {
          season: '2025, season 2', names: ['Phaethon', 'MEGA CHAD', 'Kabayeezy', 'Fresh', 'Corey', 'MRW', 'PolarChan', 'SWISH', 'DG', 'Dook'],
          from: 'Upstate NY Smash Discord, September 13, 2025',
        },
        {
          season: '2025, season 1', names: ['Phaethon', 'MEGA CHAD', 'Fresh', 'MRW', 'Neos', 'Sauce', 'Corey', 'Redsaw', 'yeehaw', 'PolarChan'],
          from: 'Upstate NY Smash Discord, May 25, 2025',
        },
        {
          season: '2024, season 3', names: ['Phaethon', 'CAT', 'Tony Soprano', 'Fresh', 'Redsaw', 'Neos', 'Corey', 'yeehaw', 'PolarChan', 'SWISH'],
          from: '716Smash on X', url: 'https://x.com/716Smash/status/1877082916427059466',
        },
        {
          season: '2024, season 2', names: ['Fresh', 'Corey', 'PolarChan', 'SWISH', 'Szadubiii', 'Winters', 'Crisis87', 'UpTilted', 'ICYoyo', 'DG'],
          from: '716 Smash Discord, September 1, 2024',
        },
        {
          season: '2024, season 1', names: ['MEGA CHAD', 'Fresh', 'Redsaw', 'Neos', 'Drip', 'Corey', 'PolarChan', 'UpTilted'],
          from: 'Upstate NY Smash Discord, May 3, 2024',
        },
        {
          season: '2023, season 3', names: ['iModerz', 'MEGA CHAD', 'Kabayeezy', 'MRW', 'Corey', 'PolarChan', 'Redsaw', 'Neos', 'UpTilted', 'SWISH'],
          from: '716Smash on X', url: 'https://x.com/716Smash/status/1744408877645357074',
        },
        {
          season: '2023, season 2', names: ['iModerz', 'Kabayeezy', 'MRW', 'Fresh', 'PolarChan', 'Interstellar', 'SN', 'Szadubiii', 'walkin.', 'Hobart'],
          from: '716 Smash Discord, September 2, 2023',
        },
        {
          season: '2023, season 1', names: ['Kabayeezy', 'MEGA CHAD', 'MRW', 'Interstellar', 'Fresh', 'walkin.', 'PolarChan', 'SN', 'Drip', 'Zambo'],
          from: '716 Smash Discord, May 5, 2023',
        },
      ],
    },
  ],
};

const MELEE = {
  id: 'melee-links',
  button: 'Melee',
  title: 'Melee',
  parts: [
    {
      text: [
        'Some events have a Melee bracket. As of December 2026, the last one was at #159 on April 6, 2026, so check the event page or ask in the Discord first. Bring a GameCube controller.',
      ],
      links: [
        { name: 'MNSB Melee stats', url: 'melee.html', note: 'every MNSB Melee bracket on this site' },
        { ...DISCORD, note: 'ask if there will be Melee' },
      ],
    },
    ...MELEE_LINKS,
  ],
};

const CONTACT = {
  id: 'contact',
  button: 'Contact',
  title: 'Contact the organizers',
  parts: [
    {
      text: ['ICYoyo and Pirate token are the admins listed on the December 28, 2026 event.'],
      links: [
        { ...DISCORD, note: 'ask anything here' },
        { ...EVENT, note: 'times, address and sign-up' },
        { name: '716 Smash on X', url: 'https://x.com/716Smash', note: '@716Smash' },
      ],
    },
  ],
};

export default [GUIDE, RULES, VODS, RANKINGS, MELEE, GEAR, CONTACT];
