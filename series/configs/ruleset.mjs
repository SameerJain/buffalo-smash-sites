// the Ultimate rules and stage list, which UB Smash and Monday Night SmashBall share. from is the event page they were read from
// a stage's platforms, each as its middle, width and height off the ground, with the ground 100 wide
const stage = (name, about, platforms = []) => ({ name, about, platforms });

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
    { heading: 'Source', links: [from] },
  ],
});
