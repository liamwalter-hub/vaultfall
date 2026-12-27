# Galactic Saviours - Vaultfall

A solo superhero dungeon crawler that runs in a browser. Made for a phone held sideways, and playable on a laptop. No accounts, no adverts, no purchases, and it works offline once loaded.

**Current stage:** 3, The reason to return. What you can play now is the first mission, *Cell Zero*, from waking up to its boss, with levels, a choice of powers, loot and saves. After it comes the ship, with its crew, conversations and repairs, and three more missions whose rooms change on every run. There is also an endless fight.

## Running it on a computer

There is no build step, but the game must be served, not opened as a file:

    npx http-server -c-1

## Where things are

| Folder | Holds |
|---|---|
| `data/` | Every balance number, and the look of things in `looks.json`. Change these, not the code |
| `data/missions.json` | Cell Zero's rooms: size, doors, where robots come in, each wave, and the lines of story |
| `data/jobs.json` | The missions whose rooms change: the steps of each, the rooms they draw from, the mixes of robots, and the people to rescue. `src/world/plan.js` turns them into rooms |
| `data/enemies.json` | Every robot, the elite and its modifiers, and the boss with each of its attacks |
| `data/loot.json` | Gear: slots, qualities, how often it drops, and every special effect |
| `data/ship.json` | The ship: its room, who and what is where, and every repair with its cost |
| `data/moods.json` | How each room looks: its light, alarms, floor marks, wreckage and what is in the air |
| `data/dialogue.json` | Every conversation and choice, and when each can happen. `src/world/story.js` explains the conditions |
| `src/` | The game's code |
| `vendor/` | Three.js 0.187.0, minified and unchanged (MIT licence) |
| `tools/` | Scripts that made the model files. The game does not use them |
| `assets/` | Pictures, models and sounds, each listed in `ASSETS.md` |

## Releasing a change

1. Raise `VERSION` in `sw.js` and `build` in `data/settings.json` to the same number.
2. If files were added or removed, update the `FILES` list in `sw.js`.
3. Add a line to `CHANGELOG.md`.

## Changing what a save holds

Saves live in the browser, so players have old ones. In `src/core/saves.js`, raise `VERSION` and add a step to `MIGRATE` that turns the previous version into the new one. Also add any new field to `check`, which decides what is kept.
