# Crazy Dungeons

## Description

Crazy Dungeons is a small turn-based roguelike: pick a hero class, walk down procedurally generated dungeons, fight monsters, gather loot and skills, and face a boss every 6 dungeons until the final one (`boss_7`).

This branch is a rewrite of the original Vue 2 app into **Phaser 4 + TypeScript**, designed mobile-first: portrait only, full-screen map, a thin HTML overlay for the UI. The game rules, texts and pixel-art look are kept from the original.

## Screenshots

![Dungeon](/screens/mobile_game.png)
![Attack](/screens/mobile_attack.png)
![Bag](/screens/mobile_bag.png)

## Live demo link

https://crazydungeons.web.app/ (still the original Vue version)

## Run locally

Requirements: Node.js 22 and npm.

```bash
npm install        # install dependencies
npm run dev        # dev server with hot reload (Vite)
npm test           # unit tests (Vitest)
npm run build      # type-check + production build into dist/
npx vite preview   # serve dist/ locally
```

Sprite sheets: Phaser cannot play GIFs, so the animated GIFs under `public/assets/` (heroes, monsters, NPCs, death animations…) are converted once into PNG strips plus `public/assets/sprites/manifest.json`. The output is committed; re-run it only after adding or changing a GIF:

```bash
npm run assets     # node tools/gif-to-sheet.mjs
```

The walk, turn, attack, skill and death sprites added to the original art are drawn by the scripts in `tools/sprites/`. Edit the drawing and re-run its script, which overwrites the sheets in `public/assets/` and leaves enlarged previews in `crazy-dungeon-sprites/` inside the system's temp folder:

```bash
node tools/sprites/gen-monster-attacks.mjs
node tools/sprites/gen-monster-deaths.mjs && npm run assets   # deaths are GIFs
```

The floors and walls of each theme are drawn by `node tools/gen-terrains.mjs [theme ...]`, from the palettes and drawings in `tools/terrains/`. `src/game/render/skin.ts` picks the variant of each cell.

The markers of what a hero senses through the fog are drawn by `node tools/gen-markers.mjs`.

The props (columns, trees, crystals…) are voxel models drawn by `node tools/gen-props.mjs [theme ...]` from `tools/props/models.mjs`, and saved as horizontal slices in each theme's `props.png`. `src/game/render/voxels.ts` turns the slices into the 3D mesh and the 2D sprite. They block the way like a wall; `src/core/dungeon/props.ts` places them without ever cutting a path. Each can be searched once (`src/core/rules/props.ts`) for an item, some gold or nothing. The same command draws their portraits for the card of what is selected.

The treasure chest is a voxel model too, with a halo, sparkles and its dialog portrait, all drawn by `node tools/gen-chest.mjs` from `tools/props/chest.mjs`.

A sheet retouched in an image editor loses those changes when its script runs again. `paladin_walk.png` and `paladin_attack.png` were, so their scripts only write to the preview folder.

The dungeon is drawn in 3D with Phaser's `World3D`. The in-game menu has a button to switch to the 2D view and back; the choice is remembered. 2D is also used without WebGL or with `?2d` in the URL.

In dev builds `window.__debug` exposes `kill()`, `goto(n)`, `win()` and `state()` for manual testing; it is stripped from production builds.

## Architecture

```
src/core     pure TypeScript rules: state, seeded RNG, dungeon generation, combat,
             skills, inventory, NPCs, save codes. No Phaser, no DOM. Returns domain events.
src/bridge   event bus, input queue (max 1 pending action while animating) and the
             controller that runs actions against the state and emits the events.
src/game     Phaser scenes that only render the state and animate the events
             (move tweens, damage numbers, death animations, fog). 3D view in render3d/,
             2D fallback in render/.
src/ui       DOM/CSS overlay: HUD, D-pad, skills bar, toasts, bottom-sheet panels
             (bag, stats, map, merchant, NPC dialogs, save) and screens.
src/data     game data JSON (heroes, items, monsters, NPCs, props, skills, terrains).
src/main.ts  router: main menu → class select / load → game → end screen.
tests/       Vitest suites mirroring src/.
tools/       asset pipeline (gif-to-sheet), sprite generators (sprites/) and terrain and prop generators (gen-terrains, terrains/, gen-props, gen-chest, props/).
```

## Controls

- **D-pad** (bottom right) moves one tile per tap. Tapping the map does nothing.
- **Attacks and talking take two steps:** moving towards a monster or NPC selects it; press the same direction again, or the D-pad center button, to attack / talk.
- **Skills bar** (bottom left): tap a skill to use it on the selected monster (healing skills need no target).
- **≡** (top right) opens the menu: Bag, Stats, Map, Save, Retreat.
- Keyboard (desktop): `WASD` / arrow keys move, `Space` confirms, `1`–`6` use skills.

The game is portrait only; in landscape on a phone it shows "Rotate your device" and ignores input.

## Save and load

There are no accounts and nothing is stored on a server. **Menu → Save** shows a save code, a copy button and a QR code:

- The save holds your hero (class, level, stats, gold, inventory, skills) and the current dungeon number and seed. Loading resumes at the **start** of that dungeon, with the same map.
- **Load** on the main menu accepts a pasted code. Scanning the QR opens the game with `#save=<code>` in the URL and loads it directly.
- Codes are checksummed: a damaged, truncated or edited code, or one from another save version, is rejected with an error and nothing is loaded.

## Out of scope for this MVP

High scores, the Library, Credits, PWA / offline install, sound, and a desktop-specific layout.
