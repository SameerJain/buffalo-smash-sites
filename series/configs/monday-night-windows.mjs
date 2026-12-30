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

const season = (name, names) => ({
  season: name, names, from: 'SmashWiki', url: 'https://www.ssbwiki.com/New_York_Power_Rankings#Super_Smash_Bros._Ultimate_rankings',
});
const RANKINGS = {
  id: 'rankings',
  button: 'Past rankings',
  title: 'Upstate New York rankings',
  parts: [
    {
      text: [
        "The Ultimate PR (power ranking) for all of Upstate New York, for the seasons since Monday Night SmashBall started in 2023. It covers more than this event and isn't worked out from the numbers on this site.",
      ],
      ranks: [
        season('2024, season 2', ['SassyFlygon', 'Fresh', 'Corey', 'Liyrex', 'Saiyan', 'Bing Bong', 'Mosk', 'Explodypan', 'Kusa', 'PolarChan']),
        season('2024, season 1', ['SassyFlygon', 'MEGA CHAD', 'Salty', 'Liyrex', 'KingP', 'Saiyan', 'Fresh', 'Redsaw', 'Explodypan', 'Kenneth']),
        season('2023, season 3', ['iModerz', 'SassyFlygon', 'Connor', 'MEGA CHAD', 'Liyrex', 'MRW', 'KingP', 'Explodypan', 'Interstellar', 'PolarChan']),
        season('2023, season 2', ['iModerz', 'SassyFlygon', 'Kabayeezy', 'MRW', 'Noke', 'Ontos', 'ZG', 'PikaPika!', 'PolarChan', 'Interstellar']),
        season('2023, season 1', ['Amaryllis', 'Kabayeezy', 'MEGA CHAD', 'Draxsel', 'Liyrex', 'MRW', 'Interstellar', 'Sled', 'Noke', 'Explodypan', 'Jay', 'KingP', 'ZG', 'Shady', 'Spyro']),
      ],
    },
    { text: ["Seasons after 2024 are missing because we couldn't find the full lists. If you have one, send it in the Discord."] },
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
