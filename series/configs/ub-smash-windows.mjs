// what the buttons at the top of UB Smash open, in order. HANDOVER.md says how to change them.
// a part can have a heading, text, list, links, stages, ranks and photos, and they show in that order. a link can have a pic. a link without a url
// is just its name and note
import { ruleset } from './ruleset.mjs';
import { ETIQUETTE, GEAR, gettingBetter } from './shared-windows.mjs';

const EVENT = 'https://www.start.gg/tournament/';
const video = (id, name) => ({ name, url: `https://www.youtube.com/watch?v=${id}` });
const DISCORD = 'https://discord.com/invite/ub-student-gaming-association-484515928009211904';

const FALL_2024 = {
  file: 'pr-fall-2024.webp', about: 'The Fall 2024 UB rankings', by: 'geovenera', from: 'UB Smash Club on X, January 16, 2025',
  url: 'https://x.com/ubsgasmashclub/status/1880106859899810182',
};
const FALL_2023 = {
  file: 'pr-fall-2023.webp', about: 'The Fall 2023 UB rankings', by: 'drip_pacman', from: 'UB Smash Club on X, February 3, 2024',
  url: 'https://x.com/ubsgasmashclub/status/1753950398266658923',
};
const MELEE_BANNER = {
  file: 'melee-at-ub.webp', about: 'The banner for Melee @ UB Smash Club #1, February 2025', by: 'UB Smash Club', from: 'start.gg',
  url: `${EVENT}melee-ub-smash-club-1-the-return`,
};
const CAMPUS = {
  file: 'north-campus.webp', about: 'North Campus, where events are held', by: 'Andre Carrotflower', from: 'Wikimedia Commons, made smaller',
  url: 'https://commons.wikimedia.org/wiki/File:%22North_Campus_Old_and_New%22,_University_at_Buffalo,_Amherst,_New_York_-_20230214.jpg',
  license: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
};

const GUIDE = {
  id: 'guide',
  button: "Beginner's guide",
  title: "Beginner's guide to events",
  parts: [
    {
      text: ["Anyone can come, even if you've never played in a bracket."],
    },
    {
      heading: 'Bring your own controller',
      text: [
        "There are only a few spares, and they go to whoever asks first. Any controller that works with a Switch is fine. For Melee, bring a GameCube controller.",
        'Put your name on it. Controllers get left behind a lot.',
      ],
    },
    {
      heading: 'How an event goes',
      list: [
        'Sign up on start.gg before you come. The next event and its sign-up are linked from the Discord and Instagram.',
        'Get there when doors open, about 30 minutes before bracket, to check in and warm up.',
        "Bracket is double elimination, so you're out after two losses.",
        'The redemption bracket is a second one for people who get knocked out early. It starts about an hour in.',
        'If you only want casual games, come about an hour after the start, when setups free up.',
        "Students get in free. If you're not a student, ask in the Discord before you come.",
      ],
      text: [
        'In fall 2026, events were Fridays in Clemens 120, with doors at 7:00 PM and bracket at 7:30 PM. The day and room can change each semester, so check the newest event.',
      ],
      photos: [CAMPUS],
    },
    {
      heading: 'On weeks and off weeks',
      text: [
        'On weeks are Smash Royales, the 1v1 brackets that count for the UB rankings. Off weeks are things like squad strike, doubles and items.',
      ],
    },
    { heading: 'Rules', text: ['The Ruleset button at the top has the rules and the stage list.'] },
    ETIQUETTE,
    gettingBetter({ name: 'UB Smash Club on YouTube', url: 'https://www.youtube.com/@ubsmashclub', note: 'past events' }),
  ],
};

const PHOTOS = {
  id: 'photos',
  button: 'Photos',
  title: 'Photos and graphics',
  parts: [
    {
      photos: [FALL_2024, FALL_2023, MELEE_BANNER, CAMPUS],
    },
    {
      heading: 'More',
      links: [{ name: 'UB Smash Club on Instagram', url: 'https://www.instagram.com/ubsmashclub/', note: 'posters for past events' }],
    },
  ],
};

const VODS = {
  id: 'vods',
  button: 'VODs',
  title: 'VOD library',
  parts: [
    {
      links: [
        { name: 'UB Smash Club on YouTube', url: 'https://www.youtube.com/@ubsmashclub/videos', note: 'every video' },
        { name: 'megachadssb on Twitch', url: 'https://www.twitch.tv/megachadssb', note: 'where past events were streamed' },
      ],
    },
    {
      heading: 'Smash Royales',
      text: ['Newest first.'],
      links: [
        video('LeYEXgEj4zg', 'Smash Royale #43'),
        video('rwfPWAmYroI', 'Smash Royale #41'),
        video('UIzRUJ34298', 'Smash Royale #40'),
        video('7z_q4EQEYek', 'Smash Royale #38'),
        video('nrRVDLiH7dc', 'Smash Royale #37'),
        video('Rchfw_2VvxY', 'Smash Royale #30'),
        video('bHsfJMt8wFk', 'Smash Royale #29'),
        video('c0TZ8lzm3zk', 'Smash Royale #28'),
        video('u-hoMThk9nc', 'Smash Royale #25'),
        video('6mjDLHgZY_Q', 'Smash Royale #24'),
        video('VqK7ZadSbvQ', 'Smash Royale #22'),
        video('vA49ShCJ7WU', 'Smash Royale #21'),
        video('Ay_kiJwCfnQ', 'Smash Royale #20'),
        { name: 'Smash Royale #8, set by set', url: 'https://www.youtube.com/playlist?list=PLBVpQkZCj_cdWpBmGbYTQSBxlRmpVo5ZZ' },
      ],
    },
    {
      heading: 'Arcadians, off weeks and specials',
      links: [
        video('4MoDahJR1AA', 'UB Smash Club Collab Tourney'),
        video('XtUh_ZvXm88', 'Spring 2026 Arcadian'),
        video('5I-j8o_IU_w', 'Squad Strike, February 2026'),
        video('s74yDw_KGKg', 'Squad Strike, September 2025'),
        video('-A2U4Qp1VLY', '2025 Arcadian'),
        video('TE-NpWAvlDo', 'Items, March 2025'),
        video('f_of2gIlpwE', 'Squad Strike, March 2025'),
        video('wNmNvkiaeMA', 'Doubles off week'),
        video('4UZA02zvEMY', 'Corey and James farewell tournament and crew battle'),
        video('rTMoCaw825w', '2024 Arcadian'),
      ],
    },
  ],
};

const RANKINGS = {
  id: 'rankings',
  button: 'Past rankings',
  title: 'UB rankings by semester',
  parts: [
    {
      text: [
        "The club's own top 10 for each semester, also called the PR (power ranking). A group of people picks it from results and who beat who, and only UB students are eligible. It isn't worked out from the numbers on this site.",
      ],
      ranks: [
        {
          season: 'Spring 2025', names: ['MEGA CHAD', 'Neos', 'Sauce', 'Yeehaw', 'Corey', 'Sovereign', 'Fuzzi', 'Felix', 'Samatron', 'Liam1283'],
          from: 'UB Esports Discord, August 15, 2025',
        },
        {
          season: 'Fall 2024', names: ['CAT', 'Tony Soprano', 'Neos', 'Corey', 'Felix', 'Yeehaw', 'Sauce', 'Sovereign', 'Samatron', 'PatoGrease'],
          from: 'UB Smash Club on X', url: 'https://x.com/ubsgasmashclub/status/1880106859899810182',
        },
        {
          season: 'Spring 2024', names: ['MEGA CHAD', 'Corey', 'Neos', 'Drip', 'Sauce', 'Samatron', 'Fuzzi', 'felix', 'Metro', 'Francesco'],
          from: 'the ranking video on YouTube', url: 'https://www.youtube.com/watch?v=db2o8eC_b_Q',
        },
        {
          season: 'Fall 2023', names: ['Corey', 'MEGA CHAD', 'Drip', 'Neos', 'Sauce', 'Francesco', 'Samatron', 'AwesoMeme', 'C_fornow', 'Grey Ghost'],
          from: 'UB Smash Club on X', url: 'https://x.com/ubsgasmashclub/status/1753950398266658923',
        },
        {
          season: 'Spring 2022', names: ['Kabayeezy', 'Corey', 'MRW', 'Drip', 'TP', 'Sauce', 'Francesco', 'Asher', 'RIIIIII', 'Mr. Mudkip'],
          from: 'UB Esports Discord, July 13, 2022',
        },
        {
          season: 'Fall 2021', names: ['Kabayeezy', 'MRW', 'Corey', 'TP', 'Drip', 'FlipFlop', 'RIIIII', 'Asher', 'Kirb', 'Sauce'],
          from: 'UB Esports Discord, February 4, 2022',
        },
      ],
      photos: [FALL_2024, FALL_2023],
    },
    { text: ["Fall 2022, Spring 2023 and everything after Spring 2025 are missing because we couldn't find where they were posted. If you have one, send it to the club."] },
  ],
};

const MELEE = {
  id: 'melee-links',
  button: 'Melee',
  title: 'Melee',
  parts: [
    {
      text: ['A lot of club events have Melee. Bring a GameCube controller, and ask in the Discord if there will be setups that week.'],
      photos: [MELEE_BANNER],
      links: [
        { name: 'UB Melee stats', url: 'melee.html', note: 'every UB Melee bracket on this site' },
        { name: 'UB Esports Discord', url: DISCORD, note: 'ask in the Smash chat' },
      ],
    },
    {
      heading: 'Play online',
      links: [
        { name: 'melee.tv', url: 'https://melee.tv/', note: 'how to get online, plus guides, controllers and mods' },
        { name: 'Slippi', url: 'https://slippi.gg/', note: 'online play with matchmaking and replays, on a computer' },
      ],
    },
    {
      heading: 'Learn',
      links: [
        { name: 'How to Learn Melee', url: 'https://www.youtube.com/playlist?list=PLoU3TQBakHOrE9yYdNlsmG74LEB0Mf3h8', note: 'a playlist for beginners' },
        { name: 'SSBM Tutorials', url: 'https://www.youtube.com/ssbmtutorials', note: 'step-by-step videos' },
        { name: 'Melee Library', url: 'https://www.meleelibrary.com/', note: 'a collection of guides' },
        { name: 'FightCore', url: 'https://www.fightcore.gg/', note: 'frame data' },
        { name: 'IKneeData', url: 'https://ikneedata.com/', note: 'knockback calculator' },
        { name: 'Training Mode', url: 'https://github.com/UnclePunch/Training-Mode', note: 'practice drills, as a mod' },
      ],
    },
  ],
};

const CONTACT = {
  id: 'contact',
  button: 'Contact',
  title: 'Contact the club',
  parts: [
    {
      heading: 'Who runs it',
      text: ['felix ran the Smash Royales in fall 2026.'],
      links: [
        { name: 'felix on start.gg', url: 'https://www.start.gg/user/17eb61f6' },
        { name: 'Newest event page', url: `${EVENT}smash-royale-53`, note: 'has a contact for the person running it' },
      ],
    },
    {
      heading: 'Reach the club',
      links: [
        { name: 'UB Esports Discord', url: DISCORD, note: 'ask in the Smash chat' },
        { name: 'Instagram', url: 'https://www.instagram.com/ubsmashclub/', note: '@ubsmashclub' },
        { name: 'X', url: 'https://x.com/ubsgasmashclub', note: '@ubsgasmashclub' },
      ],
    },
  ],
};

const RULES = ruleset({ name: 'Smash Royale #53 on start.gg', url: `${EVENT}smash-royale-53` });

export default [GUIDE, RULES, PHOTOS, VODS, RANKINGS, MELEE, GEAR, CONTACT];
