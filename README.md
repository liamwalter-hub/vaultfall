# Galactic Saviours - Vaultfall

A solo superhero dungeon crawler that runs in a browser. Made for a phone held sideways, and playable on a laptop. No accounts, no adverts, no purchases, and it works offline once loaded.

**Current stage:** 2, One proper mission. What you can play now is the combat test: one room and endless waves.

## Running it on a computer

There is no build step, but the game must be served, not opened as a file:

    npx http-server -c-1

## Where things are

| Folder | Holds |
|---|---|
| `data/` | Every balance number. Change these, not the code |
| `src/` | The game's code |
| `vendor/` | Three.js 0.187.0, minified and unchanged (MIT licence) |
| `assets/` | Pictures, models and sounds, each listed in `ASSETS.md` |

## Releasing a change

1. Raise `VERSION` in `sw.js` and `build` in `data/settings.json` to the same number.
2. If files were added or removed, update the `FILES` list in `sw.js`.
3. Add a line to `CHANGELOG.md`.
