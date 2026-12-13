# Lantern Tide — Dawn Pier Fishing

![make.fun competition](https://make.fun/badge/best-fishing-game-20261213-1200.svg)
![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ZhangHaozhi001/lantern-tide-fishing-1213/rank.svg)
![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ZhangHaozhi001/lantern-tide-fishing-1213/reward.svg)

Built for the [make.fun fishing game competition](https://make.fun/bounty/best-fishing-game-20261213-1200).

A complete desktop-browser fishing game that runs offline from static files.
Cast by distance into three zones — the Reed Shallows, the Amber Channel and
the Lantern Trench — read the bite, strike for a Perfect Hook, then fight the
fish on a line-tension meter where reeling through a run snaps the line.
Twelve original species, five weathers, harbor quests, a species log, and a
shop where the day's catch turns into better rods, lines, lures and reels.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # http://localhost:8123/
```

- Mouse aims; hold SPACE or the mouse button to charge a cast, release to throw
- Strike when the bobber plunges and the exclamation flashes
- Hold to reel, release during runs, steer with A/D against the fish
- L opens the Harbor Log & Shop, H help, M mute

## Layout

- `game/src/main.js` — game state, cast/bite/fight loop, scene rendering, shop and log
- `game/src/data.js` — species, zones, gear, weather and quest tables
- `game/src/art.js` — procedural canvas art (fish, fisher, pier, lighthouse)
- `game/src/audio.js` — procedural WebAudio sound, no audio files
- `game/src/style.css` — HUD, catch card, log and shop panels
- `main.ts` — hands `game/` and `screenshots/` to the grader with the dossier
- `tests/simulate.mjs` — headless balance checks over the species tables

MIT licensed. All names, species, art and sounds are original to this game.
