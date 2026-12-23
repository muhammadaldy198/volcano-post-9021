# volcano-post-9021

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/muhammadaldy198/volcano-post-9021/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/muhammadaldy198/volcano-post-9021/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

VOLCANO POST GP: eight karts, three laps under glass arches past the orchid tower and fern vault. Drifting sprays water on the seed rows — water the vines and the vine-bridge shortcut grows faster. Item boxes depend on position: the leader defends with sap slicks and leaf shields while the back gets bee swarms, triple sunbeams and the leader-striking hailstorm. Slipstream rivals, ride boost pads, hits spin you exactly once. Keyboard and mouse, offline, no network, art and sound in code.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# then serve game/ with any static server and open index.html
```

Controls: ↑ drive, ← → steer, SPACE drift (release for boost), E item, ↓ brake, P pause, R restart, M mute. Mouse: hold the left or right side to steer, click the item box to fire.

## Structure

- `game/src/config.js` — tuning, racers, item catalogue
- `game/src/track.js` — Saltline Circuit segments, landmarks, item rows, shortcut
- `game/src/race.js` — grid, countdown, drift physics, rival AI, laps, finish
- `game/src/items.js` — position-weighted items, projectiles, spin-once hits
- `game/src/render.js` — pseudo-3D chase camera, karts, HUD, minimap, standings
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio engine and effects, no audio files
- `game/src/shots.js` — screenshot scenes posed from the real race state
- `game/src/main.js` — fixed-step loop, pause, restart

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
