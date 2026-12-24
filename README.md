# Buffalo Smash sites

The history and data pages for Buffalo's two weekly Smash series:

- [Monday Night SmashBall](https://monday-night-smashball.vercel.app), the city local at Heart of the Game
- [University at Buffalo Smash](https://ub-smash.vercel.app), the campus club, back to fall 2019

Both are plain web pages built from what start.gg has saved. The Discord bot that follows the same scene is [Sama-tracker](https://github.com/SameerJain/Sama-tracker), where these pages used to live.

## What a page counts

Someone with two start.gg accounts counts once. Attendance counts each person once per date, and doubles keep their own team records and partner wins. The UB page has views for off weeks alone. The numbers and placement counts open the list behind them, and character popups name the players, linked to start.gg where they have a profile.

Notable upsets go by what both players had done before each set, from saved start.gg histories. Those cover only some players, so each list says how many sets it could check.

From December 16 through January 10, each page opens with **Wrapped**, a small recap of the year for that game and view, with one for every year right before About. New events change it through December 31. A year needs 8 events and 100 sets to get one, and NASB and Misc. Events never do.

## Build

Node 22.9 or newer, and nothing to install:

```sh
node series/build-all.mjs
```

That writes both sites to `series/sites/` from the results saved in `series/data/`. Open any `index.html` there in a browser.

## Refresh and deploy

The refresh reads new events from start.gg, rebuilds the pages and puts them online. It needs a start.gg token, which stays in the bot's folder next to this one:

```sh
node --env-file=../Sama-tracker/.env series/refresh.mjs
node series/refresh.mjs --status
```

A Windows task runs it every 6 hours, and each series gets checked every 2 days. Pushing to GitHub doesn't change the sites. After a change to the code, rebuild and then deploy both:

```sh
node series/build-all.mjs
node series/refresh.mjs --deploy-only
```

Only run the refresh from one folder on one computer. It shares start.gg's limit of 80 requests a minute with the bot.

## Test

```sh
npm test
npm run coverage
```

`npm run coverage` checks the files, builds the pages, runs every test and fails on any line no test reaches. `npm ci` is only needed for `npm run format`, which lays out the pages' styles and browser code.

## Where things are

| Folder | What's in it |
|---|---|
| `series/scrape/`, `series/backfill/` | reading events and older results from start.gg |
| `series/data/` | what was saved |
| `series/stats/` | the numbers |
| `series/page/` | the cards, charts, styles and browser code |
| `series/configs/` | what each series' pages say and show |
| `series/sites/` | the built sites, never edited by hand |
| `src/` | small copies of the bot's start.gg queue, formatting and `/predict` model |
