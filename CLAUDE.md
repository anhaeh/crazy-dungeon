# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Crazy Dungeons: a small turn-based, mobile-first roguelike: portrait only on touch devices, with a separate HUD on desktop. The `phaser-rewrite` branch rewrites the original Vue 2 app in Phaser 4 + TypeScript, keeping the original rules, texts and pixel art. The live demo (Firebase Hosting, serves `dist/`) is still the old Vue version.

Do not push to the remote; keep branches local unless the user says otherwise.

## Commands

```bash
npm run dev                                  # Vite dev server
npm test                                     # all Vitest suites (tests/**/*.test.ts)
npx vitest run tests/core/combat.test.ts     # one file
npx vitest run -t "name of the test"         # tests matching a name
npm run build                                # tsc --noEmit type-check + vite build into dist/
npm run assets                               # GIF → PNG sprite strips + public/assets/sprites/manifest.json
```

There is no linter; `npm run build` (tsc, strict) is the type check. Requires Node 22.

`npm run assets` is only needed after adding/changing a GIF under `public/assets/`: Phaser can't play GIFs, so they are converted to committed PNG strips plus a manifest. The hero sheets `public/assets/heroes/<id>_{walk,attack,death}.png` are not part of it: `BootScene` loads them directly, with rows, frame sizes and timings defined in `game/render/hero-pose.ts`.

## Architecture

Strict layering; dependencies only point downward:

- **`src/core`** — pure game rules. No Phaser, no DOM. Rule functions (`core/rules/*`, `core/state.ts`) mutate the `GameState` in place and **return a list of `GameEvent`s** (`core/types.ts`) describing what happened. All randomness goes through the seeded `Rng` (`core/rng.ts`); a dungeon is fully determined by its number + seed.
- **`src/bridge`** — `controller.ts` maps UI `Action`s to core rule calls and emits each returned event on the typed `bus`, followed by a `stateChanged`. Moves/confirms go through `InputQueue`: while the scene is animating it keeps at most one pending action (latest wins) and never runs actions re-entrantly. Other actions (skills, items, NPC/shop) run immediately. `quest-log.ts` records the current dungeon's events (including toasts tagged with a `log` kind) and starts over on `dungeonEntered`.
- **`src/game`** — Phaser scenes that only *render* state and *animate* events. `DungeonScene` subscribes to bus events; blocking animations are counted by `AnimGate` (Phaser-free, unit-tested), which calls `controller.setAnimating()` so queued input waits for animations to finish. `BootScene` loads assets and emits `ASSETS_READY`. There are two interchangeable views under the same scene key, picked by `view-mode.ts`: `Dungeon3DScene` (default, Phaser `World3D`, layers in `render3d/`) and `DungeonScene` (2D, layers in `render/`), used when chosen in the in-game menu (which swaps the scene mid-run) (saved in `localStorage`), without WebGL, or with `?2d`. A new event must be animated in both. `HeroPose` (`render/hero-pose.ts`, Phaser-free) picks the hero's walk/attack/death animation for both views. `zoom.ts` sets how many tiles fit in the width of both views (`tilesAcross()`: 8 on touch, 10 on desktop); size anything drawn over the map from it or `computeZoom`, not from fixed values.
- **`src/ui`** — plain DOM/CSS overlay on top of the canvas (`#ui`): HUD, D-pad, skills bar, toasts, bottom-sheet panels (`ui/panels/sheet.ts` manages the single open sheet) and full screens. Desktop (`pointer: fine`, `DESKTOP_QUERY` / `isDesktopPointer()` in `ui/dom.ts`) gets `desktop-hud.ts`, which also owns the `I`, `M` and `Esc` keys (`keyboard.ts` has the rest). The portrait HUD stays mounted underneath and is only hidden by the `@media (pointer: fine)` block in `overlay.css`, so UI changes must be checked in both. UI reads state via `controller.getState()` and reacts to bus events.
- **`src/data`** — game content as JSON (heroes, items, monsters, NPCs, props, skills, terrains), typed via `data/index.ts`.
- **`src/main.ts`** — router (menu → class select / load → game → end screen). `startRun` wires a run: creates state, a *scoped* bus (all subscriptions disposed on `stop()`), controller, Phaser game, and mounts the UI. Also boots from a `#save=<code>` URL hash (QR codes).

When adding behaviour: put the rule in `core` returning a new event type, add it to the `GameEvent` union, then render/animate it in `game` and/or `ui` by subscribing to the bus.

### Saves

`core/save.ts`: a save is the player **as they entered the current dungeon** (`state.entrySnapshot`, taken by `enterDungeon`) plus dungeon number and seed; loading restarts that dungeon with the same map. Encoding is a positional JSON array → deflate-raw → base64url + `.` + CRC32. `decodeSave` validates invariants (area vs. dungeon number via `areaOf`, level/skill/inventory bounds) and throws `SaveError` (`corrupt` | `version`). Changing `SaveData` fields means updating the wire tuple order and `SAVE_VERSION`.

### Dev debug hooks

In dev builds only, `window.__debug` exposes `kill()`, `goto(n)`, `win()` and `state()` (defined at the bottom of `main.ts`).

## Tests

`tests/` mirrors `src/`. Core/bridge tests run in Node; DOM tests opt into happy-dom with a `// @vitest-environment happy-dom` header. `tests/core/helpers.ts` provides `fakeRng(...)` (scripted rolls) and `setup()` (a paladin facing one selected monster).

## Docs

Design spec and implementation plan for the rewrite: `docs/superpowers/specs/2026-12-21-phaser-rewrite-design.md`, `docs/superpowers/plans/2026-12-21-phaser-rewrite.md`.
