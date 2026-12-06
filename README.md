# STARFALL PROSPECTOR

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![make.fun rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/supremexcell/space-exploration-20261207/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/leaderboard)
[![make.fun reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/supremexcell/space-exploration-20261207/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200/leaderboard)

**STARFALL PROSPECTOR** — a top-down 2D space exploration game for the make.fun bounty *"Make the best space exploration game"* (competition `best-space-exploration-game-20261204-1200`, $175 total, 50 places paid, entries close 2026-12-07T12:00:00Z).

Pilot the survey ship **Starling** across a seeded star map of six star systems — Harbor, Ember Reach, Verdant Belt, Frostline, The Shallows, and Veil's End. Fly to planets, moons, derelicts, and anomalies, scan them to reveal their resources, mine ore, sell it at Port Meridian station, and buy engine / scanner / cargo / drill upgrades. Chart all six systems **and** find the Lost Colony derelict *SS WAYFARER* in Veil's End — or bank 10,000 credits — to complete the mission. Run out of fuel or hull and the survey ends.

## How to play

Serve the `game/` folder as static files and open it in a desktop browser (no network needed — every file the game loads is under `game/`):

```bash
node serve.ts   # http://localhost:8080
```

### Controls

| Input | Action |
| --- | --- |
| W / ↑, A / ←, D / → | Thrust, steer left / right |
| E | Scan a nearby body · dock at Port Meridian |
| SPACE (hold) | Mine ore near a scanned body |
| CLICK | Set a nav waypoint |
| T | Autopilot to the waypoint |
| 1–4 | Buy upgrade (engine / scanner / cargo / drill) while docked |
| F | Refuel while docked (2 cr per unit) |
| P | Pause · Enter: launch / undock · R: restart · M: mute |

### Resources (top bar)

**FUEL** (thrust burns it; refuel at the station), **HULL** (asteroid hits damage it), **ORE** / cargo capacity, **CREDITS** (survey payouts + ore sales). The **DISCOVERY LOG** (bottom-left) records everything found; the **STAR MAP** (top-right) shows all six systems.

## Layout

```
repo/
├── main.ts                  # entry program (Node 22): copies game/ + screenshots/ to /output, writes dossier.json
├── serve.ts                 # static file server for local play
├── vendor/makefun-game.ts   # vendored make.fun library, unchanged from the kit
├── game/
│   ├── index.html           # the page a browser opens
│   ├── src/                 # main.js (five-function loop + state machine), world.js,
│   │                        # ship.js (rules), render.js, hud.js, juice.js, audio.js,
│   │                        # config.js, random.js (seeded RNG + value noise), shots.js
│   └── vendor/              # littlejs.esm.min.js (LittleJS 1.31.4, MIT) + license
└── screenshots/             # 1-cover.jpg · 2-explore.jpg · 3-upgrade.jpg · 4-win.jpg
```

## Tech

- **Engine:** [LittleJS](https://github.com/KilledByAPixel/LittleJS) 1.31.4, vendored as `game/vendor/littlejs.esm.min.js` (sha256 `201edc5c7a94d1e9bf236c76ed7f7e8e5d6b0a4b816f7d763d25d133f0a0b25a`), MIT license in `game/vendor/LITTLEJS-LICENSE.txt`.
- **World:** fixed seed (`20261207`) — the same star map, planets, and cover scene on every run.
- **Sound:** synthesized with ZzFX (no audio files); **art:** all shapes drawn in code, no image assets.
- **Juice:** trauma-based screen shake, hitstop, white flash, squash & stretch, particle pool, floating score text — gated behind `prefers-reduced-motion` and ≤3 Hz flashing.
- **Offline:** zero runtime dependencies, zero network requests (verified by a headless play-test that recorded every resource the page fetched — all local).

Original game: all names, art, and sounds were made for this bounty.
