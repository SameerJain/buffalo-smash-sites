# Changing the sites

For whoever looks after these pages next. Both sites come from the same code, so one change usually reaches both. Results come from start.gg by themselves, and you never edit a page by hand.

## Make a change

1. Change one of the files in the table below.
2. Build: `node series/build-all.mjs`. For one site, run `node series/sites/monday-night-smashball/build.mjs` or `node series/sites/ub-smash-royale/build.mjs`.
3. Look at it: run `python -m http.server 8000 --directory series/sites`, then open <http://localhost:8000>. Twitch clips don't play if you open the file straight from the folder.
4. Run `npm test`.
5. Commit and push to master. On the computer that deploys, that puts both sites online once the tests pass.

If a build stops with an error, the live sites stay as they were.

## Where to change things

`<site>` is `monday-night-smashball` or `ub-smash-royale`.

| To change | Edit |
|---|---|
| Clips behind the Clips button | `series/configs/clips.mjs`, one line per clip |
| Page title and the line under it | `formalTitle` and `lede` in `series/configs/<site>.mjs` |
| Discord, X, Twitch and other links at the top | `social` in `series/configs/<site>.mjs` |
| The About text | `about` in `series/configs/<site>.mjs` |
| A page's options, like Melee or Off weeks | `views` and `viewAxes` in `series/configs/<site>.mjs` |
| The name of a building | `homeNames` and `venues` in `series/configs/<site>.mjs` |
| Which tournaments count as the series | `discover` in `series/series.json` |
| A site's address | `url` in `series/series.json` |
| Two accounts that are one person | `series/player-aliases.json` |
| Colors | `series/page/styles/themes.css`, and the same color in `TINTS` in `series/page/view-box.mjs` |
| What a card says or counts | its file in `series/page/cards/` |
| The order of the cards | `series/page/sections.mjs` |

Text goes between quotes. If it has an apostrophe in it, use double quotes around it: `"Hero's menu"`.

## Add a clip

Open `series/configs/clips.mjs`, copy a line, and change its title and link:

```js
{ title: 'KO punch denied', url: 'https://www.twitch.tv/716esports/clip/TenuousDeadAirGuitarNinjaGrumpy-Vl5vYiuBetRs4Rvb' },
```

A link to a Twitch clip or to an X post with a video works. The title shows above the clip, and a line with no title leaves that blank, like the X ones. They play in the order they're listed. If someone deletes a clip from Twitch or X, its player shows an error, so take that line out. A link the player can't use stops the build and says which one it is.

## Taking the sites over

The new person needs:

- **GitHub:** access to this repo, or ownership of it.
- **Vercel:** access to both projects, `ub-smash` and `monday-night-smashball`. Log in with `npx vercel login`, then run `npx vercel link` inside each folder in `series/sites/` and pick the matching project. Without that link the deploy stops, so it can't make a new site by mistake.
- **start.gg:** a token of their own, in `.env`. The README says how.
- **A computer that's on every day or so,** running `series/refresh.mjs` every 6 hours. The README has the command. Turn the old computer's task off first, since two would save over each other.
- **Push to deploy:** run `git config core.hooksPath .githooks` once on that computer.

Two files aren't in this repo:

- `series/data/player-locations.json` is where players say they live, for the map. Never commit it or post it. The refresh asks start.gg for it again, so it doesn't have to be handed over.
- `series/data/global-player-history.json` is about 70MB of match history for Notable upsets. Hand it over if you can. Without it, `series/backfill/upsets.mjs` collects it again a batch at a time, which is slow.

To check everything works, run `node series/refresh.mjs --status`. It says when each site last updated and whether it worked.
