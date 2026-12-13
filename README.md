# makefun-moonhook-harbor

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/liule120523-cell/makefun-moonhook-harbor/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/liule120523-cell/makefun-moonhook-harbor/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

Moonhook Harbor is a complete, original fishing game for the desktop browser. You fish a quiet
harbour pier from dawn to dusk: aim and charge your cast, watch labelled
species circle the bobber, strike when it dances, then fight the fish on a
tension gauge — hold to reel, ease off before the line snaps. Every catch
lands in your log with its weight and coin value, and the harbour shop turns
the day's earnings into better bait, a kinder rod, a bigger creel and a
lantern that reveals what lurks in the deep.

![A Tide King leaping on the line](screenshots/1-cover.jpg)

## How to play

| Input | Action |
| --- | --- |
| Mouse move / ← → | Aim the cast |
| Hold SPACE or mouse, release | Charge cast power, then cast |
| SPACE / click when **! BITE !** shows | Hook the fish (strike too early and they scatter) |
| Hold / release SPACE or mouse | Reel in / ease off — keep the tension needle in the GREEN zone |
| B | Harbour shop (keys 1–4 or click to buy) |
| L | Catch log |
| P | Pause · M | Sound on/off |
| ENTER / R | Start, continue, or fish a new day |

- **The reel fight:** holding reels the fish in but spikes tension toward
  the red SNAP zone; releasing drops tension toward SLACK, where the hook
  slips. Only time spent in the green drains the fish's stamina. Rare fish
  surge harder and longer.
- **Eight species**, from the humble Harbor Sprat to the legendary Tide
  King, each with its own colours, markings, depth, weight range and price
  per kilo. Deep species stay unlabelled silhouettes until you buy the
  Harbor Lantern.
- **The shop:** Gilded Bait (rarer fish notice you), Willow Rod (wider
  green zone), Bigger Creel (+4 casts), Harbor Lantern (reveal deep fish).
  Three levels each, bought with coins your catch earns.
- **One day:** 12 casts as the light slides dawn → noon → dusk (the moon
  and lighthouse take over at the end). The day summary totals your catch
  value, best fish and species collected.

## Run it

No build step, no dependencies, no network — plain static files.

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080> in a desktop browser. Any static file
server pointed at `game/` works just as well. Add `?seed=42` for a
deterministic day, or `?shot=cover|play|log|shop&seed=1` for the staged
screenshot scenes.

## Systems

- `game/src/world.js` — all state and rules: casting, fish behaviour, the
  bite window, the tension/stamina reel fight, economy, shop, day cycle.
  Pure logic with no DOM, so it also runs headless in Node tests.
- `game/src/render.js` — every pixel on one 1440×800 canvas: dawn-to-dusk
  harbour, pier and fisher, species-true fish, the line, and a persistent
  HUD (caught count, coins, day value, mini log) so any frame shows the
  whole game at a glance.
- `game/src/data.js` — the species catalogue, shop upgrades, day palettes.
- `game/src/input.js` — keyboard/mouse/touch translated into game intents.
- `game/src/audio.js` — WebAudio oscillator synth (cast, splash, bite,
  catch fanfare, wave ambience); no audio files, mutable with M.
- `game/src/rng.js` — seeded mulberry32 RNG; a seed replays the same day.
- `game/src/shots.js` — deterministic screenshot scenes staged from real
  world state (`?shot=cover|play|log|shop`).
- `main.ts` / `serve.ts` — the make.fun entry program (copies `game/` and
  `screenshots/` to the output and writes `dossier.json` via
  `vendor/makefun-game.ts`) and the local dev server.

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
