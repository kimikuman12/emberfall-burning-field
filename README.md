# EMBERFALL — The Battlefield Burns Every Turn

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kimikuman12/emberfall-burning-field/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/kimikuman12/emberfall-burning-field/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**The twist: the battlefield itself is on fire, and it spreads every turn.**
At the end of each turn burning tiles scorch out, ignite flammable neighbours
(forests catch fastest), and burn any unit standing in them. Ground is a
resource that disappears, so turtling loses: you advance, shove foes into the
flames, ward against the front, or get cornered by it.

## Breadth (all generated in `game/src/data.js`, all playable)

- **7 modes** — Campaign, Skirmish, Siege, Duel, Horde, Ash Race, Boss Rush
- **100 maps** — 10 burning regions x 10 stages, seeded terrain, boss every 10th
- **96 unit forms** — 12 classes x 8 houses, each with real stat deltas
- **48 abilities** — 4 per class (strike, burn, heal, push, splash, shield, dash, snare)
- **36 relics** — drafted after victories, stacking stat bonuses
- **24 bosses** — 12 named bosses x 2 ascensions, ending at Pyraxis, the First Ember

## Play

Click a unit, click a highlighted tile to move, click a foe in range to attack.
Keys `1`-`4` fire the selected unit's abilities, `E` ends the turn, arrow keys
move the cursor, `Enter` selects/confirms. On the campaign map, click a mode
tile (or press `1`-`7`), then click the map to march.

## Run it

```sh
python3 -m http.server 8080 --directory game   # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
python3 render_screenshots.py                  # regenerates screenshots/ (stdlib only)
```

Screenshots are the game's own scenes (`game/index.html?shot=hero`,
`?shot=campaign`, `?shot=boss`), rendered by `render_screenshots.py`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
