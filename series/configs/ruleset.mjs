// the Ultimate rules and stage list, which UB Smash and Monday Night SmashBall share. from is the event page they were read from
const stage = (name, about, file) => ({
  name, about, pic: { file: `stage-${file}.webp`, by: 'Nintendo', from: 'SmashWiki', url: 'https://www.ssbwiki.com/Stage' },
});

export const ruleset = (from, house = []) => ({
  id: 'ruleset',
  button: 'Ruleset',
  title: 'Ultimate ruleset',
  parts: [
    {
      text: ['UB Smash and Monday Night SmashBall use the same rules and stages, as of December 2026.'],
      list: [
        '3 stocks, 7 minutes, stage hazards off.',
        'Game 1: players take turns crossing off the five starter stages. One player crosses off 1, the other crosses off 2, then the first crosses off 1 more. You play on the one left.',
        'After that, the winner of the last game bans 3 stages from the full list and the loser picks from the rest.',
        "You can go back to a stage you've already won on. Players call this no DSR.",
        'If something goes wrong or you disagree about a rule, get a TO (the person running the event) before the game starts.',
        ...house,
      ],
    },
    {
      heading: 'Starter stages',
      stages: [
        stage('Battlefield', 'Three platforms', 'battlefield'),
        stage('Small Battlefield', 'Two platforms', 'small-battlefield'),
        stage('Pokémon Stadium 2', 'Two platforms', 'pokemon-stadium-2'),
        stage('Smashville', 'One platform that moves side to side', 'smashville'),
        stage('Town and City', 'Platforms that come and go', 'town-and-city'),
      ],
    },
    {
      heading: 'Counterpick stages',
      text: ['These join the list after game 1.'],
      stages: [
        stage('Final Destination', 'No platforms', 'final-destination'),
        stage('Kalos Pokémon League', 'A platform on each side', 'kalos-pokemon-league'),
        stage('Hollow Bastion', 'One platform in the middle', 'hollow-bastion'),
      ],
    },
    { heading: 'Source', links: [from] },
  ],
});
