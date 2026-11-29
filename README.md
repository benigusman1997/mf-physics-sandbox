# CRUMBLEWORKS

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/benigusman1997/mf-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/benigusman1997/mf-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A build-and-break physics sandbox in the browser. You get a yard, a parts
tray and a budget; whatever you build either stands up or comes down in slow
motion. Everything runs on a small verlet engine written for this game — no
physics library, no assets, no network.

## How it plays

Pick a part from the tray on the left, pay its cost out of the contract
budget, and place it with the mouse. Drag to stretch a beam or a spring,
click to drop a box, a ball or a wheel. Space tests your build: press play
and gravity takes over. Right-click deletes, Ctrl+Z undoes, G flips
gravity, W calls a gust of wind.

There are eleven parts: wood beam, steel beam, stone box, iron ball, wheel,
motor wheel, spring, rope, powder barrel, balloon and anchor pin. They
combine the way you would expect — triangles hold, ropes only pull, a
balloon lifts whatever it is tied to, and a powder barrel settles arguments.

## The contracts

Six challenges plus an open yard, each with its own budget, a star rating
and a saved best score:

| Contract | The job | Budget |
| --- | --- | --- |
| Bridge the Gap | Span the 420px ravine, hold 3 crates for 5 s | $600 |
| Sky Tower | Build 380px tall and hold it for 10 s | $700 |
| Catapult Shot | Launch a ball into the golden ring | $450 |
| Demolition Day | Flatten the old tower with at most 3 barrels | $200 |
| Rube Goldberg | Guide the rolling ball to the flag | $500 |
| Cart Run | Build a wheeled cart that reaches the far flag | $550 |
| Free Play | No budget, no timer — just build and break things | — |

## Under the hood

- `game/src/physics.js` — verlet integration, distance constraints, segment
  collision, ten solver passes a step.
- `game/src/world.js` — game state, spawning, scoring, budgets, goal checks.
- `game/src/levels.js` — the contracts: scenery, starting props, win rules.
- `game/src/render.js` — canvas drawing, textured materials, HUD, panels.
- `game/src/input.js` — mouse and keyboard: placement, dragging, undo.
- `game/src/particles.js` — dust, sparks, debris, screen shake.
- `game/src/audio.js` — thuds and booms from WebAudio, no audio files.
- `game/src/shots.js` — deterministic scenes for screenshots.
- `game/src/config.js`, `game/src/random.js` — constants, parts, seeded RNG.

The look is a warm dusk build yard: gradient sky, parallax hills, wood grain,
riveted steel and speckled stone drawn in canvas. The HUD stays dense while
you play — score, best, timer, budget left, a stability gauge, parts used
and the contract's objective — so a single frame tells you what is being
built and how it is going. Big moments get dust, sparks, shake and a
slow-motion beat so a collapse reads as a collapse.

## Screenshots

The four images in `screenshots/` are real renders of the game in a browser
(the first by name is the cover). Each scene can be re-staged exactly with a
URL query — see `shots.json` at the repo root, e.g. `?shot=collapse&seed=7`.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=./out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` there with the vendored
make.fun library. Two runs write the same bytes. To play the game, serve
`game/` with any static file server and open `index.html`.
