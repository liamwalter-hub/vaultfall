# Model tools

These made the files in `assets/models/`. The game never runs them; use them only to change a model.

1. In a separate folder: `npm install three@0.187.0 meshoptimizer sharp playwright`, and copy these scripts in.
2. Put the originals (see `ASSETS.md`) in a `src` folder there:

| Folder or file | From |
|---|---|
| `src/hero/` | Universal Base Characters: the `Godot - UE` folder and the light skin pictures |
| `src/hair/` | Universal Base Characters: hairstyles rigged to the head bone, glTF |
| `src/UAL1_Standard.glb`, `src/UAL2_Standard.glb` | Universal Animation Library 1 and 2 |
| `src/cyberpunk_pack/` | Cyberpunk Game Kit, as `.glb` |
| `src/modular_sci_fi/` | Ultimate Modular Sci-Fi Pack, as `.glb` |

3. `node build-models.mjs src <game>/assets/models`
4. For the floor, serve the folder with `npx http-server -p 8098`, then `node bake-floor.mjs http://localhost:8098 <game>/assets/models`
