// what the buttons at the top of UB Smash open, in order. HANDOVER.md says how to change them.
// a part can have a heading, text, list, links, stages, ranks and photos, and they show in that order
const EVENT = 'https://www.start.gg/tournament/';
const video = (id, name) => ({ name, url: `https://www.youtube.com/watch?v=${id}` });
const DISCORD = 'https://discord.com/invite/ub-student-gaming-association-484515928009211904';

// a stage's platforms, each as its middle, width and height off the ground, with the ground 100 wide
const stage = (name, about, platforms = []) => ({ name, about, platforms });

const GUIDE = {
  id: 'guide',
  button: "Beginner's guide",
  title: "Beginner's guide to events",
  parts: [
    {
      text: ["You don't have to be good to come. Plenty of people show up for their first event having never played in a bracket."],
    },
    {
      heading: 'Bring your own controller',
      text: [
        'This is the big one. There are only a few spares and they go to whoever asks first.',
        "Any controller that works with a Switch is fine. For Melee, bring a GameCube controller. Put your name on it, since they all look alike and some get left behind.",
      ],
    },
    {
      heading: 'How an event goes',
      list: [
        'Sign up on start.gg before you come. The next event and its sign-up are linked from the Discord and Instagram.',
        'Get there when doors open, about 30 minutes before bracket, to check in and warm up.',
        "Bracket is double elimination, so you're out after two losses.",
        "Knocked out early? Stay for the redemption bracket, a second bracket for people who are out of the main one. It starts about an hour in.",
        'Not into brackets? Come about an hour after the start, when setups free up for casual games.',
        "Students get in free. If you're not a student, ask in the Discord before you come.",
      ],
      text: [
        'In fall 2026, events were Fridays in Clemens 120, with doors at 7:00 PM and bracket at 7:30 PM. The day and room can change each semester, so check the newest event.',
      ],
    },
    {
      heading: 'On weeks and off weeks',
      text: [
        'On weeks are Smash Royales: regular 1v1 brackets that count for the UB rankings. Off weeks are for fun, like squad strike, doubles or items.',
      ],
    },
    {
      heading: 'Rules',
      text: ['These are the Ultimate rules from Smash Royale #53, in December 2026.'],
      list: [
        '3 stocks, 7 minutes, stage hazards off.',
        'Game 1: players take turns crossing off the five starter stages. One player crosses off 1, the other crosses off 2, then the first crosses off 1 more. You play on the one left.',
        'After that, the winner of the last game bans 3 stages from the full list and the loser picks from the rest.',
        "You can go back to a stage you've already won on. Players call this no DSR.",
        'If something goes wrong or you disagree about a rule, get a TO (the person running the event) before the game starts.',
      ],
      links: [{ name: 'Smash Royale #53 on start.gg', url: `${EVENT}smash-royale-53` }],
    },
    {
      heading: 'Starter stages',
      stages: [
        stage('Battlefield', 'Three platforms', [[24, 24, 14], [76, 24, 14], [50, 24, 28]]),
        stage('Small Battlefield', 'Two platforms', [[24, 24, 14], [76, 24, 14]]),
        stage('Pokémon Stadium 2', 'Two platforms', [[27, 20, 14], [73, 20, 14]]),
        stage('Smashville', 'One platform that moves side to side', [[50, 26, 16]]),
        stage('Town and City', 'Platforms that come and go', [[24, 22, 14], [76, 22, 14], [50, 22, 26]]),
      ],
    },
    {
      heading: 'Counterpick stages',
      text: ['These join the list after game 1.'],
      stages: [
        stage('Final Destination', 'No platforms'),
        stage('Kalos Pokémon League', 'A platform on each side', [[12, 20, 16], [88, 20, 16]]),
        stage('Hollow Bastion', 'One platform in the middle', [[50, 28, 16]]),
      ],
    },
    {
      heading: 'Etiquette',
      list: [
        "Listen for your name, and tell a TO if you're stepping out. Everyone after you waits on your set.",
        'Keep warm-ups short once your set is called.',
        'Agree on stages and check your controls before you start, not halfway through a game.',
        "Don't unplug anything or walk between players and their screen during a game.",
        "Ask before using someone's setup or controller, and before giving advice in the middle of a set.",
        'Say good game, win or lose, then report the score right away.',
        "If you can, bring a Switch, dock, monitor or GameCube adapter. Even one part of a setup helps, but you don't have to.",
        'Check for your stuff before you leave.',
      ],
    },
    {
      heading: 'Getting better',
      text: ["Ask the person who beat you what they saw. Most people are happy to tell you. Then pick one thing to work on, and watch your sets back if they were streamed."],
      links: [
        { name: 'Ultimate Frame Data', url: 'https://ultimateframedata.com/', note: "how fast every character's moves are, with pictures of where they hit" },
        { name: 'SmashWiki', url: 'https://www.ssbwiki.com/', note: 'what any word or move means' },
        { name: 'IzAwSmash on YouTube', url: 'https://www.youtube.com/@IzawSmash', note: 'Ultimate guides' },
        { name: 'start.gg Help Center', url: 'https://help.start.gg/en/', note: 'signing up, checking in and reporting scores' },
        { name: 'UB Smash Club on YouTube', url: 'https://www.youtube.com/@ubsmashclub', note: 'past events' },
      ],
    },
  ],
};

const PHOTOS = {
  id: 'photos',
  button: 'Photos',
  title: 'Photos and graphics',
  parts: [
    {
      photos: [
        {
          file: 'pr-fall-2024.webp', about: 'The Fall 2024 UB rankings', by: 'geovenera', from: 'UB Smash Club on X, January 16, 2025',
          url: 'https://x.com/ubsgasmashclub/status/1880106859899810182',
        },
        {
          file: 'pr-fall-2023.webp', about: 'The Fall 2023 UB rankings', by: 'drip_pacman', from: 'UB Smash Club on X, February 3, 2024',
          url: 'https://x.com/ubsgasmashclub/status/1753950398266658923',
        },
        {
          file: 'melee-at-ub.webp', about: 'The banner for Melee @ UB Smash Club #1, February 2025', by: 'UB Smash Club', from: 'start.gg',
          url: `${EVENT}melee-ub-smash-club-1-the-return`,
        },
        {
          file: 'north-campus.webp', about: 'North Campus, where events are held', by: 'Andre Carrotflower', from: 'Wikimedia Commons, made smaller',
          url: 'https://commons.wikimedia.org/wiki/File:%22North_Campus_Old_and_New%22,_University_at_Buffalo,_Amherst,_New_York_-_20230214.jpg',
          license: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
        },
      ],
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
      text: ['Recordings of past events, newest first in each group.'],
      links: [
        { name: 'UB Smash Club on YouTube', url: 'https://www.youtube.com/@ubsmashclub/videos', note: 'every video' },
        { name: 'megachadssb on Twitch', url: 'https://www.twitch.tv/megachadssb', note: 'where past events were streamed' },
      ],
    },
    {
      heading: 'Smash Royales',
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
    },
    { text: ["Fall 2022, Spring 2023 and everything after Spring 2025 are missing because no posted ranking turned up. If you have one, send it to the club."] },
  ],
};

const MELEE = {
  id: 'melee-links',
  button: 'Melee',
  title: 'Melee',
  parts: [
    {
      text: ['Melee gets played at many club events. Bring a GameCube controller, and ask in the Discord if there will be setups that week.'],
      links: [
        { name: 'UB Melee stats', url: 'melee.html', note: 'every UB Melee bracket on this site' },
        { name: 'UB Esports Discord', url: DISCORD, note: 'ask in the Smash chat' },
      ],
    },
    {
      heading: 'Play online',
      links: [
        { name: 'melee.tv', url: 'https://melee.tv/', note: 'start here: getting online, guides, controllers and mods in one place' },
        { name: 'Slippi', url: 'https://slippi.gg/', note: 'online play with matchmaking and replays, on a computer' },
      ],
    },
    {
      heading: 'Learn',
      links: [
        { name: 'How to Learn Melee', url: 'https://www.youtube.com/playlist?list=PLoU3TQBakHOrE9yYdNlsmG74LEB0Mf3h8', note: 'a playlist for beginners' },
        { name: 'SSBM Tutorials', url: 'https://www.youtube.com/ssbmtutorials', note: 'step-by-step videos' },
        { name: 'Melee Library', url: 'https://www.meleelibrary.com/', note: 'a big collection of guides' },
        { name: 'FightCore', url: 'https://www.fightcore.gg/', note: 'frame data' },
        { name: 'IKneeData', url: 'https://ikneedata.com/', note: 'knockback calculator' },
        { name: 'Training Mode', url: 'https://github.com/UnclePunch/Training-Mode', note: 'practice drills, as a mod' },
      ],
    },
  ],
};

const GEAR = {
  id: 'gear',
  button: 'Gear',
  title: 'Where to get gear',
  parts: [
    {
      text: ['All you need is a controller. Nobody gets paid for these links.'],
    },
    {
      heading: 'Ultimate',
      links: [
        { name: 'Pro Controller', url: 'https://www.nintendo.com/us/store/products/pro-controller/', note: 'from Nintendo' },
        { name: 'Super Smash Bros. Ultimate', url: 'https://www.nintendo.com/us/store/products/super-smash-bros-ultimate-switch/', note: 'from Nintendo' },
        { name: 'Mayflash', url: 'https://www.mayflash.com/', note: 'makes GameCube adapters. Check that it works with your console' },
      ],
    },
    {
      heading: 'Melee',
      text: ['For Melee, look for an official Nintendo GameCube controller, used or from a local game store.'],
      links: [
        { name: "melee.tv's controller list", url: 'https://melee.tv/', note: 'controllers and adapters people use' },
        { name: 'PhobGCC', url: 'https://github.com/PhobGCC', note: 'a GameCube controller board you can build' },
        { name: 'B0XX', url: 'https://b0xx.com/', note: 'all-button controller' },
        { name: 'Frame1', url: 'https://frame1.gg/', note: 'all-button controller' },
      ],
    },
    { text: ['Rules on all-button controllers change, so ask a TO before you buy one for bracket.'] },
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
        { name: 'UB Esports Discord', url: DISCORD, note: 'the fastest way. Ask in the Smash chat' },
        { name: 'Instagram', url: 'https://www.instagram.com/ubsmashclub/', note: '@ubsmashclub' },
        { name: 'X', url: 'https://x.com/ubsgasmashclub', note: '@ubsgasmashclub' },
      ],
    },
  ],
};

export default [GUIDE, PHOTOS, VODS, RANKINGS, MELEE, GEAR, CONTACT];
