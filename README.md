[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Sanderbondd/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Sanderbondd/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# NOVA SALVAGE — an arcade game

You fly the salvage skiff *Kestrel* through a drift of rogue scrap-drones. Blast
them apart, harvest the glowing cores they drop, and do not get scrapped. Cores
pay for themselves — grab one beside a live drone and it pays double — and every
six cores charges a nova bomb that clears the sky. Three kinds of drone hunt you:
amber mites that drift down in swarms, magenta weavers that strafe and shoot, and
orange rams that flash a warning and then dash straight at you. Each wave brings
more of them, faster, until the drift wins.

An entry for make.fun's "Make the best arcade game" bounty.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server
and open http://localhost:8080). No network, no build step, no libraries — plain
canvas and vanilla JS, with sounds synthesised by WebAudio.

| Action | Input |
| --- | --- |
| Move | WASD / arrow keys, or steer with the mouse |
| Fire | Automatic, always on |
| Nova bomb | Space or click (charged by 6 cores) |
| Pause | P or Esc |
| Mute | M |

## The rules, in ten seconds

Shoot drones, collect cores, stay alive. Kills chained within three seconds build
a combo multiplier up to x8; a core grabbed within reach of a live drone pays a
DARING bonus of +50. You have three lives and one nova bomb to start; wave clears
pay 100 points per wave. Power-ups fall from broken drones: triple shot, overdrive
and an aegis ring that absorbs one hit.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one file per job:
  `config.js` (tunables), `random.js` (seeded drift), `input.js` (keyboard & mouse),
  `audio.js` (synthesised sounds), `enemies.js` (the three drone kinds),
  `world.js` (the simulation), `render.js` (canvas, HUD & screens),
  `shots.js` (deterministic screenshot scenes), `main.js` (boot and the game loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library.
- `shots.json` — the four deterministic screenshot scenes (`?shot=start|play|swarm|end`).
