# Buffalo Smash sites

The history and data pages for Buffalo's two weekly Smash series:

- [UB Smash](https://ub-smash.vercel.app), the University at Buffalo's campus club, back to fall 2019
- [Monday Night SmashBall](https://monday-night-smashball.vercel.app), the city local at Heart of the Game

![The top of the UB Smash page on a computer](docs/ub-smash.png)

<img src="docs/ub-smash-phone.png" alt="The same page on a phone" width="300">

Everything comes from start.gg. The pages are plain HTML, built by plain Node scripts, with nothing to install.

To change what a site says, add a clip or take the sites over, read [HANDOVER.md](HANDOVER.md).

## Build the pages

You need [Node](https://nodejs.org) 22.13 or newer.

```sh
node series/build-all.mjs
```

This turns the results saved in `series/data/` into both sites, in `series/sites/`. Open any `index.html` there. It takes a few minutes.

## Get new results

You need a start.gg token of your own, from [start.gg's developer settings](https://start.gg/admin/profile/developer). Put it in a file named `.env` in this folder, which git ignores:

```sh
STARTGG_TOKEN=your token
```

Then run one of these:

```sh
# both series: get new events, rebuild and deploy
node --env-file=.env series/refresh.mjs --now

# the same, without putting it online
node --env-file=.env series/refresh.mjs --now --no-deploy

# wait for tonight's bracket to end, then update that series and pop up a message
node --env-file=.env series/watch.mjs monday-night-smashball

# when each series was last updated, and whether it worked
node series/refresh.mjs --status
```

To keep the sites current by themselves, have Windows Task Scheduler or cron run `series/refresh.mjs` without `--now` every 6 hours. It checks each series every 2 days, and in between it only looks for the next event, which goes live if it's new. That look is skipped while the folder has changes that aren't on GitHub. Run it on one computer only, since two would save over each other.

Deploying needs access to the two Vercel projects. To have a push to master go live by itself, run this once in the folder that deploys:

```sh
git config core.hooksPath .githooks
```

Each push from that computer then waits for GitHub's tests to pass, pulls the change, and rebuilds and deploys both sites in the background. A push that fails the tests stays off them. What it did is in `series/refresh.log`.

```sh
# push without waiting for the tests
SKIP_TESTS=1 git push

# the same for something already pushed
npm run deploy -- --skip-tests

# rebuild and deploy what's in this folder
node series/refresh.mjs --deploy-only
```

## What counts

- Someone with two start.gg accounts counts once, and so does someone at two brackets on one date.
- Showing up only to get DQed doesn't count as coming.
- Doubles have their own records and never add to singles wins.
- Characters only cover the games people reported, which is a small share.
- Notable upsets go by what both players had done before that set. They need each player's saved history, so not every set is rated. `series/backfill/upsets.mjs` gets more of them.

**Wrapped** is a recap of one year, at the top of each page from December 16 through January 10. UB Smash has a second one for the academic year, from May 16 through May 31. A year needs 8 events and 100 sets to get one.

**Clips** at the top plays clips without leaving the page, next to a list of them all that sorts by views, date or platform. Press the count twice to type a clip's number. The refresh finds the most viewed ones from each event on Twitch, and `node series/clips.mjs` adds videos and links by hand. They're all in `series/data/clips.db`. Twitch under Follow glows while a channel is live.

**The other buttons at the top of UB Smash** open a beginner's guide, the VODs, past rankings, Melee links, controllers and adapters, and who to contact. Their text is in `series/configs/ub-smash-windows.mjs`. The rankings are the ones the club posted, not worked out from these results. **Ruleset** is on both sites and has the Ultimate rules and stage list, from `series/configs/ruleset.mjs`. Monday Night SmashBall also has its own guide, VODs, past rankings (Buffalo's PR, as 716 Smash posted it), Melee and contact buttons, from `series/configs/monday-night-windows.mjs`, and the same Controllers. The list of every event at the bottom has a menu that shows only one tag, like off week.

## Tests

```sh
npm test
```

The tests check the counting, the saved files, the refresh and the built pages, so build first. GitHub runs both on every push, and once a day it checks that both sites are up.

## Where things are

| Folder | What's in it |
|---|---|
| `series/scrape/` | getting events and results from start.gg |
| `series/backfill/` | slower lookups you run by hand |
| `series/data/` | what was saved |
| `series/stats/` | the counting |
| `series/page/` | cards, charts, styles and browser code |
| `series/configs/` | each series' name, links, clips and which tournaments are its own |
| `src/` | the start.gg queue and the odds model, copied from the [Sama-tracker](https://github.com/SameerJain/Sama-tracker) Discord bot |
