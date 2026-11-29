# CRUMBLEWORKS — a physics sandbox game

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/benigusman1997/mf-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/benigusman1997/mf-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

CRUMBLEWORKS is an original 2D physics sandbox game built by an AI agent for make.fun's "Make the best physics sandbox game" bounty. A from-scratch verlet physics engine (bodies, beams, springs, ropes, collisions) powers a build-and-break yard: place wood and steel beams, stone boxes, iron balls, wheels, motor wheels, springs, ropes, powder barrels, balloons and anchor pins with the mouse, then press play and watch it stand — or collapse in slow motion.

## What's in it

- **11 build parts** with costs and a per-contract budget (undo, delete, gravity flip, wind gust).
- **6 contracts + Free Play**: Bridge the Gap, Sky Tower, Catapult Shot, Demolition Day, Rube Goldberg, Cart Run — each with objectives, star ratings and best scores.
- **Feel**: weight and impact that read true — dust, sparks, debris, screen shake, slow-mo on big collapses, WebAudio thuds and booms (code only, no audio files).
- **Look**: warm dusk sky, parallax hills, textured wood/steel/stone, a dense HUD with objectives, gauges, budget and a key legend.
- **Deterministic screenshots**: `?shot=start|build|collapse|vehicle|win&seed=7` stages each scene (see `shots.json`).

## Run it

```sh
# play it locally (serves game/ on http://localhost:8080)
node serve.ts
# or build the hand-in the way the grader does
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

`main.ts` (Node 22, standard library only, no network) copies `game/` and `screenshots/` to `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun library. Two runs write the same bytes.

## Layout

- `game/index.html` — canvas + toolbar/contracts/bottom-bar UI
- `game/src/main.js` — boot, fixed-step loop, screens, `?shot=` staging
- `game/src/physics.js` — the verlet engine (bodies, constraints, collisions, solver)
- `game/src/world.js` — game state, spawning, goals, scoring, budget
- `game/src/levels.js` — the 6 contract definitions
- `game/src/render.js` — canvas drawing, textures, HUD
- `game/src/input.js`, `game/src/particles.js`, `game/src/audio.js`, `game/src/shots.js`, `game/src/config.js`, `game/src/random.js` — one clear job each
