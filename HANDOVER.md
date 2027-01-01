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
| Clips behind the Clips button | `node series/clips.mjs`, see Clips below |
| The guide, VODs, rankings, Melee, controllers and contact buttons on UB Smash | `series/configs/ub-smash-windows.mjs`, see Buttons at the top below |
| The guide, VODs, past rankings, Melee and contact buttons on Monday Night SmashBall | `series/configs/monday-night-windows.mjs` |
| Controllers, etiquette, getting better and the Melee links, on both sites | `series/configs/shared-windows.mjs` |
| The Ruleset button on both sites | `series/configs/ruleset.mjs` |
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

## Buttons at the top

Everything they open is text and links in `series/configs/ub-smash-windows.mjs`. Each semester, check:

- **Beginner's guide:** the day, room and times.
- **When and where:** the day, time and address are from the newest event on their own. The picture isn't. If events move, put the new one in `place` in `series/configs/<site>.mjs`. Until then the button only shows the address.
- **Ruleset:** the rules and stage list on the newest event's start.gg page. Both sites share `series/configs/ruleset.mjs`, so give one its own copy if they ever differ.
- **Contact:** who runs the events. Leave out personal emails and phone numbers.
- **Past rankings:** add the new top 10 at the front of `ranks`, with where it was posted. The page doesn't show that part, it's there so you can check the list.
- **SchuStats** (only Monday Night SmashBall): the pictures are listed in `series/data/monday-night-smashball/schustats.json` under their headings, and new ones have to be added by hand. Copy a line and change it. They sort by `month`, which is the month a highlight is for, or the month of the "Up to date to" line on a ranking. Each picture is a .webp in `series/data/photos/`, 1200 pixels wide so its small print can be read, named `schu-`, the number at the end of the post's address, then which picture it was.
- **VODs:** add new videos at the front of their list, by the part of the YouTube address after `v=`.
- **Photos:** put a small copy (.webp, about 100 KB) in `series/data/photos/`, then copy an entry in `photos` and change it. Every photo needs who made it and a link to where it's from. Ask people before you put up a photo of them. The small pictures in Controllers and Ruleset work the same way: a `gear-` or `stage-` file, and a `pic` on the item. The page doesn't show who made the small ones, so only use a picture whose license doesn't need a credit.

## Clips

The clips for both sites are in one database, `series/data/clips.db`. Videos we host are in `series/data/clips/`. `node series/clips.mjs` changes them:

- `node series/clips.mjs list` shows every clip with its number.
- `node series/clips.mjs add ub-smash-royale "C:\path\to\clip.mov" --title "Big hit"` adds a video. It needs [ffmpeg](https://ffmpeg.org), which makes a small copy that starts quickly. Put a Twitch or X link there instead of a file to add one of those. The title is optional, `--made 2026-01-31` is the day it's from, `--platform` is where you got it if not from the link, both for the list, and `--url` gives a video a Watch on Twitch link. A link you add has no small picture in the list.
- `node series/clips.mjs hidden 12` takes clip 12 off the site. `first` moves it to the front, which is the clip the window opens on, `last` to the end, and `normal` puts it back.

It won't add the same link or the same file twice. It can't tell when a new recording shows a clip that's already there, so look first. Then build and push, like any other change.

Clips from Twitch also pick themselves: every refresh looks at the Twitch channels in `social`, keeps the Smash clips made on an event's day or the day after, and shows the 32 most viewed. Nobody checks new clips before they show up, so look through them now and then.

Vercel limits how much a free site can upload in one deploy, about 100 MB. A bigger one fails. Monday Night SmashBall is around 96 MB and UB Smash around 74, so there's room for only 1 or 2 more short videos on the first and about 12 on the second. A video off Discord is often a blurry copy, so look for the original first: 716esports has clips on Twitch, and [The ABB Rchive](https://www.youtube.com/@abbrchive) has Monday Night SmashBall's sets on YouTube. Links to Twitch and X take no room.

If someone deletes a clip from Twitch or X, its player shows an error, so hide it.

Finding new clips needs a free Twitch key. Register an app at <https://dev.twitch.tv/console/apps> (name: anything, OAuth redirect: `http://localhost`, category: Website Integration), then add its two values to `.env`:

```
TWITCH_CLIENT_ID=your client id
TWITCH_CLIENT_SECRET=your client secret
```

Without a key, the clips already saved stay up.

## Taking the sites over

The new person needs:

- **GitHub:** access to this repo, or ownership of it.
- **Vercel:** access to both projects, `ub-smash` and `monday-night-smashball`. Log in with `npx vercel login`, then run `npx vercel link` inside each folder in `series/sites/` and pick the matching project. Without that link the deploy stops, so it can't make a new site by mistake.
- **start.gg:** a token of their own, in `.env`. The README says how.
- **Twitch:** a key of their own, also in `.env`, for finding new clips.
- **A computer that's on every day or so,** running `series/refresh.mjs` every 6 hours. The README has the command. Turn the old computer's task off first, since two would save over each other.
- **Push to deploy:** run `git config core.hooksPath .githooks` once on that computer.

Two files aren't in this repo:

- `series/data/player-locations.json` is where players say they live, for the map. Never commit it or post it. The refresh asks start.gg for it again, so it doesn't have to be handed over.
- `series/data/global-player-history.json` is about 70MB of match history for Notable upsets. Hand it over if you can. Without it, `series/backfill/upsets.mjs` collects it again a batch at a time, which is slow.

To check everything works, run `node series/refresh.mjs --status`. It says when each site last updated and whether it worked.
