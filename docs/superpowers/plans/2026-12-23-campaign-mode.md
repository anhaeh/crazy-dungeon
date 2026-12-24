# Campaign Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Campaign mode: pick a map (theme), play Adventure-style floors of that theme until 100 kills, then chain to the next theme; the 5th cleared map wins.

**Architecture:** Campaign reuses Adventure state (`s.adventure`) and adds `s.adventure.campaign`. Pure rules live in `core/rules/campaign.ts`; generation takes an optional forced theme; movement routes portals to the village once a map is cleared. UI adds a map-select screen and a HUD suffix.

**Tech Stack:** TypeScript, Vitest (+ happy-dom for UI tests), Phaser 4 (untouched).

## Global Constraints

- Classic Mode dungeons must stay identical for a given seed (the theme rng roll is always consumed).
- Map order: `['cave', 'crypt', 'plateau', 'swamp', 'inferno']`, circular from the chosen map.
- `CAMPAIGN_KILLS = 100`; `MAX_AREA = 7`.
- Do not push; keep the branch local.

---

### Task 1: Core campaign rules and types

**Files:**
- Modify: `src/core/types.ts` (GameMode, CampaignState, AdventureState)
- Create: `src/core/rules/campaign.ts`
- Test: `tests/core/campaign.test.ts`

**Interfaces — Produces:**
- `type GameMode = 'classic' | 'adventure' | 'campaign'`
- `interface CampaignState { order: DungeonTheme[]; index: number; kills: number; cleared: boolean }`
- `CAMPAIGN_MAPS: readonly DungeonTheme[]`, `CAMPAIGN_KILLS = 100`, `MAP_NAMES: Record<DungeonTheme, string>`
- `campaignOrder(start: DungeonTheme): DungeonTheme[]`
- `campaignTheme(s: GameState): DungeonTheme | undefined`
- `campaignCleared(s: GameState): boolean`
- `campaignKill(s: GameState): GameEvent[]` — counts, toasts on clear, `victory` (and `phase = 'won'`) after the last map
- `campaignAdvance(s: GameState): GameEvent[]` — when cleared: next map, kills 0, floors dropped

- [ ] Step 1: tests for `campaignOrder`, `campaignKill` (99 → no event, 100 → cleared toast, last map → victory, after clear → nothing) and `campaignAdvance`.
- [ ] Step 2: run `npx vitest run tests/core/campaign.test.ts` — FAIL (module missing).
- [ ] Step 3: implement types + `campaign.ts`.
- [ ] Step 4: tests PASS.

### Task 2: New game, forced theme, area cap

**Files:**
- Modify: `src/core/state.ts` (`newGame(classId, rng, mode, map?)`, `enterAdventureFloor` passes `theme: campaignTheme(s)`, area `Math.min(MAX_AREA, area + 1)`)
- Modify: `src/core/dungeon/generate.ts` (`GenInput.theme?`; `const rolled = rng.pick(...); const theme = i.theme ?? rolled`)
- Modify: `src/core/dungeon/boss.ts` (same pattern)
- Modify: `src/core/save.ts` (export `MAX_AREA = 7`)
- Test: `tests/core/campaign.test.ts`

- [ ] Step 1: tests — campaign new game starts in the village with campaign state; floors 1..6 (boss room included) use the map theme and native monsters; Classic `generateDungeon` with/without `theme` keeps tiles for the same seed; area capped at 7.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS.

### Task 3: Combat and movement wiring

**Files:**
- Modify: `src/core/rules/combat.ts` (`events.push(...campaignKill(s))`; boss_7 victory only when `s.mode !== 'campaign'`)
- Modify: `src/core/rules/movement.ts` (village cave: `campaignAdvance` then floor 1; cleared map: portal and up-stairs → `enterVillage(s, seed, true)`)
- Test: `tests/core/campaign.test.ts`

- [ ] Step 1: tests — after 100 kills the floor portal leads to the village; the cave then leads to floor 1 of the next theme with old floors gone; boss_7 kill does not win in campaign.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS.

### Task 4: UI — map select, menu, router, HUD

**Files:**
- Create: `src/ui/screens/map-select.ts` (`showMapSelect(root, { onPick(theme), onBack })`)
- Modify: `src/ui/screens/main-menu.ts` (`onCampaign?` → "Campaign" button)
- Modify: `src/main.ts` (menu → map select → class select → `startRun(classId, 'campaign', map)`)
- Modify: `src/ui/hud.ts` (`campaignProgress(s)` → `PlayerVitals.campaign`, `.topbar__campaign`), `src/ui/desktop-hud.ts` (`.desk-status__campaign`)
- Modify: `src/ui/overlay.css` (map-select styles)
- Test: `tests/ui/map-select.test.ts`, HUD suffix test

- [ ] Step 1: tests — 5 cards with names; clicking one then "Choose" calls `onPick('swamp')`; HUD campaign line `Crypt 47/100`, hidden outside Campaign.
- [ ] Step 2: FAIL. Step 3: implement. Step 4: PASS.
- [ ] Step 5: `npm test` and `npm run build` green; browser check of the flow.
