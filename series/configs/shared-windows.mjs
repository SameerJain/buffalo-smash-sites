// what the buttons at the top say on both sites: the gear window, two parts of the beginner's guide, and the Melee links
// a small picture beside an item, from data/photos/gear-*.webp
const pic = (file, by, from, url, license) => ({ file: `gear-${file}.webp`, by, from, url, license });
const wiki = (file, by) => pic(file, by, 'SmashWiki', 'https://www.ssbwiki.com/Controller');
const commons = (file, by, title, license) => pic(file, by, 'Wikimedia Commons', `https://commons.wikimedia.org/wiki/File:${title}.jpg`, license);
const eightBitDo = (file, page) => pic(file, '8BitDo', '8bitdo.com', `https://www.8bitdo.com/${page}`);
const POWERA = 'https://www.powera.com/c/nintendo/nintendo-switch/controllers/nintendo-switch-gamecube-style-controllers/';

export const GEAR = {
  id: 'gear',
  button: 'Controllers',
  title: 'Controllers and adapters',
  parts: [
    {
      heading: 'Controllers',
      links: [
        { name: 'Pro Controller', pic: wiki('pro-controller', 'Nintendo'), url: 'https://www.nintendo.com/us/store/products/pro-controller/', note: 'Wireless or by USB cable, no adapter. The Switch 2 version only works on a Switch 2.' },
        { name: 'Wired GameCube controller', pic: wiki('gamecube-controller', 'maker not listed'), url: 'https://www.ssbwiki.com/GameCube_controller', note: 'Plugs into a GameCube or an older Wii, and needs an adapter for anything else. Nintendo ones are mostly sold used.' },
        { name: 'WaveBird', pic: commons('wavebird', 'Evan-Amos', 'Nintendo-GameCube-Wavebird-Silver'), note: "Nintendo's wireless GameCube controller. No rumble, and its receiver needs the same adapter as a wired one." },
        { name: 'GameCube controller for Switch 2', pic: wiki('switch-2-gamecube', 'Nintendo'), note: 'Wireless, from Nintendo. Only works on a Switch 2.' },
        { name: 'PowerA GameCube-style', pic: pic('powera', 'PowerA', 'powera.com', POWERA), url: POWERA, note: 'Shaped like a GameCube controller, but connects straight to a Switch. The triggers are plain buttons.' },
        { name: 'Joy-Cons', pic: wiki('joy-con', 'Nintendo'), note: 'Work as a pair or one sideways. The sticks can start to drift.' },
        { name: '8BitDo Ultimate', pic: eightBitDo('8bitdo-ultimate', 'ultimate-bluetooth-controller/'), url: 'https://www.8bitdo.com/ultimate-bluetooth-controller/', note: 'Wireless, with a charging dock.' },
        { name: '8BitDo Pro 2', pic: eightBitDo('8bitdo-pro-2', 'pro2/'), url: 'https://www.8bitdo.com/pro2/', note: 'Wireless.' },
        { name: 'HORI', pic: wiki('hori', 'HORI'), url: 'https://stores.horiusa.com/', note: 'Wired and wireless Switch controllers. The one pictured, the Split Pad Pro, clips onto the sides of the Switch.' },
        { name: 'Xbox and PlayStation controllers', pic: commons('playstation', 'Evan-Amos', 'DualShock_4'), note: 'Need a USB adapter on a Switch.' },
        { name: 'B0XX', pic: wiki('b0xx', 'B0XX'), url: 'https://b0xx.com/', note: 'Buttons in place of sticks. Ask a TO before you use an all-button controller in bracket, since rules on them change.' },
        { name: 'Frame1', pic: wiki('frame1', 'Frame1'), url: 'https://frame1.gg/', note: 'Another all-button controller.' },
        { name: 'PhobGCC', pic: pic('phobgcc', 'the PhobGCC project', 'GitHub', 'https://github.com/PhobGCC/PhobGCC-doc', { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' }), url: 'https://github.com/PhobGCC', note: 'A custom GameCube controller board with sticks that read by magnet, so they wear out slower. You can build one or buy one from a modder.' },
      ],
    },
    {
      heading: 'Adapters',
      links: [
        { name: 'Four-port GameCube adapter', pic: wiki('gamecube-adapter', 'Nintendo'), url: 'https://www.mayflash.com/', note: 'Made by Nintendo and Mayflash. Plugs into a Switch dock or a computer. Use both of its cables, since one is for rumble. On a Mayflash, set the switch on it to console or PC.' },
        { name: 'Input Integrity', pic: pic('input-integrity', 'Input Integrity', 'input-integrity.com', 'https://www.input-integrity.com/'), url: 'https://www.input-integrity.com/', note: 'A small GameCube adapter built for low input lag.' },
        { name: '8BitDo GBros', pic: eightBitDo('8bitdo-gbros', 'gbros'), url: 'https://8bitdo.com/gbros', note: 'Makes one wired GameCube controller wireless. It can be hard to find in stock.' },
        { name: '8BitDo USB Wireless Adapter 2', pic: eightBitDo('8bitdo-usb', 'usb-wireless-adapter-2/'), url: 'https://www.8bitdo.com/usb-wireless-adapter-2/', note: 'Connects Xbox, PlayStation and other Bluetooth controllers to a Switch.' },
        { name: 'USB-C to USB adapter', note: "For a wired controller when the Switch isn't in its dock." },
        { name: 'LAN adapter', pic: commons('lan-adapter', 'Hayden Schiff', 'TP-Link_UE300_ethernet_USB_adapter_HS1', { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' }), note: 'Wired internet for online play. The Switch OLED and Switch 2 docks already have the port.' },
      ],
    },
    {
      heading: 'At an event',
      list: [
        'Charge a wireless controller first, and bring its cable.',
        "Disconnect it from the setup when you're done, or it can pause someone else's set.",
        'Bring your GameCube adapter if you have one.',
      ],
    },
  ],
};

export const ETIQUETTE = {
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
};

export const gettingBetter = (pastEvents) => ({
  heading: 'Getting better',
  text: ["Ask the person who beat you what they noticed, and watch your sets back if they were streamed."],
  links: [
    { name: 'Ultimate Frame Data', url: 'https://ultimateframedata.com/', note: "how fast each move is and where it hits" },
    { name: 'SmashWiki', url: 'https://www.ssbwiki.com/', note: "look up a move or a word you don't know" },
    { name: 'IzAwSmash on YouTube', url: 'https://www.youtube.com/@IzawSmash', note: 'Ultimate guides' },
    { name: 'start.gg Help Center', url: 'https://help.start.gg/en/', note: 'signing up, checking in and reporting scores' },
    pastEvents,
  ],
});

export const MELEE_LINKS = [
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
];
