# space-exploration-game-20261204-1200

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/plm34554a/space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/plm34554a/space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**STARFALL PROSPECT** — a 2D space exploration game. Pilot a survey cutter
across a procedurally generated sector, scan nine planets and anomalies for
resources, and bank the credits before the survey window closes. Thrust
burns fuel, so every route is a decision: dock at a waystation to refuel and
repair, dodge the drifting asteroids, and don't get caught adrift when the
clock runs out.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no
network — the game is plain static files under `game/` and plays offline.

## Controls

- **W / ↑** — thrust (burns fuel)
- **A D / ← →** — steer
- **S / ↓** — brake
- **E / Space** — scan a nearby site (hold position while the sweep runs)
- **Click** — set a waypoint on the sector map
- **P** — pause · **R** — restart · **M** — mute

Survey all 9 sites to complete the mission. Running out of hull, or letting
the timer hit zero with sites unmapped, ends the run.

## How it is built

Vanilla JavaScript and canvas, split into files with one job each:
`game/src/config.js` (tuning), `game/src/world.js` (seeded sector
generation), `game/src/input.js` (keyboard + mouse), `game/src/main.js`
(loop, physics, rules), `game/src/render.js` (all drawing), `game/src/audio.js`
(synthesized WebAudio bleeps), `game/src/shots.js` (deterministic screenshot
states). Screenshots are real renders of the game via
`?shot=start|play|discovery|end&seed=1`.

Made for the make.fun bounty — [play more games and build your own](https://make.fun/?ref=9321azde&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200).
