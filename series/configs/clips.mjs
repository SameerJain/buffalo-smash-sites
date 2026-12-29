// the clips in the window the Clips button opens, on each site.
//
// the ones from the site's Twitch channels pick themselves: every refresh saves the Smash clips from its events, and the
// most viewed go first. the window holds 32 with the ones below, so a new clip people watch pushes out the least viewed
//
// picked: clips chosen by hand, after the ones from Twitch. to add one, copy a line and paste the clip's link.
//   links that work: https://www.twitch.tv/CHANNEL/clip/... and https://x.com/NAME/status/... for a post with a video.
//   a title: 'like this' next to the url shows above the clip. the ones from X have none for now
// first: clips that open the list however many views they have, written like the picked ones
// last: Twitch clips that go after the other Twitch ones, however many views they have
// hide: Twitch clips that never show
export default {
  'monday-night-smashball': {
    first: [
      { title: 'She was pissed', url: 'https://www.twitch.tv/716esports/clip/FrozenPopularPelicanBigBrother-051n3cAnUZ2GC_hs' },
    ],
    // the clips of the week 716Esports posts on X
    picked: [
      { url: 'https://x.com/716Smash/status/2047392477074637209' }, // Kabayeezy, clip of the season
      { url: 'https://x.com/716Smash/status/1968728471091249270' }, // Phaethon wins SmashBall 132 with a 9
      { url: 'https://x.com/716Smash/status/1977509586673304018' }, // Liakk gets a disturbing shield break on MRW
      { url: 'https://x.com/716Smash/status/1982807712904667597' }, // Two clips of the week, before SmashBall 138
      { url: 'https://x.com/716Smash/status/1985409949770330274' }, // Liakk gets two insane back to back stocks
      { url: 'https://x.com/716Smash/status/1992973371542532235' }, // Winters comes back with back2back wonderwings
      { url: 'https://x.com/716Smash/status/1995545874835890314' }, // Phaethon gets a clip with Jigglypuff on a heavy
      { url: 'https://x.com/716Smash/status/1998150100745584829' }, // Clean Lucina gameplay from Bishop
      { url: 'https://x.com/716Smash/status/2000588114000003288' }, // Another Lucina clip of the week, from Samatron
      { url: 'https://x.com/716Smash/status/2003129948500848875' }, // Hero's menu gets used against them
      { url: 'https://x.com/716Smash/status/1818065477416976475' }, // more high level gameplay
    ],
    last: [],
    hide: [
      'https://www.twitch.tv/716esports/clip/GoodAbrasiveRavenJKanStyle-SZUKtCKnYTmHa4_S', // crude title
    ],
  },
  'ub-smash-royale': {
    first: [],
    // from the club's page on X
    picked: [
      { url: 'https://x.com/ubsgasmashclub/status/1696730275919642812' }, // MRW dies of awesome
      { url: 'https://x.com/ubsgasmashclub/status/1890584802270617879' }, // What do you even do here?
      { url: 'https://x.com/ubsgasmashclub/status/1691137019055910912' }, // MEGA CHAD in Losers Semis
    ],
    last: [
      'https://www.twitch.tv/megachadssb/clip/ObeseSparklingSnoodFailFish-qDXwL6oZaxKJlLmT', // Cool Stock :), for what's said on the mic
    ],
    hide: [],
  },
};
